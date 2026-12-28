import SwiftUI

private typealias Layout = Snoodle.Layout
private typealias Ink = Snoodle.Colors
private typealias TypeStyle = Snoodle.Typography

public struct SnoodleButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var enabled
    @Environment(\.colorSchemeContrast) private var contrast
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    private let palette: Snoodle.Palette
    private let height: CGFloat

    public init(_ activity: Snoodle.Activity, compact: Bool = false) {
        palette = activity.palette
        height = compact ? Layout.shortButton : Layout.buttonHeight
    }

    public func makeBody(configuration: Configuration) -> some View {
        let pressed = enabled && configuration.isPressed
        let strong = contrast == .increased
        let action = strong ? palette.strongAction : palette.action
        let lip = strong ? palette.strongLip : palette.lip
        let shape = RoundedRectangle(cornerRadius: Layout.buttonRadius, style: .continuous)
        configuration.label
            .textCase(.uppercase)
            .snoodleType(TypeStyle.action)
            .multilineTextAlignment(.center)
            .foregroundStyle(enabled ? Ink.paper : (strong ? Ink.strongText : Ink.disabledText))
            .padding(.horizontal, Snoodle.Space.compact)
            .padding(.vertical, Snoodle.Space.small)
            .frame(maxWidth: .infinity, minHeight: height)
            .background(shape.fill(enabled ? action : Ink.track))
            .background(
                shape.fill(enabled ? lip : Ink.disabledEdge)
                    .offset(y: Layout.buttonLip - (pressed ? Layout.press : 0))
            )
            .contentShape(shape)
            .offset(y: pressed && !reduceMotion ? Layout.press : 0)
            .padding(.bottom, Layout.buttonLip)
            .animation(reduceMotion ? nil : .easeOut(duration: Snoodle.Motion.press), value: pressed)
    }
}

public struct SnoodleActivityCard<Artwork: View>: View {
    @Environment(\.colorSchemeContrast) private var contrast
    @Environment(\.dynamicTypeSize) private var typeSize
    private let activity: Snoodle.Activity
    private let caption: String
    private let title: String
    private let button: String
    private let perform: () -> Void
    private let artwork: Artwork

    public init(
        _ activity: Snoodle.Activity, caption: String, title: String, button: String,
        perform: @escaping () -> Void, @ViewBuilder artwork: () -> Artwork
    ) {
        self.activity = activity
        self.caption = caption
        self.title = title
        self.button = button
        self.perform = perform
        self.artwork = artwork()
    }

    public var body: some View {
        let palette = activity.palette
        let shape = RoundedRectangle(cornerRadius: Layout.cardRadius, style: .continuous)
        VStack(alignment: .leading, spacing: 11) {
            HStack(spacing: Snoodle.Space.small) {
                VStack(alignment: .leading, spacing: Snoodle.Space.tiny) {
                    Text(caption)
                        .snoodleType(TypeStyle.caption)
                        .foregroundStyle(contrast == .increased ? palette.strongCaption : palette.caption)
                    Text(title)
                        .snoodleType(TypeStyle.prompt)
                        .foregroundStyle(Ink.ink)
                }
                .fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: 0)
                if !typeSize.isAccessibilitySize {
                    artwork.frame(width: Layout.heroIcon, height: Layout.heroIcon)
                        .accessibilityHidden(true)
                }
            }
            .frame(minHeight: Layout.promptMin)
            Button(action: perform) { Text(button) }
                .buttonStyle(SnoodleButtonStyle(activity, compact: true))
        }
        .padding(Layout.cardInset + Layout.stroke)
        .frame(maxWidth: .infinity, minHeight: Layout.cardMin)
        .background(shape.fill(palette.surface))
        .overlay(shape.strokeBorder(palette.edge, lineWidth: Layout.stroke))
        .background(shape.fill(palette.edge).offset(y: Layout.cardLip))
        .padding(.bottom, Layout.cardLip)
    }
}

public struct SnoodleProgress: View {
    @Environment(\.colorSchemeContrast) private var contrast
    let completed: Int
    let total: Int
    private let label: String

    public init(completed: Int, total: Int = 3, label: String) {
        self.total = max(1, total)
        self.completed = min(max(0, completed), self.total)
        self.label = label
    }

    public var body: some View {
        let palette = Snoodle.Activity.done.palette
        let strong = contrast == .increased
        HStack(spacing: Layout.trackGap) {
            ForEach(0..<total, id: \.self) { index in
                Capsule().fill(Ink.track).overlay {
                    if index < completed {
                        Capsule().fill(strong ? palette.strongLip : Ink.progressEdge)
                            .overlay(alignment: .top) {
                                Capsule().fill(strong ? palette.strongAction : Ink.progress)
                                    .padding(.bottom, 2.5)
                            }
                    }
                }
            }
        }
        .frame(height: Layout.trackHeight)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(label))
        .accessibilityValue(Text("\(completed) of \(total)"))
    }
}
