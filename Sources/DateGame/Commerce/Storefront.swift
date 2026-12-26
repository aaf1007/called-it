import Foundation
import Observation
import StoreKit

@MainActor @Observable
public final class Storefront {
    public private(set) var lastError: StorefrontError?
    public private(set) var purchasing: StoreProduct?
    public private(set) var isRestoring = false
    public private(set) var pending: Set<StoreProduct> = []

    public var isProcessing: Bool { purchasing != nil || isRestoring }

    /// Receives new checkouts only. The caller controls consent and reporting.
    @ObservationIgnored public var onVerifiedPurchase: (@MainActor (StoreProduct, AppStore.Environment) -> Void)?

    private let client: any StoreClient
    private var offers: [StoreProduct: StoreOffer] = [:]
    private var owned: Set<StoreProduct> = []
    private var online: Bool?
    private var attempts: [StoreProduct: UUID] = [:]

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
        offers[product]?.displayPrice
    }

    public func hasAccess(to product: StoreProduct) -> Bool {
        owned.contains(product)
    }

    /// Call at launch and when the app returns to the foreground.
    public func refresh() async {
        lastError = nil
        await reconcile()
        await loadOffers()
    }

    public func purchase(_ product: StoreProduct) async {
        guard !isProcessing, !pending.contains(product), !hasAccess(to: product) else { return }
        purchasing = product
        defer { purchasing = nil }
        lastError = nil

        if offers[product] == nil { await loadOffers() }
        await reconcile()
        guard !Task.isCancelled, !hasAccess(to: product), lastError != .verificationFailed else { return }
        guard let offer = offers[product] else {
            lastError = .productsUnavailable
            return
        }

        // An ephemeral token links an approval to this checkout, even if it
        // arrives later. It is never persisted or used to authorize access.
        let token = UUID()
        attempts[product] = token
        defer { if !pending.contains(product) { attempts[product] = nil } }
        do {
            switch try await offer.purchase(token) {
            case .cancelled: return
            case .pending: pending.insert(product)
            case .success(let record):
                guard case .verified(let transaction) = record, transaction.product == product else {
                    lastError = .verificationFailed
                    return
                }
                apply(transaction)
                await transaction.finish()
            }
        } catch StoreKitError.userCancelled {
            return
        } catch {
            lastError = error as? StorefrontError ?? .purchaseFailed
        }
    }

    /// Only call from an explicit Restore Purchases action. Sync can prompt for sign-in.
    public func restore() async {
        guard !isProcessing else { return }
        isRestoring = true
        defer { isRestoring = false }
        lastError = nil
        do {
            try await client.sync()
            await reconcile(synced: true)
        } catch StoreKitError.userCancelled {
            return
        } catch {
            lastError = .restoreFailed
        }
    }

    private func reconcile(synced: Bool = false) async {
        let records = await client.currentEntitlements()
        guard !Task.isCancelled else { return }
        // StoreKit supplies the on-device records. An offline omission alone
        // cannot tell us if previously verified access was refunded.
        if synced || online == true { owned.removeAll() }
        for record in records {
            switch record {
            case .verified(let transaction): apply(transaction)
            case .unverified(let product):
                owned.remove(product)
                lastError = .verificationFailed
            }
        }
    }

    private func apply(_ transaction: VerifiedTransaction) {
        let product = transaction.product
        pending.remove(product)
        let token = attempts.removeValue(forKey: product)
        guard !transaction.revoked else {
            owned.remove(product)
            return
        }
        owned.insert(product)
        if let token, transaction.purchaseToken == token, !isRestoring {
            onVerifiedPurchase?(product, transaction.environment)
        }
    }

    private func loadOffers() async {
        do {
            offers = try await client.offers()
            if offers.isEmpty { lastError = .productsUnavailable }
        } catch {
            lastError = .productsUnavailable
        }
    }
}
