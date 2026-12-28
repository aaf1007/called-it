import SwiftUI

enum GameCollection: String, CaseIterable {
    case together = "Together"
    case dateNight = "Date night"
    case classics = "Classics"

    var featured: TogetherGame? {
        switch self {
        case .together: .room
        case .dateNight: .show
        case .classics: nil
        }
    }

    var games: [TogetherGame] {
        switch self {
        case .together: [.climb, .crossing, .silly, .lights, .movie]
        case .dateNight: [.alibi, .memory, .exhibit, .undercover, .shift, .draft]
        case .classics: []
        }
    }
}

struct GameSections: View {
    @Binding var selection: GameCollection
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let row =
            typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(spacing: 4)) : AnyLayout(HStackLayout(spacing: 0))
        row {
            ForEach(GameCollection.allCases, id: \.self) { section in
                let active = section == selection
                Button {
                    selection = section
                } label: {
                    Text(section.rawValue)
                        .font(.system(.callout, design: .rounded, weight: active ? .heavy : .semibold))
                        .foregroundStyle(active ? Color.ink : Color.mutedInk)
                        .multilineTextAlignment(.center)
                        .minimumScaleFactor(0.87)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.horizontal, 4)
                        .background { if active { Highlighter().fill(Color.butter) } }
                        .frame(maxWidth: .infinity, minHeight: 44)
                        .contentShape(Rectangle())
                }
                .accessibilityAddTraits(active ? .isSelected : [])
            }
        }
    }
}

struct TogetherShelf: View {
    let collection: GameCollection
    let width: CGFloat
    let play: (TogetherGame) -> Void
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let wide = typeSize >= .xxLarge || width < 302
        let spacing: CGFloat = 14
        let cellWidth = wide ? width : (width - spacing) / 2
        VStack(spacing: spacing + 3) {
            if let game = collection.featured {
                tile(game, size: width, featured: true)
            }
            LazyVGrid(
                columns: Array(repeating: GridItem(.flexible(), spacing: spacing), count: wide ? 1 : 2),
                alignment: .leading, spacing: spacing + 3
            ) {
                ForEach(collection.games.filter { $0 != .movie }) { game in
                    tile(game, size: cellWidth, featured: wide)
                }
            }
            if collection.games.contains(.movie) {
                tile(.movie, size: width, featured: true)
            }
        }
    }

    private func tile(_ game: TogetherGame, size: CGFloat, featured: Bool) -> some View {
        Button {
            play(game)
        } label: {
            let cut = RoundedRectangle(cornerRadius: featured ? 27 : 23, style: .continuous)
            Group {
                if featured && !typeSize.isAccessibilitySize {
                    HStack(alignment: .center, spacing: 0) {
                        VStack(alignment: .leading, spacing: 7) {
                            Text(game.title)
                                .font(.system(.title2, design: .rounded, weight: .heavy))
                                .tracking(-0.6)
                            Text(game.detail)
                                .font(.system(.subheadline, weight: .medium))
                            Label(game == .room ? "Visit" : "Play", systemImage: "play.fill")
                                .font(.system(.subheadline, design: .rounded, weight: .bold))
                                .foregroundStyle(Color.paper)
                                .padding(.horizontal, 17).padding(.vertical, 10)
                                .background(Color.ink, in: Capsule())
                                .padding(.top, 6)
                        }
                        .padding(.leading, 19)
                        .padding(.vertical, 19)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        Image(game.artwork).resizable().scaledToFit()
                            .frame(width: size * 0.49, height: size * 0.48)
                            .padding(.trailing, 7)
                    }
                } else {
                    VStack(alignment: .leading, spacing: 5) {
                        Image(game.artwork).resizable().scaledToFit()
                            .frame(width: size - 24, height: min(150, size * 0.66))
                        Text(game.title)
                            .font(.system(.headline, design: .rounded, weight: .heavy))
                            .tracking(-0.35)
                            .lineLimit(2, reservesSpace: collection == .dateNight && !featured)
                        Text(game.detail)
                            .font(.system(.footnote, weight: .medium))
                            .lineLimit(featured ? 20 : 3, reservesSpace: !featured)
                        Spacer(minLength: 0)
                    }
                    .padding(.horizontal, 12)
                    .padding(.top, 10).padding(.bottom, 12)
                }
            }
            .foregroundStyle(Color.ink)
            .multilineTextAlignment(.leading)
            .fixedSize(horizontal: false, vertical: true)
            .frame(width: size)
            .frame(maxHeight: .infinity, alignment: .top)
            .background { cut.fill(game.paper).shadow(color: Color.ink.opacity(0.15), radius: 0, y: 3) }
            .contentShape(cut)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(game.title)
        .accessibilityHint(game.detail)
    }
}
