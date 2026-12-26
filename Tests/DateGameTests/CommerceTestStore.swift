import Foundation
import StoreKit

@testable import DateGame

@MainActor
final class TestStore: StoreClient {
    enum Failure: Error { case offline }

    var canMakePayments = true
    var catalog: Result<[StoreProduct: String], Failure> = .success([
        .dates: "3,99 €", .anniversary: "9,99 €",
    ])
    var entitlements: [StoreRecord] = []
    var syncCount = 0
    var finished: [UInt64] = []
    var orders: [StoreProduct] = []
    var tokens: [StoreProduct: UUID] = [:]
    var checkout: @MainActor (StoreProduct, UUID) async throws -> CheckoutResult = { _, _ in .cancelled }
    var syncAction: @MainActor () async throws -> Void = {}
    var connectivity: @MainActor (Bool) async -> Void = { _ in }
    var update: @MainActor (StoreRecord) async -> Void = { _ in }
    var duringOffers: (@MainActor () async -> Void)?
    var duringSnapshot: (@MainActor () async -> Void)?

    func offers() async throws -> [StoreProduct: StoreOffer] {
        let hook = duringOffers
        duringOffers = nil
        await hook?()
        var offers: [StoreProduct: StoreOffer] = [:]
        for (product, price) in try catalog.get() {
            offers[product] = StoreOffer(displayPrice: price) { [self] token in
                orders.append(product)
                tokens[product] = token
                let action = checkout
                checkout = { _, _ in .cancelled }
                return try await action(product, token)
            }
        }
        return offers
    }

    func sync() async throws {
        syncCount += 1
        let action = syncAction
        syncAction = {}
        try await action()
    }

    func currentEntitlements() async -> [StoreRecord] {
        let snapshot = entitlements
        let hook = duringSnapshot
        duringSnapshot = nil
        await hook?()
        return snapshot
    }

    func observeTransactions(_ receive: @escaping @MainActor (StoreRecord) async -> Void) {
        update = receive
    }

    func observeConnectivity(_ receive: @escaping @MainActor (Bool) async -> Void) {
        connectivity = receive
    }

    func verified(
        _ product: StoreProduct, id: UInt64 = 1, signedAt: TimeInterval = 1,
        revoked: Bool = false, environment: AppStore.Environment = .xcode, token: UUID? = nil
    ) -> StoreRecord {
        .verified(
            VerifiedTransaction(
                product: product, id: id, signedDate: Date(timeIntervalSince1970: signedAt),
                purchasedAt: Date(timeIntervalSince1970: TimeInterval(id)),
                revoked: revoked, environment: environment, purchaseToken: token,
                finish: { [weak self] in self?.finished.append(id) }
            ))
    }
}
