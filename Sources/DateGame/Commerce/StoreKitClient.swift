import Network
import StoreKit

@MainActor
final class StoreKitClient: StoreClient {
    var canMakePayments: Bool { AppStore.canMakePayments }

    private var connectivity: Task<Void, Never>?
    private var updates: Task<Void, Never>?

    deinit {
        connectivity?.cancel()
        updates?.cancel()
    }

    func observeTransactions(_ receive: @escaping @MainActor (StoreRecord) async -> Void) {
        updates = Task {
            for await result in Transaction.updates {
                guard !Task.isCancelled else { return }
                if let record = Self.record(result) { await receive(record) }
            }
        }
    }

    func observeConnectivity(_ receive: @escaping @MainActor (Bool) async -> Void) {
        connectivity = Task {
            let monitor = NWPathMonitor()
            defer { monitor.cancel() }
            for await path in monitor {
                guard !Task.isCancelled else { return }
                // A slow catalog request must not block delivery of a subsequent disconnect.
                let online = path.status == .satisfied
                Task { await receive(online) }
            }
        }
    }

    func offers() async throws -> [StoreProduct: StoreOffer] {
        let catalog = try await Product.products(for: StoreProduct.allCases.map(\.rawValue))
        var offers: [StoreProduct: StoreOffer] = [:]
        for product in catalog where product.type == .nonConsumable {
            guard let key = StoreProduct(rawValue: product.id) else { continue }
            offers[key] = StoreOffer(displayPrice: product.displayPrice) { token in
                switch try await product.purchase(options: [.appAccountToken(token)]) {
                case .userCancelled: return .cancelled
                case .pending: return .pending
                case .success(let result):
                    guard let record = Self.record(result) else { throw StorefrontError.verificationFailed }
                    return .success(record)
                @unknown default: throw StorefrontError.purchaseFailed
                }
            }
        }
        return offers
    }

    func sync() async throws {
        try await AppStore.sync()
    }

    func currentEntitlements() async -> [StoreRecord] {
        var records: [StoreRecord] = []
        for await result in Transaction.currentEntitlements {
            if let record = Self.record(result) { records.append(record) }
        }
        // Refunded purchases are absent from currentEntitlements on a cold launch.
        for product in StoreProduct.allCases where !records.contains(where: { $0.product == product }) {
            guard let latest = await Transaction.latest(for: product.rawValue),
                case .verified(let transaction) = Self.record(latest), transaction.revoked
            else { continue }
            records.append(.verified(transaction))
        }
        return records
    }

    private static func record(_ result: VerificationResult<Transaction>) -> StoreRecord? {
        switch result {
        case .unverified(let transaction, _):
            guard let product = StoreProduct(rawValue: transaction.productID) else { return nil }
            return .unverified(product)
        case .verified(let transaction):
            guard let product = StoreProduct(rawValue: transaction.productID) else { return nil }
            guard transaction.productType == .nonConsumable else { return .unverified(product) }
            let original =
                transaction.id == transaction.originalID && transaction.ownershipType == .purchased
                && transaction.reason == .purchase
            return .verified(
                VerifiedTransaction(
                    product: product, id: transaction.id, signedDate: transaction.signedDate,
                    purchasedAt: transaction.originalPurchaseDate,
                    revoked: transaction.revocationDate != nil, environment: transaction.environment,
                    purchaseToken: original ? transaction.appAccountToken : nil,
                    finish: { await transaction.finish() }
                ))
        }
    }
}
