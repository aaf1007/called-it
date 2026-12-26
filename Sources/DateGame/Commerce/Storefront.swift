import Foundation
import Observation
import StoreKit

@MainActor @Observable
public final class Storefront {
    public private(set) var purchasing: StoreProduct?
    public private(set) var isRestoring = false
    public private(set) var pending: Set<StoreProduct> = []

    public var isProcessing: Bool { purchasing != nil || isRestoring }

    public var lastError: StorefrontError? {
        if let actionError { return actionError }
        if !unverified.isEmpty { return .verificationFailed }
        return catalogUnavailable ? .productsUnavailable : nil
    }

    /// Receives new checkouts only. The caller controls consent and reporting.
    @ObservationIgnored
    public var onVerifiedPurchase: (@MainActor (StoreProduct, AppStore.Environment) -> Void)?

    private let client: any StoreClient
    private var actionError: StorefrontError?
    private var catalogUnavailable = false
    private var offers: [StoreProduct: StoreOffer] = [:]
    private var records: [StoreProduct: VerifiedTransaction] = [:]
    private var unverified: Set<StoreProduct> = []
    private var online: Bool?
    private var attempts: [StoreProduct: UUID] = [:]
    private var finishedRevocationState: [UInt64: Bool] = [:]
    private var revision = 0
    private var lastChange: [StoreProduct: Int] = [:]
    private var catalogRequest = 0

    public convenience init() {
        self.init(client: StoreKitClient())
    }

    init(client: any StoreClient) {
        self.client = client
        client.observeTransactions { [weak self] record in
            await self?.deliver(record)
        }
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
        records[product]?.revoked == false && !unverified.contains(product)
    }

    /// Call at launch and when the app returns to the foreground.
    public func refresh() async {
        await reconcile()
        await loadOffers()
    }

    public func purchase(_ product: StoreProduct) async {
        guard !Task.isCancelled, !isProcessing, !pending.contains(product), !hasAccess(to: product) else {
            return
        }
        purchasing = product
        defer { purchasing = nil }
        actionError = nil

        if offers[product] == nil { await loadOffers() }
        await reconcile()
        guard !Task.isCancelled, !hasAccess(to: product), !unverified.contains(product) else { return }
        guard let offer = offers[product] else {
            catalogUnavailable = true
            return
        }

        // The ephemeral token correlates a delayed approval to this checkout.
        // It is never persisted by the app or used to authorize access.
        let token = UUID()
        attempts[product] = token
        do {
            switch try await offer.purchase(token) {
            case .cancelled:
                attempts[product] = nil
            case .pending:
                if attempts[product] == token { pending.insert(product) }
            case .success(let record):
                guard record.product == product else {
                    attempts[product] = nil
                    actionError = .verificationFailed
                    return
                }
                await deliver(record)
            }
        } catch StoreKitError.userCancelled {
            attempts[product] = nil
        } catch {
            guard attempts[product] == token else { return }
            actionError = error as? StorefrontError ?? .purchaseFailed
        }
    }

    /// Only call from an explicit Restore Purchases action. Sync can prompt for sign-in.
    public func restore() async {
        guard !Task.isCancelled, !isProcessing else { return }
        isRestoring = true
        defer { isRestoring = false }
        actionError = nil
        do {
            try await client.sync()
            await reconcile(synced: true)
        } catch StoreKitError.userCancelled {
            return
        } catch {
            actionError = .restoreFailed
        }
    }

    private func reconcile(synced: Bool = false) async {
        revision += 1
        let request = revision
        let snapshot = await client.currentEntitlements()
        guard !Task.isCancelled else { return }

        // A purchase or refund can arrive while StoreKit is enumerating. Keep
        // the more recent result for that product and reconcile the others.
        for product in StoreProduct.allCases where request > lastChange[product, default: 0] {
            lastChange[product] = request
            if let record = snapshot.first(where: { $0.product == product }) {
                apply(record)
            } else if synced || online == true {
                // An offline omission alone cannot invalidate verified access.
                if records[product]?.revoked == false { records[product] = nil }
                unverified.remove(product)
            }
        }
    }

    private func deliver(_ record: StoreRecord) async {
        revision += 1
        lastChange[record.product] = revision
        guard let transaction = apply(record),
            finishedRevocationState[transaction.id] != transaction.revoked
        else { return }
        finishedRevocationState[transaction.id] = transaction.revoked
        await transaction.finish()
    }

    @discardableResult
    private func apply(_ record: StoreRecord) -> VerifiedTransaction? {
        let product = record.product
        guard case .verified(let transaction) = record else {
            unverified.insert(product)
            pending.remove(product)
            attempts[product] = nil
            return nil
        }
        if let current = records[product], !transaction.supersedes(current) { return nil }
        records[product] = transaction
        unverified.remove(product)
        pending.remove(product)
        guard let token = attempts.removeValue(forKey: product) else { return transaction }
        if actionError == .purchaseFailed { actionError = nil }
        if !transaction.revoked, transaction.purchaseToken == token, !isRestoring {
            onVerifiedPurchase?(product, transaction.environment)
        }
        return transaction
    }

    private func loadOffers() async {
        catalogRequest += 1
        let request = catalogRequest
        let catalog = try? await client.offers()
        guard request == catalogRequest, !Task.isCancelled else { return }
        offers = catalog ?? [:]
        catalogUnavailable = offers.isEmpty
    }
}
