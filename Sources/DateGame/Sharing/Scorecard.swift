/// Only the episode identifier and final totals cross into the renderer.
public struct Scorecard: Equatable, Sendable {
    public let episode: Episode
    public let scoreA: Int
    public let scoreB: Int

    public init?(game: Game) {
        guard game.phase == .finish else { return nil }
        episode = game.deck.id
        scoreA = game.score(.a)
        scoreB = game.score(.b)
    }

    public var title: String {
        switch episode {
        case .quick: "Quick Show"
        case .snack: "Snack Run"
        case .order: "Order for Me"
        case .style: "Style Swap"
        case .remix: "First Date Remix"
        }
    }

    public var challenge: String {
        switch episode {
        case .quick: "Can you two call all six?"
        case .snack: "Can you two pick each other’s movie snacks?"
        case .order: "Can you two guess each other’s go-to order?"
        case .style: "Can you two style each other for date night?"
        case .remix: "Can you two bring back a favourite date?"
        }
    }
}
