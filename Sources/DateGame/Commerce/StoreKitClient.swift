import Network
import StoreKit

@MainActor
final class StoreKitClient: StoreClient {
    private var connectivity: Task<Void, Never>?

    deinit {
        connectivity?.cancel()
    }

    func observeConnectivity(_ receive: @escaping @MainActor (Bool) async -> Void) {
        connectivity = Task {
            let monitor = NWPathMonitor()
            defer { monitor.cancel() }
            for await path in monitor {
                guard !Task.isCancelled else { return }
                await receive(path.status == .satisfied)
            }
        }
    }

    func prices() async throws -> [StoreProduct: String] {
        let catalog = try await Product.products(for: StoreProduct.allCases.map(\.rawValue))
        var prices: [StoreProduct: String] = [:]
        for product in catalog where product.type == .nonConsumable {
            if let key = StoreProduct(rawValue: product.id) { prices[key] = product.displayPrice }
        }
        return prices
    }

    func currentEntitlements() async -> [StoreRecord] {
        var records: [StoreRecord] = []
        for await result in Transaction.currentEntitlements {
            if let record = Self.record(result) { records.append(record) }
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
            let original = transaction.id == transaction.originalID && transaction.ownershipType == .purchased
            return .verified(VerifiedTransaction(
                product: product, id: transaction.id, signedDate: transaction.signedDate,
                revoked: transaction.revocationDate != nil, environment: transaction.environment,
                purchaseToken: original ? transaction.appAccountToken : nil,
                finish: { await transaction.finish() }
            ))
        }
    }
}
