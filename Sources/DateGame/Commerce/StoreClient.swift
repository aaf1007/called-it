import Foundation
import StoreKit

public enum StoreProduct: String, CaseIterable, Sendable {
    case dates = "ca.calledit.pilot.dates"
    case anniversary = "ca.calledit.pilot.anniversary"
}

public enum StorefrontError: LocalizedError, Equatable {
    case productsUnavailable
    case verificationFailed

    public var errorDescription: String? {
        switch self {
        case .productsUnavailable: "The store is unavailable. Try again later."
        case .verificationFailed: "We couldn't verify this purchase. Try Restore Purchases."
        }
    }
}

struct VerifiedTransaction {
    let product: StoreProduct
    let id: UInt64
    let signedDate: Date
    let revoked: Bool
    let environment: AppStore.Environment
    let purchaseToken: UUID?
    let finish: @MainActor () async -> Void
}

enum StoreRecord {
    case verified(VerifiedTransaction)
    case unverified(StoreProduct)
}

@MainActor
protocol StoreClient: AnyObject {
    func prices() async throws -> [StoreProduct: String]
    func currentEntitlements() async -> [StoreRecord]
    func observeConnectivity(_ receive: @escaping @MainActor (Bool) async -> Void)
}
