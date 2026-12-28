import {
  many,
  svg,
  E,
  R,
  P,
  L,
  G,
  cls,
  sym,
  W,
  cream,
  ink,
  coral,
  gold,
  shine,
  heart,
  gem,
  daisy,
  star,
  mail,
  face,
  coat,
  animal,
  cloud,
} from "../art.ts"
import type { GameId, Seat, Pair } from "../core.ts"
import { catalog } from "./catalog.ts"
import type { View } from "./server.ts"
import { sundae } from "./sundae-art.ts"

export { parlour, scoop, toppingsArt } from "./sundae-art.ts"

const carrot = G(
  0,
  -2,
  L("M0-9v-14M-1-8l-9-10M1-8l8-11", "#49bc6e", 6) +
    P("M-12-6Q-12-13 0-13Q15-13 12-4Q4 24 0 24Q-4 24-12-6", "#ff8739") +
    L("M-9-4h6m11 5H3m-7 7h3", "#ffb239", 3.2),
  1,
  42,
)
const ball =
  E(0, 0, 21, "#ef657e") +
  P("M-3-21Q-7-13 3-9Q20-3 17 12A21 21 0 0 0-3-21", "#ffdb61") +
  P("M-20-5Q-7-12 6-4Q12 0 11 17A21 21 0 0 1-20-5", "#61c2ff") +
  P("M-20-5Q-10-8-2-5Q-17-1-10 18A21 21 0 0 1-20-5", "#ffdf64") +
  E(2, -5, 5, W, 3.5) +
  L("M-10-13l-3 3", "#fff7da", 4)
const leaf = G(
  0,
  0,
  many(3, (i: number) => G(0, 0, E(0, -6, 5.7, "#58bd72", 6), 1, i * 120)) +
    L("M2 3q1 4 7 8", "#58bd72", 3) +
    E(0, 0, 3, "#97d95a"),
  0.97,
  -24,
)
const bunny = (happy = false, action = -1) => {
  const ears = sym(0, 0, G(17, -24, E(0, -12, 10, "#fffdf4", 25) + E(0, -14, 5, "#ffb3ad", 15), 1, 12))
  const facePaint =
    sym(
      0,
      0,
      E(22, -4, 6.4, "#ffaaa8", 4) +
        (happy ? L("M8-9q5-8 10 0", "#37273d", 3.8) : E(13, -11, 4.2, "#37273d", 5.6) + E(14, -13, 1.5, W)),
    ) +
    L("M-5-2q1 5 5 1q4 4 5-1", "#644053", 2.25) +
    E(0, -4, 3, "#e47486", 2.45)
  const item =
    action === 0
      ? G(-2, 17, carrot, 0.68, -8)
      : action === 1
        ? G(4, 17, ball, 0.72)
        : action === 2
          ? gem(0, 14, 0.68)
          : ""
  return (
    E(27, 21, 10, "#fff6e5") +
    E(0, 15, 25, "#fff7e9", 24) +
    sym(0, 0, E(14, 33, 11, "#fffdf4", 7)) +
    ears +
    R(-34, -36, 68, 49, 24, "#fffdf4") +
    E(0, -6, 35, "#fffdf4", 20) +
    facePaint +
    G(21, -35, leaf, 0.86, 19) +
    item +
    sym(0, 0, G(14, 17, E(0, 0, 7, "#fffdf4", 8.8), 1, 29))
  )
}

const spots = [
  [90, 99, 85],
  [280, 133, 117],
  [61, 221, 105],
  [192, 280, 92],
  [319, 324, 76],
  [80, 391, 99],
]
const hatBand =
  R(-34, -7, 68, 15, 7, "#f5ac38") + R(-21, -27, 42, 28, 11, "#ffd36a") + R(-21, -12, 42, 9, 3, "#ff7566")
const shell = G(
  0,
  0,
  many(5, (j: number) => G(0, 17, E(0, -20, 11, j % 2 ? "#ff967e" : "#ffb3a7", 23), 1, j * 30 - 60)) +
    R(-14, 14, 28, 10, 4, "#f88579") +
    shine(-10, -13, 0.62),
)
export function beachView(beach: View["beach"]) {
  const different = (k: number) => beach.scene[k]
  const kite = G(
    90,
    97,
    L("M0 31q20 21 14 40t13 33", "#796580", 2) +
      G(12, 57, P("M-9-6L9 6V-6L-9 6Z", coral), 1, -12) +
      P("M0-37L31-7L0 37L-31-7Z", different(0) ? "#8d6aff" : "#ff5964") +
      P("M0-37L31-7H0V37L-31-7H0Z", "#ffda42"),
    1,
    18,
  )
  const boat = G(
    281,
    141,
    L("M-45 31h93", "#dffbff", 6) +
      L("M0 19v-77", "#8c5060", 4) +
      P("M-39 10H-5V-48Z", "#fff8d8") +
      P("M5 10V-54L39 10Z", different(1) ? "#ff786d" : "#3c77cd") +
      P("M-48 14H49Q39 34 29 34H-29Q-39 34-48 14", "#ff9a41") +
      L("M-23 24h39", "#ffd461", 5),
    0.92,
  )
  const pail = G(
    61,
    223,
    L("M-15-18Q0-63 19-15", W, 5) +
      P("M-24-14H24L20 20Q0 27-19 20Z", different(2) ? "#ef6597" : "#48adf4") +
      R(-28, -19, 56, 10, 5, "#fff5da") +
      star(0, 3, 0.64, "#fff599", 9),
    1.1,
    -6,
  )
  const sand =
    R(0, 0, 390, 461, 0, "#98e0ff") +
    E(209, 38, 30, "#ffe884") +
    cloud(14, 54, 0.62) +
    cloud(339, 46, 0.96) +
    cloud(178, 118, 0.53) +
    R(0, 144, 390, 270, 0, "#30bce7") +
    P("M0 182Q87 144 177 198T390 185V255H0Z", "#4ed6de") +
    L("M24 166h24m89 9h35m166 12h23M283 213h26", "#b5f7ed", 4) +
    P("M0 196Q70 159 181 226T390 202V461H0Z", "#ffe0a2") +
    L("M0 196Q70 159 181 226T390 202", "#fffdf0", 9) +
    many(20, (j: number) => E((j * 79 + 23) % 380, 258 + ((j * 59) % 210), 3 + (j % 4), "#f8c87a", 2.6))
  const pair =
    G(
      211,
      363,
      E(0, 24, 80, "#dc9964", 10) +
        G(0, 0, bunny(true), 1.33) +
        G(-19, -66, hatBand, 1, -7) +
        (different(3) ? gem(-15, -84, 0.46, -11) : daisy(-15, -84, 0.95, W)),
    ) +
    G(317, 327, ball, 1.45, different(4) ? 157 : 0) +
    G(83, 393, different(5) ? star(0, 0, 1.9, "#ff8c7c", 17) : shell)
  const marks = spots
    .map(([x, y, d], k) =>
      beach.found.includes(k)
        ? '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="' +
          d / 2 +
          '" fill="#ffffff19" stroke="#fff" stroke-width="5"/>' +
          G(x + d * 0.32, y - d * 0.34, E(0, 0, 15, "#23b978") + L("M-7 0l5 5L7-6", W, 4))
        : beach.wrong === k
          ? G(x, y, E(0, 0, 16, "#505471") + L("M-5-5l10 10m0-10l-10 10", W, 3.5))
          : "",
    )
    .join("")
  return svg(sand + kite + boat + pail + pair + marks, "0 0 390 461")
}
const nightSky =
  R(0, 0, 390, 560, 0, "#312c70") +
  E(195, 487, 341, "#453993", 348) +
  E(199, 565, 307, "#6356ac", 293) +
  many(74, (k: number) =>
    shine((k * 47 + 12) % 389, (k * 101 + 30) % 534, k % 6 === 0 ? 0.65 : 0.29, k % 3 ? "#fff" : "#ad99ff"),
  ) +
  G(62, 504, animal(1, "happy"), 0.78, -6) +
  G(325, 504, animal(0, "wink"), 0.78, 9) +
  G(-5, 523, cloud(16, 20, 1.52) + cloud(164, 30, 1.18)) +
  G(373, 504, cloud(0, 25, 1.14)) +
  gem(194, 467, 0.75, 7) +
  shine(159, 454, 0.71) +
  shine(219, 474, 0.49)
const biscuit =
  E(0, 4, 31, "#bd6539") +
  E(0, 0, 31, "#ed9042") +
  E(0, -2, 28, "#ffbb58") +
  L("M-22-11Q-15-24 1-25", "#ffdd85", 4.7) +
  many(9, (k: number) =>
    G(
      0,
      0,
      E(k < 6 ? 20 : 8, 0, k % 2 ? 3.85 : 4.6, k % 3 ? "#8b442e" : "#663447"),
      1,
      k < 6 ? 56 * k : 126 * k,
    ),
  )
const medal =
  E(0, 4, 27, "#d77f20") +
  E(0, 0, 27, gold) +
  E(0, 0, 21, "#ffac23") +
  star(0, -1, 0.83, "#fff5a2", -9) +
  L("M-19-14Q-15-20-8-21", "#fff7bd", 4)
const crown = G(
  0,
  0,
  P("M-20-9L-10-1L0-16L10-1L20-9L15 11H-15Z", "#ffcb28") +
    R(-16, 6, 32, 7, 3, "#ec8c27") +
    sym(0, 0, E(19, -9, 4, "#ffde58")) +
    E(0, -15, 5, "#ffc02d") +
    gem(0, 0, 0.4),
  1,
  -11,
)
const goggles =
  R(-46, -13, 92, 25, 13, "#403352") +
  P("M-45 0l-4 14 17-6M45 0l3 14-17-6", "#403352") +
  sym(0, 0, E(21, 0, 11, W, 9) + E(18, 1, 6, "#302638") + E(16, -2, 2, W))
const grip =
  L("M0-37V0M0-4L-27 13L-21 32L-10 36M0-4L27 13L21 32L10 36", "#665096", 7) +
  L("M0-37V0M0-4L-27 13L-21 32L-10 36M0-4L27 13L21 32L10 36", "#ffd76a", 4) +
  E(0, -2, 12, "#8661d4") +
  E(0, -4, 8, "#ff9ebb")
const pennant =
  R(-11, -32, 22, 64, 4, "#fff2c1") +
  R(-8, -28, 16, 42, 2, "#fa9c4d") +
  R(-8, 10, 16, 8, 1, "#684b58") +
  R(-8, 18, 16, 11, 3, "#fc817d") +
  P("M-10-30L0-48L10-30Z", "#ffcb86") +
  P("M-5-40L0-48L5-40Z", ink)
const clapper =
  R(-34, -15, 68, 48, 6, "#393855") +
  R(-34, -17, 68, 13, 1, "#25243b") +
  G(
    -34,
    -17,
    R(0, -11, 68, 12, 2, ink) + many(4, (j: number) => P("M" + (j * 16 + 6) + "-11h8l-5 12h-8Z", W)),
    1,
    -14,
  ) +
  many(4, (j: number) => P("M" + (j * 16 - 28) + "-17h8l6 12h-8Z", W)) +
  heart(0, 10, 0.62)
const compass =
  E(0, 0, 33, "#ff7caa") +
  E(0, 0, 27, "#fff9e6") +
  many(12, (j: number) => G(0, 0, L("M0-21v4", "#fca5bc", 3), 1, 30 * j)) +
  G(0, 0, P("M-6 0L0-24L6 0Z", "#f44f76") + P("M-6 0L0 24L6 0Z", "#4faafa"), 1, 44) +
  E(0, 0, 5, ink)
const blueCard =
  G(
    -9,
    1,
    R(-21, -29, 42, 58, 6, "#8362da") +
      R(-21, -32, 42, 58, 6, "#fff") +
      R(-18, -29, 36, 52, 5, "#a58bff") +
      star(0, -1, 0.83),
    1,
    -17,
  ) +
  G(
    10,
    6,
    R(-21, -29, 42, 58, 6, "#6796ce") +
      R(-21, -32, 42, 58, 6, W) +
      R(-18, -29, 36, 52, 5, "#76c8ff") +
      gem(0, -2, 0.78),
    1,
    13,
  )
const wildflower = (tone = "#ff6397") =>
  many(6, (j: number) => G(0, 0, E(0, -14, 10, tone, 13), 1, j * 60)) +
  E(0, 0, 12, "#ffcf39") +
  sym(0, 0, E(4, -1, 1.45, ink, 2.5)) +
  L("M-2 3Q0 6 2 3", ink, 1.55)
const letterTile = (letter: string, x: number, y: number, a: number) =>
  G(
    x,
    y,
    R(-18, -17, 36, 40, 8, "#247e67") +
      R(-18, -21, 36, 39, 8, cream) +
      '<text fill="#265e53" text-anchor="middle" y="9" style="font:630 29px Snoodle Fredoka,sans-serif">' +
      letter +
      "</text>",
    1,
    a,
  )
const letterFlower =
  letterTile("A", -13, -6, -13) + letterTile("B", 12, 11, 9) + G(20, -20, wildflower(), 0.61)
const illustrationsForGames: Record<GameId, string> = {
  shop: G(0, 0, sundae([0, 0]), 0.54),
  beach: G(0, 2, ball, 1.56),
  stars: star(0, 0, 1.85) + shine(-10, -7, 0.69),
  cookies: biscuit,
  claw: G(0, 7, face(0, "happy"), 0.49) + G(0, -24, grip, 0.8),
  bunny: G(0, 10, bunny(), 0.74),
  signals: G(-33, -30, mail, 1, -9) + heart(19, -24, 0.61),
  pairs: blueCard,
  auction: G(-11, 1, medal, 0.95) + G(16, 7, medal, 0.9),
  sketch: G(2, 4, pennant, 1, 36) + star(-21, -15, 0.58),
  radar: compass,
  plot: clapper,
  bloom: letterFlower,
}
export const sticker = (id: GameId, s = 0.92) => svg(G(44, 44, illustrationsForGames[id], s), "0 0 88 88")
export function cover(id: GameId) {
  const cookies = id === "cookies"
  const sky =
    R(0, 0, 350, 192, 0, catalog[id].shade) +
    E(175, 184, 247, catalog[id].accent, 109) +
    E(173, 196, 184, "#ffffff42", 68)
  const lights = many(17, (j: number) =>
    shine(11 + ((j * 47) % 332), 12 + ((j * 37) % 133), ((j % 4) + 1) * 0.24),
  )
  const stage =
    R(0, 145, 350, 47, 1, "#f9b063") + R(0, 145, 350, 27, 0, "#ffda8c") + R(0, 171, 350, 7, 0, "#ee914a")
  const two = G(81, 153, animal(0, "wink"), 1.06, -6) + G(264, 153, animal(1, "happy"), 1.05, 8)
  const heist =
    G(96, 153, animal(0, "open"), 1.1, -9) +
    G(80, 85, goggles, 1.14, -2) +
    G(255, 153, animal(1, "open"), 1.11, 9) +
    G(270, 83, goggles, 1.11, 3)
  const props = G(175, 99, illustrationsForGames[id], id === "claw" ? 1.52 : 1.49, cookies ? -12 : 5)
  return svg(
    sky +
      lights +
      (cookies ? heist : two) +
      stage +
      E(177, 155, 57, "#b46c442e", 7) +
      props +
      G(97, 145, E(-22, 0, 12, coat[0], 10) + E(19, -13, 12, coat[0], 12)) +
      G(257, 145, E(-22, -12, 12, coat[1], 12) + E(19, 0, 12, coat[1], 10)) +
      shine(132, 38, 1.22) +
      shine(214, 58, 0.92) +
      G(29, 155, cookies ? biscuit : star(0, 0, 1.38, gold), 0.68) +
      G(317, 151, cookies ? biscuit : gem(0, 0, 1), 0.6),
    "0 0 350 190",
  )
}
const pathPoints = [
  [62, 208],
  [151, 178],
  [239, 226],
  [307, 160],
]
export function carnival(n: number) {
  const spokes = G(
    227,
    132,
    E(0, 0, 91, "#b5a5ff") +
      E(0, 0, 85, "#695aca") +
      many(10, (k: number) =>
        G(
          0,
          0,
          L("M0 0V-90", "#aea1fa", 4) +
            G(
              0,
              -90,
              R(-15, -8, 30, 21, 7, k % 2 ? "#fd768c" : gold) + R(-10, -6, 20, 8, 3, "#fefbde"),
              1,
              -k * 36,
            ),
          1,
          k * 36,
        ),
      ) +
      L("M-56 97L0 0L56 97", "#ffbd72", 9) +
      E(0, 0, 19, gold) +
      gem(0, 0, 0.69),
  )
  const artTop = svg(
    R(0, 0, 390, 306, 0, "#5245ae") +
      many(28, (k: number) => shine((k * 57) % 382, (k * 31) % 142, 0.2 + (k % 3) * 0.25)) +
      spokes +
      G(
        70,
        152,
        R(-63, -23, 126, 109, 8, "#ff8b76") +
          many(4, (j: number) => R(-53 + j * 31, -23, 13, 109, 1, "#fff3d2")) +
          P("M-79-16L0-85L79-16Z", coral) +
          star(0, -85, 0.83) +
          P("M-25 6Q0-22 25 6V82H-25Z", "#302b60"),
      ) +
      E(195, 292, 318, "#77ce98", 102) +
      L("M-12 230L62 208Q110 182 151 178T239 226Q280 249 307 160T400 138", "#ffecb3", 16) +
      pathPoints
        .map(([x, y], k) =>
          G(
            x,
            y,
            E(0, 4, 23, "#5541a0") +
              E(0, 0, 23, k < n ? "#35c57b" : W) +
              (k < n ? L("M-8 0l5 6 11-13", W, 5) : star(0, 0, 0.74)),
          ),
        )
        .join("") +
      G(194, 269, bunny(n === 4), 0.91) +
      G(186, 219, n === 4 ? crown : "", 0.69),
    "0 0 390 306",
  )
  return artTop
}
const cup = (k: number) =>
  G(
    0,
    2,
    P("M-21-24H21L28 23H-28Z", ["#ff6779", "#40a9ee", "#9b7af5"][k]) +
      R(-21, -29, 42, 9, 4, ["#ff9fa7", "#82d7ff", "#c8a4ff"][k]) +
      R(-31, 19, 62, 9, 4, ["#e84062", "#1383d0", "#7853df"][k]) +
      star(0, -1, 0.71, W),
  )
const plush = [
  G(0, 0, face(0, "happy"), 0.52),
  G(0, 6, bunny(), 0.46),
  G(0, 0, face(1, "open"), 0.54),
  gem(0, -6, 1.22),
  star(0, -6, 1.32),
]
export function cabinet(s: View["claw"]) {
  const xs = s.phase === "aim" ? 175 : 47 + 64 * s.column
  const body =
    R(4, 0, 342, 187, 21, "#8462d2") +
    R(12, 8, 326, 171, 19, "#563faf") +
    R(20, 16, 310, 150, 12, "#afa0fc") +
    R(21, 102, 308, 63, 12, "#8c7ae1") +
    many(18, (k: number) =>
      shine(31 + ((k * 49) % 290), 39 + ((k * 7) % 89), k % 2 ? 0.38 : 0.64, "#ede0ff"),
    ) +
    many(5, (k: number) =>
      G(
        47 + k * 64,
        131,
        E(0, 9, 28, "#6859be", 10) + (s.prizes.includes(k) ? L("M-10 1l7 8 14-16", W, 5) : plush[k]),
      ),
    ) +
    R(16, 149, 317, 26, 8, "#7654cc") +
    many(5, (k: number) => E(47 + k * 64, 162, 6, s.prizes.includes(k) ? "#70ffa8" : "#ffd362")) +
    L("M44 25h262", "#675397", 6) +
    cls("movingClaw", G(xs, 61, grip, 1.03))
  return svg(body, "0 0 350 190")
}
const water = E(0, 0, 26, "#64b9fa", 18) + E(-10, -9, 12, "#a7e6ff", 4) + E(11, 5, 9, "#99dafc", 3)
const token = G(
  0,
  0,
  E(0, -11, 14, gold) +
    E(0, -11, 6, "#96bf78") +
    R(-4, 0, 8, 26, 4, gold) +
    R(0, 11, 12, 6, 3, gold) +
    R(0, 19, 12, 6, 3, gold),
  1,
  40,
)
const tokens = [
  biscuit,
  illustrationsForGames.shop,
  gem(0, 0, 1.47),
  star(0, 0, 1.54),
  G(0, 0, face(1, "happy"), 0.5),
  ball,
  shell,
  clapper,
  carrot,
  compass,
  G(0, 5, bunny(), 0.53),
  G(-28, -29, mail, 0.9),
]
const artFor = [biscuit, medal, compass, clapper, ball, gem(0, 0, 1.6)]
export const hero = (i: Seat, characters: Pair<Seat>, winner?: number) => {
  const character = (k: Seat) =>
    G(
      k ? 299 : 91,
      167,
      animal(characters[k], winner === k || (winner === undefined && i === k) ? "happy" : "open") +
        G(
          0,
          -56,
          P("M-42-16Q0-11 42-16L41-26Q0-21-41-26Z", k ? "#8858ed" : "#0bb386") +
            star(k ? 17 : -17, -20, 0.38, "#ffdb59"),
          1,
          k ? -6 : 6,
        ),
      1.24,
      k ? 7 : -7,
    )
  const title = winner === undefined ? "VS" : winner === -1 ? "=" : "★"
  const badge = G(
    195,
    92,
    E(0, 5, 30, "#d98918") +
      E(0, 0, 30, "#ffd34f") +
      E(0, 0, 24, "#ffbf22") +
      (winner !== undefined && winner >= 0
        ? G(0, 0, crown, 1.06)
        : '<text text-anchor="middle" y="9" fill="#804124" style="font:650 26px Snoodle Fredoka,ui-rounded,sans-serif">' +
          title +
          "</text>"),
    1,
    -8,
  )
  return svg(
    P("M0 159Q131 92 264 148T390 123V225H0Z", "#fff8") +
      E(195, 226, 310, "#68ce9c", 83) +
      E(90, 177, 64, "#25624427", 9) +
      E(300, 177, 64, "#25624427", 9) +
      character(0) +
      character(1) +
      badge +
      G(30, 39, letterTile("A", 0, 0, 15), 0.77) +
      G(358, 35, letterTile("Z", 0, 0, -9), 0.76) +
      shine(139, 29, 1.05) +
      shine(221, 36, 1.1) +
      shine(247, 129, 1.1) +
      daisy(19, 165, 1.3) +
      daisy(350, 181, 1.1) +
      daisy(167, 162, 0.87),
    "0 0 390 210",
    "duelArt",
  )
}
export {
  bunny,
  spots,
  nightSky,
  crown,
  wildflower,
  letterFlower,
  blueCard,
  cup,
  plush,
  water,
  token,
  tokens,
  artFor,
}
