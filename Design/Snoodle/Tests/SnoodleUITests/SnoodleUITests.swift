import CoreText
import SwiftUI
import Testing

@testable import SnoodleUI

@Test(arguments: [
    Snoodle.Typography.wordmark, Snoodle.Typography.title, Snoodle.Typography.prompt, Snoodle.Typography.row,
    Snoodle.Typography.body, Snoodle.Typography.detail, Snoodle.Typography.caption, Snoodle.Typography.action,
    Snoodle.Typography.tab,
])
@MainActor func bundledVariableFonts(_ style: SnoodleTextStyle) throws {
    let font = try #require(style.face(at: style.size))
    let family = CTFontCopyFamilyName(font) as String
    #expect(family.lowercased().split(separator: " ").first.map(String.init) == style.family)
    #expect(CTFontGetSize(font) == style.size)
    let axes = try #require(CTFontCopyVariation(font) as? [Int: Double])
    let weight = try #require(axes[0x7767_6874])
    #expect(abs(weight - Double(style.weight)) < 1)
}

@MainActor @Test(arguments: [-1, 0, 1, 2, 3, 4])
func progressStaysWithinTheTrack(_ count: Int) {
    let track = SnoodleProgress(completed: count, label: "Today’s mix")
    #expect(track.completed == min(3, max(0, count)))
}

@MainActor @Test(arguments: Snoodle.Activity.allCases)
func cardRendersAtNarrowWidth(_ kind: Snoodle.Activity) {
    let card = SnoodleActivityCard(
        kind, caption: "Mia answered", title: "Where should we sneak off to?",
        button: "Answer", perform: {}
    ) { Color.clear }.frame(width: 280)
    let regular = ImageRenderer(content: card).cgImage
    let large = ImageRenderer(content: card.dynamicTypeSize(.accessibility3)).cgImage
    #expect(regular?.width == 280)
    #expect(large?.width == 280)
    // The accessibility layout drops the decorative image to free up space for text.
    for bitmap in [regular, large] {
        #expect((bitmap?.height ?? 0) >= Int(Snoodle.Layout.cardMin))
    }
}
