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

    func testNewPlayersSeeTwoFreeDatesAndCanReadAllThreeSamples() {
        let pilot = Pilot(checkpointURL: checkpointURL(), store: .init(client: TestStore()))
        XCTAssertEqual(pilot.decks.map(\.id), [.quick, .snack])
        XCTAssertEqual(pilot.pack.map(\.id), [.order, .style, .remix])
        XCTAssertTrue(pilot.pack.allSatisfy { $0.mission != nil && !$0.prompts.isEmpty })
    }

    func testEveryEpisodeHasItsOwnPrintableScene() {
        let pictures = Episode.allCases.compactMap { UIImage(resource: $0.artwork).pngData() }
        XCTAssertEqual(Set(pictures).count, Episode.allCases.count)
    }

    func testAccessIsCheckedAgainAfterSetupAndBeforeEveryPaidRestart() async throws {
        let client = TestStore()
        let pilot = Pilot(checkpointURL: checkpointURL(), store: .init(client: client))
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

    func testSavedPaidDateWaitsForAccessAndFreePlayRemainsAvailable() async throws {
        let url = checkpointURL()
        let client = TestStore()
        let first = Pilot(checkpointURL: url, store: .init(client: client))
        await client.update(client.verified(.dates))
        first.selection = .style
        first.begin()
        first.send(.answer(2))

        let restored = Pilot(checkpointURL: url, store: .init(client: client))
        restored.resume()
        XCTAssertEqual(restored.page, .home)
        XCTAssertEqual(restored.game?.deck.id, .style)
        await client.update(client.verified(.dates))
        restored.resume()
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
