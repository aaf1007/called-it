import { at, box, coral, cream, fill, flower, gold, group, heart, ink, line, oval, repeat, shape, star } from "./draw.ts"
import type { Furniture, Point, RoomView } from "./state.ts"

const wood = "#a95a3f"
const edge = "#603533"
const honey = "#ed9a58"
const flax = "#ffdfa1"
const leaf = "#366550"
const shadow = "#57283540"

const fabrics = [
  ["#e97055", "#ff9971", "#a33e40", "#ffcd8e"],
  ["#639e80", "#94c493", "#3b6055", "#ffdf93"],
  ["#a56888", "#dc96a3", "#74395d", "#f9c4b9"],
  ["#e49c3e", "#ffc455", "#a75433", "#ffda86"],
]
const yarn = [
  ["#67aaa3", "#37686b", "#ffedb7", "#a6d4ba"],
  ["#f89d79", "#a05149", "#ffe6af", "#ffbc83"],
  ["#aa95c3", "#715983", "#fff0c5", "#d8b7da"],
]

function rug(style: number): string {
  if (style === 3) return ""
  const [base, trim, thread, center] = yarn[style]
  return oval(0, 4, 158, 72, shadow) +
    repeat(55, i => {
      const a = 2 * Math.PI * i / 55
      const x = Math.cos(a), y = Math.sin(a)
      const segment = `M${Math.round(151 * x)} ${Math.round(68 * y)}l${Math.round(12 * x)} ${Math.round(8 * y)}`
      return line(segment, trim, 4.2) + line(segment, thread, 2.6)
    }) +
    oval(0, 1, 156, 69, base, trim, 3) + oval(0, -1, 150, 64, "none", thread, 2) +
    oval(0, -1, 130, 51, center, trim, 2) + oval(0, -1, 122, 47, "none", thread, 2) +
    repeat(32, i => {
      const a = 2 * Math.PI * i / 32
      const x = Math.round(Math.cos(a) * 140), y = Math.round(Math.sin(a) * 57)
      return i % 2 ? at(x, y, fill("M-7 0L0 -4L7 0L0 4Z", trim)) : flower(x, y - 1, 0.47, thread, base)
    }) +
    repeat(8, i => at(Math.round(Math.cos(i * Math.PI / 4) * 79), Math.round(Math.sin(i * Math.PI / 4) * 28),
      star(0, 0, 0.7, thread))) +
    oval(0, 0, 40, 21, base, thread, 2.5) + flower(0, 0, 1.56, thread, "#f2ad60")
}

function cushion(color: string, accent: string, embroidery: string): string {
  return shape("M-22 -18Q-23 -24 -15 -21Q-4 -18 13 -21Q24 -25 21 -14Q18 -1 22 15Q24 24 15 21Q0 18 -14 21Q-24 24 -20 13Q-19 3 -22 -18Z", color, edge, 2.6) +
    line("M-17 -17L-13 -12M17 -16L12 -11M-16 14L-11 9M17 15L12 11", accent, 2.1) +
    fill("M-19 10Q0 18 19 12L20 19Q3 16 -19 19Z", shadow) + embroidery
}

function sofa(style: number): string {
  const [color, light, dark, trim] = fabrics[style]
  const arm = box(-96, -56, 28, 46, 13, color, edge, 2.8) +
    oval(-82, -43, 13.7, 12.8, light, edge, 2.4) + line("M-88 -47Q-82 -52 -76 -47", trim, 2.4) +
    line("M-90 -30V-21", dark, 2.5)
  return oval(0, -4, 102, 16, shadow) +
    repeat(2, i => at(i ? 75 : -75, -1, shape("M-7 -15L-4 1H4L8 -15Z", wood, edge, 2.6))) +
    shape("M-86 -25L-84 -72Q-84 -99 -58 -98Q0 -101 61 -98Q86 -98 85 -73L86 -27Z", color, edge, 3) +
    box(-79, -93, 158, 66, 15, light, dark, 1.7) +
    line("M-72 -80Q-69 -88 -59 -88H58", trim, 2.4) +
    line("M0 -90V-42M-76 -39H74", dark, 2.3) +
    repeat(4, i => at(-53 + 36 * i, -67, line("M-5 -4L5 5M5 -4L-5 5", color, 2.2) + oval(0, 0, 3.2, 3.2, dark))) +
    box(-87, -37, 174, 27, 8, color, edge, 2.7) +
    fill("M-77 -31H77L78 -18H-78Z", dark) +
    line("M-76 -15H76", light, 1.7) +
    repeat(2, i => at(i ? 0 : -73, 0,
      shape("M3 -42Q33 -48 67 -44L76 -34Q80 -22 67 -22H7Q-4 -22 0 -34Z", light, edge, 2.6) +
      line("M4 -33H69", trim, 2.7))) +
    at(-50, -61, cushion("#ffc550", "#d98c40", flower(0, 0, 1.3, cream, "#ed8847")), "rotate(-14)") +
    at(46, -61, cushion("#81b9ac", "#477f73", heart(0, 0, 1.13, "#ffedcd", "#478876")), "rotate(15)") +
    arm + at(0, 0, arm, "scale(-1 1)") +
    shape("M48 -47Q66 -59 82 -45Q68 -39 72 -12L43 -10Q45 -20 41 -31Q40 -41 48 -47Z", "#ffe9b7", edge, 1.9) +
    line("M45 -26L69 -28M45 -20L70 -22M50 -41Q58 -33 53 -12M59 -45Q65 -39 63 -14", "#de8463", 2.8) +
    repeat(6, i => line(`M${45 + i * 5} -10v5`, flax, 2.6))
}

function festiveFir(): string {
  const boughs = repeat(3, i => {
    const width = 38 - i * 7
    const y = -70 - 21 * i
    return at(0, y, shape(`M0 -9Q${-width * .5} 12 ${-width} 26Q-28 33 0 31Q28 33 ${width} 26Q${width * .5} 12 0 -9Z`,
      ["#387559", "#4d996f", "#65ad72"][i], "#295744", 2.4) +
      line(`M${-width + 8} 18Q0 28 ${width - 8} 14`, flax, 1.8) +
      repeat(3, j => {
        const x = (width - 12) * (j - 1)
        const h = [18, 23, 15][j]
        return oval(x, h, 4, 4, [coral, gold, cream][(j + i) % 3], edge, 1.4) +
          group("op-chime", star(x - 1, h - 1, .46, cream))
      }))
  })
  return box(-5, -58, 10, 34, 2, wood, edge, 2.1) + boughs +
    at(0, -122, shape("M0 -13L4 -4L14 -3L6 4L9 13L0 8L-9 13L-6 4L-14 -3L-4 -4Z", gold, edge, 2.2) +
      star(0, 0, .72, "#fff5ba"))
}

function foliage(style: number): string {
  if (style === 4) return festiveFir()
  const leaves = repeat(9, i => {
    const x = [0, -9, 8, 13, -17, 2, 22, -19, -5][i]
    const y = [-109, -96, -90, -73, -79, -68, -54, -58, -45][i]
    const angle = [-8, -70, 56, 77, -99, -39, 111, -120, 47][i]
    return at(x, y, shape("M0 0C-21 -7 -15 -27 1 -29Q23 -13 0 0Z",
      ["#468b67", "#76af65", "#9bbe67", "#519870"][i % 4], leaf, 2.1) +
      line("M0 1V-21M0 -9L-6 -14M0 -13L6 -18", "#bdd775", 1.6), `rotate(${angle})`)
  })
  if (style === 0) return line("M1 -32Q-5 -60 0 -110M0 -81L-12 -99M0 -79L11 -92M0 -52L17 -77M0 -69L-20 -82M0 -47L24 -54M0 -52L-23 -59", leaf, 3.8) + leaves
  if (style === 1) return line("M0 -30L-19 -89M0 -30V-109M0 -30L24 -92M0 -30L-24 -59M0 -30L23 -60", leaf, 3) +
    repeat(5, i => {
      const x = [-20, 3, 21, -15, 15][i]
      const y = [-91, -108, -81, -60, -54][i]
      return flower(x, y, 1.48, edge) + flower(x, y, 1.27, i % 2 ? "#ffbc34" : cream, "#ec8042")
    })
  if (style === 2) return shape("M-11 -28V-61Q-38 -60 -37 -84Q-37 -96 -23 -92V-86Q-22 -75 -11 -76V-104Q-2 -119 11 -105V-62Q24 -62 21 -79Q30 -91 36 -78Q39 -46 10 -47V-28Z", "#77b172", leaf, 2.8) +
    line("M-3 -40V-99M5 -50V-90M-29 -84L-28 -78M28 -74V-66", "#bcd875", 2.2) +
    flower(-3, -108, 1.08, "#ff8887") + flower(28, -83, 0.65, "#ffdb5a")
  return repeat(7, i => at(0, -32,
    line("M0 0V-67", leaf, 2) + repeat(5, j => at(0, -14 - j * 10,
      shape("M0 0Q-16 -2 -12 -13Q0 -12 0 0Q0 -12 12 -13Q13 -1 0 0Z", i % 2 ? "#66ad6f" : "#8fc970", leaf, 1.3))),
  `rotate(${(i - 3) * 19}) scale(${1.23 - Math.abs(i - 3) * 0.21})`))
}

function plant(style: number): string {
  return oval(0, -1, 35, 8, shadow) +
    oval(0, -36, 26, 8, "#583730", edge, 2.5) +
    group("op-fronds", foliage(style)) +
    shape("M-25 -34Q0 -25 25 -34L19 -4Q2 5 -18 -4Z", "#db714a", edge, 2.8) +
    shape("M-27 -37Q0 -29 27 -37L26 -28Q0 -20 -26 -28Z", "#f69861", edge, 2.1) +
    line("M-19 -21Q0 -16 20 -21M-17 -8Q0 -4 18 -8", flax, 2.3) +
    line("M-17 -17L-12 -12L-6 -16L0 -10L6 -16L11 -12L17 -18", "#ffe89d", 2.2)
}

function books(): string {
  return repeat(6, i => {
    const h = [22, 17, 23, 21, 19, 23][i]
    return at(i * 9, 0, box(0, -h, 9, h, 1, [coral, "#88b1a0", "#ffc754", "#98c7df", "#c48ba3", "#ee8453"][i], edge, 1.6) +
      line(`M2 ${5 - h}h5M2 -4h5`, cream, 1.5), i === 5 ? "rotate(15)" : "")
  })
}

function ornament(style: number): string {
  if (style === 1) return at(0, -10,
    box(-32, -12, 64, 23, 5, "#d58c54", edge, 2.3) + oval(-4, -12, 23, 6, ink) + oval(-4, -12, 7, 3, coral) +
    line("M24 -11Q18 -36 27 -41", edge, 4) +
    shape("M28 -40Q4 -36 -9 -54L-19 -26Q2 -33 26 -35Z", gold, edge, 2.2) +
    at(-15, -40, oval(0, 0, 9, 18, "#cb753c", edge, 2.2), "rotate(21)") +
    oval(19, 0, 5, 5, flax, edge) + line("M-25 0H5M-25 5H5", edge, 1.9))
  if (style === 2) return shape("M-24 -11Q-39 -8 -39 -24L-25 -20Q-26 -36 -3 -30C14 -26 14 -4 0 0H-20Z", "#a3cebd", edge, 2.3) +
    shape("M-27 -25Q-19 -40 -2 -30L1 -26Z", "#649a9b", edge, 2) +
    oval(-14, -36, 4, 4, gold, edge) + flower(-10, -15, 0.6) +
    box(15, -20, 20, 20, 5, "#f8c778", edge, 2.3) + oval(25, -20, 10, 3, wood, edge, 1.5) +
    group("op-steam", line("M22 -26Q17 -31 23 -37M29 -30Q35 -36 30 -41", cream, 2))
  if (style === 3) return box(-35, -44, 70, 44, 5, "#81bbce", edge, 2.4) +
    box(-35, -47, 70, 7, 2, wood, edge, 2.2) +
    line("M-23 -5Q-13 -16 -24 -26M-17 -6Q-9 -10 -14 -17", leaf, 3) +
    group("op-swim", shape("M1 -22Q10 -35 21 -24Q14 -13 1 -19L-6 -16L-5 -27Z", "#ff9745", edge, 1.4) +
      oval(16, -24, 1.6, 1.7, ink)) + oval(21, -32, 2.5, 2.5, cream) +
    line("M-28 -36V-26M-23 -34v4", "#fff3d6", 2.1)
  return at(-14, 0,
    line("M-11 0L-7 -8M11 0L7 -8", edge, 3.5) +
    oval(-10, -30, 8, 6, coral, edge, 2) + oval(10, -30, 8, 6, coral, edge, 2) +
    oval(0, -18, 16, 16, "#fff6cf", edge, 2.7) +
    line("M-6 -23L0 -18L7 -26", edge, 2.3) + oval(0, -18, 2, 2, coral)) +
    at(21, 0, line("M0 -11L-5 -30M0 -13L9 -37M0 -12L-2 -42", leaf, 2.1) +
      flower(-6, -29, 0.7, "#f69273") + flower(10, -37, 0.58, cream) + flower(-3, -43, 0.55, gold, coral) +
      shape("M-6 -23H6Q4 -17 9 -11Q13 4 -8 0Q-13 -5 -6 -23Z", "#7cbeb5", edge))
}

function fireplace(): string {
  const bricks = repeat(6, i => at(0, -86 + i * 13,
    line("M-40 0H40", "#ffb387", 1.7) + line(i % 2 ? "M-29 0V13M0 0V13M29 0V13" :
      "M-14 0V13M14 0V13", "#ffb387", 1.5)))
  const fire = group("op-flame",
    shape("M-17 -20Q-24 -31 -13 -46Q-14 -36 -9 -35Q0 -43 -3 -60Q10 -51 9 -38Q16 -37 16 -43Q29 -24 13 -16Q0 -10 -17 -20Z",
      "#ff833c", edge, 1.8) +
    fill("M-9 -18Q-15 -27 -7 -35Q-8 -29 -4 -28Q3 -34 1 -42Q17 -27 9 -18Z", "#ffdf52") +
    star(2, -24, .76, "#fff8bd"))
  return oval(0, -1, 54, 10, shadow) + box(-41, -89, 82, 81, 3, "#c9604a", edge, 2.7) + bricks +
    shape("M-27 -11V-45C-27 -74 27 -74 27 -45V-11Z", "#40252c", edge, 2.7) +
    oval(0, -30, 25, 24, "#ff803031") + fire +
    line("M-14 -13L16 -21M-16 -21L14 -13", wood, 6) + box(-47, -12, 94, 10, 3, "#d87a4b", edge, 2.4) +
    box(-48, -96, 96, 10, 3, wood, edge, 2.3) + line("M-45 -93H44", flax, 2.3) +
    at(-21, -96, box(-13, -30, 27, 29, 3, "#e3a35b", edge, 2.3) + box(-9, -26, 19, 21, 1, cream) + heart(1, -15, .75)) +
    at(22, -96, box(-6, -19, 12, 19, 2, "#ffdc9c", edge, 1.8) +
      group("op-chime", shape("M0 -34Q8 -22 0 -20Q-8 -22 0 -34Z", gold, edge, 1.5)))
}

function shelf(style: number): string {
  if (style === 4) return fireplace()
  return oval(0, -1, 52, 10, shadow) +
    line("M-35 -20V-2M35 -20V-2", edge, 8) +
    box(-42, -79, 84, 71, 3, honey, edge, 2.7) +
    box(-35, -72, 70, 55, 1, "#7c4539", edge, 1.8) +
    at(-32, -44, books()) +
    (style === 1 ? repeat(4, i => oval(-18 + i * 13, -29, 12, 12, ink, flax, 1.3) + oval(-18 + i * 13, -29, 4, 4, coral)) :
      box(-30, -35, 34, 16, 3, "#de9260", edge) + box(-22, -32, 17, 7, 1, "#f7ce8c", edge, 1.4) +
      box(9, -39, 18, 21, 5, "#edbaa0", edge) + box(10, -39, 16, 5, 2, "#fff0be", edge, 1.6) + heart(18, -27, 0.45)) +
    box(-39, -46, 78, 5, 1, honey, edge) + line("M-37 -43H35", flax, 1.2) +
    shape("M-47 -82L-38 -88H39L47 -82V-75H-47Z", wood, edge, 2.4) +
    line("M-44 -81H44", "#fab66f", 3) + at(0, -84, ornament(style))
}

export function furnishing(item: Furniture, style: number): string {
  return { Rug: rug, Plant: plant, Shelf: shelf, Sofa: sofa }[item](style)
}

// Leave a little daylight below the frame (bottom edge at y=146). Ease tall pieces
// into perspective as they approach it, keeping their feet at the saved position.
export function furnitureTransform(item: Furniture, style: number, { x, y }: Point): string {
  const position = `translate(${x} ${y})`
  if (item !== "Plant" && item !== "Shelf") return position
  const height = (item === "Plant" ? [141, 126, 122, 118, 138] : [135, 154, 140, 133, 132])[style]
  const clearance = y - 149 + Math.max(0, 274 - x) * 2
  return clearance < height ? position + ` scale(${clearance / height})` : position
}

export function furnishings(view: RoomView): string {
  const order: Furniture[] = ["Sofa", "Shelf", "Plant"]
  order.sort((a, b) => view.layout[a].y - view.layout[b].y)
  order.unshift("Rug")
  return order.map(item => {
    const transform = furnitureTransform(item, view.decor[item], view.layout[item])
    return `<g data-item="${item}" transform="${transform}">${furnishing(item, view.decor[item])}</g>`
  }).join("")
}
