import Foundation
import StoreKit
import Testing

@testable import DateGame

@MainActor
struct CommerceUpdateTests {
    @Test func delayedApprovalFinishesAndReportsOnce() async throws {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        var sales: [StoreProduct] = []
        store.onVerifiedPurchase = { product, context, _ in
            #expect(context == .sandbox)
            sales.append(product)
        }
        client.checkout = { _, _ in .pending }
        await store.purchase(.dates)
        let token = try #require(client.tokens[.dates])
        let approved = client.verified(.dates, environment: .sandbox, token: token)
        await client.update(approved)
        await client.update(approved)
        #expect(store.hasAccess(to: .dates))
        #expect(store.pending.isEmpty)
        #expect(sales == [.dates])
        #expect(client.finished == [1])
        #expect(client.syncCount == 0)
    }

    @Test func relaunchAndUnrelatedDeliveriesDoNotCountAsSales() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        store.onVerifiedPurchase = { _, _, _ in Issue.record("Replayed an old or unrelated sale") }
        let recovered = client.verified(.dates, token: UUID())
        client.entitlements = [recovered]
        await store.refresh()
        await client.update(recovered)
        #expect(store.hasAccess(to: .dates))
        client.checkout = { _, _ in .pending }
        await store.purchase(.anniversary)
        await client.update(client.verified(.anniversary, id: 2, token: UUID()))
        #expect(store.hasAccess(to: .anniversary))
        #expect(store.pending.isEmpty)
        #expect(client.finished == [1, 2])
    }

    @Test func updateCanBeatAPendingResponse() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        client.checkout = { product, token in
            await client.update(client.verified(product, token: token))
            return .pending
        }
        await store.purchase(.dates)
        #expect(store.pending.isEmpty)
        #expect(store.hasAccess(to: .dates))
        #expect(client.finished == [1])
    }

    @Test func unverifiedApprovalCannotLeaveCheckoutStuckPending() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        client.checkout = { product, _ in
            await client.update(.unverified(product))
            return .pending
        }
        await store.purchase(.dates)
        #expect(!store.hasAccess(to: .dates))
        #expect(store.pending.isEmpty)
        #expect(store.lastError == .verificationFailed)
        #expect(client.finished.isEmpty)
    }

    @Test func explicitRestoreCanRecoverAMatchingPendingSaleOnlyOnce() async throws {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        var sales = 0
        store.onVerifiedPurchase = { _, _, _ in sales += 1 }
        client.checkout = { _, _ in .pending }
        await store.purchase(.dates)
        let token = try #require(client.tokens[.dates])
        let restored = client.verified(.dates, token: token)
        client.entitlements = [restored]
        await store.restore()
        await client.update(restored)
        #expect(sales == 1)
        #expect(store.hasAccess(to: .dates))
        #expect(store.pending.isEmpty)
        #expect(client.finished == [1])
    }

    @Test func interruptedPurchaseCanCompleteLater() async throws {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        var sales = 0
        store.onVerifiedPurchase = { _, _, _ in sales += 1 }
        client.checkout = { _, _ in throw TestStore.Failure.offline }
        await store.purchase(.dates)
        let token = try #require(client.tokens[.dates])
        await client.update(client.verified(.dates, token: token))
        await store.purchase(.dates)
        #expect(client.orders == [.dates])
        #expect(store.hasAccess(to: .dates))
        #expect(store.lastError == nil)
        #expect(sales == 1)
    }

    @Test func staleSnapshotAndReplayCannotUndoARefund() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        let sale = client.verified(.dates)
        client.entitlements = [sale, client.verified(.anniversary, id: 2)]
        await client.connectivity(false)
        await store.refresh()
        client.duringSnapshot = {
            await client.update(client.verified(.dates, signedAt: 3, revoked: true))
        }
        await store.refresh()
        #expect(!store.hasAccess(to: .dates))
        #expect(store.hasAccess(to: .anniversary))
        await client.update(sale)
        #expect(!store.hasAccess(to: .dates))
        await client.update(client.verified(.dates, id: 3, signedAt: 4))
        #expect(store.hasAccess(to: .dates))
        await client.update(client.verified(.dates, signedAt: 3, revoked: true))
        #expect(store.hasAccess(to: .dates))
        #expect(client.finished == [1, 3])
        #expect(client.syncCount == 0)
    }

    @Test func staleSnapshotCannotDropANewlyApprovedProduct() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        await client.connectivity(true)
        client.entitlements = [client.verified(.dates)]
        client.duringSnapshot = {
            await client.update(client.verified(.anniversary, id: 2))
        }
        await store.refresh()
        #expect(store.hasAccess(to: .dates))
        #expect(store.hasAccess(to: .anniversary))
        #expect(client.finished == [2])
    }

    @Test func unverifiedUpdateNeverFinishesOrBlocksTheOtherProduct() async {
        let client = TestStore()
        let store = DateGame.Storefront(client: client)
        await client.update(.unverified(.dates))
        #expect(!store.hasAccess(to: .dates))
        #expect(store.lastError == .verificationFailed)
        #expect(client.finished.isEmpty)
        client.entitlements = [.unverified(.dates)]
        client.checkout = { product, token in .success(client.verified(product, id: 2, token: token)) }
        await store.purchase(.dates)
        await store.purchase(.anniversary)
        #expect(!store.hasAccess(to: .dates))
        #expect(store.hasAccess(to: .anniversary))
        #expect(client.orders == [.anniversary])
        #expect(client.finished == [2])
    }
}
