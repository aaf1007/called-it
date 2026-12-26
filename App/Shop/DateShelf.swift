import DateGame
import SwiftUI

struct DateShelf: View {
    private enum Page: Hashable {
        case all
        case pack(Episode)
        case anniversary

        var title: String {
            switch self {
            case .all: "Date night"
            case .pack: "Inside the pack"
            case .anniversary: "Make your own"
            }
        }
    }

    @Environment(Pilot.self) private var pilot
    @Environment(\.dismiss) private var dismiss
    @State private var page = Page.all
    @State private var replacing = false
    @State private var making = false
    @AccessibilityFocusState private var heading: Bool

    private var owned: Bool { pilot.store.hasAccess(to: .dates) }
    private var hasAnniversary: Bool { pilot.store.hasAccess(to: .anniversary) }

    var body: some View {
        Screen(spacing: page == .all ? 12 : 16) {
            switch page {
            case .all: collection
            case .anniversary: anniversary
            case .pack(let episode):
                if let deck = pilot.pack.first(where: { $0.id == episode }) {
                    EpisodePreview(deck: deck)
                    if !owned {
                        Text("Part of the three-date pack").font(.headline)
                        Checkout(product: .dates)
                    }
                    RestoreButton()
                } else {
                    unavailable
                }
            }
            Spacer(minLength: 0)
        }
        .id(page)
        .safeAreaInset(edge: .top, spacing: 0) { header }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if case .pack(let episode) = page, owned {
                ActionButton("Play now", "arrow.right") {
                    if pilot.hasUnfinishedGame { replacing = true } else { pilot.setUp(episode) }
                }
                .padding(.horizontal, 24).padding(.vertical, 10).background(Color.paper)
            }
        }
        .onChange(of: page) { heading = true }
        .alert("Replace your saved game?", isPresented: $replacing) {
            Button("Keep game", role: .cancel) {}
            Button("New game", role: .destructive) {
                if case .pack(let episode) = page { pilot.setUp(episode) }
            }
        }
        .fullScreenCover(isPresented: $making) { AnniversaryDate() }
        .theme()
    }

    private var header: some View {
        HStack {
            if page != .all {
                IconButton("Back to all dates", "chevron.left") { page = .all }
            }
            Text(page.title).titleStyle(.title3, align: .leading).accessibilityFocused($heading)
            Spacer()
            IconButton("Close dates", "xmark") { dismiss() }
        }
        .padding(.leading, page == .all ? 25 : 10).padding(.trailing, 12).padding(.top, 10)
        .background(Color.paper)
    }

    private var unavailable: some View {
        Text("Some dates couldn’t load. Check for an app update.").detail(.callout)
    }

    @ViewBuilder private var collection: some View {
        if !pilot.hasCompletePack { unavailable }
        if !pilot.pack.isEmpty { packList }
        RestoreButton()
        Rule()
        Button {
            // A later pack approval must never dismiss the in-memory editor.
            pilot.cancelPendingResume()
            page = .anniversary
        } label: {
            ShelfRow(
                title: "Anniversary",
                subtitle: hasAnniversary ? "Make a date of your own" : "Sold separately",
                artwork: .keepsake, paper: .peach)
        }
    }

    @ViewBuilder private var packList: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(owned ? "Your date pack" : "Three more dates").titleStyle(align: .leading)
            Text(
                owned
                    ? "Pick a date to play together."
                    : "Tap any date to preview it for free."
            )
            .detail(.callout, align: .leading)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        ForEach(pilot.pack) { deck in
            Button {
                page = .pack(deck.id)
            } label: {
                ShelfRow(
                    title: deck.title, subtitle: "\(deck.minutes) min · \(deck.location)",
                    artwork: deck.id.artwork, paper: deck.id.missionStyle?.background ?? .butter)
            }
            .accessibilityHint("Read a sample question and the mission.")
        }
        if !owned {
            if pilot.canOfferPack, let price = pilot.store.displayPrice(for: .dates) {
                Text("All three for \(price) · Pay once")
                    .font(.system(.headline, design: .rounded, weight: .bold))
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 6)
                    .background { Highlighter().fill(Color.butter) }
                    .measurePackOffer()
            } else if pilot.store.pending.contains(.dates) {
                Text("Waiting for pack approval").detail(.callout)
            }
        }
    }

    @ViewBuilder private var anniversary: some View {
        Illustration(.keepsake, width: 234)
        Text("Anniversary").titleStyle()
        Text("Give them a game only you could make.").font(.headline).multilineTextAlignment(.center)
        Text(
            "Write one to six questions about your time together. Add an answer and an optional photo to each, then preview your date before you pass the phone."
        )
        .detail(.callout)
        Text("“Which meal of ours would I order again tonight?”")
            .font(.system(.title3, design: .rounded, weight: .bold))
            .multilineTextAlignment(.center).padding(20)
            .background(Color.peach, in: RoundedRectangle(cornerRadius: 21))
        Text(
            "Make and play in one sitting. Cards and photos clear when the date or app closes, or after 24 hours."
        )
        .detail(.subheadline)
        if hasAnniversary {
            ActionButton("Make a date", "pencil") {
                if pilot.store.hasAccess(to: .anniversary) { making = true }
            }
        } else {
            Text("Separate from the three-date pack.").font(.subheadline.weight(.semibold))
            Checkout(product: .anniversary)
        }
        RestoreButton()
    }
}

struct ShelfRow: View {
    let title: String
    let subtitle: String
    let artwork: ImageResource
    let paper: Color
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let layout =
            typeSize >= .xxLarge
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: 9))
            : AnyLayout(HStackLayout(spacing: 12))
        layout {
            Illustration(artwork, width: 92)
            VStack(alignment: .leading, spacing: 5) {
                Text(title)
                    .font(.system(.title3, design: .rounded, weight: .heavy))
                    .fixedSize(horizontal: false, vertical: true)
                Text(subtitle).font(.subheadline.weight(.medium))
                    .fixedSize(horizontal: false, vertical: true)
            }
            .multilineTextAlignment(.leading)
            .frame(maxWidth: .infinity, alignment: .leading)
            if !typeSize.isAccessibilitySize {
                Image(systemName: "chevron.right").font(.subheadline.bold()).accessibilityHidden(true)
            }
        }
        .padding(.horizontal, 14).padding(.vertical, 10)
        .frame(minHeight: 94)
        .background(paper, in: RoundedRectangle(cornerRadius: 23))
        .contentShape(RoundedRectangle(cornerRadius: 23))
        .accessibilityElement(children: .combine)
    }
}

private struct EpisodePreview: View {
    let deck: Deck
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(spacing: 6) {
                Illustration(deck.id.artwork, width: 186)
                Text(deck.title).titleStyle(.title)
                Text("\(deck.minutes) min · \(deck.location)").font(.subheadline.weight(.semibold))
            }
            .frame(maxWidth: .infinity)
            .padding(14)
            .background(deck.id.missionStyle?.background ?? .butter, in: RoundedRectangle(cornerRadius: 23))
            if let prompt = deck.prompts.first {
                Text("A sample question").titleStyle(.headline, align: .leading)
                Text(prompt.question).font(.system(.title3, design: .rounded, weight: .bold))
                    .fixedSize(horizontal: false, vertical: true)
                let column = GridItem(.flexible(), alignment: .topLeading)
                LazyVGrid(columns: Array(repeating: column, count: typeSize >= .xxLarge ? 1 : 2), spacing: 10)
                {
                    ForEach(prompt.options.indices, id: \.self) { index in
                        HStack(alignment: .firstTextBaseline, spacing: 8) {
                            Text(["A", "B", "C", "D"][index])
                                .font(.system(.subheadline, design: .rounded, weight: .black))
                                .foregroundStyle(Color.grape)
                            Text(prompt.options[index]).font(.callout)
                        }
                        .accessibilityElement(children: .combine)
                    }
                }
            }
            if let mission = deck.mission {
                Rule()
                Text(mission.title).titleStyle(.title3, align: .leading)
                Text(mission.steps.joined(separator: " ")).detail(.callout, align: .leading)
                Text("No-spend version").font(.headline)
                Text(mission.noSpend).detail(.callout, align: .leading)
            }
        }
    }
}
