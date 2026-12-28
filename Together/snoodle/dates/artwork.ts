import {
  E,
  G,
  L,
  P,
  R,
  W,
  animal,
  cloud,
  coat,
  coral,
  cream,
  daisy,
  duo,
  gem,
  gold,
  heart,
  mail,
  many,
  room,
  shine,
  star,
  svg,
} from "../art.ts"
import type { Pair, Seat } from "../core.ts"
import type { IdeaId } from "./ideas.ts"

const picture = (body: string) => svg(body, "0 0 300 248")
const popcorn =
  R(-23, -1, 46, 19, 4, "#e84657") +
  P("M-20 0H20L15 33H-15Z", "#ff6667") +
  many(3, (i: number) => L("M" + (i * 12 - 12) + " 4l" + (2 - i * 2) + " 25", cream, 5.5)) +
  many(13, (i: number) =>
    E(-19 + (i % 5) * 9.5 + (i > 9 ? 8 : 0), -4 - 7 * Math.floor(i / 5), 7, i < 5 ? "#ffda80" : "#fff4b4"),
  ) +
  R(-24, -2, 48, 7, 3, "#ff6c74")
const night =
  R(0, 0, 300, 250, 0, "#484492") +
  E(150, 220, 256, "#6153ba", 169) +
  E(150, 235, 230, "#8971dc", 151) +
  E(233, 48, 25, "#fff1b4") +
  E(244, 37, 23, "#484492") +
  many(31, (i: number) =>
    shine(4 + ((i * 91) % 295), 5 + ((i * 77) % 108), i % 4 === 1 ? 0.53 : 0.23, i % 2 ? "#fff3b6" : W),
  ) +
  P("M0 170Q24 108 55 142Q72 117 107 146L220 163Q274 102 300 141V245H0Z", "#453782") +
  L("M-4 8Q150 116 304 7", "#37306a", 4) +
  many(10, (i: number) => {
    const x = i * 32 + 6,
      y = 9 + (x / 300) * (1 - x / 300) * 211
    return G(x, y, R(-3, 0, 6, 10, 2, "#393368") + E(0, 13, 11, "#ffde7640") + E(0, 13, 6, "#fff09c", 7))
  })
const picnic = (done: boolean) =>
  picture(
    night +
      R(0, 175, 300, 80, 0, "#379a80") +
      P("M49 175H252L332 244H-32Z", "#ff9e8d") +
      many(7, (i: number) => L("M" + (66 + 28 * i) + " 175l" + (i * 17 - 51) + " 69", "#ffc5ac", 12)) +
      L("M33 191H268M6 216H292", "#ffdec590", 11) +
      G(150, 191, duo([0, 0], done ? "happy" : "open"), 0.95) +
      G(59, 181, popcorn, 0.87, -9) +
      R(118, 178, 104, 54, 7, "#4c4e94") +
      R(118, 176, 104, 54, 7, "#b8aff5") +
      heart(170, 201, 0.55, W) +
      R(113, 226, 115, 6, 3, "#7776c8") +
      (done ? gem(150, 57, 1.52, 7) + heart(115, 56, 0.48, "#ff83a1", -15) + heart(182, 37, 0.32) : ""),
  )
const cookie =
  E(0, 3, 18, "#c8793e") +
  E(0, 0, 18, "#ffbd66") +
  many(6, (i: number) => E(((i * 21) % 23) - 8, ((i * 7) % 20) - 9, 2.45, "#904a36"))
const bun =
  P(
    "M-29 5Q-35-8-19-12Q-18-18-8-16Q-1-22 7-16Q19-17 23-11Q36-8 29 8Q24 15 19 9Q11 13 6 10Q-3 15-10 10Q-17 14-20 9Q-27 16-29 5",
    "#e28430",
  ) +
  P("M-27 0Q-32-9-15-12Q-10-21 0-17Q13-19 18-12Q36-10 27 2Q22 8 16 4Q11 8 2 6Q-9 10-14 5Q-25 10-27 0", "#ffb53e") +
  L("M-18-11Q-22-1-18 5M-8-15Q-12-7-8 7M9-15Q12-6 9 6M19-11Q22-4 18 4", "#f19430", 3) +
  L("M-4-12l5-1", "#ffe970", 3)
const cup =
  R(-11, -14, 22, 32, 4, "#fff8e5") +
  R(-14, -15, 28, 5, 2, "#906153") +
  R(-11, -19, 22, 6, 2, "#b47559") +
  R(-11, -6, 22, 16, 0, "#eb9872") +
  heart(0, 1, 0.29, W)
const cafe = (done: boolean) =>
  picture(
    R(0, 0, 300, 248, 0, "#94d9ff") +
      E(235, 64, 31, "#ffe56a") +
      cloud(73, 71, 0.98) +
      cloud(259, 99, 0.63) +
      P("M0 107Q64 75 122 110T246 103Q272 90 300 98V200H0Z", "#93d384") +
      R(0, 143, 300, 105, 0, "#a9e087") +
      many(2, (i: number) =>
        G(
          i ? 270 : 25,
          145,
          L("M0 27V-50", "#b56744", 12) +
            E(-10, -40, 29, "#56b677") +
            E(7, -55, 31, "#62bd75") +
            E(23, -35, 25, "#74c96e") +
            E(-6, -69, 21, "#8ed673") +
            E(8, -40, 7, "#ff963c") +
            E(-16, -48, 7, "#ffa844") +
            E(11, -66, 7, "#ff9d47"),
        ),
      ) +
      many(
        10,
        (i: number) =>
          R(i * 32 - 10, 5, 32, 46, 16, "#7450481c") +
          R(i * 32 - 10, -20, 32, 66, 16, i % 2 ? "#fff4d5" : "#ff726e") +
          R(i * 32 - 10, -22, 32, 56, 1, i % 2 ? "#fffced" : "#ff9281"),
      ) +
      G(98, 190, animal(0, done ? "happy" : "open"), 1.04, -8) +
      G(204, 192, animal(1, "happy", 1), 1.02, 4) +
      R(0, 176, 300, 84, 4, "#d28657") +
      R(0, 173, 300, 63, 3, "#ffcd8e") +
      G(
        147,
        208,
        E(0, 3, 66, "#e5a16c", 16) +
          E(0, 0, 66, "#fff", 16) +
          E(0, 0, 53, "#f7e9da", 10) +
          G(-17, -6, bun, 1.09, -8) +
          G(27, -5, cookie, 0.81, 15),
      ) +
      G(47, 192, cup, 1.24, -4) +
      G(251, 192, cup, 1.24, 6) +
      shine(210, 199, 1) +
      shine(85, 182, 0.8) +
      (done ? gem(151, 66, 0.96, 7) : heart(147, 66, 0.55, coral, 13)),
  )
const easel = G(
  0,
  0,
  L("M-31 56L-8-63M29 56L8-63", "#b47144", 10) +
    R(-52, -49, 104, 88, 6, "#c98751") +
    R(-49, -52, 98, 84, 4, "#fffdf0") +
    R(-55, 31, 110, 8, 3, "#f4b164") +
    L(
      "M-30 5Q-34-33-30-35L-16-26Q1-31 14-28L29-36Q36-14 30 5Q23 23-4 20T-30 5M-16-6Q-12-14-8-6M8-6Q12-14 15-6M-6 6Q-2 11 0 4Q3 11 7 4M-37-1l12 3M24 1l14-3M-37 8l12-1M24 6l13 4",
      "#eb8438",
      3.1,
    ) +
    heart(1, 0, 0.18),
)
const brush = G(
  0,
  0,
  L("M0 12v-32", "#7955dd", 5) + L("M0-17v-6", "#afb4cf", 6) + P("M-3-23C-10-33 2-32-1-41Q10-31 4-23Z", "#ff5975"),
)
const portraits = (done: boolean) =>
  picture(
    R(0, 0, 300, 248, 0, "#ffdfae") +
      R(0, 166, 300, 84, 0, "#f4b47a") +
      R(-12, 14, 127, 121, 51, "#fff4db") +
      R(-12, 22, 118, 112, 47, "#8fd7ff") +
      E(40, 59, 21, "#ffea8b") +
      cloud(28, 89, 0.89) +
      R(0, 103, 116, 39, 3, "#fff4db") +
      R(51, 20, 6, 90, 0, "#fff4db") +
      G(250, 63, R(-48, -35, 96, 70, 9, "#ce8654") + R(-43, -30, 86, 60, 5, "#fff5d6") + gem(0, -3, 1.1), 1, 6) +
      E(150, 218, 150, "#fb9579", 22) +
      E(150, 213, 141, "#ffc7aa", 19) +
      G(149, 151, easel, 1.22, -4) +
      G(56, 204, animal(0, done ? "happy" : "open"), 0.93, -4) +
      G(82, 188, brush, 1.3, 37) +
      E(80, 189, 9, coat[0]) +
      G(247, 202, animal(1, "happy"), 0.94, 6) +
      G(212, 192, brush, 1.37, -41) +
      E(213, 194, 9, coat[1]) +
      E(148, 220, 39, "#ba735d", 12) +
      E(148, 216, 39, "#ffedcf", 12) +
      many(5, (i: number) =>
        E(124 + i * 12, 215 + Math.sin(i) * 3, 5, ["#f95f69", "#ffba3f", "#68c68d", "#6ab9fb", "#ad7efa"][i], 4),
      ) +
      (done ? gem(149, 48, 1.1, 6) : star(148, 42, 0.78, gold, -12)) +
      shine(181, 56) +
      shine(127, 28, 0.75),
  )
export const pairIcon = svg(heart(22, 30, 0.96, "#ff94ba", -17) + gem(41, 32, 1, 15) + shine(39, 11, 0.59, "#9870ed"))
export const locked = svg(
  L("M7 12V9a5 5 0 0 1 10 0v3", "#697689", 2.6) + R(4, 10, 16, 12, 3, "#697689") + L("M12 15v2", W, 2),
  "0 0 24 24",
)
export const jarArt = svg(
  E(48, 88, 36, "#dfd5f6", 5) +
    R(18, 17, 60, 62, 15, "#9fc6e7") +
    R(12, 26, 72, 60, 17, "#95c8ed") +
    R(12, 23, 72, 60, 17, "#d6f3ff") +
    G(36, 45, R(-18, -9, 36, 18, 4, "#ffbc49") + L("M-10-3H7m-17 6H1", cream, 3), 1, -20) +
    G(61, 50, R(-18, -10, 36, 20, 4, "#9880f8") + daisy(6, 0, 0.78), 1, 24) +
    G(44, 66, R(-23, -10, 46, 20, 4, "#64d4ac") + L("M-12-3H9m-21 6H2", cream, 3), 1, -6) +
    R(16, 6, 64, 17, 6, "#bb6635") +
    R(16, 4, 64, 14, 5, "#ffa459") +
    R(21, 6, 52, 4, 2, "#ffcf85") +
    L("M18 37v20m0 7v3", W, 4) +
    gem(48, 53, 0.99, 5) +
    shine(75, 33, 0.87) +
    shine(6, 27, 0.67, "#d392ff"),
  "0 0 96 96",
)
const sea =
  R(0, 0, 300, 248, 0, "#ffaca3") +
  R(0, 57, 300, 120, 0, "#ffc493") +
  E(146, 116, 49, "#ffe19f") +
  E(146, 116, 40, "#fff6bf") +
  cloud(241, 66, 0.72) +
  cloud(59, 39, 0.6) +
  P("M0 132Q39 73 93 123L150 135Q236 85 300 116V180H0Z", "#a777ad") +
  R(0, 131, 300, 118, 0, "#998add") +
  R(0, 150, 300, 100, 0, "#87afea") +
  L("M112 135h65m-49 8h32m-45 10h67m-50 9h39", "#ffe3a2", 5) +
  L("M220 85q6 -3 11 4q4 -9 12 -9M244 102q3 -3 8 0q2 -6 8 -6", "#996a9b", 3)

const path =
  P("M0 171Q61 153 142 180Q238 146 300 170V250H0Z", "#499c7b") +
  P("M0 181Q67 165 157 193Q248 171 300 181V250H0Z", "#83cb7b") +
  P("M-2 222Q70 176 155 199Q235 213 302 188V250H-2Z", "#ffdb95") +
  E(149, 221, 96, "#e8ac64", 11) +
  daisy(38, 208, 0.8) +
  daisy(274, 223, 1.2, "#ff91ab") +
  daisy(258, 231, 0.7)

function sunset(done: boolean): string {
  return picture(
    sea +
      path +
      G(120, 215, animal(0, done ? "happy" : "open"), 0.95, -10) +
      G(202, 217, animal(1, "happy"), 0.93, 9) +
      E(162, 197, 10, coat[0]) +
      E(176, 197, 10, coat[1]) +
      (done ? gem(159, 77, 1.25) : heart(162, 88, 0.72, coral, 10)) +
      shine(91, 90, 0.85) +
      shine(201, 71, 0.65),
  )
}

const telescope =
  L("M0 0l-16 45M0 0l20 42M0 0v44", "#654c89", 6) +
  G(
    0,
    -4,
    R(-49, -5, 30, 10, 4, "#52428a") +
      R(-28, -10, 54, 20, 4, "#90b1fa") +
      R(6, -14, 45, 28, 4, "#f79757") +
      R(43, -19, 12, 38, 4, "#7762b3") +
      R(-34, -9, 9, 18, 2, "#ffd16e") +
      L("M14 -7h21", cream, 3),
    1,
    -35,
  ) +
  E(0, 0, 9, gold)
function stars(done: boolean): string {
  return picture(
    night +
      R(0, 180, 300, 70, 0, "#458f87") +
      E(150, 235, 170, "#81c88d", 40) +
      L("M77 47L113 72L148 63L178 99L211 75", "#cfc2ff", 2.5) +
      [
        [77, 47],
        [113, 72],
        [148, 63],
        [178, 99],
        [211, 75],
      ]
        .map(([x, y]) => shine(x, y, 0.72, "#fff79a"))
        .join("") +
      G(89, 216, animal(0, "happy"), 0.96, 7) +
      G(216, 218, animal(1, done ? "happy" : "open", 3), 0.93, -6) +
      G(141, 183, telescope, 0.92) +
      (done ? gem(152, 61, 0.95) : star(149, 62, 0.62)),
  )
}

function colours(done: boolean): string {
  const flowers = ["#ffab2e", "#f8648b", "#9574ec", "#fff095"]
  const camera =
    R(-12, -21, 24, 14, 4, "#52439b") +
    R(-26, -15, 52, 34, 8, "#8569e6") +
    R(-21, -10, 42, 10, 3, "#ab9bf6") +
    E(0, 2, 14, cream) +
    E(0, 2, 10, "#434977") +
    shine(2, -1, 0.52)
  return picture(
    R(0, 0, 300, 249, 0, "#85d7fe") +
      E(234, 53, 31, "#fff28f") +
      cloud(45, 71, 0.87) +
      cloud(242, 96, 0.68) +
      E(81, 195, 166, "#60bf8b", 102) +
      E(277, 189, 145, "#a1d877", 76) +
      path +
      many(16, (i: number) => daisy((i * 53) % 310, 123 + ((i * 19) % 72), 0.8, flowers[i % 4])) +
      G(122, 219, duo([3, 1], done ? "happy" : "open"), 1, -4) +
      G(150, 203, camera, 0.95, 8) +
      G(241, 209, daisy(0, -5, 2.45, "#ff668a") + daisy(26, 1, 1.5, "#ff99aa") + daisy(9, 18, 1.9, "#ffaaca")) +
      (done ? gem(133, 69, 1.17) : heart(120, 73, 0.69, coral, -9)),
  )
}

function counter(done: boolean): string {
  return (
    R(0, 0, 300, 248, 0, "#ffe2b8") +
    many(10, (i: number) => L("M" + i * 35 + " 0v180", "#fff3da", 3)) +
    many(6, (i: number) => L("M0 " + i * 35 + "h300", "#fff3da", 3)) +
    L("M0 2Q150 90 300 3", "#ef8e84", 4) +
    many(9, (i: number) => {
      const x = 19 + i * 33
      return G(
        x,
        2 + 181 * (x / 300) * (1 - x / 300),
        P("M-12 0H12L0 22Z", ["#ff7591", "#63c9b7", "#a37ef4"][i % 3]),
        1,
        15 - 4 * i,
      )
    }) +
    G(78, 181, animal(0, done ? "happy" : "open"), 1.09, -6) +
    G(229, 185, animal(1, "happy", 2), 1.06, 6) +
    R(0, 169, 300, 83, 0, "#db8754") +
    R(0, 167, 300, 68, 0, "#ffbb77") +
    E(152, 213, 94, "#db8851", 18) +
    E(152, 209, 91, W, 17) +
    E(152, 207, 78, "#ffe7d0", 13)
  )
}
const cherry = L("M0 -4q0 -14 10 -18", "#348967", 3) + E(0, 0, 9, coral) + E(-3, -3, 2.5, W)
function sundae(done: boolean): string {
  return picture(
    counter(done) +
      R(145, 178, 14, 32, 6, "#65b1cf") +
      E(152, 209, 31, "#bdeaff", 6) +
      G(
        151,
        152,
        G(30, -24, bun, 0.8, 47) +
          E(-24, 2, 27, "#81daba") +
          E(23, 0, 28, "#ff87a8") +
          E(0, -27, 26, "#fff5d1") +
          P("M-26-30Q-17-64 11-51Q26-44 26-25Q22-17 15-25L10-32Q4-20-8-31Q-24-10-26-30", "#8f4c36") +
          G(2, -55, cherry) +
          P("M-57 0H57Q47 43 0 41Q-43 40-57 0", "#75b8de") +
          R(-60, -3, 120, 10, 5, "#c1eeff") +
          heart(0, 18, 0.55, W),
      ) +
      shine(82, 160) +
      shine(223, 142, 0.8) +
      (done ? gem(150, 53, 1.13) : ""),
  )
}
function breakfast(done: boolean): string {
  return picture(
    counter(done) +
      many(5, (i: number) =>
        G(
          145 + (i % 2) * 7,
          201 - i * 14,
          E(0, 0, 61, "#c37636", 14) + E(0, -5, 62, "#ffe08c", 15) + E(0, -8, 58, "#f6a542", 12),
        ),
      ) +
      P(
        "M112 134Q152 115 192 136L184 146V167Q175 176 171 165V152Q156 147 154 159Q152 170 144 163V148Q125 148 112 134",
        "#ce7736",
      ) +
      G(148, 131, R(-14, -11, 29, 17, 4, "#ffed89") + R(-14, -14, 29, 14, 4, "#fffbc2"), 1, -9) +
      G(178, 120, cherry) +
      G(40, 193, cup, 1.27, -5) +
      G(259, 193, cup, 1.28, 6) +
      (done ? gem(153, 79, 1.14) : heart(151, 85, 0.61, coral, -9)),
  )
}

function postcards(done: boolean): string {
  const letter =
    R(-63, -43, 128, 91, 4, "#c97758") +
    R(-64, -47, 128, 91, 4, cream) +
    R(-55, -38, 59, 73, 4, "#8bd9fa") +
    E(-38, -15, 14, gold) +
    P("M-55 6L-27-15L4 9V35H-55Z", "#64c89a") +
    R(32, -38, 23, 27, 3, "#f890b1") +
    heart(43, -25, 0.39, W) +
    L("M16 4h38M16 14h38M16 24h27", "#dfad83", 3)
  return picture(
    R(0, 0, 300, 250, 0, "#ffcbcd") +
      many(11, (i: number) => L("M" + i * 30 + " 0v250", "#ffdfdd", 2)) +
      R(0, 148, 300, 101, 0, "#ce7a54") +
      R(0, 145, 300, 88, 0, "#ffb878") +
      G(94, 161, animal(0, "happy"), 1.12, -9) +
      G(208, 158, animal(1, done ? "happy" : "open", 1), 1.1, 6) +
      G(97, 184, letter, 0.99, -12) +
      G(211, 180, letter, 0.95, 13) +
      shine(34, 89, 1.1) +
      shine(264, 84) +
      (done ? gem(154, 35, 1.08) : heart(148, 50, 0.64, coral, 15)),
  )
}

export const paint: Record<IdeaId, (done: boolean) => string> = {
  movie: picnic,
  pastry: cafe,
  portraits,
  sunset,
  sundae,
  postcards,
  stars,
  breakfast,
  colours,
}

export function waitingArt(looks: Pair<number>, empty: boolean): string {
  const scene = room(looks, empty ? "open" : "happy")
    .replace(/^<svg[^>]*>/, "")
    .replace(/<\/svg>$/, "")
    .replaceAll("bay", "date-bay")
  return svg(scene + R(0, 319, 390, 90, 0, "#f3c082") + (empty ? "" : G(150, 209, mail, 1.23, -5)), "0 0 390 404")
}

export function missionArt(character: Seat, look: number): string {
  return svg(
    G(150, 171, animal(character, "wink", look), 1.36) +
      G(113, 97, mail, 1.14, -3) +
      gem(81, 69, 0.62, -12) +
      gem(222, 46, 0.71, 11) +
      star(200, 155, 0.59, gold, 10),
    "0 0 300 201",
  )
}
