import Foundation

extension Print {
    func movieNight() {
        oval(155, 202, 135, 12, 0x87BADA)
        for pet in [Friend.dog, .cat] {
            let dog = pet == .dog
            place(155, 0, flip: !dog) {
                cinemaSeat()
                shape(
                    "M -109 184 Q -106 104 -54 108 Q -1 99 -6 191 Q -60 196 -109 184 Z",
                    pet.coat, 4)
                place(-54, 132, 0.94) { neckerchief(pet) }
                place(-55, dog ? 91 : 87, 1.03, turn: dog ? -6 : -9) {
                    face(pet, dog ? .puzzled : .happy)
                    if dog { oval(16, 0, 6, 6, cream) }
                    place(0, -7, 0.96, flip: !dog) { cinemaGlasses() }
                }
                shape(
                    "M -140 161 Q -138 147 -119 148 Q -98 149 -97 164 L -97 197 L -138 195 Z",
                    0xC23B53, 3.8)
                oval(-119, 160, 21.5, 11.5, 0xF37373, 3.7)
                line("M -131 179 L -131 187", 3.7, rose)
            }
        }
        place(60, 143, 1.1, turn: -16) {
            shape("M 16 29 C -12 31 -24 6 -9 0 Q 5 -5 11 12 L 16 14", cream, 3.5)
            line("M -10 2 L -8 7 M -3 2 L 0 6", 2.4)
            place(0, -6, 0.84, turn: 32) { popcorn() }
        }
        place(268, 156, turn: 8) { cinemaDrink() }
        shape(
            "M 217 147 Q 210 173 238 174 C 258 176 263 152 249 149 Q 238 147 229 154",
            tangerine, 3.7)
        line("M 249 155 L 254 154 M 250 162 L 256 162", 2.5)

        place(155, 170, turn: -2) {
            popcornTub()
            place(-42, -1, 1.09, turn: -57) { paw(.dog) }
            place(42, -1, 1.09, turn: 57) { paw(.cat) }
        }
        place(151, 29, 0.93, turn: -8) { heart() }
        place(32, 37, 0.85, turn: -13) { star() }
        place(289, 32, 0.73, turn: 8) { star() }
        place(81, 22, 0.84, turn: 11) { popcorn() }
        place(207, 18, 0.63, turn: -18) { popcorn() }
        line("M 109 23 L 114 33 M 122 19 L 124 25 M 245 14 L 241 24 M 257 21 L 252 27", 3.5)
    }

    private func cinemaSeat() {
        shape(
            """
            M -130 181 Q -137 124 -131 91 Q -129 50 -69 54
            C -4 51 2 69 0 111 L 0 200 L -129 198 Z
            """, 0xAE2F4B, 4.2)
        shape(
            """
            M -124 166 L -123 93 Q -125 65 -82 65 L -44 64 Q -6 65 -6 97
            L -6 174 Q -54 186 -124 166 Z
            """, red, 3.2)
        line("M -117 91 Q -116 77 -101 75", 3.9, rose)
        shape(
            "M -110 164 Q -98 158 -65 161 L 0 169 L 0 199 L -111 199 Z", 0xCD4357, 4.2)
        line("M -95 190 L -37 192", 3, rose)
    }

    private func cinemaGlasses() {
        line("M -45 -8 L -31 -3 M 31 -3 L 45 -8", 6.4)
        let frame = """
            M -36 -12 Q -23 -16 -5 -12 Q 0 -10 6 -12 Q 20 -15 36 -12
            Q 40 -11 37 -1 L 34 9 Q 20 15 7 10 L 4 2 L -4 2 L -7 10
            Q -19 15 -34 10 L -38 -5 Q -40 -12 -36 -12 Z
            """
        shape(frame, cream, 3.1)
        for side in [-1, 1] {
            place(0, 0, flip: side == 1) {
                shape(
                    "M -32 -7 Q -18 -9 -7 -7 L -10 6 Q -20 9 -29 6 Z",
                    side == 1 ? 0x57C8F9 : 0xFF6B64, 2.3)
                oval(-16, -1, 3.1, 4.5)
                line("M -26 2 L -23 -3", 2.5, cream)
            }
        }
    }

    private func cinemaDrink() {
        let straw = "M 0 -23 L 6 -46 L 24 -54"
        line(straw, 8.3)
        line(straw, 3.4, cream)
        line("M 3 -38 L 4 -40 M 14 -50 L 16 -51", 3.6, red)
        shape("M -18 -20 L 18 -20 L 13 21 Q 2 25 -13 22 Z", blue, 3.8)
        place(2, 2, 0.56, turn: 8) { star(cream) }
        shape("M -21 -21 L -18 -29 L 16 -29 L 21 -20 Q 2 -16 -21 -18 Z", cream, 3.6)
    }

    private func popcornTub() {
        let tub = "M -45 -13 L 45 -12 L 35 31 Q 4 40 -35 32 Z"
        fill(tub, cream)
        clip(tub) {
            for index in -2...2 {
                line("M \(index * 18) -12 L \(index * 13) 42", 9, red)
            }
        }
        line(tub, 4.2)
        shape(
            """
            M -42 -13 C -56 -23 -42 -37 -34 -32 Q -34 -44 -19 -40
            Q -15 -52 -1 -44 Q 11 -53 17 -41 Q 32 -45 33 -34
            C 44 -38 54 -20 41 -11 Z
            """, 0xFFDC7C, 3.9)
        place(-28, -24, 0.92, turn: 6) { popcorn() }
        place(0, -33, 1.05, turn: -12) { popcorn() }
        place(27, -23, turn: -18) { popcorn() }
        place(-9, -18, 0.87, turn: 8) { popcorn() }
        place(10, -18, 0.74, turn: -5) { popcorn() }
        shape("M -48 -17 Q 0 -13 48 -17 L 47 -8 Q 0 -3 -48 -8 Z", cream, 3.7)
        oval(0, 13, 16, 15.5, blue, 3.1)
        fill("M -5 4 Q -4 3 -2 4 L 10 12 Q 12 13 10 14 L -3 22 Q -5 22 -5 20 Z", cream)
    }

    private func popcorn() {
        shape(
            """
            M -9 -5 C -7 -18 7 -16 8 -6 Q 19 -4 12 6
            Q 10 14 0 10 Q -11 16 -11 6 Q -19 -2 -9 -5 Z
            """, 0xFFF4BF, 2.9)
        line("M -5 0 L 0 3 L 4 -1", 3.7, honey)
    }
}

extension Print {
    func sillyFive() {
        oval(160, 205, 134, 10, 0xEAAF51)
        place(160, 49, 0.91, turn: -6) { fiveBurst() }
        for pet in [Friend.dog, .cat] {
            let dog = pet == .dog
            place(160, 0, flip: !dog) {
                place(-86, 95, 0.94) {
                    shape("M -43 72 Q -45 15 -9 12 Q 37 8 44 70 Z", pet.coat, 4.2)
                    place(-2, 39, 0.93) { neckerchief(pet) }
                    place(-1, 0, turn: dog ? -9 : -12) {
                        if dog {
                            face(.dog, .grin, gaze: 0.9)
                            place(-18, -41, turn: -17) { propellerHat() }
                        } else {
                            face(.cat, .puzzled, gaze: 1)
                            place(5, 11, turn: 3) { moustache() }
                        }
                    }
                }
                place(-81, 180, turn: -3) {
                    quizPodium(pet)
                    place(-36, -24, turn: 17) { paw(pet) }
                    place(37, -49, 1.04, turn: -24) { paw(pet) }
                }
                line("M -24 112 L -17 103 M -17 124 L -8 120", 3.9)
            }
        }
        shape(
            "M 163 136 L 144 167 L 158 166 L 150 191 L 177 155 L 164 156 L 174 136 Z", gold, 3.7)
        line("M 106 35 L 100 19 M 286 22 L 293 13 M 300 41 L 311 37", 5, red)
        line("M 7 50 L 13 53 M 237 30 L 242 15 M 302 136 L 311 133", 5.4, blue)
        line("M 8 137 L 17 139 M 82 19 L 85 11 M 257 26 L 264 19", 5.4, mint)
        place(212, 17, 0.56, turn: 12) { star(cream) }
    }

    private func propellerHat() {
        line("M 0 -19 L 0 -38", 4)
        place(0, -5) {
            shape(
                """
                M 0 -34 C -22 -56 -44 -35 -24 -30 Q -16 -28 0 -32
                C 23 -15 40 -33 27 -36 Q 19 -40 0 -34 Z
                """, mint, 3.5)
            oval(0, -33, 5.2, 5.2, gold, 3)
        }
        shape("M -29 1 C -31 -32 26 -36 28 -1 Z", red, 3.8)
        shape("M -11 -2 Q -10 -22 0 -24 Q 11 -20 12 -1 Z", gold, 2.7)
        shape(
            "M -31 -2 Q -8 -9 33 -6 Q 50 -5 39 4 Q 7 3 -30 7 Q -35 6 -31 -2 Z", blue, 3.5)
    }

    private func moustache() {
        fill(
            """
            M 0 -1 C -10 -12 -18 10 -27 -1 C -26 11 -8 15 0 5
            C 8 15 26 11 27 -2 C 17 10 11 -12 0 -1 Z
            """)
    }

    private func quizPodium(_ pet: Friend) {
        let tint = pet == .dog ? red : blue
        let trim: Paint = pet == .dog ? 0xB02F37 : navy
        shape("M -58 -22 L 56 -22 L 50 24 L -53 22 Z", tint, 4)
        line("M -45 15 L -46 8 M 41 16 L 42 9", 3.8, trim)
        shape("M -62 -29 L 60 -29 L 60 -18 L -62 -18 Z", trim, 3.7)
        shape("M 6 -31 C 6 -61 46 -59 46 -31 Z", gold, 3.7)
        line("M 14 -40 L 18 -44", 3.4, cream)
        line("M 3 -30 L 49 -30", 6.6)
        place(-1, 2, 0.91, turn: 4, flip: pet == .cat) {
            line("M -11 -5 C -13 -16 14 -17 10 -6 Q 8 -2 1 0 L 0 3", 7.6, cream)
            oval(0, 13, 4.1, 4.1, cream)
        }
    }

    private func fiveBurst() {
        shape(
            """
            M -31 -15 L -32 -37 L -13 -30 L -4 -46 L 9 -31 L 32 -40
            L 29 -19 L 45 -12 L 34 4 L 41 21 L 22 23 L 17 41
            L -1 32 L -18 43 L -23 25 L -44 27 L -35 9 L -46 -5 Z
            """, gold, 4)
        let five = """
            M -14 -26 L 17 -26 Q 20 -20 17 -14 L -6 -14 L -7 -7
            C 25 -14 28 24 2 26 C -7 28 -22 23 -19 16
            L -14 10 Q 1 19 5 11 C 10 2 -4 2 -12 6 L -19 2 Z
            """
        place(1, 3) { shape(five, ink, 3.9) }
        shape(five, cream, 3.2)
    }
}
