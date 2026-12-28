import Foundation

extension Print {
    func ourPlace() {
        oval(165, 198, 147, 19, 0x57A7A0)
        oval(165, 196, 130, 15, 0xA3DDC5, 2.5, 0xFFEDBF)
        floorLamp()
        loveSeat()

        for pet in [Friend.dog, .cat] {
            let dog = pet == .dog
            place(dog ? 113 : 217, 88, flip: !dog) {
                shape(
                    """
                    M -28 19 C -33 43 -54 68 -24 84 Q -7 97 33 83
                    Q 43 74 29 22 Z
                    """, pet.coat, 3.7)
                place(-2, 41, 0.87, turn: 7) { neckerchief(pet) }
                place(-26, 77, turn: -23) {
                    shape("M -15 2 C -17 -25 13 -20 14 -2 Q 19 15 3 16 Q -11 19 -15 2 Z", pet.coat, 3.4)
                    let pad: Paint = dog ? rose : 0xF46C59
                    oval(0, 4, 7.5, 6.5, pad)
                    line("M -6 -8 L -6 -6 M 0 -10 L 0 -8 M 6 -8 L 6 -6", 3.2, pad)
                }
            }
        }

        place(118, 84, 1.01, turn: 12) { face(.dog, .asleep, gaze: 0.45) }
        place(211, 82, 1.01, turn: -11) { face(.cat, .asleep, gaze: -0.6) }
        place(165, 144) { sproutBunny() }
        // Their front paws wrap over the bunny's shoulders.
        for pet in [Friend.dog, .cat] {
            place(165, 144, flip: pet == .cat) {
                shape(
                    "M -58 -5 C -56 26 -21 30 -17 16 C -12 3 -29 2 -38 -2",
                    pet.coat, 3.5)
                line("M -23 9 L -18 10 M -24 16 L -19 18", 2.2)
            }
        }
        place(301, 158, 0.98, turn: 3) { housePlant() }
        place(141, 22, 0.9, turn: -8) { heart() }
        line("M 114 24 L 104 21 M 120 14 L 114 7 M 164 20 L 171 12", 3.6)
        place(271, 45, 0.73, turn: 13) { star() }
    }

    private func floorLamp() {
        line("M 31 52 L 35 187", 8.5)
        line("M 31 52 L 35 187", 3.4, 0xCC7544)
        shape("M 15 191 Q 17 180 34 180 Q 55 180 59 192 Q 39 197 15 191 Z", honey, 3.4)
        line("M 15 50 L 15 77", 2.8)
        oval(15, 79, 4, 4, red, 2.7)
        oval(31, 50, 11, 12, 0xFFEA9C, 3.3)
        let shade = """
            M 7 48 L 17 15 Q 31 11 46 15 L 54 47 Q 51 57 44 50
            Q 38 57 31 50 Q 25 58 18 50 Q 11 56 7 48 Z
            """
        fill(shade, gold)
        clip(shade) {
            fill("M 20 14 L 26 14 L 20 60 L 10 60 Z M 31 14 L 37 14 L 43 62 L 31 62 Z", 0xFFEDAD)
        }
        line(shade, 3.6)
        line("M 12 38 Q 32 35 50 38", 2.9, stripe)
    }

    private func loveSeat() {
        let coral: Paint = 0xED6751
        let peach: Paint = 0xFF996F
        let hem: Paint = 0xB73934
        for x: CGFloat in [65, 264] {
            place(x, 185) {
                shape("M -10 0 L 10 0 L 7 16 Q 1 19 -7 17 Z", 0xA95536, 3.7)
            }
        }
        shape(
            """
            M 47 143 Q 44 116 47 96 Q 49 72 75 72 Q 171 64 257 72
            Q 286 73 284 100 L 287 148 Z
            """, coral, 4)
        shape(
            "M 55 145 L 55 98 Q 55 80 77 80 L 256 79 Q 277 79 276 100 L 276 144 Z", peach, 2.6, hem)
        shape("M 41 135 L 286 134 L 282 190 Q 162 196 43 189 Z", coral, 4)
        shape(
            "M 64 150 Q 63 139 85 138 L 256 137 Q 274 138 268 175 Q 165 181 64 175 Z", peach, 3.4)
        line("M 66 184 Q 154 189 266 184", 3, hem)
        for side in [-1, 1] {
            place(165, 0, flip: side == 1) {
                let fabric: Paint = side == 1 ? mint : gold
                place(-82, 130, turn: -15) {
                    shape(
                        """
                        M -27 -22 Q -32 -34 -19 -29 Q -6 -25 21 -30
                        Q 33 -34 29 -18 Q 23 7 31 25 L -24 30 Q -23 -5 -27 -22 Z
                        """, fabric, 3.3)
                    line("M -20 -22 L -16 -17 M -18 -9 L 7 18", 3, cream)
                }
                shape(
                    """
                    M -131 140 C -142 109 -90 103 -94 139 L -92 180
                    Q -93 192 -104 192 L -121 191 Q -131 190 -130 178 Z
                    """, coral, 4)
                oval(-113, 134, 19, 18, peach, 3.6)
                line("M -124 131 Q -121 123 -112 124", 3.6, 0xFFE3AC)
                line("M -121 161 L -120 176", 3.5, hem)
            }
        }
    }

    private func sproutBunny() {
        let butter: Paint = 0xFFDD98
        oval(0, 24, 20, 18, butter, 3.2)
        oval(0, 32, 12, 9, cream)
        for side in [-1, 1] {
            place(0, 0, flip: side == 1) {
                oval(-14, 37, 8, 5.6, cream, 2.7)
                shape("M -21 -7 C -43 -44 -14 -56 -10 -14 Z", butter, 3.2)
                line("M -22 -31 Q -19 -26 -18 -19", 5.6, rose)
            }
        }
        shape(
            """
            M -30 0 Q -28 -23 0 -22 Q 28 -24 30 1
            Q 35 20 0 20 Q -34 21 -30 0 Z
            """, butter, 3.3)
        for side: CGFloat in [-1, 1] {
            oval(side * 12, -1, 2.8, 3.9)
            oval(side * 19, 5, 5, 3.1, 0xFD8B79)
            oval(side * 10, 24, 5.5, 6, butter, 2.5)
        }
        oval(0, 2, 3.1, 2.3)
        line("M -6 6 Q -3 11 0 6 Q 4 11 6 6 M 0 6 L 0 3", 2.35)
        shape(
            "M 0 -18 Q -14 -19 -13 -32 Q -4 -33 0 -24 Q 4 -37 15 -34 Q 15 -21 0 -18 Z", mint, 2.8)
    }

    private func housePlant() {
        line("M -2 3 L -3 -55 M -3 -25 L 9 -37 M -4 -16 L -16 -24", 3.4)
        place(-3, -42, turn: -19) {
            shape("M 0 0 Q -21 -21 0 -39 Q 20 -22 0 0 Z", mint, 3.2)
            line("M 0 -3 L 0 -22", 2.6, 0x33875E)
        }
        for side in [-1, 1] {
            place(-1, side == 1 ? -15 : -6, 0.94, flip: side == 1) {
                shape("M 1 -2 Q -22 0 -25 -27 Q -1 -27 1 -2 Z", 0x54AD72, 3.3)
                line("M -3 -6 L -13 -15", 2.7, 0xC6EF97)
            }
        }
        shape("M -21 -3 L 19 -3 L 13 31 Q 2 37 -14 32 Z", 0xFFBE71, 3.4)
        shape("M -21 -6 L 20 -6 L 20 4 Q 0 8 -22 5 Z", stripe, 3.2)
        place(-1, 19, 0.51) { heart() }
    }
}
