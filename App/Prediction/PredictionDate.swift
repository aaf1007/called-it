import DateGame
import SwiftUI

/// Present from a view that stays on screen when the app goes inactive.
struct PredictionDate: View {
    let box: PredictionBox
    @Environment(Pilot.self) private var pilot

    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @AccessibilityFocusState private var headingFocused: Bool
    @State private var topic: Prediction.Topic?
    @State private var justSealed = false
    @State private var damaged = false
    @State private var happened: Bool?
    @State private var discarding = false
    @State private var failure: PredictionError?

    private enum Stage: Hashable {
        case topics, sealed, waiting, damaged
        case choices(Prediction.Topic)
        case review(Prediction)
        case revealed(Prediction)
        case result(happened: Bool)
    }

    private var stage: Stage {
        if let happened { return .result(happened: happened) }
        if let prediction = box.revealed { return .revealed(prediction) }
        if box.hasPrediction {
            if damaged { return .damaged }
            return justSealed ? .sealed : .waiting
        }
        if let proposal = box.proposal { return .review(proposal) }
        return topic.map { .choices($0) } ?? .topics
    }

    var body: some View {
        // A stable container keeps onDisappear from firing when the privacy cover appears.
        ZStack {
            if phase == .active {
                Screen(spacing: 14) { page }
                    .id(stage)
                    .safeAreaInset(edge: .top, spacing: 0) { header }
            } else {
                Color.paper.ignoresSafeArea().overlay { Wordmark() }
            }
        }
        .theme()
        .interactiveDismissDisabled(box.revealed != nil)
        .sensoryFeedback(.impact(), trigger: box.revealed) { _, prediction in prediction != nil }
        .confirmationDialog(
            "Discard the prediction without opening it?", isPresented: $discarding, titleVisibility: .visible
        ) {
            Button("Discard prediction", role: .destructive, action: discard)
            Button("Keep it", role: .cancel) {}
        }
        .alert(
            failure?.title ?? "",
            isPresented: Binding(get: { failure != nil }, set: { if !$0 { failure = nil } }),
            presenting: failure
        ) { _ in
            Button("OK") {}
        } message: {
            Text($0.message)
        }
        .onChange(of: stage) { headingFocused = true }
        .onChange(of: phase) { _, newPhase in
            if newPhase != .active { box.resetApprovals() }
        }
        .onDisappear {
            box.propose(nil)
            box.finish()
        }
    }

    private var header: some View {
        HStack {
            Text("For your next date").font(.headline)
            Spacer()
            IconButton("Close", "xmark", action: close)
        }
        .padding(.leading, 20).padding(.trailing, 14).padding(.top, 8)
        .background(Color.paper)
    }

    @ViewBuilder private var page: some View {
        switch stage {
        case .topics: topics
        case .choices(let topic): choices(topic)
        case .review(let prediction): review(prediction)
        case .sealed: sealed
        case .waiting: waiting
        case .damaged: damagedNote
        case .revealed(let prediction): reveal(prediction)
        case .result(let happened): result(happened: happened)
        }
    }

    // MARK: Make a prediction

    @ViewBuilder private var topics: some View {
        Illustration(.letter, width: 190)
        heading("Call something about next time?")
        Text("Pick a small prediction together. Open it on your next date and see if you called it.")
            .detail()
        rows(Prediction.Topic.allCases, title: \.question) { topic = $0 }
        Spacer(minLength: 0)
        TextLink("No thanks", action: close)
    }

    @ViewBuilder private func choices(_ topic: Prediction.Topic) -> some View {
        Spacer(minLength: 0)
        heading(topic.question)
        Text("Talk it over, then pick one.").detail()
        rows(topic.predictions, title: \.title) { box.propose($0) }
        Spacer(minLength: 0)
        TextLink("Pick another question") { self.topic = nil }
    }

    @ViewBuilder private func review(_ prediction: Prediction) -> some View {
        Spacer(minLength: 0)
        quote(prediction)
        Spacer(minLength: 0)
        approvals(
            title: "Seal it together?", action: "Seal it",
            detail: "This phone will keep only this prediction until you open or discard it.")
        TextLink("Change prediction") { box.propose(nil) }
        TextLink("No thanks", action: close)
    }

    @ViewBuilder private var sealed: some View {
        Spacer(minLength: 0)
        Illustration(.letter, width: 260).stamp()
        heading("Sealed!")
        Text("Come back on your next date, whenever that is. You’ll both need to agree to open it.").detail()
        Spacer(minLength: 0)
        ActionButton("Done", action: close)
    }

    // MARK: Open a prediction

    @ViewBuilder private var waiting: some View {
        Spacer(minLength: 0)
        Illustration(.letter, width: 230)
        Spacer(minLength: 0)
        approvals(
            title: "Ready to open it?", action: "Open it",
            detail:
                "Open it together on your next date. Spoken answers may be audible. Use headphones for privacy."
        )
        TextLink("Not yet", action: close)
        TextLink("Discard prediction") { discarding = true }
    }

    @ViewBuilder private func reveal(_ prediction: Prediction) -> some View {
        Spacer(minLength: 0)
        Illustration(.television, width: 210).stamp()
        heading("You two predicted…")
        quote(prediction)
        Text("Did it happen? If the date’s still going, remember this one. It’s now off the phone.").detail()
        Spacer(minLength: 0)
        ActionButton("It happened!", "checkmark") { finish(happened: true) }
        ActionButton("Not this time", primary: false) { finish(happened: false) }
        TextLink("We’ll talk it out", action: close)
    }

    @ViewBuilder private func result(happened: Bool) -> some View {
        Spacer(minLength: 0)
        Illustration(happened ? .highFive : .oops, width: 260).stamp()
        heading(happened ? "You called it!" : "Plot twist!")
        Text(happened ? "High five. You saw that one coming." : "So what happened instead?").detail()
        Spacer(minLength: 0)
        ActionButton("Done", action: close)
        TextLink("Make another") {
            topic = nil
            self.happened = nil
        }
    }

    @ViewBuilder private var damagedNote: some View {
        Spacer(minLength: 0)
        Illustration(.oops, width: 230)
        heading("This one got smudged")
        Text("The saved prediction can’t be read. Discard it to make a new one.").detail()
        Spacer(minLength: 0)
        ActionButton("Discard prediction") { discarding = true }
        TextLink("Not now", action: close)
    }

    // MARK: Shared pieces

    private func heading(_ title: String) -> some View {
        Text(title).titleStyle(.title).accessibilityFocused($headingFocused)
    }

    private func quote(_ prediction: Prediction) -> some View {
        VStack(spacing: 10) {
            Text(prediction.topic.question).detail()
            Text(prediction.title)
                .font(.system(.title2, design: .rounded, weight: .bold))
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .background { Highlighter().fill(Color.butter) }
        }
        .padding(.horizontal, 10).padding(.vertical, 12)
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .combine)
    }

    private func rows<Item: Hashable>(
        _ items: [Item], title: KeyPath<Item, String>, choose: @escaping (Item) -> Void
    ) -> some View {
        VStack(spacing: 0) {
            ForEach(items, id: \.self) { item in
                if item != items.first { Rule() }
                Button {
                    choose(item)
                } label: {
                    HStack(spacing: 14) {
                        Text(item[keyPath: title])
                            .font(.system(.title3, design: .rounded, weight: .semibold))
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                        Spacer(minLength: 0)
                        Image(systemName: "chevron.right").font(.body.weight(.semibold))
                            .accessibilityHidden(true)
                    }
                    .padding(.vertical, 14)
                    .frame(maxWidth: .infinity, minHeight: 60)
                    .contentShape(Rectangle())
                }
            }
        }
    }

    // Separate buttons stop a double tap from approving for both players.
    @ViewBuilder private func approvals(title: String, action: String, detail: String) -> some View {
        let request = box.request
        let handoff = request?.player == .b
        let first = pilot.name(.a)
        let second = pilot.name(.b)
        let prompt = handoff ? "Pass to \(second)" : title
        let choice = box.proposal.map { " \($0.topic.question) \($0.title)" } ?? ""
        heading(prompt).accessibilityLabel(prompt + choice)
        Text(detail).detail()
        ActionButton(handoff ? "\(first) agreed" : "\(first) · \(action)", handoff ? "checkmark" : nil) {
            approve(request, from: .a)
        }
        .disabled(handoff)
        ActionButton("\(second) · \(action)") { approve(request, from: .b) }
            .disabled(!handoff)
    }

    // MARK: Actions

    private func approve(_ request: DoubleConsent.Request?, from player: Player) {
        guard phase == .active, let request, request.player == player else { return }
        let sealing = box.proposal != nil
        do {
            switch try box.approve(request) {
            case .ignored: return
            case .handoff: headingFocused = true
            case .authorized: justSealed = sealing
            }
        } catch PredictionError.damaged {
            damaged = true
        } catch {
            failure = error as? PredictionError
        }
    }

    private func finish(happened: Bool) {
        self.happened = happened
        box.finish()
    }

    private func discard() {
        do {
            try box.discard()
            damaged = false
            topic = nil
        } catch {
            failure = error as? PredictionError
        }
    }

    private func close() {
        box.propose(nil)
        box.finish()
        dismiss()
    }
}

extension PredictionError {
    fileprivate var title: String {
        switch self {
        case .alreadySealed: "You already have one sealed"
        case .saveFailed: "Couldn’t seal it"
        case .missing: "Nothing to open"
        case .unreadable, .damaged, .openFailed: "Couldn’t open it"
        case .discardFailed: "Couldn’t discard it"
        }
    }

    fileprivate var message: String {
        switch self {
        case .alreadySealed: "Open or discard that prediction before making another."
        case .saveFailed: "Nothing was saved. You can both try again or skip it."
        case .missing: "The prediction is no longer on this phone. You can make a new one."
        case .unreadable, .openFailed: "It’s still sealed on this phone. You can both try again."
        case .damaged: "The saved prediction can’t be read. Discard it to make a new one."
        case .discardFailed: "It’s still sealed on this phone. Try again."
        }
    }
}
