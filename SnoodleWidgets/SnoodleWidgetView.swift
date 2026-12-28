import SwiftUI
import WidgetKit

struct SnoodleWidgetView: View {
    @Environment(\.redactionReasons) private var redaction
    let kind: SnoodleWidgetKind
    let entry: SnoodleEntry

    private var surface: Color {
        switch kind {
        case .mail: Color(rgb: 0xFFF1D6)
        case .game: Color(rgb: 0xEEE9FF)
        case .hug: Color(rgb: 0xFFEFCF)
        }
    }

    var body: some View {
        let visible = redaction.contains(.privacy) ? SnoodleEntry(date: entry.date) : entry
        let empty = visible.snapshot == nil ? "Open Snoodle" : "All caught up"
        Group {
            switch kind {
            case .hug:
                ApartmentView(entry: visible)
            case .mail:
                let unread = visible.snapshot?.state.mail != nil || visible.isPreview
                DeliveryView(
                    artwork: "SnoodleWidgetEnvelope", ink: Color(rgb: 0x6E391E),
                    title: "Love notes",
                    detail: unread ? "Open envelope" : empty,
                    pending: unread
                )
            case .game:
                let game = visible.isPreview ? .bloom : visible.snapshot?.state.game
                DeliveryView(
                    artwork: (game ?? .bloom).artwork, ink: Color(rgb: 0x402881),
                    title: game?.rawValue ?? "Game invites",
                    detail: game != nil ? "You’re invited" : empty,
                    pending: game != nil
                )
            }
        }
        .widgetURL(visible.destination(for: kind))
        .containerBackground(for: .widget) { surface }
        .privacySensitive(entry.snapshot != nil)
    }
}

extension SnoodleWidgetGame {
    fileprivate var artwork: String { "SnoodleWidgetGame" + rawValue.replacingOccurrences(of: " ", with: "") }
}

extension Color {
    fileprivate init(rgb: UInt32) {
        self.init(
            red: Double(rgb >> 16) / 255,
            green: Double((rgb >> 8) & 255) / 255,
            blue: Double(rgb & 255) / 255
        )
    }
}

private struct Illustration: View {
    let name: String

    @ViewBuilder var body: some View {
        let image = Image(decorative: name).resizable()
        if #available(iOS 18.0, *) {
            image.widgetAccentedRenderingMode(.fullColor)
        } else {
            image
        }
    }
}

private struct DeliveryView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.widgetRenderingMode) private var renderingMode
    let artwork: String
    let ink: Color
    let title: String
    let detail: String
    let pending: Bool

    private var wide: Bool { family == .systemMedium }

    var body: some View {
        GeometryReader { frame in
            let side = frame.size.height * (wide ? 0.76 : 0.56)
            let art = Illustration(name: artwork)
                .scaledToFit()
                .frame(maxWidth: side, maxHeight: side)
            Group {
                if wide {
                    HStack(spacing: 14) {
                        art
                        words
                    }
                } else {
                    VStack(spacing: 0) {
                        art
                        words
                    }
                }
            }
            .padding(.horizontal, wide ? 20 : 10)
            .padding(.vertical, 10)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .overlay(alignment: .topTrailing) {
                if pending {
                    Text("1")
                        .font(.system(size: 14, weight: .heavy, design: .rounded))
                        .foregroundStyle(.white)
                        .blendMode(renderingMode == .fullColor ? .normal : .destinationOut)
                        .frame(width: 24, height: 24)
                        .background(Color(rgb: 0xC7244A), in: Circle())
                        .compositingGroup()
                        .padding(10)
                        .accessibilityHidden(true)
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(title). \(detail).")
        .accessibilityHint("Opens Snoodle")
    }

    private var words: some View {
        VStack(spacing: 3) {
            Text(verbatim: title)
                .font(.system(wide ? .title2 : .title3, design: .rounded, weight: .heavy))
                .tracking(-0.35)
            HStack(spacing: 3) {
                Text(verbatim: detail)
                Image(systemName: "chevron.right").imageScale(.small)
            }
            .font(.system(wide ? .callout : .footnote, design: .rounded, weight: .bold))
        }
        .lineLimit(1)
        .minimumScaleFactor(0.68)
        .allowsTightening(true)
        .foregroundStyle(renderingMode == .fullColor ? ink : .primary)
        .layoutPriority(1)
    }
}

private struct ApartmentView: View {
    let entry: SnoodleEntry

    private var incoming: Bool { entry.snapshot?.state.hug != nil || entry.isPreview }
    private var scene: String {
        if incoming || entry.hugConfirmed { return "SnoodleWidgetCuddle" }
        return entry.snapshot == nil ? "SnoodleWidgetQuiet" : "SnoodleWidgetApartment"
    }

    var body: some View {
        Color.clear
            .overlay { Illustration(name: scene).scaledToFill() }
            .clipped()
            .overlay(alignment: .topLeading) {
                if incoming {
                    HugLabel(text: "A hug for you", showHeart: false)
                        .padding(9)
                }
            }
            .overlay(alignment: .bottomLeading) {
                Group {
                    if let snapshot = entry.snapshot, !entry.hugConfirmed {
                        Button(intent: SendSnoodleHug(snapshot: snapshot)) {
                            HugLabel(text: incoming ? "Hug back" : "Send a hug", showHeart: true)
                                .frame(minHeight: 44)
                                .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                    } else {
                        HugLabel(
                            text: entry.hugConfirmed
                                ? "Hug sent" : (entry.isPreview ? "Hug back" : "Open Snoodle"),
                            showHeart: entry.hugConfirmed || entry.isPreview
                        )
                        .frame(minHeight: 44)
                    }
                }
                .padding(.leading, 10)
                .padding(.bottom, 4)
            }
    }
}

private struct HugLabel: View {
    @Environment(\.widgetRenderingMode) private var renderingMode
    let text: String
    let showHeart: Bool

    var body: some View {
        HStack(spacing: 4) {
            if showHeart {
                Illustration(name: "SnoodleWidgetHeart").frame(width: 21, height: 21)
            }
            Text(verbatim: text)
                .font(.system(.subheadline, design: .rounded, weight: .heavy))
                .lineLimit(1)
                .minimumScaleFactor(0.75)
                .blendMode(renderingMode == .fullColor ? .normal : .destinationOut)
        }
        .foregroundStyle(Color(rgb: 0x982047))
        .padding(.leading, showHeart ? 7 : 12)
        .padding(.trailing, 12)
        .padding(.vertical, 7)
        .background {
            Capsule()
                .fill(.white)
                .shadow(color: Color(rgb: 0xAE7051).opacity(0.26), radius: 0, y: 2)
        }
        .compositingGroup()
    }
}
