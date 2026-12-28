import { animal, cloud, coat, coral, duo, E, G, gem, heart, L, mail, many, P, R, shine, svg, W } from "../art.ts"
import type { Pair, Seat } from "../core.ts"

const creamColors = [
  ["#ff9abe", "#ed628c", "#ffcee2"],
  ["#89e6ca", "#42bba8", "#cbf8da"],
  ["#b96c52", "#87443b", "#dfa085"],
]
export function scoop(i: number) {
  const [fill, shade, shineColor] = creamColors[i]
  return (
    E(0, 7, 30, shade, 23) +
    E(0, 1, 29, fill, 26) +
    many(4, (j: number) => E(-23 + 15 * j, 14 + (j % 2) * 2, 9, fill)) +
    L("M-19-10Q-15-17-5-18", shineColor, 5) +
    (i === 1
      ? many(7, (k: number) =>
          G(((k * 11) % 38) - 18, ((k * 19) % 29) - 13, R(-3, -2, 7, 4, 1, "#613736"), 1, 27 * k),
        )
      : i === 0
        ? many(6, (k: number) => E(((k * 9) % 35) - 15, ((k * 17) % 23) - 9, 2, "#e35780", 2.5))
        : L("M-14 5q7 4 14 0m8-6 7-2", shade, 3))
  )
}
const cherries =
  L("M-11 10Q-13-6 9-20Q9-3 15 7", "#43944c", 3.4) +
  P("M5-15Q-12-31-19-18Q-9-8 5-15", "#55bd6d") +
  E(-10, 10, 12, "#cc204b") +
  E(-11, 8, 11, "#ff3d5f") +
  L("M-17 7l2-3", "#ffb8bf", 3.1) +
  E(13, 9, 10, "#e52c50") +
  E(11, 6, 8, "#ff4d5d") +
  E(8, 3, 2.4, "#ffbac3")
const sprinkles = many(18, (k: number) =>
  G(
    ((k * 13) % 47) - 23,
    ((k * 17) % 34) - 15 + (k % 3) * 1.3,
    L("M-3 0h6", ["#ff4368", "#ffa628", "#1aabdb", "#875df6", "#ffc739"][k % 5], 4),
    1,
    k * 41,
  ),
)
const sauce =
  P(
    "M-27 0Q-20-16 0-16Q22-16 28 0Q29 6 23 6Q17 5 17 13Q16 24 10 16Q8 14 8 5Q8 1 2 6Q-2 8-7 5Q-13 2-14 12Q-17 19-21 10L-21 5Q-30 7-27 0",
    "#6c332e",
  ) + L("M-16-6q5-4 14-5", "#aa624a", 3.2)
export const toppingsArt = [cherries, sprinkles, sauce]
const wafer =
  R(-5, -29, 10, 65, 4, "#d98041") +
  R(-5, -29, 8, 63, 4, "#ffda83") +
  many(5, (j: number) => L("M-4 " + (j * 11 - 23) + "l7 6", "#c3663e", 3.3))
export function sundae([a, b]: Pair<number>) {
  return (
    E(0, 72, 45, "#a850552f", 6) +
    R(-8, 39, 16, 28, 5, "#6ac4ed") +
    R(-4, 41, 7, 27, 3, "#d6fbff") +
    E(0, 69, 25, "#6cb2da", 6) +
    E(0, 66, 23, "#c6f5ff", 5) +
    G(29, -27, wafer, 1.1, 26) +
    G(-24, 6, scoop(a), 0.85, -9) +
    G(21, 5, scoop(a), 0.95, 15) +
    G(-3, -17, scoop(a), 1.1) +
    G(-4, b === 0 ? -50 : b === 1 ? -27 : -29, toppingsArt[b], b === 0 ? 1.04 : 1.16, -8) +
    P("M-53 14H53Q49 54 0 54Q-45 54-53 14", "#6eb8dc") +
    P("M-49 15H49Q43 47 0 48Q-43 48-49 15", "#b5edf9") +
    R(-55, 11, 110, 10, 5, "#d8f7fe") +
    L("M-36 25q6 11 17 13", W, 4) +
    gem(2, 30, 0.65, 6)
  )
}
export function parlour(
  i: Seat,
  menu: Pair<number>,
  reveal: Pair<Pair<number>> | null,
  waiting: boolean,
  petId: Seat,
  look: number,
) {
  const ice = i === 0 ? "#ff7c89" : "#48bfac",
    bg = i === 0 ? "#ffebd2" : "#d5f5ed"
  const shop =
    R(0, 0, 390, 384, 0, bg) +
    R(0, 128, 390, 188, 0, "#95dbf7") +
    cloud(89, 204, 0.87) +
    cloud(285, 175, 0.69) +
    E(41, 189, 24, "#fff39e") +
    P("M0 248Q45 204 108 236T221 219Q310 184 390 232V327H0Z", "#68c8b7") +
    R(0, 266, 390, 44, 0, "#5abbb3") +
    many(2, (k: number) =>
      G(k * 362 + 14, 139, R(-8, 0, 16, 154, 4, "#b85c3b") + R(-8, 0, 11, 150, 4, "#e89a62")),
    ) +
    many(9, (k: number) =>
      G(
        k * 44 - 3,
        104,
        R(0, 10, 44.4, 50, 22, "#70465d21") +
          R(0, 0, 44.4, 48, 21, k % 2 ? "#fff6dc" : ice) +
          R(0, 0, 44.4, 25, 1, k % 2 ? "#fffdf2" : ice) +
          R(0, 0, 44.4, 5, 1, "#ffffff35"),
      ),
    )
  const counter =
    R(0, 280, 390, 104, 0, "#dd8053") + R(0, 281, 390, 54, 1, "#ffc581") + R(0, 332, 390, 9, 4, "#ffdb95")
  const pet = G(112, 282, animal(petId, waiting ? "wink" : "happy", look), 1.17, -6)
  const front =
    G(255, 245, waiting ? G(-46, -30, mail, 1.45, -4) : sundae(menu), 1.13, waiting ? 3 : 0) +
    E(81, 282, 12, coat[petId], 11) +
    E(145, 282, 12, coat[petId], 11) +
    shine(319, 196, 1.27) +
    shine(188, 260, 0.82) +
    shine(344, 245, 0.75) +
    heart(164, 182, 0.55, coral, 12) +
    heart(150, 166, 0.29, coral, -8)
  return svg(
    shop +
      (reveal
        ? G(195, 283, duo([0, 0], "happy"), 1.03) +
          counter +
          G(61, 262, sundae(reveal[0]), 0.88, -6) +
          G(327, 262, sundae(reveal[1]), 0.88, 6) +
          gem(195, 176, 0.84, 7) +
          shine(106, 205) +
          shine(287, 191)
        : pet + counter + front),
    "0 104 390 255",
  )
}
