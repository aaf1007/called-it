import Foundation
import Testing

@testable import DateGame

@MainActor
private func consentedPilot(on phone: MeasuredPhone) throws -> PilotMeasurement {
    let pilot = phone.launch()
    try pilot.optIn(now: noon)
    return pilot
}

// MARK: Sharing

@MainActor @Test func firstShareSheetCountsApartFromReplay() throws {
    let phone = MeasuredPhone()
    let pilot = try consentedPilot(on: phone)
    try finishGame(on: pilot, started: noon)
    let game = try finishedGame(started: noon)
    pilot.shareSheetOpened(for: game, now: at(320))
    pilot.shareSheetOpened(for: game, now: at(500))
    let report = try phone.launch().report(now: at(500))
    #expect(report.plays.map(\.shareSheetSeconds) == [320])
    #expect(report.plays.map(\.replay) == [nil])
    #expect(report.returnedWithinSevenDays == nil)
}

@MainActor @Test func shareNeedsARecordedFinish() throws {
    let phone = MeasuredPhone()
    let pilot = try consentedPilot(on: phone)
    let unfinished = try measuredGame(started: noon)
    pilot.observe(unfinished, now: noon)
    pilot.shareSheetOpened(for: unfinished, now: at(30))
    pilot.shareSheetOpened(for: try finishedGame(started: at(-600)), now: at(30))
    #expect(try pilot.report(now: at(30)).plays.map(\.shareSheetSeconds) == [nil])
}

// MARK: Offer and purchase

@MainActor @Test func offerAndPurchaseKeepTheirFirstDay() throws {
    let phone = MeasuredPhone()
    _ = try consentedPilot(on: phone)
    for day in 1...3 { phone.launch().offerShown(in: .production, now: at(day: day)) }
    for day in 4...5 {
        phone.launch().purchaseVerified(in: .production, purchasedAt: at(day: 4), now: at(day: day))
    }
    let report = try phone.launch().report(now: at(day: 5))
    #expect(report.offerDay == 1)
    #expect(report.purchaseDay == 4)
    #expect(report.sandboxPurchaseDay == nil)
}

@MainActor @Test func sandboxNeverCountsAsASale() throws {
    let phone = MeasuredPhone()
    let pilot = try consentedPilot(on: phone)
    pilot.offerShown(in: .production, now: noon)
    pilot.purchaseVerified(in: .sandbox, purchasedAt: at(day: 1), now: at(day: 1))
    #expect(try pilot.report(now: at(day: 1)).purchaseDay == nil)
    pilot.purchaseVerified(in: .production, purchasedAt: at(day: 2), now: at(day: 2))
    let report = try pilot.report(now: at(day: 2))
    #expect(report.sandboxPurchaseDay == 1 && report.purchaseDay == 2)
}

@MainActor @Test func refundClearsOnlyItsOwnEnvironment() throws {
    let phone = MeasuredPhone()
    let pilot = try consentedPilot(on: phone)
    pilot.offerShown(in: .production, now: noon)
    pilot.purchaseVerified(in: .sandbox, purchasedAt: noon, now: noon)
    pilot.purchaseVerified(in: .production, purchasedAt: noon, now: noon)
    pilot.purchaseRefunded(in: .production, purchasedAt: noon)
    let report = try phone.launch().report(now: noon)
    #expect(report.purchaseDay == nil && report.sandboxPurchaseDay == 0)
}

@MainActor @Test func purchaseAfterAnUnrecordedOfferIsKept() throws {
    let phone = MeasuredPhone()
    let pilot = try consentedPilot(on: phone)
    pilot.purchaseVerified(in: .production, purchasedAt: at(60), now: at(60))
    let report = try pilot.report(now: at(60))
    #expect(report.offerDay == nil && report.purchaseDay == 0)
}

@MainActor @Test func restoredPurchaseFromBeforeConsentIsIgnored() throws {
    let phone = MeasuredPhone()
    let pilot = try consentedPilot(on: phone)
    pilot.offerShown(in: .production, now: noon)
    pilot.purchaseVerified(in: .production, purchasedAt: at(day: -1), now: at(60))
    #expect(try pilot.report(now: at(60)).purchaseDay == nil)
}

@MainActor @Test func demandIsNotRecordedWithoutConsent() throws {
    let phone = MeasuredPhone()
    let pilot = phone.launch()
    let game = try finishedGame(started: noon)
    func recordEverything() {
        pilot.observe(game, now: at(300))
        pilot.shareSheetOpened(for: game, now: at(300))
        pilot.offerShown(in: .production, now: at(300))
        pilot.purchaseVerified(in: .production, purchasedAt: at(300), now: at(300))
    }
    recordEverything()
    #expect(!phone.fileExists)
    try pilot.optIn(now: noon)
    recordEverything()
    #expect(try pilot.report(now: at(300)).purchaseDay == 0)
    try pilot.optOut()
    recordEverything()
    #expect(!phone.fileExists)
    try pilot.optIn(now: at(400))
    let fresh = try pilot.report(now: at(400))
    #expect(fresh.plays.isEmpty && fresh.offerDay == nil && fresh.purchaseDay == nil)
}
