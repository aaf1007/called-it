import Foundation
import StoreKit
import Testing

@testable import DateGame

@MainActor
struct CommerceCheckoutTests {
    @Test(arguments: [AppStore.Environment.sandbox, .production, .xcode])
    func checkoutGrantsOnlyItsProductThenFinishes(_ environment: AppStore.Environment) async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        var purchases: [StoreProduct] = []
        store.onVerifiedPurchase = { product, context, _ in
            #expect(context == environment)
            #expect(client.finished.isEmpty)
            purchases.append(product)
        }
        client.checkout = { product, token in
            .success(client.verified(product, environment: environment, token: token))
        }
        await store.purchase(.dates)
        await store.purchase(.dates)
        #expect(client.orders == [.dates])
        #expect(client.finished == [1])
        #expect(purchases == [.dates])
        #expect(store.hasAccess(to: .dates))
        #expect(!store.hasAccess(to: .anniversary))
        #expect(!store.isProcessing)
        #expect(store.lastError == nil)
    }

    @Test func checkoutPreflightsExistingOwnershipAndRejectsMissingProduct() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        client.catalog = .success([.dates: "$3.99"])
        await store.refresh()
        client.entitlements = [client.verified(.dates)]
        await store.purchase(.dates)
        #expect(store.hasAccess(to: .dates))
        await store.purchase(.anniversary)
        #expect(store.lastError == .productsUnavailable)
        #expect(!store.hasAccess(to: .anniversary))
        #expect(client.orders.isEmpty)
        #expect(client.syncCount == 0)
    }

    @Test func cancelledAndInterruptedCheckoutCanRetry() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        client.checkout = { _, _ in .cancelled }
        await store.purchase(.dates)
        #expect(!store.hasAccess(to: .dates))
        #expect(store.lastError == nil)
        #expect(!store.isProcessing)
        client.checkout = { _, _ in throw TestStore.Failure.offline }
        await store.purchase(.dates)
        #expect(store.lastError == .purchaseFailed)
        #expect(!store.hasAccess(to: .dates))
        #expect(store.pending.isEmpty)
        #expect(!store.isProcessing)
        #expect(client.finished.isEmpty)
        client.checkout = { product, token in .success(client.verified(product, token: token)) }
        await store.purchase(.dates)
        #expect(store.hasAccess(to: .dates))
        #expect(store.lastError == nil)
        #expect(client.orders.count == 3)
        #expect(client.finished == [1])
    }

    @Test(arguments: [StoreProduct.dates, .anniversary])
    func pendingDoesNotRetryOrBlockOtherProduct(_ product: StoreProduct) async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        let other: StoreProduct = product == .dates ? .anniversary : .dates
        client.checkout = { _, _ in .pending }
        await store.purchase(product)
        await store.purchase(product)
        #expect(!store.isProcessing)
        #expect(!store.hasAccess(to: product))
        #expect(store.pending == [product])
        #expect(client.orders == [product])
        #expect(client.finished.isEmpty)
        client.checkout = { key, token in .success(client.verified(key, id: 2, token: token)) }
        await store.purchase(other)
        #expect(store.hasAccess(to: other))
        #expect(!store.hasAccess(to: product))
        #expect(client.orders == [product, other])
        #expect(store.pending == [product])
    }

    @Test(arguments: [false, true])
    func rejectsWrongOrUnverifiedCheckout(_ wrongProduct: Bool) async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        store.onVerifiedPurchase = { _, _, _ in Issue.record("Invalid order counted as a sale") }
        client.checkout = { _, token in
            .success(wrongProduct ? client.verified(.anniversary, token: token) : .unverified(.dates))
        }
        await store.purchase(.dates)
        #expect(store.lastError == .verificationFailed)
        #expect(!store.hasAccess(to: .dates))
        #expect(!store.hasAccess(to: .anniversary))
        #expect(client.finished.isEmpty)
    }

    @Test func overlappingTapsCannotOpenAnotherPaymentSheet() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        client.checkout = { product, token in
            #expect(store.purchasing == .dates)
            #expect(store.isProcessing)
            if client.orders.count == 1 {
                await store.purchase(.dates)
                await store.purchase(.anniversary)
                await store.restore()
            }
            return .success(client.verified(product, token: token))
        }
        await store.purchase(.dates)
        #expect(client.orders == [.dates])
        #expect(client.syncCount == 0)
        #expect(!store.isProcessing)
    }

    @Test func restoreSyncsOnlyOnRequestAndNeverReportsNewSales() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        store.onVerifiedPurchase = { _, _, _ in Issue.record("Restoration counted as a sale") }
        await store.refresh()
        #expect(client.syncCount == 0)
        client.syncAction = { throw TestStore.Failure.offline }
        await store.restore()
        #expect(store.lastError == .restoreFailed)
        #expect(!store.isProcessing)
        #expect(!store.hasAccess(to: .dates))
        client.syncAction = {
            #expect(store.isRestoring)
            #expect(store.isProcessing)
            if client.syncCount == 2 {
                await store.restore()
                await store.purchase(.dates)
            }
            client.entitlements = [client.verified(.dates)]
        }
        await store.restore()
        #expect(store.lastError == nil)
        #expect(!store.isRestoring)
        #expect(store.hasAccess(to: .dates))
        #expect(!store.hasAccess(to: .anniversary))
        #expect(client.syncCount == 2)
        #expect(client.orders.isEmpty)
        #expect(client.finished.isEmpty)
        client.syncAction = { client.entitlements = [] }
        await store.restore()
        #expect(!store.hasAccess(to: .dates))
    }

    @Test func cancelledTasksDoNotOpenStoreSheets() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        await Task { @MainActor in
            withUnsafeCurrentTask { $0?.cancel() }
            await store.purchase(.dates)
            await store.restore()
        }.value
        #expect(!store.isProcessing)
        #expect(client.orders.isEmpty)
        #expect(client.syncCount == 0)
    }

    @Test func storeKitCancellationLeavesVerifiedAccessAlone() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        client.entitlements = [client.verified(.dates)]
        client.checkout = { _, _ in throw StoreKitError.userCancelled }
        client.syncAction = { throw StoreKitError.userCancelled }
        await store.purchase(.anniversary)
        #expect(store.lastError == nil)
        await store.restore()
        #expect(store.lastError == nil)
        #expect(store.hasAccess(to: .dates))
        #expect(!store.hasAccess(to: .anniversary))
        #expect(!store.isProcessing)
    }
}
