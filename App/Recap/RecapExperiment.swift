import DateGame
import PhotosUI
import SwiftUI

struct RecapExperiment: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @AccessibilityFocusState private var handoffFocused: Bool

    let session: RecapSession
    @Environment(Pilot.self) private var pilot
    @State private var showingShare = false

    var body: some View {
        ScrollViewReader { scroll in
            content(scroll: scroll)
                .onChange(of: session.stage) { _, next in
                    guard next == .export else { return }
                    scroll.scrollTo("review", anchor: .center)
                    handoffFocused = true
                }
        }
        .safeAreaInset(edge: .top, spacing: 0) {
            HStack {
                Label("Private recap", systemImage: "lock.fill").font(.headline)
                Spacer()
                IconButton("Close and discard recap", "xmark") { session.close() }
            }
            .padding(.horizontal, 20).background(Color.paper)
        }
        .theme()
        .sheet(isPresented: $showingShare, onDismiss: { session.close() }) {
            if let url = session.shareURL {
                RecapShare(movie: url) { showingShare = false }
            }
        }
        .alert(
            "Private recap",
            isPresented: Binding(
                get: { phase == .active && session.clipError != nil },
                set: { if !$0 && phase == .active { session.clearError() } })
        ) {
            Button("OK") {}
        } message: {
            switch session.clipError {
            case .transfer:
                Text("Check that the clip is downloaded in Photos and there’s space on this phone.")
            case .tooLong:
                Text("That clip is longer than 15 seconds. Trim it in Photos, then choose it again.")
            case .invalidMovie:
                Text("Choose one playable clip up to 15 seconds long.")
            case .interrupted:
                Text("We stopped the preview and cleared any copies when you left. Choose the clip again.")
            case .expired:
                Text("The 15-minute preview ended. We deleted our copy. Choose the clip again to retry.")
            case .export:
                Text("We couldn’t make a silent copy. Try a different trim or free some space on this phone.")
            default:
                Text("We couldn’t play this clip. Choose it again or try a different trim.")
            }
        }
        .task(id: session.deadline) {
            guard let deadline = session.deadline else { return }
            do {
                try await Task.sleep(until: deadline, clock: .continuous)
                session.expire()
            } catch { return }
        }
        .onChange(of: phase) { _, next in
            session.expire()
            if next != .active { session.interrupt() }
        }
        .onChange(of: session.stage) { _, next in
            if next == .sharing { showingShare = true }
            if next == .closed {
                showingShare = false
                dismiss()
            }
        }
        .onDisappear {
            if session.stage != .sharing { session.close() }
        }
    }

    private func content(scroll: ScrollViewProxy) -> some View {
        let id = session.attempt
        return Screen(spacing: 14) {
            if phase == .active {
                switch session.stage {
                case .capture:
                    Illustration(session.request?.player.phone ?? .dogPhone, width: 155)
                    if session.canResume {
                        Text("Finish your recap?").titleStyle(.title)
                        Text(
                            "Did you both agree before filming? Confirm together, then choose your clip. You’ll each decide about sharing after the preview."
                        ).detail()
                    } else {
                        Text("A 15-second recap?").titleStyle(.title)
                        Text(
                            "Before you film, do you both agree to a private clip? Use your own camera. You’ll each choose again after watching together."
                        ).detail()
                    }
                    approvals(exporting: false)
                case .choose, .loading:
                    RecapPicker(session: session, id: id)
                        .id(id)
                case .preview, .export:
                    if let movie = session.previewURL {
                        Text("Watch together").titleStyle(.title2)
                        RecapPreview(
                            movie: movie,
                            onPlay: { scroll.scrollTo(id, anchor: .top) },
                            onEnd: {
                                if session.stage == .export {
                                    scroll.scrollTo("review", anchor: .center)
                                } else {
                                    session.played(for: id)
                                }
                            },
                            onFailure: { session.failed(for: id) }
                        )
                        .id(id)
                        if session.stage == .export {
                            Text(
                                "Share this silent clip for free? Two yeses open sharing options. Nothing sends automatically."
                            ).detail()
                                .id("review")
                            approvals(exporting: true)
                        } else {
                            Text(
                                "Watch the whole silent clip before deciding. Check for faces, names and places you want to keep private."
                            ).detail()
                        }
                        TextLink("Discard and start over") { session.replace() }
                    }
                case .sharing, .closed:
                    EmptyView()
                }
                if session.stage != .closed && session.stage != .sharing {
                    TextLink(pilot.game == nil ? "No thanks, back home" : "No thanks, back to results") {
                        session.close()
                    }
                    Text(
                        "Once your clip loads, you have 15 minutes to preview it. We delete our copy. If either of you says no, delete the original in Photos too."
                    ).detail(.footnote)
                }
            }
        }
    }

    @ViewBuilder
    private func approvals(exporting: Bool) -> some View {
        if let request = session.request {
            Text(request.player == .a ? "\(pilot.name(.a)), you first" : "Pass to \(pilot.name(.b))")
                .titleStyle(.title3)
                .accessibilityFocused($handoffFocused)
            ForEach(Player.allCases, id: \.self) { player in
                let approved = player == .a && request.player == .b
                let filming = session.canResume ? "I agreed before filming" : "I agree to filming"
                let title = approved ? "Approved" : (exporting ? "Approve sharing" : filming)
                ActionButton("\(pilot.name(player)) · \(title)", approved ? "checkmark" : nil) {
                    guard phase == .active, player == request.player else { return }
                    session.approve(request)
                    if session.request?.player == .b { handoffFocused = true }
                }
                .disabled(player != request.player)
            }
        }
    }

}

private struct RecapPicker: View {
    let session: RecapSession
    let id: UUID

    @State private var picking = false
    @State private var selection: PhotosPickerItem?

    var body: some View {
        VStack(spacing: 14) {
            Illustration(.highFive, width: 170)
            if session.stage == .loading {
                ProgressView("Preparing your private preview…")
            } else {
                Text("Choose your moment").titleStyle(.title)
                Text(
                    "Use your camera and trim in Photos. Choose only the clip you made after you both agreed."
                ).detail()
                Text("One movie, up to 15 seconds. Preview and export are silent.").detail(.subheadline)
                ActionButton("Choose a clip", "film") { picking = true }
                if session.returnUntil != nil {
                    Text(
                        "If the app closes, tap Finish our recap on Home within 24 hours. Only the expiry time is saved."
                    )
                    .detail(.footnote)
                }
            }
        }
        .photosPicker(
            isPresented: $picking, selection: $selection, matching: .videos, preferredItemEncoding: .current
        )
        .task(id: selection) {
            guard let selection, session.beginImport(for: id) else { return }
            do {
                guard let picked = try await selection.loadTransferable(type: RecapMovie.Selection.self)
                else {
                    return session.failed(for: id, reason: .transfer)
                }
                try Task.checkCancellation()
                let movie = try picked.result.get()
                guard session.adopt(movie.files, for: id) else { return }
                try await movie.prepare()
                try Task.checkCancellation()
                session.prepared(for: id)
            } catch is CancellationError {
                return
            } catch RecapMovie.Failure.tooLong {
                session.failed(for: id, reason: .tooLong)
            } catch RecapMovie.Failure.invalidMovie {
                session.failed(for: id, reason: .invalidMovie)
            } catch RecapMovie.Failure.exportFailed {
                session.failed(for: id, reason: .export)
            } catch {
                if !Task.isCancelled { session.failed(for: id, reason: .transfer) }
            }
        }
    }
}

private struct RecapShare: UIViewControllerRepresentable {
    let movie: URL
    let done: () -> Void

    func makeUIViewController(context: Context) -> UIActivityViewController {
        let controller = UIActivityViewController(activityItems: [movie], applicationActivities: nil)
        controller.excludedActivityTypes = [.saveToCameraRoll]
        controller.completionWithItemsHandler = { _, _, _, _ in
            Task { @MainActor in done() }
        }
        return controller
    }

    func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}
}
