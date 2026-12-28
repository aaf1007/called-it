import type { GameOptions, GameSession, Player, Seat } from "../game.ts"

export const reactions = ["Love it", "Too funny", "Plot twist", "Snacks?"] as const
export type Reaction = typeof reactions[number]
type Phase = "setup" | "countdown" | "playing" | "paused" | "finished"
export interface MovieView {
  phase: Phase
  version: number
  ready: [boolean, boolean]
  duration: number | null
  position: number
  countdown: number
  response?: { number: number; player: Player; label: Reaction }
}

const longest = 6 * 3600

export function movieSession(options: GameOptions): GameSession<MovieView> {
  let paired = options.mode === "paired"
  let version = 0
  let phase: Phase = "setup"
  let position = 0
  let countdown = 0
  let response: MovieView["response"]
  let iterations = 0
  let ready: [boolean, boolean] = [false, false]
  // Each device plays its own copy. Only lengths are needed to stop at the first end.
  let lengths: [number | null, number | null] = [null, null]
  const limit = () => Math.min(...lengths.map(n => n ?? longest))
  function resetSetup() {
    ready = [false, false]
    lengths = [null, null]
    response = undefined
    countdown = 0
    phase = "setup"
    ++version
  }

  function valid(seat: Seat): boolean {
    return paired ? seat === 0 || seat === 1 : seat === "shared"
  }

  function play() {
    if (position >= limit()) position = 0
    countdown = 3
    phase = "countdown"
    ++version
  }

  return {
    view() {
      return {
        version, phase, ready: [...ready], position: Math.round(position * 100) / 100,
        countdown: Math.ceil(countdown), response,
        duration: lengths.some(n => n !== null) ? limit() : null,
      }
    },
    act(seat, action) {
      if (!valid(seat) || !action || action.version !== version) return false
      const player = seat === 1 ? 1 : 0
      switch (action.type) {
        case "ready": {
          if (phase !== "setup" || ready[player]) return false
          const duration = action.duration
          if (duration !== null && (typeof duration !== "number" || !Number.isFinite(duration)
            || duration <= 0 || duration > longest)) return false
          ready[player] = true
          lengths[player] = duration
          if (!paired || ready.every(Boolean)) play()
          return true
        }
        case "cancel":
          if (phase !== "setup" || !ready[player]) return false
          ready[player] = false
          lengths[player] = null
          return true
        case "pause":
          if (phase !== "countdown" && phase !== "playing") return false
          phase = "paused"
          countdown = 0
          ++version
          return true
        case "play":
          if (phase !== "paused" && phase !== "finished") return false
          play()
          return true
        case "setup":
          if (phase !== "paused" && phase !== "finished") return false
          if (phase === "finished") position = 0
          resetSetup()
          return true
        case "seek": {
          if (phase === "countdown" || phase === "setup" && ready.some(Boolean)) return false
          const time = action.seconds
          if (typeof time !== "number" || !Number.isFinite(time) || time < 0 || time > limit()) return false
          position = time
          if (position >= limit() && phase !== "setup") phase = "finished"
          else if (phase === "finished") phase = "paused"
          ++version
          return true
        }
        case "react": {
          const label = reactions.find(name => name === action.label)
          if (!label) return false
          response = { number: ++iterations, player, label }
          return true
        }
        default: return false
      }
    },
    tick(dt) {
      if (dt <= 0 || !Number.isFinite(dt) || (phase !== "playing" && phase !== "countdown")) return false
      if (phase === "countdown") {
        const old = Math.ceil(countdown)
        countdown -= dt
        if (countdown > 1e-6) return old !== Math.ceil(countdown)
        position = Math.min(limit(), position + Math.max(0, -countdown))
        phase = "playing"
        if (position >= limit()) phase = "finished"
        countdown = 0
        ++version
        options.earn?.("popcorn")
        return true
      }
      const before = Math.floor(position * 4)
      position = Math.min(limit(), position + dt)
      if (position >= limit()) {
        phase = "finished"
        ++version
        return true
      }
      return Math.floor(position * 4) !== before
    },
    backgroundClock: () => (phase === "playing" || phase === "countdown") && lengths.every(n => n === null),
    needsBothPhones: () => lengths.some(n => n !== null) || (phase === "setup" && ready.some(Boolean)),
    pause(reason = "manual") {
      // A reload may have lost a file or a ready player. A replacement invite
      // for an external movie instead needs a fresh cue at the old position.
      if (reason === "reinvite" && lengths.every(n => n === null) && (phase === "playing" || phase === "countdown")) {
        phase = "paused"
        countdown = 0
        ++version
      } else if (reason === "manual" || (reason === "disconnect" || reason === "reinvite") &&
          (phase === "setup" || lengths.some(n => n !== null))) resetSetup()
    },
    share() {
      paired = false
      resetSetup()
    },
  }
}
