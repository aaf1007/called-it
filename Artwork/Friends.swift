import Foundation

enum Friend { case dog, cat }
enum Mood { case curious, grin, wow, asleep, wink, happy, puzzled, peeking }

extension Print {
    // Draw around the midpoint of the eyes so expressions can be shared between poses.
    func face(_ friend: Friend, _ mood: Mood = .curious, gaze: CGFloat = 0) {
        switch friend {
        case .dog:
            shape("M -39 -19 C -57 -21 -67 3 -61 11 Q -56 17 -44 12 L -23 -5 Z", ink)
            shape(
                """
                M -45 -6 C -45 -22 -34 -38 -14 -41 Q -22 -51 -6 -45
                C -8 -53 4 -47 7 -43 Q 16 -47 15 -40
                C 38 -37 44 -23 47 -6 C 62 17 43 34 19 36
                C 3 39 -29 38 -40 30 Q -59 19 -45 -6 Z
                """, cream, 3.5)
            shape("M -31 -36 C -42 -45 -67 -19 -66 -5 C -65 5 -54 8 -46 -3 Q -23 -29 -31 -36 Z", ink, 2.8)
            shape(
                """
                M 28 -34 Q 32 -40 43 -34 C 67 -24 68 4 58 10
                C 51 16 41 11 38 -1 C 35 -11 37 -23 28 -34 Z
                """, ink, 3)
            line("M 56 -12 Q 58 -8 57 -3 M -58 -11 L -55 -16", 2.2, 0x625758)
        case .cat:
            let contour = """
                M -48 -9 Q -54 -54 -45 -55 Q -36 -56 -17 -38
                Q 0 -42 16 -39 C 27 -50 42 -59 45 -53 Q 49 -44 47 -12
                C 64 19 43 35 14 37 C -30 42 -66 31 -48 -9 Z
                """
            fill(contour, tangerine)
            clip(contour) {
                fill(
                    "M -6 -43 Q -2 -7 4 -43 Z M -19 -40 Q -10 -14 -11 -44 Z M 11 -43 Q 11 -14 18 -42 Z",
                    stripe)
                fill(
                    "M -55 -3 Q -26 2 -54 4 Z M -57 7 Q -34 10 -53 14 Z M 52 -5 Q 31 1 56 3 Z M 52 6 Q 30 8 58 13 Z",
                    stripe)
                fill(
                    """
                    M -43 35 C -34 12 -19 22 -14 10 C -10 0 -1 -2 5 2
                    Q 9 3 14 10 C 22 21 38 16 43 34 L 15 46 L -33 49 Z
                    """, 0xFFF0D3)
            }
            line(contour, 3.5)
            fill(
                "M -42 -29 Q -45 -47 -42 -46 Q -39 -47 -28 -35 Z M 27 -34 Q 41 -49 40 -45 L 40 -27 Z",
                0xF37F55)
            line("M -44 10 L -59 6 M -44 16 L -57 19 M 43 10 L 57 6 M 44 16 L 56 18", 2.6)
        }
        place(gaze * 4.5, 0) {
            oval(-26, 10, 7, 4.7, rose)
            oval(26, 10, 7.6, 4.4, rose)
            for side: CGFloat in [-1, 1] {
                place(16 * side, 0, flip: side > 0) {
                    switch mood {
                    case .happy:
                        line("M -5 1 Q -1 -8 4 0", 3.6)
                    case .asleep:
                        line("M -5 0 Q 0 5 5 0", 3.2)
                    case .grin,
                        .wink where side > 0:
                        line("M -5 -4 L 2 0 L -5 2", 3.1)
                    case .puzzled where side < 0:
                        oval(0, 0, 1.9, 2.4)
                        line("M -5 -10 Q 0 -13 5 -8", 2.6)
                    case .wow:
                        oval(0, -1, 6.8, 8.5, cream, 2.5)
                        oval(-0.3, -1, 2.4, 3.5)
                    case .peeking where side < 0:
                        line("M -6 0 Q -1 4 5 0", 3.3)
                    default:
                        oval(0, -0.5, 3.3, 4.8)
                    }
                }
            }
            if friend == .dog {
                fill("M -7 4 C -9 -2 8 -2 7 4 C 6 12 -5 12 -7 4 Z")
            } else {
                fill("M -4.2 4 C -4.8 1.3 5 1 4.4 4 Q 1 11 -4.2 4 Z")
            }
            switch mood {
            case .puzzled, .wow:
                oval(0, 17, 3.2, 4.3)
            case .grin, .happy, .wink:
                shape("M -9 12 Q 0 16 10 11 Q 9 25 1 25 Q -6 25 -9 12 Z", ink, 2)
                fill("M -4 21 Q -2 16 6 19 Q 2 27 -4 21 Z", rose)
            default:
                line("M 0 8 L 0 12 M -10 11 Q -6 17 0 12 Q 6 17 10 10", 2.55)
            }
        }
    }

    func paw(_ friend: Friend) {
        shape(
            "M -12 5 C -18 -6 -6 -15 5 -11 C 17 -8 17 5 8 10 Q -7 16 -12 5 Z",
            friend == .dog ? cream : tangerine, 3.25)
        line("M -4 7 L -4 11 M 3 7 L 3 11", 2.15)
    }

    func heart() {
        shape("M 1 15 C -34 -2 -12 -25 -1 -10 C 12 -29 28 -4 1 15 Z", red, 2.6)
    }

    func star(_ color: Paint = gold) {
        shape("M -1 -17 L 5 -6 L 17 -5 L 8 4 L 11 17 L -1 11 L -12 16 L -10 4 L -18 -5 L -6 -7 Z", color, 2.8)
    }

    func neckerchief(_ friend: Friend) {
        let color = friend == .dog ? red : blue
        shape("M -26 -12 Q -55 -15 -62 -4 Q -51 2 -39 0 Q -44 5 -44 12 Q -31 11 -24 -3 Z", color, 3.2)
        shape("M -31 -12 Q -1 0 29 -11 Q 34 -4 27 0 L 6 15 Q 2 18 -1 16 L -29 0 Q -35 -3 -31 -12 Z", color, 3)
        oval(4, 6, 2.1, 2.1, cream)
        oval(-10, 1, 1.9, 1.9, cream)
        oval(18, 0, 2, 2, cream)
    }
}
