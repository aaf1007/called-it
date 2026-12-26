import Foundation
import Testing

@testable import DateGame

@MainActor @Test func revokingConsentSurvivesAnUndeletableReadOnlyFile() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    try phone.setWritable(false)
    try FileManager.default.setAttributes([.posixPermissions: 0o400], ofItemAtPath: phone.file.path)
    defer { try? phone.setWritable(true) }
    #expect(throws: (any Error).self) { try pilot.optOut() }
    let relaunched = phone.launch()
    #expect(!relaunched.isEnabled)
    #expect(!pilot.isEnabled)
    #expect(pilot.needsErasure)
    #expect(relaunched.needsErasure)
    try phone.setWritable(true)
    try relaunched.optOut()
    #expect(!relaunched.needsErasure)
    #expect(!phone.fileExists)
}

@MainActor @Test func staleObserverCannotUndoWithdrawal() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    let stale = phone.launch()
    try pilot.optOut()
    stale.observe(try measuredGame(started: at(1)), now: at(1))
    #expect(!phone.launch().isEnabled)
    #expect(!phone.fileExists)
    #expect(throws: PilotMeasurement.MeasurementError.notEnabled) { try stale.exportJSON() }
}

@MainActor @Test func duplicateShareCallbackRetriesSavingTheOriginalTime() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    try finishGame(on: pilot, started: noon)
    let game = try finishedGame(started: noon)
    try phone.setWritable(false)
    pilot.shareSheetOpened(for: game, now: at(301))
    try phone.setWritable(true)
    pilot.shareSheetOpened(for: game, now: at(380))
    #expect(try phone.launch().report(now: at(400)).plays.first?.shareSheetSeconds == 301)
}

@MainActor @Test func resumingDoesNotMakeUpAFirstRevealTime() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    var game = try measuredGame(started: noon)
    pilot.observe(game, now: noon)
    playTurn(&game)
    let afterCrash = try #require(Game(checkpoint: game.checkpoint(), now: at(400)))
    pilot.observe(afterCrash, now: at(400))
    #expect(try pilot.report(now: at(405)).plays.first?.firstRevealSeconds == nil)
}

@MainActor @Test func exposureNeedsTheActualProductionOfferBeforePurchase() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    pilot.offerShown(in: .sandbox, now: at(3))
    pilot.purchaseVerified(in: .production, purchasedAt: at(20), now: at(21))
    #expect(try pilot.report(now: at(21)).offerDay == nil)
    pilot.offerShown(in: .production, now: at(22))
    let report = try phone.launch().report(now: at(30))
    #expect(report.sandboxOfferDay == 0)
    #expect(report.purchaseDay == 0)
    #expect(report.convertedAfterOffer == false)
}

@MainActor @Test func refundsFollowThePurchaseTheyBelongTo() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    pilot.offerShown(in: .production, now: at(2))
    pilot.purchaseVerified(in: .production, purchasedAt: at(5), now: at(5))
    pilot.purchaseRefunded(in: .production, purchasedAt: at(5))
    pilot.purchaseVerified(in: .production, purchasedAt: at(5), now: at(7))
    #expect(try phone.launch().report(now: at(10)).purchaseDay == nil)
    pilot.purchaseVerified(in: .production, purchasedAt: at(day: 1), now: at(day: 1))
    pilot.purchaseRefunded(in: .production, purchasedAt: at(5))
    let report = try phone.launch().report(now: at(day: 3))
    #expect(report.purchaseDay == 1)
    #expect(report.convertedAfterOffer == true)
}

@MainActor @Test(arguments: [(89.9, 90), (90.0, 90), (90.1, 91)])
func firstRevealPreservesTheNinetySecondCutoff(elapsed: TimeInterval, expected: Int) throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    var game = try measuredGame(started: noon)
    playTurn(&game)
    pilot.observe(game, now: at(elapsed))
    #expect(try pilot.report(now: at(100)).plays.first?.firstRevealSeconds == expected)
}
@MainActor @Test(arguments: [-180.0, 180.0])
func verifiedLocalOrderUsesTheSameClockAsItsOffer(skew: TimeInterval) throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    pilot.offerShown(in: .production, now: at(10))
    let sale = at(25 + skew)
    pilot.purchaseVerified(in: .production, purchasedAt: sale, checkoutStarted: at(20), now: at(26))
    let result = try phone.launch().report(now: at(100))
    #expect(result.convertedAfterOffer)
    #expect(result.purchaseDay == 0)
    pilot.purchaseRefunded(in: .production, purchasedAt: sale)
    #expect(try phone.launch().report(now: at(120)).purchaseDay == nil)
}

@MainActor @Test func checkoutThatBeganBeforeConsentIsExcluded() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    try pilot.optIn(now: at(30))
    pilot.offerShown(in: .production, now: at(40))
    pilot.purchaseVerified(in: .production, purchasedAt: at(50), checkoutStarted: at(10), now: at(52))
    #expect(try pilot.report(now: at(60)).purchaseDay == nil)
}
