import Foundation
import Observation

public enum PredictionError: Error {
    case alreadySealed, saveFailed, missing, unreadable, damaged, openFailed, discardFailed
}

/// Holds one sealed prediction. Both players approve before it is saved and again before it opens.
@MainActor @Observable
public final class PredictionBox {
    /// True while a file exists, even if it is damaged or the phone cannot read it yet.
    public var hasPrediction: Bool { entry != .missing }
    /// The choice awaiting approval. It stays in memory until both players agree to save it.
    public private(set) var proposal: Prediction?
    /// The opened prediction. Its file is already gone, so it lasts until the players finish.
    public private(set) var revealed: Prediction?
    public var request: DoubleConsent.Request? { consent.request }

    private var consent = DoubleConsent()
    private let folder: URL
    private var file: URL { folder.appending(path: "sealed.json") }
    private var entry: Entry = .missing

    // Opening and discarding must still refer to the same file after the handoff.
    private enum Entry: Equatable {
        case missing, unreadable
        case regular(id: UInt64, modified: Date)
    }

    private func currentEntry() -> Entry {
        do {
            let parent = try FileManager.default.attributesOfItem(atPath: folder.path)
            if parent[.type] as? FileAttributeType == .typeRegular { return .missing }
            guard parent[.type] as? FileAttributeType == .typeDirectory else { return .unreadable }
            let attributes = try FileManager.default.attributesOfItem(atPath: file.path)
            guard attributes[.type] as? FileAttributeType == .typeRegular,
                let id = attributes[.systemFileNumber] as? NSNumber,
                let modified = attributes[.modificationDate] as? Date
            else { return .unreadable }
            return .regular(id: id.uint64Value, modified: modified)
        } catch CocoaError.fileReadNoSuchFile, CocoaError.fileNoSuchFile {
            return .missing
        } catch {
            return .unreadable
        }
    }

    public convenience init() {
        self.init(folder: .applicationSupportDirectory.appending(path: "Prediction"))
    }

    init(folder: URL) {
        self.folder = folder
        entry = currentEntry()
    }

    /// Approvals belong to one choice, so a new choice starts them again.
    public func propose(_ prediction: Prediction?) {
        proposal = prediction
        consent.reset()
    }

    public func resetApprovals() { consent.reset() }

    /// The second approval saves the proposal, or opens the sealed prediction if there is no proposal.
    public func approve(_ approval: DoubleConsent.Request) throws -> DoubleConsent.Decision {
        guard proposal != nil || hasPrediction else { return .ignored }
        let decision = consent.approve(approval)
        guard decision == .authorized else { return decision }

        // Both approvals are spent, even if the phone cannot save or open the file.
        consent.reset()
        defer { entry = currentEntry() }
        if let proposal {
            try save(proposal)
        } else {
            revealed = try takeOut()
        }
        return decision
    }

    public func finish() { revealed = nil }

    /// Also clears a choice in progress or an opened prediction. Safe to repeat.
    public func discard() throws {
        propose(nil)
        revealed = nil
        defer { entry = currentEntry() }
        let current = currentEntry()
        guard current != .missing else { return }
        guard case .regular = current, current == entry else { throw PredictionError.discardFailed }
        do { try FileManager.default.removeItem(at: file) } catch { throw PredictionError.discardFailed }
    }

    private func save(_ prediction: Prediction) throws {
        guard currentEntry() == .missing else {
            proposal = nil
            throw PredictionError.alreadySealed
        }
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            // Exclude the folder first so the file is never eligible for backup.
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            var folder = folder
            try folder.setResourceValues(values)
            try JSONEncoder().encode(prediction).write(to: file, options: [.atomic, .completeFileProtection])
        } catch {
            throw PredictionError.saveFailed
        }
        proposal = nil
    }

    /// Delete before showing anything. A file on the phone always means an unopened prediction.
    private func takeOut() throws -> Prediction {
        let current = currentEntry()
        guard current != .missing else { throw PredictionError.missing }
        guard case .regular = current, current == entry else { throw PredictionError.unreadable }
        let data: Data
        do {
            data = try Data(contentsOf: file)
        } catch CocoaError.fileReadNoSuchFile {
            throw PredictionError.missing
        } catch {
            throw PredictionError.unreadable
        }
        guard let prediction = try? JSONDecoder().decode(Prediction.self, from: data) else {
            throw PredictionError.damaged
        }
        do { try FileManager.default.removeItem(at: file) } catch { throw PredictionError.openFailed }
        return prediction
    }
}
