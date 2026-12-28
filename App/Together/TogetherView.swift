import DateGame
import SwiftUI
import UniformTypeIdentifiers
import WebKit

// A nearby guest receives only the static games page. The native launch
// script stays on the host and never loads apartment data for a quick game.
private enum GamePage {
    case dateNight(TogetherLaunch)
    case nearby(wordRace: Bool)

    var resource: String {
        switch self {
        case .dateNight: "Together"
        case .nearby: "Nearby"
        }
    }

    func script() throws -> String {
        switch self {
        case .dateNight(let launch):
            let relay = UserDefaults.standard.string(forKey: TogetherStorage.relayKey) ?? ""
            return try TogetherStorage.launchScript(launch, relay: relay)
        case .nearby(let wordRace):
            let selection = wordRace ? "bloom" : "all"
            return "window.calledItLaunch={selected:'\(selection)',progress:{}};"
        }
    }
}

struct TogetherView: View {
    private let page: GamePage

    init(launch: TogetherLaunch) { page = .dateNight(launch) }
    init(nearbyWordRace: Bool) { page = .nearby(wordRace: nearbyWordRace) }
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var failed = false
    @State private var loadID = UUID()

    var body: some View {
        Group {
            if failed {
                Screen {
                    Spacer()
                    Illustration(.oops, width: 180)
                    Text("Game interrupted").titleStyle()
                    Text("Reopen the game to start a new round. Your classic dates are still available.")
                        .detail()
                    Spacer()
                    ActionButton("Reopen") {
                        loadID = UUID()
                        failed = false
                    }
                    TextLink("Go back") { dismiss() }
                }
            } else {
                TogetherWebView(
                    content: page, active: phase == .active,
                    textSize: typeSize.isAccessibilitySize ? 23 : typeSize >= .xxLarge ? 19 : 16,
                    close: { dismiss() }, failed: { failed = true }
                )
                .id(loadID)
            }
        }
        .background(Color.paper.ignoresSafeArea())
        .overlay {
            if phase != .active {
                Color.paper.ignoresSafeArea().overlay { Wordmark() }
            }
        }
        .interactiveDismissDisabled()
        .theme()
    }
}

private struct TogetherWebView: UIViewRepresentable {
    let content: GamePage
    let active: Bool
    let textSize: Int
    let close: () -> Void
    let failed: () -> Void

    func makeCoordinator() -> Coordinator { Coordinator(close: close, failed: failed) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(context.coordinator, name: "together")
        guard let path = Bundle.main.url(forResource: content.resource, withExtension: "html"),
            let page = try? Data(contentsOf: path),
            let files = try? TogetherFiles(page: path),
            let script = try? content.script()
        else {
            DispatchQueue.main.async { failed() }
            return WKWebView(frame: .zero, configuration: config)
        }
        let bootstrap = WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        config.userContentController.addUserScript(bootstrap)
        let web = WKWebView(frame: .zero, configuration: config)
        web.isOpaque = false
        web.navigationDelegate = context.coordinator
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        web.allowsLinkPreview = false
        context.coordinator.page = page
        if case .nearby = content { context.coordinator.gamesOnly = true }
        context.coordinator.files = files
        context.coordinator.web = web
        web.loadFileURL(files.document, allowingReadAccessTo: files.directory)
        return web
    }

    func updateUIView(_ view: WKWebView, context: Context) {
        context.coordinator.appearance(active: active, textSize: textSize)
    }

    static func dismantleUIView(_ web: WKWebView, coordinator: Coordinator) {
        coordinator.tearDown()
        web.configuration.userContentController.removeScriptMessageHandler(forName: "together")
        web.stopLoading()
    }

    @MainActor
    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler, UIDocumentPickerDelegate
    {
        let dismiss: () -> Void
        let failed: () -> Void
        weak var web: WKWebView?
        var page = Data()
        var gamesOnly = false
        var files: TogetherFiles?
        private var priorIdleTimerSetting: Bool?
        private weak var filePicker: UIDocumentPickerViewController?
        private var nearby: NearbyRoom?
        private var roomID: String?
        private var invite: String?
        private var active = true
        private var textSize = 16
        private var loaded = false

        init(close: @escaping () -> Void, failed: @escaping () -> Void) {
            dismiss = close
            self.failed = failed
        }

        func webView(
            _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
            decisionHandler: @escaping @MainActor @Sendable (WKNavigationActionPolicy) -> Void
        ) {
            // The native bridge is exclusive to our bundled document.
            guard let url = action.request.url, url.isFileURL,
                url.standardizedFileURL == files?.document.standardizedFileURL,
                action.targetFrame?.isMainFrame == true
            else {
                decisionHandler(.cancel)
                return
            }
            decisionHandler(.allow)
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            loaded = true
            updatePage()
            webView.evaluateJavaScript("!!document.querySelector('#app > *, #curtains:not([hidden]) > *')") {
                [weak self] result, _ in
                if result as? Bool != true { self?.failed() }
            }
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: any Error) {
            failed()
        }

        func webView(
            _ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
            withError error: any Error
        ) {
            failed()
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            tearDown()
            failed()
        }

        func appearance(active: Bool, textSize: Int) {
            guard active != self.active || textSize != self.textSize else { return }
            self.active = active
            self.textSize = textSize
            updatePage()
        }

        private func updatePage() {
            guard loaded else { return }
            keepAwake(active)
            web?.evaluateJavaScript("document.documentElement.style.fontSize='\(textSize)px'")
            event(["t": "active", "active": active])
        }

        private func keepAwake(_ enabled: Bool) {
            let app = UIApplication.shared
            if enabled, priorIdleTimerSetting == nil {
                priorIdleTimerSetting = app.isIdleTimerDisabled
                app.isIdleTimerDisabled = true
            } else if !enabled, let previous = priorIdleTimerSetting {
                app.isIdleTimerDisabled = previous
                priorIdleTimerSetting = nil
            }
        }

        func tearDown() {
            stop()
            loaded = false
            keepAwake(false)
            filePicker?.delegate = nil
            filePicker?.dismiss(animated: false)
            files = nil
        }

        private func event(_ packet: [String: Any]) {
            web?.callAsyncJavaScript(
                "window.receiveFromPhone?.(event)", arguments: ["event": packet], in: nil, in: .page,
                completionHandler: nil)
        }

        func stop() {
            nearby?.close()
            nearby = nil
            invite = nil
            roomID = nil
        }

        private func start(_ id: String) {
            stop()
            roomID = id
            do {
                let room = try NearbyRoom(id: id, page: page) { [weak self] message in
                    guard let self, self.roomID == id else { return }
                    switch message {
                    case .ready(let link):
                        self.invite = link.absoluteString
                        self.event(["id": id, "t": "ready", "link": link.absoluteString])
                    case .peer(let code): self.event(["id": id, "t": "peer", "code": code])
                    case .approved: self.event(["id": id, "t": "approved"])
                    case .left: self.event(["id": id, "t": "left"])
                    case .guestLeft:
                        self.event(["id": id, "t": "guestLeft"])
                        self.stop()
                    case .data(let data):
                        guard let value = try? JSONSerialization.jsonObject(with: data) else { return }
                        self.event(["id": id, "t": "data", "data": value])
                    case .ended: self.ended("This room has closed.")
                    case .unavailable: self.ended("Connect to the same Wi-Fi and try again.")
                    }
                }
                nearby = room
                room.open()
            } catch {
                ended("Join the same Wi-Fi network, then create another invite.")
            }
        }

        private func ended(_ reason: String) {
            if let roomID { event(["id": roomID, "t": "ended", "reason": reason]) }
            stop()
        }

        func userContentController(
            _ userContentController: WKUserContentController,
            didReceive message: WKScriptMessage
        ) {
            guard message.frameInfo.isMainFrame, message.webView === web,
                let value = message.body as? [String: Any], let key = value["t"] as? String
            else { return }
            if gamesOnly && !["dismiss", "nearby", "approve", "end", "data", "copy", "haptic"].contains(key) {
                return
            }
            switch key {
            case "dismiss":
                tearDown()
                dismiss()
            case "chooseMovie":
                pickMovie()
            case "removeMovie":
                if let name = value["name"] as? String { files?.removeMovie(named: name) }
            case "nearby":
                if let id = value["id"] as? String { start(id) }
            case "approve":
                if value["id"] as? String == roomID, let code = value["code"] as? String {
                    nearby?.approve(code: code)
                }
            case "end":
                if value["id"] as? String == roomID { stop() }
            case "data":
                guard value["id"] as? String == roomID,
                    let payload = value["data"] as? [String: Any],
                    let data = try? JSONSerialization.data(withJSONObject: payload)
                else { return }
                nearby?.send(data)
            case "haptic":
                guard active else { return }
                switch value["style"] as? String {
                case "success": UINotificationFeedbackGenerator().notificationOccurred(.success)
                case "miss": UIImpactFeedbackGenerator(style: .soft).impactOccurred()
                default: UISelectionFeedbackGenerator().selectionChanged()
                }
            case "save":
                guard let progress = value["value"] as? [String: Any], let game = value["game"] as? String
                else { return }
                if game == "room" {
                    do { try TogetherStorage.saveRoom(progress) } catch { event(["t": "saveError"]) }
                } else if game == "lights", let next = progress["nextGarden"] as? Int, (1...12).contains(next)
                {
                    UserDefaults.standard.set(next, forKey: TogetherStorage.gardenKey)
                } else if game == "climb", let next = progress["nextRoute"] as? Int, (0...2).contains(next) {
                    UserDefaults.standard.set(next, forKey: TogetherStorage.routeKey)
                }
            case "share", "copy":
                guard active, let link = value["link"] as? String, let url = URL(string: link),
                    validLink(link, url: url)
                else { return }
                if key == "copy" {
                    UIPasteboard.general.setItems(
                        [["public.utf8-plain-text": link]],
                        options: [.localOnly: true, .expirationDate: Date().addingTimeInterval(600)])
                } else {
                    share(url)
                }
            default: break
            }
        }

        private func validLink(_ value: String, url: URL) -> Bool {
            if let invite, invite == value { return true }
            if gamesOnly { return false }
            let server = UserDefaults.standard.string(forKey: TogetherStorage.relayKey) ?? ""
            guard let relay = TogetherStorage.server(server), url.scheme == "https",
                url.host == relay.host, url.port == relay.port,
                url.user == nil, url.password == nil, url.query == nil, url.path == "/",
                let fragment = url.fragment, fragment.hasPrefix("room="), fragment.utf8.count == 37
            else { return false }
            return fragment.dropFirst(5).allSatisfy(\.isHexDigit)
        }

        private var presenter: UIViewController? {
            guard var target = web?.window?.rootViewController else { return nil }
            while let next = target.presentedViewController { target = next }
            return target
        }

        private func pickMovie() {
            guard active, filePicker == nil, let target = presenter, files != nil else {
                event(["t": "movie", "failed": true])
                return
            }
            // Import mode returns a disposable local copy without offering camera capture.
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.movie], asCopy: true)
            picker.delegate = self
            picker.allowsMultipleSelection = false
            filePicker = picker
            target.present(picker, animated: true)
        }

        func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
            guard filePicker === controller else { return }
            filePicker = nil
            event(["t": "movie"])
        }

        func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
            guard filePicker === controller else { return }
            filePicker = nil
            guard let copy = urls.first, let files else {
                event(["t": "movie"])
                return
            }
            do {
                let name = try files.importMovie(pickerCopy: copy)
                event(["t": "movie", "name": name])
            } catch {
                try? FileManager.default.removeItem(at: copy)
                event(["t": "movie", "failed": true])
            }
        }

        private func share(_ url: URL) {
            guard let web, let target = presenter else { return }
            let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = web
            sheet.popoverPresentationController?.sourceRect = CGRect(
                x: web.bounds.midX, y: web.bounds.midY, width: 1, height: 1)
            target.present(sheet, animated: true)
        }
    }
}
