import Foundation

extension Print {
    func skyward() {
        place(43, 30, 0.73) { cloud() }
        place(179, 199, 0.88, flip: true) { cloud() }
        place(62, 181, 1.02) { ledge() }
        place(256, 157, 0.98, flip: true) { ledge() }
        line(
            """
            M 13 88 L 7 85 M 16 76 L 7 68
            M 67 162 L 66 168 M 113 155 L 120 161
            M 252 138 L 254 143 M 268 133 L 274 139
            """, 3.4)
        let tether = """
            M 100 126 C 127 138 156 164 168 133
            C 179 104 138 115 151 139 C 167 168 198 139 211 99
            """
        line(tether, 10.5)
        line(tether, 5.4, red)
        line(
            """
            M 122 136 L 120 138 M 136 143 L 135 145 M 165 136 L 168 137
            M 161 114.5 L 162 117 M 147 128 L 150 128 M 175 148 L 176 150
            M 190 135 L 193 136 M 200 120 L 202 122
            """, 3, cream)
        place(75, 86, 0.8, turn: -9) { midLeap(.dog) }
        place(236, 60, 0.8, turn: 7, flip: true) { midLeap(.cat) }
        place(151, 40, 1.43, turn: 8) {
            star()
            fill("M -15 -4 L -1 0 L -10 14 L -9 3 Z M -1 0 L 14 -4 L 7 4 L 9 14 Z", honey)
            line("M -10 -3 L -4 -4 L -2 -9", 2.7, cream)
        }
        line("M 118 19 L 111 12 M 131 15 L 129 7 M 145 79 L 143 88 M 163 78 L 169 86", 3.8)
        place(301, 56, 0.55) { glint() }
        place(146, 177, 0.49) { glint() }
    }

    private func cloud() {
        shape(
            """
            M -34 7 Q -45 -4 -28 -9 C -23 -34 10 -34 12 -10
            Q 24 -18 30 -6 Q 46 -6 39 6 Q 28 12 -34 7 Z
            """, cream, 3.7)
        line("M -28 1 Q -6 4 9 2", 3.5, sky)
    }

    private func ledge() {
        let earth = """
            M -48 5 Q -46 27 -34 27 L -12 28 Q -3 40 7 29 Q 18 34 24 25
            Q 48 26 47 3 Z
            """
        shape(earth, 0xE6995B, 3.7)
        line("M -26 20 L -23 16 M -5 27 L -1 22 M 19 18 L 22 14 M 32 17 L 33 16", 4, 0xA5573D)
        shape(
            """
            M -53 3 Q -54 -6 -43 -6 Q -5 -9 45 -6 Q 55 -5 53 5
            Q 50 13 37 9 Q 28 8 23 8 Q 16 8 13 15 Q 7 23 0 14
            Q -4 8 -13 9 Q -19 10 -25 9 Q -30 16 -37 11 Q -52 14 -53 3 Z
            """, 0x9BDD73, 3.6)
        line("M -44 1 Q -30 -1 -21 0 M -14 -1 L -9 -1 M 16 0 L 41 0", 3.1, 0xE5FF9E)
        line("M -39 -6 L -41 -17 M 30 -6 L 27 -11 M 34 -6 L 37 -12", 3.1)
        place(-41, -18, 0.59, turn: -9) { flower(cream) }
    }

    private func midLeap(_ pet: Friend) {
        let dog = pet == .dog
        flyingTail(pet)
        shape(
            """
            M -27 18 Q -34 31 -31 51 Q -59 68 -43 79 Q -35 86 -18 72
            Q -12 76 -5 76 C -3 106 35 99 24 70 Q 43 57 24 24 Z
            """, pet.coat, 4.2)
        if !dog { oval(3, 53, 17, 18, 0xFFF0D3) }
        line("M -17 72 L -14 68 M -6 76 L -5 72 M 24 70 L 22 66", 2.8)
        shape(
            "M -24 32 Q -45 35 -61 19 C -78 6 -92 30 -71 42 Q -52 55 -29 49", pet.coat, 4.2)
        line("M -76 20 L -72 23 M -78 28 L -74 29", 2.7)
        shape(
            "M 25 32 Q 43 34 52 19 C 64 -2 88 18 70 36 Q 51 55 27 54", pet.coat, 4.2)
        line("M 63 15 L 64 19 M 72 20 L 68 23", 2.7)
        let belt = "M -30 57 Q -4 65 31 55"
        line(belt, 10)
        line(belt, 4.6, red)
        oval(30, 55, 6.5, 6.5, gold, 3.2)
        place(-3, 37, 0.93) { neckerchief(pet) }
        place(0, 0, turn: -7) { face(pet, dog ? .happy : .wink, gaze: 1) }
    }

    private func flyingTail(_ pet: Friend) {
        if pet == .dog {
            shape(
                "M -24 53 C -58 75 -77 28 -81 52 Q -82 83 -23 67 Z", cream, 4.1)
            return
        }
        let tail = "M -24 52 C -63 74 -63 40 -77 46 C -96 61 -62 89 -25 67 Z"
        fill(tail, tangerine)
        clip(tail) {
            line("M -86 66 L -63 55 M -62 80 L -54 54 M -40 78 L -39 51", 6, stripe)
        }
        line(tail, 4.2)
    }

    private func glint() {
        shape("M 0 -17 Q 2 -3 14 0 Q 2 1 0 17 Q -3 3 -14 0 Q -3 -3 0 -17 Z", gold, 4)
    }

    private func flower(_ color: Paint) {
        shape(
            """
            M 0 -9 C 6 -21 20 -10 11 -2 C 24 2 15 17 5 10
            C 2 24 -13 18 -9 7 C -23 9 -20 -7 -11 -6 Q -11 -19 0 -9 Z
            """, color, 3.7)
        oval(0, 1, 5.9, 5.9, gold, 2.7)
    }
}

extension Print {
    func fireflies() {
        let twilight = """
            M 24 171 Q 4 146 20 107 C 6 66 46 32 77 34
            Q 106 0 148 15 C 186 -5 233 16 240 36 C 280 34 302 80 289 108
            Q 308 158 268 182 C 229 223 54 216 24 171 Z
            """
        fill(twilight, 0x30346F)
        clip(twilight) {
            fill("M 0 102 Q 158 61 310 113 L 310 224 L 0 224 Z", 0x52509B)
            fill("M 0 143 Q 108 101 310 124 L 310 211 L 0 211 Z", 0x9A75B5)
            fill("M 0 168 Q 149 155 310 162 L 310 223 L 0 223 Z", 0x24597E)
            line("M 120 174 L 168 173 M 151 183 L 190 182 M 134 192 L 161 191", 3.7, 0x67BCD0)
            place(107, 84, 1.04, turn: -7) { glow(.sun) }
            place(201, 94, turn: 5, flip: true) { glow(.moon) }
        }
        line(twilight, 4)
        place(256, 33, 0.92, turn: -14) {
            shape(
                "M 3 -25 C -35 -23 -25 29 7 19 Q 20 15 22 3 Q -6 12 3 -25 Z", 0xFFEA87, 3.5)
            place(16, -13, 0.4) { glint() }
        }
        place(40, 20, 0.63, turn: -8) { star() }
        for (x, y, size): (CGFloat, CGFloat, CGFloat) in [
            (14, 99, 0.52), (157, 26, 0.6), (295, 63, 0.68), (131, 148, 0.53), (175, 150, 0.49),
        ] {
            place(x, y, size) { glint() }
        }
        for (x, y): (CGFloat, CGFloat) in [
            (59, 51), (103, 28), (142, 39), (191, 31), (261, 59), (285, 118), (30, 116),
            (116, 145), (149, 154), (158, 130), (170, 191),
        ] {
            oval(x, y, 2.2, 2.2, 0xFFF2BF)
        }
        place(107, 84, 1.04, turn: -7) { firefly(.sun) }
        place(201, 94, turn: 5, flip: true) { firefly(.moon) }
        place(157, 61, 0.78, turn: 11) { heart() }
        place(52, 195, 0.9) { pondFlowers() }
        place(258, 196, 0.9, flip: true) { pondFlowers() }
    }

    private enum Light { case sun, moon }

    // Overprinted discs give each tail a pool of light without softening the ink.
    private func glow(_ light: Light) {
        let bands: [Paint] =
            light == .sun
            ? [0x776181, 0xA5746E, 0xDF935A, 0xFFBF61]
            : [0x6458B2, 0x8369DC, 0xAE93FC, 0xD6BAFF]
        for (index, color) in bands.enumerated() {
            let radius = CGFloat(46 - index * 6)
            oval(-35, 45, radius, radius, color)
        }
    }

    private func firefly(_ light: Light) {
        let sunny = light == .sun
        let shell: Paint = sunny ? 0xF19238 : 0x926BE8
        let faceColor: Paint = sunny ? 0xFFF19B : 0xF0DCFF
        let lantern: Paint = sunny ? gold : 0xAF91FF
        let lightColor: Paint = sunny ? 0xFFF9AE : 0xFFF2FF
        let thorax: Paint = sunny ? 0x633343 : 0x46316D
        oval(-35, 45, 24.5, 24.5, lantern, 3.8)
        oval(-36, 46, 19.7, 19.7, lightColor)
        line("M -48 42 Q -47 35 -39 33", 4.7, cream)
        line("M -58 68 L -64 75 M -37 76 L -38 83 M -13 68 L -6 75", 3.4, lightColor)
        shape(
            "M -41 21 Q -30 43 -10 51 Q 7 50 14 30 L 9 10 L -26 3 Z",
            thorax, 3.8)
        shape("M -21 19 C -85 -12 -103 50 -54 37 Q -34 32 -21 19 Z", 0x80CAEC, 3.8)
        if sunny {
            shape("M -20 19 C -103 20 -88 -57 -50 -24 Q -32 -9 -20 19 Z", 0xC4F3FF, 3.8)
        } else {
            shape(
                "M -20 19 Q -76 20 -71 2 Q -84 -3 -75 -31 Q -40 -33 -20 19 Z", 0xFFD9F6, 3.8)
        }
        line("M -61 -16 Q -56 -5 -39 4 M -62 26 L -52 24", 3.3, cream)
        let feelers = "M -13 -25 Q -15 -40 -23 -43 M 9 -24 Q 8 -42 23 -49"
        line(feelers, 5.4)
        line(feelers, 1.8, cream)
        oval(-23, -43, 5.2, 5.2, lantern, 3.2)
        oval(23, -49, 5.2, 5.2, lantern, 3.2)
        shape(
            "M 3 23 Q 15 20 27 28 C 41 38 29 51 19 43 Q 12 36 6 38 Z", shell, 3.5)
        shape(
            "M -16 26 Q -5 43 -9 52 C -16 62 -28 56 -24 47 L -30 34 Z", shell, 3.4)
        let head = "M -35 2 C -40 -44 36 -43 37 -1 C 42 36 -36 40 -35 2 Z"
        shape(head, shell, 3.9)
        fill(
            """
            M -30 4 C -31 -9 -20 -22 3 -13 C 20 -23 36 -10 33 5
            C 30 33 -27 32 -30 4 Z
            """, faceColor)
        line("M -19 -20 Q -14 -24 -7 -24", 3.1, faceColor)
        oval(-17, 9, 6, 4, rose)
        oval(25, 8, 6, 4, rose)
        if sunny {
            oval(-8, 0, 4, 5.5)
            oval(-7, -2, 1.45, 1.65, cream)
            oval(16, 0, 4, 5.5)
            oval(17, -2, 1.45, 1.65, cream)
            line("M -2 9 Q 5 18 11 9", 3.2)
        } else {
            place(-26, -18, 0.63, turn: 10) { star() }
            line("M -13 2 Q -8 -6 -4 1 M 11 1 Q 16 -7 20 1", 3.6)
            shape("M -3 8 Q 4 11 12 7 Q 5 26 -3 8 Z", ink, 2)
        }
    }

    private func pondFlowers() {
        let stem: Paint = 0x3BA190
        shape(
            """
            M -21 -1 Q -48 -10 -49 -34 Q -33 -36 -18 -21
            Q -35 -46 -23 -57 Q -5 -54 -5 -28 Q -1 -38 13 -39
            Q 19 -28 8 -10 Q 37 -29 54 -24 Q 55 -5 35 6 Q 15 20 -21 -1 Z
            """, stem, 3.4)
        line("M -21 -41 L -14 -23 M -36 -22 L -25 -14 M 22 -5 L 42 -16", 3, mint)
        shape("M -3 1 Q -22 16 -43 0 Q -22 -17 -3 1 Z", mint, 3.2)
        shape("M 19 9 Q 31 -8 68 3 Q 53 23 19 9 Z", mint, 3.2)
        place(-7, -13, 1.27, turn: 21) { flower(0xFF93AB) }
        place(20, 3, 0.95, turn: -11) { flower(cream) }
        place(46, -11, 0.64, turn: 8) { flower(lavender) }
    }
}

extension Print {
    func picnic() {
        oval(162, 191, 142, 24, 0x7CCC8D)
        shape(
            """
            M 11 158 Q 12 138 37 138 L 276 137 Q 311 143 307 159
            Q 308 179 272 179 L 44 181 Q 10 181 11 158 Z
            """, 0x6A6277, 3.4)
        line("M 16 157 L 25 157 M 99 157 L 113 157 M 205 156 L 222 156 M 296 156 L 301 156", 3.8, cream)
        place(82, 52, 0.8, turn: 6) { running(.dog) }
        place(233, 56, 0.77, turn: -4, flip: true) { running(.cat) }
        place(59, 155, 0.84, turn: -3) { car(0x609DED) }
        place(261, 154, 0.84, turn: 1, flip: true) { car(gold) }
        place(160, 189, turn: -2) { picnicBasket() }
        for side in [-1, 1] {
            place(160, 0, flip: side == 1) {
                line("M -131 195 L -128 188 M -119 202 L -114 190 M -92 203 L -98 195", 3.7, 0x378A59)
                place(-116, 193, 0.75, turn: -14) { flower(side == 1 ? cream : rose) }
                place(-92, 198, 0.54, turn: 4) { flower(side == 1 ? rose : cream) }
            }
        }
        place(159, 44, 0.95, turn: 8) { heart() }
        line(
            """
            M 27 30 L 16 24 M 34 21 L 29 10 M 285 27 L 298 16 M 292 39 L 306 34
            M 23 126 L 12 125 M 16 135 L 6 135 M 292 126 L 303 124 M 299 135 L 312 135
            """, 3.7)
    }

    private func running(_ pet: Friend) {
        let dog = pet == .dog
        place(0, -2, 0.93, turn: 7) { flyingTail(pet) }
        shape(
            """
            M -25 19 Q -33 32 -32 54 C -64 58 -63 80 -49 81
            Q -37 83 -17 72 Q -2 77 13 72 C 30 94 54 89 51 70
            Q 50 62 29 59 Q 36 30 21 20 Z
            """, pet.coat, 4.3)
        if !dog { oval(1, 54, 18, 19, 0xFFF0D3) }
        line("M -17 72 L -15 68 M 13 72 L 11 67 M 43 67 L 44 71 M -48 75 L -51 79", 2.7)
        shape(
            "M 19 33 Q 37 42 56 30 C 72 18 85 38 69 49 Q 50 62 24 52",
            pet.coat, 4.2)
        line("M 67 29 L 65 33 M 73 36 L 69 38", 2.6)
        place(-3, 37, 0.91, turn: -3) { neckerchief(pet) }
        place(0, 0, turn: dog ? -11 : 3) { face(pet, dog ? .wow : .grin, gaze: 0.8) }
        shape(
            "M -34 40 Q -25 48 -14 39 C 1 27 17 52 -4 61 Q -23 70 -36 57",
            pet.coat, 4)
        line("M 0 43 L -3 46 M 3 51 L -1 51", 2.7)
    }

    private func car(_ paint: Paint) {
        let chassis = """
            M -40 9 Q -46 -10 -31 -15 Q -25 -34 -6 -33 Q 14 -35 23 -13
            C 41 -12 48 -2 43 10 Q 41 14 34 14 L -32 14 Q -40 14 -40 9 Z
            """
        shape(chassis, paint, 4.2)
        shape("M -23 -12 Q -19 -27 -7 -26 Q 6 -28 14 -12 Z", cream, 3.2)
        line("M -7 -25 L -6 -12", 3.1)
        line("M -10 -5 L -5 -5", 3)
        line("M 36 -5 L 38 -1 M -35 -6 L -35 -3", 5.4, cream)
        for x: CGFloat in [-24, 25] {
            oval(x, 12, 11.4, 11.4)
            oval(x, 12, 5.5, 5.5, cream)
        }
    }

    private func picnicBasket() {
        let blanket = "M -55 -18 L 56 -19 L 82 20 Q 2 26 -80 19 Z"
        func stripes(_ color: Paint) {
            for i in -4...4 {
                line("M \(i * 15) -20 L \(i * 21) 26", 10, color)
            }
        }
        fill(blanket, cream)
        clip(blanket) {
            stripes(0xFFA79C)
            let bands = "M -82 -14 L 82 -14 L 82 -4 L -82 -4 Z M -82 5 L 82 6 L 82 16 L -82 15 Z"
            fill(bands, 0xFF887E)
            clip(bands) { stripes(red) }
        }
        line(blanket, 3.8)
        let handle = "M -27 -18 C -34 -99 31 -99 27 -18"
        line(handle, 9.4)
        line(handle, 3.7, 0xEB9954)
        place(-18, -43, 0.65, turn: -23) { baguette() }
        place(13, -39, 0.8, turn: 12) {
            shape(
                "M 0 16 C -24 22 -32 -22 -3 -13 Q 2 -11 8 -14 Q 27 -16 20 6 Q 13 23 0 16 Z", red, 4)
            line("M 1 -12 Q 1 -23 6 -27", 3.8)
            shape("M 4 -19 Q 15 -34 26 -24 Q 20 -13 4 -19 Z", mint, 3.3)
            line("M -13 -4 L -14 -1", 4, cream)
        }
        shape("M -36 -30 L 36 -30 L 30 -1 Q 27 9 -26 4 Q -33 4 -36 -30 Z", 0xF8AA5C, 3.6)
        line("M -29 -9 Q -5 -5 29 -8 M -21 -19 L -20 -1 M 20 -19 L 19 -1", 3, 0xB86134)
        shape("M -39 -32 Q -6 -29 38 -32 L 37 -22 Q -4 -18 -39 -22 Z", honey, 3.7)
        place(-1, -11, 0.74) { heart() }
    }
}
