import DateGame
import SwiftUI

struct Lobby: View {
    @Bindable var pilot: Pilot
    @Environment(\.dynamicTypeSize) private var typeSize
    @FocusState private var editing: Player?

    var body: some View {
        if let deck = pilot.selected {
            Screen(spacing: editing == nil ? 16 : 7, onBackgroundTap: { editing = nil }) {
                HStack {
                    IconButton("Back", "chevron.left") {
                        pilot.page = pilot.page == .names ? .home : .names
                    }
                    Spacer()
                    Text(deck.title).font(.headline)
                    Spacer()
                    IconButton("Game rules", "questionmark.circle") { pilot.showingRules = true }
                }
                .padding(.horizontal, -10)
                if pilot.page == .names { names(deck) } else { practice }
            }
            .id(pilot.page)
        }
    }

    @ViewBuilder private func names(_ deck: Deck) -> some View {
        Spacer(minLength: 2)
        VStack(spacing: 8) {
            Text("Who’s playing?").titleStyle()
            Text("Add nicknames or keep the ones below.").detail(.callout)
        }

        Spacer(minLength: 2)
        let vertical = typeSize >= .xxLarge || editing != nil
        let lineup = vertical ? AnyLayout(VStackLayout(spacing: 13)) : AnyLayout(HStackLayout(spacing: 26))
        let playerLayout =
            vertical ? AnyLayout(HStackLayout(spacing: 12)) : AnyLayout(VStackLayout(spacing: 13))
        lineup {
            ForEach(Player.allCases, id: \.self) { player in
                playerLayout {
                    if vertical {
                        PlayerPortrait(player: player, size: 54)
                    } else {
                        Illustration(player.hello, width: 150)
                    }
                    nameField(player)
                }
                .frame(minWidth: 0, maxWidth: .infinity)
                .contentShape(Rectangle())
                .onTapGesture { editing = player }
            }
        }
        Spacer(minLength: 4)
        if editing == nil {
            VStack(spacing: 6) {
                Text(deck.id.missionStyle.map { "Six questions and \($0.activity)" } ?? "Six questions")
                    .font(.headline)
                Text("About \(deck.minutes) minutes. \(deck.location).").detail(.callout)
                Text(deck.cost).detail(.callout)
            }
            .padding(.horizontal, 4)
            .multilineTextAlignment(.center)
            Spacer(minLength: 0)
        }
        ActionButton("Share one phone", "arrow.right") {
            editing = nil
            pilot.page = .practice
        }
        ActionButton("Use our own phones", "iphone.gen3.radiowaves.left.and.right", primary: false) {
            editing = nil
            pilot.inviteToDate()
        }
    }

    private func nameField(_ player: Player) -> some View {
        TextField(
            player.label,
            text: Binding(
                get: { pilot.names[player] ?? "" },
                set: { pilot.names[player] = String($0.prefix(18)) }),
            prompt: Text(player.label).foregroundStyle(Color.ink)
        )
        .font(.system(.title3, design: .rounded, weight: .bold))
        .multilineTextAlignment(.center)
        .autocorrectionDisabled()
        .textInputAutocapitalization(.words)
        .focused($editing, equals: player)
        .submitLabel(player == .a ? .next : .done)
        .onSubmit { editing = player == .a ? .b : nil }
        .accessibilityLabel("\(player.label) nickname")
        .padding(.trailing, 18)
        .frame(minHeight: 48)
        .overlay(alignment: .trailing) {
            Image(systemName: "pencil").foregroundStyle(Color.mutedInk)
                .accessibilityHidden(true).allowsHitTesting(false)
        }
        .overlay(alignment: .bottom) {
            Rectangle().fill(editing == player ? player.accent : Color.ink.opacity(0.35))
                .frame(height: editing == player ? 2 : 1)
        }
    }

    @ViewBuilder private var practice: some View {
        Spacer(minLength: 4)
        Illustration(.letter, width: 204)
        Text("Pass to \(pilot.name(.a))").titleStyle()
        VStack(alignment: .leading, spacing: 15) {
            Instruction(1, "Pick your answer in secret and lock it in.")
            Instruction(2, "Pass the phone to \(pilot.name(.b)) to guess what you picked.")
            Instruction(3, "Look together for the reveal. Swap roles for the next question.")
        }
        .padding(.vertical, 7)
        Text(
            "A correct guess earns 1 point. You can each double one guess for 2 points. A miss earns 0. Skip any question."
        )
        .detail(.subheadline, align: .leading)
        .frame(maxWidth: .infinity, alignment: .leading)
        Spacer(minLength: 2)
        Label("Spoken answers may be audible. Tap the lock to hide the screen.", systemImage: "ear")
            .font(.footnote.weight(.medium)).foregroundStyle(Color.mutedInk)
            .frame(maxWidth: .infinity, alignment: .leading)
        ActionButton("Start game", "arrow.right") { pilot.begin() }
    }
}

private struct Instruction: View {
    let number: Int
    let text: String
    init(_ number: Int, _ text: String) {
        self.number = number
        self.text = text
    }

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 17) {
            Text("\(number).")
                .font(.system(.title3, design: .rounded, weight: .heavy))
                .background { Highlighter().fill(Color.butter) }
                .frame(minWidth: 24)
            Text(text).font(.body.weight(.medium))
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .combine)
    }
}

struct RulesScreen: View {
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        Screen(spacing: 22) {
            HStack {
                Text("How to play").titleStyle(align: .leading)
                Spacer()
                IconButton("Close", "xmark") { dismiss() }
            }
            .padding(.top, 14)
            Illustration(.highFive, width: 185)
            VStack(alignment: .leading, spacing: 11) {
                Text("One phone or two").titleStyle(.title2, align: .leading)
                Text(
                    "Choose a game. Share one phone to play side by side, or use your own phones for separate controls and secret picks."
                ).detail(.callout, align: .leading)
                Text(
                    "To pair, join the same Wi-Fi, create an invite and have your partner scan it. Match the four characters on both screens before you let them in."
                ).detail(.callout, align: .leading)
                Text(
                    "For different networks, set up a room server in Settings. Keep both games open while you play."
                ).detail(.callout, align: .leading)
            }
            Rule()
            Text("Classic dates").titleStyle(.title2, align: .leading)
                .frame(maxWidth: .infinity, alignment: .leading)
            Instruction(
                1,
                "Pick in secret. Your partner guesses on their own screen or takes the phone when it’s their turn."
            )
            Instruction(
                2,
                "Only the guesser scores. Get it right for 1 point, or double your guess for 2. You get one double each. Miss and it’s gone."
            )
            Instruction(
                3,
                "Either player can skip before the reveal. You’ll get another question and keep your double.")
            Instruction(
                4,
                "Swap roles after each reveal. Whoever has more points after six questions wins. Tied? You both win!"
            )
            Instruction(
                5,
                "Some dates have an optional mission after question 3. Two hits earn a shared badge. The score stays the same."
            )
            Rule()
            Text(
                "Tap pause or the lock for privacy. One-phone Classic dates save for 24 hours. Closing the app clears player nicknames and private picks."
            )
            .detail(.footnote, align: .leading)
            ActionButton("Got it") { dismiss() }
        }
    }
}
