import UIKit
import XCTest

@testable import CalledIt
@testable import DateGame

@MainActor
final class PilotAccessTests: XCTestCase {
    private func checkpointURL() -> URL {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        addTeardownBlock { try? FileManager.default.removeItem(at: folder) }
        return folder.appending(path: "game.json")
    }

    private func makePilot(url: URL, client: TestStore) -> Pilot {
        Pilot(
            checkpointURL: url,
            measurement: PilotMeasurement(
                directory: url.deletingLastPathComponent().appending(path: "pilot")),
            store: .init(client: client),
            prediction: PredictionBox(folder: url.deletingLastPathComponent().appending(path: "prediction")))
    }

    func testNewPlayersSeeTwoFreeDatesAndCanReadAllThreeSamples() {
        let pilot = makePilot(url: checkpointURL(), client: TestStore())
        XCTAssertEqual(pilot.decks.map(\.id), [.quick, .snack])
        XCTAssertEqual(pilot.pack.map(\.id), [.order, .style, .remix])
        XCTAssertTrue(pilot.pack.allSatisfy { $0.mission != nil && !$0.prompts.isEmpty })
    }

    func testMissingPackContentKeepsFreePlayAndSuppressesTheOffer() async throws {
        let folder = checkpointURL().deletingLastPathComponent()
        let client = TestStore()
        let pilot = Pilot(
            checkpointURL: folder.appending(path: "round.json"),
            measurement: PilotMeasurement(directory: folder.appending(path: "pilot")),
            store: .init(client: client),
            catalog: try [Episode.quick, .snack, .order, .remix].map(Deck.load),
            prediction: PredictionBox(folder: folder.appending(path: "prediction")))
        try pilot.measurement.optIn()
        await pilot.store.refresh()
        await pilot.recordOffer()
        XCTAssertTrue(pilot.pack.isEmpty)
        XCTAssertNil(try pilot.measurement.report().sandboxOfferDay)
        pilot.begin()
        XCTAssertEqual(pilot.game?.deck.id, .quick)
    }

    func testOwnersCanStillPlayAndRematchWithTheRemainingPackDecks() async throws {
        let url = checkpointURL()
        let folder = url.deletingLastPathComponent()
        let client = TestStore()
        let pilot = Pilot(
            checkpointURL: url, measurement: PilotMeasurement(directory: folder.appending(path: "pilot")),
            store: .init(client: client),
            catalog: try [Episode.quick, .snack, .order, .remix].map(Deck.load),
            prediction: PredictionBox(folder: folder.appending(path: "prediction")))
        await client.update(client.verified(.dates))
        XCTAssertEqual(pilot.pack.map(\.id), [.order, .remix])
        pilot.setUp(.order)
        pilot.begin()
        XCTAssertEqual(pilot.game?.deck.id, .order)
        pilot.begin(rematch: true)
        XCTAssertEqual(pilot.game?.starter, .b)
        await client.update(client.verified(.dates, signedAt: 2, revoked: true))
        XCTAssertTrue(pilot.pack.isEmpty)
        XCTAssertFalse(pilot.canOfferPack)
    }

    func testLatePackApprovalLeavesAnAnniversaryDraftAndSavedGameAlone() async throws {
        let url = checkpointURL()
        let client = TestStore()
        let first = makePilot(url: url, client: client)
        await client.update(client.verified(.dates))
        first.setUp(.remix)
        first.begin()

        let pilot = makePilot(url: url, client: client)
        client.entitlements = [client.verified(.anniversary, id: 2)]
        await pilot.store.refresh()
        pilot.resume()
        XCTAssertTrue(pilot.showingPack)
        XCTAssertTrue(pilot.awaitingResume)
        pilot.cancelPendingResume()
        await client.update(client.verified(.dates))
        XCTAssertTrue(pilot.showingPack)
        XCTAssertEqual(pilot.page, .home)
        XCTAssertEqual(pilot.game?.started, first.game?.started)
        pilot.resume()
        XCTAssertEqual(pilot.page, .game)
    }

    func testPausingClearsTheHighlightedAnswer() {
        let pilot = makePilot(url: checkpointURL(), client: TestStore())
        pilot.begin()
        pilot.pick = 2
        pilot.pause()
        XCTAssertTrue(pilot.covered)
        XCTAssertNil(pilot.pick)
        XCTAssertEqual(pilot.game?.phase, .answer)
    }

    func testPausingClearsTheGuesserHighlightAndUnspentDouble() {
        let pilot = makePilot(url: checkpointURL(), client: TestStore())
        pilot.begin()
        pilot.send(.answer(2))
        pilot.send(.ready)
        pilot.pick = 1
        pilot.double = true
        pilot.pause()
        XCTAssertNil(pilot.pick)
        XCTAssertFalse(pilot.double)
        XCTAssertEqual(pilot.game?.phase, .guess)
        XCTAssertTrue(pilot.game?.canDouble(.b) == true)
        pilot.covered = false
        pilot.send(.guess(2, doubled: true))
        pilot.send(.reveal)
        XCTAssertEqual(pilot.game?.score(.b), 2)
    }

    func testAfterFilmingHomeCanResumeWithoutRestoringAResultOrSharingPermission() throws {
        let url = checkpointURL()
        let pilot = makePilot(url: url, client: TestStore())
        pilot.begin()
        for _ in 1...6 {
            for action: Action in [.answer(0), .ready, .guess(0, doubled: false), .reveal, .next] {
                pilot.send(action)
            }
        }
        XCTAssertEqual(pilot.game?.phase, .finish)
        pilot.openRecap()
        pilot.recap.approve(try XCTUnwrap(pilot.recap.request))
        pilot.recap.approve(try XCTUnwrap(pilot.recap.request))
        XCTAssertEqual(pilot.recap.stage, .choose)

        let returned = makePilot(url: url, client: TestStore())
        XCTAssertEqual(returned.page, .home)
        XCTAssertNil(returned.game)
        XCTAssertTrue(returned.recap.canResume)
        returned.openRecap()
        XCTAssertTrue(returned.showingRecap)
        XCTAssertEqual(returned.recap.request?.player, .a)
        XCTAssertNil(returned.recap.shareURL)
        returned.recap.close()
        XCTAssertFalse(makePilot(url: url, client: TestStore()).recap.canResume)
    }

    func testEveryEpisodeHasItsOwnPrintableScene() {
        let pictures = Episode.allCases.compactMap { UIImage(resource: $0.artwork).pngData() }
        XCTAssertEqual(Set(pictures).count, Episode.allCases.count)
    }

    func testAccessIsCheckedAgainAfterSetupAndBeforeEveryPaidRestart() async throws {
        let client = TestStore()
        let pilot = makePilot(url: checkpointURL(), client: client)
        await client.connectivity(true)
        for date in pilot.pack {
            pilot.selection = date.id
            client.entitlements = []
            await pilot.store.refresh()
            pilot.begin()
            XCTAssertNil(pilot.game)
            XCTAssertTrue(pilot.showingPack)
            client.entitlements = [client.verified(.dates)]
            await pilot.store.refresh()
            pilot.begin()
            let original = try XCTUnwrap(pilot.game)
            XCTAssertEqual(original.deck.id, date.id)
            client.entitlements = []
            await pilot.store.refresh()
            pilot.begin(rematch: true)
            XCTAssertEqual(pilot.game?.started, original.started)
            pilot.reset()
        }
    }

    func testRestoringAfterColdLaunchResumesTheSameCheckpoint() async throws {
        let url = checkpointURL()
        let client = TestStore()
        let first = makePilot(url: url, client: client)
        await client.update(client.verified(.dates))
        first.selection = .order
        first.begin()
        for action: Action in [.answer(1), .ready, .guess(1, doubled: true), .reveal, .next] {
            first.send(action)
        }

        let restored = makePilot(url: url, client: client)
        restored.resume()
        await restored.store.refresh()
        XCTAssertTrue(restored.showingPack)
        client.entitlements = [client.verified(.dates)]
        await restored.store.restore()
        XCTAssertEqual(restored.page, .game)
        XCTAssertEqual(restored.game?.turn, 2)
        XCTAssertEqual(restored.game?.score(.b), 2)
        XCTAssertTrue(restored.covered)
        XCTAssertFalse(restored.showingPack)
    }

    func testSavedPaidDateWaitsForAccessAndFreePlayRemainsAvailable() async throws {
        let url = checkpointURL()
        let client = TestStore()
        let first = makePilot(url: url, client: client)
        await client.update(client.verified(.dates))
        first.selection = .style
        first.begin()
        first.send(.answer(2))

        let restored = makePilot(url: url, client: client)
        restored.resume()
        XCTAssertEqual(restored.page, .home)
        XCTAssertFalse(restored.showingPack)
        XCTAssertEqual(restored.game?.deck.id, .style)
        await client.update(client.verified(.dates))
        XCTAssertFalse(restored.showingPack)
        XCTAssertEqual(restored.page, .game)
        XCTAssertTrue(restored.covered)
        XCTAssertEqual(restored.game?.phase, .answer)

        await client.update(client.verified(.dates, signedAt: 2, revoked: true))
        restored.reset()
        restored.selection = .quick
        restored.begin()
        XCTAssertEqual(restored.game?.deck.id, .quick)
    }
}
