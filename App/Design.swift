import DateGame
import SwiftUI

extension Color {
    init(hex: UInt32) {
        self.init(
            red: Double(hex >> 16) / 255, green: Double((hex >> 8) & 255) / 255,
            blue: Double(hex & 255) / 255)
    }

    static let ink = Color(hex: 0x292323)
    static let mutedInk = Color(hex: 0x625B55)
    static let paper = Color(hex: 0xFFFDF7)
    static let grape = Color(hex: 0x372378)
    static let toffee = Color(hex: 0x8B291B)
    static let periwinkle = Color(hex: 0xD0CAFF)
    static let apricot = Color(hex: 0xFFD38B)
    static let peach = Color(hex: 0xFFE6E1)
    static let butter = Color(hex: 0xFFECA9)
    static let rule = Color.ink.opacity(0.18)
}

extension Player {
    var tint: Color { self == .a ? .periwinkle : .apricot }
    var accent: Color { self == .a ? .grape : .toffee }
    var portrait: ImageResource { self == .a ? .dog : .cat }
    var hello: ImageResource { self == .a ? .dogHello : .catHello }
    var phone: ImageResource { self == .a ? .dogPhone : .catPhone }
}

extension EnvironmentValues {
    @Entry var shortScreen = false
}

struct Screen<Content: View>: View {
    var background: Color = .paper
    var spacing: CGFloat = 16
    var onBackgroundTap: (() -> Void)?
    @ViewBuilder var content: () -> Content

    var body: some View {
        GeometryReader { geometry in
            let short = geometry.size.height < 670
            ScrollView {
                VStack(spacing: short ? min(spacing, 8) : spacing) { content() }
                    .environment(\.shortScreen, short)
                    .frame(maxWidth: 490)
                    .padding(.horizontal, short ? 20 : 25)
                    .padding(.top, 8)
                    .padding(.bottom, short ? 9 : 16)
                    .frame(maxWidth: .infinity, minHeight: geometry.size.height)
                    .background {
                        if let onBackgroundTap {
                            Color.clear.contentShape(Rectangle()).onTapGesture(perform: onBackgroundTap)
                        }
                    }
            }
            .scrollBounceBehavior(.basedOnSize)
            .scrollDismissesKeyboard(.interactively)
            .clipped()
        }
        .background(background.ignoresSafeArea())
    }
}

struct PressStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label.opacity(configuration.isPressed ? 0.78 : 1)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.978 : 1)
            .animation(reduceMotion ? nil : .smooth(duration: 0.16), value: configuration.isPressed)
    }
}

extension View {
    func titleStyle(_ style: Font.TextStyle = .largeTitle, align: TextAlignment = .center) -> some View {
        font(.system(style, design: .rounded, weight: .heavy))
            .tracking(-0.85)
            .multilineTextAlignment(align)
            .fixedSize(horizontal: false, vertical: true)
            .accessibilityAddTraits(.isHeader)
    }

    func detail(_ style: Font.TextStyle = .body, align: TextAlignment = .center) -> some View {
        font(.system(style, weight: .medium))
            .multilineTextAlignment(align)
            .lineSpacing(2)
            .foregroundStyle(Color.mutedInk)
            .fixedSize(horizontal: false, vertical: true)
    }
}

struct ActionButton: View {
    let title: String
    let icon: String?
    let primary: Bool
    let action: () -> Void
    @Environment(\.isEnabled) private var enabled
    @Environment(\.dynamicTypeSize) private var typeSize

    init(_ title: String, _ icon: String? = nil, primary: Bool = true, action: @escaping () -> Void) {
        self.title = title
        self.icon = icon
        self.primary = primary
        self.action = action
    }

    var body: some View {
        Button(action: action) {
            HStack(spacing: 10) {
                Text(title).multilineTextAlignment(.center)
                if let icon, !typeSize.isAccessibilitySize {
                    Image(systemName: icon).font(.body.weight(.semibold)).accessibilityHidden(true)
                }
            }
            .font(.system(.headline, weight: .bold))
            .padding(.horizontal, 15)
            .padding(.vertical, 14)
            .frame(maxWidth: .infinity, minHeight: 56)
            .foregroundStyle(primary && enabled ? Color.paper : Color.ink)
            .background {
                if primary {
                    RoundedRectangle(cornerRadius: 28).fill(enabled ? Color.ink : Color.ink.opacity(0.12))
                } else {
                    RoundedRectangle(cornerRadius: 28).strokeBorder(Color.ink.opacity(0.45), lineWidth: 1.3)
                }
            }
            .contentShape(RoundedRectangle(cornerRadius: 28))
        }
        .accessibilityLabel(title)
    }
}

struct IconButton: View {
    let label: String
    let symbol: String
    let action: () -> Void
    init(_ label: String, _ symbol: String, action: @escaping () -> Void) {
        self.label = label
        self.symbol = symbol
        self.action = action
    }

    var body: some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.system(size: 20, weight: .semibold, design: .rounded))
                .frame(width: 44, height: 44)
                .contentShape(Rectangle())
        }
        .accessibilityLabel(label)
    }
}

struct TextLink: View {
    let title: String
    let action: () -> Void
    init(_ title: String, action: @escaping () -> Void) {
        self.title = title
        self.action = action
    }

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.subheadline.weight(.semibold))
                .frame(minWidth: 140, minHeight: 44)
                .contentShape(Rectangle())
        }
    }
}

struct PlayerPortrait: View {
    let player: Player
    var size: CGFloat = 52
    var body: some View {
        Image(player.portrait).resizable().scaledToFit()
            .frame(width: size, height: size * 0.82)
            .accessibilityHidden(true)
    }
}

struct Rule: View {
    var body: some View {
        Rectangle().fill(Color.rule).frame(height: 1).accessibilityHidden(true)
    }
}
