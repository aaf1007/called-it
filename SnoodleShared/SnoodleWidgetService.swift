import Foundation

// Only these public game titles can reach the Home Screen or select a bundled illustration.
enum SnoodleWidgetGame: String, Codable, Sendable {
    case shop = "Sundae shop"
    case beach = "Spot the swaps"
    case stars = "Starry night"
    case cookies = "Cookie Heist"
    case claw = "Double Claw"
    case bunny = "Bunny Rescue"
    case signals = "Tiny Signals"
    case pairs = "Perfect Pairs"
    case auction = "Date Auction"
    case sketch = "Sketch Dash"
    case radar = "Love Radar"
    case plot = "Plot Twist"
    case bloom = "Word Bloom"
}

// Deliberately omit the partner's name. A letter and a drawing share one opaque delivery ID.
struct SnoodleWidgetState: Codable, Equatable, Sendable {
    let home: String
    let mail: String?
    let hug: String?
    let game: SnoodleWidgetGame?
    let challenge: String?

    func isValid(for expectedHome: String) -> Bool {
        home == expectedHome
            && (mail == nil || mail?.wholeMatch(of: /mail-[1-9][0-9]{0,15}/) != nil)
            && (hug == nil || hug?.wholeMatch(of: /hug-[1-9][0-9]{0,15}/) != nil)
            && (challenge == nil || challenge?.wholeMatch(of: /play-[1-9][0-9]{0,15}/) != nil)
            && (challenge == nil) == (game == nil)
    }
}

struct SnoodleWidgetAccess: Codable, Equatable, Sendable {
    let origin: URL
    let home: String
    let grant: String

    var isValid: Bool {
        guard home.wholeMatch(of: /[A-Za-z0-9_-]{43}/) != nil,
            grant.wholeMatch(of: /[A-Za-z0-9_-]{43}/) != nil,
            let parts = URLComponents(url: origin, resolvingAgainstBaseURL: false),
            parts.host?.isEmpty == false,
            parts.user == nil, parts.password == nil, parts.query == nil, parts.fragment == nil,
            parts.percentEncodedPath.isEmpty || parts.percentEncodedPath == "/"
        else { return false }

        #if DEBUG && targetEnvironment(simulator)
            if origin.absoluteString == "http://127.0.0.1:8787"
                || origin.absoluteString == "http://127.0.0.1:8787/"
            {
                return true
            }
        #endif
        return parts.scheme?.lowercased() == "https"
    }
}

enum SnoodleWidgetService {
    enum Response: Sendable {
        case active(SnoodleWidgetState)
        case revoked
        case unavailable
    }

    private struct Request: Encodable {
        let home: String
        let hug: UUID?
    }

    private final class NoRedirects: NSObject, URLSessionTaskDelegate {
        func urlSession(
            _ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
            newRequest request: URLRequest, completionHandler: @escaping @Sendable (URLRequest?) -> Void
        ) {
            completionHandler(nil)
        }
    }

    private static let session: URLSession = {
        let settings = URLSessionConfiguration.ephemeral
        settings.httpCookieStorage = nil
        settings.urlCredentialStorage = nil
        settings.urlCache = nil
        settings.timeoutIntervalForRequest = 5
        settings.timeoutIntervalForResource = 8
        return URLSession(configuration: settings, delegate: NoRedirects(), delegateQueue: nil)
    }()

    static func request(using access: SnoodleWidgetAccess, hug: UUID? = nil) async -> Response {
        guard access.isValid else { return .revoked }
        var request = URLRequest(url: access.origin.appending(path: "v1/widget"))
        request.httpMethod = "POST"
        request.setValue("Bearer \(access.grant)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("no-store", forHTTPHeaderField: "Cache-Control")
        do {
            request.httpBody = try JSONEncoder().encode(Request(home: access.home, hug: hug))
            let result: (Data, URLResponse)
            do {
                result = try await session.data(for: request)
            } catch URLError.networkConnectionLost where hug != nil && !Task.isCancelled {
                // The first POST may have committed. Replay its exact receipt ID once.
                result = try await session.data(for: request)
            }
            let (data, response) = result
            guard let http = response as? HTTPURLResponse, http.url == request.url else {
                return .unavailable
            }
            if http.statusCode == 401 || http.statusCode == 403 { return .revoked }
            guard http.statusCode == 200, http.mimeType == "application/json", data.count <= 4096,
                let payload = try JSONDecoder().decode([String: SnoodleWidgetState?].self, from: data)[
                    "state"]
            else { return .unavailable }
            guard let state = payload else { return .revoked }
            guard state.isValid(for: access.home) else { return .unavailable }
            return .active(state)
        } catch {
            return .unavailable
        }
    }
}
