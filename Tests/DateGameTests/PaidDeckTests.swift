import Foundation
import Testing

@testable import DateGame

@Suite struct PaidDeckTests {
    static let pack: [Episode] = [.order, .style, .remix]

    // Mission steps in the order players take them.
    private let missionActions: [Action] = [
        .leave, .reunite, .vote(true), .ready, .vote(true), .revealVotes,
    ]

    private func play(_ game: inout Game, turns: Int) {
        for _ in 0..<turns {
            for action: Action in [.answer(1), .ready, .guess(1, doubled: false), .reveal, .next] {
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
        #expect(!mission.steps.isEmpty)
        #expect(deck.minutes > 0)
        #expect(mission.vote.hasSuffix("?"))

        let copy =
            [
                deck.title, deck.location, deck.cost, mission.title, mission.noSpend, mission.reunion,
                mission.vote, mission.badge,
            ] + mission.steps + deck.prompts.flatMap { [$0.question] + $0.options }
        for line in copy {
            #expect(!line.isEmpty)
            #expect(line == line.trimmingCharacters(in: .whitespacesAndNewlines))
        }
    }

    @Test(arguments: pack)
    func missionTimerSurvivesInterruptionAndNeverChangesTheScore(_ episode: Episode) throws {
        var game = try gameAtMission(episode)
        game.apply(.leave)
        game.apply(.startTimer, now: game.started)
        let afterExpiry = game.started.addingTimeInterval(310)
        let resumed = Game(checkpoint: try game.checkpoint(), now: afterExpiry)
        #expect(resumed?.deadline == game.started.addingTimeInterval(300))
        #expect(resumed?.phase == .away)
        #expect(resumed?.score(.a) == game.score(.a))
        #expect(resumed?.score(.b) == game.score(.b))
    }

    @Test(arguments: [Episode.style, .remix])
    func splitMissionsNameAMeetingSpot(_ episode: Episode) throws {
        let mission = try #require(try Deck.load(episode).mission)
        #expect(mission.steps.joined().contains("meeting spot"))
    }

    @Test(arguments: pack)
    func privateVotesProduceTheSameCheckpoint(_ episode: Episode) throws {
        var yes = try gameAtMission(episode)
        yes.apply(.leave)
        yes.apply(.reunite)
        var no = yes
        for action in [Action.vote(true), .ready, .vote(true)] { yes.apply(action) }
        for action in [Action.vote(false), .ready, .vote(false)] { no.apply(action) }
        let positive = try JSONSerialization.jsonObject(with: yes.checkpoint()) as? NSDictionary
        let negative = try JSONSerialization.jsonObject(with: no.checkpoint()) as? NSDictionary
        #expect(positive != nil && positive == negative)
    }

    @Test func nothingRepeatsBetweenDates() throws {
        let decks = try Episode.allCases.map(Deck.load)
        let missions = decks.compactMap(\.mission)
        let prompts = decks.flatMap(\.prompts)
        #expect(Set(prompts.map(\.id)).count == prompts.count)
        #expect(Set(prompts.map(\.question)).count == prompts.count)
        #expect(Set(decks.map(\.title)).count == decks.count)
        for detail: KeyPath<Mission, String> in [\.title, \.vote, \.badge] {
            #expect(Set(missions.map { $0[keyPath: detail] }).count == missions.count)
        }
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
