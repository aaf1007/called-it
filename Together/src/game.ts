import type { Keepsake } from "./room/state.ts"

export type Player = 0 | 1
export type Seat = Player | "shared"
export type Action = { type: string; [key: string]: unknown }
export type PauseReason = "manual" | "leave" | "hidden" | "disconnect" | "reinvite"

export interface GameOptions {
  mode: "shared" | "paired"
  names: [string, string]
  seed: number
  // Local, non-sensitive progress owned by the host. Never store answers or personal details here.
  saved: unknown
  save: (progress: unknown) => void
  // Only a host session reaching its own goal can add a decoration.
  earn?: (keepsake: Keepsake) => void
  // A room can start an activity after both players accept the invitation.
  playFor?: (kind: Keepsake) => void
}

// Only the host owns a game. The guest receives a JSON projection and sends untrusted actions.
export interface GameSession<View> {
  view(seat: Seat): View
  act(seat: Seat, action: Action): boolean
  // For real-time play. Return true when a visible change should be broadcast.
  tick?(seconds: number): boolean
  // Use elapsed time for clocks. Only a running hunt or external movie keeps time while disconnected.
  backgroundClock?(): boolean
  // Arcade controls and local media must wait for the missing device.
  needsBothPhones?(): boolean
  // Withdraw invitations addressed to a seat that is no longer present.
  partnerLeft?(): void
  pause?(reason?: PauseReason): void
  // Rebuild a private turn behind its cover if both people resume on one device.
  share?(): void
}

export interface ScreenContext {
  seat: Seat
  names: [string, string]
  send(action: Action): void
  leave(): void
  haptic(style: "tap" | "success" | "miss"): void
  movieFiles?: {
    choose(): Promise<string | null>
    remove(name: string): void
  }
}

export interface GameScreen<View> {
  update(view: View): void
  needsPauseOnHide?(): boolean
  suspend?(): void
  destroy(): void
}

export interface GameDefinition<View> {
  id: string
  title: string
  create(options: GameOptions): GameSession<View>
  mount(root: HTMLElement, context: ScreenContext): GameScreen<View>
}
