import XCTest

@testable import CalledIt

final class SnoodleWidgetTests: XCTestCase {
    private let home = String(repeating: "a", count: 43)

    func testProjectionKeepsOnlyOpaqueIDsAndAnApprovedGame() throws {
        let data = try JSONSerialization.data(withJSONObject: [
            "home": home, "partner": "An unneeded name", "mail": "mail-42",
            "hug": "hug-1", "game": "Word Bloom", "challenge": "play-7",
            "privateNote": "Surprise!", "answer": "Secret answer",
        ])
        let state = try JSONDecoder().decode(SnoodleWidgetState.self, from: data)
        XCTAssertTrue(state.isValid(for: home))
        XCTAssertFalse(state.isValid(for: home + "b"))
        let projected = String(decoding: try JSONEncoder().encode(state), as: UTF8.self)
        for privateText in [
            "partner", "privateNote", "answer", "unneeded name", "Surprise!", "Secret answer",
        ] {
            XCTAssertFalse(projected.contains(privateText))
        }
        XCTAssertEqual(state.game, .bloom)
        XCTAssertEqual(state.challenge, "play-7")
        XCTAssertEqual(state.mail, "mail-42")
        XCTAssertEqual(state.hug, "hug-1")
    }

    func testBadgeExpiryDoesNotDependOnOpeningTheApp() throws {
        let state = SnoodleWidgetState(home: home, mail: "mail-1", hug: nil, game: nil, challenge: nil)
        let time = Date()
        let value = SnoodleWidgetSnapshot(
            connectionID: UUID(), state: state, verifiedAt: time, confirmationEnds: nil)
        XCTAssertFalse(value.isCurrent(at: time.addingTimeInterval(-0.1)))
        XCTAssertTrue(value.isCurrent(at: time.addingTimeInterval(1799)))
        XCTAssertFalse(value.isCurrent(at: time.addingTimeInterval(1800)))
    }

    func testWrongDeliveryTypeOrWrongOriginInvalidatesLink() throws {
        let mail = SnoodleWidgetState(home: home, mail: "hug-1", hug: nil, game: nil, challenge: nil)
        let game = SnoodleWidgetState(home: home, mail: nil, hug: nil, game: .shop, challenge: nil)
        XCTAssertFalse(mail.isValid(for: home))
        XCTAssertFalse(game.isValid(for: home))
        for bad in ["http://example.com", "https://u@example.com", "https://example.com/share?q=1"] {
            let access = SnoodleWidgetAccess(origin: try XCTUnwrap(URL(string: bad)), home: home, grant: home)
            XCTAssertFalse(access.isValid)
        }
    }
}
