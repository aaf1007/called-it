import Foundation

private final class SnoodleRedirects: NSObject, URLSessionTaskDelegate {
    func urlSession(
        _ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
        newRequest request: URLRequest, completionHandler: @escaping @Sendable (URLRequest?) -> Void
    ) {
        completionHandler(nil)
    }
}

@MainActor
final class SnoodleService {
    private let site: SnoodleSite
    private let client: URLSession
    private let credential: SnoodleCredential?
    private var bearer: String?
    private var connectedHome: String?
    private var recentBadge: Badge?
    private var nextBadge: Badge?
    private var connecting: Task<Void, Never>?
    private var retryAfter: Date = .distantPast

    init(site: SnoodleSite) {
        self.site = site
        credential = site.origin.map { SnoodleCredential(site: $0) }
        let configuration = URLSessionConfiguration.ephemeral
        configuration.httpShouldSetCookies = false
        configuration.httpCookieStorage = nil
        configuration.urlCredentialStorage = nil
        configuration.urlCache = nil
        configuration.timeoutIntervalForRequest = 15
        configuration.timeoutIntervalForResource = 30
        client = URLSession(configuration: configuration, delegate: SnoodleRedirects(), delegateQueue: nil)
    }

    func restore() throws -> Bool {
        bearer = try credential?.read()
        if bearer == nil { clearWidgets() }
        return bearer != nil
    }

    private func post(_ path: String, _ params: [String: Any], session: String?) async throws -> (
        Int, [String: Any]
    ) {
        guard let endpoint = site.origin?.appending(path: "v1/" + path) else {
            throw SnoodleError.invalidRequest
        }
        var request = URLRequest(url: endpoint)
        if path == "logout" { request.timeoutInterval = 3 }
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let session { request.setValue("Bearer " + session, forHTTPHeaderField: "Authorization") }
        request.httpBody = try JSONSerialization.data(withJSONObject: params)
        let (data, response) = try await client.data(for: request)
        guard let http = response as? HTTPURLResponse, http.mimeType == "application/json",
            http.url == endpoint, !(300...399).contains(http.statusCode),
            let reply = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        else { throw SnoodleError.unavailable }
        return (http.statusCode, reply)
    }

    func request(path: String, params: [String: Any]) async throws -> [String: Any] {
        guard ["info", "begin", "verify", "peek", "sync", "logout", "account"].contains(path) else {
            throw SnoodleError.invalidRequest
        }
        let previous = bearer
        if path == "logout" {
            // Signing out must work without a connection. If this phone can't remove
            // its session, report that instead of appearing signed out.
            try credential?.remove()
            bearer = nil
            clearWidgets()
            _ = try? await post(path, params, session: previous)
            return ["status": 200, "body": [String: Any]()]
        }
        var (status, body) = try await post(path, params, session: previous)
        guard previous == bearer else { throw SnoodleError.cancelled }
        if status == 401 || (status == 200 && path == "account" && body["deleted"] as? Bool == true) {
            bearer = nil
            clearWidgets()
            try credential?.remove()
        }
        let token = body.removeValue(forKey: "session")
        if status == 200 && path == "verify" {
            guard let token = token as? String, let credential else { throw SnoodleError.invalidRequest }
            try credential.store(token)
            bearer = token
        }
        if status == 200 && path == "sync" {
            if let home = body["apartment"] as? [String: Any], let id = home["id"] as? String,
                SnoodleSite.isToken(id), let previous
            {
                updateWidgets(home: id, session: previous, screen: home["screen"] as? [String: Any])
            } else if connectedHome != nil || recentBadge == nil {
                clearWidgets()
                recentBadge = Badge()
            }
        }
        return ["status": status, "body": body]
    }

    private func clearWidgets() {
        connecting?.cancel()
        connecting = nil
        connectedHome = nil
        retryAfter = .distantPast
        recentBadge = nil
        nextBadge = nil
        SnoodleWidgetStore.clear()
    }

    private struct Badge: Equatable {
        let mail: String?
        let hug: String?
        let game: String?

        init(_ inbox: [String: Any] = [:]) {
            let letters = inbox["letters"] as? [[String: Any]]
            mail = letters?.first { $0["item"] == nil }?["id"] as? String
            hug = (inbox["hug"] as? [String: Any])?["id"] as? String
            let invite = inbox["invite"] as? [String: Any]
            game = (invite?["status"] as? String) == "waiting" ? invite?["id"] as? String : nil
        }
    }

    // Derive only opaque delivery identifiers. On receipt changes the extension
    // loads its own projection through a grant scoped to this account and home.
    private func updateWidgets(home: String, session: String, screen: [String: Any]?) {
        guard let origin = site.origin else { return }
        if connectedHome != home {
            if connectedHome != nil { clearWidgets() }
            connectedHome = home
            recentBadge = nil
        }
        if let inbox = screen?["inbox"] as? [String: Any] { nextBadge = Badge(inbox) }
        let badge = nextBadge ?? Badge()
        guard connecting == nil, retryAfter <= Date(), badge != recentBadge else { return }
        let grantNeeded = recentBadge == nil
        connecting = Task {
            defer { if !Task.isCancelled { connecting = nil } }
            if grantNeeded {
                do {
                    let (status, body) = try await post("grant", ["home": home], session: session)
                    guard status == 200, let grant = body["grant"] as? String else {
                        throw SnoodleError.unavailable
                    }
                    guard !Task.isCancelled, bearer == session, connectedHome == home else { return }
                    recentBadge = badge
                    await SnoodleWidgetStore.link(origin: origin, home: home, grant: grant)
                } catch {
                    if !Task.isCancelled { retryAfter = Date().addingTimeInterval(15) }
                }
            } else {
                recentBadge = badge
                await SnoodleWidgetStore.refresh()
            }
        }
    }
}
