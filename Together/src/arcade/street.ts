import type { Player } from "../game.ts"
import { bank, celebrationFrames, columnX, hopFrames, rescueFrames, streets, traffic } from "./crossing.ts"
import type { CrossingView, Lane } from "./crossing.ts"
import { box, confetti, flower, heart, ink, line, mascot, oval, paint, paper, shape, twinkle, wash } from "./paint.ts"
import type { Brush } from "./paint.ts"
import { blend, players } from "./session.ts"

const palettes = [
  { park: "#94d5a0", hedge: "#60aa7f", slab: "#ffdea4", awning: "#ff8173", road: "#655862", stripe: "#807178" },
  { park: "#bcd771", hedge: "#74b676", slab: "#ffbe91", awning: "#eb5968", road: "#685561", stripe: "#8a676a" },
  { park: "#8bcab6", hedge: "#619bac", slab: "#f8bdd0", awning: "#a580dc", road: "#53496d", stripe: "#776087" },
  { park: "#609c94", hedge: "#43747c", slab: "#968cb5", awning: "#ec727c", road: "#38334e", stripe: "#484166" },
]
type Palette = typeof palettes[number]

const enamel = ["#ffbc4d", "#fa727d", "#9fbaff", "#71d6b7", "#e59bff", "#fc9f52"]

function car(c: Brush, lane: Lane, colour: string, dark: boolean, time: number) {
  const half = lane.width / 2
  if (dark) {
    shape(c, "M11 -6 L48 -12 L48 11 L11 6Z", "#ffed9144")
    oval(c, half, 0, 13, 8, "#ffea9744")
  }
  if (lane.vehicle === "scooter") {
    box(c, -14, -3.6, 28, 7.2, 3, ink)
    box(c, -9, -6.4, 20, 13, 6.5, colour, ink, 1.8)
    box(c, -12, -5.5, 8, 11, 2, "#ffe8a4", ink, 1.7)
    line(c, 8, -7.7, 8, 7.7, ink, 2.7)
    oval(c, 11, 0, 2, 3.6, "#fffdd5", ink, 1.1)
    oval(c, 0, 0, 7.4, 8, colour, ink, 1.7)
    shape(c, "M1 -6 Q10 0 1 6Z", "#494756")
    line(c, -5, -2, -3, -4, paper, 1.6)
    return
  }
  for (const sign of [-1, 1]) {
    box(c, -half + 5, sign * 10 - 2, 8, 4, 2, ink)
    box(c, half - 13, sign * 10 - 2, 8, 4, 2, ink)
  }
  box(c, -half, -10.5, lane.width, 21, 6, colour, ink, 1.9)
  for (const sign of [-1, 1]) {
    box(c, half - 3.5, sign * 5.6 - 2, 2.7, 4.5, 1, "#fff7c6")
    box(c, -half + 0.3, sign * 5 - 1.9, 2.2, 4, 1, "#b0344d")
  }
  line(c, -half + 4, 8.2, half - 5, 8.2, "#59273342", 2.4)
  if (lane.vehicle === "van") {
    box(c, 9.5, -8, 10.7, 16, 3, "#384760", ink, 1.3)
    shape(c, "M13 -7 L17 -7 L14 7 L11 7Z", "#7cadae")
    box(c, -half + 3, -9, 32.5, 18, 3, "#fff4d9", ink, 1.25)
    for (let i = 0; i < 5; i++) line(c, -21 + i * 6, -7.5, -21 + i * 6, 7.5, colour, 2)
    oval(c, -8, 0, 8.1, 8.1, "#fff6c3", ink, 1.3)
    heart(c, -8, 0, 0.55)
  } else {
    box(c, -14, -8, 25.5, 16, 4.4, "#465373", ink, 1.5)
    shape(c, "M4 -7 L9 -7 L6 7 L1 7Z M-10 -7 L-8 -7 L-11 6 L-13 4Z", "#94c5d8")
    box(c, -9, -7, 13.5, 14, 2.8, colour, ink, 1.3)
    line(c, -7, -5, 1, -5, "#ffffff85", 1.6)
    line(c, 14.5, -4, 15.5, -2, paper, 1.4)
  }
  if (dark) twinkle(c, half + 1, -5, 1.6 + Math.sin(time * 4) * 0.45)
}

function roadway(c: Brush, lane: Lane, y: number, pitch: number, palette: Palette, v: CrossingView, time: number, id: number) {
  const direction = Math.sign(lane.speed)
  box(c, 0, y - pitch / 2, 360, pitch + 0.5, 0, palette.road)
  for (let x = 3; x < 360; x += 26) {
    line(c, x, y - pitch / 2 + 0.5, x + 12, y - pitch / 2 + 0.5, "#fff1c265", 1.6)
  }
  for (let x = 15; x < 360; x += 82) {
    c.save()
    c.translate(x, y)
    c.scale(direction, 1)
    shape(c, "M-6 -5 L-1 0 L-6 5 M1 -5 L6 0 L1 5", "", palette.stripe, 3)
    c.restore()
  }
  const centres = traffic(lane, v.time, v.phase)
  for (const x of centres) {
    c.save()
    c.translate(x, y)
    c.scale(direction, Math.min(1.28, pitch / 31))
    oval(c, -1, 4, lane.width / 2 + 2, 10, "#180e2750")
    const order = Math.round((x - v.time / 60 * lane.speed - v.phase - lane.offset) / lane.spacing)
    car(c, lane, enamel[((order + id * 2) % 6 + 6) % 6], v.wave === 3, time)
    c.restore()
  }
}

function shrub(c: Brush, x: number, y: number, palette: Palette, scale: number) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  oval(c, 0, 2, 17, 8, "#42313e39")
  shape(c, "M-16 1 Q-20 -10 -8 -9 Q-1 -19 9 -9 Q19 -8 16 0 Q18 9 2 7 Q-14 11 -16 1Z", palette.hedge, "#314744", 1.4)
  shape(c, "M-11 0 Q-11 -4 -7 -4 M-2 -7 Q1 -10 4 -6", "", "#d5f1aa", 2)
  flower(c, 6, 0, 0.67, paper)
  c.restore()
}

function planters(c: Brush, y: number, pitch: number, palette: Palette, side: number) {
  const half = pitch / 2
  box(c, 0, y - half, 360, pitch, 0, palette.park)
  for (let i = 0; i < 18; i++) {
    const x = i * 20
    box(c, x, y - half, 20, 4, 1, palette.slab, ink, 0.8)
    box(c, x, y + half - 4, 20, 4, 1, palette.slab, ink, 0.8)
    if (i % 2) {
      line(c, x, y - 3, x + 1, y, "#433d334c", 1.4)
      line(c, x + 4, y - 2, x + 3, y, "#433d334c", 1.4)
    } else if ((i + side) % 3) flower(c, x + 2, y + (i % 3) * 3 - 3, 0.67, paper)
  }
  for (const x of [0, 360]) shrub(c, x, y, palette, Math.min(0.9, pitch / 33))
}

function picnic(c: Brush, v: CrossingView, y: number, pitch: number, time: number, palette: Palette) {
  const x = columnX(streets[v.wave].blanket)
  planters(c, y, pitch, palette, 1)
  c.save()
  c.translate(x, y)
  c.scale(1, Math.min(1, pitch / 39))
  box(c, -69, -17, 138, 36, 6, "#563a446b")
  box(c, -68, -18, 136, 34, 5, "#fff7ef", ink, 1.8)
  for (let i = -7; i < 8; i++) box(c, i * 9 - 3.6, -17, 7.2, 32, 0, "#fa657973")
  for (let i = -1; i < 2; i++) box(c, -67, i * 11 - 5, 134, 8, 0, "#fa65797d")
  for (const sign of [-1, 1]) {
    oval(c, sign * 23, -1, 13.5, 13, sign === -1 ? "#d0caff" : "#ffd38b", ink, 1.5)
    oval(c, sign * 23, -1, 9, 8.5, paper)
    oval(c, sign * 50, -1, 9.5, 9, "#fff5e1", ink, 1.2)
    oval(c, sign * 50, -1, 6.6, 6, sign === 1 ? "#f1ac4f" : "#fe8189")
    flower(c, sign * 50, -2, 0.75, "#fff4cc")
  }
  c.restore()
  const floating = y - pitch * 0.15 + Math.sin(time * 4) * 1.8
  heart(c, x, floating, v.cheer ? 1.3 : 0.88)
  if (v.cheer) confetti(c, x, y - 20, 1 - v.cheer / celebrationFrames, 102)
}

function pavement(c: Brush, h: number, pitch: number, v: CrossingView, palette: Palette, time: number) {
  const start = bank(v.wave)
  wash(c, h, palette.slab, palette.park)
  for (const sign of [-1, 1]) {
    const y = h / 2 + sign * start * pitch
    const edge = y - sign * pitch / 2
    for (let i = 0; i < 9; i++) {
      const x = columnX(i)
      box(c, x - 20, y - pitch / 2, 40, pitch, 1.2, palette.slab, "#80605055", 1)
      line(c, x - 19, edge, x + 19, edge, ink, 1.5)
      c.save()
      c.translate(x, y)
      c.scale(1, sign)
      shape(c, "M-7 3 L0 -4 L7 3", "", "#67414f53", 3.4)
      c.restore()
    }
    const border = Math.abs(edge - (sign === 1 ? h : 0)) - pitch
    if (border < 10) continue
    for (let i = 0; i < 11; i++) shrub(c, i * 36, y + sign * (pitch / 2 + 11), palette, 1.34)
    if (border < 36) continue
    const size = Math.min(48, border - 23)
    const top = sign === -1 ? 0 : h - size
    for (let i = 0; i < 18; i++) {
      const x = i * 20
      box(c, x, top + sign * 6, 20, size + 4, 8, i % 2 ? paper : palette.awning, ink, 1.5)
    }
    if (v.wave === 3 || border > 56) {
      const rail = sign === -1 ? size : h - size
      c.beginPath()
      c.moveTo(0, rail)
      c.quadraticCurveTo(180, rail - sign * 22, 360, rail)
      paint(c, "", ink, 1.8)
      for (let x = 15; x < 360; x += 30) {
        const by = rail - sign * (4 + 11 * (1 - ((x - 180) / 180) ** 2))
        oval(c, x, by, 5.1, 5.1, "#ffca58", ink, 1.3)
        twinkle(c, x, by, 2 + Math.sin(x + time * 4))
      }
    }
  }
}

function walker(c: Brush, v: CrossingView, id: Player, height: number, pitch: number, time: number) {
  const p = v.pair[id]
  const x = columnX(p.col)
  const sign = id === 0 ? 1 : -1
  const y = height / 2 + sign * p.row * pitch
  const jump = Math.sin(p.hop / hopFrames * Math.PI)
  const size = Math.min(1, pitch / 39)
  const bob = p.hit ? 5 + Math.sin(time * 6) * 3 : jump * 9
  const mid = y - bob
  oval(c, x, y + 11 * size, 15 * size, 4.5, "#35263766")
  if (p.shield || p.hit) {
    const hit = p.hit > 0
    const colour = hit ? "#ff6575" : "#81ffed"
    const r = size * 25
    oval(c, x, mid - 4, r, r, hit ? "#ffe4e4dc" : "#c9fff1ad", ink, 2.7)
    oval(c, x, mid - 4, r - 1, r - 1, "", colour, 2.6)
    if (hit) {
      box(c, x - 19, mid + r, 38, 5, 2.5, ink)
      box(c, x - 18, mid + r + 1, 36 * p.hit / rescueFrames, 3, 1.5, colour)
    }
    twinkle(c, x - r * 0.65, mid - r * 0.87, 5)
  }
  mascot(c, {
    x, y: mid + 15 * size, player: id, facing: id === 0 ? 1 : -1, time, jump,
    mood: p.hit ? "oops" : p.home ? "happy" : undefined,
    scale: size,
  })
  if (p.hit) {
    c.save()
    c.translate(x + 15 * size, mid - 21 * size)
    oval(c, 0, 0, 8, 8, "#ff6575", ink, 1.6)
    line(c, 0, -4.2, 0, 0, paper, 2.5)
    oval(c, 0, 3.8, 1.4, 1.4, paper)
    c.restore()
  }
}

export function interpolateCrossing(from: CrossingView, to: CrossingView, t: number): CrossingView {
  if (from.wave !== to.wave || to.cheer) return to
  const interpolate = (id: Player) => {
    const a = from.pair[id]
    const b = to.pair[id]
    if (a.hit || b.hit) return b
    return {
      ...b,
      col: blend(a.col, b.col, t),
      row: blend(a.row, b.row, t),
      hop: blend(a.hop < b.hop ? hopFrames : a.hop, b.hop, t),
    }
  }
  return { ...to, time: blend(from.time, to.time, t), pair: [interpolate(0), interpolate(1)] }
}

export function drawStreet(c: Brush, height: number, v: CrossingView, time: number) {
  const street = streets[v.wave]
  const palette = palettes[v.wave]
  const border = v.wave === 0 ? 94 : 44
  const pitch = Math.max(26, Math.min(49, (height - border) / (bank(v.wave) * 2 + 1)))
  pavement(c, height, pitch, v, palette, time)
  for (const player of players) {
    const sign = player === 0 ? 1 : -1
    street.sides[player].forEach((lane, index) => {
      const y = height / 2 + sign * (index + 1) * pitch
      if (lane) roadway(c, lane, y, pitch, palette, v, time, index + player)
      else planters(c, y, pitch, palette, player)
    })
  }
  picnic(c, v, height / 2, pitch, time, palette)
  for (const player of players) walker(c, v, player, height, pitch, time)
}
