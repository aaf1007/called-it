import DateGame
import SwiftUI

@MainActor
enum ScorecardRenderer {
    enum RenderError: Error { case noImage, wrongSize }

    static func image(for card: Scorecard) throws -> UIImage {
        let renderer = ImageRenderer(content: ScorecardPoster(card: card))
        renderer.scale = 3
        renderer.isOpaque = true
        guard let pixels = renderer.cgImage else { throw RenderError.noImage }
        guard pixels.width == 1080, pixels.height == 1920 else { throw RenderError.wrongSize }
        return UIImage(cgImage: pixels)
    }
}

private struct ScorecardPoster: View {
    let card: Scorecard

    private var accent: Color {
        switch card.episode {
        case .quick: .grape
        case .snack: .toffee
        case .order: Color(hex: 0xA32E23)
        case .style: Color(hex: 0x812655)
        case .remix: Color(hex: 0x21565B)
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            Image(.logo).resizable().scaledToFit().frame(width: 151, height: 34)
            Text(card.title)
                .font(.system(size: 39, weight: .heavy, design: card.episode == .order ? .serif : .rounded))
                .tracking(-1.2)
                .lineLimit(1).minimumScaleFactor(0.74)
                .frame(width: 280, height: 58)
                .foregroundStyle(accent)
            Image(card.episode.artwork).resizable().scaledToFit()
                .frame(width: 279, height: 210)
                .padding(.vertical, 8)
            HStack(spacing: 12) {
                tally(.a, points: card.scoreA)
                tally(.b, points: card.scoreB)
            }
            .padding(.top, 6)
            Text("YOUR TURN")
                .font(.system(size: 14, weight: .black, design: .rounded))
                .tracking(1.6)
                .foregroundStyle(accent)
                .background { Highlighter().fill(Color.butter).rotationEffect(.degrees(-2)) }
                .padding(.top, 26)
            Text(card.challenge)
                .font(.system(size: 21, weight: .bold, design: .rounded))
                .multilineTextAlignment(.center)
                .lineLimit(2).minimumScaleFactor(0.84)
                .frame(width: 266, height: 55)
                .padding(.top, 4)
        }
        .foregroundStyle(Color.ink)
        .frame(width: 360, height: 640)
        .background { stationery }
        .clipped()
        .environment(\.colorScheme, .light)
        .environment(\.dynamicTypeSize, .large)
        .environment(\.layoutDirection, .leftToRight)
    }

    private func tally(_ player: Player, points: Int) -> some View {
        HStack(spacing: 4) {
            VStack(spacing: 3) {
                Image(player.portrait).resizable().scaledToFit().frame(width: 55, height: 46)
                Text(player.label).font(.system(size: 14, weight: .heavy, design: .rounded))
            }
            Text(String(points))
                .font(.system(size: 60, weight: .black, design: .rounded))
                .foregroundStyle(player.accent)
                .frame(width: 45)
        }
        .frame(width: 132, height: 94)
        .background(player.tint, in: RoundedRectangle(cornerRadius: 21))
        .overlay { RoundedRectangle(cornerRadius: 21).stroke(Color.ink, lineWidth: 2) }
        .rotationEffect(.degrees(player == .a ? -3 : 3))
    }

    @ViewBuilder private var stationery: some View {
        let panel = RoundedRectangle(cornerRadius: 22)
        switch card.episode {
        case .quick:
            Color.periwinkle
            ZStack {
                ForEach(0..<16) { index in
                    Rectangle().fill(Color.grape.opacity(0.19)).frame(width: 19, height: 820)
                        .rotationEffect(.degrees(Double(index) * 11.25))
                }
            }
            .frame(width: 360, height: 640)
            panel.fill(Color.paper)
                .overlay { panel.stroke(accent, lineWidth: 3) }
                .shadow(color: accent, radius: 0, x: 4, y: 5)
                .padding(22)
            HStack {
                star(angle: -15)
                Spacer()
                star(angle: 15)
            }
            .padding(.horizontal, 8)
            .offset(y: -243)

        case .snack:
            Color.butter
            Canvas { context, size in
                for offset in stride(from: CGFloat.zero, to: size.height, by: 38) {
                    let stripe = CGRect(x: 0, y: offset, width: size.height, height: 19)
                    context.fill(Path(stripe), with: .color(Color.orange.opacity(0.26)))
                    let column = CGRect(x: offset, y: 0, width: 19, height: size.height)
                    context.fill(Path(column), with: .color(Color.orange.opacity(0.26)))
                }
            }
            Rectangle().fill(Color.paper).padding(20)
            Rectangle().stroke(accent, style: StrokeStyle(lineWidth: 1.5, dash: [6, 5])).padding(28)
            ForEach([-1, 1], id: \.self) { side in
                Circle().fill(Color.apricot).frame(width: 26).offset(x: CGFloat(side) * 160, y: 139)
            }

        case .order:
            Color(hex: 0xD84E38)
            HStack(spacing: 13) {
                ForEach(0..<22) { _ in Rectangle().fill(Color.apricot).frame(width: 4) }
            }
            RoundedRectangle(cornerRadius: 64).fill(Color.paper).padding(23)
            ForEach([29, 33], id: \.self) { inset in
                RoundedRectangle(cornerRadius: 60).stroke(accent, lineWidth: 1.5).padding(CGFloat(inset))
            }

        case .style:
            Color(hex: 0xF9A8BC)
            Canvas { context, _ in
                for row in 0...24 {
                    for column in 0...14 {
                        let x = column * 28 + (row.isMultiple(of: 2) ? 0 : 14)
                        let dot = CGRect(x: x, y: row * 28, width: 9, height: 9)
                        context.fill(Path(ellipseIn: dot), with: .color(.peach))
                    }
                }
            }
            panel.fill(Color.paper)
                .overlay {
                    panel.inset(by: 7).stroke(accent, style: StrokeStyle(lineWidth: 2, dash: [5, 4]))
                }
                .padding(20)
            ForEach([-1, 1], id: \.self) { side in
                Rectangle().fill(Color.periwinkle).frame(width: 84, height: 24)
                    .rotationEffect(.degrees(-36))
                    .offset(x: CGFloat(side) * 139, y: CGFloat(side) * 278)
            }

        case .remix:
            Color(hex: 0xAFDED5)
            Rectangle().fill(Color.paper).padding(13)
            Rectangle().inset(by: 22).stroke(accent, style: StrokeStyle(lineWidth: 9, dash: [19, 27]))
            Rectangle().inset(by: 22).stroke(
                Color(hex: 0xDF6652), style: StrokeStyle(lineWidth: 9, dash: [19, 27], dashPhase: 23))
            Rectangle().stroke(accent, lineWidth: 1).padding(32)
        }
    }

    private func star(angle: Double) -> some View {
        Image(systemName: "star.fill")
            .font(.system(size: 40)).foregroundStyle(Color(hex: 0xFFCE44))
            .overlay { Image(systemName: "star").font(.system(size: 40)).foregroundStyle(accent) }
            .rotationEffect(.degrees(angle))
    }
}
