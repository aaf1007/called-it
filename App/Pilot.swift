import DateGame
import SwiftUI

@MainActor @Observable
final class Pilot {
    enum Page { case home, names, practice, game }
    var showingRules = false
    let decks: [Deck]
    var page = Page.home
    var selection: Episode = .quick
    var names: [Player: String] = [:]
    var game: Game?
    var covered = false
    var storageError = false
    var pick: Int?
    var double = false
    private let url = URL.applicationSupportDirectory.appending(path: "round.json")

    init() {
        decks = Episode.allCases.compactMap { try? Deck.load($0) }
        if let data = try? Data(contentsOf: url) {
            game = Game(checkpoint: data)
            if let game { selection = game.deck.id } else { removeCheckpoint() }
        }
    }

    var selected: Deck? { decks.first { $0.id == selection } }

    func name(_ player: Player) -> String {
        let value = names[player, default: ""].trimmingCharacters(in: .whitespacesAndNewlines)
        return value.isEmpty ? player.label : value
    }

    func begin(rematch: Bool = false) {
        guard let selected else { return }
        let starter = rematch ? game?.starter.other ?? .a : .a
        game = Game(deck: selected, starter: starter, seed: .random(in: .min ... .max))
        page = .game
        covered = false
        clearPick()
        save()
    }

    func send(_ action: Action) {
        guard game?.apply(action) == true else { return }
        clearPick()
        save()
    }

    func clearPick() {
        pick = nil
        double = false
    }

    func resume() {
        expire()
        guard let game else { return }
        selection = game.deck.id
        page = .game
        covered = true
    }

    func reset() {
        page = .home
        game = nil
        names = [:]
        covered = false
        clearPick()
        removeCheckpoint()
    }

    func expire() {
        if game?.expired(at: Date()) == true { reset() }
    }

    private func save() {
        guard let game, game.phase != .finish, game.phase != .unscored else {
            removeCheckpoint()
            return
        }
        do {
            try FileManager.default.createDirectory(
                at: url.deletingLastPathComponent(),
                withIntermediateDirectories: true)
            try game.checkpoint().write(to: url, options: [.atomic, .completeFileProtection])
            var file = url
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            try file.setResourceValues(values)
        } catch {
            removeCheckpoint()
            storageError = true
        }
    }

    private func removeCheckpoint() {
        guard FileManager.default.fileExists(atPath: url.path) else { return }
        do { try FileManager.default.removeItem(at: url) } catch { storageError = true }
    }

}
