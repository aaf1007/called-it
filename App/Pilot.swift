import DateGame
import StoreKit
import SwiftUI

@MainActor @Observable
final class Pilot {
    enum Page { case home, names, practice, game }
    var showingRules = false
    var showingScorecard = false
    let measurement: PilotMeasurement
    let store: DateGame.Storefront
    var showingSettings = false
    let decks: [Deck]
    let pack: [Deck]
    var showingPack = false
    var page = Page.home
    var selection: Episode = .quick
    var names: [Player: String] = [:]
    var game: Game?
    var covered = false
    var storageError = false
    var pick: Int?
    var double = false
    private let url: URL

    init(
        checkpointURL: URL = URL.applicationSupportDirectory.appending(path: "round.json"),
        measurement: PilotMeasurement? = nil,
        store: DateGame.Storefront? = nil
    ) {
        self.measurement = measurement ?? PilotMeasurement()
        self.store = store ?? DateGame.Storefront()
        self.store.onVerifiedPurchase = { [weak measurement = self.measurement] product, environment, date in
            guard product == .dates else { return }
            measurement?.purchaseVerified(
                in: environment == .production ? .production : .sandbox, purchasedAt: date)
        }
        self.store.onRefund = { [weak measurement = self.measurement] product, environment, date in
            guard product == .dates else { return }
            measurement?.purchaseRefunded(
                in: environment == .production ? .production : .sandbox, purchasedAt: date)
        }
        url = checkpointURL
        let catalog = Episode.allCases.compactMap { try? Deck.load($0) }
        decks = catalog.filter { !$0.id.isPack }
        pack = catalog.filter { $0.id.isPack }
        if let data = try? Data(contentsOf: url) {
            game = Game(checkpoint: data)
            if let game { selection = game.deck.id } else { removeCheckpoint() }
        }
    }

    var selected: Deck? { (selection.isPack ? pack : decks).first { $0.id == selection } }

    // Entitlements can change while a player reads the rules or the app is closed.
    private func canStart(_ id: Episode) -> Bool {
        guard id.isPack, !store.hasAccess(to: .dates) else { return true }
        showingPack = true
        return false
    }

    func name(_ player: Player) -> String {
        let value = names[player, default: ""].trimmingCharacters(in: .whitespacesAndNewlines)
        return value.isEmpty ? player.label : value
    }

    func recordOffer() async {
        guard measurement.isEnabled, store.canOffer(.dates) else { return }
        #if DEBUG
            let environment = PurchaseEnvironment.sandbox
        #else
            guard case .verified(let app) = try? await AppTransaction.shared else { return }
            let environment: PurchaseEnvironment = app.environment == .production ? .production : .sandbox
        #endif
        guard !Task.isCancelled, store.canOffer(.dates) else { return }
        measurement.offerShown(in: environment)
    }

    var hasUnfinishedGame: Bool {
        guard let game else { return false }
        return game.phase != .finish && game.phase != .unscored
    }

    func setUp(_ id: Episode) {
        guard canStart(id) else { return }
        reset()
        selection = id
        showingPack = false
        page = .names
    }

    func begin(rematch: Bool = false) {
        guard let selected, canStart(selected.id) else { return }
        let starter = rematch ? game?.starter.other ?? .a : .a
        game = Game(deck: selected, starter: starter, seed: .random(in: .min ... .max))
        page = .game
        covered = false
        clearPick()
        recordProgress()
    }

    func send(_ action: Action) {
        guard game?.apply(action) == true else { return }
        clearPick()
        recordProgress()
    }

    func clearPick() {
        pick = nil
        double = false
    }

    func resume() {
        expire()
        guard let game, canStart(game.deck.id) else { return }
        selection = game.deck.id
        measurement.observe(game)
        page = .game
        covered = true
    }

    func reset() {
        page = .home
        game = nil
        showingScorecard = false
        names = [:]
        covered = false
        clearPick()
        removeCheckpoint()
    }

    func expire() {
        if game?.expired(at: Date()) == true { reset() }
    }

    // Record the finish before deleting the last resumable checkpoint.
    private func recordProgress() {
        if let game { measurement.observe(game) }
        save()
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
