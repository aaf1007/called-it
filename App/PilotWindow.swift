import DateGame
import SwiftUI

struct PilotWindow: View {
    let pilot: Pilot
    @Environment(\.scenePhase) private var scenePhase
    var body: some View {
        RootView(pilot: pilot)
            .environment(pilot)
            .background { PrivacyCover() }
            .preferredColorScheme(.light)
            .task(id: scenePhase) {
                if scenePhase == .active { await pilot.store.refresh() }
            }
            .task {
                while !Task.isCancelled {
                    pilot.expire()
                    try? await Task.sleep(for: .seconds(30))
                }
            }
            .onChange(of: scenePhase, initial: true) { _, phase in
                if phase == .active {
                    pilot.expire()
                } else if pilot.page == .game {
                    pilot.pause()
                }
            }
    }
}

struct RootView: View {
    @Bindable var pilot: Pilot
    @Environment(\.scenePhase) private var scenePhase
    @ViewBuilder private var screen: some View {
        if scenePhase != .active {
            Color.paper.ignoresSafeArea().overlay { Wordmark() }
        } else if pilot.page == .game, let game = pilot.game {
            if pilot.covered {
                Screen {
                    Spacer(minLength: 4)
                    Illustration(.letter, width: 235)
                    Image(systemName: "lock.fill").font(.headline).padding(.top, 16)
                    Text("Game paused").titleStyle()
                    Text(resumeText(game)).detail()
                    Spacer(minLength: 4)
                    ActionButton("Resume game", "play.fill") { pilot.covered = false }
                    TextLink("Settings") { pilot.showingSettings = true }
                }
            } else {
                PlayScreen(game: game).id("\(game.turn)-\(game.phase)-\(game.prompt?.id ?? "")")
            }
        } else if pilot.page == .home {
            Home(pilot: pilot)
        } else {
            Lobby(pilot: pilot)
        }
    }

    private var showingReveal: Bool {
        pilot.game?.phase == .reveal || pilot.game?.phase == .votes
    }

    var body: some View {
        screen
            .sensoryFeedback(.impact(), trigger: showingReveal) { _, revealed in revealed }
            .sheet(isPresented: $pilot.showingRules) {
                RulesScreen().theme()
            }
            .fullScreenCover(item: $pilot.together) { launch in
                if launch.date?.id.isPack == true && !pilot.store.hasAccess(to: .dates) {
                    Screen {
                        Spacer()
                        Text("This date needs the pack").titleStyle()
                        ActionButton("Back to dates") {
                            pilot.together = nil
                            pilot.page = .home
                        }
                        Spacer()
                    }
                    .theme()
                } else {
                    TogetherView(launch: launch)
                }
            }
            .fullScreenCover(isPresented: $pilot.showingRecap) {
                RecapExperiment(session: pilot.recap).environment(pilot)
            }
            .sheet(isPresented: $pilot.showingPrediction) {
                PredictionDate(box: pilot.prediction).environment(pilot)
            }
            .sheet(isPresented: $pilot.showingSettings) {
                SettingsScreen().environment(pilot)
            }
            .sheet(isPresented: $pilot.showingPack) {
                DateShelf().environment(pilot)
            }
            .sheet(isPresented: $pilot.showingScorecard) {
                if let game = pilot.game, game.phase == .finish {
                    ScorecardSheet(game: game) {
                        pilot.measurement.shareSheetOpened(for: game)
                    }
                }
            }
            .alert("Resume unavailable", isPresented: $pilot.storageError) {
                Button("OK") {}
            } message: {
                Text("The game couldn’t be saved on this phone. Keep the app open to finish.")
            }
            .theme()
    }

    func resumeText(_ game: Game) -> String {
        switch game.phase {
        case .answer: "Hand the phone to \(pilot.name(game.answerer)) to answer privately."
        case .guess, .pass: "Hand the phone to \(pilot.name(game.guesser)) to predict."
        case .firstVote: "Hand the phone to \(pilot.name(.a)) to vote."
        case .secondVote, .passVote: "Hand the phone to \(pilot.name(.b)) to vote."
        case .away: "Your mission is still running."
        default: "Get together before you resume."
        }
    }
}

extension View {
    func theme() -> some View {
        foregroundStyle(Color.ink).tint(.ink).buttonStyle(PressStyle())
    }
}
