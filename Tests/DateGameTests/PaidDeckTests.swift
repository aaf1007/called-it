import Foundation
import Testing

@testable import DateGame

@Suite struct PaidDeckTests {
    static let pack: [Episode] = [.order, .style, .remix]

    // Every step that can precede a mission skip, in the order players take them.
    private let missionActions: [Action] = [
        .leave, .reunite, .vote(true), .ready, .vote(true), .revealVotes
    ]

    private func play(_ game: inout Game, turns: Int, match: Bool = true) {
        for _ in 0..<turns {
            for action: Action in [.answer(1), .ready, .guess(match ? 1 : 3, doubled: false), .reveal, .next] {
                #expect(game.apply(action) == true)
            }
        }
    }

    private func gameAtMission(_ episode: Episode) throws -> Game {
        var game = Game(deck: try Deck.load(episode), seed: 7)
        play(&game, turns: 3)
        #expect(game.phase == .brief && game.mission == .upcoming)
        return game
    }

    private func finish(_ game: inout Game) {
        #expect(game.phase == .answer && game.turn == 4 && game.answerer == .b)
        play(&game, turns: 3)
        #expect(game.phase == .finish)
        #expect(game.score(.a) == 3 && game.score(.b) == 3)
    }

    @Test(arguments: ["order", "style", "remix"])
    func packDateIsPlayable(_ id: String) throws {
        let episode = try #require(Episode(rawValue: id))
        let deck = try Deck.load(episode)
        #expect(deck.prompts.count == 12)
        #expect(deck.mission != nil)
    }

    @Test func onlyTheThreeNewDatesNeedThePack() {
        #expect(Episode.allCases.filter(\.isPack) == Self.pack)
        #expect(Episode.allCases.filter { !$0.isPack } == [.quick, .snack])
    }

    @Test(arguments: pack)
    func copyIsComplete(_ episode: Episode) throws {
        let deck = try Deck.load(episode)
        let mission = try #require(deck.mission)
        #expect(mission.steps.count == 3)
        #expect((15...30).contains(deck.minutes))
        #expect(deck.cost.contains("No purchase needed"))
        #expect(mission.noSpend.contains("No photo or purchase needed"))
        #expect(mission.reunion.contains("vote privately"))
        #expect(mission.vote.hasSuffix("?"))

        let copy =
            [
                deck.title, deck.location, deck.cost, mission.title, mission.noSpend, mission.reunion,
                mission.vote, mission.badge
            ] + mission.steps + deck.prompts.flatMap { [$0.question] + $0.options }
        for line in copy {
            #expect(!line.isEmpty)
            #expect(line == line.trimmingCharacters(in: .whitespacesAndNewlines))
            #expect(!line.contains("'") && !line.contains("\""), "Use curly punctuation: \(line)")
        }
    }

    @Test(arguments: pack)
    func missionBelongsToItsOwnDate(_ episode: Episode) throws {
        let mission = try #require(try Deck.load(episode).mission)
        let copy = [mission.title, mission.brief, mission.reunion, mission.vote, mission.badge]
            .joined(separator: " ").lowercased()
        // These dates have no countdown, so their instructions cannot promise one.
        for word in ["snack", "grocery", "store", "timer", "minute"] {
            #expect(!copy.contains(word), "\(episode) mentions \(word)")
        }
    }

    @Test(arguments: [Episode.style, .remix])
    func splittingUpSettlesWhoKeepsThePhone(_ episode: Episode) throws {
        let mission = try #require(try Deck.load(episode).mission)
        #expect(mission.brief.contains("One person keeps the phone"))
    }

    @Test func remixCanBePlayedAnywhereSoItNeedsAMeetingSpot() throws {
        let mission = try #require(try Deck.load(.remix).mission)
        #expect(mission.brief.contains("Agree on a meeting spot"))
    }

    @Test func nothingRepeatsBetweenDates() throws {
        let decks = try Episode.allCases.map(Deck.load)
        let missions = decks.compactMap(\.mission)
        let prompts = decks.flatMap(\.prompts)
        #expect(Set(prompts.map(\.id)).count == prompts.count)
        #expect(Set(prompts.map(\.question)).count == prompts.count)
        #expect(Set(decks.map(\.title)).count == decks.count)
        for detail: KeyPath<Mission, String> in [\.title, \.vote, \.badge, \.reunion, \.noSpend] {
            #expect(Set(missions.map { $0[keyPath: detail] }).count == missions.count)
        }
        // Options may recur across dates, but each question needs its own set.
        #expect(Set(prompts.map { Set($0.options) }).count == prompts.count)
    }

    @Test(arguments: pack)
    func twoHitsEarnTheBadge(_ episode: Episode) throws {
        var game = try gameAtMission(episode)
        for action in missionActions { #expect(game.apply(action) == true) }
        #expect(game.phase == .votes && game.mission == .badge)
        #expect(game.apply(.next) == true)
        finish(&game)
        #expect(game.mission == .badge)
    }

    @Test(arguments: pack)
    func oneMissCompletesWithoutTheBadge(_ episode: Episode) throws {
        var game = try gameAtMission(episode)
        for action: Action in [.leave, .reunite, .vote(true), .ready, .vote(false), .revealVotes, .next] {
            #expect(game.apply(action) == true)
        }
        finish(&game)
        #expect(game.mission == .completed)
    }

    @Test(arguments: pack, 0...5)
    func missionCanBeSkippedAtAnyStep(_ episode: Episode, _ step: Int) throws {
        var game = try gameAtMission(episode)
        for action in missionActions.prefix(step) { #expect(game.apply(action) == true) }
        #expect(game.apply(.skipMission) == true)
        #expect(game.mission == .skipped && game.votes == nil)
        finish(&game)
    }

    @Test(arguments: pack, 0...6)
    func missionResumesFromItsCheckpoint(_ episode: Episode, _ step: Int) throws {
        // Private votes are never saved, so an interrupted vote starts over.
        let resumed: [Phase] = [.brief, .away, .firstVote, .firstVote, .firstVote, .firstVote, .votes]
        var game = try gameAtMission(episode)
        for action in missionActions.prefix(step) { #expect(game.apply(action) == true) }

        game = try #require(Game(checkpoint: game.checkpoint()))
        #expect(game.deck.id == episode)
        #expect(game.phase == resumed[step])
        #expect(game.votes == nil)

        let completedSteps = min(step, 2)
        if game.phase != .votes {
            for action in missionActions.dropFirst(completedSteps) {
                #expect(game.apply(action) == true)
            }
        }
        #expect(game.apply(.next) == true)
        finish(&game)
        #expect(game.mission == .badge)
        #expect(try Game(checkpoint: game.checkpoint()) == nil)
    }

    @Test(arguments: pack)
    func quizResumesAndSkipsOnEveryTurn(_ episode: Episode) throws {
        var game = Game(deck: try Deck.load(episode), seed: 7)
        for turn in 1...6 {
            let prompt = try #require(game.prompt)
            #expect(game.apply(.answer(1)) == true)
            game = try #require(Game(checkpoint: game.checkpoint()))
            #expect(game.phase == .answer && game.turn == turn && game.prompt?.id == prompt.id)

            // Twelve prompts leave exactly one replacement for each turn.
            #expect(game.apply(.skip) == true)
            #expect(game.phase == .answer && game.turn == turn && game.prompt?.id != prompt.id)
            play(&game, turns: 1)
            if game.phase == .brief { #expect(game.apply(.skipMission) == true) }
        }
        #expect(game.phase == .finish)
    }
}
