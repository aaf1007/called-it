import StoreKit
import StoreKitTest
import XCTest

@testable import DateGame

private let expectedPrices: [String: Decimal] = [
    "ca.calledit.pilot.dates": Decimal(399) / 100,
    "ca.calledit.pilot.anniversary": Decimal(999) / 100,
]

final class CatalogTests: XCTestCase {
    func testInstalledAppDeclaresWhyItReadsTheSealedFileTimestamp() throws {
        struct Manifest: Decodable {
            struct Access: Decodable {
                let NSPrivacyAccessedAPIType: String
                let NSPrivacyAccessedAPITypeReasons: [String]
            }
            let NSPrivacyTracking: Bool
            let NSPrivacyAccessedAPITypes: [Access]
        }
        let url = try XCTUnwrap(Bundle.main.url(forResource: "PrivacyInfo", withExtension: "xcprivacy"))
        let manifest = try PropertyListDecoder().decode(Manifest.self, from: Data(contentsOf: url))
        XCTAssertFalse(manifest.NSPrivacyTracking)
        let files = manifest.NSPrivacyAccessedAPITypes.first {
            $0.NSPrivacyAccessedAPIType == "NSPrivacyAccessedAPICategoryFileTimestamp"
        }
        XCTAssertTrue(try XCTUnwrap(files).NSPrivacyAccessedAPITypeReasons.contains("C617.1"))
    }

    func testPilotProductsAreSeparateOneTimePurchases() throws {
        struct Catalog: Decodable {
            struct Item: Decodable {
                let productID: String
                let displayPrice: String
                let type: String
            }
            let products: [Item]
        }
        let file = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "Pilot", withExtension: "storekit"))
        let products = try JSONDecoder().decode(Catalog.self, from: Data(contentsOf: file)).products
        XCTAssertEqual(products.count, expectedPrices.count)
        XCTAssertEqual(Set(products.map(\.productID)), Set(expectedPrices.keys))
        for product in products {
            XCTAssertEqual(product.type, "NonConsumable")
            XCTAssertEqual(Decimal(string: product.displayPrice), expectedPrices[product.productID])
        }
    }
}

final class LocalStoreTests: XCTestCase {
    private var session: SKTestSession!

    override func setUpWithError() throws {
        let file = Bundle(for: Self.self).url(forResource: "Pilot", withExtension: "storekit")
        session = try SKTestSession(contentsOf: XCTUnwrap(file))
        session.resetToDefaultState()
        session.disableDialogs = true
        session.storefront = "CAN"
        // Some simulator runtimes reject the whole configuration. Never fall through to a live store.
        try XCTSkipUnless(
            session.disableDialogs && session.storefront == "CAN",
            "Local StoreKit testing is unavailable. Run on a supported Xcode runtime.")
        session.clearTransactions()
    }

    override func tearDownWithError() throws {
        session?.clearTransactions()
        session?.resetToDefaultState()
        session = nil
    }

    @MainActor
    func testLocalPurchaseSurvivesRelaunchAndLosesAccessAfterRefund() async throws {
        let store = DateGame.Storefront(client: StoreKitClient())
        var verified = 0
        store.onVerifiedPurchase = { sale in
            XCTAssertEqual(sale.environment, .xcode)
            verified += 1
        }
        await store.refresh()
        XCTAssertFalse(store.hasAccess(to: .dates))
        await store.purchase(.dates)
        XCTAssertTrue(store.hasAccess(to: .dates))
        XCTAssertEqual(verified, 1)
        let reopened = DateGame.Storefront(client: StoreKitClient())
        await reopened.refresh()
        XCTAssertTrue(reopened.hasAccess(to: .dates))
        XCTAssertFalse(reopened.hasAccess(to: .anniversary))
        let sale = try XCTUnwrap(
            session.allTransactions().first { $0.productIdentifier == StoreProduct.dates.rawValue })
        try session.refundTransaction(identifier: sale.identifier)
        try await waitUntil { !reopened.hasAccess(to: .dates) }
        await reopened.refresh()
        XCTAssertFalse(reopened.hasAccess(to: .dates))
    }

    @MainActor
    func testLocalApprovalUnlocksOnlyItsOwnProduct() async throws {
        session.askToBuyEnabled = true
        let store = DateGame.Storefront(client: StoreKitClient())
        await store.purchase(.anniversary)
        XCTAssertTrue(store.pending.contains(.anniversary))
        XCTAssertFalse(store.hasAccess(to: .anniversary))
        let request = try XCTUnwrap(session.allTransactions().first { $0.pendingAskToBuyConfirmation })
        try session.approveAskToBuyTransaction(identifier: request.identifier)
        try await waitUntil { store.hasAccess(to: .anniversary) }
        XCTAssertFalse(store.hasAccess(to: .dates))
        XCTAssertFalse(store.pending.contains(.anniversary))
    }

    @MainActor
    private func waitUntil(_ condition: () -> Bool) async throws {
        for _ in 0..<60 {
            if condition() { return }
            try await Task.sleep(for: .milliseconds(100))
        }
        XCTFail("StoreKit did not deliver the expected entitlement update.")
    }

    func testCanadianPilotPricesAndProductTypes() async throws {
        let products = try await Product.products(for: expectedPrices.keys)
        XCTAssertEqual(Set(products.map(\.id)), Set(expectedPrices.keys))
        for product in products {
            XCTAssertEqual(product.type, .nonConsumable)
            XCTAssertEqual(product.priceFormatStyle.currencyCode, "CAD")
            XCTAssertEqual(product.price, expectedPrices[product.id])
            XCTAssertFalse(product.displayPrice.isEmpty)
        }
    }
}
