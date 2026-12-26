import Foundation
import StoreKit
import Testing

@testable import DateGame

@MainActor @Suite
struct CommerceResilienceTests {
    @Test func aMatchingDelayedApprovalSurvivesRelaunchAndIsCountedOnce() async throws {
        let folder = URL.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let client = TestStore()
        let checkout = DateGame.Storefront(client: client, checkoutDirectory: folder)
        client.checkout = { _, _ in .pending }
        await checkout.purchase(.dates)
        let token = try #require(client.tokens[.dates])
        let approval = client.verified(.dates, token: token)
        client.entitlements = [approval]
        var sales = 0
        for _ in 0...1 {
            let reopened = DateGame.Storefront(client: client, checkoutDirectory: folder)
            reopened.onVerifiedPurchase = { _, _, _ in sales += 1 }
            await reopened.refresh()
            await client.update(approval)
            #expect(reopened.hasAccess(to: .dates))
        }
        #expect(sales == 1)
        #expect(client.orders == [.dates])
    }

    @Test func aLateRefundCannotCancelAnUnrelatedPendingApproval() async throws {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        var sales = 0
        store.onVerifiedPurchase = { _, _, _ in sales += 1 }
        client.checkout = { _, _ in .pending }
        await store.purchase(.dates)
        let token = try #require(client.tokens[.dates])
        await client.update(client.verified(.dates, revoked: true, token: UUID()))
        #expect(store.pending == [.dates])
        await client.update(client.verified(.dates, id: 2, token: token))
        #expect(store.hasAccess(to: .dates))
        #expect(sales == 1)
    }

    @Test func offerEligibilityNeedsAPriceAndAConfirmedNonowner() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        #expect(!store.canOffer(.dates))
        client.entitlements = [client.verified(.anniversary, id: 2)]
        await store.refresh()
        #expect(store.canOffer(.dates))
        #expect(!store.canOffer(.anniversary))
        client.checkout = { _, _ in .pending }
        await store.purchase(.dates)
        #expect(!store.canOffer(.dates))
    }

    @Test func restrictionsPreventCheckoutAndEligibleExposure() async {
        let client = TestStore()
        client.canMakePayments = false
        let store = DateGame.Storefront(client: client)
        await store.refresh()
        #expect(!store.canOffer(.dates))
        await store.purchase(.dates)
        #expect(client.orders.isEmpty)
        #expect(store.error(for: .dates) == .purchasesRestricted)
    }

    @Test func verificationFailureIsScopedToOneProduct() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        client.entitlements = [.unverified(.anniversary)]
        await store.refresh()
        #expect(store.error(for: .dates) == nil)
        #expect(store.canOffer(.dates))
        #expect(store.error(for: .anniversary) == .verificationFailed)
        #expect(!store.canOffer(.anniversary))
    }

    @Test func aRefundCarriesTheOriginalSaleDateInsteadOfTheDeliveryDate() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        var refunded: Date?
        store.onRefund = { _, _, date in refunded = date }
        client.entitlements = [client.verified(.dates, id: 25, signedAt: 70, revoked: true)]
        await store.refresh()
        #expect(refunded == Date(timeIntervalSince1970: 25))
    }

    @Test func cancelledRefreshCannotDiscardAnEarlierValidPrice() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        client.duringOffers = {
            client.duringOffers = { withUnsafeCurrentTask { $0?.cancel() } }
            await Task { await store.refresh() }.value
        }
        await store.refresh()
        #expect(store.displayPrice(for: .dates) == "3,99 €")
    }

    @Test func syncedEmptyRestoreAllowsAnExplicitRetryOfADeclinedApproval() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        client.checkout = { _, _ in .pending }
        await store.purchase(.dates)
        await store.purchase(.dates)
        #expect(client.orders == [.dates])
        await store.restore()
        #expect(store.pending.isEmpty)
        #expect(client.orders == [.dates])
        client.checkout = { product, token in .success(client.verified(product, token: token)) }
        await store.purchase(.dates)
        #expect(store.hasAccess(to: .dates))
        #expect(client.orders == [.dates, .dates])
    }

    @Test func cancelledRestoreCannotClearPendingApproval() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        client.checkout = { _, _ in .pending }
        await store.purchase(.dates)
        client.syncAction = { throw StoreKitError.userCancelled }
        await store.restore()
        #expect(store.pending == [.dates])
        #expect(client.orders == [.dates])
    }

    @Test func alreadyRefreshedTransactionStillNeedsFinishing() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        client.entitlements = [client.verified(.dates, signedAt: 8)]
        await store.refresh()
        await client.update(client.verified(.dates, signedAt: 4))
        await client.update(client.verified(.dates, signedAt: 5))
        #expect(client.finished == [1])
        #expect(store.hasAccess(to: .dates))
    }

    @Test(arguments: [true, false])
    func refundOfAnotherTransactionCannotRemoveOwnership(refundFirst: Bool) async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        let revoked = client.verified(.dates, id: 1, signedAt: 10, revoked: true)
        let owned = client.verified(.dates, id: 2, signedAt: 6)
        client.entitlements = refundFirst ? [revoked, owned] : [owned, revoked]
        await store.refresh()
        await client.update(revoked)
        #expect(store.hasAccess(to: .dates))
        await client.update(client.verified(.dates, id: 2, signedAt: 11, revoked: true))
        #expect(!store.hasAccess(to: .dates))
    }

    @Test func anUnverifiedUpdateCannotUndoVerifiedAccess() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        await client.update(client.verified(.dates))
        await client.update(.unverified(.dates))
        #expect(store.hasAccess(to: .dates))
        #expect(client.finished == [1])
    }
}
