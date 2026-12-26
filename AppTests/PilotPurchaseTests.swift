import StoreKit
import XCTest

@testable import CalledIt
@testable import DateGame

@MainActor
final class PilotPurchaseTests: XCTestCase {
    private func pilot(using client: TestStore) throws -> Pilot {
        let folder = URL.temporaryDirectory.appending(path: UUID().uuidString)
        addTeardownBlock { try? FileManager.default.removeItem(at: folder) }
        let measurement = PilotMeasurement(directory: folder.appending(path: "pilot"))
        try measurement.optIn(now: .init(timeIntervalSince1970: 0))
        return Pilot(
            checkpointURL: folder.appending(path: "round.json"), measurement: measurement,
            store: DateGame.Storefront(client: client))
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
