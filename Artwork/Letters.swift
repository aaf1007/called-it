import Foundation

extension Print {
    // Letter shapes belong to the printed covers. All of the game copy is live type.
    func logo() {
        place(6, 18, 1, turn: -3) {
            fill(
                """
                M 68 28 C 64 35 54 35 50 28 Q 42 16 32 29
                C 21 43 26 62 40 60 C 51 60 53 44 65 51
                C 78 58 61 83 34 81 C -13 79 -8 1 41 1
                Q 70 3 68 28 Z
                """)
        }
        place(76, 39, 1, turn: -6) {
            fill(
                """
                M 32 5 C 39 -2 54 -2 54 7 L 54 49 Q 53 60 37 56
                Q 34 55 33 51 C 17 65 -4 48 0 24 C 2 4 20 -6 32 5 Z
                M 34 27 C 34 13 21 14 20 27 C 19 43 34 43 34 27 Z
                """)
        }
        place(133, 14, turn: -4.5) {
            fill("M 0 10 C 0 -4 23 -5 23 5 L 22 67 C 22 81 0 81 0 71 Z")
        }
        place(160, 10, turn: -2) {
            fill("M 1 8 Q 2 -1 16 0 Q 26 1 24 15 L 23 70 Q 22 81 10 80 Q -1 80 0 69 Z")
        }
        place(189, 32, turn: -4) {
            fill(
                """
                M 21 37 C 28 50 45 32 50 39 C 60 52 30 68 11 55
                C -10 42 0 0 28 1 C 50 -1 63 30 46 33 Z
                M 19 24 L 34 21 Q 33 14 26 15 Q 20 16 19 24 Z
                """)
        }
        place(243, 7, turn: 1.5) {
            fill(
                """
                M 34 28 L 34 8 C 34 -1 55 -5 56 6 L 56 73 Q 56 85 39 80
                Q 36 79 35 76 C 21 88 0 77 0 54 C 1 30 19 21 34 28 Z
                M 34 53 C 33 39 21 38 20 54 C 21 69 35 69 34 53 Z
                """)
        }
        place(324, 11, turn: -2) {
            fill(
                """
                M 7 1 L 34 0 C 44 -1 47 18 37 18 L 33 18 L 33 57 L 37 57
                C 47 57 45 76 35 76 L 8 76 C -3 76 -3 58 4 58 L 10 58
                L 10 19 L 5 19 Q -2 19 0 9 Q 1 2 7 1 Z
                """)
        }
        place(367, 13, turn: -4) {
            fill(
                """
                M 9 18 L 10 8 C 10 -1 30 -4 31 5 L 31 18 L 39 18
                C 47 18 47 34 40 35 L 31 35 L 31 53 Q 31 58 38 56
                C 46 53 49 73 30 76 Q 8 79 9 56 L 9 35 L 5 35
                C -2 35 -2 20 5 19 Z
                """)
        }
        place(429, 10, turn: 10) {
            fill("M 0 7 C -1 -3 29 -3 28 8 L 22 45 Q 21 54 6 50 Q 3 49 3 42 Z", red)
            oval(12, 66, 12.2, 11.8, red)
        }
    }

    private func letter(_ character: Character, _ color: Paint) {
        let contour: String
        switch character {
        case "Q":
            contour = """
                M 42 52 Q 52 61 44 66 Q 38 71 31 59 C 12 65 -2 51 0 28
                C 3 -10 54 -12 48 33 Q 48 44 42 52 Z
                M 27 42 Q 19 36 25 32 Q 28 30 31 33 C 34 10 18 9 17 30 Q 16 48 27 42 Z
                """
        case "U":
            contour = """
                M 0 6 C 0 -1 17 -2 17 5 L 17 36 Q 17 46 23 45 Q 28 45 28 35
                L 28 5 Q 28 -2 41 1 Q 45 2 45 7 L 45 34 C 45 69 1 70 0 37 Z
                """
        case "I":
            contour = "M 1 6 C 0 0 19 -4 19 5 L 18 54 C 18 61 -1 62 0 55 Z"
        case "C":
            contour = """
                M 43 19 Q 36 26 31 22 C 17 4 12 42 23 43 C 30 45 30 31 41 39
                C 53 49 28 69 10 55 C -6 43 -4 1 24 0 C 38 -1 48 12 43 19 Z
                """
        case "K":
            contour = """
                M 0 6 C 0 -1 17 -1 17 5 L 17 21 L 30 2 Q 34 -3 44 5 Q 48 8 44 13
                L 32 29 L 46 49 Q 50 54 40 58 Q 32 62 29 56 L 19 40 L 17 43
                L 17 54 C 17 61 0 61 0 54 Z
                """
        case "S":
            contour = """
                M 42 10 C 43 14 37 19 34 19 C 29 19 20 10 18 18 C 17 24 46 21 43 43
                C 40 68 -3 61 0 48 Q 4 37 10 40 C 19 47 26 46 26 42
                C 25 37 -1 37 1 18 C 3 -5 37 -4 42 10 Z
                """
        case "H":
            contour = """
                M 0 6 C 0 -1 17 -2 17 5 L 17 21 L 29 21 L 29 6 C 29 -1 46 -2 46 4
                L 46 54 C 46 61 29 62 29 55 L 29 37 L 17 37 L 17 54 C 17 61 -1 62 0 54 Z
                """
        case "O":
            contour = """
                M 24 0 C 58 -2 55 58 24 59 C -9 62 -7 1 24 0 Z
                M 24 16 C 15 16 14 44 24 43 C 33 43 34 15 24 16 Z
                """
        case "W":
            contour = """
                M 0 8 C -2 2 15 -4 16 6 L 20 30 L 26 10 C 27 4 37 5 38 9 L 43 30
                L 48 5 C 50 -4 67 0 64 9 L 54 54 C 53 61 38 62 37 55 L 32 39
                L 27 55 C 25 61 10 61 9 54 Z
                """
        case "N":
            contour = """
                M 0 5 C 0 0 14 -2 17 3 L 31 28 L 30 5 C 30 -1 46 -2 46 4
                L 46 54 C 46 60 33 61 30 56 L 16 31 L 17 54 C 17 61 0 61 0 54 Z
                """
        case "A":
            contour = """
                M 14 5 C 16 -2 36 -1 37 5 L 50 52 Q 52 59 41 59 Q 34 60 33 55
                L 31 48 L 18 48 L 16 56 C 14 62 -2 60 0 52 Z M 21 35 L 29 35 L 25 17 Z
                """
        case "R":
            contour = """
                M 0 8 C 0 -1 28 -4 38 5 C 48 13 47 29 36 37 L 46 51 C 50 56 35 64 31 58
                L 20 41 L 17 41 L 17 55 Q 17 61 5 59 Q 0 59 0 55 Z
                M 17 15 L 17 28 C 31 28 31 12 17 15 Z
                """
        default: preconditionFailure("No lettering for \(character)")
        }
        shape(contour, color, 1.05, color)
    }

    func lettering(_ text: String, color: Paint, at offsets: [(CGFloat, CGFloat, CGFloat)]) {
        precondition(text.count == offsets.count)
        for (character, offset) in zip(text, offsets) {
            place(offset.0, offset.1, turn: offset.2) { letter(character, color) }
        }
    }

    func quickTitle() {
        let violet: Paint = 0x372378
        place(3, 21, turn: -5.7) {
            lettering(
                "QUICK", color: violet,
                at: [(0, 2, -5), (55, -2, 1), (105, -2, -2), (129, -1, -1), (178, 1, 1)])
            lettering("SHOW", color: violet, at: [(3, 69, -2), (52, 65, 0), (101, 66, -3), (152, 64, 0)])
        }
    }

    func snackTitle() {
        let cocoa: Paint = 0x8B291B
        place(3, 26, 0.95, turn: -6) {
            lettering(
                "SNACK", color: cocoa, at: [(0, 0, -4), (49, -4, -1), (99, -3, 0), (151, -3, 1), (200, 1, 2)])
            place(6, 62, 1.2) {
                lettering("RUN", color: cocoa, at: [(0, 0, 0), (51, -1, 1), (100, 1, -2)])
            }
            line("M 193 76 Q 217 72 224 73 M 189 93 L 235 92 M 189 110 Q 201 112 204 114", 5, cocoa)
        }
    }
}
