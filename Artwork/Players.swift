import Foundation

extension Friend {
    var coat: Paint { self == .dog ? cream : tangerine }
}

extension Print {
    private func sitting(_ friend: Friend) {
        if friend == .dog {
            shape("M -28 67 C -66 75 -58 51 -67 57 C -82 71 -57 95 -20 83 Z", cream, 3.6)
        } else {
            let tail = """
                M -22 71 C -78 93 -40 38 -65 40 C -83 41 -79 111 -21 89 Z
                """
            fill(tail, tangerine)
            clip(tail) {
                line("M -83 53 L -49 57 M -80 76 L -48 68 M -56 93 L -51 74", 5.5, stripe)
            }
            line(tail, 3.4)
        }
        let body = """
            M -26 18 C -26 38 -49 67 -29 84 C -18 94 23 94 31 81
            C 43 69 29 25 24 17 Z
            """
        shape(body, friend.coat, 3.8)
        if friend == .cat { oval(2, 67, 22, 21, 0xFFF0D3) }
        for side: CGFloat in [-1, 1] {
            place(side * 30, 77, turn: side * 17, flip: side > 0) {
                shape("M -14 1 C -13 -21 12 -16 12 1 Q 14 17 -1 16 Q -15 15 -14 1 Z", friend.coat, 3.4)
                line("M -7 -12 L -6 -8 M 1 -13 L 1 -9", 2.4)
                oval(0, 3, 6.4, 6.6, rose)
            }
        }
        place(0, 39, 0.86) { neckerchief(friend) }
    }

    func hello(_ friend: Friend) {
        place(94, 67, flip: friend == .cat) {
            oval(-6, 91, 64, 5, 0xE7DDD0)
            sitting(friend)
            shape("M -31 47 C -50 69 -21 80 -17 62 L -15 54", friend.coat, 3.3)
            line("M -32 69 L -30 66 M -26 70 L -25 66", 2.1)
            shape("M 29 62 C 44 62 73 45 64 30 Q 57 16 44 30 L 26 42", friend.coat, 3.6)
            place(57, 35, 0.9, turn: 156) {
                oval(-2, -1, 6, 4.6, rose)
                oval(-7, 7, 2.1, 2.3, rose)
                oval(-1, 8, 2.1, 2.3, rose)
                oval(5, 6, 2.1, 2.3, rose)
            }
            place(0, 0, turn: -8) { face(friend, friend == .dog ? .happy : .wink, gaze: 0.3) }
            line("M 69 19 L 75 12 M 75 30 L 85 26 M 75 41 L 82 42", 3.1)
        }
    }

    func phone(_ color: Paint) {
        shape(
            """
            M -15 -37 L 15 -37 Q 20 -37 20 -30 L 20 29 Q 20 37 13 37
            L -16 37 Q -22 37 -22 31 L -22 -29 Q -22 -36 -15 -37 Z
            """, color, 3.6)
        line("M -17 -19 L -17 1 M -17 7 L -17 11", 1.9, cream)
        oval(-10, -26, 5, 5, ink)
        oval(-11, -27, 1.7, 1.7, cream)
        place(0, 3, 0.66, turn: -8) { heart() }
    }

    func privatePick(_ friend: Friend) {
        place(127, 97, 1.34, flip: friend == .cat) {
            sitting(friend)
            place(-5, -1, turn: -9) { face(friend, .curious, gaze: 1.5) }
            place(14, 48, 0.9, turn: 12) { phone(friend == .dog ? sky : 0xBFABFF) }
            shape("M -30 47 Q -31 68 -8 64 C 12 61 5 40 -9 44 L -19 45", friend.coat, 3.4)
            line("M 1 50 L 5 49 M 2 55 L 5 55", 2.1)
            place(34, 52, 0.86, turn: 85) { paw(friend) }
            place(63, -39, 0.72, turn: 12) { heart() }
            line("M -70 -30 L -77 -34 M -63 -40 L -72 -52", 3.5)
        }
    }

    func envelope() {
        place(171, 131, turn: -4) {
            place(-61, -41, 1.15, turn: -8) { face(.dog, .peeking, gaze: 1.1) }
            place(57, -49, 1.16, turn: 12) { face(.cat, .asleep, gaze: -0.85) }
            shape(
                """
                M -104 -5 Q -103 -13 -93 -13 L 96 -13 Q 105 -13 105 -4 L 104 87
                Q 104 95 97 95 L -94 94 Q -103 94 -103 83 Z
                """, 0xFFB4B0, 4.1)
            line("M -99 89 L -34 34 M 100 89 L 37 34", 3.4)
            shape(
                "M -103 -6 L -12 53 Q 0 60 10 53 L 104 -5 Q 105 -13 95 -13 L -96 -13 Q -103 -13 -103 -6 Z",
                0xFFD3CD, 3.9)
            place(0, 47, 1.3, turn: 8) { heart() }
            place(-86, -10, 1.18, turn: -12) { paw(.dog) }
            place(-41, -10, 1.1) { paw(.dog) }
            place(43, -10, 1.05) { paw(.cat) }
            place(81, -9, 1.11, turn: 5) { paw(.cat) }
            line(
                "M -121 39 L -144 40 M -121 22 L -136 18 M -117 55 L -129 61 M 121 39 L 144 40 M 121 22 L 136 18 M 117 55 L 129 61",
                4.1)
        }
    }

    func icon() {
        fill("M 0 0 L 256 0 L 256 256 L 0 256 Z", lavender)
        place(70, 119, 1.61, turn: -12) {
            shape("M -77 25 Q -26 -6 12 10 Q 50 9 59 116 L -93 116 Z", cream, 3.5)
            place(0, 39) { neckerchief(.dog) }
            face(.dog, .curious, gaze: 1.25)
        }
        place(194, 156, 1.5, turn: 11) {
            shape("M -52 7 L 55 14 L 75 126 L -66 139 Z", tangerine, 3.9)
            place(0, 41) { neckerchief(.cat) }
            face(.cat, .wink, gaze: -1.4)
        }
        place(154, 42, 1.33, turn: 10) { heart() }
    }
}
