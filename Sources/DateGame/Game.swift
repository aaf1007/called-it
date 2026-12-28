import Foundation

public enum Player: String, Codable, Sendable, CaseIterable {
    case a, b
    public var other: Player { self == .a ? .b : .a }
    public var label: String { self == .a ? "Player A" : "Player B" }
}

public enum Phase: String, Codable, Sendable {
    case answer, pass, guess, together, reveal, exhausted, unscored
    case brief, away, firstVote, passVote, secondVote, togetherVotes, votes, finish
    public var canSkip: Bool { [.answer, .pass, .guess, .together].contains(self) }
}

public enum MissionStatus: String, Codable, Sendable {
    case upcoming, underway, skipped, completed, badge
}

public struct Outcome: Codable, Sendable, Equatable {
    public let promptID: String
    public let turn: Int
    public let guesser: Player
    public let doubled: Bool
    public let points: Int
}

public struct Reveal: Sendable {
    public let actual: String
    public let prediction: String
}

public struct Votes: Sendable {
    public let first: Bool
    public let second: Bool
}

public enum Action {
    case answer(Int)
    case ready
    case guess(Int, doubled: Bool)
    case reveal, next, skip, endUnscored
    case leave, startTimer, reunite
    case vote(Bool)
    case revealVotes, skipMission
}

public struct Game: Sendable {
    // This is the entire on-disk format. It deliberately has no place for private picks.
    private struct Checkpoint: Codable, Sendable {
        let episode: Episode
        let version: Int
        var order: [String]
        let starter: Player
        let started: Date
        var cursor = 0
        var turn = 1
        var phase = Phase.answer
        var scores: [Player: Int] = [.a: 0, .b: 0]
        var spent: Set<Player> = []
        var mission = MissionStatus.upcoming
        var deadline: Date?
        var last: Outcome?
        var upset: Outcome?

        func canResume(in deck: Deck) -> Bool {
            guard version == deck.version, order.count == deck.prompts.count,
                Set(order) == Set(deck.prompts.map(\.id)),
                (1...6).contains(turn), (turn - 1...order.count).contains(cursor),
                scores.count == Player.allCases.count, scores.values.allSatisfy({ (0...4).contains($0) }),
                deadline == nil || phase == .away
            else { return false }

            // Only exhaustion may have no drawable prompt. A skip stops the game
            // as soon as there are fewer prompts left than unscored questions.
            let remaining = order.count - cursor
            guard remaining >= 7 - turn || phase == .exhausted else { return false }
            switch phase {
            case .answer, .pass, .guess, .together:
                return true
            case .reveal:
                return last?.turn == turn && last?.promptID == order[cursor]
            case .brief:
                return deck.mission != nil && turn == 3 && mission == .upcoming
            case .away, .firstVote, .passVote, .secondVote, .togetherVotes:
                return deck.mission != nil && turn == 3 && mission == .underway
            case .votes:
                return deck.mission != nil && turn == 3 && (mission == .badge || mission == .completed)
            case .exhausted:
                return remaining == 6 - turn
            case .finish, .unscored:
                return false
            }
        }
    }

    public let deck: Deck
    private var state: Checkpoint
    // Rematch history lasts for this sitting only. The checkpoint already knows the current deal.
    private var earlierCards = Set<String>()
    public var turn: Int { state.turn }
    public var started: Date { state.started }
    public var phase: Phase { state.phase }
    public var starter: Player { state.starter }
    public var answerer: Player { turn.isMultiple(of: 2) ? starter.other : starter }
    public var guesser: Player { answerer.other }
    public var mission: MissionStatus { state.mission }
    public var deadline: Date? { state.deadline }
    public var last: Outcome? { state.last }
    public var upset: Outcome? { state.upset }
    public var prompt: Prompt? {
        guard state.order.indices.contains(state.cursor) else { return nil }
        return deck.prompts.first { $0.id == state.order[state.cursor] }
    }
    public func score(_ player: Player) -> Int { state.scores[player, default: 0] }
    public func canDouble(_ player: Player) -> Bool { !state.spent.contains(player) }
    public var winner: Player? {
        if score(.a) == score(.b) { return nil }
        return score(.a) > score(.b) ? .a : .b
    }

    private var answer: Int?
    private var guess: Int?
    private var doubled = false
    private var firstVote: Bool?
    private var secondVote: Bool?
    public private(set) var reveal: Reveal?
    public private(set) var votes: Votes?

    public init(deck: Deck, starter: Player = .a, now: Date = Date(), seed: UInt64) {
        self.deck = deck
        var random = ShuffleGenerator(value: seed)
        state = Checkpoint(
            episode: deck.id, version: deck.version,
            order: deck.prompts.map(\.id).shuffled(using: &random),
            starter: starter, started: now)
    }

    public func rematch(now: Date = Date(), seed: UInt64) -> Game {
        var next = Game(deck: deck, starter: starter.other, now: now, seed: seed)
        let recent = Set(state.order.prefix(state.cursor + 1))
        let seen = earlierCards.union(recent)
        let shuffled = next.state.order
        // Fill a short final deal from older cards before repeating the game just played.
        next.state.order =
            shuffled.filter { !seen.contains($0) }
            + shuffled.filter { seen.contains($0) && !recent.contains($0) }
            + shuffled.filter { recent.contains($0) }
        if seen.count < shuffled.count { next.earlierCards = seen }
        return next
    }

    public func checkpoint() throws -> Data { try JSONEncoder().encode(state) }

    public func expired(at now: Date) -> Bool { now.timeIntervalSince(started) >= 86400 }

    public init?(checkpoint: Data, now: Date = Date()) {
        guard let saved = try? JSONDecoder().decode(Checkpoint.self, from: checkpoint),
            now.timeIntervalSince(saved.started) < 86400,
            let deck = try? Deck.load(saved.episode), saved.canResume(in: deck)
        else { return nil }
        self.deck = deck
        state = saved
        // A pass or a pending vote cannot be resumed without the private data.
        switch phase {
        case .pass, .guess, .together: state.phase = .answer
        case .passVote, .secondVote, .togetherVotes: state.phase = .firstVote
        default: break
        }
    }

    @discardableResult
    public mutating func apply(_ action: Action, now: Date = Date()) -> Bool {
        switch (phase, action) {
        case (.answer, .answer(let index)) where (0..<4).contains(index):
            answer = index
            state.phase = .pass
        case (.pass, .ready): state.phase = .guess
        case (.guess, .guess(let index, let useDouble)):
            guard (0..<4).contains(index), !useDouble || canDouble(guesser) else { return false }
            guess = index
            doubled = useDouble
            state.phase = .together
        case (.together, .reveal):
            guard let answer, let guess, let prompt else { return false }
            let points = answer == guess ? (doubled ? 2 : 1) : 0
            let result = Outcome(
                promptID: prompt.id, turn: turn, guesser: guesser, doubled: doubled, points: points)
            if doubled { state.spent.insert(guesser) }
            if points == 0 && (upset == nil || (doubled && upset?.doubled == false)) {
                state.upset = result
            }
            state.scores[guesser, default: 0] += points
            state.last = result
            reveal = Reveal(actual: prompt.options[answer], prediction: prompt.options[guess])
            clearEntries()
            state.phase = .reveal
        case (.reveal, .next):
            reveal = nil
            if turn == 6 {
                state.phase = .finish
            } else if turn == 3 && deck.mission != nil {
                state.phase = .brief
            } else {
                advance()
            }
        case (_, .skip) where phase.canSkip:
            clearEntries()
            state.cursor += 1
            let enough = state.order.count - state.cursor >= 7 - turn
            state.phase = enough ? .answer : .exhausted
        case (.exhausted, .endUnscored): state.phase = .unscored
        case (.brief, .leave):
            state.mission = .underway
            state.phase = .away
        case (.away, .startTimer) where deadline == nil:
            state.deadline = now.addingTimeInterval(300)
        case (.away, .reunite):
            state.deadline = nil
            state.phase = .firstVote
        case (.firstVote, .vote(let hit)):
            firstVote = hit
            state.phase = .passVote
        case (.passVote, .ready): state.phase = .secondVote
        case (.secondVote, .vote(let hit)):
            secondVote = hit
            state.phase = .togetherVotes
        case (.togetherVotes, .revealVotes):
            guard let firstVote, let secondVote else { return false }
            votes = Votes(first: firstVote, second: secondVote)
            state.mission = firstVote && secondVote ? .badge : .completed
            self.firstVote = nil
            self.secondVote = nil
            state.phase = .votes
        case (.votes, .next):
            votes = nil
            advance()
        case (.brief, .skipMission), (.away, .skipMission), (.firstVote, .skipMission),
            (.passVote, .skipMission), (.secondVote, .skipMission), (.togetherVotes, .skipMission):
            state.deadline = nil
            firstVote = nil
            secondVote = nil
            state.mission = .skipped
            advance()
        default: return false
        }
        return true
    }

    private mutating func advance() {
        state.turn += 1
        state.cursor += 1
        state.phase = .answer
    }

    private mutating func clearEntries() {
        answer = nil
        guess = nil
        doubled = false
    }
}

private struct ShuffleGenerator: RandomNumberGenerator {
    var value: UInt64
    mutating func next() -> UInt64 {
        value = value &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
        return value
    }
}
