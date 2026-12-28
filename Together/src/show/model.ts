import type { Player } from "../game.ts"
import type { DateIdea } from "./cards.ts"
import type { Ticket } from "./diner.ts"
import type { Trio } from "./episodes.ts"

export const titles = {
  show: "The Five-Minute Show",
  alibi: "Bad Alibi",
  memory: "You Know the One",
  exhibit: "Exhibit A",
  undercover: "Snack Run Undercover",
  shift: "Split Shift",
  draft: "Date Draft",
} as const

export type GameId = keyof typeof titles
export type Round = Exclude<GameId, "show">
export type Pair<T> = [T, T]
export type Words = 1 | 3 | 5
export const wordStars = { 1: 3, 3: 2, 5: 1 } as const

export function other(player: Player): Player {
  return player === 0 ? 1 : 0
}

export interface Find {
  brief: string
  guess: string
  hit: boolean
}

export type PublicScreen =
  | { kind: "intro" }
  | { kind: "story"; picks: Pair<string>; line: string; dare: string; outcome: "match" | "split" | "saved" | "busted" }
  | { kind: "clue" | "judge"; giver: Player; words: Words }
  | { kind: "memoryResult"; giver: Player; words: Words; correct: boolean }
  | { kind: "finds"; results: Pair<Find>; earned: number }
  | { kind: "changeShift" }
  | { kind: "receipt"; dishRight: boolean; serviceRight: boolean; retry: true }
  | { kind: "receipt"; dishRight: boolean; serviceRight: boolean; retry: false; dish: string; service: string; guest: string }
  | { kind: "matches"; ideas: DateIdea[] }
  | { kind: "date"; idea: DateIdea; step: Player }
  | { kind: "finale"; line: string | null }

// Private tasks are seat-specific allowlists. No answers or other players’ inputs.
export type Task =
  | { kind: "excuse"; premise: string; excuses: Trio }
  | { kind: "think"; sparks: string[] }
  | { kind: "wager" }
  | { kind: "hunt"; brief: string; callback: string | null }
  | { kind: "guess"; options: Trio; ownBrief: string; callback: string | null }
  | { kind: "counter"; ticket: Ticket["counter"]; retry: boolean; readFirst: boolean }
  | { kind: "kitchen"; menu: Ticket["kitchen"]; retry: boolean }
  | { kind: "vote"; ideas: string[] }

export type Screen =
  | PublicScreen
  | { kind: "cover"; player: Player; job: Task["kind"] }
  | { kind: "private"; player: Player; partnerReady: boolean; locked: boolean; task: Task }
  | { kind: "waiting"; player: Player }
  | { kind: "together"; found: boolean }
  | { kind: "closed" }

export interface ShowView {
  game: GameId
  round: Round
  turn: number
  starter: Player
  number: number
  stars: number
  screen: Screen
}

export function canSkip(screen: Screen): boolean {
  switch (screen.kind) {
    case "cover":
    case "private":
    case "waiting":
    case "together":
    case "intro":
    case "changeShift":
    case "clue":
    case "judge":
    case "matches":
    case "date": return true
    case "story": return screen.outcome === "split"
    default: return false
  }
}
