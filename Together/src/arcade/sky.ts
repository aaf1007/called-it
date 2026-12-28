import { slack } from "./climb.ts"
import type { ClimbView } from "./climb.ts"
import { brambleX, routes } from "./routes.ts"
import type { Ledge } from "./routes.ts"
import { box, confetti, flower, heart, ink, line, mascot, oval, paint, paper, shape, twinkle, wash } from "./paint.ts"
import type { Brush } from "./paint.ts"
import { blend, clamp, players } from "./session.ts"

const skies = [
  { top: "#8bdadb", light: "#ffedbd", cloud: "#fffbe4", far: "#a2d0ac", near: "#70b996", turf: "#b4da75", earth: "#db9662" },
  { top: "#82c3ef", light: "#ffe9ed", cloud: "#fffaff", far: "#bcb4e2", near: "#9392c7", turf: "#87dfc3", earth: "#ba806d" },
  { top: "#f59b92", light: "#ffdf99", cloud: "#ffdfbc", far: "#ef9d86", near: "#c6737d", turf: "#ffbe68", earth: "#c86465" },
  { top: "#302b64", light: "#af9cd9", cloud: "#aaa1db", far: "#8479bd", near: "#65579c", turf: "#a2cfff", earth: "#9472bb" },
]

export const zoneOf = (view: ClimbView) => routes[view.route].flags.filter(index => view.flag >= index).length

function windmill(c: Brush, x: number, y: number, time: number) {
  c.save()
  c.translate(x, y)
  shape(c, "M-9 6 L-6 -29 L6 -29 L10 6Z", "#ffedd6", "#997b88")
  shape(c, "M-10 -27 L0 -39 L10 -27Z", "#f38383", "#997b88")
  box(c, -3, -6, 6, 10, 3, "#997b88")
  c.translate(0, -23)
  c.rotate(time * 0.48)
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2)
    shape(c, "M-2 0 L-5 -28 L2 -28 L2 0Z", paper, "#997b88", 1)
    line(c, -3, -25, 1, -25, "#f38383", 3)
  }
  oval(c, 0, 0, 3.7, 3.7, "#ffc55e", "#997b88")
  c.restore()
}

function kite(c: Brush, x: number, y: number, time: number) {
  c.save()
  c.translate(x, y + Math.sin(time) * 4)
  c.rotate(-0.32 + Math.sin(time * 1.5) * 0.12)
  shape(c, "M0 15 C-1 34 -18 19 -12 41", "", "#996776", 1.3)
  shape(c, "M-11 25 L-4 30 L-3 22 L-13 29Z", "#e77874")
  shape(c, "M-11 -4 L0 -14 L11 -4 L0 15Z", "#ff877a", "#995964", 1.25)
  shape(c, "M-10 -4 L0 -13 L0 -4 L10 -4 L0 14 L0 -4Z", "#ffe28e")
  c.restore()
}

function landscape(c: Brush, h: number, camera: number, zone: number, time: number) {
  const palette = skies[zone]
  wash(c, h, palette.top, palette.light)
  const sunX = zone % 2 ? 77 : 290
  const sunY = h * 0.195 + Math.sin(camera / 300) * 26
  oval(c, sunX, sunY, 53, 53, "#fff8b12d")
  oval(c, sunX, sunY, 40, 40, "#fff6c744")
  oval(c, sunX, sunY, 31, 31, zone === 3 ? "#fffbdc" : "#ffe68d", "#fffbdb", 2)
  if (zone === 3) {
    for (const [x, y, r] of [[-14, -11, 6], [-17, 7, 3], [8, 12, 6.5]]) {
      oval(c, sunX + x, sunY + y, r, r, "#e8dead")
    }
  }

  for (let i = 0; i < 8; i++) {
    const x = (i * 247 + time * (i % 3 + 2) + 125) % 545 - 86
    c.save()
    c.globalAlpha = zone === 3 ? 0.43 : 0.64
    c.translate(x, (101 * i + camera * 0.24 + 46) % (h + 85) - 28)
    const s = (i % 3) * 0.23 + 0.65
    c.scale(s, s)
    shape(c, "M-48 8 Q-57 0 -38 -4 Q-36 -17 -20 -14 C-16 -39 20 -32 21 -11 Q34 -16 38 -4 Q60 -3 50 7 Q0 11 -48 8Z", palette.cloud)
    c.restore()
  }
  for (let i = 0; i < (zone === 3 ? 44 : 15); i++) {
    const x = 4 + (i * 83) % 352
    const y = (i * 59 + camera * 0.16) % h
    twinkle(c, x, y, 2 + 1.4 * Math.sin(i + time * 2), zone === 3 ? "#fffbd9" : "#ffffffa8")
  }

  const base = h * 0.68 + Math.sin(camera * 0.009) * 28
  for (let i = -1; i < 5; i++) {
    const x = 18 + i * 108
    const y = base + Math.sin(i * 5 + camera / 170) * 38
    box(c, x - 68, y, 139, h, 69, palette.far)
    box(c, x - 49, y + 43, 6, 24, 3, "#ffffff33")
    box(c, x - 35, y + 36, 5, 12, 3, "#ffffff33")
  }
  const ridge = h * 0.84 + Math.cos(camera * 0.012) * 20
  if (zone === 1) windmill(c, 50, ridge - 15, time)
  if (zone === 0 || zone === 2) kite(c, zone === 0 ? 53 : 299, h * 0.47, time)
  for (let i = -1; i < 7; i++) {
    const x = i * 69 + 16
    const y = ridge + Math.sin(i + camera / 300) * 18
    if (i % 2 === 0) {
      line(c, x, y - 40, x, y + 9, palette.near, 5)
      oval(c, x, y - 45, 13, 26, palette.near)
    }
    box(c, x - 55, y, 120, h, 60, palette.near)
  }
  for (let i = 0; i < 28; i++) {
    const x = (i * 47 + 5) % 360
    const y = h - 4 - (i * 13) % 38
    oval(c, x, y, 15, 18, "#00032c10")
    if (i % 3 === 0) flower(c, x, y, 0.8, i % 2 ? "#ffafbb" : "#fff5bc")
  }
}

function balloon(c: Brush, time: number) {
  const sway = Math.sin(time * 1.8) * 4
  for (const sign of [-1, 1]) {
    line(c, sign * 69, 0, sign * 57 + sway, -101, ink, 2.8)
    line(c, sign * 63, 0, sign * 11 + sway, -97, ink, 1.8)
  }
  c.save()
  c.translate(sway, -121)
  shape(c, "M-41 45 C-106 0 -74 -72 0 -72 C74 -72 106 0 41 45Z", "#f3727e", ink, 2.4)
  shape(c, "M-31 45 Q-83 -58 0 -71 Q83 -58 31 45Z", "#ffd490", ink)
  shape(c, "M-9 45 Q-32 -46 0 -71 Q32 -46 9 45Z", "#ff8b76", ink)
  box(c, -42, 39, 84, 11, 5, "#ffbf62", ink, 2.6)
  heart(c, 0, -2, 2, paper)
  c.restore()
}

function platform(c: Brush, ledge: Ledge, index: number, x: number, y: number, zone: number, time: number, active: boolean) {
  const { width, kind } = ledge
  const r = width / 2
  const palette = skies[zone]
  c.save()
  c.translate(x, y)
  if (kind === "basket") balloon(c, time)
  if (kind === "cloud") {
    box(c, -r + 2, 0, width - 4, 20, 10, "#c6e8ff", ink, 2)
    for (let i = 0; i < 4; i++) oval(c, (i - 1.5) * r / 2.3, 13, 12, i % 2 === 0 ? 10 : 14, "#c6e8ff", ink, 1.8)
    box(c, -r + 4, 4, width - 8, 14, 7, "#c6e8ff")
    box(c, -r, -3, width, 15, 8, paper, ink, 2)
    shape(c, "M-12 1 L-17 4 L-12 7 M12 1 L17 4 L12 7", "", "#637ba1", 1.8)
    c.restore()
    return
  }
  const depth = kind === "basket" ? 33 : index ? 21 : 60
  box(c, -r + 6, 2, width - 12, depth, 11, kind === "basket" ? "#e59856" : palette.earth, ink, 2)
  for (let i = -r + 17; i < r - 9; i += 19) {
    line(c, i, 12, i - 2, 16, "#87422d59", 3)
    if (kind === "basket" || !index) line(c, i + 6, 24, i + 4, 27, "#87422d59", 3)
  }
  if (!index) {
    for (let i = -r + 23; i < r - 12; i += 23) {
      oval(c, i, 41 + Math.sin(i) * 4, 5.5, 3.5, "#fcb779")
      oval(c, i + 8, 47, 2, 2, "#bf744a")
    }
  }
  const surface = kind === "spring" ? "#ff8ba6" : kind === "basket" ? "#ffd17f" : palette.turf
  box(c, -r, -2, width, 13, 7, surface, ink, 2.1)
  line(c, -r + 7, 1.6, r - 7, 1.6, "#fffaff72", 2.4)
  if (kind === "spring") {
    for (const sign of [-1, 1]) flower(c, sign * (r - 9), -1, 1.45, "#ff96b4")
    shape(c, "M-9 7 L0 2 L9 7 M-9 16 L0 11 L9 16", "", ink, 2.8)
  } else if (kind === "flag") {
    c.save()
    c.translate(-r + 12, -3)
    line(c, 0, 2, 0, -55, ink, 3)
    c.rotate(Math.sin(time * 3.2) * 0.022)
    shape(c, "M1 -52 Q8 -56 17 -52 T34 -52 L31 -30 Q23 -26 16 -30 T1 -30Z", active ? "#87f4bb" : "#ffe684", ink, 2)
    if (active) shape(c, "M9 -41 L14 -36 L24 -46", "", ink, 3)
    else heart(c, 16, -41, 0.62)
    oval(c, 0, -55, 2.6, 2.6, "#ffbc64", ink)
    c.restore()
  } else if (kind !== "basket") {
    const fx = (index % 2 ? -1 : 1) * (r - 13)
    line(c, fx, -1, fx + 2, -9, "#43755e", 2)
    flower(c, fx + 2, -10, 1, index % 3 ? paper : "#ffabb0")
    shape(c, "M-13 5 Q-10 -4 -8 5 Q-6 0 -3 5", "", "#52322e66", 1)
  }
  c.restore()
}

function thorn(c: Brush, x: number, y: number, time: number) {
  c.save()
  c.translate(x, y)
  c.rotate(Math.sin(time * 4.7) * 0.16)
  shape(c, "M0 -16 L5 -10 L13 -12 L12 -4 L17 1 L11 5 L12 13 L5 11 L-1 16 L-5 10 L-13 12 L-11 5 L-17 0 L-11 -5 L-12 -13 L-5 -10Z", "#654475", ink, 2)
  oval(c, 0, 1, 10.6, 10.9, "#4e375d")
  shape(c, "M-6 -1 L-2 1 M6 -1 L2 1", "", "#fffad9", 2.4)
  line(c, -1.7, 6, 1.7, 6, "#e992a9", 1.6)
  c.restore()
}

function tether(c: Brush, view: ClimbView, base: number) {
  const [a, b] = view.team
  const length = Math.hypot(a.x - b.x, a.y - b.y)
  const pulling = a.pull > 0 || b.pull > 0
  const sag = pulling ? 0 : Math.max(0, slack - length) * 0.24
  c.beginPath()
  c.moveTo(a.x, base - a.y - 12)
  c.quadraticCurveTo((a.x + b.x) / 2, base - (a.y + b.y) / 2 - 12 + sag, b.x, base - b.y - 12)
  paint(c, "", ink, 5)
  paint(c, "", length > 148 ? "#ff6f68" : "#ffd768", 3)
  c.setLineDash([2, 8])
  c.lineDashOffset = pulling ? -view.frame : 0
  paint(c, "", paper, 2)
  c.setLineDash([])
}

export function interpolateClimb(from: ClimbView, to: ClimbView, t: number): ClimbView {
  if (from.route !== to.route || from.reset || to.reset) return to
  const interpolate = (id: 0 | 1) => ({
    ...to.team[id],
    x: blend(from.team[id].x, to.team[id].x, t),
    y: blend(from.team[id].y, to.team[id].y, t),
  })
  return { ...to, frame: blend(from.frame, to.frame, t), team: [interpolate(0), interpolate(1)] }
}

export function skyPainter() {
  let camera = 0
  let lastFrame = -1
  const landed = [-99, -99]
  const previous = [0, 0]
  return (c: Brush, height: number, view: ClimbView, time: number, dt: number) => {
    const { team, frame, reset } = view
    const { ledges, ledgeX, summit, brambles } = routes[view.route]
    const zone = zoneOf(view)
    const low = Math.min(team[0].y, team[1].y)
    const high = Math.max(team[0].y, team[1].y)
    const bottom = height - Math.min(72, height * 0.14)
    const lift = view.status === "won" ? Math.min(147, bottom - 205) : 34
    const target = Math.max(0, low - lift, high - bottom + 118)
    if (frame < lastFrame) {
      landed.fill(-99)
      previous.fill(0)
    }
    if (lastFrame < 0 || frame < lastFrame || Math.abs(camera - target) > 250) camera = target
    if (view.status !== "paused") camera += (target - camera) * (1 - Math.exp(-dt * 6))
    camera = clamp(camera, high - bottom + 55, Math.max(0, low + height - bottom - 12))
    lastFrame = frame
    const base = bottom + camera
    landscape(c, height, camera, zone, time)
    for (let i = 0; i <= summit; i++) {
      const ledge = ledges[i]
      const y = base - ledge.y
      if (y < -64 || y > height + (i === summit ? 204 : 61)) continue
      const x = ledgeX(i, frame)
      platform(c, ledge, i, x, y, zone, time, i <= view.flag)
      if (ledge.heart !== undefined && !(view.collected & (1 << i))) {
        const cx = x + ledge.heart
        const cy = y - 31 + Math.sin(time * 3.5 + i) * 3
        oval(c, cx, cy, 15, 15, "#fff4af6b")
        heart(c, cx, cy, 1 + Math.sin(time * 4) * 0.04)
        twinkle(c, cx + 11, cy - 10, 3.3 + Math.cos(time * 4 + i))
      }
    }
    for (const obstacle of brambles) {
      const y = base - obstacle.y
      if (y < -25 || y > height + 25) continue
      for (let x = obstacle.x - obstacle.range; x <= obstacle.x + obstacle.range; x += 10) {
        oval(c, x, y, 1.1, 1.1, "#52345e70")
      }
      thorn(c, brambleX(obstacle, frame), y, time)
    }
    tether(c, view, base)
    const separation = team[0].on >= 0 && team[0].on === team[1].on
      ? Math.max(0, 38 - Math.abs(team[0].x - team[1].x)) / 2 : 0
    for (const id of players) {
      const p = team[id]
      const y = base - p.y
      const left = team[0].x <= team[1].x ? 0 : 1
      const x = clamp(p.x + (id === left ? -separation : separation), 18, 342)
      if (p.on >= 0 && previous[id] < 0) landed[id] = frame
      previous[id] = p.on
      const elapsed = frame - landed[id]
      if (p.on >= 0) oval(c, x, y, 14, 3.4, "#4c2a3540")
      if (elapsed >= 0 && elapsed < 13) {
        for (const side of [-1, 1]) oval(c, p.x + side * (12 + elapsed), y - elapsed * 0.5, 5 - elapsed * 0.35, 2, paper)
      }
      const faceRight = Math.abs(p.vx) > 18 ? p.vx > 0 : id === 0
      mascot(c, {
        x, y, player: id, time, facing: faceRight ? 1 : -1,
        squash: elapsed < 0 ? 0 : Math.max(0, 1 - elapsed / 9),
        jump: p.on < 0 ? 1 : 0,
        mood: reset ? "oops" : p.pull || p.on === summit ? "happy" : undefined,
      })
      if (reset) confetti(c, p.x, y - 22, 1 - reset / 42, 46)
      if (p.on === view.flag && view.flag !== 0 && elapsed >= 0) confetti(c, p.x, y - 26, elapsed / 33, 66)
    }
  }
}
