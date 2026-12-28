import { type Seat } from "../core.ts"

export const seats = [0, 1] as const
// Allow a queued poll as well as the upload of a press.
export const maxPressAgeMs = 1000
export const palette = ["#28354b", "#ff5982", "#3594ea", "#21b98f"]
export const penWidth = 0.01875
export const maxPoints = 256
export const cups = ["Cherry", "Sky", "Grape"]
export const flavours = ["Strawberry", "Mint chip", "Chocolate"]
export const toppings = ["Cherries", "Sprinkles", "Fudge"]
export const things = ["the kite", "the sail", "the pail", "Clover’s hat", "the beach ball", "the shell"]
export const directions = ["Up", "Right", "Down", "Left"]
export const prizes = ["Pup", "Clover", "Kitten", "Heart", "Star"]

export function shuffle<T>(values: readonly T[]): T[] {
  const result = values.slice()
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function nextHop(position: number, direction: number): number | null {
  const allowed = [position >= 5, position % 5 < 4, position < 20, position % 5 > 0]
  return allowed[direction] ? position + [-5, 1, 5, -1][direction] : null
}

// Both legs must work without walking through the locked cottage on the way to the key.
export function makeMeadow() {
  const meadow = Array.from({ length: 23 }, (_, i) => i + 1)
  for (let attempt = 0; attempt < 24; attempt++) {
    const [keyAt, ...tiles] = shuffle(meadow)
    const puddles = tiles.slice(0, 7)
    const reachable = new Set([0])
    for (const tile of reachable) {
      if (tile === 24) continue
      for (let d = 0; d < 4; d++) {
        const next = nextHop(tile, d)
        if (next !== null && !puddles.includes(next)) reachable.add(next)
      }
    }
    if (reachable.has(keyAt) && reachable.has(24)) return { keyAt, puddles }
  }
  return { keyAt: 4, puddles: [1, 9, 10, 12, 18, 21] }
}

export const owner = (tile: number): Seat => (tile % 2 ? 1 : 0)
export const maxRotations = 16
// Clockwise from north. The solution snakes from the west heart to the east heart.
const exits = [
  [1, 3],
  [1, 3],
  [2, 3],
  [1, 2],
  [1, 3],
  [0, 3],
  [0, 1],
  [1, 3],
  [1, 3],
]
export const openings = (tile: number, rotation: number) => exits[tile].map((side) => (side + rotation) % 4)
export function misaligned(turns: number[], seat: Seat) {
  return turns.findIndex(
    (turn, index) =>
      owner(index) === seat && turn % (exits[index][0] === 1 && exits[index][1] === 3 ? 2 : 4) !== 0,
  )
}

export function scatterStars() {
  const turns = exits.map(() => Math.floor(Math.random() * 4))
  for (const seat of seats) if (misaligned(turns, seat) < 0) turns[seat]++
  return turns
}

export function traceStars(turns: number[]) {
  function walk(tile: number, entering: number) {
    const path: number[] = []
    while (tile >= 0 && tile < 9 && !path.includes(tile)) {
      const sides = openings(tile, turns[tile])
      if (!sides.includes(entering)) break
      path.push(tile)
      const exit = sides[0] === entering ? sides[1] : sides[0]
      if ((exit === 1 && tile % 3 === 2) || (exit === 3 && tile % 3 === 0)) break
      tile += [-3, 1, 3, -1][exit]
      entering = (exit + 2) % 4
    }
    return path
  }
  const left = walk(0, 3)
  const right = walk(8, 1)
  return {
    lit: new Set([...left, ...right]),
    connected: left.length === 9 && left[8] === 8 && right.length === 9,
  }
}

export interface Motion {
  phase: "aim" | "grip" | "swap"
  since: number
  slow: boolean
}
export function clawPosition(motion: Motion, now: number): number {
  const period = motion.phase === "grip" ? 920 : 1550
  const elapsed = Math.max(0, now - motion.since) * (motion.slow ? 0.48 : 1)
  return 1 - Math.abs(((elapsed / period) % 2) - 1)
}
