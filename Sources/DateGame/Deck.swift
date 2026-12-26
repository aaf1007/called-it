import Foundation

public enum Episode: String, Codable, CaseIterable, Sendable {
    case quick, snack, order, style, remix

    // The one-time purchase unlocks these dates together.
    public var isPack: Bool {
        switch self {
        case .quick, .snack: false
        case .order, .style, .remix: true
        }
    }
}

public struct Prompt: Codable, Sendable {
    public let id: String
    public let question: String
    public let options: [String]
}

public struct Mission: Codable, Sendable {
    public let title: String
    public let steps: [String]
    public var brief: String { (steps + [noSpend]).joined(separator: " ") }
    public let noSpend: String
    public let reunion: String
    public let vote: String
    public let badge: String
}

public struct Deck: Codable, Identifiable, Sendable {
    public let id: Episode
    public let version: Int
    public let title: String
    public let minutes: Int
    public let location: String
    public let cost: String
    public let mission: Mission?
    public let prompts: [Prompt]

    public static func load(_ id: Episode) throws -> Deck {
        guard let url = Bundle.module.url(forResource: id.rawValue, withExtension: "json") else {
            throw DeckError.missing(id)
        }
        let deck = try JSONDecoder().decode(Deck.self, from: Data(contentsOf: url))
        guard deck.id == id, deck.version == 1,
            (deck.mission == nil) == (id == .quick),
            deck.prompts.count == (id == .quick ? 24 : 12),
            Set(deck.prompts.map(\.id)).count == deck.prompts.count,
            deck.prompts.allSatisfy({ $0.options.count == 4 && Set($0.options).count == 4 })
        else { throw DeckError.invalid(id) }
        return deck
    }
    public enum DeckError: Error {
        case missing(Episode)
        case invalid(Episode)
    }
}
