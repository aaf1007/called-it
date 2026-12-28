import { at, box, coral, cream, fill, flower, gold, group, heart, ink, line, oval, repeat, shape, star } from "./draw.ts"
import { keepsakeArt } from "./keepsakes.ts"
import type { Keepsake, RoomView } from "./state.ts"

const timber = "#925038"
const edge = "#613936"
const sunshine = "#ffe599"
const boards = "#e29a5c"

export const paints = [
  ["#f9c78a", "#ffe7b6", "#db9568", "#9f5846"],
  ["#98c7a6", "#d6eac0", "#62a48c", "#487974"],
  ["#efacac", "#ffddc6", "#d6757e", "#9e515e"],
  ["#98b5d5", "#cde4ed", "#6c90b7", "#526e9b"],
]
export const floors = [
  ["#da8751", "#efab68", "#985639", "#ffd291"],
  ["#995638", "#c07b53", "#673638", "#e9a66e"],
  ["#edbb83", "#ffdfa9", "#bc8058", "#fff3ca"],
  ["#b85d42", "#edaf84", "#ffe5bf", "#fbd6a3"],
]

function gradient(id: string, colors: string[]): string {
  return `<linearGradient id="op-${id}" x1="0" x2="0" y1="0" y2="1">` +
    colors.map((color, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${color}"/>`).join("") +
    "</linearGradient>"
}

function materials(view: RoomView): string {
  const [shade, light, deep] = paints[view.decor.Wall]
  const [wood, maple] = floors[view.decor.Floor]
  const sky = view.night ? ["#393661", "#5a5c9c", "#c283ad"] : ["#fa927c", "#ffb468", "#ffe899"]
  return "<defs>" + gradient("sky", sky) + gradient("wall", [deep, shade, light, shade]) +
    gradient("floor", [wood, maple, wood]) +
    '<radialGradient id="op-light"><stop stop-color="#fff8b0"/><stop offset=".35" stop-color="#ffdc72" stop-opacity=".7"/><stop offset="1" stop-color="#ffaf41" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="op-dusk"><stop stop-color="#592646" stop-opacity="0"/><stop offset=".73" stop-color="#402542" stop-opacity=".05"/><stop offset="1" stop-color="#61213c" stop-opacity=".34"/></radialGradient>' +
    '<clipPath id="op-glass"><path d="M119 198V123A81 70 0 0 1 281 123V198Z"/></clipPath>' +
    '<clipPath id="op-planks"><path d="M0 283L48 244H352L400 283V500H0Z"/></clipPath>' +
    '<pattern id="op-paper" width="34" height="43" patternUnits="userSpaceOnUse">' +
      line("M1 0V43M3 0V43", light, 0.9) + wallpaper(view.decor.Wall) +
    "</pattern></defs>"
}

export function wallpaper(style: number): string {
  const [, light, dark] = paints[style]
  if (style === 1) return line("M17 8Q26 14 15 24T21 43", dark, 1.4) +
    fill("M20 16Q9 17 11 9Q18 8 20 16M17 23Q20 14 27 17Q28 23 17 23M14 29Q8 29 7 23Q14 21 14 29", dark)
  if (style === 2) return heart(18, 18, 0.54, dark, "none") + star(9, 34, 0.44, light)
  if (style === 3) return star(18, 17, 0.83, light) + star(9, 32, 0.35, dark) + oval(26, 28, 1.5, 1.5, light)
  return flower(17, 14, 0.55, light, dark) + line("M17 21V29", dark, 1) +
    fill("M17 28Q10 29 11 23Q16 23 17 28M18 25Q18 20 24 21Q25 25 18 25", dark)
}

function walls(wall: number): string {
  const [, light, dark, border] = paints[wall]
  const side = fill("M0 0H47V247L0 291Z", "#77384a30") +
    shape("M0 229L48 201V247L0 289Z", dark, border, 1.8) +
    line("M0 235L48 207M15 229V265M31 220V249", light, 1.7) +
    line("M0 230L48 201M0 281L48 241", border, 5.5) +
    line("M0 227L48 198M0 279L48 239", light, 1.5) +
    box(43, -8, 10, 253, 2, timber, edge, 2) + line("M50 0V237", boards, 3)
  return box(0, 0, 400, 302, 0, "url(#op-wall)") +
    box(0, 0, 400, 279, 0, "url(#op-paper)") +
    box(46, 203, 308, 44, 0, dark, border, 2) +
    repeat(15, i => line(`M${59 + i * 20} 205v35`, border, 1.5) + line(`M${61 + i * 20} 206v34`, light, 1.7)) +
    box(46, 200, 308, 6, 2, dark, border, 2) + line("M50 200H350", light, 2) +
    box(46, 238, 308, 10, 1, timber, edge, 2) + line("M49 239H350", boards, 2.3) +
    side + at(400, 0, side, "scale(-1 1)") +
    shape("M-5 -5H405V25L350 14H50L-5 23Z", timber, edge, 3) +
    line("M0 17L50 9H350L400 19", boards, 2.5)
}

// All long seams converge to the same point behind the window.
function floor(style: number): string {
  const [wood, maple, groove, shine] = floors[style]
  const x = (i: number, y: number): number => Math.round(200 + (i - 5) * (y - 82) * 0.24)
  const rows = [244, 269, 302, 348, 407, 488]
  const planks = repeat(12, i => {
    const left = x(i, 244)
    const bottom = x(i, 500)
    const joint = 272 + (i * 89) % 181
    const grain = repeat(4, k => {
      const y = 258 + (i * 41 + k * 69) % 210
      const offset = 6 + ((i * k * 19 + 11) % 25)
      return line(`M${x(i, y) + offset} ${y}q${(i - 5) * 2 + 4} 5 ${(i - 5) * 5} 22`, i % 2 ? shine : groove, 1.3)
    })
    return fill(`M${left} 244H${x(i + 1, 244)}L${x(i + 1, 500)} 500H${bottom}Z`, i % 2 ? wood : maple) +
      (style === 3 ? repeat(5, k => {
        if (k % 2 !== i % 2) return ""
        const top = rows[k], base = rows[k + 1]
        return fill(`M${x(i, top)} ${top}H${x(i + 1, top)}L${x(i + 1, base)} ${base}H${x(i, base)}Z`, i % 2 ? maple : wood)
      }) : group("op-grain", grain) + line(`M${x(i, joint)} ${joint}H${x(i + 1, joint)}`, groove, 1.6)) +
      line(`M${left + 2} 244L${bottom + 2} 500`, shine, 1.6) +
      line(`M${left} 244L${bottom} 500`, groove, 1.8)
  })
  return '<g clip-path="url(#op-planks)">' + box(0, 244, 400, 256, 0, "url(#op-floor)") +
    `<g opacity="${style === 3 ? 0.86 : 0.45}">${planks}</g>` +
    (style === 3 ? rows.map(y => line(`M0 ${y}H400`, groove, 2)).join("") : "") +
    fill("M0 284L48 244H352L400 284V310L344 261H58L0 307Z", "#6025372b") +
    "</g>"
}

function sunset(night: boolean): string {
  const distant = night ? "#746393" : "#e6946b"
  const hill = night ? "#4d477f" : "#b58666"
  const pine = night ? "#2c355e" : "#537269"
  const sky = night
    ? group("op-twinkle", repeat(18, i => star(129 + i * 53 % 142, 56 + i * 17 % 74, 0.27 + (i % 4) / 9, cream))) +
      fill("M226 70A16 16 0 1 0 246 90Q224 92 226 70", "#fff4b6")
    : oval(225, 99, 43, 43, "url(#op-light)") + oval(225, 99, 16, 16, "#fff9c2") +
      line("M156 98q5 -2 8 3q2 -5 7 -5M166 87q3 -1 5 2q1 -3 4 -3", "#a65551", 1.8)
  const cloud = fill("M0 0Q2 -7 10 -6Q16 -20 27 -9Q37 -12 39 -4Q50 -6 52 0Z", night ? "#927da9" : "#fff0be")
  const cabin = box(-11, -4, 23, 17, 0, night ? "#875276" : "#ffce86") +
    box(5, -19, 4, 13, 0, hill) + fill("M-16 -3L0 -18L16 -3Z", night ? "#473668" : "#b04741") +
    box(-7, 0, 5, 6, 0, sunshine) + box(4, 1, 4, 8, 0, hill)
  return '<g clip-path="url(#op-glass)">' +
    box(118, 50, 164, 152, 0, "url(#op-sky)") + sky +
    group("op-clouds", at(113, 113, cloud) + at(237, 116, cloud, "scale(.74)") + at(172, 73, cloud, "scale(.53)")) +
    fill("M110 139Q143 107 181 137Q219 106 249 126Q267 116 286 126V200H110Z", distant) +
    fill("M110 131Q161 119 209 156Q247 132 282 141V202H110Z", hill) +
    fill("M130 168Q177 150 215 160Q237 143 287 163V201H130Z", night ? "#655184" : "#e9ad6a") +
    at(218, 151, cabin, "scale(.72)") + at(239, 154, cabin) + at(164, 154, cabin, "scale(.84)") +
    fill("M100 175Q178 151 193 166Q221 151 285 161V209H100Z", pine) +
    repeat(8, i => at(124 + (i * 67 % 154), 177 + i % 3 * 6,
      fill("M-13 0L-7 -13H-11L-5 -26H-8L0 -48L8 -26H5L11 -13H7L13 0Z", pine),
      `scale(${0.84 + (i % 4) / 7})`)) +
    fill("M128 142L188 55H205L134 161ZM146 160L213 64H218L149 166ZM227 167L274 101L278 105L241 165Z", "#fffcd32e") +
    "</g>"
}

function windowFrame(night: boolean): string {
  const arch = "M115 200V121A85 74 0 0 1 285 121V200Z"
  const curtain = shape("M93 48Q114 43 144 51Q137 118 109 143Q119 168 118 198Q105 206 99 196Q88 201 83 196Q82 162 95 141Q85 97 93 48Z", "#5d9590", edge, 2.3) +
    fill("M102 51L109 51Q114 103 102 138Q94 96 102 51M121 51H132Q129 106 106 138Q120 99 121 51M98 145Q96 162 89 192L96 193L103 145Z", "#99c6a9") +
    line("M96 53Q91 92 98 125M114 53Q119 82 111 108M139 60Q128 109 112 130M106 148L111 192", "#376968", 1.9) +
    shape("M93 135L111 140L110 147L92 143Z", gold, edge, 1.7) + line("M109 143L115 151V162", "#ecb65c", 3)
  return shape(arch, "#ffd598", edge, 4.3) +
    line("M119 192V122A81 70 0 0 1 281 122V193", timber, 4.5) + sunset(night) +
    line("M200 51V197M118 122H282M123 162H277", edge, 7) +
    line("M200 51V197M118 122H282M123 162H277", "#f8c380", 4) +
    line("M199 53V192M120 121H280", cream, 1.3) +
    box(104, 193, 192, 10, 3, boards, edge, 2.4) + line("M109 195H290", sunshine, 2.2) +
    line("M86 48H314", edge, 5) + oval(84, 48, 5, 5, gold, edge) + oval(316, 48, 5, 5, gold, edge) +
    curtain + at(400, 0, curtain, "scale(-1 1)")
}

function garland(night: boolean): string {
  const span = (x: number, w: number, h: number) => at(x, 0,
    line(`M0 3q${w / 2} ${2 * h} ${w} 0`, "#5b3936", 2) +
    repeat(7, i => {
      const t = (i + 0.5) / 7
      return at(Math.round(w * t), Math.round(3 + 4 * h * t * (1 - t)),
        line("M0 0V5", edge, 2) + group(i % 2 ? "op-twinkle" : "",
          oval(0, 8, night ? 21 : 14, night ? 21 : 14, "url(#op-light)") +
          oval(0, 8, 3.5, 4.5, i % 3 ? "#fffdce" : "#ffbc6c", "#b66b36", 1)))
    }))
  return span(-16, 136, 49) + span(120, 160, 32) + span(280, 136, 49)
}

function hangingLamp(): string {
  return line("M36 0V75", edge, 3.4) +
    group("op-sway", oval(36, 129, 75, 78, "url(#op-light)") +
      box(29, 71, 14, 16, 5, boards, edge, 2.2) +
      oval(36, 109, 11, 11, "#ffffc0", "#e69347", 2) +
      shape("M18 83Q23 78 54 82L68 109Q59 114 52 109Q46 115 36 110Q25 115 18 110Q10 114 4 109Z", "#ffaf3e", edge, 2.4) +
      fill("M25 84H31L26 110L19 108ZM36 83L44 84L50 108L38 110Z", "#ffdb6c") +
      line("M7 105Q36 109 64 105", "#fff0ab", 2))
}

export function keepsakeFrame(displayed: Keepsake | null): string {
  const print = displayed ? keepsakeArt(displayed) :
    box(-21, -21, 42, 42, 2, "#a6cdc0") +
    oval(5, -8, 9, 9, "#ffcf61") + fill("M-21 9L-8 -7L5 11L11 5L21 10V21H-21Z", "#43877d") +
    fill("M-21 12Q-5 8 3 15L21 11V21H-21Z", "#79b780") +
    line("M-14 16L-12 16M9 17h2M2 19l1 -1", "#fff8c2", 2)
  return box(-28, -26, 60, 59, 5, "#61393655") + box(-30, -30, 60, 60, 5, boards, edge, 2.6) +
    line("M-26 -26H26", sunshine, 2.4) + box(-24, -24, 48, 48, 2, cream, timber, 1.8) +
    print + group("op-chime", star(27, -22, 1.05, cream) + star(-28, 16, .7, sunshine))
}

function wallDetails(): string {
  const left = at(10, 177,
    shape("M0 4L8 -3H73L77 4Z", "#f9c47e", edge) + box(0, 4, 77, 7, 2, boards, edge) +
    repeat(4, i => {
      const height = [25, 31, 27, 26][i]
      return at(8 + 9 * i, 3, box(0, -height, 9, height, 1.5, [coral, "#81ac9e", gold, "#e1859a"][i], edge, 1.7) +
        line(`M2 ${5 - height}h5M2 -5h5`, cream, 1.4), i === 3 ? "rotate(12)" : "")
    }) +
    at(60, -7, shape("M-10 9Q-14 -2 -8 -11L-5 -6H4L9 -10Q13 -1 10 9Z", cream, edge) +
      oval(-4, 1, 1.5, 1.5, edge) + oval(4, 1, 1.5, 1.5, edge) + heart(0, 5, 0.2, coral, "none")))
  const ivy = line("M384 0Q394 47 370 85M380 0Q414 70 387 137", "#48715a", 2.4) +
    repeat(12, i => at(i < 6 ? 383 - i * 2 : 392, i < 6 ? 12 + i * 14 : 53 + (i - 6) * 16,
      shape("M0 0Q-16 -5 -13 8Q-10 15 -5 16Q4 10 0 0Z", i % 3 ? "#80b874" : "#4e9063", "#416a51", 1.6),
      i % 2 ? "scale(-1 1)" : "rotate(27)"))
  return left + ivy
}

export function backdrop(view: RoomView): string {
  return materials(view) + walls(view.decor.Wall) + floor(view.decor.Floor) + wallDetails() +
    (view.night ? box(0, 0, 400, 500, 0, "#34265870") : "") +
    windowFrame(view.night) + hangingLamp() + garland(view.night) +
    at(344, 111, group("op-keepsake-frame", keepsakeFrame(view.displayed)), "rotate(3)") +
    (view.night ? oval(37, 201, 119, 138, "url(#op-light)") :
      fill("M132 199H186L99 439L0 449V397ZM203 199H258L231 419L121 428Z", "#fff6b52a"))
}

export function atmosphere(night: boolean): string {
  return box(0, 0, 400, 490, 0, "url(#op-dusk)") +
    group("op-motes", repeat(18, i => oval(13 + i * 73 % 375, 70 + i * 41 % 243, 1.2, 1.2, "#fff8c6"))) +
    (night ? box(0, 0, 400, 490, 0, "#37204c25") : "")
}

export function foreground(): string {
  const books = at(12, 464, oval(24, 8, 53, 10, "#57273344") +
    box(-18, -7, 86, 16, 4, "#659c88", ink, 2.3) + box(-12, -3, 75, 8, 1, "#ffe2b3") +
    at(-6, -4, box(-12, -18, 73, 14, 4, coral, ink, 2.3) + box(-6, -14, 61, 6, 1, "#fff0b9"), "rotate(-5)") +
    at(21, -25, line("M13 -23Q34 -25 22 -10L11 -7", ink, 8) + line("M13 -23Q34 -25 22 -10L11 -7", "#fff0c9", 4) +
      shape("M-17 -25Q-18 1 -7 2Q6 5 13 -2Q17 -5 17 -25Z", "#fff4db", ink, 2.5) +
      oval(0, -25, 17, 5, "#975033", ink, 2) + oval(1, -25, 11, 2, "#dd9762") +
      heart(0, -10, 0.62) + group("op-steam", line("M-5 -32Q-11 -41 -5 -48M4 -34Q10 -41 5 -53", "#fff7cf", 3))))
  const leaves = at(394, 487, repeat(6, i =>
    at(0, 0, shape("M0 0Q-38 -9 -7 -76Q31 -40 0 0Z", ["#3f7965", "#71ab78", "#478870"][i % 3], "#3e5648", 2.3) +
      line("M0 -5Q-6 -25 -5 -57M-3 -20L-13 -35M-4 -31L5 -44", "#a1bf77", 2),
    `rotate(${i * 28 - 83}) scale(${0.84 + (i % 3) * 0.15})`)))
  return books + leaves
}
