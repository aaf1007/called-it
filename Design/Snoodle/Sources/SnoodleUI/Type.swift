import CoreText
import SwiftUI

extension Color {
    init(snoodle rgb: UInt32) {
        self.init(
            .sRGB,
            red: Double((rgb >> 16) & 255) / 255,
            green: Double((rgb >> 8) & 255) / 255,
            blue: Double(rgb & 255) / 255
        )
    }
}

public struct SnoodleTextStyle: Sendable {
    public let family: String
    public let size: CGFloat
    public let weight: Int
    /// Reference line height as a multiple of the type size.
    public let line: CGFloat
    public let tracking: CGFloat

    // Use the packaged faces directly. No app-wide registration or Info.plist changes.
    @MainActor private static let faces: [String: CTFont] = {
        var loaded: [String: CTFont] = [:]
        for family in ["fredoka", "nunito"] {
            guard let url = Bundle.module.url(forResource: family, withExtension: "ttf"),
                let provider = CGDataProvider(url: url as CFURL),
                let face = CGFont(provider)
            else { continue }
            loaded[family] = CTFontCreateWithGraphicsFont(face, 16, nil, nil)
        }
        return loaded
    }()

    @MainActor func face(at points: CGFloat) -> CTFont? {
        guard let font = Self.faces[family] else { return nil }
        let weightAxis = NSNumber(value: 0x7767_6874)  // OpenType wght
        let attributes = [kCTFontVariationAttribute: [weightAxis: weight]] as CFDictionary
        let descriptor = CTFontDescriptorCreateWithAttributes(attributes)
        return CTFontCreateCopyWithAttributes(font, points, nil, descriptor)
    }
}

private struct SnoodleType: ViewModifier {
    let style: SnoodleTextStyle
    @ScaledMetric private var points: CGFloat

    init(_ style: SnoodleTextStyle) {
        self.style = style
        _points = ScaledMetric(wrappedValue: style.size, relativeTo: .body)
    }

    func body(content: Content) -> some View {
        let face = style.face(at: points).map { Font($0) }
        content
            .font(face ?? .system(size: points, weight: .bold, design: .rounded))
            .tracking(style.tracking * points / style.size)
    }
}

extension View {
    public func snoodleType(_ style: SnoodleTextStyle) -> some View {
        modifier(SnoodleType(style))
    }
}
