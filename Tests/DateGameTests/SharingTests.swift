import Testing

@testable import DateGame

@Suite struct SharingTests {
    @Test(arguments: Episode.allCases)
    func onlyFinishedScoresBecomeCards(_ episode: Episode) throws {
        var game = Game(deck: try Deck.load(episode), starter: .b, seed: 1)
        for turn in 1...6 {
            if game.phase == .brief { #expect(game.apply(.skipMission) == true) }
            for action: Action in [
                .answer(1), .ready, .guess(game.guesser == .a ? 1 : 3, doubled: turn == 1), .reveal, .next,
            ] {
                #expect(Scorecard(game: game) == nil)
                #expect(game.apply(action) == true)
            }
        }

        let card = try #require(Scorecard(game: game))
        #expect(card.episode == episode)
        #expect(card.title == game.deck.title)
        #expect(card.scoreA == 4)
        #expect(card.scoreB == 0)
        #expect(!card.challenge.isEmpty)
        #expect(card.challenge.count < 60)
    }

    @Test func unscoredFinishHasNoCard() throws {
        var game = Game(deck: try Deck.load(.snack), seed: 1)
        while game.apply(.skip) {}
        #expect(game.apply(.endUnscored) == true)
        #expect(Scorecard(game: game) == nil)
    }

    @Test func approvalIsOrderedAndSingleUse() throws {
        var consent = DoubleConsent()
        let first = try #require(consent.request)
        #expect(first.player == .a)
        #expect(consent.approve(first) == .handoff)
        #expect(consent.approve(first) == .ignored)
        let second = try #require(consent.request)
        #expect(second.player == .b)
        #expect(consent.approve(second) == .authorized)
        #expect(consent.request == nil)
        #expect(consent.approve(second) == .ignored)
        #expect(consent.approve(first) == .ignored)
    }

    @Test func approvalsCannotCrossPreviews() throws {
        var other = DoubleConsent()
        let first = try #require(DoubleConsent().request)
        #expect(other.approve(first) == .ignored)
        #expect(other.request?.player == .a)
    }

    @Test(arguments: 0...2)
    func restartingInvalidatesBothButtons(after approvals: Int) throws {
        var consent = DoubleConsent()
        let first = try #require(consent.request)
        if approvals > 0 { _ = consent.approve(first) }
        let pending = try #require(consent.request)
        if approvals == 2 { _ = consent.approve(pending) }

        consent.reset()
        #expect(consent.approve(first) == .ignored)
        #expect(consent.request?.player == .a)
        #expect(consent.approve(try #require(consent.request)) == .handoff)
        #expect(consent.approve(pending) == .ignored)
        #expect(consent.approve(try #require(consent.request)) == .authorized)
    }
}
