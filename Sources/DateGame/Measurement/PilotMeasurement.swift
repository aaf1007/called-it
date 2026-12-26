import Foundation
import Observation

/// Treat every StoreKit environment other than production as sandbox.
public enum PurchaseEnvironment: Sendable { case production, sandbox }

/// Opt-in counts for the pilot, kept on this phone. Nothing here sends data anywhere.
@MainActor @Observable
public final class PilotMeasurement {
    public enum MeasurementError: Error { case notEnabled }

    /// New games stop being recorded here. Dropping old ones would lose the first finish.
    static let maximumPlays = 100

    private struct StoredPlay: Codable, Equatable {
        /// Recognizes a resumed game. Never exported.
        let started: Date
        var play: PilotReport.Play
    }

    private struct Record: Codable, Equatable {
        let pilotID: UUID
        let consented: Date
        let firstDay: Int
        var plays: [StoredPlay] = []
        var offerDay: Int?
        var purchaseDay: Int?
        var sandboxPurchaseDay: Int?
    }

    // The saved file is the consent. No file means measurement is off.
    private var record: Record?
    private var hasUnsavedChanges = false
    private let directory: URL
    private let timeZone: TimeZone
    private var file: URL { directory.appending(path: "pilot.json") }

    public var isEnabled: Bool { record != nil }

    public convenience init() {
        self.init(directory: .applicationSupportDirectory.appending(path: "Measurement"))
    }

    init(directory: URL, timeZone: TimeZone = .autoupdatingCurrent) {
        self.directory = directory
        self.timeZone = timeZone
        // A missing or locked file leaves measurement off and the file untouched.
        guard let data = try? Data(contentsOf: file) else { return }
        record = try? JSONDecoder().decode(Record.self, from: data)
        if record == nil { try? FileManager.default.removeItem(at: directory) }
    }

    /// Call only after the players agree. Stays off if consent cannot be saved.
    public func optIn(now: Date = Date()) throws {
        guard !isEnabled else { return }
        let fresh = Record(pilotID: UUID(), consented: now, firstDay: localDay(now))
        try save(fresh)
        record = fresh
    }

    /// Stops recording and erases everything. If this throws, call it again to finish erasing.
    public func optOut() throws {
        record = nil
        hasUnsavedChanges = false
        guard FileManager.default.fileExists(atPath: directory.path) else { return }
        do {
            try FileManager.default.removeItem(at: directory)
        } catch {
            // An emptied file cannot restore consent on the next launch.
            try? Data().write(to: file)
            throw error
        }
    }

    /// Records whatever this game has newly reached. Safe to repeat for the same game.
    public func observe(_ game: Game, now: Date = Date()) {
        guard var changed = record, let seconds = elapsedSeconds(in: game, at: now),
            let index = playIndex(for: game, in: &changed)
        else { return }
        var play = changed.plays[index].play
        if game.last != nil, play.firstRevealSeconds == nil {
            play.firstRevealSeconds = seconds
        }
        if let mission = missionResult(game.mission), play.mission == nil {
            play.mission = mission
            play.missionSeconds = seconds
        }
        if game.phase == .finish, play.finishSeconds == nil {
            play.finishSeconds = seconds
            play.finishDay = day(now, in: changed)
        }
        changed.plays[index].play = play
        update(changed)
    }

    /// Call when the system share sheet appears, not when someone taps Share or cancels a confirmation.
    public func shareSheetOpened(for game: Game, now: Date = Date()) {
        guard var changed = record, let seconds = elapsedSeconds(in: game, at: now),
            let index = knownPlay(for: game, in: changed),
            changed.plays[index].play.finishSeconds != nil,
            changed.plays[index].play.shareSheetSeconds == nil
        else { return }
        changed.plays[index].play.shareSheetSeconds = seconds
        update(changed)
    }

    public func offerShown(now: Date = Date()) {
        guard var changed = record, changed.offerDay == nil else { return }
        changed.offerDay = day(now, in: changed)
        update(changed)
    }

    /// Pass the transaction's original purchase date, so restoring an older purchase is not a new sale.
    /// A purchase counts only on a phone that recorded the offer.
    public func purchaseVerified(
        in environment: PurchaseEnvironment, purchasedAt: Date, now: Date = Date()
    ) {
        let purchase = purchaseDay(in: environment)
        guard var changed = record, changed.offerDay != nil, purchasedAt >= changed.consented,
            changed[keyPath: purchase] == nil
        else { return }
        changed[keyPath: purchase] = day(now, in: changed)
        update(changed)
    }

    public func purchaseRefunded(in environment: PurchaseEnvironment) {
        guard var changed = record else { return }
        changed[keyPath: purchaseDay(in: environment)] = nil
        update(changed)
    }

    public func report(now: Date = Date()) throws -> PilotReport {
        guard let record else { throw MeasurementError.notEnabled }
        let plays = record.plays.map(\.play)
        let today = day(now, in: record)
        return PilotReport(
            schema: 1, pilotID: record.pilotID, observedDay: today, plays: plays,
            returnedWithinSevenDays: returned(finishDays: plays.compactMap(\.finishDay), today: today),
            offerDay: record.offerDay, purchaseDay: record.purchaseDay,
            sandboxPurchaseDay: record.sandboxPurchaseDay)
    }

    /// Builds the export in memory. Sharing it is up to the person who asked for it.
    public func exportJSON(now: Date = Date()) throws -> Data {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        return try encoder.encode(report(now: now))
    }

    /// Nil when the game has expired or the clock moved back past its start.
    private func elapsedSeconds(in game: Game, at now: Date) -> Int? {
        let elapsed = now.timeIntervalSince(game.started)
        guard elapsed >= 0, !game.expired(at: now) else { return nil }
        return Int(elapsed)
    }

    private func purchaseDay(in environment: PurchaseEnvironment) -> WritableKeyPath<Record, Int?> {
        switch environment {
        case .production: \.purchaseDay
        case .sandbox: \.sandboxPurchaseDay
        }
    }

    private func knownPlay(for game: Game, in record: Record) -> Int? {
        record.plays.firstIndex { $0.started == game.started && $0.play.episode == game.deck.id }
    }

    /// Finds this game or adds it. Games from before consent are never added.
    private func playIndex(for game: Game, in record: inout Record) -> Int? {
        if let known = knownPlay(for: game, in: record) { return known }
        guard game.started >= record.consented, record.plays.count < Self.maximumPlays else { return nil }
        let startDay = day(game.started, in: record)
        let lastFinish = record.plays.compactMap(\.play.finishDay).last
        let play = PilotReport.Play(
            episode: game.deck.id, startDay: startDay,
            replay: lastFinish.map { startDay > $0 ? .laterDay : .sameDay })
        record.plays.append(StoredPlay(started: game.started, play: play))
        return record.plays.count - 1
    }

    // The badge would reveal how both players voted, so it counts as a plain completion.
    private func missionResult(_ status: MissionStatus) -> PilotReport.MissionResult? {
        switch status {
        case .upcoming, .underway: nil
        case .skipped: .skipped
        case .completed, .badge: .completed
        }
    }

    private func returned(finishDays: [Int], today: Int) -> Bool? {
        guard let first = finishDays.first else { return nil }
        if finishDays.contains(where: { (1...7).contains($0 - first) }) { return true }
        return today - first > 7 ? false : nil
    }

    /// Numbers calendar days where the phone is now, so later travel cannot shift a recorded day.
    private func localDay(_ date: Date) -> Int {
        let local = date.timeIntervalSince1970 + Double(timeZone.secondsFromGMT(for: date))
        return Int((local / 86400).rounded(.down))
    }

    private func day(_ date: Date, in record: Record) -> Int {
        max(0, localDay(date) - record.firstDay)
    }

    /// A failed save never interrupts play. The next update writes it again.
    private func update(_ changed: Record) {
        guard changed != record || hasUnsavedChanges else { return }
        record = changed
        do {
            try save(changed)
            hasUnsavedChanges = false
        } catch {
            hasUnsavedChanges = true
        }
    }

    private func save(_ record: Record) throws {
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        var folder = directory
        var values = URLResourceValues()
        // A backup restored to another phone must not share this pilot ID.
        values.isExcludedFromBackup = true
        try folder.setResourceValues(values)
        try JSONEncoder().encode(record)
            .write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
}
