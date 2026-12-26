import Foundation
import Testing

@testable import DateGame

@MainActor
@Suite struct RecapTests {
    @Test func choosingNeedsBothPlayersAndExportNeedsANewPairAfterPlayback() throws {
        let session = RecapSession()
        let id = session.attempt
        let first = try #require(session.request)
        #expect(first.player == .a)
        session.approve(first)
        session.approve(first)
        #expect(session.stage == .capture)
        #expect(!session.beginImport(for: id))
        let second = try #require(session.request)
        #expect(second.player == .b)
        session.approve(second)
        #expect(session.stage == .choose)
        #expect(session.request == nil)

        let sandbox = try Sandbox()
        defer { sandbox.remove() }
        let files = try sandbox.load(in: session)
        session.played(for: id)
        #expect(session.request == nil)
        session.prepared(for: id)
        #expect(session.stage == .preview)
        #expect(session.request == nil)
        #expect(session.shareURL == nil)
        #expect(!files.source.exists)
        session.played(for: id)
        session.approve(first)
        #expect(session.request?.player == .a)
        session.approve(try #require(session.request))
        session.played(for: id)
        session.approve(second)
        #expect(session.request?.player == .b)
        #expect(session.shareURL == nil)
        let export = try #require(session.request)
        session.approve(export)
        #expect(session.shareURL == files.movie)
        #expect(session.request == nil)
        session.close()
        session.approve(export)
        #expect(session.stage == .closed)
        #expect(session.shareURL == nil)
        #expect(!files.movie.exists)
        #expect(sandbox.original.exists)
    }

    @Test func theHomeShortcutKeepsOnlyAnExpiryAndCannotApproveAnythingOnRelaunch() throws {
        let sandbox = try Sandbox()
        defer { sandbox.remove() }
        let link = sandbox.directory.appending(path: "recap.json")
        let session = RecapSession(returnFile: link)
        session.approve(try #require(session.request))
        #expect(!link.exists)
        let handoff = try #require(session.request)
        session.approve(handoff)
        try #require(link.exists)
        let bytes = try Data(contentsOf: link)
        let expiry = try JSONDecoder().decode(Date.self, from: bytes)
        #expect((86_390...86_400).contains(expiry.timeIntervalSinceNow))
        #expect(try link.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup == true)

        let reopened = RecapSession(returnFile: link)
        #expect(reopened.canResume)
        reopened.approve(handoff)
        #expect(reopened.stage == .capture)
        #expect(reopened.request?.player == .a)
        #expect(!reopened.beginImport(for: reopened.attempt))
        #expect(reopened.shareURL == nil)
        try approvePair(reopened)
        #expect(reopened.stage == .choose)
        #expect(try Data(contentsOf: link) == bytes)
        reopened.close()
        #expect(!link.exists)
        #expect(!RecapSession(returnFile: link).canResume)
        reopened.reopen()
        #expect(reopened.stage == .capture)
        #expect(reopened.request?.player == .a)
    }

    @Test func staleRecapLinkIsRemovedWithoutReopeningThePicker() throws {
        let sandbox = try Sandbox()
        defer { sandbox.remove() }
        let link = sandbox.directory.appending(path: "recap.json")
        let session = RecapSession(returnFile: link)
        try approvePair(session)
        try #require(link.exists)
        let reopened = RecapSession(returnFile: link, now: Date().addingTimeInterval(86_401))
        #expect(!reopened.canResume)
        #expect(!link.exists)
        #expect(reopened.stage == .capture)
    }

    @Test func expirationWhileFilmingRevokesTheOldAttempt() throws {
        let sandbox = try Sandbox()
        defer { sandbox.remove() }
        let link = sandbox.directory.appending(path: "recap.json")
        let session = RecapSession(returnFile: link)
        try approvePair(session)
        let attempt = session.attempt
        let expiry = try #require(session.returnUntil)
        session.expire(date: expiry)
        #expect(session.stage == .capture)
        #expect(session.request?.player == .a)
        #expect(!session.beginImport(for: attempt))
        #expect(!link.exists)
    }

    @Test func replacingARecapAlsoClearsItsShortcut() throws {
        let sandbox = try Sandbox()
        defer { sandbox.remove() }
        let link = sandbox.directory.appending(path: "recap.json")
        let session = RecapSession(returnFile: link)
        try approvePair(session)
        #expect(link.exists)
        session.replace()
        #expect(!link.exists)
        #expect(!session.canResume)
        #expect(session.request?.player == .a)
    }

    @Test func replacementRevokesBothGatesAndRejectsLateResults() throws {
        let sandbox = try Sandbox()
        defer { sandbox.remove() }
        let session = RecapSession()
        let old = session.attempt
        let capture = try #require(session.request)
        let discarded = try sandbox.preview(in: session)
        session.played(for: old)
        session.approve(try #require(session.request))
        let approval = try #require(session.request)
        session.replace()
        #expect(!discarded.movie.exists)
        session.approve(capture)
        #expect(session.request?.player == .a)
        #expect(session.attempt != old)
        try approvePair(session)
        #expect(!session.beginImport(for: old))
        let current = try sandbox.load(in: session)
        let late = try sandbox.copy()
        #expect(!session.adopt(late, for: old))
        #expect(!late.source.exists)
        session.prepared(for: old)
        session.failed(for: old)
        #expect(session.stage == .loading)
        session.prepared(for: session.attempt)
        session.played(for: old)
        #expect(session.request == nil)
        session.played(for: session.attempt)
        session.approve(try #require(session.request))
        session.approve(approval)
        #expect(session.shareURL == nil)
        #expect(session.request?.player == .b)
        #expect(current.movie.exists)
        session.close()
    }

    enum Exit: CaseIterable { case interruption, expiry }
    @Test(arguments: Exit.allCases, [false, true])
    func interruptedOrExpiredCopiesCanBeRetriedWithoutExportApproval(on exit: Exit, prepared: Bool) throws {
        let sandbox = try Sandbox()
        defer { sandbox.remove() }
        let session = RecapSession()
        let id = session.attempt
        try approvePair(session)
        let files = try sandbox.load(in: session)
        if prepared {
            session.prepared(for: id)
            session.played(for: id)
            session.approve(try #require(session.request))
        }
        let stale = session.request
        switch exit {
        case .interruption: session.interrupt()
        case .expiry: session.expire(at: try #require(session.deadline))
        }
        if let stale { session.approve(stale) }
        session.prepared(for: id)
        session.played(for: id)
        #expect(session.stage == .choose)
        #expect(session.clipError == (exit == .expiry ? .expired : .interrupted))
        #expect(session.request == nil)
        #expect(session.attempt != id)
        #expect(session.deadline == nil)
        #expect(session.shareURL == nil)
        #expect(!files.source.exists)
        #expect(!files.movie.exists)
        #expect(sandbox.original.exists)
    }

    @Test(arguments: [false, true])
    func decliningClearsBothGatesAndRemovesAnyCopies(_ prepared: Bool) throws {
        let sandbox = try Sandbox()
        defer { sandbox.remove() }
        let session = RecapSession()
        try approvePair(session)
        let files = try sandbox.load(in: session)
        if prepared { session.prepared(for: session.attempt) }
        session.close()
        #expect(session.stage == .closed)
        #expect(!files.source.exists)
        #expect(!files.movie.exists)
        #expect(session.shareURL == nil)
        #expect(session.request == nil)
    }

    @Test func failedImportKeepsFilmingConsentButRequiresAnotherCompletePreview() throws {
        let sandbox = try Sandbox()
        defer { sandbox.remove() }
        let session = RecapSession()
        try approvePair(session)
        let files = try sandbox.load(in: session)
        let attempt = session.attempt
        session.failed(for: attempt)
        session.prepared(for: attempt)
        #expect(session.stage == .choose)
        #expect(session.request == nil)
        #expect(!files.source.exists)
        #expect(!files.movie.exists)
        #expect(sandbox.original.exists)
        session.clearError()
        let retry = try sandbox.load(in: session)
        session.prepared(for: session.attempt)
        session.played(for: attempt)
        #expect(session.request == nil)
        #expect(retry.movie.exists)
        session.played(for: session.attempt)
        #expect(session.request?.player == .a)
    }

    @Test func copyingMultipleChunksPreservesTheShortFinalChunk() throws {
        let sandbox = try Sandbox()
        defer { sandbox.remove() }
        var bytes = Data(repeating: 0xA5, count: 1024 * 1024)
        bytes.append(Data(repeating: 0x23, count: 1024 * 1024))
        bytes.append(contentsOf: [8, 9, 10])
        try bytes.write(to: sandbox.original)
        let files = try sandbox.copy()
        #expect(try Data(contentsOf: files.source) == bytes)
        #expect(try Data(contentsOf: sandbox.original) == bytes)
    }

    @Test func cancelledFileCopyLeavesNoPartialTransfer() async throws {
        let sandbox = try Sandbox()
        defer { sandbox.remove() }
        let copy = Task {
            withUnsafeCurrentTask { $0?.cancel() }
            return try sandbox.copy()
        }
        await #expect(throws: CancellationError.self) { try await copy.value }
        let root = sandbox.directory.appending(path: "CalledItRecaps")
        let files = try FileManager.default.contentsOfDirectory(atPath: root.path)
        #expect(files.isEmpty)
        #expect(sandbox.original.exists)
    }

    @Test func lostOutputCannotBeApprovedEvenIfPlaybackFinishes() throws {
        let sandbox = try Sandbox()
        defer { sandbox.remove() }
        let session = RecapSession()
        let files = try sandbox.preview(in: session)
        session.played(for: session.attempt)
        session.approve(try #require(session.request))
        let last = try #require(session.request)
        try FileManager.default.removeItem(at: files.movie)
        session.approve(last)
        #expect(session.shareURL == nil)
        #expect(session.stage == .choose)
        #expect(session.request == nil)
    }

    @Test func latePlaybackFailureCannotReplaceAnOpenShare() throws {
        let sandbox = try Sandbox()
        defer { sandbox.remove() }
        let session = RecapSession()
        let files = try sandbox.preview(in: session)
        let id = session.attempt
        session.played(for: id)
        try approvePair(session)
        session.failed(for: id)
        #expect(session.shareURL == files.movie)
        #expect(files.movie.exists)
        session.interrupt()
        #expect(session.shareURL == files.movie)
        #expect(files.movie.exists)
        session.expire(at: try #require(session.deadline))
        #expect(files.movie.exists)
        #expect(session.stage == .sharing)
        session.close()
        #expect(!files.movie.exists)
        #expect(session.stage == .closed)
    }

    @Test func interruptedPreviewDiscardsBeforePlaybackCanFinish() throws {
        let sandbox = try Sandbox()
        defer { sandbox.remove() }
        let session = RecapSession()
        let files = try sandbox.preview(in: session)
        let attempt = session.attempt
        session.interrupt()
        session.played(for: attempt)
        #expect(session.stage == .choose)
        #expect(session.clipError == .interrupted)
        #expect(session.request == nil)
        #expect(!files.movie.exists)
    }

    @Test func onlyTheInstructionsSurviveLeavingToEdit() throws {
        let session = RecapSession()
        session.approve(try #require(session.request))
        session.interrupt()
        #expect(session.request?.player == .a)
        try approvePair(session)
        session.interrupt()
        session.expire(at: .now + .seconds(20 * 60))
        #expect(session.stage == .choose)
        #expect(session.deadline == nil)
        let id = session.attempt
        #expect(session.beginImport(for: id))
        #expect(session.deadline == nil)
        let sandbox = try Sandbox()
        defer { sandbox.remove() }
        let files = try sandbox.copy()
        let start = ContinuousClock.now
        #expect(session.adopt(files, for: id))
        let deadline = try #require(session.deadline)
        #expect(deadline >= start + .seconds(15 * 60))
        session.expire(at: deadline)
        #expect(session.clipError == .expired)
        #expect(!files.source.exists)
    }

    @Test func lateImportCannotReviveAfterDismissal() throws {
        let sandbox = try Sandbox()
        defer { sandbox.remove() }
        let session = RecapSession()
        let id = session.attempt
        try approvePair(session)
        #expect(session.beginImport(for: id))
        session.close()
        let late = try sandbox.copy()
        #expect(!session.adopt(late, for: id))
        #expect(!late.source.exists)
        session.replace()
        #expect(session.stage == .closed)
    }

    @Test func relaunchRemovesOnlyRecapCopiesAndAbandonedTransfers() throws {
        let sandbox = try Sandbox()
        defer { sandbox.remove() }
        let first = try sandbox.copy()
        var abandoned: RecapFiles? = try sandbox.copy()
        let source = try #require(abandoned?.source)
        abandoned = nil
        #expect(!source.exists)
        #expect(first.source.exists)
        RecapFiles.cleanUp(in: sandbox.directory)
        RecapFiles.cleanUp(in: sandbox.directory)
        #expect(!first.source.exists)
        #expect(try Data(contentsOf: sandbox.original) == Data([42]))
    }

    @Test(arguments: [0.001, 14.99, 15])
    func acceptsShortMovies(seconds: Double) {
        #expect(RecapSession.accepts(seconds: seconds))
    }

    @Test(arguments: [0, -1, 15.00001, .nan, .infinity, -.infinity])
    func rejectsInvalidOrOversizedDuration(seconds: Double) {
        #expect(!RecapSession.accepts(seconds: seconds))
    }
}

@MainActor
private func approvePair(_ session: RecapSession) throws {
    session.approve(try #require(session.request))
    session.approve(try #require(session.request))
}

private struct Sandbox {
    let directory = URL.temporaryDirectory.appending(path: UUID().uuidString)
    var original: URL { directory.appending(path: "original") }

    init() throws {
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        try Data([42]).write(to: original)
    }

    func remove() { try? FileManager.default.removeItem(at: directory) }

    func copy() throws -> RecapFiles {
        try RecapFiles(copying: original, in: directory)
    }

    @MainActor func load(in session: RecapSession) throws -> RecapFiles {
        let files = try copy()
        try Data([7]).write(to: files.movie)
        let id = session.attempt
        try #require(session.beginImport(for: id))
        try #require(session.adopt(files, for: id))
        return files
    }

    @MainActor func preview(in session: RecapSession) throws -> RecapFiles {
        try approvePair(session)
        let files = try load(in: session)
        session.prepared(for: session.attempt)
        return files
    }
}

extension URL {
    fileprivate var exists: Bool { FileManager.default.fileExists(atPath: path) }
}
