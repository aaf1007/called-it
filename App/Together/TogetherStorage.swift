import DateGame
import Foundation

enum TogetherStorage {
    static let relayKey = "together-relay"
    static let gardenKey = "next-garden"
    static let routeKey = "next-climb-route"
    static let roomFile = URL.applicationSupportDirectory.appending(path: "our-place.json")

    static func server(_ input: String) -> URL? {
        let address = input.trimmingCharacters(in: .whitespacesAndNewlines)
        guard var components = URLComponents(string: address),
            components.scheme?.lowercased() == "https", let host = components.host, !host.isEmpty,
            components.user == nil, components.password == nil, components.query == nil,
            components.fragment == nil, ["", "/"].contains(components.path),
            (1...65535).contains(components.port ?? 443)
        else { return nil }
        // The browser normalizes the origin when it creates the invitation.
        components.scheme = "https"
        components.host = host.lowercased()
        if components.port == 443 { components.port = nil }
        return components.url
    }

    static func launchScript(
        _ launch: TogetherLaunch, roomFile: URL = roomFile, relay: String,
        defaults: UserDefaults = .standard
    ) throws
        -> String
    {
        var progress: [String: Any] = [:]
        let garden = defaults.integer(forKey: gardenKey)
        if (1...12).contains(garden) { progress["lights"] = ["nextGarden": garden] }
        let route = defaults.integer(forKey: routeKey)
        if (1...2).contains(route) { progress["climb"] = ["nextRoute": route] }
        if let data = try? Data(contentsOf: roomFile), data.count <= 16384,
            let value = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
        {
            progress["room"] = value
        }
        var value: [String: Any] = ["selected": launch.selected, "progress": progress]
        if let date = launch.date {
            let data = try JSONEncoder().encode(date)
            value["date"] = try JSONSerialization.jsonObject(with: data)
            value["players"] = launch.players
        }
        if let url = server(relay) { value["relay"] = url.absoluteString }
        let json = try JSONSerialization.data(withJSONObject: value)
        return "window.calledItLaunch=" + String(decoding: json, as: UTF8.self) + ";"
    }

    static func saveRoom(_ value: [String: Any], to url: URL = roomFile) throws {
        // This allowlist keeps the room file separate from game answers, media, invites and pilot data.
        let legacy = Set(["version", "night", "decor", "layout", "players", "pet"])
        guard value["version"] as? Int == 1 else { throw RoomSaveError.invalid }
        if Set(value.keys) != legacy {
            let allowed = Set(["balloon", "basket", "lantern", "star", "heart", "popcorn"])
            guard Set(value.keys) == legacy.union(["keepsakes", "displayed"]),
                let items = value["keepsakes"] as? [String],
                items.count <= allowed.count, Set(items).count == items.count,
                Set(items).isSubset(of: allowed),
                value["displayed"] is NSNull || items.contains(value["displayed"] as? String ?? "")
            else { throw RoomSaveError.invalid }
        }
        let data = try JSONSerialization.data(withJSONObject: value)
        guard data.count <= 16384 else { throw RoomSaveError.invalid }
        try FileManager.default.createDirectory(
            at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: url, options: [.atomic, .completeFileProtection])
        var file = url
        var attributes = URLResourceValues()
        attributes.isExcludedFromBackup = true
        try file.setResourceValues(attributes)
    }

    enum RoomSaveError: Error { case invalid }
}
