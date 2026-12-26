import Foundation
import Observation

@MainActor @Observable
public final class RecapSession {
    public enum Stage { case capture, choose, loading, preview, export, sharing, closed }

    public private(set) var stage = Stage.capture
    public private(set) var attempt = UUID()
    public let deadline = ContinuousClock.now + .seconds(15 * 60)
    public enum ClipError { case transfer, invalidMovie, preview }
    public private(set) var clipError: ClipError?
    private var consent = DoubleConsent()
    private var files: RecapFiles?

    public init() {}

    public nonisolated static func accepts(seconds: Double) -> Bool {
        seconds > 0 && seconds <= 15
    }

    public var request: DoubleConsent.Request? {
        stage == .capture || stage == .export ? consent.request : nil
    }

    public var previewURL: URL? {
        stage == .preview || stage == .export ? files?.movie : nil
    }

    public var shareURL: URL? {
        stage == .sharing ? files?.movie : nil
    }

    public func approve(_ approval: DoubleConsent.Request) {
        expire()
        guard approval == request, consent.approve(approval) == .authorized else { return }
        if stage == .capture {
            stage = .choose
            return
        }
        guard let files, FileManager.default.isReadableFile(atPath: files.movie.path) else {
            return failed(for: attempt)
        }
        stage = .sharing
    }

    public func beginImport(for id: UUID) -> Bool {
        expire()
        guard id == attempt, stage == .choose else { return false }
        stage = .loading
        return true
    }

    public func adopt(_ transfer: RecapFiles, for id: UUID) -> Bool {
        expire()
        guard id == attempt, stage == .loading, files == nil else {
            transfer.discard()
            return false
        }
        files = transfer
        return true
    }

    public func prepared(for id: UUID) {
        expire()
        guard id == attempt, stage == .loading, let files else { return }
        do {
            try FileManager.default.removeItem(at: files.source)
            stage = .preview
        } catch {
            failed(for: id)
        }
    }

    public func played(for id: UUID) {
        expire()
        guard id == attempt, stage == .preview else { return }
        consent.reset()
        stage = .export
    }

    public func clearError() { clipError = nil }

    public func failed(for id: UUID, reason: ClipError = .preview) {
        guard id == attempt, stage == .loading || stage == .preview || stage == .export else { return }
        replace()
        clipError = reason
    }

    public func replace() {
        guard stage != .closed, stage != .sharing else { return }
        reset(to: .capture)
    }

    public func interrupt() {
        // The couple can leave to edit externally only while we have no footage.
        switch stage {
        case .choose, .sharing, .closed: return
        case .capture: replace()
        default: close()
        }
    }

    public func expire(at now: ContinuousClock.Instant = .now) {
        // A share extension can still be reading the approved file after the timer fires.
        if now >= deadline, stage != .sharing { close() }
    }

    public func close() {
        guard stage != .closed else { return }
        reset(to: .closed)
    }

    private func reset(to next: Stage) {
        clipError = nil
        attempt = UUID()
        consent.reset()
        files?.discard()
        files = nil
        stage = next
    }
}
