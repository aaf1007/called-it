import Foundation

extension Print {
    private func party() {
        line("M 37 43 L 27 32 M 101 26 L 104 14 M 303 48 L 316 31 M 267 150 L 276 159", 6, red)
        line("M 51 110 L 35 114 M 199 12 L 210 21 M 281 51 L 286 35", 7, blue)
        line("M 132 16 L 137 28 M 306 121 L 296 130 M 67 22 L 57 13", 6, mint)
        place(244, 24, 0.66, turn: 19) { star() }
        place(13, 79, 0.56, turn: -12) { star() }
        place(319, 78, 0.64, turn: 14) { star() }
    }

    private func heads(_ dog: Mood, _ cat: Mood) {
        for pet: Friend in [.dog, .cat] {
            let left = pet == .dog
            place(left ? 105 : 224, left ? 102 : 94, 1.19, turn: left ? -9 : 10, flip: !left) {
                shape("M -36 52 Q -34 4 0 8 Q 26 11 40 52 Q 0 66 -36 52 Z", pet.coat, 3.5)
                place(3, 39, 0.94) { neckerchief(pet) }
                face(pet, left ? dog : cat, gaze: 0.68)
            }
        }
    }

    func highFive() {
        party()
        heads(.grin, .happy)
        place(151, 139, 1.25, turn: 155) { paw(.dog) }
        place(184, 141, 1.28, turn: 208) { paw(.cat) }
        place(54, 132, 1.09, turn: -60) { paw(.dog) }
        place(280, 120, 1.13, turn: 47) { paw(.cat) }
        place(153, 34, 0.93, turn: 7) { heart() }
    }

    func surprise() {
        heads(.wow, .puzzled)
        place(144, 142, 1.16, turn: 168) { paw(.dog) }
        place(235, 127, 1.15, turn: 192) { paw(.cat) }
        place(70, 148, 1.18, turn: 186) { paw(.dog) }
        place(315, 44, 0.87, turn: 12) {
            line("M -9 -1 C -9 -19 24 -15 13 2 Q 11 5 4 8 Q 0 10 1 15", 7)
            oval(1, 25, 4, 4)
        }
        line("M 31 68 L 12 63 M 38 54 L 24 36 M 53 44 L 47 26", 4.8)
        line("M 148 21 L 162 27 L 153 32 L 164 44", 4.2, red)
    }

    func trophy() {
        party()
        place(0, 52) { heads(.happy, .wink) }
        place(168, 61, 0.83, turn: 4) {
            for side in [-1, 1] {
                place(0, 0, flip: side == 1) {
                    shape(
                        "M -34 -20 L -65 -19 Q -70 30 -16 25 L -21 14 Q -50 14 -53 -7 L -34 -7 Z", gold, 3.5)
                }
            }
            shape("M -9 34 L -11 63 L -31 69 L -31 80 L 30 80 L 30 69 L 10 63 L 9 33 Z", honey, 3.8)
            shape("M -46 -32 Q -45 42 2 41 Q 41 40 45 -32 Z", gold, 4.1)
            shape(
                "M -46 -41 Q -52 -40 -50 -29 Q -49 -25 -45 -25 L 45 -25 Q 52 -25 51 -36 Q 51 -41 46 -41 Z",
                gold, 3.8)
            line("M -34 -14 Q -33 2 -26 10", 5, cream)
            place(1, 3, 1.04, turn: -8) { star(cream) }
            shape("M -31 76 L 32 76 L 36 91 L -35 91 Z", ink)
            place(-43, 23, 1.25, turn: 63) { paw(.dog) }
            place(43, 23, 1.25, turn: -63) { paw(.cat) }
        }
    }

    func provisions() {
        place(128, 115, turn: -7) {
            shape("M -68 -5 L -62 -44 L 43 -44 L 68 -11 Z", 0xBC7332, 3.9)
            place(-45, -57, 1.19, turn: -17) { baguette() }
            place(37, -57, 1.45, turn: 16) { juice() }
            place(-4, -46, 1.12, turn: 3) {
                shape("M -30 4 Q -40 -25 -10 -27 Q 6 -23 14 -28 C 37 -30 37 0 25 11 L -8 20 Z", red, 3.4)
                line("M -3 -23 Q -6 -36 -2 -43", 4.1)
                shape("M -3 -32 Q 2 -50 23 -44 Q 16 -29 -3 -32 Z", mint, 3.1)
                line("M -24 -10 Q -23 -16 -18 -17", 3.5, cream)
            }
            place(39, -4, turn: 20) {
                shape(
                    "M -23 18 L -26 -35 L -19 -32 L -14 -38 L -9 -33 L -3 -38 L 3 -34 L 9 -38 L 14 -33 L 20 -38 L 24 -35 L 24 7 Z",
                    blue, 3.8)
                oval(0, -13, 12, 8, gold, 2.3)
                line("M -24 -28 L 22 -28", 2.2, cream)
            }
            let bag = "M -72 -25 L 68 -25 L 59 80 L -62 80 Z"
            fill(bag, 0xFFE0AC)
            clip(bag) {
                for x in stride(from: -70, through: 60, by: 20) {
                    line("M \(x) -30 L \(x) 83", 9, 0xFF8176)
                }
            }
            line(bag, 4.1)
            line("M -33 -9 C -36 58 34 58 33 -9", 10)
            line("M -33 -9 C -36 58 34 58 33 -9", 4.1, cream)
            place(4, 45, 1.37, turn: 15) { star() }
            line("M -87 5 L -105 -2 M -85 -12 L -93 -19 M 83 0 L 101 -6 M 86 16 L 101 19", 4.2)
        }
    }
}

extension Print {
    func snackMedal() {
        place(135, 104, turn: -7) {
            shape("M -58 51 L -86 138 L -49 127 L -29 152 L 1 67 Z", red, 4.3)
            shape("M 55 52 L 85 138 L 52 126 L 34 151 L 1 67 Z", blue, 4.3)
            line("M -55 81 L -70 122 M -18 86 L -33 131 M 52 81 L 68 122 M 23 86 L 36 130", 3.8, cream)
            var edge = "M 91 0"
            func point(_ radius: Double, _ index: Double) -> String {
                let angle = index * .pi / 9
                return "\(radius * cos(angle)) \(radius * sin(angle))"
            }
            for lobe in 0..<18 {
                edge += " Q \(point(110, Double(lobe) + 0.5)) \(point(91, Double(lobe + 1)))"
            }
            shape(edge + " Z", gold, 4)
            oval(0, 0, 80, 80, cream, 3.5)
            oval(0, 0, 73, 73, 0xFFEBB3)
            place(1, -46, 1.13, turn: 5) { star() }
            place(-40, -39, 0.51, turn: -12) { star() }
            place(42, -33, 0.48, turn: 13) { star() }
            place(-29, 8, 0.61, turn: -5) { face(.dog, .happy) }
            place(30, 10, 0.58, turn: 14) { face(.cat, .wink) }
            place(-2, 45, 0.79, turn: 4) { heart() }
            line("M -114 -24 L -123 -26 M -108 -38 L -119 -45 M 113 -18 L 124 -20 M 108 -32 L 117 -38", 4.4)
        }
    }
}
