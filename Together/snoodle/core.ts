// Shared contracts for the on-device game and the two-phone service.
// State stays with the authority. Only a seat's projection goes to its screen.
export type Seat = 0 | 1
export type Pair<T> = [T, T]
export const other = (seat: Seat): Seat => seat === 0 ? 1 : 0
export const gameIds = [
  "shop", "beach", "stars", "cookies", "claw", "bunny", "signals",
  "pairs", "auction", "sketch", "radar", "plot", "bloom",
] as const
export type GameId = typeof gameIds[number]
export type Route = "play" | "home" | "journey" | "daily" | "streak" | "notes" | "closet" |
  "apartment" | "games" | "dates" | "doodle" | "inbox" | "settings" | "account" | "keepsakes" | "classics"

// Drawing coordinates are normalized to [0,1], width is a fraction of paper width.
export interface Stroke {
  color: string
  width: number
  points: [number, number][]
}
export interface Creation {
  kind: "doodle" | "date" | "story" | "note" | "sketch" | "memory"
  title: string
  text?: string
  drawing?: Stroke[]
  // An authorized page can load its ink on demand in a paired apartment.
  picture?: string
}
export interface Memory extends Creation {
  id: string
  version: number
  at: number
  kept: Pair<boolean>
}
export interface Context {
  now: number // server Unix milliseconds
  day: string // YYYY-MM-DD in the home's time zone
  week: string // Monday's day key
  startedAt: number
  startedOn?: string // move-in day in the apartment's calendar
  mode: "local" | "paired"
  names: Pair<string>
  characters: Pair<Seat> // animal IDs (0 dog, 1 cat) by seat
  looks: Pair<number> // hat indices by seat
  hearts: number
  stamps: GameId[] // distinct games completed this week
  memories: Memory[] // newest shared memories first, never private contributions
}
export interface Mutation extends Context {
  spend(cost: number): void // throws if there are insufficient hearts
  reward(key: string, amount: number): boolean // deduplicated, true if credited
  finishGame(id: GameId): boolean // weekly 5 hearts + stamp, true for first finish
  remember(id: string, memory: Creation, parts?: Pair<Creation | null>): void
  // Authored pieces (including private drafts) survive unlinking. null removes a draft.
  saveOwn(seat: Seat, id: string, item: Creation | null): void
  deliver(from: Seat, item: Creation): void // explicit delivery to partner's sealed inbox
}
export interface Feature<S, V> {
  initial(context: Context): S
  apply(state: S, actor: Seat, action: unknown, context: Mutation): void
  project(state: S, seat: Seat, context: Context): V
  // Called before reads and writes so a deadline doesn't depend on an open screen.
  tick?(state: S, context: Mutation): boolean
  // Earliest time an idle state can change. Midnight is handled by the home.
  // Omit this for features that must be checked on every read.
  nextTick?(state: S): number
}
export class Refusal extends Error {
  override name = "Refusal"
}
// The invitation itself is over. Anything else (busy door, rate limit) may pass.
export class Closed extends Refusal {}
export class Busy extends Refusal {}
export function check(condition: unknown, message = "That action is no longer available."): asserts condition {
  if (!condition) throw new Refusal(message)
}
export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}
export function safe(value: unknown): string {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;")
}

export interface Snapshot<V> extends Context {
  seat: Seat
  view: V
  nearby?: "available" | "playing"
}
export interface Client<V> {
  readonly current: Snapshot<V> // fresh before each update
  readonly detail: string // optional navigation target, e.g. game ID
  now(): number // adjusts for server time
  send(action: unknown): Promise<boolean> // queued, resolves after receipt. Errors already shown.
  open(route: Route, detail?: string): void
  back(): void
  handoff(): void // local play only, covers private content
  invite(game: GameId): Promise<boolean> // send game invitation to inbox
  nearby?(game: GameId): void // launch a separate, temporary Wi-Fi room
  hug(): Promise<boolean>
  toast(message: string): void
  haptic(style?: "tap" | "win" | "error"): void
}
export interface Mounted {
  update(): void // update without losing private edits, scroll or pointer tracking
  destroy(): void
}
