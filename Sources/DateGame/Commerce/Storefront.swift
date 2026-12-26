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

    public struct Sale {
        public let product: StoreProduct
        public let environment: AppStore.Environment
        public let purchasedAt: Date
        public let checkoutStarted: Date
    }

    @ObservationIgnored
    public var onAccessChecked: (@MainActor () -> Void)?

    /// Receives new checkouts only. The caller controls consent and reporting.
    @ObservationIgnored
    public var onVerifiedPurchase: (@MainActor (Sale) -> Void)?
    @ObservationIgnored
    public var onRefund: (@MainActor (StoreProduct, AppStore.Environment, Date) -> Void)?

    private let client: any StoreClient
    private var actionError: StorefrontError?
    private var actionProduct: StoreProduct?
    private var catalogUnavailable = false
    private var offers: [StoreProduct: StoreOffer] = [:]
    private var records: [StoreProduct: [UInt64: VerifiedTransaction]] = [:]
    private var unverified: Set<StoreProduct> = []
    private var online: Bool?
    @ObservationIgnored private var attempts: CheckoutTokens
    private var finishedRevocationState: [UInt64: Bool] = [:]
    private var revision = 0
    private var lastChange: [StoreProduct: Int] = [:]
    private var catalogRequest = 0
    private var appliedCatalogRequest = 0
    public private(set) var hasCheckedAccess = false

    public convenience init() {
        self.init(
            client: StoreKitClient(),
            checkoutDirectory: .applicationSupportDirectory.appending(path: "Checkout"))
    }

    init(client: any StoreClient, checkoutDirectory: URL? = nil) {
        self.client = client
        self.attempts = CheckoutTokens(directory: checkoutDirectory)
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

    public func canOffer(_ product: StoreProduct) -> Bool {
        hasCheckedAccess && offers[product] != nil && !hasAccess(to: product)
            && !pending.contains(product) && !unverified.contains(product) && client.canMakePayments
    }

    public func error(for product: StoreProduct) -> StorefrontError? {
        if let actionError, actionProduct == product { return actionError }
        if unverified.contains(product) { return .verificationFailed }
        if offers[product] == nil, catalogUnavailable || !offers.isEmpty { return .productsUnavailable }
        if !client.canMakePayments { return .purchasesRestricted }
        return nil
    }

    public func displayPrice(for product: StoreProduct) -> String? {
        offers[product]?.displayPrice
    }

    public func hasAccess(to product: StoreProduct) -> Bool {
        records[product]?.values.contains(where: { !$0.revoked }) == true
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
        actionProduct = product
        guard client.canMakePayments else {
            actionError = .purchasesRestricted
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

        let token = attempts[product] ?? UUID()
        attempts[product] = token
        do {
            switch try await offer.purchase(token) {
            case .cancelled:
                attempts[product] = nil
            case .pending:
                if attempts[product] == token, !unverified.contains(product), !hasAccess(to: product) {
                    pending.insert(product)
                }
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
        } catch is CancellationError {
            return
        } catch {
            guard attempts[product] == token else { return }
            actionError = error as? StorefrontError ?? .purchaseFailed
        }
    }

    /// Only call from an explicit Restore Purchases action. Sync can prompt for sign-in.
    @discardableResult
    public func restore() async -> Bool {
        guard !Task.isCancelled, !isProcessing else { return false }
        isRestoring = true
        actionProduct = nil
        defer { isRestoring = false }
        actionError = nil
        do {
            try await client.sync()
            await reconcile(synced: true)
            return !Task.isCancelled
        } catch StoreKitError.userCancelled {
            return false
        } catch is CancellationError {
            return false
        } catch {
            actionError = .restoreFailed
            return false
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
            let matches = snapshot.filter { $0.product == product }
            let ids = matches.compactMap { record -> UInt64? in
                guard case .verified(let transaction) = record else { return nil }
                return transaction.id
            }
            if synced || online == true, ids.count == matches.count {
                // Keep revocations to reject replays, and cached access during offline omissions.
                records[product] = records[product]?.filter { $0.value.revoked || ids.contains($0.key) }
                unverified.remove(product)
            }
            for record in matches { apply(record) }
            // Ask to Buy never delivers a transaction for a declined request.
            if synced && !hasAccess(to: product) { pending.remove(product) }
        }
        hasCheckedAccess = true
        onAccessChecked?()
    }

    private func deliver(_ record: StoreRecord) async {
        revision += 1
        lastChange[record.product] = revision
        apply(record)
        onAccessChecked?()
        // Delivery is independent of whether a newer signed snapshot already granted access.
        guard case .verified(let transaction) = record,
            finishedRevocationState[transaction.id] != transaction.revoked,
            records[record.product]?[transaction.id]?.revoked == transaction.revoked
        else { return }
        finishedRevocationState[transaction.id] = transaction.revoked
        await transaction.finish()
    }

    private func apply(_ record: StoreRecord) {
        let product = record.product
        guard case .verified(let transaction) = record else {
            unverified.insert(product)
            pending.remove(product)
            return
        }
        if let current = records[product]?[transaction.id], !transaction.supersedes(current) { return }
        records[product, default: [:]][transaction.id] = transaction
        unverified.remove(product)
        let matched = transaction.purchaseToken != nil && transaction.purchaseToken == attempts[product]
        if transaction.revoked {
            if matched {
                attempts[product] = nil
                pending.remove(product)
            }
            onRefund?(product, transaction.environment, transaction.purchasedAt)
            return
        }
        pending.remove(product)
        if actionProduct == product { actionError = nil }
        guard matched, let start = attempts.start(of: product) else { return }
        onVerifiedPurchase?(
            Sale(
                product: product, environment: transaction.environment,
                purchasedAt: transaction.purchasedAt, checkoutStarted: start))
        attempts[product] = nil
    }

    private func loadOffers() async {
        guard !Task.isCancelled else { return }
        catalogRequest += 1
        let request = catalogRequest
        let catalog: [StoreProduct: StoreOffer]
        do {
            catalog = try await client.offers()
        } catch is CancellationError {
            return
        } catch {
            catalog = [:]
        }
        guard request > appliedCatalogRequest, !Task.isCancelled else { return }
        appliedCatalogRequest = request
        offers = catalog
        catalogUnavailable = offers.isEmpty
    }
}
