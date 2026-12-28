import {
  E, G, L, P, R, W, coral, cream, daisy, face, gem, heart, mail, many, shine, star, svg, sym,
} from "../art.ts"
import { safe, type Context, type Memory, type Stroke } from "../core.ts"
import { memoryFor, type Choice, type Slot, type Trio } from "./catalog.ts"

// Both the little swatches and the room use the same upholstery and textiles.
export const upholstery = [
  ["#ff9672", "#ffb590", "#ff9d6d", "#e27e54", "#ffb380", "#fa8c68", "#ffc198", "#ffa478", "#d8744f"],
  ["#58b99e", "#8bdbbe", "#63c9ac", "#379786", "#9be4c9", "#4bb89b", "#a3e5d1", "#77d5b8", "#43aa91"],
  ["#a497ec", "#cfc4ff", "#b1a2fc", "#8671d1", "#cabbff", "#9f8de7", "#d8d1ff", "#b8a8fe", "#8871d2"],
]

export function sofaSwatch(index: Choice): string {
  const [, back, seat, base, cushion, arm, , piping] = upholstery[index]
  return svg(
    R(11, 10, 74, 35, 10, back) + R(14, 15, 68, 34, 8, seat) +
    R(7, 35, 82, 20, 6, base) + R(7, 34, 82, 15, 6, cushion) +
    sym(48, 0, R(27, 27, 17, 27, 6, arm) + R(27, 25, 17, 22, 6, piping)) +
    G(63, 29, R(-9, -10, 19, 19, 4, "#ffda68") + daisy(0, 0, 0.65), 1, 12),
    "0 0 96 61",
  )
}

export const scale = (x: number, y: number, content: string): string =>
  `<g transform="scale(${x} ${y})">${content}</g>`

export function rug(index: Choice): string {
  const [edge, body, rim] = [
    ["#e58269", "#ff9b82", "#ffd3ad"],
    ["#49a98f", "#69caba", "#a7ebca"],
    ["#a397dd", "#b4aff9", "#ebe0ff"],
  ][index]
  const motif = [
    daisy(0, 0, 1.45, "#ffedc7", "#ffc652"),
    heart(0, 0, 0.85, "#dbffde"),
    star(0, 1, 1.1, "#fcf0b7", -13),
  ][index]
  return E(0, 5, 153, "#d99559", 46) + E(0, 3, 150, edge, 47) +
    E(0, 0, 150, body, 47) + E(0, 0, 137, rim, 42) + E(0, 0, 131, body, 39) +
    sym(0, 0, G(94, 0, scale(1, 0.74, motif)))
}

export const moon = E(32, 33, 23, "#7466df") + E(42, 23, 19, W) + star(40, 21, 0.41) + shine(52, 31, 0.5, "#ffae37")
export const sun = E(32, 32, 15, "#ffbd39") + many(8, (i: number) => G(32, 32, L("M0-21v-5", "#ffb225", 5), 1, i * 45))
const carrot = G(0, -2,
  L("M0-9v-14M-1-8l-9-10M1-8l8-11", "#49bc6e", 6) +
  P("M-12-6Q-12-13 0-13Q15-13 12-4Q4 24 0 24Q-4 24-12-6", "#ff8739") +
  L("M-9-4h6m11 5H3m-7 7h3", "#ffb239", 3.2), 1, 42)
const ball = E(0, 0, 21, "#ef657e") +
  P("M-3-21Q-7-13 3-9Q20-3 17 12A21 21 0 0 0-3-21", "#ffdb61") +
  P("M-20-5Q-7-12 6-4Q12 0 11 17A21 21 0 0 1-20-5", "#61c2ff") +
  P("M-20-5Q-10-8-2-5Q-17-1-10 18A21 21 0 0 1-20-5", "#ffdf64") +
  E(2, -5, 5, W, 3.5) + L("M-10-13l-3 3", "#fff7da", 4)
export const careIcons = [carrot, ball, gem(0, 0, 1.2)].map(item => svg(G(32, 32, item)))

const leaf = G(0, 0,
  many(3, (i: number) => G(0, 0, E(0, -6, 5.7, "#58bd72", 6), 1, i * 120)) +
  L("M2 3q1 4 7 8", "#58bd72", 3) + E(0, 0, 3, "#97d95a"), 0.97, -24)
const crown = G(-4, -36,
  P("M-18-8L-9-2L0-15L9-2L18-8L14 9H-14Z", "#ffcf29") +
  R(-15, 6, 30, 5, 2, "#ed8a28") + gem(0, 0, 0.35), 0.82, -6)

interface Bunny {
  happy: boolean
  care?: Choice | null
  crowned: boolean
}

export function bunny({ happy, care, crowned }: Bunny): string {
  const ears = sym(0, 0, G(17, -24, E(0, -12, 10, "#fffdf4", 25) + E(0, -14, 5, "#ffb3ad", 15), 1, 12))
  const eye = happy ? L("M8-9q5-8 10 0", "#37273d", 3.8) : E(13, -11, 4.2, "#37273d", 5.6) + E(14, -13, 1.5, W)
  const facePaint = sym(0, 0, E(22, -4, 6.4, "#ffaaa8", 4) + eye) +
    L("M-5-2q1 5 5 1q4 4 5-1", "#644053", 2.25) + E(0, -4, 3, "#e47486", 2.45)
  const item = care == null ? "" : [G(-2, 17, carrot, 0.68, -8), G(4, 17, ball, 0.72), gem(0, 14, 0.68)][care]
  return E(27, 21, 10, "#fff6e5") + E(0, 15, 25, "#fff7e9", 24) +
    sym(0, 0, E(14, 33, 11, "#fffdf4", 7)) + ears + R(-34, -36, 68, 49, 24, "#fffdf4") +
    E(0, -6, 35, "#fffdf4", 20) + facePaint + G(21, -35, leaf, 0.86, 19) + item +
    sym(0, 0, G(14, 17, E(0, 0, 7, "#fffdf4", 8.8), 1, 29)) + (crowned ? crown : "")
}

export function bunting(index: Choice, dip = 23): string {
  const theme = ["#fd667b", "#a588f3", "#39bfa2", "#feab36"]
  return L(`M-1 2Q75 ${2 + 2 * dip} 150 2`, "#ab6951", 2.5) + many(7, (i: number) => {
    const x = 9 + 22 * i
    const y = 2 + 4 * dip * (x / 150) * (1 - x / 150)
    const flag = index === 0 ? daisy(0, 0, 0.92, i % 2 ? W : "#ff91b2", "#ffad31")
      : index === 1 ? star(0, 3, 0.57, "#ffc135", 8 * i - 21) + shine(-2, 0, 0.29)
      : P("M-9-1H9L1 15Q0 17-1 15Z", theme[i % 4])
    return G(x, y + 2, flag, 1, 25 - i * 8)
  })
}

const tulips = G(0, 3, many(3, (i: number) => G(0, 2,
  L("M0 0v-27", "#319b71", 3) + P("M0-9Q-16-24-14-11Q-10-7 0-4", "#52c37c") +
  G(0, -26, P("M-10-7L-4-2L0-9L4-2L10-7Q11 9 0 9Q-12 8-10-7Z", ["#ff718b", "#ffba26", "#ff84be"][i])),
  1, 30 * (i - 1))) + R(-17, -6, 34, 28, 12, "#41b9e7") + R(-14, -10, 28, 7, 3, "#93e2fa") +
  L("M-11 2v6", "#c3f3ff", 4))
const pearl = G(0, 4,
  many(5, (i: number) => G(0, 12, E(0, -17, 9, ["#a786f1", "#c3a9ff"][i % 2], 22), 1, 31 * i - 62)) +
  E(0, 9, 32, "#8262d9", 10) + E(0, -1, 14, "#fffbf2") + E(3, -6, 6, "#ffdcf8") +
  P("M-32 8Q0 20 32 8Q24 27 0 24Q-25 27-32 8", "#d5aeff") + shine(23, -19, 0.88, "#fff6a9"))
export const mushroom = R(-14, -8, 28, 35, 12, "#ffe5aa") + R(-11, -9, 20, 32, 9, "#fff8d3") +
  P("M-31 0Q-25-31 0-31Q25-31 31 0Q32 7 0 7Q-33 7-31 0", "#fb675b") +
  E(-13, -10, 6, W) + E(6, -21, 5, W) + E(18, -5, 5, W) +
  sym(0, 12, E(6, 0, 1.6, "#7f4836", 2.35)) + L("M-2 15q2 3 4 0", "#7f4836", 1.6)
const balloons = L("M-10-5Q-16 20 1 34M14 4Q17 20 1 34", "#b27855", 1.65) +
  gem(-11, -12, 1.04, -13) + gem(14, 0, 0.91, 14) + R(-3, 29, 9, 5, 2, coral)
export const finds = [tulips, pearl, mushroom]
export const awards = [balloons, G(-32, -32, sun), G(-32, -32, moon) + G(-2, 4, moon, 0.5)]

const trailArt = [
  G(-4, 5, daisy(-11, 2, 1.8, W) + daisy(13, -13, 1.3, "#ff87ac") + daisy(15, 14, 1.2, "#ffd166", "#ff9b40")),
  E(10, -10, 17, "#ffcc49") + many(3, (i: number) =>
    L(`M-28 ${i * 10}q7-7 14 0t14 0t14 0t14 0`, ["#97defc", "#4bc2f0", "#3087eb"][i], 6)),
  G(-13, 0, R(-4, 4, 8, 24, 2, "#99654d") + P("M0-30L-19 1H19Z M0-21L-22 14H22Z", "#3fb783")) +
    G(12, 5, R(-4, 4, 8, 24, 2, "#925743") + E(0, -5, 18, "#99d76a", 23)),
]

const popcorn = R(-23, -1, 46, 19, 4, "#e84657") + P("M-20 0H20L15 33H-15Z", "#ff6667") +
  many(3, (i: number) => L(`M${i * 12 - 12} 4l${2 - i * 2} 25`, cream, 5.5)) +
  many(13, (i: number) => E(-19 + (i % 5) * 9.5 + (i > 9 ? 8 : 0), -4 - 7 * Math.floor(i / 5),
    7, i < 5 ? "#ffda80" : "#fff4b4")) + R(-24, -2, 48, 7, 3, "#ff6c74")
const calendar = R(-16, -15, 32, 32, 5, W) + R(-16, -15, 32, 10, 4, coral) +
  L("M-8-18v7M8-18v7", "#9567ed", 3.5) + gem(0, 4, 0.44)
const pencil = G(1, 0, R(-5, -19, 10, 31, 2, "#ffbb39") + R(-5, -19, 10, 6, 2, "#fa7791") +
  P("M-5 12H5L0 20Z", "#b37648") + L("M-2-10V9", "#ffefad", 1.75), 1, 34)

// Only public date titles select souvenirs. Never read notes or mission text.
function dateSouvenir(title: string): string {
  switch (title) {
    case "Movie picnic": return G(0, 0, popcorn, 0.57, -8) + star(16, -15, 0.42)
    case "Pastry swap": return G(0, 0,
      P("M-18 4Q-18-12-5-8Q-2-14 6-9Q17-10 18 7Q13 10 8 6Q-5 11-11 5Z", "#ef9438") +
      L("M-9-7l-2 12M6-8l2 13", "#ffcf77", 4) + heart(0, -13, 0.32), 1.09)
    case "Portrait night": return G(0, 3, face(1, "happy"), 0.36, -5)
    case "Sunset stroll": return G(0, 0, trailArt[1], 0.6)
    case "Future postcards": return G(-19, -19, mail, 0.6)
    case "Our constellations": return G(-19, -19, moon, 0.59) + star(-12, -12, 0.36)
    case "Sundae bar": return E(-7, -1, 9, "#ff8eaa") + E(7, -1, 9, "#ffe18c") +
      E(0, -10, 9, W) + E(1, -19, 4, coral) + P("M-17 0H17Q16 15 0 15Q-16 15-17 0", "#4dbde5") +
      L("M-8 18H8", "#4dbde5", 4)
    case "Breakfast for dinner": return many(3, (i: number) => G(0, 9 - i * 7,
      E(0, 3, 18, "#cd703d", 8) + E(0, 0, 18, "#ffbb51", 8))) + R(-5, -10, 10, 6, 2, "#ffef9b")
    case "Colour hunt": return many(4, (i: number) =>
      G(0, 12, R(-6, -27, 12, 32, 3, ["#45ae92", "#ffc651", "#fa5777", "#9275fa"][i]), 0.88, i * 25 - 37))
    default: return calendar
  }
}

function ink({ color, width, points }: Stroke): string {
  if (!/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(color) || !Number.isFinite(width) || width <= 0 || width > 1) return ""
  const path = points.filter(([x, y]) =>
    Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= 1 && y >= 0 && y <= 1)
  if (!path.length) return ""
  if (path.length === 1) return E(path[0][0] * 320, path[0][1] * 272, width * 160, color)
  const coordinates = path.map(([x, y]) => Math.round(x * 3200) / 10 + " " + Math.round(y * 2720) / 10)
  return L("M" + coordinates.join("L"), color, width * 320)
}

function souvenir(memory: Memory): string {
  const title = `<title>${safe(memory.title)}</title>`
  if (memory.kind === "date") return title + dateSouvenir(memory.title)
  return title + '<svg x="-21" y="-19" width="42" height="37" viewBox="0 0 320 272" overflow="hidden">' +
    (memory.drawing ?? []).map(ink).join("") + "</svg>"
}

export function frame(ctx: Context, index: Choice | null): string {
  const memory = index === null ? undefined : memoryFor(ctx, index)
  const picture = memory ? souvenir(memory)
    : index === 2 ? G(0, 0, leaf, 1.65, 10)
    : index === 0 ? pencil : index === 1 ? calendar : heart(0, -2, 0.74, "#ff7663")
  const tint = index === null ? "#ffd6b8" : ["#fffdf3", "#e2d8ff", "#d3f4da"][index]
  return R(-26, -25, 52, 62, 8, "#dda065") + R(-26, -30, 52, 62, 8, "#fffbef") +
    R(-22, -26, 44, 54, 4, tint) + picture
}

export function swatch(ctx: Context, slot: Slot, index: Choice, found: Trio<boolean>): string {
  switch (slot) {
    case "sofa": return sofaSwatch(index)
    case "rug": return svg(scale(1, 1.55, rug(index)), "-164 -90 328 180")
    case "frame": return svg(frame(ctx, index), "-39 -37 78 79")
    case "garland": return svg(bunting(index), "-5 -9 160 64")
    case "find": return svg(found[index] ? finds[index] : trailArt[index], "-40 -41 80 82")
    case "milestone": return svg(awards[index], "-40 -41 80 82")
  }
}
