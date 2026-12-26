import Foundation
import StoreKit

public enum StoreProduct: String, CaseIterable, Sendable {
    case dates = "ca.calledit.pilot.dates"
    case anniversary = "ca.calledit.pilot.anniversary"
}

public enum StorefrontError: LocalizedError, Equatable {
    case productsUnavailable
    case verificationFailed
    case purchaseFailed
    case restoreFailed

    public var errorDescription: String? {
        switch self {
        case .productsUnavailable: "The store is unavailable. Try again later."
        case .verificationFailed: "We couldn't verify this purchase. Try Restore Purchases."
        case .purchaseFailed: "The purchase couldn't be completed. Please try again."
        case .restoreFailed: "We couldn't restore your purchases. Please try again."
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

enum CheckoutResult {
    case success(StoreRecord)
    case pending
    case cancelled
}

struct StoreOffer {
    let displayPrice: String
    let purchase: @MainActor (UUID) async throws -> CheckoutResult
}

@MainActor
protocol StoreClient: AnyObject {
    func offers() async throws -> [StoreProduct: StoreOffer]
    func currentEntitlements() async -> [StoreRecord]
    func sync() async throws
    func observeConnectivity(_ receive: @escaping @MainActor (Bool) async -> Void)
}
