import StoreKit
import StoreKitTest
import XCTest

private let expectedPrices: [String: Decimal] = [
    "ca.calledit.pilot.dates": Decimal(399) / 100,
    "ca.calledit.pilot.anniversary": Decimal(999) / 100,
]

final class CatalogTests: XCTestCase {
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
