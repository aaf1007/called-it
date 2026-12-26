import Foundation
import StoreKit
import Testing

@testable import DateGame

@MainActor
struct CommerceTests {
    @Test func localizedCatalogAndIndependentAccess() async {
        #expect(StoreProduct.dates.rawValue == "ca.calledit.pilot.dates")
        #expect(StoreProduct.anniversary.rawValue == "ca.calledit.pilot.anniversary")
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        client.entitlements = [client.verified(.dates)]
        await store.refresh()
        #expect(store.displayPrice(for: .dates) == "3,99 €")
        #expect(store.displayPrice(for: .anniversary) == "9,99 €")
        #expect(store.hasAccess(to: .dates))
        #expect(!store.hasAccess(to: .anniversary))
        #expect(client.syncCount == 0)
        #expect(client.finished.isEmpty)
    }

    @Test func offlineRelaunchUsesOnlyStoreKitVerifiedRecords() async {
        let client = TestStore()
        client.catalog = .failure(TestStore.Failure.offline)
        client.entitlements = [client.verified(.anniversary)]
        let store = DateGame.Storefront(client: client)
        await client.connectivity(false)
        await store.refresh()
        #expect(store.hasAccess(to: .anniversary))
        #expect(!store.hasAccess(to: .dates))
        #expect(store.displayPrice(for: .dates) == nil)
        #expect(store.lastError == .productsUnavailable)

        client.entitlements = []
        await store.refresh()
        #expect(store.hasAccess(to: .anniversary))
        let freshClient = TestStore()
        let relaunched = DateGame.Storefront(client: freshClient)
        await freshClient.connectivity(false)
        await relaunched.refresh()
        #expect(!relaunched.hasAccess(to: .anniversary))

        client.catalog = .success([.dates: "$3.99"])
        await client.connectivity(true)
        #expect(!store.hasAccess(to: .anniversary))
        #expect(store.displayPrice(for: .dates) == "$3.99")
        #expect(store.lastError == nil)
        #expect(client.syncCount == 0)
    }

    @Test func unverifiedSnapshotDoesNotGrantAccessOrEraseAnEarlierVerifiedPurchase() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        await client.connectivity(false)
        client.entitlements = [client.verified(.dates)]
        await store.refresh()
        client.entitlements = [.unverified(.dates), .unverified(.anniversary)]
        await store.refresh()
        #expect(store.hasAccess(to: .dates))
        #expect(!store.hasAccess(to: .anniversary))
        #expect(store.lastError == .verificationFailed)
        #expect(client.finished.isEmpty)
    }

    @Test func failedCatalogRefreshRetainsAccessButWithdrawsStaleOffers() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        client.entitlements = [client.verified(.dates)]
        await store.refresh()
        client.catalog = .failure(.offline)
        await store.refresh()
        #expect(store.displayPrice(for: .anniversary) == nil)
        #expect(store.hasAccess(to: .dates))
        await store.purchase(.anniversary)
        #expect(client.orders.isEmpty)
        #expect(store.lastError == .productsUnavailable)
    }
}
