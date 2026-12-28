import type { Player } from "../game.ts"

export type Brush = CanvasRenderingContext2D
export const ink = "#36272d"
export const paper = "#fffdf7"
export const violet = "#7251ce"
export const orange = "#e47238"
export const watermelon = "#ff6479"

const paths = new Map<string, Path2D>()

// Cache the small, fixed set of illustrated silhouettes. Moving geometry is
// drawn directly on the current canvas path.
export function shape(c: Brush, d: string, fill: string, stroke?: string, width = 1.5) {
  let path = paths.get(d)
  if (!path) {
    path = new Path2D(d)
    paths.set(d, path)
  }
  if (fill) {
    c.fillStyle = fill
    c.fill(path)
  }
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke(path)
  }
}

export function paint(c: Brush, fill: string, stroke?: string, width = 1.5) {
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke()
  }
}

export function oval(
  c: Brush, x: number, y: number, rx: number, ry: number, fill: string, stroke?: string, width?: number,
) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI)
  paint(c, fill, stroke, width)
}

export function box(
  c: Brush, x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string, width?: number,
) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  paint(c, fill, stroke, width)
}

export function line(c: Brush, x: number, y: number, x2: number, y2: number, colour: string, width: number) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x2, y2)
  paint(c, "", colour, width)
}

export function wash(c: Brush, height: number, top: string, bottom: string) {
  const gradient = c.createLinearGradient(0, 0, 0, height)
  gradient.addColorStop(0, top)
  gradient.addColorStop(1, bottom)
  c.fillStyle = gradient
  c.fillRect(0, 0, 360, height)
}

export function heart(c: Brush, x: number, y: number, size: number, fill = watermelon, edge = ink) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  shape(c, "M0 8 C-5 4 -12 0 -9 -6 Q-5 -12 0 -6 Q5 -12 9 -6 C12 -1 6 4 0 8Z", fill, edge, 1.7)
  oval(c, -5, -4, 1.8, 1.25, "#fffcf2cc")
  c.restore()
}

export function twinkle(c: Brush, x: number, y: number, size: number, fill = paper) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  shape(c, "M0 -1.4 Q.13 -.13 1 0 Q.13 .13 0 1.4 Q-.13 .13 -1 0 Q-.13 -.13 0 -1.4Z", fill)
  c.restore()
}

export function flower(c: Brush, x: number, y: number, size: number, colour: string) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  shape(c, "M0 -4 C3 -7 6 -3 4 0 C7 3 3 6 0 4 C-3 7 -6 3 -4 0 C-7 -3 -3 -6 0 -4Z", colour)
  oval(c, 0, 0, 2.3, 2.3, "#ffb535")
  c.restore()
}

export type Mood = "happy" | "oops" | "focus" | "blink"

export function face(c: Brush, player: Player, mood: Mood, time: number) {
  const dog = player === 0
  const wiggle = Math.sin(time * 4) * 0.05
  if (dog) {
    shape(c, "M-15 4 Q-19 -6 -9 -11 L-6 -12 L-8 -15 L-3 -14 Q-3 -18 3 -14 Q7 -16 8 -12 C19 -10 21 6 12 9 Q-8 16 -15 4Z", paper, ink, 2)
    for (const sign of [-1, 1]) {
      c.save()
      c.scale(sign, 1)
      c.translate(11, -11)
      c.rotate(wiggle)
      shape(c, "M-1 0 C2 -5 11 4 9 9 C8 15 3 14 2 9Z", ink, ink)
      shape(c, "M4 1 Q6 2 6 4", "", "#766368", 1.4)
      c.restore()
    }
  } else {
    shape(c, "M-16 -4 Q-18 -23 -8 -12 L-6 -10 Q0 -12 6 -10 Q17 -22 16 -4 Q21 12 0 12 Q-21 12 -16 -4Z", "#ffb45f", ink, 2)
    shape(c, "M-14 -9 L-14 -14 L-9 -10Z M14 -8 L14 -13 L9 -9Z", "#f68a67")
    shape(c, "M-2 -10 Q0 -2 2 -10Z M-7 -9 Q-6 -4 -4 -10Z M7 -9 Q6 -4 4 -10Z M-16 -1 L-12 1 L-16 2Z M16 -1 L12 1 L16 2Z", "#dc7533")
    shape(c, "M-12 8 Q-8 7 -5 3 Q0 -2 5 3 Q8 7 12 8 Q4 13 -7 10Z", "#fff5df")
    shape(c, "M-14 4 L-19 3 M-14 6 L-19 7 M14 4 L19 3 M14 6 L19 7", "", ink, 1.25)
  }
  for (const sign of [-1, 1]) {
    c.save()
    c.scale(sign, 1)
    oval(c, 9, 3.1, 2.55, 1.55, dog ? "#ff9e98" : "#ff9092")
    if (mood === "happy") shape(c, "M3 -1 Q5 -5 7 -1", "", ink, 1.9)
    else if (mood === "oops") shape(c, "M7 -3 L4 -1 L7 0", "", ink, 1.65)
    else oval(c, 5.2, -1.4, 1.27, mood === "blink" ? 0.48 : 1.9, ink)
    c.restore()
  }
  shape(c, "M-2 1 Q0 -1 2 1 Q0 5 -2 1Z", ink, ink, 0.8)
  if (mood === "oops") oval(c, 0, 5.1, 1.65, 1.9, ink)
  else {
    if (mood === "happy") oval(c, 0, 5.2, 2, 2.4, "#ff7a84", ink, 1)
    shape(c, "M-3.7 4 Q-1.8 6 0 3 Q1.7 6 3.7 4", "", ink, 1.25)
  }
}

interface Pose {
  x: number
  y: number
  time: number
  player: Player
  facing?: number
  scale?: number
  jump?: number
  squash?: number
  mood?: Mood
}

// Origin is between the feet. The head, paws, ears, scarf and tail each
// follow a different part of the motion.
export function mascot(c: Brush, pose: Pose) {
  const { x, y, player, time, facing = 1, scale = 1, jump = 0, squash = 0 } = pose
  const dog = player === 0
  const mood = pose.mood ?? ((time + player) % 3.7 < 0.105 ? "blink" : "focus")
  const shirt = dog ? violet : "#c44e35"
  const fur = dog ? paper : "#ffb45f"
  const breath = Math.sin(time * 3.7 + player * 2)
  const sway = Math.sin(time * 9 + player)
  c.save()
  c.translate(x, y)
  c.scale(scale * facing * (1 + squash * 0.12), scale * (1 - squash * 0.16))
  c.save()
  c.translate(-6, -7)
  c.rotate(0.17 * sway)
  const tail = dog ? "M0 0 Q-10 1 -9 -6" : "M1 1 Q-11 3 -10 -7 Q-9 -10 -7 -8"
  shape(c, tail, "", ink, 5.6)
  shape(c, tail, "", fur, 2.9)
  c.restore()
  for (const sign of [-1, 1]) {
    oval(c, sign * 5, -2 - jump * (2 + sign * 1.5), 4, 2.6, fur, ink)
    oval(c, sign * (8.3 + jump * 2.8), -9 - jump * 6, 3.3, 3.8, fur, ink)
  }
  box(c, -8.8, -17, 17.6, 13, 5.8, shirt, ink, 1.8)
  shape(c, "M-5 -14 L-15 -9 L-13 -16Z", dog ? "#c9bcff" : "#ffde72", ink)
  box(c, -9.5, -15.7, 19, 5.6, 3, dog ? "#c9bcff" : "#ffde72", ink)
  oval(c, 0.6, -10.2, 2.1, 2.1, "#ffdb60", ink, 1)
  c.translate(0.8, -24 + breath * 0.7 - jump * 1.8)
  c.rotate(0.046 * breath + jump * 0.065)
  face(c, player, mood, time)
  c.restore()
}

export function confetti(c: Brush, x: number, y: number, age: number, distance: number) {
  if (age <= 0 || age >= 1) return
  c.save()
  c.globalAlpha *= 1 - age * age
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8
    const radius = (0.6 + (i % 3) / 5) * Math.sqrt(age) * distance
    twinkle(c, x + Math.cos(angle) * radius, y + Math.sin(angle) * radius + age ** 2 * 25,
      i % 2 ? 4 : 6, [paper, "#ffca49", "#ff8397", "#bcafff"][i % 4])
  }
  c.restore()
}
