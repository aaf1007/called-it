import DateGame
import SwiftUI

extension Deck {
    fileprivate var coverLocation: String { id == .snack ? "Home or store" : location }
}

struct Home: View {
    @Bindable var pilot: Pilot
    @State private var replacing = false

    var body: some View {
        GeometryReader { proxy in
            let compact =
                proxy.size.height < 700 || pilot.game != nil || pilot.prediction.hasPrediction
                || pilot.recap.canResume
            let width = min(proxy.size.width - (compact ? 36 : 44), 490)
            let reserved: CGFloat = compact ? 208 : 275
            let height = min(width * 0.78, max(204, (proxy.size.height - reserved) / 2))
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    heading
                    if pilot.prediction.hasPrediction {
                        Button {
                            pilot.showingPrediction = true
                        } label: {
                            Label("Open our prediction", systemImage: "envelope.fill")
                                .font(.headline).foregroundStyle(Color.grape)
                                .frame(minHeight: 46)
                        }
                    }
                    if pilot.recap.canResume {
                        Button(action: pilot.openRecap) {
                            Label("Finish our recap", systemImage: "film")
                                .font(.headline).foregroundStyle(Color.grape)
                                .frame(minHeight: 46)
                        }
                    }
                    if let game = pilot.game {
                        Button {
                            pilot.resume()
                        } label: {
                            HStack {
                                Image(systemName: "play.fill")
                                Text(pilot.awaitingResume ? "Checking access…" : "Resume \(game.deck.title)")
                                Spacer()
                                Text("\(game.turn) of 6")
                            }
                            .font(.headline)
                            .padding(.vertical, 18)
                            .frame(maxWidth: .infinity)
                            .overlay(alignment: .bottom) { Divider() }
                        }
                    }
                    Spacer(minLength: compact ? 16 : 24)
                    GameSections(selection: $pilot.collection)
                        .padding(.bottom, 14)
                    if pilot.collection == .classics {
                        VStack(spacing: compact ? 18 : 25) {
                            ForEach(pilot.decks) { deck in
                                Button {
                                    if pilot.hasUnfinishedGame {
                                        pilot.selection = deck.id
                                        replacing = true
                                    } else {
                                        pilot.setUp(deck.id)
                                    }
                                } label: {
                                    GameCover(deck: deck, width: width, height: height)
                                        .accessibilityElement(children: .ignore)
                                        .accessibilityLabel("\(deck.title), Play now")
                                }
                                .accessibilityLabel(
                                    "\(deck.title), Play now. \(deck.minutes) minutes, \(deck.coverLocation). \(deck.cost)"
                                )
                            }
                        }
                        Spacer(minLength: compact ? 12 : 18)
                        PackLink()
                    } else {
                        TogetherShelf(collection: pilot.collection, width: width) { game in
                            pilot.together = TogetherLaunch(game)
                        }
                    }
                }
                .padding(.top, compact ? 8 : 19)
                .padding(.bottom, compact ? 12 : 21)
                .frame(width: width)
                .frame(maxWidth: .infinity, minHeight: proxy.size.height, alignment: .top)
            }
            .scrollBounceBehavior(.basedOnSize)
            .background(Color.paper.ignoresSafeArea())
        }
        .alert("Replace your saved game?", isPresented: $replacing) {
            Button("Keep game", role: .cancel) {}
            Button("New game", role: .destructive) {
                pilot.setUp(pilot.selection)
            }
        }
    }

    private var heading: some View {
        VStack(alignment: .leading, spacing: 9) {
            HStack {
                Wordmark()
                Spacer(minLength: 12)
                Button {
                    pilot.showingRules = true
                } label: {
                    Image(systemName: "questionmark.circle")
                        .font(.system(size: 27, weight: .medium))
                        .frame(width: 44, height: 44)
                        .contentShape(Rectangle())
                }
                .accessibilityLabel("How to play")
                IconButton("Settings", "gearshape") { pilot.showingSettings = true }
            }
            Text("Play together on one phone or two.")
                .font(.system(.body, weight: .medium))
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}

private struct GameCover: View {
    let deck: Deck
    let width: CGFloat
    let height: CGFloat

    @Environment(\.dynamicTypeSize) private var typeSize
    private var snack: Bool { deck.id == .snack }
    private var paint: Color { snack ? .toffee : .grape }
    private var compact: Bool { height < 235 }
    private var title: ImageResource { snack ? .snackType : .showType }

    var body: some View {
        let cut = RoundedRectangle(cornerRadius: 27, style: .continuous)
        Group {
            if typeSize >= .xxLarge || (width < 328 && typeSize > .large) {
                VStack(alignment: .leading, spacing: 18) {
                    if typeSize.isAccessibilitySize {
                        Text(deck.title).titleStyle(.title, align: .leading).foregroundStyle(paint)
                    } else {
                        HStack(spacing: 7) {
                            Image(title).resizable().scaledToFit().frame(width: width * 0.36)
                            Image(deck.id.artwork).resizable().scaledToFit()
                        }
                    }
                    details
                    play
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(20)
            } else {
                HStack(spacing: 0) {
                    VStack(alignment: .leading, spacing: compact ? 9 : 13) {
                        Image(title).resizable().scaledToFit()
                            .frame(width: min(width * 0.405, height * 0.56))
                            .padding(.leading, -4)
                        details
                            .padding(.top, compact ? 0 : 5)
                        Spacer(minLength: 0)
                        play
                    }
                    .padding(.vertical, compact ? 16 : 21)
                    .padding(.leading, compact ? 16 : 22)
                    Spacer(minLength: 0)
                }
                .frame(minHeight: height)
                .background(alignment: .trailing) {
                    Image(deck.id.artwork).resizable().scaledToFit()
                        .frame(width: width * (compact ? 0.545 : 0.565))
                        .padding(.top, height * 0.135)
                        .padding(.trailing, width * 0.025)
                }
            }
        }
        .multilineTextAlignment(.leading)
        .frame(width: width)
        .background {
            cut.fill(snack ? Color.apricot : Color.periwinkle)
                .shadow(color: snack ? Color(hex: 0xECA859) : Color(hex: 0xAAA2E0), radius: 0, y: 4)
        }
        .contentShape(cut)
    }

    private var details: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text("\(deck.minutes) min").fontWeight(.bold)
            Text(deck.coverLocation)
        }
        .font(.system(.subheadline, weight: .medium))
        .foregroundStyle(paint)
        .fixedSize(horizontal: false, vertical: true)
    }

    private var play: some View {
        HStack(spacing: 9) {
            Text("Play now").multilineTextAlignment(.center)
            if !typeSize.isAccessibilitySize {
                Image(systemName: "arrow.right").fontWeight(.semibold)
            }
        }
        .font(.system(.callout, weight: .bold))
        .foregroundStyle(Color.paper)
        .padding(.horizontal, compact ? 15 : 18)
        .padding(.vertical, compact ? 11 : 13)
        .background(Color.ink, in: RoundedRectangle(cornerRadius: 24))
    }
}
