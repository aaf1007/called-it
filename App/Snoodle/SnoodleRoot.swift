import SwiftUI
import WebKit

struct SnoodleRoot: View {
    let pilot: Pilot
    @Environment(\.scenePhase) private var phase
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var showingGames = false
    @State private var nearby: QuickRoom?
    @State private var failed = false
    @State private var pendingLink: Incoming?

    struct Incoming: Identifiable {
        let id = UUID()
        let url: URL
    }
    private struct QuickRoom: Identifiable {
        let id = UUID()
        let wordRace: Bool
    }

    var body: some View {
        Group {
            if failed {
                ContentUnavailableView {
                    Label("Reopen Snoodle", systemImage: "house.fill")
                } description: {
                    Text("You can return to your saved apartment.")
                } actions: {
                    Button("Try again") { failed = false }
                    Button("Original date-night games") { showingGames = true }
                }
            } else {
                SnoodlePhone(
                    active: phase == .active && !showingGames && nearby == nil,
                    size: typeSize.isAccessibilitySize ? 23 : typeSize >= .xxLarge ? 19 : 16,
                    link: $pendingLink, games: { showingGames = true },
                    nearby: { nearby = QuickRoom(wordRace: $0) }, failed: { failed = true }
                )
                .ignoresSafeArea(.container)
            }
        }
        .preferredColorScheme(.light)
        .background { PrivacyCover() }
        .background(Color(red: 1, green: 0.94, blue: 0.81).ignoresSafeArea())
        .onOpenURL { receive($0) }
        .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
            if let url = activity.webpageURL { receive(url) }
        }
        .fullScreenCover(item: $nearby) { room in
            TogetherView(nearbyWordRace: room.wordRace)
        }
        .fullScreenCover(isPresented: $showingGames) {
            VStack(spacing: 0) {
                if pilot.page == .home {
                    Button {
                        showingGames = false
                    } label: {
                        Label("Snoodle", systemImage: "chevron.left")
                            .font(.system(.headline, design: .rounded, weight: .bold))
                            .frame(minHeight: 48)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(.horizontal, 20)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .foregroundStyle(Color.ink)
                    .accessibilityLabel("Back to Snoodle")
                }
                PilotWindow(pilot: pilot)
            }
            .background(Color.paper.ignoresSafeArea())
            .interactiveDismissDisabled()
        }
    }

    // A widget or invitation leads somewhere in Snoodle. Leave the original
    // collection's menu for it. A game in progress keeps the link until it closes.
    private func receive(_ url: URL) {
        pendingLink = Incoming(url: url)
        if pilot.page == .home { showingGames = false }
    }
}

private struct SnoodlePhone: UIViewRepresentable {
    let active: Bool
    let size: Int
    @Binding var link: SnoodleRoot.Incoming?
    let games: () -> Void
    let nearby: (Bool) -> Void
    let failed: () -> Void

    func makeCoordinator() -> SnoodleBridge {
        SnoodleBridge(games: games, nearby: nearby, failed: failed) { id in
            if link?.id == id { link = nil }
        }
    }

    func makeUIView(context: Context) -> WKWebView {
        let bridge = context.coordinator
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .nonPersistent()
        configuration.userContentController.addScriptMessageHandler(
            bridge, contentWorld: .page, name: "snoodle")
        let view = WKWebView(frame: .zero, configuration: configuration)
        view.isOpaque = false
        view.backgroundColor = .clear
        view.navigationDelegate = bridge
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.bounces = false
        view.scrollView.isScrollEnabled = false
        view.allowsLinkPreview = false
        bridge.load(view)
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {
        context.coordinator.update(active: active, size: size, link: link)
    }

    static func dismantleUIView(_ view: WKWebView, coordinator: SnoodleBridge) {
        coordinator.stop()
        view.configuration.userContentController.removeScriptMessageHandler(
            forName: "snoodle", contentWorld: .page)
        view.stopLoading()
    }
}
