import { gameIds, type GameId, type Pair, type Seat, type Stroke } from "../core.ts"
import { makeMeadow, scatterStars, shuffle, type Motion } from "./puzzles.ts"
import { dials, episodes, perks, sketchWords } from "./prompts.ts"

export interface Round {
  round: number
  started: boolean
  complete: boolean
  creditedWeek: string | null
  again: Pair<boolean>
}
export type Bids = [number, number, number]
export const draftGames = ["shop", "auction", "radar", "plot", "signals", "sketch"] as const
export type DraftGame = (typeof draftGames)[number]
export function hasDraft(id: GameId): id is DraftGame {
  return draftGames.some((game) => game === id)
}
interface DraftVersions {
  revisions: Pair<string | null>
}
export interface PrivateChoices<T> extends DraftVersions {
  locked: Pair<boolean>
  values: Pair<T | null>
}
export interface Heist {
  heist: number
  scores: Pair<number>
  hidden: Pair<number | null>
  claimed: Pair<number | null>
  guesses: Pair<number | null>
  doubles: Pair<boolean>
  seen: Pair<boolean>
}
interface Games {
  shop: PrivateChoices<Pair<number>>
  auction: PrivateChoices<Bids> & { prompt: number }
  radar: PrivateChoices<number> & { prompt: number }
  plot: PrivateChoices<string> & { prompt: number }
  cookies: Heist
  claw: Motion & {
    aim: Seat
    attempts: number
    column: number
    prizes: number[]
    caught: boolean
  }
  bunny: {
    keyAt: number
    puddles: number[]
    position: number
    previousPosition?: number | null
    hasKey: boolean
    signal: number | null
    moves: number
    feedback: string
  }
  signals: DraftVersions & {
    phrase: string
    clues: number[]
    guess: string
    phase: "compose" | "guess" | "judge"
    correct: boolean
  }
  sketch: DraftVersions & {
    word: string
    options: string[]
    drawing: Stroke[]
    sent: boolean
    pick: string | null
  }
  pairs: {
    decks: Pair<number[]>
    lead: Seat
    turn: Seat
    flips: Pair<number | null>
    matches: number[]
    tries: number
  }
  beach: {
    beaches: Pair<boolean[]>
    found: number[]
    wrong: Pair<number | null>
    hints: Pair<number | null>
  }
  stars: { turns: number[] }
  bloom: {
    phase: "ready" | "count" | "live" | "closing" | "over"
    ready: Pair<boolean>
    readyUntil: number
    stopped: Pair<boolean>
    letters: string
    start: number
    end: number
    finds: Pair<string[]>
  }
}

export type State = { [K in GameId]: Round & Games[K] }

export const first = (round: number): Seat => (round % 2 ? 1 : 0)
export const flags = (): Pair<boolean> => [false, false]
const empty = <T>(): Pair<T | null> => [null, null]
function choices<T>(): PrivateChoices<T> {
  return { locked: flags(), values: empty<T>(), revisions: empty() }
}

export function makeHeist(heist = 1, scores: Pair<number> = [0, 0]): Heist {
  return {
    heist,
    scores,
    hidden: empty(),
    claimed: empty(),
    guesses: empty(),
    doubles: flags(),
    seen: flags(),
  }
}

const cards = [0, 1, 2, 3, 4, 5]
function nextPrompt(deck: readonly unknown[], previous?: { prompt: number }) {
  return previous ? (previous.prompt + 1) % deck.length : 0
}
const make: { [K in GameId]: (round: number, previous?: Games[K]) => Games[K] } = {
  shop: () => choices(),
  auction: (_, previous) => ({ ...choices<Bids>(), prompt: nextPrompt(perks, previous) }),
  radar: (_, previous) => ({ ...choices<number>(), prompt: nextPrompt(dials, previous) }),
  plot: (_, previous) => ({ ...choices<string>(), prompt: nextPrompt(episodes, previous) }),
  cookies: () => makeHeist(),
  claw: (round) => ({
    aim: first(round),
    attempts: 0,
    phase: "aim",
    since: 0,
    slow: false,
    column: 2,
    prizes: [],
    caught: false,
  }),
  bunny: () => ({
    ...makeMeadow(), position: 0, previousPosition: null, hasKey: false, signal: null, moves: 0, feedback: "",
  }),
  signals: () => ({ phrase: "", clues: [], guess: "", phase: "compose", correct: false, revisions: empty() }),
  sketch: (_, previous) => {
    const [word] = shuffle(sketchWords.filter((option) => option !== previous?.word))
    const options = shuffle([word, ...shuffle(sketchWords.filter((option) => option !== word)).slice(0, 3)])
    return { word, options, drawing: [], sent: false, pick: null, revisions: empty() }
  },
  pairs: (round) => ({
    decks: [shuffle(cards), shuffle(cards)],
    lead: first(round),
    turn: first(round),
    flips: empty(),
    matches: [],
    tries: 0,
  }),
  beach: (_, previous) => {
    const left = cards.map(() => Math.random() < 0.5)
    const shuffled = shuffle(cards)
    let changes = shuffled.slice(0, 3)
    if (previous && changes.every((tile) => previous.found.includes(tile))) changes = shuffled.slice(3)
    const right = left.map((flag, index) => (changes.includes(index) ? !flag : flag))
    return { beaches: [left, right], found: [], wrong: empty(), hints: empty() }
  },
  stars: () => ({ turns: scatterStars() }),
  // Retain the previous letters privately until the next deal, even across a server restart.
  bloom: (_, previous) => ({
    phase: "ready",
    ready: flags(),
    readyUntil: 0,
    stopped: flags(),
    letters: previous?.letters ?? "",
    start: 0,
    end: 0,
    finds: [[], []],
  }),
}

export function fresh<K extends GameId>(id: K, previous?: State[K]): Round & Games[K] {
  const round = previous ? previous.round + 1 : 0
  return {
    round,
    started: !!previous,
    complete: false,
    creditedWeek: null,
    again: flags(),
    ...make[id](round, previous),
  }
}

export function initial(): State {
  return {
    shop: fresh("shop"),
    auction: fresh("auction"),
    radar: fresh("radar"),
    plot: fresh("plot"),
    cookies: fresh("cookies"),
    claw: fresh("claw"),
    bunny: fresh("bunny"),
    signals: fresh("signals"),
    sketch: fresh("sketch"),
    pairs: fresh("pairs"),
    beach: fresh("beach"),
    stars: fresh("stars"),
    bloom: fresh("bloom"),
  }
}

// Saved homes predate some games. Keep every existing round and private
// choice. A ready flag without a known expiry must never start a new race.
export function migrate(state: State): boolean {
  let changed = false
  for (const id of gameIds) {
    if (state[id]) continue
    Object.assign(state, { [id]: fresh(id) })
    changed = true
  }
  if (state.bloom.readyUntil === undefined) {
    state.bloom.readyUntil = 0
    changed = true
  }
  for (const id of draftGames) {
    if (state[id].revisions) continue
    state[id].revisions = empty()
    changed = true
  }
  // A sealed answer has to keep the prompt its author saw. Older saves
  // derived it from the original deck length instead of storing its index.
  const original = { auction: 4, radar: 6, plot: 4 }
  for (const id of ["auction", "radar", "plot"] as const) {
    if (state[id].prompt !== undefined) continue
    state[id].prompt = state[id].round % original[id]
    changed = true
  }
  return changed
}
