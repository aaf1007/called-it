import DateGame
import SwiftUI

struct PlayScreen: View {
    @Environment(Pilot.self) var pilot
    @Environment(\.dynamicTypeSize) private var typeSize
    let game: Game
    @State private var ending = false

    private var isMission: Bool {
        switch game.phase {
        case .brief, .away, .firstVote, .passVote, .secondVote, .togetherVotes, .votes: true
        default: false
        }
    }

    private var background: Color {
        switch game.phase {
        case .pass: game.guesser.tint
        case .passVote: Player.b.tint
        case .together, .togetherVotes: .peach
        case .brief, .away: game.deck.id.missionStyle?.background ?? .paper
        default: .paper
        }
    }

    var body: some View {
        Screen(background: background, spacing: 12) {
            Spacer(minLength: 0)
            switch game.phase {
            case .answer, .guess:
                if let prompt = game.prompt { question(prompt) }
            case .pass: handoff(to: game.guesser, voting: false)
            case .together: together(voting: false)
            case .reveal: reveal
            case .exhausted, .unscored: outOfPrompts
            case .finish: results
            default:
                if let mission = game.deck.mission, let style = game.deck.id.missionStyle {
                    missionView(mission, style: style)
                }
            }
            if game.phase.canSkip {
                TextLink("Skip question") { pilot.send(.skip) }
            } else if isMission && game.phase != .votes {
                TextLink("Skip mission") { pilot.send(.skipMission) }
            }
        }
        .safeAreaInset(edge: .top, spacing: 0) {
            if game.phase != .finish && game.phase != .unscored {
                header.padding(.horizontal, 14).padding(.top, 7).background(background)
            }
        }
        .confirmationDialog(
            "End this game and clear the score?", isPresented: $ending, titleVisibility: .visible
        ) {
            Button("End game", role: .destructive) { pilot.reset() }
            Button("Keep playing", role: .cancel) {}
        }
    }

    private var header: some View {
        HStack {
            IconButton("End game", "xmark") { ending = true }
            Spacer()
            Text(
                isMission
                    ? (game.phase == .brief
                        ? "Read together" : game.deck.id.missionStyle?.header ?? "Mission")
                    : "Question \(game.turn) of 6"
            )
            .font(.system(.subheadline, design: .rounded, weight: .bold))
            .multilineTextAlignment(.center)
            .dynamicTypeSize(...DynamicTypeSize.accessibility2)
            .accessibilityAddTraits(.isHeader)
            Spacer()
            IconButton("Pause and hide screen", "lock") { pilot.pause() }
        }
    }

    @ViewBuilder private func question(_ prompt: Prompt) -> some View {
        let guessing = game.phase == .guess
        let player = guessing ? game.guesser : game.answerer
        VStack(alignment: .leading, spacing: 17) {
            turnLabel(
                player,
                action: guessing
                    ? "Guess \(pilot.name(game.answerer))’s pick"
                    : "Choose in private")
            Text(prompt.question)
                .titleStyle(.title, align: .leading)
                .frame(maxWidth: .infinity, alignment: .leading)
        }

        VStack(spacing: 0) {
            ForEach(prompt.options.indices, id: \.self) { index in
                if index != 0 { Rule() }
                Choice(title: prompt.options[index], selected: pilot.pick == index, player: player) {
                    pilot.pick = index
                }
            }
        }
        .padding(.vertical, 6)
        .sensoryFeedback(.selection, trigger: pilot.pick) { _, new in new != nil }

        if guessing {
            if game.canDouble(player) {
                wager
            } else {
                Label("Double already used", systemImage: "bolt.slash")
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(Color.mutedInk)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.vertical, 10)
            }
        }
        Spacer(minLength: 0)
        ActionButton(guessing ? "Lock in guess" : "Lock in answer", "lock.fill") {
            guard let pick = pilot.pick else { return }
            pilot.send(guessing ? .guess(pick, doubled: pilot.double) : .answer(pick))
        }
        .disabled(pilot.pick == nil)
    }

    func turnLabel(_ player: Player, action: String) -> some View {
        HStack(spacing: 12) {
            PlayerPortrait(player: player, size: 59)
            VStack(alignment: .leading, spacing: 2) {
                Text(pilot.name(player))
                    .font(.system(.headline, design: .rounded, weight: .bold))
                Text(action)
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(Color.mutedInk)
            }
        }
        .fixedSize(horizontal: false, vertical: true)
        .accessibilityElement(children: .combine)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var wager: some View {
        @Bindable var pilot = pilot
        return Toggle(isOn: $pilot.double) {
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 3) {
                    Text("Double down").font(.headline)
                        .background { Highlighter().fill(Color.butter) }
                    Text(pilot.double ? "2 points or 0" : "One chance at 2 points")
                        .font(.subheadline).foregroundStyle(Color.mutedInk)
                }
                .multilineTextAlignment(.leading)
                Spacer(minLength: 0)
                doubleIndicator
            }
            .padding(.horizontal, 6)
            .frame(minHeight: 48)
            .contentShape(Rectangle())
        }
        .toggleStyle(.button)
        .buttonStyle(PressStyle())
        .accessibilityLabel("Double down")
        .accessibilityHint("A match earns 2 points. A miss uses your only double.")
        .sensoryFeedback(.selection, trigger: pilot.double)
    }

    private var doubleIndicator: some View {
        Capsule()
            .fill(pilot.double ? Color.ink : Color.ink.opacity(0.15))
            .frame(width: 58, height: 32)
            .overlay(alignment: pilot.double ? .trailing : .leading) {
                Circle().fill(pilot.double ? Color.butter : Color.paper)
                    .frame(width: 26, height: 26)
                    .overlay {
                        if pilot.double {
                            Image(systemName: "bolt.fill")
                                .font(.system(size: 15))
                                .foregroundStyle(Color.ink)
                        }
                    }
                    .padding(3)
            }
            .accessibilityHidden(true)
    }

    @ViewBuilder func handoff(to player: Player, voting: Bool) -> some View {
        Text("Pass to \(pilot.name(player))").titleStyle()
        Text(
            voting
                ? "Take the phone to vote in private."
                : "It’s your turn to guess what \(pilot.name(game.answerer)) picked."
        )
        .font(.body.weight(.medium)).multilineTextAlignment(.center)
        .padding(.horizontal, 14)
        Spacer(minLength: 4)
        Illustration(player.phone, width: 303)
        Spacer(minLength: 6)
        ActionButton("I’m ready", "arrow.right") { pilot.send(.ready) }
    }

    @ViewBuilder func together(voting: Bool) -> some View {
        Illustration(.letter, width: 318).padding(.bottom, 16)
        Text("Look together!").titleStyle()
        Text(voting ? "Both votes are in." : "Both picks are in.")
            .font(.body.weight(.medium))
        Spacer(minLength: 16)
        ActionButton(voting ? "Reveal votes" : "Reveal", "arrow.right") {
            pilot.send(voting ? .revealVotes : .reveal)
        }
    }

    @ViewBuilder private var reveal: some View {
        if let last = game.last {
            Illustration(last.points == 0 ? .oops : .highFive, width: 260)
                .stamp(tilt: last.points == 0 ? -9 : 5)
            VStack(spacing: 5) {
                Text(last.points == 0 ? "Missed it!" : "Called it!").titleStyle()
                Text(
                    "\(pilot.name(last.guesser)) +\(last.points) \(last.points == 1 ? "point" : "points")\(last.doubled ? " on a double" : "")"
                )
                .font(.headline).multilineTextAlignment(.center)
                .background { Highlighter().fill(game.guesser.tint) }
            }
            Spacer(minLength: 5)
            if let reveal = game.reveal {
                comparisons {
                    ForEach(Player.allCases, id: \.self) { player in
                        if player == game.guesser {
                            comparison("\(pilot.name(player)) guessed", value: reveal.prediction)
                        } else {
                            comparison("\(pilot.name(player)) chose", value: reveal.actual)
                        }
                    }
                }
            } else {
                Text("This question was scored before you left.").detail()
            }
            scoreboard.padding(.top, 16)
            Spacer(minLength: 4)
            ActionButton(nextLabel, "arrow.right") { pilot.send(.next) }
        }
    }

    private var nextLabel: String {
        if game.turn == 6 { return "Final scores" }
        if game.turn == 3 && game.deck.mission != nil { return "Start mission" }
        return "Next question"
    }

    func comparisons<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        let layout =
            typeSize >= .xxLarge
            ? AnyLayout(VStackLayout(spacing: 18))
            : AnyLayout(HStackLayout(alignment: .top, spacing: 15))
        return VStack(spacing: 17) {
            Rule()
            layout { content() }
            Rule()
        }
    }

    func comparison(_ label: String, value: String) -> some View {
        VStack(spacing: 6) {
            Text(label).font(.subheadline.weight(.medium)).foregroundStyle(Color.mutedInk)
            Text(value).font(.system(.title3, design: .rounded, weight: .bold))
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .fixedSize(horizontal: false, vertical: true)
        .accessibilityElement(children: .combine)
    }

    private var scoreboard: some View {
        let layout =
            typeSize >= .xxLarge
            ? AnyLayout(VStackLayout(spacing: 17)) : AnyLayout(HStackLayout(spacing: 15))
        return layout {
            ForEach(Player.allCases, id: \.self) { player in
                HStack(spacing: 8) {
                    PlayerPortrait(player: player, size: 38)
                    Text(pilot.name(player)).font(.headline)
                        .fixedSize(horizontal: false, vertical: true)
                    Text("\(game.score(player))")
                        .font(.system(.title, design: .rounded, weight: .heavy))
                        .padding(.leading, 4)
                }
                .frame(maxWidth: .infinity)
                .accessibilityElement(children: .combine)
                .accessibilityLabel(scoreLabel(player))
            }
        }
    }

    private func scoreLabel(_ player: Player) -> String {
        let points = game.score(player)
        return "\(pilot.name(player)) has \(points) \(points == 1 ? "point" : "points")"
    }

    @ViewBuilder private var outOfPrompts: some View {
        Illustration(.oops, width: 235)
        Text(game.phase == .exhausted ? "Out of questions" : "That’s a wrap!").titleStyle()
        if game.phase == .exhausted {
            Text("There aren’t enough new questions for six turns. Start fresh or finish without a score.")
                .detail()
            Spacer(minLength: 12)
            ActionButton("Fresh game") { pilot.begin() }
            ActionButton("Finish without scores", primary: false) { pilot.send(.endUnscored) }
        } else {
            Text("No scores kept.").detail()
            Spacer(minLength: 12)
            ActionButton("Back home") { pilot.reset() }
        }
    }

    @ViewBuilder private var results: some View {
        Text(game.deck.title).font(.headline)
        Spacer(minLength: 0)
        Illustration(.trophy, width: 198).stamp()
        Text(game.winner.map { "\(pilot.name($0)) wins!" } ?? "You both win!").titleStyle()
        comparisons {
            ForEach(Player.allCases, id: \.self) { player in
                VStack(spacing: 4) {
                    Text("\(game.score(player))")
                        .font(.system(.largeTitle, design: .rounded, weight: .heavy))
                        .padding(.horizontal, 12)
                        .background { Highlighter().fill(player.tint) }
                    Text(pilot.name(player)).font(.headline)
                }
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)
                .accessibilityElement(children: .combine)
                .accessibilityLabel(scoreLabel(player))
            }
        }
        if game.mission == .badge, let mission = game.deck.mission {
            HStack(spacing: 7) {
                Illustration(.medal, width: 38)
                Text("\(mission.badge) badge").font(.headline)
            }
        }
        if let upset = game.upset {
            VStack(spacing: 6) {
                Text("Biggest upset")
                    .font(.headline)
                Text(
                    "\(pilot.name(upset.guesser)) missed \(upset.doubled ? "a double" : "a guess") on question \(upset.turn)."
                )
                .font(.callout.weight(.medium))
                if let prompt = game.deck.prompts.first(where: { $0.id == upset.promptID }) {
                    Text("“\(prompt.question)”").detail(.subheadline)
                }
            }
            .multilineTextAlignment(.center)
        } else {
            Text("Perfect round! All six guesses were right.").font(.headline).multilineTextAlignment(.center)
        }
        Spacer(minLength: 4)
        Text("\(pilot.name(game.starter.other)) answers first next time.").detail(.subheadline)
        let actions =
            typeSize >= .xxLarge
            ? AnyLayout(VStackLayout(spacing: 10)) : AnyLayout(HStackLayout(spacing: 10))
        actions {
            ActionButton("Rematch", "arrow.clockwise") { pilot.begin(rematch: true) }
            ActionButton("Share card", "square.and.arrow.up", primary: false) {
                pilot.showingScorecard = true
            }
        }
        if !game.deck.id.isPack { PackLink(afterGame: true) }
        actions {
            TextLink(pilot.prediction.hasPrediction ? "Open our prediction" : "Predict next date") {
                pilot.showingPrediction = true
            }
            TextLink("15-second recap") { pilot.openRecap() }
        }
        HStack(spacing: 8) {
            TextLink("Pick another date") { pilot.reset() }
            IconButton("Settings", "gearshape") { pilot.showingSettings = true }
        }
    }
}

private struct Choice: View {
    let title: String
    let selected: Bool
    let player: Player
    let choose: () -> Void
    @Environment(\.shortScreen) private var short

    var body: some View {
        Button(action: choose) {
            HStack(spacing: 19) {
                ZStack {
                    Circle().stroke(selected ? Color.ink : Color.ink.opacity(0.36), lineWidth: 1.5)
                    if selected {
                        PencilCheck()
                            .stroke(
                                Color.ink,
                                style: StrokeStyle(lineWidth: 3.7, lineCap: .round, lineJoin: .round)
                            )
                            .offset(x: 3, y: -3)
                    }
                }
                .frame(width: 23, height: 23)
                .accessibilityHidden(true)
                Text(title)
                    .font(.system(.title3, design: .rounded, weight: .semibold))
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                    .background {
                        if selected { Highlighter().fill(player.tint) }
                    }
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 5).padding(.vertical, 12)
            .frame(maxWidth: .infinity, minHeight: short ? 52 : 63)
            .contentShape(Rectangle())
        }
        .accessibilityLabel(title)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}
