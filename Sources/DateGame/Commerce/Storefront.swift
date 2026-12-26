import Observation
import StoreKit

@MainActor @Observable
public final class Storefront {
    public private(set) var lastError: StorefrontError?

    private let client: any StoreClient
    private var prices: [StoreProduct: String] = [:]
    private var owned: Set<StoreProduct> = []
    private var online: Bool?

    public convenience init() {
        self.init(client: StoreKitClient())
    }

    init(client: any StoreClient) {
        self.client = client
        client.observeConnectivity { [weak self] online in
            guard let self else { return }
            let reconnected = online && self.online == false
            self.online = online
            if reconnected { await self.refresh() }
        }
    }

    public func displayPrice(for product: StoreProduct) -> String? {
        prices[product]
    }

    public func hasAccess(to product: StoreProduct) -> Bool {
        owned.contains(product)
    }

    public func refresh() async {
        lastError = nil
        let records = await client.currentEntitlements()
        // StoreKit supplies the on-device records. An offline omission alone
        // cannot tell us if previously verified access was refunded.
        if online == true { owned.removeAll() }
        for record in records {
            switch record {
            case .verified(let transaction):
                if transaction.revoked {
                    owned.remove(transaction.product)
                } else {
                    owned.insert(transaction.product)
                }
            case .unverified(let product):
                owned.remove(product)
                lastError = .verificationFailed
            }
        }

        do {
            prices = try await client.prices()
            if prices.isEmpty { lastError = .productsUnavailable }
        } catch {
            lastError = .productsUnavailable
        }
    }
}
