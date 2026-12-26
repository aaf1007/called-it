import DateGame
import SwiftUI

struct MissionStyle {
    let activity: String
    let header: String
    let ready: String
    let reunited: String
    let background: Color
    let cardArt: ImageResource
    let voteArt: ImageResource
    var hasTimer = false
}

extension Episode {
    var missionStyle: MissionStyle {
        switch self {
        // Quick Show has no mission, so its style never appears.
        case .quick, .snack:
            MissionStyle(
                activity: "a snack hunt", header: "Snack mission",
                ready: "We have a meeting spot", reunited: "We’re back together",
                background: .butter, cardArt: .groceries, voteArt: .cart, hasTimer: true)
        case .order:
            MissionStyle(
                activity: "an order swap", header: "Order mission",
                ready: "We have a menu", reunited: "Both orders are ready",
                background: .apricot, cardArt: .letter, voteArt: .letter)
        case .style:
            MissionStyle(
                activity: "an outfit swap", header: "Style mission",
                ready: "We’re ready to style", reunited: "Both outfits are ready",
                background: .peach, cardArt: .catHello, voteArt: .catHello)
        case .remix:
            MissionStyle(
                activity: "a memory hunt", header: "Memory mission",
                ready: "We’re ready to hunt", reunited: "We’re back together",
                background: .butter, cardArt: .television, voteArt: .television)
        }
    }
}

extension PlayScreen {
    @ViewBuilder func missionView(_ mission: Mission) -> some View {
        let style = game.deck.id.missionStyle
        switch game.phase {
        case .brief:
            MissionCard(mission: mission, artwork: style.cardArt)
            Text("Two hits earn a shared badge. Your scores stay the same.")
                .detail(.subheadline).padding(.top, 6)
            Spacer(minLength: 2)
            ActionButton(style.ready, "arrow.right") { pilot.send(.leave) }
        case .away:
            if let deadline = game.deadline {
                MissionTimer(deadline: deadline)
            } else if style.hasTimer {
                ActionButton("Start 5-minute timer", "timer", primary: false) { pilot.send(.startTimer) }
            }
            Spacer(minLength: 2)
            MissionCard(mission: mission, artwork: style.cardArt)
            Spacer(minLength: 2)
            ActionButton(style.reunited, "arrow.right") { pilot.send(.reunite) }
        case .firstVote, .secondVote:
            let player: Player = game.phase == .firstVote ? .a : .b
            VStack(alignment: .leading, spacing: 18) {
                turnLabel(player, action: "Vote in private")
                Text(mission.vote).titleStyle(align: .leading)
                if player == .a { Text(mission.reunion).detail(align: .leading) }
            }
            Spacer(minLength: 2)
            Illustration(style.voteArt, width: 192)
            Spacer(minLength: 5)
            ActionButton("Yes, a hit!", "heart.fill") { pilot.send(.vote(true)) }
            ActionButton("Not this time", primary: false) { pilot.send(.vote(false)) }
        case .passVote: handoff(to: .b, voting: true)
        case .togetherVotes: together(voting: true)
        case .votes:
            if game.mission == .badge {
                Illustration(.medal, width: 222).stamp()
                Text("Two hits!").titleStyle()
                Text("You earned the \(mission.badge) badge.").detail()
            } else {
                Illustration(style.voteArt, width: 240)
                Text("Picks revealed").titleStyle()
            }
            Spacer(minLength: 10)
            if let votes = game.votes {
                comparisons {
                    comparison("\(pilot.name(.a)) voted", value: votes.first ? "Hit!" : "Not this time")
                    comparison("\(pilot.name(.b)) voted", value: votes.second ? "Hit!" : "Not this time")
                }
            }
            Text("Quiz scores are unchanged.").detail()
            Spacer(minLength: 4)
            ActionButton("Question 4", "arrow.right") { pilot.send(.next) }
        default: EmptyView()
        }
    }

}

private struct MissionCard: View {
    let mission: Mission
    let artwork: ImageResource
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.shortScreen) private var compact

    var body: some View {
        VStack(alignment: .leading, spacing: compact ? 12 : 17) {
            HStack(alignment: .center, spacing: 0) {
                Text(mission.title).titleStyle(.title, align: .leading)
                Spacer(minLength: 2)
                if typeSize < .xxLarge {
                    Image(artwork).resizable().scaledToFit()
                        .frame(width: 88, height: 74).rotationEffect(.degrees(6))
                        .padding(.top, -40).padding(.trailing, -10)
                        .accessibilityHidden(true)
                }
            }
            Rule()
            ForEach(mission.steps.indices, id: \.self) { index in
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    Text("\(index + 1).")
                        .font(.system(.body, design: .rounded, weight: .heavy))
                        .foregroundStyle(Color.toffee)
                    Text(mission.steps[index])
                        .font(.body.weight(.medium))
                        .fixedSize(horizontal: false, vertical: true)
                }
                .accessibilityElement(children: .combine)
            }
            Rule()
            Text(mission.noSpend).detail(.subheadline, align: .leading)
        }
        .padding(.horizontal, 21)
        .padding(.vertical, compact ? 24 : 29)
        .background {
            Receipt().fill(Color.paper)
                .shadow(color: Color.toffee.opacity(0.09), radius: 5, y: 4)
        }
        .padding(.top, 15)
    }
}

private struct Receipt: Shape {
    func path(in rect: CGRect) -> Path {
        let cuts = max(1, Int(rect.width / 13))
        let step = rect.width / CGFloat(cuts)
        return Path { path in
            path.move(to: .zero)
            for index in 0..<cuts {
                let x = CGFloat(index) * step
                path.addLine(to: CGPoint(x: x + step / 2, y: 5))
                path.addLine(to: CGPoint(x: x + step, y: 0))
            }
            path.addLine(to: CGPoint(x: rect.maxX, y: rect.maxY))
            for index in (0..<cuts).reversed() {
                let x = CGFloat(index) * step
                path.addLine(to: CGPoint(x: x + step / 2, y: rect.maxY - 5))
                path.addLine(to: CGPoint(x: x, y: rect.maxY))
            }
            path.closeSubpath()
        }
    }
}

private struct MissionTimer: View {
    let deadline: Date
    @ScaledMetric(relativeTo: .largeTitle) private var size: CGFloat = 66

    var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { context in
            let seconds = max(0, Int(ceil(deadline.timeIntervalSince(context.date))))
            if seconds == 0 {
                Text("Time to meet back up!").titleStyle(.title2)
            } else {
                Text(String(format: "%d:%02d", seconds / 60, seconds % 60))
                    .font(.system(size: size, weight: .heavy, design: .rounded))
                    .monospacedDigit().lineLimit(1).minimumScaleFactor(0.45)
                    .accessibilityLabel(
                        Duration.seconds(seconds).formatted(
                            .units(allowed: [.minutes, .seconds], width: .wide)) + " left")
            }
        }
        .frame(minHeight: 56)
    }
}
