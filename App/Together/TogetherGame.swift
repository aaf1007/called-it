import DateGame
import SwiftUI

enum TogetherGame: String, CaseIterable, Identifiable {
    case show, room, climb, crossing, silly, lights, alibi, memory, exhibit, undercover, shift, draft, movie

    var id: String { rawValue }

    var title: String {
        switch self {
        case .show: "The Five-Minute Show"
        case .room: "Our Place"
        case .climb: "Skyward Tails"
        case .crossing: "Picnic Crossing"
        case .silly: "Silly Five"
        case .lights: "Glow Patrol"
        case .alibi: "Bad Alibi"
        case .memory: "You Know the One"
        case .exhibit: "Exhibit A"
        case .undercover: "Snack Run Undercover"
        case .shift: "Split Shift"
        case .draft: "Date Draft"
        case .movie: "Movie Night"
        }
    }

    var detail: String {
        switch self {
        case .show: "Three games. One inside joke."
        case .room: "Dress up, decorate and raise a pet."
        case .climb: "Two climbers, one springy rope."
        case .crossing: "Dodge traffic and meet in the middle."
        case .silly: "Make five bets on each other."
        case .lights: "Guide little lights home together."
        case .alibi: "Pick an excuse and sell your story."
        case .memory: "Name a memory in five words or less."
        case .exhibit: "What does that object say about you?"
        case .undercover: "A snack hunt with a secret brief."
        case .shift: "Run a diner with half the information."
        case .draft: "Spend five tokens to plan your date."
        case .movie: "Start, pause and catch up together."
        }
    }

    var artwork: ImageResource {
        switch self {
        case .show: .highFive
        case .room: .ourPlace
        case .climb: .skyward
        case .crossing: .picnic
        case .silly: .sillyFive
        case .lights: .fireflies
        case .alibi: .oops
        case .memory: .photoStrip
        case .exhibit: .letter
        case .undercover: .groceries
        case .shift: .bistro
        case .draft: .medal
        case .movie: .movieNight
        }
    }

    var paper: Color {
        switch self {
        case .show, .memory, .lights: .periwinkle
        case .room, .alibi, .draft: .peach
        case .climb, .exhibit, .movie: Color(hex: 0xD2EDFF)
        case .crossing, .shift: Color(hex: 0xD8EFDB)
        case .silly, .undercover: .butter
        }
    }
}

struct TogetherLaunch: Identifiable {
    let id = UUID()
    let selected: String
    let date: Deck?
    let players: [String]?

    init(_ game: TogetherGame) {
        selected = game.id
        date = nil
        players = nil
    }

    init(date: Deck, players: [String]) {
        selected = "classic"
        self.date = date
        self.players = players
    }
}
