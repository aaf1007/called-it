import StoreKit
import UIKit

@testable import DateGame

/// A visible, simulator-only checkout for testing the same UI when SKTestSession is unavailable.
@MainActor
final class PreviewClient: StoreClient {
    let canMakePayments = true
    private var waiting: (StoreProduct, UUID)?
    private var receive: ((StoreRecord) async -> Void)?
    private let defaults = UserDefaults.standard

    func offers() async throws -> [StoreProduct: StoreOffer] {
        Dictionary(
            uniqueKeysWithValues: StoreProduct.allCases.map { product in
                let price = product == .dates ? "CA$3.99" : "CA$9.99"
                return (
                    product,
                    StoreOffer(displayPrice: price) { [weak self] token in
                        guard let self else { return .cancelled }
                        let choice = await choose(
                            "Preview checkout", options: ["Approve", "Ask later", "Interrupt"])
                        switch choice {
                        case "Approve":
                            return .success(complete(product, token: token))
                        case "Ask later":
                            waiting = (product, token)
                            return .pending
                        case "Interrupt": throw StorefrontError.purchaseFailed
                        default: return .cancelled
                        }
                    }
                )
            })
    }

    func currentEntitlements() async -> [StoreRecord] {
        StoreProduct.allCases.compactMap { product in
            guard let date = defaults.object(forKey: product.rawValue) as? Date else { return nil }
            return record(product, date: date)
        }
    }

    func sync() async throws {
        var options = ["Restore test purchases", "Refund test purchases"]
        if waiting != nil { options += ["Approve request", "Decline request"] }
        switch await choose("Preview restore", options: options) {
        case "Restore test purchases": return
        case "Approve request":
            if let (product, token) = waiting { await receive?(complete(product, token: token)) }
        case "Decline request": waiting = nil
        case "Refund test purchases":
            for product in StoreProduct.allCases {
                guard let date = defaults.object(forKey: product.rawValue) as? Date else { continue }
                defaults.removeObject(forKey: product.rawValue)
                await receive?(record(product, date: date, revoked: true))
            }
        default: throw StoreKitError.userCancelled
        }
    }

    func observeTransactions(_ receive: @escaping @MainActor (StoreRecord) async -> Void) {
        self.receive = receive
    }

    func observeConnectivity(_ receive: @escaping @MainActor (Bool) async -> Void) {}

    private func complete(_ product: StoreProduct, token: UUID) -> StoreRecord {
        waiting = nil
        let now = Date()
        defaults.set(now, forKey: product.rawValue)
        return record(product, date: now, token: token)
    }

    private func record(
        _ product: StoreProduct, date: Date, token: UUID? = nil, revoked: Bool = false
    ) -> StoreRecord {
        .verified(
            VerifiedTransaction(
                product: product, id: UInt64(date.timeIntervalSince1970 * 1000),
                signedDate: Date(), purchasedAt: date, revoked: revoked, environment: .xcode,
                purchaseToken: token, finish: {}))
    }

    private func choose(_ title: String, options: [String]) async -> String? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        guard
            var presenter = scenes.first(where: { $0.activationState == .foregroundActive })?
                .keyWindow?.rootViewController
        else { return nil }
        while let next = presenter.presentedViewController { presenter = next }
        let alert = UIAlertController(
            title: title, message: "Simulator only. No charge or Apple account.", preferredStyle: .alert)
        return await withCheckedContinuation { continuation in
            for option in options {
                alert.addAction(
                    UIAlertAction(title: option, style: .default) { _ in
                        continuation.resume(returning: option)
                    })
            }
            alert.addAction(
                UIAlertAction(title: "Cancel", style: .cancel) { _ in
                    continuation.resume(returning: nil)
                })
            presenter.present(alert, animated: true)
        }
    }
}
