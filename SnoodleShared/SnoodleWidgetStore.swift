import Foundation
import WidgetKit

struct SnoodleWidgetSnapshot: Codable, Equatable, Sendable {
    let connectionID: UUID
    let state: SnoodleWidgetState
    let verifiedAt: Date
    let confirmationEnds: Date?

    var expiresAt: Date { verifiedAt.addingTimeInterval(30 * 60) }

    func isCurrent(at date: Date) -> Bool {
        verifiedAt <= date && date < expiresAt
    }
}

enum SnoodleWidgetStore {
    // The random ID binds taps to the installation's current link without putting its grant in an intent.
    private struct Link: Codable, Equatable, Sendable {
        let id: UUID
        let access: SnoodleWidgetAccess
        var requestedAt: Date?
        var receivedAt: Date?
        var snapshot: SnoodleWidgetSnapshot?
    }

    private static var directory: URL? {
        FileManager.default.containerURL(
            forSecurityApplicationGroupIdentifier:
                Bundle.main.object(forInfoDictionaryKey: "SnoodleAppGroup") as? String
                ?? "group.ca.calledit.pilot.snoodle")?
            .appending(component: "SnoodleWidgets", directoryHint: .isDirectory)
    }

    private static var linkURL: URL? { directory?.appending(component: "link.json") }

    static func link(origin: URL, home: String, grant: String) async {
        let access = SnoodleWidgetAccess(origin: origin, home: home, grant: grant)
        guard access.isValid, var directory else {
            clear()
            return
        }
        do {
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            try directory.setResourceValues(values)
        } catch {
            clear()
            return
        }

        var replacing = false
        let link = edit { current in
            if current?.access != access {
                replacing = current != nil
                current = Link(id: UUID(), access: access)
            }
        }
        guard let link else {
            clear()
            return
        }
        if replacing { reload() }
        await synchronize(link)
    }

    static func refresh() async {
        guard let link = load() else {
            reload()
            return
        }
        await synchronize(link)
    }

    static func clear() {
        edit(purgeUnreadableFile: true) { $0 = nil }
        reload()
    }

    static func timelineSnapshot() async -> SnoodleWidgetSnapshot? {
        guard let link = load() else { return nil }
        // Reuse a just-completed request across the three providers and app-triggered reloads.
        // A later timeline must contact the service, even with a previously valid snapshot on disk.
        let now = Date()
        if let receivedAt = link.receivedAt, (0..<5).contains(now.timeIntervalSince(receivedAt)) {
            return link.snapshot.flatMap { $0.isCurrent(at: now) ? $0 : nil }
        }
        return await synchronize(link)
    }

    static func sendHug(connectionID: String, expiresAt: Date) async {
        let now = Date()
        guard now < expiresAt, let link = load(), link.id.uuidString == connectionID,
            let snapshot = link.snapshot, snapshot.isCurrent(at: now)
        else {
            reload()
            return
        }
        await synchronize(link, hug: UUID())
    }

    @discardableResult
    private static func synchronize(_ link: Link, hug: UUID? = nil) async -> SnoodleWidgetSnapshot? {
        let started = Date()
        let response = await SnoodleWidgetService.request(using: link.access, hug: hug)
        let updated = edit { current in
            // The app may have signed out, unlinked or changed apartments while this POST was in flight.
            guard var latest = current, latest.id == link.id else { return }
            if case .revoked = response {
                current = nil
                return
            }
            if latest.requestedAt != link.requestedAt, let other = latest.requestedAt, other > started {
                return
            }
            latest.requestedAt = started
            latest.receivedAt = Date()
            if case .active(let state) = response {
                var confirmation = latest.snapshot?.confirmationEnds
                if hug != nil { confirmation = Date().addingTimeInterval(5 * 60) }
                if state.hug != nil || (confirmation ?? .distantPast) <= started { confirmation = nil }
                latest.snapshot = SnoodleWidgetSnapshot(
                    connectionID: link.id, state: state, verifiedAt: started,
                    confirmationEnds: confirmation
                )
            } else {
                latest.snapshot = nil
            }
            current = latest
        }
        let next = updated?.snapshot
        if hug != nil || updated == nil || link.snapshot?.state != next?.state
            || (next != nil && link.snapshot?.isCurrent(at: Date()) != true)
        {
            reload()
        }
        return updated?.id == link.id ? next : nil
    }

    private static func reload() {
        WidgetCenter.shared.reloadAllTimelines()
    }

    private static func load() -> Link? {
        guard let url = linkURL else { return nil }
        return read(url)
    }

    private static func read(_ url: URL) -> Link? {
        guard let data = try? Data(contentsOf: url),
            let link = try? JSONDecoder().decode(Link.self, from: data), link.access.isValid
        else { return nil }
        if let snapshot = link.snapshot {
            guard snapshot.connectionID == link.id, snapshot.state.isValid(for: link.access.home) else {
                return nil
            }
        }
        return link
    }

    // Keep the check and replacement together across the app and extension. Never hold coordination
    // during a network request. Readers see either the old file or a complete protected replacement.
    @discardableResult
    private static func edit(purgeUnreadableFile: Bool = false, _ change: (inout Link?) -> Void) -> Link? {
        guard let url = linkURL else { return nil }
        var result: Link?
        var error: NSError?
        NSFileCoordinator().coordinate(writingItemAt: url, options: .forReplacing, error: &error) { file in
            let previous = read(file)
            var current = previous
            change(&current)
            guard let current else {
                // Protected data may become unavailable while a request is in flight.
                if previous != nil || purgeUnreadableFile { try? FileManager.default.removeItem(at: file) }
                return
            }
            do {
                if current != previous {
                    let data = try JSONEncoder().encode(current)
                    // WidgetKit refreshes while locked. Only widget labels, opaque IDs
                    // and the limited hug grant stay readable after the first unlock.
                    try data.write(
                        to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
                }
                result = current
            } catch {
                try? FileManager.default.removeItem(at: file)
            }
        }
        return result
    }
}
