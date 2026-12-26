import Foundation

extension Print {
    func television() {
        // The two players lean out of an old tabletop game show set.
        oval(152, 210, 104, 8, 0xA49CE6)
        place(129, 128, turn: -4.4) {
            line("M -16 -65 L -57 -109 M -17 -67 L 42 -116", 4.6)
            oval(-58, -109, 6, 6.5, red, 3.5)
            oval(42, -115, 6, 6, red, 3.5)
            shape("M -38 -57 Q -34 -82 -16 -82 Q 6 -82 9 -59 Z", ink, 3.6)
            shape("M -91 55 L -88 76 Q -86 81 -73 78 L -65 60 M 65 61 L 72 77 Q 78 80 88 76 L 88 56", ink, 4)
            shape(
                """
                M 63 -65 Q 104 -64 109 -51 C 115 -36 114 27 109 48
                Q 106 62 84 65 L 45 65 Z
                """, 0xC06A2A, 4)
            shape(
                """
                M -89 -64 Q -39 -70 74 -65 C 95 -64 98 -57 99 -29
                Q 101 10 97 48 Q 96 65 79 66 Q 4 70 -86 64
                C -108 63 -108 55 -109 24 Q -112 -11 -108 -46 Q -106 -63 -89 -64 Z
                """, gold, 4.6)
            line("M -70 -58 Q -33 -61 2 -59", 3, cream)
            let screen = """
                M -76 -49 C -41 -53 -5 -52 36 -49 Q 52 -48 54 -34
                C 58 -14 58 31 51 42 C 46 52 -24 53 -71 48
                Q -92 48 -94 35 C -98 14 -98 -25 -92 -38 Q -90 -47 -76 -49 Z
                """
            shape(screen, blue, 4)
            clip(screen) {
                fill("M -100 -12 L 65 -45 L 64 -13 L -98 24 Z M -90 33 L 67 -3 L 61 6 L -99 46 Z", 0x666CEA)
                shape("M -92 61 Q -96 16 -55 18 Q -31 17 -21 38 Q -10 10 24 11 Q 56 14 56 63 Z", cream)
                fill("M -17 38 L 46 9 L 65 60 L -18 61 Z", tangerine)
                place(-52, 31, 0.77, flip: true) { neckerchief(.dog) }
                place(26, 32, 0.86) { neckerchief(.cat) }
            }
            line(screen, 3.8)
            place(-60, -2, 0.91, turn: -12) { face(.dog, .happy, gaze: 0.65) }
            place(17, -6, 0.88, turn: 10) { face(.cat, .wink, gaze: -0.7) }
            place(-73, 44, 0.86, turn: -15) { paw(.dog) }
            place(-36, 49, 0.78, turn: 4) { paw(.dog) }
            place(3, 47, 0.84, turn: -5) { paw(.cat) }
            place(37, 44, 0.88, turn: 4) { paw(.cat) }
            for y: CGFloat in [-33, -1] {
                oval(78, y + 2, 12, 12, ink)
                oval(77, y, 12, 12, cream, 3)
                place(77, y, turn: y < -8 ? 28 : -28) { line("M -7 0 L 7 0", 4.2) }
            }
            for y: CGFloat in [25, 34, 43] {
                place(76, y) { line("M -9 0 L 9 0", 3.6) }
            }
            line("M 122 -12 L 136 -17 M 121 -27 L 141 -42 M 116 -40 L 126 -54", 4.1)
        }
        place(243, 24, 0.84, turn: 13) { star(cream) }
        place(26, 39, 0.78, turn: -12) { star() }
        line("M 13 61 L 20 70 M 5 76 L 17 82", 4)
    }

    func baguette() {
        shape("M -10 39 C -18 0 -21 -50 0 -51 C 20 -53 15 7 11 40 Z", 0xE69337, 3.3)
        fill(
            "M -8 -30 Q -5 -43 8 -39 Q 6 -32 -8 -30 Z M -8 -13 Q -5 -24 9 -23 Q 6 -16 -8 -13 Z M -8 4 Q -4 -6 7 -6 Q 6 1 -8 4 Z",
            0xFFDB84)
    }

    func juice() {
        shape("M -13 22 L -14 -12 L -8 -26 L 8 -26 L 14 -12 L 14 22 Z", cream, 3.4)
        line("M -13 -12 L 14 -12 M -7 -24 L 0 -12 L 0 20", 2.4)
        fill("M 2 2 L 12 -3 L 12 11 L 2 16 Z M -12 -2 L -1 1 L -1 16 L -12 11 Z", red)
        line("M -7 -29 L 8 -29", 5)
    }

    func shoppingCart() {
        oval(144, 209, 115, 7, 0xEAA65F)
        line("M 15 156 L 43 154 M 6 169 L 34 167 M 21 178 L 31 177", 3.8)
        // White pup running flat out, with both feet off the ground.
        place(78, 139, turn: 20) {
            shape("M -29 4 C -71 16 -63 -13 -56 -9 Q -45 -2 -31 -14 Z", cream, 3.4)
            shape(
                """
                M -32 0 Q -56 13 -49 32 Q -42 45 -30 33 L -16 21 L 5 21 Q 37 47 42 26
                Q 44 16 26 6 C 33 -29 7 -44 -13 -34 Q -35 -28 -32 0 Z
                """, cream, 4)
            line("M -16 21 L -11 16 M 5 21 L 3 17 M -27 1 Q -23 -3 -21 -4", 2.6)
        }
        place(81, 109, 0.87, turn: 5) { neckerchief(.dog) }
        shape("M 87 111 Q 109 87 129 104 Q 144 117 119 123 L 102 128", cream, 3.5)
        place(69, 73, 0.92, turn: -8) { face(.dog, .grin, gaze: 1.3) }
        line("M 22 42 L 15 34 M 34 36 L 30 22", 4)
        place(114, 116, turn: -7) {
            place(132, -29, 1.10, turn: 19) { baguette() }
            place(110, -23, 1.12, turn: -4) { juice() }
            shape("M 30 11 Q 27 -38 71 -39 Q 109 -41 105 13 Z", tangerine, 3.6)
            place(65, -17, 0.8, turn: -5) { neckerchief(.cat) }
            place(65, -51, 0.89, turn: 9) { face(.cat, .happy, gaze: -0.2) }
            place(27, -14, 0.82, turn: 33) {
                shape("M -17 15 Q -30 -18 -9 -18 L 1 -16 C 22 -26 26 0 16 14 Z", red, 3.5)
                line("M -3 -16 Q -8 -25 -5 -31", 3.7)
                shape("M -3 -21 Q 0 -34 14 -31 Q 12 -20 -3 -21 Z", mint, 2.6)
            }
            line("M -13 -14 L 4 -14 Q 12 -14 14 -5 L 34 64 Q 35 70 41 70 L 127 70", 8.6)
            line("M -13 -14 L 3 -14 Q 12 -14 14 -5 L 34 64 Q 35 70 41 70 L 127 70", 2.3, cream)
            line("M -24 -14 L 0 -14", 13.5)
            line("M -23 -14 L -1 -14", 7, blue)
            shape("M 14 -2 L 149 -2 L 134 47 Q 131 53 123 53 L 31 53 Z", sky, 4)
            line(
                "M 25 19 L 139 18 M 30 36 L 135 36 M 40 5 L 49 52 M 59 7 L 64 52 M 82 8 L 83 51 M 105 6 L 101 51 M 127 5 L 117 52",
                2.9, navy)
            shape("M 12 -5 L 151 -5 L 150 6 L 15 6 Z", blue, 3.4)
            place(83, 29, 0.95) { heart() }
            place(-3, -13, 0.83, turn: -14) { paw(.dog) }
            place(57, -3, 0.81, turn: -16) { paw(.cat) }
            place(87, -3, 0.8, turn: -8) { paw(.cat) }
            for x: CGFloat in [45, 120] {
                line("M \(x) 71 L \(x-3) 81", 8)
                oval(x - 4, 85, 12, 12)
                oval(x - 4, 85, 5, 5, cream)
            }
        }
        line("M 264 157 L 279 152 M 254 170 L 270 168", 3.7)
        place(105, 19, 0.79, turn: -18) { heart() }
    }
}
