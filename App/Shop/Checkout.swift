import DateGame
import SwiftUI

struct PackLink: View {
    @Environment(Pilot.self) private var pilot
    var afterGame = false

    private var title: String {
        if pilot.store.hasAccess(to: .dates) { return "Play another date" }
        if afterGame, pilot.store.canOffer(.dates), let price = pilot.store.displayPrice(for: .dates) {
            return "Get three more dates — \(price)"
        }
        return afterGame ? "Preview three more dates" : "More dates"
    }

    var body: some View {
        Button {
            pilot.showingPack = true
        } label: {
            HStack(spacing: 9) {
                if !afterGame {
                    HStack(spacing: -7) {
                        ForEach(Array(pilot.pack.enumerated()), id: \.element.id) { index, deck in
                            Image(deck.id.artwork).resizable().scaledToFit().padding(2)
                                .frame(width: 33, height: 33)
                                .background(
                                    deck.id.missionStyle?.background ?? .paper,
                                    in: RoundedRectangle(cornerRadius: 7)
                                )
                                .overlay {
                                    RoundedRectangle(cornerRadius: 7).stroke(Color.paper, lineWidth: 2)
                                }
                                .rotationEffect(.degrees(Double(index - 1) * 10))
                        }
                    }
                    .accessibilityHidden(true)
                }
                Text(title).font(.system(.headline, design: .rounded, weight: .bold))
                    .multilineTextAlignment(.center)
                Image(systemName: "arrow.right").font(.subheadline.bold()).accessibilityHidden(true)
            }
            .foregroundStyle(Color.grape)
            .frame(maxWidth: .infinity, minHeight: 48)
            .contentShape(Rectangle())
        }
        .accessibilityLabel(title)
        .measurePackOffer(if: afterGame)
    }
}

struct Checkout: View {
    let product: StoreProduct
    var preview: (() -> Void)? = nil
    @Environment(Pilot.self) private var pilot

    private var store: DateGame.Storefront { pilot.store }

    var body: some View {
        VStack(spacing: 5) {
            if store.hasAccess(to: product) {
                Label("Unlocked on this phone", systemImage: "checkmark.seal.fill")
                    .font(.headline).foregroundStyle(Color.grape)
            } else if store.pending.contains(product) {
                Text("Waiting for approval").titleStyle(.headline)
                Text("Keep playing for free. If the request was declined, restore purchases to try again.")
                    .detail(.callout)
            } else if let price = store.displayPrice(for: product), store.canOffer(product) {
                let name =
                    preview != nil ? "See a sample" : product == .dates ? "Get all three" : "Get Anniversary"
                let busy = store.purchasing == product
                ActionButton(busy ? "Checking purchase…" : "\(name) — \(price)") {
                    if let preview { preview() } else { Task { await store.purchase(product) } }
                }
                .disabled(store.isProcessing)
                .measurePackOffer(if: product == .dates)
                Text("One-time purchase for both of you.").detail(.footnote)
            } else if !store.hasCheckedAccess || store.error(for: product) == nil {
                ProgressView("Checking the store…").padding(.vertical, 12)
            }
            if !store.hasAccess(to: product), let error = store.error(for: product) {
                Text(error.localizedDescription).detail(.callout)
                if error == .productsUnavailable {
                    TextLink("Check again") { Task { await store.refresh() } }
                }
            }
        }
    }
}

struct RestoreButton: View {
    @Environment(Pilot.self) private var pilot
    @State private var response: String?

    var body: some View {
        let store = pilot.store
        TextLink(store.isRestoring ? "Restoring…" : "Restore Purchases") {
            Task {
                guard await store.restore() else {
                    if store.lastError == .restoreFailed { response = store.lastError?.localizedDescription }
                    return
                }
                switch (store.hasAccess(to: .dates), store.hasAccess(to: .anniversary)) {
                case (true, true): response = "The date pack and Anniversary are ready."
                case (true, false): response = "All three dates in the pack are ready."
                case (false, true): response = "Anniversary is ready."
                case (false, false):
                    response =
                        store.lastError == .verificationFailed
                        ? store.lastError?.localizedDescription : "No purchases were found for this account."
                }
            }
        }
        .disabled(store.isProcessing)
        .alert(
            "Restore Purchases",
            isPresented: Binding(
                get: { response != nil }, set: { if !$0 { response = nil } })
        ) {
            Button("OK") {}
        } message: {
            Text(response ?? "")
        }
    }
}

extension View {
    fileprivate func measurePackOffer(if eligible: Bool) -> some View {
        modifier(OfferVisibility(eligible: eligible))
    }
}

private struct OfferVisibility: ViewModifier {
    let eligible: Bool
    @Environment(Pilot.self) private var pilot
    @Environment(\.scenePhase) private var phase
    @State private var visible = false

    func body(content: Content) -> some View {
        // Stacks can build a button long before a player scrolls far enough to see its price.
        let showing =
            eligible && visible && phase == .active && pilot.measurement.isEnabled
            && pilot.store.canOffer(.dates)
        content
            .onGeometryChange(for: Bool.self) { proxy in
                guard let bounds = proxy.bounds(of: .scrollView) else { return false }
                let frame = proxy.frame(in: .local)
                return bounds.intersection(frame).height >= frame.height * 0.75
            } action: {
                visible = $0
            }
            .task(id: showing) {
                if showing { await pilot.recordOffer() }
            }
    }
}
