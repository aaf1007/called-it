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

    enum Exit: CaseIterable { case decline, interruption, expiry, failure }
    @Test(arguments: Exit.allCases, [false, true])
    func discardsPartialAndPreparedFiles(on exit: Exit, prepared: Bool) throws {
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
        case .decline: session.close()
        case .interruption: session.interrupt()
        case .expiry: session.expire(at: session.deadline)
        case .failure: session.failed(for: id)
        }
        if let stale { session.approve(stale) }
        session.prepared(for: id)
        session.played(for: id)
        #expect(session.stage == (exit == .failure ? .capture : .closed))
        #expect(session.shareURL == nil)
        #expect(!files.source.exists)
        #expect(!files.movie.exists)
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
        #expect(session.stage == .capture)
        #expect(session.request?.player == .a)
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
        #expect(!files.movie.exists)
        #expect(session.stage == .closed)
    }

    @Test func onlyTheInstructionsSurviveLeavingToEdit() throws {
        let session = RecapSession()
        session.approve(try #require(session.request))
        session.interrupt()
        #expect(session.request?.player == .a)
        try approvePair(session)
        session.interrupt()
        session.expire(at: session.deadline - .seconds(1))
        #expect(session.stage == .choose)
        session.expire(at: session.deadline)
        #expect(session.stage == .closed)
    }

    @Test func cancelledImportCannotReviveAfterDismissal() throws {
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
