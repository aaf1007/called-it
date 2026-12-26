import DateGame
import SwiftUI

struct ScorecardSheet: View {
    @Environment(Pilot.self) private var pilot
    private let card: Scorecard?
    private let onSheetOpened: () -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.dynamicTypeSize) private var typeSize
    @AccessibilityFocusState private var handoffFocused: Bool
    @State private var preview: UIImage?
    @State private var renderFailed = false
    @State private var consent = DoubleConsent()
    @State private var presenter = UIViewController()

    init(game: Game, onSheetOpened: @escaping () -> Void) {
        self.card = Scorecard(game: game)
        self.onSheetOpened = onSheetOpened
    }

    var body: some View {
        GeometryReader { geometry in
            Screen(spacing: 12) {
                if phase == .active, let card, let preview {
                    review(card, image: preview, height: geometry.size.height)
                } else if phase == .active, card == nil || renderFailed {
                    Text("Scorecard unavailable").titleStyle(.title2)
                    Text("Your result is still private.").detail()
                }
                TextLink("Keep private", action: cancel)
            }
        }
        .safeAreaInset(edge: .top, spacing: 0) {
            HStack {
                Text("Share scorecard").titleStyle(.title2, align: .leading)
                Spacer()
                IconButton("Close and keep private", "xmark", action: cancel)
            }
            .padding(.horizontal, 20).padding(.top, 8)
            .background(Color.paper)
        }
        .theme()
        .background { ShareAnchor(controller: presenter) }
        .onAppear {
            if let card, preview == nil {
                do { preview = try ScorecardRenderer.image(for: card) } catch {
                    renderFailed = true
                }
            }
        }
        .onChange(of: phase) { _, newPhase in
            guard newPhase != .active else { return }
            consent.reset()
            if newPhase == .background, presenter.presentedViewController != nil {
                presenter.dismiss(animated: false)
            }
        }
        .onDisappear { consent.reset() }
    }

    @ViewBuilder
    private func review(_ card: Scorecard, image: UIImage, height: CGFloat) -> some View {
        let description =
            "\(card.title). Player A, \(card.scoreA). Player B, \(card.scoreB). \(card.challenge)"
        let request = consent.request
        let handoff = request?.player == .b

        Image(uiImage: image).resizable().scaledToFit()
            .frame(maxWidth: min(285, max(168, (height - 320) * 9 / 16)))
            .clipShape(RoundedRectangle(cornerRadius: 9))
            .shadow(color: Color.ink.opacity(0.16), radius: 6, y: 4)
            .accessibilityLabel("Called It! \(description)")
        if typeSize >= .xxLarge {
            Text(description).detail().accessibilityHidden(true)
        }
        Text(handoff ? "Pass to \(pilot.name(.b))" : "\(pilot.name(.a)), review first")
            .titleStyle(.title3)
            .padding(.top, 4)
            .accessibilityFocused($handoffFocused)
        Text("Both approvals open the share sheet for this image only. Nothing sends automatically.")
            .detail(.subheadline)

        ActionButton(
            handoff ? "\(pilot.name(.a)) approved" : "\(pilot.name(.a)) · Approve",
            handoff ? "checkmark" : nil
        ) {
            approve(request, from: .a, image: image)
        }
        .disabled(handoff)
        ActionButton("\(pilot.name(.b)) · Approve", "square.and.arrow.up") {
            approve(request, from: .b, image: image)
        }
        .disabled(!handoff)
        .accessibilityHint("Opens sharing options. You can still cancel.")
    }

    private func approve(_ request: DoubleConsent.Request?, from player: Player, image: UIImage) {
        guard phase == .active, presenter.viewIfLoaded?.window != nil,
            presenter.presentedViewController == nil,
            let request, request.player == player
        else { return }
        switch consent.approve(request) {
        case .ignored: return
        case .handoff:
            handoffFocused = true
        case .authorized:
            // A presentation consumes both approvals, even if the activity is cancelled.
            consent.reset()
            let activity = UIActivityViewController(activityItems: [image], applicationActivities: nil)
            // Avoid requesting photo-library access. Save to Files remains available.
            activity.excludedActivityTypes = [.saveToCameraRoll]
            activity.popoverPresentationController?.sourceView = presenter.view
            activity.popoverPresentationController?.sourceRect = presenter.view.bounds
            presenter.present(activity, animated: !reduceMotion, completion: onSheetOpened)
        }
    }

    private func cancel() {
        consent.reset()
        dismiss()
    }
}

// Keep presentation local to this sheet. UIKit's presentation completion measures
// an actual opening independently of the user's choice in the activity controller.
private struct ShareAnchor: UIViewControllerRepresentable {
    let controller: UIViewController

    func makeUIViewController(context: Context) -> UIViewController { controller }
    func updateUIViewController(_ controller: UIViewController, context: Context) {}
}
