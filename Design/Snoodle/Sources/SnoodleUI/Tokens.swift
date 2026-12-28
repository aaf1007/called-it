// Edit tokens.json and run node build.mjs to refresh this file.
import SwiftUI

public enum Snoodle {
    public enum Activity: String, CaseIterable, Sendable {
        case question, note, game, done
        public var palette: Palette {
            switch self {
            case .question: Palette(
                surface: Color(snoodle: 0xe2f4ff),
                edge: Color(snoodle: 0xc4e7ff),
                action: Color(snoodle: 0x149ff3),
                lip: Color(snoodle: 0x0d7bca),
                caption: Color(snoodle: 0x187db9),
                strongAction: Color(snoodle: 0x08679d),
                strongLip: Color(snoodle: 0x064571),
                strongCaption: Color(snoodle: 0x095684)
            )
            case .note: Palette(
                surface: Color(snoodle: 0xfff1d6),
                edge: Color(snoodle: 0xffdfac),
                action: Color(snoodle: 0xff9042),
                lip: Color(snoodle: 0xe56a26),
                caption: Color(snoodle: 0xad531c),
                strongAction: Color(snoodle: 0xa3440e),
                strongLip: Color(snoodle: 0x7a2f0b),
                strongCaption: Color(snoodle: 0x863608)
            )
            case .game: Palette(
                surface: Color(snoodle: 0xeee9ff),
                edge: Color(snoodle: 0xdfd6ff),
                action: Color(snoodle: 0x8f70f6),
                lip: Color(snoodle: 0x6a49ce),
                caption: Color(snoodle: 0x7852c7),
                strongAction: Color(snoodle: 0x6642be),
                strongLip: Color(snoodle: 0x48269a),
                strongCaption: Color(snoodle: 0x53359b)
            )
            case .done: Palette(
                surface: Color(snoodle: 0xe0f8e9),
                edge: Color(snoodle: 0xc5edd8),
                action: Color(snoodle: 0x28ba79),
                lip: Color(snoodle: 0x17975a),
                caption: Color(snoodle: 0x1b8954),
                strongAction: Color(snoodle: 0x10734b),
                strongLip: Color(snoodle: 0x085235),
                strongCaption: Color(snoodle: 0x0a5d3b)
            )
            }
        }
    }

    public struct Palette: Sendable {
        public let surface: Color
        public let edge: Color
        public let action: Color
        public let lip: Color
        public let caption: Color
        public let strongAction: Color
        public let strongLip: Color
        public let strongCaption: Color
    }

    public enum Colors {
        public static let paper = Color(snoodle: 0xffffff)
        public static let ink = Color(snoodle: 0x293243)
        public static let secondary = Color(snoodle: 0x70798a)
        public static let line = Color(snoodle: 0xe8ebef)
        public static let wordmark = Color(snoodle: 0xeb5a34)
        public static let sky = Color(snoodle: 0x189ef6)
        public static let deep = Color(snoodle: 0x1382d1)
        public static let streak = Color(snoodle: 0xbc560d)
        public static let heart = Color(snoodle: 0xff526d)
        public static let heartText = Color(snoodle: 0xce315a)
        public static let wall = Color(snoodle: 0xffefcf)
        public static let strongStreak = Color(snoodle: 0x914006)
        public static let strongHeart = Color(snoodle: 0xac1d45)
        public static let track = Color(snoodle: 0xe9edf1)
        public static let progress = Color(snoodle: 0x57cc79)
        public static let progressEdge = Color(snoodle: 0x20b278)
        public static let disabledEdge = Color(snoodle: 0xdbe0e6)
        public static let disabledText = Color(snoodle: 0x8191a0)
        public static let pick = Color(snoodle: 0xe1f4ff)
        public static let pickEdge = Color(snoodle: 0x54bdfa)
        public static let pickText = Color(snoodle: 0x097ec0)
        public static let activeTab = Color(snoodle: 0xe3f5ff)
        public static let activeEdge = Color(snoodle: 0xb6e8ff)
        public static let activeText = Color(snoodle: 0x117cbb)
        public static let strongText = Color(snoodle: 0x475467)
        public static let strongEdge = Color(snoodle: 0x536781)
        public static let focus = Color(snoodle: 0x154a86)
    }

    public enum Layout {
        public static let pageWidth: CGFloat = 390
        public static let pageHeight: CGFloat = 844
        public static let sceneHeight: CGFloat = 320
        public static let sheetTop: CGFloat = 292
        public static let gutter: CGFloat = 20
        public static let barHeight: CGFloat = 92
        public static let target: CGFloat = 44
        public static let stroke: CGFloat = 2
        public static let sheetRadius: CGFloat = 30
        public static let cardRadius: CGFloat = 23
        public static let rowRadius: CGFloat = 21
        public static let tileRadius: CGFloat = 16
        public static let buttonRadius: CGFloat = 15
        public static let buttonHeight: CGFloat = 50
        public static let shortButton: CGFloat = 46
        public static let buttonLip: CGFloat = 5
        public static let press: CGFloat = 4
        public static let cardLip: CGFloat = 3
        public static let cardMin: CGFloat = 171
        public static let cardInset: CGFloat = 16
        public static let promptMin: CGFloat = 75
        public static let heroIcon: CGFloat = 69
        public static let rowMin: CGFloat = 77
        public static let tile: CGFloat = 50
        public static let rowIcon: CGFloat = 37
        public static let navIcon: CGFloat = 32
        public static let trackHeight: CGFloat = 11
        public static let trackGap: CGFloat = 4
        public static let choiceMin: CGFloat = 135
        public static let choiceRadius: CGFloat = 22
    }

    public enum Space {
        public static let tiny: CGFloat = 4
        public static let small: CGFloat = 8
        public static let compact: CGFloat = 12
        public static let regular: CGFloat = 16
        public static let page: CGFloat = 20
        public static let section: CGFloat = 24
        public static let large: CGFloat = 32
    }

    public enum Motion {
        public static let press: TimeInterval = 0.1
        public static let rowPress: TimeInterval = 0.12
        public static let toast: TimeInterval = 0.18
        public static let pulse: TimeInterval = 0.36
        public static let rise: TimeInterval = 0.37
        public static let burst: TimeInterval = 0.44
        public static let float: TimeInterval = 1.5
        public static let bob: TimeInterval = 2.4
        public static let blink: TimeInterval = 4.2
        public static let cloud: TimeInterval = 18
    }

    public enum Typography {
        public static let wordmark = SnoodleTextStyle(family: "fredoka", size: 35, weight: 656, line: 1, tracking: -1.15)
        public static let title = SnoodleTextStyle(family: "fredoka", size: 28, weight: 630, line: 1.1, tracking: -0.6)
        public static let prompt = SnoodleTextStyle(family: "nunito", size: 22.5, weight: 920, line: 1.1, tracking: -0.68)
        public static let row = SnoodleTextStyle(family: "nunito", size: 18, weight: 920, line: 1.23, tracking: -0.35)
        public static let body = SnoodleTextStyle(family: "nunito", size: 17, weight: 800, line: 1.23, tracking: -0.25)
        public static let detail = SnoodleTextStyle(family: "nunito", size: 14.5, weight: 750, line: 1.23, tracking: -0.16)
        public static let caption = SnoodleTextStyle(family: "nunito", size: 14, weight: 900, line: 1.23, tracking: 0)
        public static let action = SnoodleTextStyle(family: "nunito", size: 16, weight: 955, line: 1.23, tracking: 0.78)
        public static let tab = SnoodleTextStyle(family: "nunito", size: 12, weight: 825, line: 1.23, tracking: -0.1)
    }

}
