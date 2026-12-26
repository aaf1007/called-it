import DateGame
import SwiftUI

struct DateShelf: View {
    @Environment(Pilot.self) private var pilot
    @Environment(\.dismiss) private var dismiss
    @State private var preview: Deck?
    @State private var replacing = false
    @AccessibilityFocusState private var heading: Bool

    private var owned: Bool { pilot.store.hasAccess(to: .dates) }

    var body: some View {
        Screen(spacing: 16) {
            if let deck = preview {
                EpisodePreview(deck: deck)
                if owned {
                    ActionButton("Play \(deck.title)", "arrow.right") {
                        if pilot.hasUnfinishedGame {
                            replacing = true
                        } else {
                            pilot.setUp(deck.id)
                        }
                    }
                }
            } else {
                VStack(alignment: .leading, spacing: 6) {
                    Text(owned ? "Your date pack" : "Three more dates")
                        .titleStyle(align: .leading)
                    Text(
                        owned
                            ? "Pick a date to play together."
                            : "One pack. Six guesses and a real-life mission on each date."
                    )
                    .detail(.callout, align: .leading)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                ForEach(pilot.pack) { deck in
                    Button {
                        preview = deck
                    } label: {
                        ShelfRow(
                            title: deck.title, subtitle: "\(deck.minutes) min · \(deck.location)",
                            artwork: deck.id.artwork, paper: deck.id.missionStyle?.background ?? .butter)
                    }
                    .accessibilityHint("Read a sample question and the mission.")
                }
            }
            if !owned {
                if preview != nil { Text("Part of the three-date pack").font(.headline) }
                Checkout(product: .dates)
            }
            Spacer(minLength: 0)
        }
        .id(preview?.id)
        .safeAreaInset(edge: .top, spacing: 0) {
            HStack {
                if preview != nil {
                    IconButton("Back to all dates", "chevron.left") { preview = nil }
                }
                Text(preview == nil ? "Date night" : "Inside the pack")
                    .titleStyle(.title3, align: .leading)
                    .accessibilityFocused($heading)
                Spacer()
                IconButton("Close dates", "xmark") { dismiss() }
            }
            .padding(.leading, preview == nil ? 25 : 10).padding(.trailing, 12).padding(.top, 10)
            .background(Color.paper)
        }
        .onChange(of: preview?.id) { heading = true }
        .alert("Replace your saved game?", isPresented: $replacing) {
            Button("Keep game", role: .cancel) {}
            Button("New game", role: .destructive) {
                if let preview { pilot.setUp(preview.id) }
            }
        }
        .theme()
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
            Illustration(artwork, width: 98)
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
        .padding(.horizontal, 14).padding(.vertical, 12)
        .frame(minHeight: 108)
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
