import type { GameOptions, GameSession, Player } from "../game.ts"

export type Direction = -1 | 0 | 1
export type Command = Direction | "assist"
export type Pair<T> = [T, T]
export type Status = "ready" | "playing" | "paused" | "won"
export interface Clock {
  status: Status
  frame: number
}

export const players = [0, 1] as const
export const other = (player: Player): Player => player === 0 ? 1 : 0
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
export const round = (n: number) => Math.round(n * 10) / 10
export const blend = (start: number, end: number, t: number) => start + (end - start) * t
export const fps = 60

interface Scene<View> {
  input(player: Player, command: Command): boolean
  step(frame: number): boolean // Both players have finished.
  clearInput?(): void
  selectRoute?(route: unknown): boolean
  project(): View
}

// Host-only. All commands are discrete taps, so losing a pointer or a connection
// can never leave a character running. A dormant scene costs no network traffic.
export function arcadeSession<View>(
  options: GameOptions,
  keepsake: "balloon" | "basket",
  createScene: (seed: number) => Scene<View>,
): GameSession<View & Clock> {
  let mode = options.mode
  let seed = options.seed >>> 0
  let scene = createScene(seed)
  let frame = 0
  let remainder = 0
  let status: Status = "ready"
  let beforePause: Status = "ready"

  function pause(): boolean {
    if (status === "paused" || status === "won") return false
    beforePause = status
    scene.clearInput?.()
    status = "paused"
    return true
  }

  return {
    view: () => ({ status, frame, ...scene.project() }),
    needsBothPhones: () => status !== "won",
    // The shell suspends tick() itself and has no matching resume hook.
    // Only the in-game instructions panel owns a separate paused state.
    pause() {
      scene.clearInput?.()
    },
    share() {
      mode = "shared"
      scene.clearInput?.()
    },
    act(seat, action) {
      if (mode === "shared" ? seat !== "shared" : seat !== 0 && seat !== 1) return false
      if (!action || typeof action !== "object") return false
      const { type, player, dir } = action
      if (player !== undefined && player !== 0 && player !== 1) return false
      if (seat !== "shared" && player !== undefined && player !== seat) return false

      if (type === "pause") return pause()
      if (type === "resume" && status === "paused") {
        status = beforePause
        return true
      }
      if (type === "restart" && (status === "won" || status === "paused")) {
        if (action.route !== undefined && !scene.selectRoute?.(action.route)) return false
        seed = (seed + 1) >>> 0
        scene = createScene(seed)
        frame = remainder = 0
        status = "ready"
        return true
      }

      if (status === "paused" || status === "won" || player === undefined) return false
      let command: Command
      if (type === "assist") command = "assist"
      else if (type === "move" && (dir === -1 || dir === 0 || dir === 1)) command = dir
      else return false
      if (!scene.input(player, command)) return false
      status = "playing"
      return true
    },
    tick(seconds) {
      if (status !== "playing" || !Number.isFinite(seconds) || seconds <= 0) return false
      // A suspended tab must not fast-forward players through an entire road.
      remainder += Math.min(0.25, seconds) * fps
      const steps = Math.floor(remainder + 1e-9)
      remainder -= steps
      for (let i = 0; i < steps; i++) {
        if (scene.step(++frame)) {
          status = "won"
          options.earn?.(keepsake)
          break
        }
      }
      return steps > 0
    },
  }
}
