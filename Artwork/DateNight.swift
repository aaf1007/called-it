import Foundation

extension Print {
    // Both players are hiding behind the same menu at a little pavement café.
    func bistro() {
        oval(151, 207, 113, 8, 0xE59782)
        place(149, 78, turn: -3) {
            for x: CGFloat in [-111, 111] {
                place(x, 0) { line("M 0 -33 L 0 79", 7) }
            }
            let canopy = "M -100 -60 Q -4 -64 100 -60 L 126 -22 L -126 -22 Z"
            shape(canopy, cream, 3.8)
            clip(canopy) {
                for band in stride(from: -3, through: 3, by: 2) {
                    let top = band * 29
                    let bottom = band * 36
                    fill(
                        "M \(top - 15) -64 L \(top + 15) -64 L \(bottom + 18) -20 L \(bottom - 18) -20 Z", red
                    )
                }
            }
            for band in -3...3 {
                place(CGFloat(band * 36), -22) {
                    shape("M -18 0 L 18 0 C 21 29 -20 30 -18 0 Z", band.isMultiple(of: 2) ? cream : red, 3.4)
                }
            }
            line("M -101 -60 Q -4 -64 100 -60 L 126 -22 M -101 -60 L -126 -22", 3.7)
        }
        place(98, 113, 0.91, turn: -10) { face(.dog, .curious, gaze: 1) }
        place(198, 111, 0.9, turn: 9) { face(.cat, .happy, gaze: -1) }
        let cloth = "M 42 161 L 253 158 L 269 195 Q 152 203 25 197 Z"
        fill(cloth, cream)
        clip(cloth) {
            for col in 0..<10 {
                place(CGFloat(col * 26 + 30), 152, turn: -3) { line("M 0 -4 L 0 63", 12, 0xFF978B) }
            }
            line("M 10 181 L 281 179", 14, 0xFF8176)
        }
        line(cloth, 4.2)
        place(150, 162, turn: -3) {
            shape(
                "M -62 -22 Q -23 -28 0 -14 Q 19 -27 62 -23 L 50 22 Q 20 17 0 28 Q -23 18 -51 21 Z", mint, 3.8)
            line("M 0 -14 L 0 27", 3)
            place(-27, 0, 0.69, turn: 8) { heart() }
            line("M 13 -5 L 46 -9 M 14 3 L 39 0 M 14 11 L 31 8", 3.5, cream)
            place(-56, -2, 0.93, turn: -96) { paw(.dog) }
            place(56, -4, 0.93, turn: 86) { paw(.cat) }
        }
        place(49, 160, turn: 3) {
            shape("M -12 -9 C -34 -11 -34 11 -12 9 Z", cream, 3.4)
            shape("M -18 -12 L 19 -12 Q 18 18 0 18 Q -17 19 -18 -12 Z", gold, 3.6)
            oval(0, -12, 18, 5, 0xAC5138, 3)
            line("M -6 -24 Q -11 -31 -7 -36 M 6 -26 Q 1 -32 6 -36", 3.5)
        }
        place(245, 148, 0.78, turn: 7) {
            line("M 0 0 Q 2 -17 11 -28", 4)
            shape("M 3 -10 Q -14 -12 -13 -27 Q 1 -27 3 -10 Z", mint)
            place(11, -33, 0.91, turn: 10) { heart() }
            shape("M -10 -1 L 9 -1 L 10 10 Q 26 37 0 37 Q -25 37 -11 10 Z", sky, 4)
        }
        line("M 12 95 L 23 101 M 12 111 L 19 111 M 276 80 L 283 67 M 281 89 L 294 84", 3.9)
    }
}
extension Print {
    func fittingRoom() {
        oval(154, 207, 115, 9, 0x7AC6AC)
        place(93, 137, turn: -9) {
            shape(
                "M -29 -32 Q -54 -26 -64 12 L -37 22 L -33 56 Q 4 69 41 57 L 45 22 L 63 18 L 44 -19 Q 27 -35 -29 -32 Z",
                blue, 4)
            place(-50, 19, 0.98, turn: -14) { paw(.dog) }
            place(-3, 29, 0.92, turn: 8) { star() }
            line("M -34 50 Q -4 57 41 52 M -59 7 L -39 16", 4, cream)
            place(-1, -43, 0.97) { face(.dog, .wink, gaze: 0.3) }
            shape("M -42 -74 C -51 -119 34 -124 38 -68 L -32 -60 Z", rose, 3.6)
            place(0, -108, 0.8) { star(cream) }
            shape("M -46 -80 Q 1 -93 43 -77 Q 51 -67 44 -58 Q 9 -72 -48 -62 Q -52 -69 -46 -80 Z", red, 3.8)
            line("M -33 -76 L -34 -68 M -22 -78 L -23 -70 M 29 -76 L 29 -69 M 17 -78 L 17 -70", 3.3, rose)
        }
        place(206, 133, turn: 8) {
            let dress =
                "M -38 -28 C -52 -20 -55 5 -68 18 L -46 31 L -36 17 L -38 57 Q -3 69 37 60 L 36 20 L 52 37 L 70 20 Q 59 -25 32 -29 Z"
            fill(dress, cream)
            clip(dress) {
                for y in stride(from: -10, to: 68, by: 19) {
                    place(0, CGFloat(y), turn: -3) { line("M -82 -4 Q -26 7 77 -2", 10, red) }
                }
            }
            line(dress, 3.9)
            place(-61, 28, 0.98, turn: 29) { paw(.cat) }
            place(67, 27, 0.95, turn: -29) { paw(.cat) }
            place(-2, -46, 1.02) {
                face(.cat, .happy)
                for x: CGFloat in [-19, 19] {
                    place(x, -2) {
                        oval(0, 0, 16.6, 14.2, ink, 4.6, 0x663A83)
                        line("M -9 3 L 0 -7 M -3 7 L 5 -2", 3.4, lavender)
                    }
                }
                line("M -4 -3 Q 0 -5 4 -3 M 38 -7 L 50 -13 M -38 -7 L -49 -12", 4.2)
            }
            place(-3, -3, turn: -9) {
                shape("M -2 -4 L -20 -14 Q -30 -6 -22 14 L 0 5 L 21 14 Q 28 0 22 -13 L 2 -4 Z", gold, 3.4)
                oval(0, 0, 7, 8, honey, 3.4)
            }
        }
        place(18, 65, 0.79, turn: -11) { star(cream) }
        place(259, 24, 0.93, turn: 16) { star() }
        line("M 145 30 L 148 13 M 157 38 L 171 28 M 283 86 L 295 80 M 286 96 L 293 97", 4.6)
    }
}
extension Print {
    // Two instant prints held together by a strip of torn tape.
    func photoStrip() {
        oval(149, 207, 113, 7, 0x93B9D5)
        place(95, 115, turn: -12) {
            shape("M -71 -77 L 65 -76 L 69 86 L -67 84 Z", cream, 4)
            let skyFrame = "M -59 -64 L 54 -63 L 56 51 L -57 49 Z"
            fill(skyFrame, 0xFFBA8E)
            clip(skyFrame) {
                oval(-30, -32, 18, 18, gold)
                fill("M -67 4 Q -37 -36 6 -10 Q 30 -28 80 -9 L 80 71 L -72 72 Z", mint)
                place(-6, 17, 0.98, turn: -7) { face(.dog, .grin) }
            }
            line(skyFrame, 2.8)
            line("M -47 64 Q -24 59 11 65 M -42 73 L -1 73", 3.2, blue)
            place(-17, -77, 0.86, turn: -7) { tape() }
        }
        place(205, 114, turn: 10) {
            shape("M -68 -86 L 67 -84 L 68 85 L -69 84 Z", cream, 4)
            let frame = "M -55 -72 L 54 -70 L 55 49 L -56 49 Z"
            fill(frame, blue)
            clip(frame) {
                place(-32, -47, 0.65) { star() }
                place(35, -52, 0.41) { star(cream) }
                place(1, 6, 0.91, turn: 8) { face(.cat, .wink) }
                place(33, 42, turn: -26) { paw(.cat) }
                place(-33, 42, turn: 23) { paw(.cat) }
            }
            line(frame, 2.8)
            place(1, 66, 0.73, turn: 2) { heart() }
            line("M -47 67 L -21 65 M 20 67 L 45 65", 3.5, red)
            place(14, -82, turn: 8) { tape() }
        }
        place(136, 33, 0.96, turn: -10) { heart() }
        line("M 15 32 L 27 44 M 11 50 L 20 53 M 269 24 L 281 14 M 278 33 L 291 29", 3.8)
    }

    private func tape() {
        shape("M -39 -11 L 39 -10 L 35 -4 L 39 2 L 36 9 L -39 11 L -36 6 L -40 0 L -36 -5 Z", gold, 2.7)
        line("M -26 5 L -20 -6 M -11 5 L -4 -6 M 5 5 L 12 -6 M 20 5 L 26 -6", 3, 0xFFF0B0)
    }

    func keepsake() {
        oval(152, 205, 104, 9, 0xF39098)
        place(148, 134, turn: -3) {
            shape("M -84 -19 L 89 -18 L 76 62 Q 4 70 -76 60 Z", red, 4.3)
            shape("M -13 -14 L 11 -14 L 12 64 L -11 64 Z", gold, 3.1)
            shape("M -90 -22 L 93 -21 L 91 0 L -93 -1 Z", 0xB83128, 4.1)
            place(-41, -42, 0.85, turn: -12) { face(.dog, .happy, gaze: 0.5) }
            place(41, -45, 0.85, turn: 7) { face(.cat, .wink, gaze: -1) }
            place(-52, 0, 0.95, turn: 3) { paw(.dog) }
            place(50, 0, 0.95, turn: -5) { paw(.cat) }
            place(-5, -99, 1.03, turn: 2) { heart() }
            place(0, 24, 0.86, turn: -6) {
                shape("M -3 0 Q -44 -37 -48 -10 Q -55 19 -4 8 Q 39 32 46 2 Q 47 -20 32 -18 Z", gold, 3.9)
                line("M -33 -3 L -10 3 M 12 5 L 33 0", 3.5)
                oval(0, 2, 12, 11, honey, 3.4)
            }
        }
        place(261, 63, 0.84, turn: 9) { star() }
        place(37, 93, 0.76, turn: -6) { star(cream) }
        line("M 31 59 L 18 49 M 44 46 L 38 27 M 253 115 L 272 100 M 265 129 L 285 128", 4)
    }
}
