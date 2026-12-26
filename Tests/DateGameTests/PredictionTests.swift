import Foundation
import Testing

@testable import DateGame

@MainActor @Suite final class PredictionTests {
    private let root = FileManager.default.temporaryDirectory.appending(path: "Prediction-\(UUID())")
    private var folder: URL { root.appending(path: "Prediction") }
    private var file: URL { folder.appending(path: "sealed.json") }

    init() throws {
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
    }

    deinit {
        let folder = root.appending(path: "Prediction").path
        try? FileManager.default.setAttributes([.posixPermissions: 0o755], ofItemAtPath: folder)
        try? FileManager.default.removeItem(at: root)
    }

    /// Approves for Player A and returns the request waiting for Player B.
    private func approveFirst(_ box: PredictionBox) throws -> DoubleConsent.Request {
        #expect(try box.approve(try #require(box.request)) == .handoff)
        let second = try #require(box.request)
        #expect(second.player == .b)
        return second
    }

    private func approveBoth(_ box: PredictionBox) throws {
        #expect(try box.approve(try approveFirst(box)) == .authorized)
    }

    private func sealedBox(_ prediction: Prediction = .fries) throws -> PredictionBox {
        let box = PredictionBox(folder: folder)
        box.propose(prediction)
        try approveBoth(box)
        return box
    }

    private func write(_ contents: String) throws {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try Data(contents.utf8).write(to: file)
    }

    private func lockFolder() throws {
        try FileManager.default.setAttributes([.posixPermissions: 0o555], ofItemAtPath: folder.path)
    }

    @Test func choicesAreShortAndDistinct() {
        #expect(Set(Prediction.allCases.map(\.title)).count == Prediction.allCases.count)
        for topic in Prediction.Topic.allCases {
            #expect(topic.predictions.count == 3)
        }
    }

    @Test func savedIdentifiersStayStable() {
        #expect(
            Prediction.allCases.map(\.rawValue) == [
                "fries", "popcorn", "dessert", "dog", "moon", "sign", "bite", "minutes", "look",
            ])
    }

    @Test func savingNeedsBothPlayers() throws {
        let box = PredictionBox(folder: folder)
        box.propose(.moon)
        let first = try #require(box.request)
        #expect(try box.approve(first) == .handoff)
        #expect(try box.approve(first) == .ignored)
        #expect(!box.hasPrediction)
        #expect(!FileManager.default.fileExists(atPath: file.path))

        #expect(try box.approve(try #require(box.request)) == .authorized)
        #expect(box.hasPrediction)
        #expect(box.proposal == nil)
        #expect(box.revealed == nil)
    }

    @Test func approvalWithoutAChoiceDoesNothing() throws {
        let box = PredictionBox(folder: folder)
        #expect(try box.approve(try #require(box.request)) == .ignored)
        #expect(box.request?.player == .a)
    }

    @Test func changingTheChoiceNeedsFreshApprovals() throws {
        let box = PredictionBox(folder: folder)
        box.propose(.fries)
        let playerB = try approveFirst(box)
        box.propose(.dog)
        #expect(try box.approve(playerB) == .ignored)
        #expect(box.request?.player == .a)
        #expect(!box.hasPrediction)
    }

    @Test func leavingTheAppRestartsApprovalButKeepsTheChoice() throws {
        let box = PredictionBox(folder: folder)
        box.propose(.fries)
        let playerB = try approveFirst(box)
        box.resetApprovals()
        #expect(try box.approve(playerB) == .ignored)
        #expect(box.request?.player == .a)
        #expect(box.proposal == .fries)
    }

    @Test func fileHoldsOnlyTheChoiceAndSkipsBackup() throws {
        _ = try sealedBox(.popcorn)
        #expect(try String(contentsOf: file, encoding: .utf8) == "\"popcorn\"")
        #expect(try FileManager.default.contentsOfDirectory(atPath: folder.path) == ["sealed.json"])
        #expect(try folder.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup == true)
    }

    @Test(arguments: Prediction.allCases)
    func bothPlayersRevealAfterRelaunch(_ prediction: Prediction) throws {
        _ = try sealedBox(prediction)
        let box = PredictionBox(folder: folder)
        #expect(box.hasPrediction)
        #expect(try box.approve(try #require(box.request)) == .handoff)
        #expect(box.revealed == nil)
        #expect(FileManager.default.fileExists(atPath: file.path))

        #expect(try box.approve(try #require(box.request)) == .authorized)
        #expect(box.revealed == prediction)
        #expect(!box.hasPrediction)
        #expect(!FileManager.default.fileExists(atPath: file.path))

        box.resetApprovals()
        #expect(box.revealed == prediction)
        box.finish()
        #expect(box.revealed == nil)
    }

    @Test func leavingTheAppRestartsReveal() throws {
        let box = try sealedBox()
        let playerB = try approveFirst(box)
        box.resetApprovals()
        #expect(try box.approve(playerB) == .ignored)
        #expect(box.revealed == nil)
        #expect(box.hasPrediction)
    }

    @Test func sealedPredictionCannotBeReplaced() throws {
        let other = PredictionBox(folder: folder)
        other.propose(.dog)
        _ = try sealedBox(.fries)
        let playerB = try approveFirst(other)
        #expect(throws: PredictionError.alreadySealed) { try other.approve(playerB) }
        #expect(other.hasPrediction)
        #expect(other.proposal == nil)
        #expect(try String(contentsOf: file, encoding: .utf8) == "\"fries\"")
    }

    @Test(arguments: ["", "not json", "\"unknown\"", "{}"])
    func damagedPredictionWaitsForDiscard(_ contents: String) throws {
        try write(contents)
        let box = PredictionBox(folder: folder)
        #expect(box.hasPrediction)
        let playerB = try approveFirst(box)
        #expect(throws: PredictionError.damaged) { try box.approve(playerB) }
        #expect(box.hasPrediction)
        #expect(box.request?.player == .a)
        try box.discard()
        #expect(!box.hasPrediction)
    }

    @Test func discardCannotRemoveADirectoryNamedLikeThePrediction() throws {
        try FileManager.default.createDirectory(at: file, withIntermediateDirectories: true)
        let sentinel = file.appending(path: "leave-me")
        try Data([1, 2, 3]).write(to: sentinel)
        let box = PredictionBox(folder: folder)
        #expect(throws: PredictionError.discardFailed) { try box.discard() }
        #expect(FileManager.default.fileExists(atPath: sentinel.path))
        #expect(box.hasPrediction)
    }

    @Test func priorApprovalCannotRevealAReplacement() throws {
        let first = try sealedBox()
        let approval = try approveFirst(first)
        let other = PredictionBox(folder: folder)
        try other.discard()
        _ = try sealedBox(.dog)
        #expect(throws: (any Error).self) { try first.approve(approval) }
        #expect(first.revealed == nil)
        #expect(first.request?.player == .a)
        #expect(first.hasPrediction)
        try approveBoth(first)
        #expect(first.revealed == .dog)
    }

    @Test func staleOwnerCannotDiscardAReplacementEvenForTheSameChoice() throws {
        let first = try sealedBox()
        try PredictionBox(folder: folder).discard()
        let newer = try sealedBox()
        #expect(throws: PredictionError.discardFailed) { try first.discard() }
        #expect(newer.hasPrediction)
        try approveBoth(newer)
        #expect(newer.revealed == .fries)
    }

    @Test func unreadablePredictionStaysSealed() throws {
        try FileManager.default.createDirectory(at: file, withIntermediateDirectories: true)
        let box = PredictionBox(folder: folder)
        let playerB = try approveFirst(box)
        #expect(throws: PredictionError.unreadable) { try box.approve(playerB) }
        #expect(box.hasPrediction)
        #expect(box.revealed == nil)
    }

    @Test func missingPredictionEmptiesTheBox() throws {
        let box = try sealedBox()
        try FileManager.default.removeItem(at: file)
        let playerB = try approveFirst(box)
        #expect(throws: PredictionError.missing) { try box.approve(playerB) }
        #expect(!box.hasPrediction)
    }

    @Test func failedSaveKeepsTheChoiceForAnotherTry() throws {
        try Data().write(to: folder)
        let box = PredictionBox(folder: folder)
        box.propose(.sign)
        let playerB = try approveFirst(box)
        #expect(throws: PredictionError.saveFailed) { try box.approve(playerB) }
        #expect(!box.hasPrediction)
        #expect(box.proposal == .sign)
        #expect(box.request?.player == .a)

        try FileManager.default.removeItem(at: folder)
        try approveBoth(box)
        #expect(box.hasPrediction)
    }

    @Test func failedDeletionKeepsThePredictionHidden() throws {
        let box = try sealedBox()
        try lockFolder()
        let playerB = try approveFirst(box)
        #expect(throws: PredictionError.openFailed) { try box.approve(playerB) }
        #expect(box.hasPrediction)
        #expect(box.revealed == nil)
        #expect(throws: PredictionError.discardFailed) { try box.discard() }
        #expect(box.hasPrediction)
    }

    @Test func discardClearsEverythingAndCanRepeat() throws {
        let box = try sealedBox()
        try box.discard()
        try box.discard()
        #expect(!box.hasPrediction)
        #expect(!FileManager.default.fileExists(atPath: file.path))

        box.propose(.look)
        _ = try approveFirst(box)
        try box.discard()
        #expect(box.proposal == nil)
        #expect(box.request?.player == .a)
    }
}
