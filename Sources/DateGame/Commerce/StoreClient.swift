import Foundation
import StoreKit

public enum StoreProduct: String, CaseIterable, Codable, Sendable {
    case dates = "ca.calledit.pilot.dates"
    case anniversary = "ca.calledit.pilot.anniversary"
}

public enum StorefrontError: LocalizedError, Equatable {
    case purchasesRestricted
    case productsUnavailable
    case verificationFailed
    case purchaseFailed
    case restoreFailed

    public var errorDescription: String? {
        switch self {
        case .purchasesRestricted: "Purchases aren’t available on this device."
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
    let purchasedAt: Date
    let revoked: Bool
    let environment: AppStore.Environment
    let purchaseToken: UUID?
    let finish: @MainActor () async -> Void

    func supersedes(_ previous: VerifiedTransaction) -> Bool {
        if signedDate != previous.signedDate { return signedDate > previous.signedDate }
        // A replay with the same signature timestamp cannot undo a refund.
        return id != previous.id || !previous.revoked || revoked
    }
}

enum StoreRecord {
    case verified(VerifiedTransaction)
    case unverified(StoreProduct)

    var product: StoreProduct {
        switch self {
        case .verified(let transaction): transaction.product
        case .unverified(let product): product
        }
    }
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
    var canMakePayments: Bool { get }
    func offers() async throws -> [StoreProduct: StoreOffer]
    func currentEntitlements() async -> [StoreRecord]
    func sync() async throws
    func observeTransactions(_ receive: @escaping @MainActor (StoreRecord) async -> Void)
    func observeConnectivity(_ receive: @escaping @MainActor (Bool) async -> Void)
}
