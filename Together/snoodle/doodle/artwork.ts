import {
  E,
  G,
  L,
  P,
  R,
  W,
  animal,
  cls,
  coat,
  coral,
  daisy,
  duo,
  gem,
  gold,
  heart,
  many,
  shine,
  star,
  svg,
} from "../art.ts"
import type { Pair, Seat, Stroke } from "../core.ts"

const pencil = (color: string, shade: string) =>
  P("M-8-43L-1-64Q0-66 1-64L8-43Z", "#ffdb96") +
  P("M-4-56L-1-64Q0-66 1-64L4-56Z", shade) +
  R(-8, -44, 16, 101, 4, shade) +
  R(-8, -44, 11, 101, 4, color) +
  R(-8, 31, 16, 11, 0, "#f9f2d4") +
  R(-8, 42, 16, 13, 3, "#fb8aa1")
export const graph = many(8, (i: number) => L("M12 " + (23 + 32 * i) + "h296", "#e3ecf9", 1.45))
export const washi = svg(
  R(0, 0, 102, 25, 2, "#ab9af5") + many(7, (i: number) => E(9 + i * 14, 12.5, 3, "#d7caff")),
  "0 0 102 25",
  "tape",
)
const tile =
  R(0, 0, 390, 605, 0, "#ffefcf") +
  R(0, 181, 390, 340, 0, "#fff9e8") +
  many(9, (i: number) => L("M0 " + (181 + 40 * i) + "h390", "#f6e5c6", 3)) +
  many(11, (i: number) => L("M" + 40 * i + " 181v327", "#f6e5c6", 3)) +
  R(0, 375, 390, 220, 0, "#de9567") +
  R(0, 367, 390, 19, 0, "#ffd08e") +
  R(0, 386, 390, 9, 0, "#cd805c") +
  G(
    19,
    358,
    L("M0 2Q4-40-15-83", "#4caa65", 6) +
      P("M3-16Q-5-63-48-58Q-43-24 3-16", "#8ad571") +
      P("M1-24Q43-45 36-79Q-2-63 1-24", "#3db178") +
      P("M0-35Q3-105-40-107Q-42-58 0-35", "#61c566") +
      R(-20, -26, 40, 35, 8, "#ff996a") +
      R(-24, -32, 48, 12, 5, "#ffb675"),
  ) +
  G(
    374,
    337,
    R(-23, -14, 44, 44, 9, "#f58862") +
      R(-26, -15, 50, 10, 4, "#ffbb77") +
      L("M0-12l-7-43M-2-28l21-17", "#4aa46d", 5) +
      daisy(-9, -61, 1.65) +
      daisy(18, -45, 1.5, "#ff97be", W),
  )
const icebox =
  R(43, 118, 304, 500, 36, "#73b7cb") +
  R(43, 114, 295, 500, 36, "#b5ebf2") +
  R(43, 156, 295, 14, 0, "#6abacc") +
  R(43, 168, 295, 380, 24, "#d6f7fb") +
  R(43, 177, 295, 405, 22, "#bcecf4") +
  R(58, 241, 17, 112, 8.5, "#87c9d5") +
  R(56, 236, 16, 111, 8, "#f9fffe") +
  R(61, 243, 4, 91, 2, W) +
  L("M63 143q4-13 19-13h25", "#e4fafd", 6) +
  daisy(90, 419, 1.6, W) +
  star(108, 145, 0.65, "#ac8dff", -13) +
  shine(80, 214, 0.86) +
  shine(319, 286, 0.63) +
  shine(280, 401, 0.68)
export const refrigerator = (who: Seat, artwork: string, finished: boolean, looks: Pair<number>) => {
  const paper =
    R(-114, -92, 228, 194, 10, "#82cad9") +
    R(-114, -97, 228, 194, 10, "#fffef7") +
    '<svg x="-114" y="-97" width="228" height="194" viewBox="0 0 320 272">' +
    graph +
    artwork +
    "</svg>"
  const pet = finished
    ? G(195, 545, duo(looks, "happy"), 1.21)
    : G(
        192,
        541,
        animal(who, "happy", looks[who]) +
          G(33, -19, pencil(who ? "#66b2ff" : "#9c85fb", who ? "#378aec" : "#7445dc"), 0.89, 30) +
          E(25, -9, 10, coat[who], 11),
        1.31,
        -4,
      )
  return svg(
    tile +
      icebox +
      cls("print", G(196, 289, paper, 1, -5)) +
      gem(195, 190, 1.16, 8) +
      star(308, 349, 1.1, "#f2a43c", 16) +
      star(308, 346, 1.1, gold, 16) +
      shine(304, 341, 0.39) +
      (finished
        ? heart(68, 455, 0.56, coral, -12) + heart(317, 464, 0.67, coral, 7) + gem(197, 419, 0.66, -7)
        : gem(264, 438, 0.63, 13) + heart(281, 423, 0.28, coral, 14) + shine(119, 481, 0.89)) +
      pet,
    "0 0 390 605",
  )
}

export function lines(drawing: Stroke[]): string {
  return drawing
    .map(({ color, width, points }) => {
      if (!points.length) return ""
      const [x, y] = points[0]
      if (points.length === 1) return E(x * 320, y * 272, width * 160, color)
      const path = points.map(([u, v]) => Math.round(u * 3200) / 10 + " " + Math.round(v * 2720) / 10).join("L")
      return L("M" + path, color, width * 320)
    })
    .join("")
}

export function drawingTip(stroke: Stroke): string {
  const [x, y] = stroke.points[stroke.points.length - 1]
  return G(
    x * 320,
    y * 272,
    E(0, 0, 5, W) + E(0, 0, 3, stroke.color) + G(14, -23, pencil(stroke.color, "#28354b"), 0.41, -147),
  )
}
