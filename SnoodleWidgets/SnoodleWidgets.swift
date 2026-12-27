import SwiftUI
import WidgetKit

@main
struct SnoodleWidgets: WidgetBundle {
    var body: some Widget {
        ApartmentWidget()
        MailWidget()
        GamesWidget()
    }
}

private struct ApartmentWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SnoodleApartment", provider: SnoodleTimeline()) { entry in
            SnoodleWidgetView(kind: .hug, entry: entry)
        }
        .configurationDisplayName("Apartment hugs")
        .description("Send a hug from your Home Screen or tap the apartment to visit.")
        .supportedFamilies([.systemMedium])
        .contentMarginsDisabled()
    }
}

private struct MailWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SnoodleMail", provider: SnoodleTimeline()) { entry in
            SnoodleWidgetView(kind: .mail, entry: entry)
        }
        .configurationDisplayName("Notes and doodles")
        .description(
            "See when an envelope arrives. Your note or drawing stays sealed until you open Snoodle."
        )
        .supportedFamilies([.systemSmall, .systemMedium])
        .contentMarginsDisabled()
    }
}

private struct GamesWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SnoodleGames", provider: SnoodleTimeline()) { entry in
            SnoodleWidgetView(kind: .game, entry: entry)
        }
        .configurationDisplayName("Game invites")
        .description("See which game is waiting and respond to the invitation in Snoodle.")
        .supportedFamilies([.systemSmall, .systemMedium])
        .contentMarginsDisabled()
    }
}

enum SnoodleWidgetKind: String {
    case mail, hug, game
}

struct SnoodleEntry: TimelineEntry, Sendable {
    let date: Date
    var snapshot: SnoodleWidgetSnapshot?
    var isPreview = false

    var hugConfirmed: Bool {
        guard let end = snapshot?.confirmationEnds else { return false }
        return date < end
    }

    func destination(for kind: SnoodleWidgetKind) -> URL? {
        let home = URL(string: "snoodle://home")
        guard let snapshot, snapshot.isCurrent(at: date) else { return home }
        let state = snapshot.state
        let id =
            switch kind {
            case .mail: state.mail
            case .hug: state.hug
            case .game: state.challenge
            }
        guard kind == .hug || id != nil else { return home }

        var route = URLComponents()
        route.scheme = "snoodle"
        route.host = kind.rawValue
        var items = [URLQueryItem(name: "home", value: state.home)]
        if let id { items.append(URLQueryItem(name: "id", value: id)) }
        route.queryItems = items
        return route.url ?? home
    }
}

struct SnoodleTimeline: TimelineProvider {
    func placeholder(in context: Context) -> SnoodleEntry {
        SnoodleEntry(date: Date(), isPreview: true)
    }

    func getSnapshot(in context: Context, completion: @escaping @Sendable (SnoodleEntry) -> Void) {
        if context.isPreview {
            completion(placeholder(in: context))
            return
        }
        Task {
            let snapshot = await SnoodleWidgetStore.timelineSnapshot()
            completion(SnoodleEntry(date: Date(), snapshot: snapshot))
        }
    }

    func getTimeline(in context: Context, completion: @escaping @Sendable (Timeline<SnoodleEntry>) -> Void) {
        Task {
            let snapshot = await SnoodleWidgetStore.timelineSnapshot()
            let now = Date()
            let entries = Self.entries(snapshot: snapshot, now: now)
            completion(Timeline(entries: entries, policy: .after(now.addingTimeInterval(15 * 60))))
        }
    }

    static func entries(snapshot: SnoodleWidgetSnapshot?, now: Date) -> [SnoodleEntry] {
        guard let snapshot, snapshot.isCurrent(at: now) else { return [SnoodleEntry(date: now)] }
        var entries = [SnoodleEntry(date: now, snapshot: snapshot)]
        if let end = snapshot.confirmationEnds, now < end, end < snapshot.expiresAt {
            entries.append(SnoodleEntry(date: end, snapshot: snapshot))
        }
        // WidgetKit can delay a requested refresh. Schedule the covered state independently.
        entries.append(SnoodleEntry(date: snapshot.expiresAt))
        return entries
    }
}
