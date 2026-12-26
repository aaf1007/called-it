import StoreKit
import XCTest

@testable import CalledIt
@testable import DateGame

@MainActor
final class PilotPurchaseTests: XCTestCase {
    private func pilot(
        using client: TestStore, lookup: (@MainActor () async -> PurchaseEnvironment?)? = nil
    ) throws -> Pilot {
        let folder = URL.temporaryDirectory.appending(path: UUID().uuidString)
        addTeardownBlock { try? FileManager.default.removeItem(at: folder) }
        let measurement = PilotMeasurement(directory: folder.appending(path: "pilot"))
        try measurement.optIn(now: .init(timeIntervalSince1970: 0))
        return Pilot(
            checkpointURL: folder.appending(path: "round.json"), measurement: measurement,
            store: DateGame.Storefront(client: client),
            prediction: PredictionBox(folder: folder.appending(path: "prediction")),
            offerEnvironment: lookup)
    }

    func testRealAccessAndPilotSalesFollowTheSameVerificationAndRefund() async throws {
        let client = TestStore()
        let pilot = try pilot(using: client)
        client.checkout = { product, token in
            .success(client.verified(product, id: 2, environment: .production, token: token))
        }
        await pilot.store.purchase(.dates)
        pilot.selection = .order
        pilot.begin()
        XCTAssertEqual(pilot.game?.deck.id, .order)
        XCTAssertNotNil(try pilot.measurement.report().purchaseDay)
        await client.update(
            client.verified(.dates, id: 2, signedAt: 5, revoked: true, environment: .production))
        XCTAssertNil(try pilot.measurement.report().purchaseDay)
        let start = pilot.game?.started
        pilot.begin(rematch: true)
        XCTAssertEqual(pilot.game?.started, start)
        XCTAssertTrue(pilot.showingPack)
    }

    func testRetryAfterConsentUsesTheNewCheckoutTimeAndTheSameToken() async throws {
        let client = TestStore()
        let pilot = try pilot(using: client) { .production }
        try pilot.measurement.optOut()
        client.checkout = { _, _ in throw TestStore.Failure.offline }
        await pilot.store.purchase(.dates)
        let firstToken = try XCTUnwrap(client.tokens[.dates])

        try pilot.measurement.optIn()
        await pilot.recordOffer()
        client.checkout = { product, token in
            .success(client.verified(product, id: 3, environment: .production, token: token))
        }
        await pilot.store.purchase(.dates)
        XCTAssertEqual(firstToken, client.tokens[.dates])
        XCTAssertTrue(try pilot.measurement.report().convertedAfterOffer)
    }

    func testLateApprovalWithoutAnotherCheckoutCannotUseNewConsent() async throws {
        let client = TestStore()
        let pilot = try pilot(using: client) { .production }
        try pilot.measurement.optOut()
        client.checkout = { _, _ in .pending }
        await pilot.store.purchase(.dates)
        let token = try XCTUnwrap(client.tokens[.dates])
        try pilot.measurement.optIn()
        await client.update(client.verified(.dates, id: 4, environment: .production, token: token))
        XCTAssertTrue(pilot.store.hasAccess(to: .dates))
        XCTAssertNil(try pilot.measurement.report().purchaseDay)
    }

    func testDeveloperBuildExcludesUnknownOwnersAndKeepsSampleOffersSeparate() async throws {
        let client = TestStore()
        let pilot = try pilot(using: client)
        await pilot.recordOffer()
        XCTAssertNil(try pilot.measurement.report().sandboxOfferDay)
        await pilot.store.refresh()
        await pilot.recordOffer()
        let report = try pilot.measurement.report()
        XCTAssertNil(report.offerDay)
        XCTAssertNotNil(report.sandboxOfferDay)
    }

    func testVisibleOfferSurvivesFastCheckoutAndViewTaskCancellation() async throws {
        let client = TestStore()
        let pilot = try pilot(using: client) {
            await client.update(client.verified(.dates))
            withUnsafeCurrentTask { $0?.cancel() }
            return .production
        }
        await pilot.store.refresh()
        await Task { await pilot.recordOffer() }.value
        XCTAssertNotNil(try pilot.measurement.report().offerDay)
    }

    func testFailedEnvironmentLookupRetriesTheSameExposure() async throws {
        let client = TestStore()
        var attempts = 0
        let pilot = try pilot(using: client) {
            attempts += 1
            return attempts == 1 ? nil : .production
        }
        await pilot.store.refresh()
        await pilot.recordOffer()
        XCTAssertNotNil(try pilot.measurement.report().offerDay)
        XCTAssertEqual(attempts, 2)
    }

    func testAnniversaryCannotAffectPackAccessOrThePackConversionMetric() async throws {
        let client = TestStore()
        let pilot = try pilot(using: client)
        client.checkout = { product, token in
            .success(client.verified(product, environment: .production, token: token))
        }
        await pilot.store.purchase(.anniversary)
        XCTAssertTrue(pilot.store.hasAccess(to: .anniversary))
        XCTAssertFalse(pilot.store.hasAccess(to: .dates))
        XCTAssertNil(try pilot.measurement.report().purchaseDay)
        pilot.begin()
        XCTAssertEqual(pilot.game?.deck.id, .quick)
    }
}
