import type { GameOptions, Player } from "../game.ts"
import { arcadeSession, clamp, fps, other, players, round } from "./session.ts"
import type { Clock, Direction, Pair } from "./session.ts"

export interface Lane {
  speed: number
  spacing: number
  vehicle: "van" | "car" | "scooter"
  width: number
  offset: number
}

function lane(speed: number, spacing: number, vehicle: Lane["vehicle"], offset: number): Lane {
  const width = { van: 54, car: 41, scooter: 30 }[vehicle]
  return { speed, spacing, vehicle, width, offset }
}

interface Street {
  name: string
  blanket: number
  start: Pair<number>
  // Each side is ordered from the picnic out. A null lane is a planted refuge.
  sides: Pair<(Lane | null)[]>
}

export const streets: Street[] = [
  {
    name: "Pear Lane", blanket: 4, start: [2, 6],
    sides: [
      [lane(78, 206, "van", 96), null, lane(-64, 183, "car", 16)],
      [lane(-72, 188, "car", 5), null, lane(74, 195, "scooter", 158)],
    ],
  },
  {
    name: "Market Mile", blanket: 3, start: [6, 1],
    sides: [
      [lane(-84, 197, "van", 80), lane(74, 165, "car", 5), null, lane(100, 160, "scooter", 15)],
      [lane(92, 172, "car", 20), lane(-71, 198, "van", 124), null, lane(-94, 168, "car", 112)],
    ],
  },
  {
    name: "Sorbet Square", blanket: 5, start: [1, 7],
    sides: [
      [lane(88, 166, "car", 101), lane(-110, 162, "scooter", 50), null,
        lane(96, 180, "van", 16), lane(-82, 163, "car", 126)],
      [lane(-93, 181, "van", 134), lane(112, 157, "car", 83), null,
        lane(-117, 146, "scooter", 13), lane(80, 175, "car", 24)],
    ],
  },
  {
    name: "Lantern Loop", blanket: 4, start: [7, 1],
    sides: [
      [lane(-116, 172, "car", 80), lane(88, 180, "van", 20), lane(-128, 163, "scooter", 51),
        null, lane(107, 160, "car", 90), lane(-96, 174, "van", 40)],
      [lane(97, 178, "van", 36), lane(-122, 157, "scooter", 46), lane(110, 165, "car", 145),
        null, lane(-90, 170, "van", 114), lane(126, 145, "scooter", 7)],
    ],
  },
]

export const hopFrames = 11
export const rescueFrames = 180
export const shieldFrames = 150
export const celebrationFrames = 86
export const columnX = (column: number) => 20 + column * 40
export const bank = (wave: number) => streets[wave].sides[0].length + 1

// Both drawing and collision use the same infinite periodic traffic stream.
// Only the clock and a small phase offset travel over the wire.
export function traffic(lane: Lane, time: number, phase: number): number[] {
  const { offset, spacing, speed, width } = lane
  const first = (offset + phase + time / fps * speed) % spacing
  const centres = []
  for (let x = first - spacing; x < 360 + width / 2; x += spacing) {
    if (x >= -width / 2) centres.push(x)
  }
  return centres
}

interface Walker {
  col: number
  row: number
  hop: number
  hit: number
  shield: number
  gift: boolean
  home: boolean
}

interface Runner extends Walker {
  fromCol: number
  fromRow: number
  toCol: number
  toRow: number
  queue: Direction | null
}

interface CrossingState {
  pair: Pair<Walker>
  wave: number
  time: number
  phase: number
  bumps: number
  saves: number
  cheer: number
}

export type CrossingView = Clock & CrossingState

export function helpFor(pair: Pair<Walker>, player: Player): "Rescue" | "Shield" | undefined {
  const p = pair[player]
  const partner = pair[other(player)]
  if (p.hit || partner.home) return
  if (partner.hit) return "Rescue"
  if (p.home && p.gift && !partner.shield) return "Shield"
}

function spawn(wave: number, player: Player): Runner {
  const col = streets[wave].start[player]
  const row = bank(wave)
  return {
    col, row, fromCol: col, fromRow: row, toCol: col, toRow: row, queue: null,
    hit: 0, hop: 0, shield: 0, home: false, gift: true,
  }
}

function snapshot({ col, row, hop, hit, shield, home, gift }: Runner): Walker {
  return { col: round(col), row: round(row), hop, hit, shield, home, gift }
}

function hop(p: Runner, dir: Direction, blanket: number): boolean {
  if (p.home || p.hit) return false
  if (p.hop) {
    if (p.queue !== null) return false
    p.queue = dir
    return true
  }
  p.fromCol = p.col
  p.fromRow = p.row
  p.toCol = clamp(p.col + (dir || (p.row === 0 ? Math.sign(blanket - p.col) : 0)), 0, 8)
  p.toRow = dir === 0 ? Math.max(0, p.row - 1) : p.row
  if (p.col === p.toCol && p.row === p.toRow) return false
  p.hop = hopFrames
  return true
}

function collides(p: Runner, lanes: Street["sides"][number], time: number, phase: number) {
  const lane = lanes[Math.round(p.row) - 1]
  if (!lane || p.shield) return false
  const x = columnX(p.col)
  return traffic(lane, time, phase).some(car => Math.abs(car - x) < lane.width / 2 + 7)
}

// A bell pulls a friend to the next refuge. Waiting returns them to the
// previous refuge. Both directions stop at a safe tile, even after a side hop.
function returnToSafety(p: Runner, lanes: Street["sides"][number], direction: -1 | 1) {
  let row = Math.round(p.row)
  while (lanes[row - 1]) row += direction
  p.col = Math.round(p.col)
  p.row = row
  p.hit = 0
}

export function createCrossing(options: GameOptions) {
  return arcadeSession<CrossingState>(options, "basket", seed => {
    const phase = (seed * 31) % 79 - 39
    let wave = 0
    let time = 0
    let bumps = 0
    let saves = 0
    let cheer = 0
    const pair: Pair<Runner> = [spawn(0, 0), spawn(0, 1)]

    function advance(player: Player) {
      const p = pair[player]
      const { sides, blanket } = streets[wave]
      if (p.home) return
      if (p.hit) {
        if (--p.hit === 0) returnToSafety(p, sides[player], 1)
        return
      }
      if (p.shield > 0) p.shield--
      if (p.hop) {
        const t = 1 - (--p.hop / hopFrames)
        p.col = p.fromCol + (p.toCol - p.fromCol) * t
        p.row = p.fromRow + (p.toRow - p.fromRow) * t
      }
      if (collides(p, sides[player], time, phase)) {
        bumps++
        p.hit = rescueFrames
        p.hop = 0
        p.queue = null
        return
      }
      if (p.hop) return
      if (p.row === 0 && Math.abs(p.col - blanket) <= 1) {
        p.home = true
        p.queue = null
        p.col = blanket + (player === 0 ? -0.55 : 0.55)
      } else if (p.queue !== null) {
        const dir = p.queue
        p.queue = null
        hop(p, dir, blanket)
      }
    }

    return {
      clearInput() {
        for (const p of pair) p.queue = null
      },
      input(player, command) {
        if (cheer) return false
        if (command !== "assist") return hop(pair[player], command, streets[wave].blanket)
        const help = helpFor(pair, player)
        if (!help) return false
        const partner = other(player)
        if (help === "Rescue") {
          returnToSafety(pair[partner], streets[wave].sides[partner], -1)
          saves++
        } else {
          pair[player].gift = false
          pair[partner].shield = shieldFrames
        }
        return true
      },
      step() {
        if (cheer) {
          if (--cheer === 0) {
            wave++
            time = 0
            for (const player of players) pair[player] = spawn(wave, player)
          }
          return false
        }
        time++
        for (const player of players) advance(player)
        if (!pair.every(p => p.home)) return false
        if (wave === streets.length - 1) return true
        cheer = celebrationFrames
        return false
      },
      project() {
        return { pair: [snapshot(pair[0]), snapshot(pair[1])], wave, time, phase, bumps, saves, cheer }
      },
    }
  })
}
