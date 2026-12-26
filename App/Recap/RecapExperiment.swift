import DateGame
import PhotosUI
import SwiftUI

struct RecapExperiment: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @AccessibilityFocusState private var handoffFocused: Bool

    @State private var session = RecapSession()
    @State private var showingShare = false

    static func cleanUpAtLaunch() {
        RecapFiles.cleanUp()
    }

    var body: some View {
        let id = session.attempt
        Screen(spacing: 14) {
            if phase == .active {
                switch session.stage {
                case .capture:
                    Illustration(session.request?.player.phone ?? .dogPhone, width: 155)
                    Text("A 15-second recap?").titleStyle(.title)
                    Text(
                        "Do you both agree to be filmed for a private recap? Called It! never records you. Sharing takes two more yeses after you watch together."
                    ).detail()
                    approvals(exporting: false)
                case .choose, .loading:
                    RecapPicker(session: session, id: id)
                        .id(id)
                case .preview, .export:
                    if let movie = session.previewURL {
                        Text("Watch together").titleStyle(.title2)
                        RecapPreview(
                            movie: movie, onEnd: { session.played(for: id) },
                            onFailure: { session.failed(for: id) }
                        )
                        .id(id)
                        if session.stage == .export {
                            Text(
                                "Share this silent clip for free? Two yeses open sharing options. Nothing sends automatically."
                            ).detail()
                            approvals(exporting: true)
                        } else {
                            Text(
                                "Watch the whole silent clip before deciding. Check for faces, names and places you want to keep private."
                            ).detail()
                        }
                        TextLink("Discard and choose again") { session.replace() }
                    }
                case .sharing, .closed:
                    EmptyView()
                }
                if session.stage != .closed && session.stage != .sharing {
                    TextLink("No thanks, keep playing") { session.close() }
                    Text(
                        "Either of you can stop. We’ll delete our copy and leave Photos untouched. This session ends after 15 minutes."
                    ).detail(.footnote)
                }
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
        .background { RecapPrivacyCover() }
        .sheet(isPresented: $showingShare, onDismiss: { session.close() }) {
            if let url = session.shareURL {
                RecapShare(movie: url) { showingShare = false }
            }
        }
        .alert("Clip unavailable", isPresented: $session.showClipError) {
            Button("OK") {}
        } message: {
            Text("Try a playable movie up to 15 seconds long. Both players will need to agree again.")
        }
        .task {
            do {
                try await Task.sleep(until: session.deadline, clock: .continuous)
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
        .onDisappear { session.close() }
    }

    @ViewBuilder
    private func approvals(exporting: Bool) -> some View {
        if let request = session.request {
            Text(request.player == .a ? "Player A, you first" : "Pass to Player B")
                .titleStyle(.title3)
                .accessibilityFocused($handoffFocused)
            ForEach(Player.allCases, id: \.self) { player in
                let approved = player == .a && request.player == .b
                let title = approved ? "Approved" : (exporting ? "Approve sharing" : "I agree to filming")
                ActionButton("\(player.label) · \(title)", approved ? "checkmark" : nil) {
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
                Text("You’re both in!").titleStyle(.title)
                Text(
                    "Record outside Called It! and trim your favourite moment in Photos. Or pick an existing clip you both approve."
                ).detail()
                Text("One movie, up to 15 seconds. Preview and export are silent.").detail(.subheadline)
                ActionButton("Choose a clip", "film") { picking = true }
            }
        }
        .photosPicker(
            isPresented: $picking, selection: $selection, matching: .videos, preferredItemEncoding: .current
        )
        .onChange(of: picking) { _, open in
            if !open, selection == nil, session.attempt == id { session.replace() }
        }
        .task(id: selection) {
            guard let selection, session.beginImport(for: id) else { return }
            do {
                guard let movie = try await selection.loadTransferable(type: RecapMovie.self) else {
                    return session.failed(for: id)
                }
                try Task.checkCancellation()
                guard session.adopt(movie.files, for: id) else { return }
                try await movie.prepare()
                try Task.checkCancellation()
                session.prepared(for: id)
            } catch {
                if !Task.isCancelled { session.failed(for: id) }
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
