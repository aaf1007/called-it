import Foundation
import StoreKit

@testable import DateGame

@MainActor
final class TestStore: StoreClient {
    enum Failure: Error { case offline }

    var catalog: Result<[StoreProduct: String], Failure> = .success([.dates: "3,99 €", .anniversary: "9,99 €"])
    var entitlements: [StoreRecord] = []
    var syncCount = 0
    var finished: [UInt64] = []
    var orders: [StoreProduct] = []
    var tokens: [StoreProduct: UUID] = [:]
    var checkout: @MainActor (StoreProduct, UUID) async throws -> CheckoutResult = { _, _ in .cancelled }
    var syncAction: @MainActor () async throws -> Void = {}
    var connectivity: @MainActor (Bool) async -> Void = { _ in }

    func offers() async throws -> [StoreProduct: StoreOffer] {
        var offers: [StoreProduct: StoreOffer] = [:]
        for (product, price) in try catalog.get() {
            offers[product] = StoreOffer(displayPrice: price) { [self] token in
                orders.append(product)
                tokens[product] = token
                return try await checkout(product, token)
            }
        }
        return offers
    }

    func sync() async throws {
        syncCount += 1
        try await syncAction()
    }

    func currentEntitlements() async -> [StoreRecord] {
        entitlements
    }

    func observeConnectivity(_ receive: @escaping @MainActor (Bool) async -> Void) {
        connectivity = receive
    }

    func verified(
        _ product: StoreProduct, id: UInt64 = 1, signedAt: TimeInterval = 1,
        revoked: Bool = false, environment: AppStore.Environment = .xcode, token: UUID? = nil
    ) -> StoreRecord {
        .verified(VerifiedTransaction(
            product: product, id: id, signedDate: Date(timeIntervalSince1970: signedAt),
            revoked: revoked, environment: environment, purchaseToken: token,
            finish: { [weak self] in self?.finished.append(id) }
        ))
    }
}
