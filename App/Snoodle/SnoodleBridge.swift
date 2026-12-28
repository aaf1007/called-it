import UIKit
import WebKit

@MainActor
final class SnoodleBridge: NSObject, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
    private let site = SnoodleSite.current
    private let service = SnoodleService(site: .current)
    private let apple = SnoodleApple()
    private let files = SnoodleFiles()
    private let games: () -> Void
    private let nearby: (Bool) -> Void
    private let failed: () -> Void
    private let consumed: (UUID) -> Void
    private let page = Bundle.main.url(forResource: "Snoodle", withExtension: "html")
    private weak var web: WKWebView?
    private var loaded = false
    private var active = false
    private var size = 0
    private var link: SnoodleRoot.Incoming?
    private var dispatched: UUID?
    private var reloads: [Date] = []
    private var terminated = false

    init(
        games: @escaping () -> Void, nearby: @escaping (Bool) -> Void,
        failed: @escaping () -> Void, consumed: @escaping (UUID) -> Void
    ) {
        self.games = games
        self.nearby = nearby
        self.failed = failed
        self.consumed = consumed
    }

    func load(_ view: WKWebView) {
        guard let page else {
            DispatchQueue.main.async { self.failed() }
            return
        }
        web = view
        view.loadFileURL(page, allowingReadAccessTo: page)
    }

    func stop() {
        apple.cancel()
        loaded = false
        web = nil
    }

    func update(active: Bool, size: Int, link: SnoodleRoot.Incoming?) {
        let changed = self.active != active || self.size != size
        self.active = active
        self.size = size
        self.link = link
        reopen()
        if changed { appearance() }
        sendLink()
    }

    private func appearance() {
        guard loaded else { return }
        web?.callAsyncJavaScript(
            "document.documentElement.style.fontSize = points + 'px'; window.snoodleActive?.(active)",
            arguments: ["points": size, "active": active], in: nil, in: .page, completionHandler: nil)
    }

    private func sendLink() {
        guard loaded, active, let link, dispatched != link.id, let web else { return }
        dispatched = link.id
        web.callAsyncJavaScript(
            "window.snoodleLink?.(url)", arguments: ["url": link.url.absoluteString], in: nil, in: .page
        ) { [weak self] result in
            if case .success = result { self?.consumed(link.id) } else { self?.dispatched = nil }
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async
        -> WKNavigationActionPolicy
    {
        guard let page, action.targetFrame?.isMainFrame == true, action.request.url == page,
            !loaded || action.navigationType == .reload
        else {
            return .cancel
        }
        return .allow
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        loaded = true
        appearance()
        sendLink()
    }

    // iOS ends a background page to free memory. Load it again when the phone is
    // back in use and its protected files can be read. Stop if it keeps failing.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loaded = false
        dispatched = nil
        apple.cancel()
        let now = Date()
        reloads = reloads.filter { now.timeIntervalSince($0) < 60 } + [now]
        guard reloads.count < 3 else { return failed() }
        terminated = true
        reopen()
    }
    private func reopen() {
        guard terminated, active, let web else { return }
        terminated = false
        load(web)
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { failed() }
    func webView(
        _ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error
    ) {
        failed()
    }

    func userContentController(
        _ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
        replyHandler: @escaping @MainActor (Any?, String?) -> Void
    ) {
        guard message.frameInfo.isMainFrame, let web, message.webView === web,
            let page, web.url == page, let args = message.body as? [String: Any],
            let op = args["op"] as? String
        else { return replyHandler(nil, "Unknown sender") }
        Task {
            do { replyHandler(try await handle(op, args), nil) } catch {
                replyHandler(nil, "Couldn’t finish the request")
            }
        }
    }

    private func handle(_ op: String, _ args: [String: Any]) async throws -> Any {
        switch op {
        case "load":
            var info: [String: Any] = [
                "origin": site.origin?.absoluteString ?? "",
                "signed": try service.restore(),
                "apple": site.origin?.scheme == "https",
            ]
            if let saved = try await files.read() { info["saved"] = saved }
            return info
        case "save":
            guard let value = args["value"] as? String else { throw SnoodleError.invalidRequest }
            try await files.save(value)
        case "request":
            guard let path = args["path"] as? String, let params = args["params"] as? [String: Any] else {
                throw SnoodleError.invalidRequest
            }
            return try await service.request(path: path, params: params)
        case "apple":
            guard let window = web?.window, let key = args["key"] as? String, active,
                site.origin?.scheme == "https"
            else { throw SnoodleError.invalidRequest }
            let credential = try await apple.proof(challenge: key, window: window)
            if args["deleting"] as? Bool == true {
                guard let code = credential.authorizationCode else { throw SnoodleError.unavailable }
                return ["proof": credential.identity, "authorizationCode": code]
            }
            return credential.identity
        case "copy", "share":
            guard let key = args["key"] as? String, active else { throw SnoodleError.invalidRequest }
            let url = try site.invitation(key)
            if op == "copy" {
                UIPasteboard.general.setItems(
                    [["public.utf8-plain-text": url.absoluteString]],
                    options: [.localOnly: true, .expirationDate: Date().addingTimeInterval(15 * 60)])
            } else {
                guard let web, let presenter = web.window?.rootViewController,
                    presenter.presentedViewController == nil
                else { throw SnoodleError.unavailable }
                let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
                sheet.popoverPresentationController?.sourceView = web
                sheet.popoverPresentationController?.sourceRect = web.bounds
                presenter.present(sheet, animated: true)
            }
        case "classics":
            if active { games() }
        case "nearby":
            guard active, let selection = args["game"] as? String, ["bloom", "all"].contains(selection)
            else { throw SnoodleError.invalidRequest }
            nearby(selection == "bloom")
        case "haptic":
            guard active else { return true }
            switch args["style"] as? String {
            case "win": UINotificationFeedbackGenerator().notificationOccurred(.success)
            case "error": UINotificationFeedbackGenerator().notificationOccurred(.warning)
            default: UISelectionFeedbackGenerator().selectionChanged()
            }
        default: throw SnoodleError.invalidRequest
        }
        return true
    }
}
