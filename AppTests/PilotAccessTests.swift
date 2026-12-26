import DateGame
import UIKit
import XCTest
@testable import CalledIt

@MainActor
final class PilotAccessTests: XCTestCase {
    private func checkpointURL() -> URL {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        addTeardownBlock { try? FileManager.default.removeItem(at: folder) }
        return folder.appending(path: "game.json")
    }

    func testNewPlayersSeeTwoFreeDatesAndCanReadAllThreeSamples() {
        let pilot = Pilot(checkpointURL: checkpointURL())
        XCTAssertEqual(pilot.decks.map(\.id), [.quick, .snack])
        XCTAssertEqual(pilot.pack.map(\.id), [.order, .style, .remix])
        XCTAssertTrue(pilot.pack.allSatisfy { $0.mission != nil && !$0.prompts.isEmpty })
    }

    func testEveryEpisodeHasItsOwnPrintableScene() {
        let pictures = Episode.allCases.compactMap { UIImage(resource: $0.artwork).pngData() }
        XCTAssertEqual(Set(pictures).count, Episode.allCases.count)
    }

    func testAccessIsCheckedAgainAfterSetupAndBeforeEveryPaidRestart() throws {
        var owned = true
        let pilot = Pilot(checkpointURL: checkpointURL(), ownsPack: { owned })
        for date in pilot.pack {
            pilot.selection = date.id
            owned = false
            pilot.begin()
            XCTAssertNil(pilot.game)
            XCTAssertTrue(pilot.showingPack)
            owned = true
            pilot.begin()
            let original = try XCTUnwrap(pilot.game)
            XCTAssertEqual(original.deck.id, date.id)
            owned = false
            pilot.begin(rematch: true)
            XCTAssertEqual(pilot.game?.started, original.started)
            pilot.reset()
        }
    }

    func testSavedPaidDateWaitsForAccessAndFreePlayRemainsAvailable() throws {
        let url = checkpointURL()
        let first = Pilot(checkpointURL: url, ownsPack: { true })
        first.selection = .style
        first.begin()
        first.send(.answer(2))

        var owned = false
        let restored = Pilot(checkpointURL: url, ownsPack: { owned })
        restored.resume()
        XCTAssertEqual(restored.page, .home)
        XCTAssertEqual(restored.game?.deck.id, .style)
        owned = true
        restored.resume()
        XCTAssertEqual(restored.page, .game)
        XCTAssertTrue(restored.covered)
        XCTAssertEqual(restored.game?.phase, .answer)

        owned = false
        restored.reset()
        restored.selection = .quick
        restored.begin()
        XCTAssertEqual(restored.game?.deck.id, .quick)
    }
}
