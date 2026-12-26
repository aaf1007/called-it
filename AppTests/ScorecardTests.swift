import DateGame
import SwiftUI
import XCTest

@testable import CalledIt

final class ScorecardTests: XCTestCase {
    @MainActor
    func testEveryEpisodeRendersAtStorySize() throws {
        for episode in Episode.allCases {
            let card = try finishedCard(deck: Deck.load(episode), pick: 1)
            let image = try XCTUnwrap(ScorecardRenderer.image(for: card, artwork: .television))
            let pixels = try XCTUnwrap(image.cgImage)
            XCTAssertEqual(pixels.width, 1080, episode.rawValue)
            XCTAssertEqual(pixels.height, 1920, episode.rawValue)
            XCTAssertEqual(image.imageOrientation, .up)
        }
    }

    @MainActor
    func testDifferentPrivateContentProducesIdenticalPixels() throws {
        let deck = try Deck.load(.snack)
        let original = try finishedCard(deck: deck, pick: 1)
        let encoded = try JSONEncoder().encode(deck)
        var copy = try XCTUnwrap(JSONSerialization.jsonObject(with: encoded) as? [String: Any])
        copy["title"] = "Private nickname"
        copy["prompts"] = deck.prompts.map { prompt in
            ["id": prompt.id, "question": "Private question", "options": ["A", "B", "C", "D"]] as [String: Any]
        }
        let changedDeck = try JSONDecoder().decode(Deck.self, from: JSONSerialization.data(withJSONObject: copy))
        XCTAssertNotEqual(changedDeck.title, deck.title)
        let changed = try finishedCard(deck: changedDeck, pick: 2)
        XCTAssertEqual(original, changed)
        let first = try XCTUnwrap(ScorecardRenderer.image(for: original, artwork: .cart)?.pngData())
        let second = try XCTUnwrap(ScorecardRenderer.image(for: changed, artwork: .cart)?.pngData())
        XCTAssertEqual(first, second)
    }

    private func finishedCard(deck: Deck, pick: Int) throws -> Scorecard {
        var game = Game(deck: deck, seed: UInt64(pick))
        for _ in 1...6 {
            if game.phase == .brief {
                for action: Action in [
                    .leave, .reunite, .vote(pick == 1), .ready, .vote(true), .revealVotes, .next
                ] {
                    XCTAssertTrue(game.apply(action))
                }
            }
            for action: Action in [.answer(pick), .ready, .guess(pick, doubled: false), .reveal, .next] {
                XCTAssertTrue(game.apply(action))
            }
        }
        return try XCTUnwrap(Scorecard(game: game))
    }
}
