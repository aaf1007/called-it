import type { GameOptions, Player } from "../game.ts"
import { brambleX, routes } from "./routes.ts"
import { arcadeSession, clamp, fps, other, players, round } from "./session.ts"
import type { Clock, Pair } from "./session.ts"

interface Climber {
  x: number
  y: number
  vx: number
  vy: number
  on: number
  pull: number
}

interface ClimbState {
  route: number
  team: Pair<Climber>
  flag: number
  collected: number
  falls: number
  reset: number
  pulls: number
}

export type ClimbView = ClimbState & Clock

export function canPull(team: Pair<Climber>, player: Player): boolean {
  const anchor = team[player]
  const partner = team[other(player)]
  // A hanging partner bobs above and below zero velocity. Keep the button
  // available through the swing, but avoid grabbing a rising jumper.
  return anchor.on >= 0 && partner.pull === 0 && anchor.y - partner.y > 40 && partner.vy < 125
}

export const slack = 119
const limit = 190
const gravity = 1000
const stride = 142

// A grounded climber braces the rope. In flight the same tension acts on
// both masses. Damping applies along the line only, leaving swing momentum.
function tension([a, b]: Pair<Climber>) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = Math.hypot(dx, dy)
  if (length <= slack) return
  const nx = dx / length
  const ny = dy / length
  const speed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
  const impulse = Math.max(0, (length - slack) * 36 + speed * 4) / fps
  if (a.on < 0) {
    a.vx += nx * impulse
    a.vy += ny * impulse
  }
  if (b.on < 0) {
    b.vx -= nx * impulse
    b.vy -= ny * impulse
  }
}

// Apply the rope's hard extension limit without clipping sideways velocity.
function constrain([a, b]: Pair<Climber>) {
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  if (length <= limit) return
  const nx = (b.x - a.x) / length
  const ny = (b.y - a.y) / length
  // A moving cloud can carry the two footholds apart. The higher player
  // keeps their grip, leaving the other hanging within reach of a pull.
  if (a.on >= 0 && b.on >= 0) {
    const lower = a.y < b.y ? a : b
    lower.on = -1
  }
  const apart = Math.max(0, (b.vx - a.vx) * nx + (b.vy - a.vy) * ny)
  const weight = a.on < 0 && b.on < 0 ? 0.5 : 1
  for (const p of [a, b]) {
    if (p.on >= 0) continue
    const share = p === a ? weight : -weight
    p.x += share * (length - limit) * nx
    p.y += share * (length - limit) * ny
    p.vx += share * apart * nx
    p.vy += share * apart * ny
  }
}

function snapshot(p: Climber): Climber {
  return { ...p, x: round(p.x), y: round(p.y), vx: round(p.vx), vy: round(p.vy) }
}

export function createClimb(options: GameOptions) {
  const saved = options.saved
  const next = saved && typeof saved === "object" && "nextRoute" in saved ? saved.nextRoute : null
  let route = typeof next === "number" && Number.isInteger(next) && routes[next] ? next : 0
  return arcadeSession<ClimbState>(options, "balloon", () => {
    const { ledges, ledgeX, summit, flags, hearts, brambles } = routes[route]
    function atFlag(index: number, player: Player): Climber {
      const { x, y } = ledges[index]
      return { x: x + (player === 0 ? -23 : 23), y, vx: 0, vy: 0, on: index, pull: 0 }
    }

    const team: Pair<Climber> = [atFlag(0, 0), atFlag(0, 1)]
    const reached: Pair<number> = [0, 0]
    let flag = 0
    let collected = 0
    let falls = 0
    let reset = 0
    let pulls = 0
    let highWater = 0

    function fall(): false {
      reset = 42
      falls++
      return false
    }

    // Reel in toward a point slightly above the anchor, then release the
    // passenger for a normal gravity-driven landing on the moving ledge.
    function reel(p: Climber, anchor: Climber, frame: number) {
      const centre = ledgeX(anchor.on, frame)
      const room = ledges[anchor.on].width / 2 - 8
      const target = clamp(anchor.x + (anchor.x < centre ? 34 : -34), centre - room, centre + room)
      p.vx += ((target - p.x) * 140 - p.vx * 20) / fps
      p.vy += ((anchor.y + 28 - p.y) * 140 - p.vy * 20) / fps
      p.x += p.vx / fps
      p.y += p.vy / fps
      if (--p.pull === 0) {
        p.vx = (ledgeX(anchor.on, frame + 1) - centre) * fps
        p.vy = 0
      }
    }

    function land(p: Climber, partner: Climber, previousY: number, frame: number) {
      if (p.vy > 0) return
      for (let i = ledges.length - 1; i >= 0; i--) {
        const { y, width } = ledges[i]
        if (previousY < y || p.y > y) continue
        const x = ledgeX(i, frame)
        if (Math.abs(p.x - x) > width / 2 + 6) continue
        const room = width / 2 - 7
        if (partner.on === i && Math.abs(partner.x - p.x) < 30) {
          p.x = partner.x + (partner.x < x ? 32 : -32)
        }
        p.x = clamp(p.x, x - room, x + room)
        p.on = i
        p.y = y
        p.vx = p.vy = 0
        return
      }
    }

    return {
      selectRoute(index) {
        if (typeof index !== "number" || !Number.isInteger(index) || !routes[index]) return false
        route = index
        return true
      },
      input(player, command) {
        if (reset || team.some(p => p.pull)) return false
        const p = team[player]
        if (command === "assist") {
          if (!canPull(team, player)) return false
          const partner = team[other(player)]
          partner.on = -1
          partner.pull = 27
          partner.vx = partner.vy = 0
          pulls++
          return true
        }
        if (p.on >= 0) {
          if (p.on === summit) return false
          p.vy = ledges[p.on].kind === "spring" ? 589 : 460
          p.on = -1
        }
        p.vx = command * stride
        return true
      },
      step(frame) {
        // Browsing the routes does not advance the rotation. Play again and
        // Start over keep the current route until the next visit.
        if (frame === 1) options.save({ nextRoute: (route + 1) % routes.length })
        if (reset) {
          if (--reset === 0) {
            team[0] = atFlag(flag, 0)
            team[1] = atFlag(flag, 1)
            reached[0] = reached[1] = flag
            highWater = ledges[flag].y
          }
          return false
        }
        const oldY = [team[0].y, team[1].y]
        for (const p of team) {
          if (p.on >= 0) p.x += ledgeX(p.on, frame) - ledgeX(p.on, frame - 1)
        }
        if (!team.some(p => p.pull)) tension(team)
        for (const id of players) {
          const p = team[id]
          if (p.on >= 0) continue
          if (p.pull) {
            reel(p, team[other(id)], frame)
            continue
          }
          p.x = clamp(p.x + p.vx / fps, 14, 346)
          if (p.x === 14 || p.x === 346) p.vx = 0
          p.y += p.vy / fps - gravity / (2 * fps * fps)
          p.vy -= gravity / fps
        }
        constrain(team)
        for (const id of players) {
          const p = team[id]
          if (p.on < 0 && !p.pull) land(p, team[other(id)], oldY[id], frame)
          reached[id] = Math.max(reached[id], p.on)
          if (p.y < Math.max(ledges[flag].y - 80, highWater - 244)) return fall()
          for (const bramble of brambles) {
            if (Math.abs(p.y + 16 - bramble.y) > 21) continue
            if (Math.hypot(brambleX(bramble, frame) - p.x, bramble.y - p.y - 16) < 21) return fall()
          }
          for (const index of hearts) {
            if (collected & (1 << index)) continue
            const ledge = ledges[index]
            if (Math.abs(ledge.y + 14 - p.y) > 27) continue
            if (Math.hypot(ledgeX(index, frame) + ledge.heart! - p.x, ledge.y + 14 - p.y) < 27) {
              collected |= 1 << index
            }
          }
        }
        const [a, b] = team
        if (a.on >= 0 && b.on >= 0) highWater = Math.max(highWater, Math.min(a.y, b.y))
        // Count separate landings too. A faster partner can have left the
        // flag by the time the other phone's jump reaches it.
        for (const index of flags) {
          if (index > flag && reached[0] >= index && reached[1] >= index) flag = index
        }
        return a.on === summit && b.on === summit
      },
      project() {
        return {
          team: [snapshot(team[0]), snapshot(team[1])],
          route, flag, collected, falls, reset, pulls,
        }
      },
    }
  })
}
