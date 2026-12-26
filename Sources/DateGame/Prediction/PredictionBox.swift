import Foundation
import Observation

public enum PredictionError: Error {
    case alreadySealed, saveFailed, missing, unreadable, damaged, openFailed, discardFailed
}

/// Holds one sealed prediction. Both players approve before it is saved and again before it opens.
@MainActor @Observable
public final class PredictionBox {
    /// True while a file exists, even if it is damaged or the phone cannot read it yet.
    public private(set) var hasPrediction: Bool
    /// The choice awaiting approval. It stays in memory until both players agree to save it.
    public private(set) var proposal: Prediction?
    /// The opened prediction. Its file is already gone, so it lasts until the players finish.
    public private(set) var revealed: Prediction?
    public var request: DoubleConsent.Request? { consent.request }

    private var consent = DoubleConsent()
    private let folder: URL
    private var file: URL { folder.appending(path: "sealed.json") }
    private var fileExists: Bool { FileManager.default.fileExists(atPath: file.path) }

    public convenience init() {
        self.init(folder: .applicationSupportDirectory.appending(path: "Prediction"))
    }

    init(folder: URL) {
        self.folder = folder
        hasPrediction = false
        hasPrediction = fileExists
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
        defer { hasPrediction = fileExists }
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
        defer { hasPrediction = fileExists }
        guard fileExists else { return }
        do { try FileManager.default.removeItem(at: file) } catch { throw PredictionError.discardFailed }
    }

    private func save(_ prediction: Prediction) throws {
        guard !fileExists else {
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
