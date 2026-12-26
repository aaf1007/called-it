import DateGame
import PhotosUI
import SwiftUI

/// A personal date made by one partner and opened together.
///
/// Present with `fullScreenCover` from a view that stays in place while the app is inactive.
/// The cards live only in this view, so removing it erases them.
struct AnniversaryDate: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var scenePhase
    @State private var date = MemoryDate()
    @State private var paused = false
    @State private var leaving = false
    @State private var choosingPhoto = false
    @State private var selection: PhotosPickerItem?
    @State private var photoLoad: Task<Void, Never>?
    @State private var photoFailed = false
    @State private var expired = false

    var body: some View {
        // Only this container keeps the draft and photo picker while private screens are hidden.
        ZStack {
            if scenePhase != .active {
                Color.paper.ignoresSafeArea().overlay { Wordmark() }
            } else if paused {
                pauseCover
            } else {
                stage
                    .id("\(date.position)-\(date.stage)")
                    .safeAreaInset(edge: .top, spacing: 0) { header }
            }
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .background && date.stage != .welcome { pause() }
            if phase == .active { checkExpiry() }
        }
        .task(id: date.expiresAt) {
            do {
                try await Task.sleep(for: .seconds(max(0, date.expiresAt.timeIntervalSinceNow)))
                checkExpiry()
            } catch is CancellationError { return } catch { checkExpiry() }
        }
        .alert("This date expired", isPresented: $expired) {
            Button("OK") {}
        } message: {
            Text("The cards and their photos were cleared after 24 hours.")
        }
        .onChange(of: date.stage) { photoFailed = false }
        .photosPicker(isPresented: $choosingPhoto, selection: $selection, matching: .images)
        .onChange(of: selection) { _, item in
            guard let item else { return }
            // Clearing the selection lets the same photo be chosen again.
            selection = nil
            loadPhoto(item)
        }
        .confirmationDialog(
            "Close and clear this date?", isPresented: $leaving, titleVisibility: .visible
        ) {
            Button("Clear this date", role: .destructive, action: close)
            Button("Keep it open", role: .cancel) {}
        } message: {
            Text("Its cards aren’t saved. Your original photos stay in Photos.")
        }
        .sensoryFeedback(.impact(), trigger: date.stage) { _, stage in stage == .reveal }
        .preferredColorScheme(.light)
        .theme()
    }

    @ViewBuilder private var stage: some View {
        switch date.stage {
        case .welcome: MemoryWelcome(date: $date)
        case .edit(let id):
            if let card = date.cards.first(where: { $0.id == id }) {
                MemoryEditor(
                    date: $date, card: card, photoFailed: $photoFailed,
                    choosePhoto: { choosingPhoto = true }, cancelPhoto: cancelPhoto)
            }
        case .preview: MemoryPreview(date: $date)
        case .handoff: MemoryHandoff(date: $date)
        case .guess: MemoryGuess(date: $date)
        case .reveal: MemoryReveal(date: $date)
        case .ending: MemoryEnding(date: date, finish: close) { reset() }
        }
    }

    private var header: some View {
        HStack {
            IconButton("Close date", "xmark") {
                if date.stage == .welcome { close() } else { leaving = true }
            }
            Spacer()
            Text(title)
                .font(.system(.subheadline, design: .rounded, weight: .bold))
                .multilineTextAlignment(.center)
                .dynamicTypeSize(...DynamicTypeSize.accessibility2)
            Spacer()
            IconButton("Pause and hide screen", "lock") { pause() }
                .opacity(date.stage == .welcome ? 0 : 1)
                .disabled(date.stage == .welcome)
                .accessibilityHidden(date.stage == .welcome)
        }
        .padding(.horizontal, 14)
        .padding(.top, 7)
        .background(date.stage == .handoff ? Color.peach : .paper)
    }

    private var title: String {
        switch date.stage {
        case .edit(let id):
            let index = date.cards.firstIndex { $0.id == id } ?? 0
            return "Memory \(index + 1) of \(date.cards.count)"
        case .guess, .reveal: return "Memory \(date.position) of \(date.total)"
        default: return "Anniversary date"
        }
    }

    private var pauseCover: some View {
        Screen {
            Spacer(minLength: 4)
            Illustration(.letter, width: 235)
            Text("Date paused").titleStyle()
            Text(
                date.isDrafting
                    ? "Hand the phone back to the person making this date."
                    : "Get back together before you resume."
            )
            .detail()
            Spacer(minLength: 4)
            ActionButton("Resume", "play.fill") { paused = false }
        }
    }

    private func pause() {
        photoLoad?.cancel()
        date.hideEditor()
        paused = true
    }

    private func loadPhoto(_ item: PhotosPickerItem) {
        photoLoad?.cancel()
        photoFailed = false
        guard let request = date.requestPhoto() else { return }
        photoLoad = Task {
            let photo = try? await item.loadTransferable(type: MemoryPhoto.self)
            guard !Task.isCancelled else { return }
            if let photo {
                date.attach(photo, for: request)
            } else {
                date.cancelPhoto(request)
                photoFailed = true
                AccessibilityNotification.Announcement(MemoryEditor.photoProblem).post()
            }
        }
    }

    private func cancelPhoto() {
        photoLoad?.cancel()
        if let request = date.photoRequest { date.cancelPhoto(request) }
    }

    private func checkExpiry() {
        guard date.expire(at: Date()) else { return }
        photoLoad?.cancel()
        choosingPhoto = false
        selection = nil
        paused = false
        expired = true
    }

    private func reset() {
        cancelPhoto()
        selection = nil
        choosingPhoto = false
        paused = false
        date = MemoryDate()
    }

    private func close() {
        reset()
        dismiss()
    }
}
