import Foundation
import Security

enum SnoodleError: Error {
    case invalidRequest, unavailable, cancelled, storage
}

struct SnoodleSite {
    let origin: URL?

    init(configured: String?) {
        var address = configured?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        #if DEBUG && targetEnvironment(simulator)
            if address.isEmpty || address == "http://127.0.0.1:8787" {
                origin = URL(string: "http://127.0.0.1:8787")
                return
            }
        #endif
        if !address.isEmpty && !address.contains("://") { address = "https://" + address }
        guard var parts = URLComponents(string: address), parts.scheme?.lowercased() == "https",
            let host = parts.host?.lowercased(), !host.isEmpty, parts.user == nil,
            parts.password == nil, parts.query == nil, parts.fragment == nil,
            parts.path.isEmpty || parts.path == "/", (1...65535).contains(parts.port ?? 443),
            host.wholeMatch(of: /[a-z0-9][a-z0-9.-]*[a-z0-9]/) != nil
        else {
            origin = nil
            return
        }
        parts.scheme = "https"
        parts.host = host
        if parts.port == 443 { parts.port = nil }
        parts.path = ""
        origin = parts.url
    }

    static let current = Self(
        configured: Bundle.main.object(forInfoDictionaryKey: "SnoodleOrigin") as? String)

    func invitation(_ key: String) throws -> URL {
        guard let origin, Self.isToken(key),
            let url = URL(string: origin.absoluteString + "/invite#" + key)
        else { throw SnoodleError.invalidRequest }
        return url
    }

    static func isToken(_ text: String) -> Bool {
        text.wholeMatch(of: /[A-Za-z0-9_-]{43}/) != nil
    }
}

// File storage is for self-authored drafts, local play, and an outstanding
// mutation only. Received private projections are kept in memory.
actor SnoodleFiles {
    private let folder: URL

    init(base: URL = URL.applicationSupportDirectory) {
        folder = base.appending(path: "Snoodle", directoryHint: .isDirectory)
    }

    private var file: URL { folder.appending(path: "home.json") }

    func read() throws -> String? {
        do { return try String(contentsOf: file, encoding: .utf8) } catch CocoaError.fileReadNoSuchFile {
            return nil
        }
    }

    func save(_ contents: String) throws {
        guard !contents.isEmpty, contents.utf8.count <= 64 * 1024 * 1024 else { throw SnoodleError.storage }
        let bytes = Data(contents.utf8)
        guard let data = try JSONSerialization.jsonObject(with: bytes) as? [String: Any],
            data["draft"] is [String: Any], data["preferences"] is [String: Any]
        else { throw SnoodleError.invalidRequest }
        var directory = folder
        try FileManager.default.createDirectory(
            at: directory, withIntermediateDirectories: true,
            attributes: [.protectionKey: FileProtectionType.complete])
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try directory.setResourceValues(values)
        try bytes.write(to: file, options: [.atomic, .completeFileProtection])
    }
}

struct SnoodleCredential {
    private let service: String
    private let account: String

    init(
        site: URL, service: String = (Bundle.main.bundleIdentifier ?? "ca.calledit.pilot") + ".snoodle.login"
    ) {
        self.service = service
        account = site.absoluteString
    }

    private var query: [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecAttrSynchronizable as String: false,
        ]
    }

    func read() throws -> String? {
        var attributes = query
        attributes[kSecReturnData as String] = true
        attributes[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        let status = SecItemCopyMatching(attributes as CFDictionary, &result)
        if status == errSecItemNotFound { return nil }
        guard status == errSecSuccess, let bytes = result as? Data,
            let token = String(data: bytes, encoding: .utf8), SnoodleSite.isToken(token)
        else { throw SnoodleError.storage }
        return token
    }

    func store(_ token: String) throws {
        guard SnoodleSite.isToken(token) else { throw SnoodleError.invalidRequest }
        let value: [String: Any] = [
            kSecValueData as String: Data(token.utf8),
            kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly,
        ]
        var code = SecItemUpdate(query as CFDictionary, value as CFDictionary)
        if code == errSecItemNotFound {
            code = SecItemAdd(query.merging(value) { _, new in new } as CFDictionary, nil)
        }
        guard code == errSecSuccess else { throw SnoodleError.storage }
    }

    func remove() throws {
        let status = SecItemDelete(query as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else { throw SnoodleError.storage }
    }
}
