import Foundation
import Testing

@testable import DateGame

/// One simulated phone. `launch()` reads whatever the previous launch left on disk.
@MainActor
final class MeasuredPhone {
    let folder = FileManager.default.temporaryDirectory.appending(path: "measurement-\(UUID())")
    let utc = TimeZone(secondsFromGMT: 0)!
    var file: URL { folder.appending(path: "pilot.json") }
    var fileExists: Bool { FileManager.default.fileExists(atPath: file.path) }

    deinit {
        try? FileManager.default.removeItem(at: folder)
        try? FileManager.default.removeItem(at: folder.appendingPathExtension("consent"))
    }

    func launch(in timeZone: TimeZone? = nil) -> PilotMeasurement {
        PilotMeasurement(directory: folder, timeZone: timeZone ?? utc)
    }

    func setWritable(_ writable: Bool) throws {
        try FileManager.default.setAttributes(
            [.posixPermissions: writable ? 0o700 : 0o500], ofItemAtPath: folder.path)
    }
}

/// Noon UTC, 26 December 2026. The fraction catches lossy date storage.
let noon = Date(timeIntervalSince1970: 1_798_286_400.123456)

func at(day: Int = 0, _ seconds: TimeInterval = 0) -> Date {
    noon.addingTimeInterval(Double(day) * 86400 + seconds)
}

func measuredGame(_ episode: Episode = .quick, started: Date) throws -> Game {
    Game(deck: try Deck.load(episode), now: started, seed: 7)
}

func playTurn(_ game: inout Game) {
    for action: Action in [.answer(1), .ready, .guess(1, doubled: false), .reveal] { game.apply(action) }
}

func finishedGame(started: Date) throws -> Game {
    var game = try measuredGame(started: started)
    for _ in 1...6 {
        playTurn(&game)
        game.apply(.next)
    }
    #expect(game.phase == .finish)
    return game
}

/// Starts and finishes a game five minutes later.
@MainActor
func finishGame(on pilot: PilotMeasurement, started: Date) throws {
    pilot.observe(try measuredGame(started: started), now: started)
    pilot.observe(try finishedGame(started: started), now: started.addingTimeInterval(300))
}

// MARK: Consent and storage

@MainActor @Test func offUntilOptIn() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    pilot.observe(try measuredGame(started: noon), now: noon)
    #expect(!pilot.isEnabled)
    #expect(!phone.fileExists)
    #expect(throws: PilotMeasurement.MeasurementError.notEnabled) { try pilot.exportJSON(now: noon) }
}

@MainActor @Test func consentSurvivesRelaunchWithOneID() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    let id = try pilot.report(now: noon).pilotID
    try pilot.optIn(now: at(day: 2))
    let relaunched = phone.launch()
    #expect(relaunched.isEnabled)
    #expect(try relaunched.report(now: at(day: 2)).pilotID == id)
    #expect(try relaunched.report(now: at(day: 2)).observedDay == 2)
    #expect(try phone.folder.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup == true)
}

@MainActor @Test func optOutErasesEverything() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    try finishGame(on: pilot, started: noon)
    let id = try pilot.report(now: noon).pilotID
    try pilot.optOut()
    #expect(!pilot.isEnabled)
    #expect(!FileManager.default.fileExists(atPath: phone.folder.path))
    #expect(!phone.launch().isEnabled)
    try pilot.optOut()

    try pilot.optIn(now: at(3600))
    // The game on screen predates the new consent.
    pilot.observe(try finishedGame(started: noon), now: at(3601))
    let fresh = try pilot.report(now: at(3601))
    #expect(fresh.pilotID != id)
    #expect(fresh.plays.isEmpty)
}

@MainActor @Test func failedDeletionStillRevokes() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    try phone.setWritable(false)
    #expect(throws: (any Error).self) { try pilot.optOut() }
    #expect(!pilot.isEnabled)
    #expect(try Data(contentsOf: phone.file).isEmpty)
    #expect(!phone.launch().isEnabled)
    try phone.setWritable(true)
    try pilot.optOut()
    #expect(!phone.fileExists)
}

@MainActor @Test func failedOptInStaysOff() throws {
    let phone = MeasuredPhone()
    try Data().write(to: phone.folder)
    let pilot = phone.launch()
    #expect(throws: (any Error).self) { try pilot.optIn(now: noon) }
    #expect(!pilot.isEnabled)
}

@MainActor @Test func damagedFileTurnsMeasurementOff() throws {
    let phone = MeasuredPhone()
    try phone.launch().optIn(now: noon)
    try Data("{\"pilotID\":".utf8).write(to: phone.file)
    #expect(!phone.launch().isEnabled)
    #expect(!phone.fileExists)
}

@MainActor @Test func interruptedWriteIsRetried() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    var game = try measuredGame(started: noon)
    pilot.observe(game, now: noon)
    playTurn(&game)
    try phone.setWritable(false)
    pilot.observe(game, now: at(40))
    #expect(try phone.launch().report(now: at(40)).plays.first?.firstRevealSeconds == nil)
    try phone.setWritable(true)
    pilot.observe(game, now: at(60))
    #expect(try phone.launch().report(now: at(60)).plays.first?.firstRevealSeconds == 40)
}

// MARK: Lifecycle

@MainActor @Test func lifecycleIsCountedOnceAcrossRelaunches() throws {
    let phone = MeasuredPhone()
    try phone.launch().optIn(now: noon)
    var game = try measuredGame(.snack, started: at(10))
    // Every step is seen twice, by two launches, from a restored checkpoint.
    func see(_ seconds: TimeInterval) throws {
        for repeated in [0.0, 5] { phone.launch().observe(game, now: at(10 + seconds + repeated)) }
        game = try #require(Game(checkpoint: game.checkpoint(), now: at(10 + seconds)))
    }
    try see(0)
    playTurn(&game)
    try see(42.9)
    game.apply(.next)
    for _ in 2...3 {
        playTurn(&game)
        game.apply(.next)
    }
    try see(100)
    for action: Action in [.leave, .reunite, .vote(true), .ready, .vote(true), .revealVotes] {
        game.apply(action)
    }
    try see(400)
    game.apply(.next)
    for _ in 4...6 {
        playTurn(&game)
        game.apply(.next)
    }
    for seconds in [600.0, 700] { phone.launch().observe(game, now: at(10 + seconds)) }

    let plays = try phone.launch().report(now: at(800)).plays
    #expect(
        plays == [
            PilotReport.Play(
                episode: .snack, startDay: 0, replay: nil, firstRevealSeconds: 43, mission: .completed,
                missionSeconds: 400, finishSeconds: 600, finishDay: 0)
        ])
}

@MainActor @Test func skippedMissionAndUnscoredEnding() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    var game = try measuredGame(.snack, started: noon)
    for _ in 1...3 {
        playTurn(&game)
        game.apply(.next)
    }
    game.apply(.skipMission)
    pilot.observe(game, now: at(90))
    while game.phase == .answer { game.apply(.skip) }
    game.apply(.endUnscored)
    #expect(game.phase == .unscored)
    pilot.observe(game, now: at(120))
    let play = try #require(try pilot.report(now: at(120)).plays.first)
    #expect(play.mission == .skipped && play.missionSeconds == 90)
    #expect(play.finishSeconds == nil && play.finishDay == nil)
}

@MainActor @Test func gameFromBeforeConsentIsIgnored() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: at(60))
    pilot.observe(try finishedGame(started: noon), now: at(300))
    #expect(try pilot.report(now: at(300)).plays.isEmpty)
}

/// A game expires after 24 hours, and a clock set backwards has no usable elapsed time.
@MainActor @Test(arguments: [-60.0, 86400])
func unusableElapsedTimeIsIgnored(_ elapsed: TimeInterval) throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    pilot.observe(try measuredGame(started: at(600)), now: at(600))
    pilot.observe(try finishedGame(started: at(600)), now: at(600 + elapsed))
    let play = try #require(try pilot.report(now: at(600)).plays.first)
    #expect(play.firstRevealSeconds == nil && play.finishSeconds == nil)
}

@MainActor @Test func frequentPlaysCannotHideAQualifyingReturn() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    try finishGame(on: pilot, started: noon)
    for index in 400...500 {
        pilot.observe(try measuredGame(started: at(Double(index))), now: at(Double(index)))
    }
    try finishGame(on: pilot, started: at(day: 2))
    let report = try pilot.report(now: at(day: 3))
    #expect(report.returnedWithinSevenDays == true)
    #expect(report.plays.first?.finishSeconds == 300)
}

// MARK: Replay and return

@MainActor @Test func replaySeparatesSameDayFromLaterDay() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    pilot.observe(try measuredGame(started: at(1)), now: at(1))
    for start in [at(10), at(1000), at(day: 2), at(day: 2, 1000)] {
        try finishGame(on: pilot, started: start)
    }
    let plays = try pilot.report(now: at(day: 2, 2000)).plays
    #expect(plays.map(\.replay) == [nil, nil, .sameDay, .laterDay, .sameDay])
    #expect(plays.map(\.startDay) == [0, 0, 0, 2, 2])
}

@MainActor
@Test(
    arguments: [
        // Second finish, day of the report, expected result.
        (nil, 7, nil),
        (nil, 8, false),
        (0, 7, nil),
        (0, 8, false),
        (1, 1, true),
        (7, 7, true),
        (8, 8, false),
    ] as [(Int?, Int, Bool?)])
func returnWindow(_ secondFinish: Int?, _ today: Int, _ expected: Bool?) throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    try finishGame(on: pilot, started: at(10))
    if let secondFinish { try finishGame(on: pilot, started: at(day: secondFinish, 1000)) }
    #expect(try pilot.report(now: at(day: today, 2000)).returnedWithinSevenDays == expected)
}

@MainActor @Test func startingAgainWithoutFinishingIsNotAReturn() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    try finishGame(on: pilot, started: at(10))
    pilot.observe(try measuredGame(started: at(day: 1)), now: at(day: 1))
    let report = try pilot.report(now: at(day: 1))
    #expect(report.plays.last?.replay == .laterDay)
    #expect(report.returnedWithinSevenDays == nil)
}

@MainActor @Test func daysFollowTheLocalCalendarWhenTravelling() throws {
    let phone = MeasuredPhone()
    let losAngeles = try #require(TimeZone(identifier: "America/Los_Angeles"))
    let toronto = try #require(TimeZone(identifier: "America/Toronto"))
    // 23:00 on the 26th in Los Angeles is already the 27th in Toronto and in UTC.
    let lateEvening = at(19 * 3600)
    let evening = phone.launch(in: losAngeles)
    try evening.optIn(now: lateEvening)
    try finishGame(on: evening, started: lateEvening.addingTimeInterval(60))
    let morning = phone.launch(in: toronto)
    try finishGame(on: morning, started: lateEvening.addingTimeInterval(8 * 3600))
    let report = try morning.report(now: lateEvening.addingTimeInterval(9 * 3600))
    #expect(report.plays.map(\.finishDay) == [0, 1])
    #expect(report.returnedWithinSevenDays == true)
}

// MARK: Export

@MainActor @Test func exportHoldsOnlyAllowedFields() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    var game = try measuredGame(.snack, started: at(10))
    for _ in 1...3 {
        playTurn(&game)
        pilot.observe(game, now: at(Double(game.turn) * 30))
        game.apply(.next)
    }
    game.apply(.skipMission)
    for _ in 4...6 {
        playTurn(&game)
        game.apply(.next)
    }
    pilot.observe(game, now: at(310))
    try finishGame(on: pilot, started: at(day: 1))
    pilot.shareSheetOpened(for: game, now: at(320))
    pilot.offerShown(in: .production, now: at(330))
    for environment in [PurchaseEnvironment.sandbox, .production] {
        pilot.offerShown(in: environment, now: at(330))
        pilot.purchaseVerified(in: environment, purchasedAt: at(340), now: at(340))
    }
    let filesBefore = try FileManager.default.contentsOfDirectory(atPath: phone.folder.path)
    let data = try pilot.exportJSON(now: at(day: 1, 400))
    #expect(try FileManager.default.contentsOfDirectory(atPath: phone.folder.path) == filesBefore)
    #expect(try JSONDecoder().decode(PilotReport.self, from: data) == pilot.report(now: at(day: 1, 400)))

    let json = try #require(try JSONSerialization.jsonObject(with: data) as? [String: Any])
    let plays = try #require(json["plays"] as? [[String: Any]])
    #expect(
        Set(json.keys) == [
            "schema", "pilotID", "observedDay", "plays", "returnedWithinSevenDays", "offerDay",
            "purchaseDay", "convertedAfterOffer", "sandboxOfferDay", "sandboxPurchaseDay",
        ])
    #expect(
        Set(plays.flatMap(\.keys)) == [
            "episode", "startDay", "replay", "firstRevealSeconds", "mission", "missionSeconds",
            "finishSeconds", "finishDay", "shareSheetSeconds",
        ])
    // Any stored date would be a number far above a day of seconds.
    let numbers = plays.flatMap(\.values).compactMap { $0 as? Double }
    #expect(numbers.allSatisfy { $0 < 86400 })
}
