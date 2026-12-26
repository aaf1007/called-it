import DateGame
import SwiftUI

extension Episode {
    var artwork: ImageResource {
        switch self {
        case .quick: .television
        case .snack: .cart
        case .order: .bistro
        case .style: .fittingRoom
        case .remix: .photoStrip
        }
    }
}

struct Wordmark: View {
    var body: some View {
        Image(.logo).resizable().scaledToFit().frame(maxWidth: 229)
            .accessibilityLabel("Called It!").accessibilityAddTraits(.isHeader)
    }
}

struct Illustration: View {
    let artwork: ImageResource
    let width: CGFloat
    @Environment(\.shortScreen) private var shortScreen
    @Environment(\.dynamicTypeSize) private var typeSize

    init(_ artwork: ImageResource, width: CGFloat) {
        self.artwork = artwork
        self.width = width
    }

    private var displayWidth: CGFloat {
        if typeSize.isAccessibilitySize { return min(150, width) }
        return shortScreen ? width * 0.74 : width
    }

    var body: some View {
        Image(artwork)
            .resizable()
            .scaledToFit()
            .frame(maxWidth: displayWidth)
            .accessibilityHidden(true)
            .allowsHitTesting(false)
    }
}

// A swipe of marker follows the chosen text when it wraps or changes size.
struct Highlighter: Shape {
    func path(in rect: CGRect) -> Path {
        let w = rect.width
        let h = rect.height
        return Path { path in
            path.move(to: CGPoint(x: -4, y: 0.28 * h))
            path.addQuadCurve(
                to: CGPoint(x: w + 7, y: h * 0.12), control: CGPoint(x: w * 0.44, y: h * 0.14))
            path.addLine(to: CGPoint(x: w + 4, y: 0.56 * h))
            path.addLine(to: CGPoint(x: w + 8, y: 0.9 * h))
            path.addQuadCurve(
                to: CGPoint(x: -8, y: h), control: CGPoint(x: w * 0.44, y: h * 0.86))
            path.closeSubpath()
        }
    }
}

struct PencilCheck: Shape {
    func path(in rect: CGRect) -> Path {
        let w = rect.width
        let h = rect.height
        return Path { path in
            path.move(to: CGPoint(x: w * 0.05, y: h * 0.48))
            path.addQuadCurve(
                to: CGPoint(x: w * 0.38, y: h * 0.88), control: CGPoint(x: w * 0.16, y: h * 0.58))
            path.addQuadCurve(to: CGPoint(x: w, y: h * 0.01), control: CGPoint(x: w * 0.6, y: h * 0.44))
        }
    }
}

// Animate only the incoming artwork. Private choices are removed synchronously.
extension View {
    func stamp(tilt: Double = 6) -> some View {
        modifier(Stamp(tilt: tilt))
    }
}

private struct Stamp: ViewModifier {
    let tilt: Double
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var shown = false

    func body(content: Content) -> some View {
        content
            .scaleEffect(reduceMotion || shown ? 1 : 0.72)
            .rotationEffect(.degrees(reduceMotion || shown ? 0 : tilt))
            .onAppear {
                guard !reduceMotion else {
                    shown = true
                    return
                }
                withAnimation(.spring(duration: 0.35, bounce: 0.36)) { shown = true }
            }
    }
}
