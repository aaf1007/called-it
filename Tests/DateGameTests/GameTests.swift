import Foundation
import Testing

@testable import DateGame

private func newGame(_ id: Episode = .quick, starter: Player = .a) throws -> Game {
    Game(deck: try Deck.load(id), starter: starter, seed: 123)
}

private func play(_ game: inout Game, match: Bool = true, double: Bool = false) {
    for action: Action in [.answer(2), .ready, .guess(match ? 2 : 0, doubled: double), .reveal] {
        #expect(game.apply(action) == true)
    }
}

@Test(arguments: Episode.allCases)
func contentAndMaximum(_ episode: Episode) throws {
    var game = try newGame(episode, starter: .b)
    #expect(Set(game.deck.prompts.map(\.question)).count == game.deck.prompts.count)
    for turn in 1...6 {
        #expect(game.answerer == (turn.isMultiple(of: 2) ? .a : .b))
        let otherScore = game.score(game.answerer)
        play(&game, double: turn <= 2)
        #expect(game.score(game.answerer) == otherScore)
        #expect(!game.apply(.reveal) == true)
        #expect(!game.canDouble(game.guesser))
        let restored = try #require(Game(checkpoint: game.checkpoint()))
        #expect(restored.reveal == nil)
        #expect(restored.last == game.last)
        game = restored
        #expect(!game.apply(.reveal) == true)
        game.apply(.next)
        if game.phase == .brief { game.apply(.skipMission) }
    }
    #expect(game.phase == .finish)
    #expect(game.upset == nil)
    #expect(game.score(.a) == 4 && game.score(.b) == 4)
    #expect(game.winner == nil)
    #expect(try Game(checkpoint: game.checkpoint()) == nil)
}

@Test func workedTie() throws {
    var game = try newGame()
    for turn in 1...6 {
        play(&game, match: turn != 4, double: turn == 2)
        game.apply(.next)
    }
    #expect(game.score(.a) == 3 && game.score(.b) == 3)
    #expect(game.winner == nil)
    #expect(game.upset?.turn == 4)
}

@Test func firstMissedDoubleWins() throws {
    var game = try newGame()
    for turn in 1...6 {
        play(&game, match: turn == 6, double: turn == 2 || turn == 3)
        game.apply(.next)
    }
    #expect(game.upset?.turn == 2)
    #expect(game.deck.prompts.contains { $0.id == game.upset?.promptID })
    #expect(game.winner == .a)
    #expect(!game.canDouble(.a) && !game.canDouble(.b))
}

@Test(arguments: 0...3)
func skipBeforeReveal(_ count: Int) throws {
    var game = try newGame(.snack)
    var seen = Set<String>()
    for _ in 1...7 {
        let id = try #require(game.prompt?.id)
        #expect(seen.insert(id).inserted)
        for action in [Action.answer(0), .ready, .guess(1, doubled: true)].prefix(count) {
            game.apply(action)
        }
        #expect(game.apply(.skip) == true)
        #expect(game.canDouble(.b) && game.answerer == .a && game.turn == 1)
    }
    #expect(game.phase == .exhausted)
    #expect(game.apply(.endUnscored) == true)
}

@Test func privateAndExpiring() throws {
    var game = try newGame()
    play(&game, double: true)
    game.apply(.next)
    for action: Action in [.answer(3), .ready, .guess(1, doubled: true)] {
        game.apply(action)
        let data = try game.checkpoint()
        let saved = try #require(Game(checkpoint: data))
        #expect(saved.phase == .answer && saved.turn == 2)
        #expect(saved.score(.b) == 2 && saved.canDouble(.a))
        #expect(saved.prompt?.id == game.prompt?.id)
        #expect(Game(checkpoint: data, now: game.started.addingTimeInterval(86400)) == nil)
    }
}

@Test(arguments: [true, false])
func mission(_ hit: Bool) throws {
    var game = try newGame(.snack)
    for _ in 0..<3 {
        play(&game)
        game.apply(.next)
    }
    #expect(game.phase == .brief)
    game.apply(.leave)
    game.apply(.startTimer, now: game.started)
    game = try #require(Game(checkpoint: game.checkpoint(), now: game.started.addingTimeInterval(350)))
    #expect(game.deadline == game.started.addingTimeInterval(300))
    #expect(!game.apply(.startTimer) == true)
    game.apply(.reunite)
    game.apply(.vote(true))
    game.apply(.ready)
    game.apply(.vote(hit))
    #expect(game.votes == nil)
    #expect(try Game(checkpoint: game.checkpoint())?.phase == .firstVote)
    game.apply(.revealVotes)
    #expect(game.mission == (hit ? .badge : .completed))
    #expect(game.votes?.second == hit)
    game.apply(.next)
    #expect(game.turn == 4 && game.score(.a) == 1 && game.score(.b) == 2)
}

@Test func lockedDoubleCannotBeReused() throws {
    var game = try newGame()
    play(&game, match: false, double: true)
    game.apply(.next)
    play(&game)
    game.apply(.next)
    game.apply(.answer(0))
    game.apply(.ready)
    let accepted = game.apply(.guess(0, doubled: true))
    #expect(!accepted)
    #expect(game.phase == .guess)
    game.apply(.guess(0, doubled: false))
    game.apply(.reveal)
    #expect(game.score(.b) == 1)
}

@Test(arguments: 0...6)
func missionSkipPreservesRolesAndScore(_ step: Int) throws {
    var game = try newGame(.snack, starter: .b)
    for _ in 1...3 {
        play(&game)
        game.apply(.next)
    }
    for action in [Action.leave, .startTimer, .reunite, .vote(false), .ready, .vote(true)].prefix(step) {
        game.apply(action)
    }
    game.apply(.skipMission)
    #expect(game.turn == 4 && game.answerer == .a && game.phase == .answer)
    #expect(game.mission == .skipped && game.deadline == nil)
    #expect(game.score(.a) == 2 && game.score(.b) == 1)
    #expect(game.votes == nil)
}

@Test func allDistinctThroughLastReplacement() throws {
    var game = try newGame()
    var seen = Set<String>()
    for _ in 1...6 {
        for _ in 0..<3 {
            let id = try #require(game.prompt?.id)
            #expect(seen.insert(id).inserted)
            game.apply(.skip)
        }
        let id = try #require(game.prompt?.id)
        #expect(seen.insert(id).inserted)
        play(&game)
        game.apply(.next)
    }
    #expect(seen.count == 24 && game.phase == .finish)
}

private enum BadCheckpoint: CaseIterable { case endCursor, emptyReveal, unexpectedMission, invalidScore }

@Test(arguments: BadCheckpoint.allCases)
private func recoveryRejectsStatesThatCannotBePlayed(_ fault: BadCheckpoint) throws {
    let game = try newGame()
    let payload = try game.checkpoint()
    var raw = try #require(JSONSerialization.jsonObject(with: payload) as? [String: Any])
    let control = try JSONSerialization.data(withJSONObject: raw)
    let roundTrip = try #require(Game(checkpoint: control))
    #expect(roundTrip.phase == .answer && roundTrip.prompt?.id == game.prompt?.id)
    switch fault {
    case .endCursor: raw["cursor"] = game.deck.prompts.count
    case .emptyReveal: raw["phase"] = "reveal"
    case .unexpectedMission: raw["phase"] = "brief"
    case .invalidScore: raw["scores"] = ["a", 5, "b", 0] as [Any]
    }
    let data = try JSONSerialization.data(withJSONObject: raw)
    #expect(Game(checkpoint: data) == nil)
}

@Test(arguments: [Episode.snack, .order, .style, .remix])
func missionRestoresFromBriefThroughSharedResult(_ episode: Episode) throws {
    var game = try newGame(episode)
    for _ in 0..<3 {
        play(&game)
        game.apply(.next)
    }
    game = try #require(Game(checkpoint: game.checkpoint()))
    #expect(game.phase == .brief)
    game.apply(.leave)
    game.apply(.reunite)
    game = try #require(Game(checkpoint: game.checkpoint()))
    #expect(game.phase == .firstVote)
    for action: Action in [.vote(true), .ready, .vote(false), .revealVotes] {
        let accepted = game.apply(action)
        #expect(accepted)
    }
    game = try #require(Game(checkpoint: game.checkpoint()))
    #expect(game.phase == .votes && game.mission == .completed)
    #expect(game.votes == nil)
    game.apply(.next)
    #expect(game.turn == 4 && game.phase == .answer)
    #expect(game.score(.a) == 1 && game.score(.b) == 2)
}

@Test func exhaustedOnTheLastQuestionCanStillFinishWithoutScoresAfterRestart() throws {
    var game = try newGame()
    for _ in 1...5 {
        play(&game)
        game.apply(.next)
    }
    for _ in 5..<game.deck.prompts.count { game.apply(.skip) }
    #expect(game.phase == .exhausted)
    #expect(game.prompt == nil)
    var restored = try #require(Game(checkpoint: game.checkpoint()))
    let accepted = restored.apply(.endUnscored)
    #expect(accepted)
}

@Test(arguments: Episode.allCases)
func rematchUsesEveryCardBeforeRepeating(_ episode: Episode) throws {
    let deck = try Deck.load(episode)
    var game = Game(deck: deck, seed: 18)
    var played = Set<String>()
    var previous = Set<String>()
    for i in 0..<(deck.prompts.count / 6 + 1) {
        var next = Set<String>()
        for _ in 0..<6 {
            let cardID = try #require(game.prompt?.id)
            #expect(!previous.contains(cardID))
            #expect(next.insert(cardID).inserted == true)
            if i < deck.prompts.count / 6 { #expect(played.insert(cardID).inserted == true) }
            play(&game)
            #expect(game.apply(.next) == true)
            if game.phase == .brief { #expect(game.apply(.skipMission) == true) }
        }
        previous = next
        #expect(game.phase == .finish)
        let lastStarter = game.starter
        game = game.rematch(seed: 18)
        #expect(game.starter == lastStarter.other)
        #expect(game.score(.a) == 0 && game.score(.b) == 0)
        #expect(try Game(checkpoint: game.checkpoint()) != nil)
    }
    #expect(played.count == deck.prompts.count)
}

@Test func skippedAndResumedRematchKeepsAValidDeckAndPrefersNewCards() throws {
    var game = try newGame(.snack)
    var seen = Set<String>()
    for index in 0..<7 {
        seen.insert(try #require(game.prompt?.id))
        if index == 0 {
            #expect(game.apply(.skip) == true)
            continue
        }
        play(&game)
        #expect(game.apply(.next) == true)
        if game.phase == .brief { #expect(game.apply(.skipMission) == true) }
        if index == 4 { game = try #require(Game(checkpoint: game.checkpoint())) }
    }
    game = game.rematch(seed: 124)
    for _ in 0..<5 {
        let id = try #require(game.prompt?.id)
        #expect(!seen.contains(id))
        play(&game)
        #expect(game.apply(.next) == true)
        if game.phase == .brief { #expect(game.apply(.skipMission) == true) }
    }
}
