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
    let prediction: PredictionBox
    var showingPrediction = false
    let recap: RecapSession
    var showingRecap = false
    var showingSettings = false
    let decks: [Deck]
    private let loadedPack: [Deck]
    let hasCompletePack: Bool
    var pack: [Deck] {
        hasCompletePack || store.hasAccess(to: .dates) ? loadedPack : []
    }
    var showingPack = false {
        didSet { if !showingPack { awaitingResume = false } }
    }
    private(set) var awaitingResume = false
    var page = Page.home
    var collection = GameCollection.together
    var together: TogetherLaunch?
    var selection: Episode = .quick
    var names: [Player: String] = [:]
    var game: Game?
    var covered = false
    var storageError = false
    var pick: Int?
    var double = false
    private let url: URL
    @ObservationIgnored private let offerEnvironment: @MainActor () async -> PurchaseEnvironment?

    init(
        checkpointURL: URL = URL.applicationSupportDirectory.appending(path: "round.json"),
        measurement: PilotMeasurement? = nil,
        store: DateGame.Storefront? = nil,
        catalog: [Deck] = Episode.allCases.compactMap { try? Deck.load($0) },
        prediction: PredictionBox? = nil,
        offerEnvironment: (@MainActor () async -> PurchaseEnvironment?)? = nil
    ) {
        self.offerEnvironment = offerEnvironment ?? { await Self.resolveEnvironment() }
        self.prediction = prediction ?? PredictionBox()
        recap = RecapSession(
            returnFile: checkpointURL.deletingLastPathComponent().appending(path: "recap-return.json"))
        self.measurement = measurement ?? PilotMeasurement()
        self.store = store ?? DateGame.Storefront()
        self.store.onVerifiedPurchase = { [weak measurement = self.measurement] sale in
            guard sale.product == .dates else { return }
            measurement?.purchaseVerified(
                in: sale.environment.pilotEnvironment, purchasedAt: sale.purchasedAt,
                checkoutStarted: sale.checkoutStarted)
        }
        self.store.onRefund = { [weak measurement = self.measurement] product, environment, date in
            guard product == .dates else { return }
            measurement?.purchaseRefunded(
                in: environment.pilotEnvironment, purchasedAt: date)
        }
        url = checkpointURL
        decks = catalog.filter { !$0.id.isPack }
        loadedPack = catalog.filter { $0.id.isPack }
        // Never sell the pack if any of its bundled decks failed to load.
        let expected = Episode.allCases.filter(\.isPack)
        hasCompletePack = Set(loadedPack.map(\.id)) == Set(expected)
        self.store.onAccessChecked = { [weak self] in
            guard let self, self.awaitingResume else { return }
            self.resume()
        }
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

    var canOfferPack: Bool { hasCompletePack && store.canOffer(.dates) }

    func recordOffer() async {
        guard measurement.isEnabled, canOfferPack else { return }
        let shownAt = Date()
        // Once seen, an offer still counts if tapping Buy removes its view mid-lookup.
        await Task { [offerEnvironment, measurement] in
            if let environment = await offerEnvironment() {
                measurement.offerShown(in: environment, now: shownAt)
                return
            }
            try? await Task.sleep(for: .seconds(1))
            guard measurement.isEnabled, let environment = await offerEnvironment() else { return }
            measurement.offerShown(in: environment, now: shownAt)
        }.value
    }

    private static func resolveEnvironment() async -> PurchaseEnvironment? {
        #if DEBUG
            return .sandbox
        #else
            guard case .verified(let app) = try? await AppTransaction.shared else { return nil }
            return app.environment.pilotEnvironment
        #endif
    }

    var hasUnfinishedGame: Bool {
        guard let game else { return false }
        return game.phase != .finish && game.phase != .unscored
    }

    func setUp(_ id: Episode) {
        guard canStart(id) else { return }
        let draftNames = game == nil && selection == id ? names : [:]
        reset()
        names = draftNames
        selection = id
        showingPack = false
        page = .names
    }

    func begin(rematch: Bool = false) {
        guard let selected, canStart(selected.id) else { return }
        let seed = UInt64.random(in: .min ... .max)
        if rematch, let previous = game, previous.deck.id == selected.id {
            game = previous.rematch(seed: seed)
        } else {
            game = Game(deck: selected, seed: seed)
        }
        page = .game
        covered = false
        clearPick()
        recordProgress()
    }

    func inviteToDate() {
        guard let selected, canStart(selected.id) else { return }
        together = TogetherLaunch(date: selected, players: Player.allCases.map(name))
    }

    func send(_ action: Action) {
        guard game?.apply(action) == true else { return }
        clearPick()
        recordProgress()
    }

    func pause() {
        clearPick()
        covered = hasUnfinishedGame
    }

    private func clearPick() {
        pick = nil
        double = false
    }

    func cancelPendingResume() { awaitingResume = false }

    func resume() {
        expire()
        guard let game else { return }
        if game.deck.id.isPack, !store.hasAccess(to: .dates) {
            awaitingResume = true
            if store.hasCheckedAccess { showingPack = true }
            return
        }
        awaitingResume = false
        showingPack = false
        selection = game.deck.id
        measurement.observe(game)
        page = .game
        covered = true
    }

    func openRecap() {
        guard game?.phase == .finish || recap.canResume else { return }
        recap.reopen()
        showingRecap = true
    }

    func reset() {
        if !showingRecap { recap.close() }
        page = .home
        awaitingResume = false
        game = nil
        showingScorecard = false
        names = [:]
        covered = false
        clearPick()
        removeCheckpoint()
    }

    func expire() {
        recap.expire()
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

extension AppStore.Environment {
    fileprivate var pilotEnvironment: PurchaseEnvironment { self == .production ? .production : .sandbox }
}
