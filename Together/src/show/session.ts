import type { Action, GameOptions, GameSession, Player, Seat } from "../game.ts"
import { dates, exhibits, snacks, sparks, type DateIdea } from "./cards.ts"
import { dealer } from "./deal.ts"
import { menus, service, takeOrder, type Ticket } from "./diner.ts"
import { comeback, episodes, type Comeback, type Trio } from "./episodes.ts"
import {
  canSkip, other, wordStars, type GameId, type Pair, type PublicScreen, type Round, type Screen,
  type ShowView, type Task, type Words,
} from "./model.ts"

type Hunt = { rows: Pair<Trio>; keys: Pair<number> }
type Secret =
  | { kind: "excuse"; scene: typeof episodes[number]; picks: Pair<number | null> }
  | { kind: "memory"; sparks: string[]; picks: Pair<Words | true | null> }
  | { kind: "hunt"; hunt: Hunt; picks: Pair<true | null> }
  | { kind: "guess"; hunt: Hunt; picks: Pair<number | null> }
  | { kind: "ticket"; ticket: Ticket; retry: boolean; readFirst: boolean; picks: Pair<number | null> }
  | { kind: "vote"; hand: DateIdea[]; picks: Pair<number[] | null> }

type State = PublicScreen | { kind: "secret"; secret: Secret }

function index(value: unknown, count: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < count
}

function ballot(value: unknown, count: number): value is number[] {
  if (!Array.isArray(value) || value.length !== count) return false
  let total = 0
  for (const tokens of value) {
    if (!index(tokens, 6)) return false
    total += tokens
  }
  return total === 5
}

function mutualPicks(hand: DateIdea[], a: number[], b: number[]): DateIdea[] {
  // In a tie, prefer the more evenly backed idea, then the earlier card.
  return hand.flatMap((idea, i) => a[i] && b[i]
    ? [{ idea, sum: a[i] + b[i], min: Math.min(a[i], b[i]) }]
    : [])
    .sort((x, y) => y.sum - x.sum || y.min - x.min)
    .map(entry => entry.idea)
}

export function createShow(game: GameId, options: GameOptions): GameSession<ShowView> {
  const deal = dealer(options.seed)
  const scene = deal.deck(episodes)
  const exhibit = deal.deck(exhibits)
  const snack = deal.deck(snacks)
  const spark = deal.deck(sparks)
  const menu = deal.deck(menus)
  const date = deal.deck(dates)

  let mode = options.mode
  let round: Round = game === "show" ? "alibi" : game
  let starter: Player = 0
  let number = 1
  let stars = 0
  let turn = 1
  let state: State = { kind: "intro" }
  let callback: Comeback | null = null
  let retryOrder: Ticket | null = null
  let holder: Player = starter
  let covered: Pair<boolean> = [true, true]

  function lead(): Player {
    if (round === "memory" && number === 2 || round === "shift" && number > 3) return other(starter)
    return starter
  }

  // A turn token is consumed on every transition. Paired locks alone do not
  // rotate it, so two answers sent against the same projection can both land.
  function enter(next: State): void {
    turn++
    state = next
    holder = lead()
    covered = [mode === "shared", mode === "shared"]
  }

  function startRound(): void {
    switch (round) {
      case "alibi":
        enter({ kind: "secret", secret: { kind: "excuse", scene: scene(), picks: [null, null] } })
        return
      case "memory":
        enter({ kind: "secret", secret: { kind: "memory", sparks: [spark(), spark(), spark()], picks: [null, null] } })
        return
      case "exhibit":
      case "undercover": {
        const draw = round === "undercover" ? snack : exhibit
        const first = callback?.briefs ?? draw()
        const second = draw()
        const hunt: Hunt = { rows: starter === 0 ? [first, second] : [second, first], keys: [deal.random(3), deal.random(3)] }
        enter({ kind: "secret", secret: { kind: "hunt", hunt, picks: [null, null] } })
        return
      }
      case "shift":
        startOrder(takeOrder(menu(), deal), false)
        return
      case "draft":
        enter({ kind: "secret", secret: { kind: "vote", hand: Array.from({ length: 5 }, date), picks: [null, null] } })
    }
  }

  function startOrder(ticket: Ticket, retry: boolean): void {
    retryOrder = null
    enter({ kind: "secret", secret: { kind: "ticket", ticket, retry, readFirst: mode === "shared", picks: [null, null] } })
  }

  function advance(): void {
    retryOrder = null
    if (round === "memory" && number === 1) {
      number++
      startRound()
      return
    }
    if (round === "shift" && number < 6) {
      number++
      if (number === 4) enter({ kind: "changeShift" })
      else startRound()
      return
    }
    if (game === "show" && round !== "exhibit") {
      round = round === "alibi" ? "memory" : "exhibit"
      number = 1
      enter({ kind: "intro" })
      return
    }
    enter({ kind: "finale", line: callback?.line ?? null })
    if (stars > 0) options.earn?.("star")
    callback = null
  }

  function job(secret: Secret, player: Player): Task["kind"] {
    if (secret.kind === "memory") return player === lead() ? "think" : "wager"
    if (secret.kind === "ticket") return player === lead() ? "counter" : "kitchen"
    return secret.kind
  }

  function task(secret: Secret, player: Player): Task {
    switch (secret.kind) {
      case "excuse":
        return { kind: "excuse", premise: secret.scene.premise, excuses: secret.scene.excuses }
      case "memory":
        return player === lead() ? { kind: "think", sparks: secret.sparks } : { kind: "wager" }
      case "hunt":
      case "guess": {
        const { rows, keys } = secret.hunt
        const brief = rows[player][keys[player]]
        if (secret.kind === "hunt") return { kind: "hunt", brief, callback: callback?.line ?? null }
        return { kind: "guess", options: rows[other(player)], ownBrief: brief, callback: callback?.line ?? null }
      }
      case "ticket":
        return player === lead()
          ? { kind: "counter", ticket: secret.ticket.counter, retry: secret.retry, readFirst: secret.readFirst }
          : { kind: "kitchen", menu: secret.ticket.kitchen, retry: secret.retry }
      case "vote":
        return { kind: "vote", ideas: secret.hand.map(idea => idea.title) }
    }
  }

  function validSeat(seat: Seat): boolean {
    return mode === "shared" ? seat === "shared" : seat === 0 || seat === 1
  }

  function project(seat: Seat): Screen {
    if (!validSeat(seat)) return { kind: "closed" }
    if (state.kind !== "secret") return state
    const { secret } = state
    if (secret.picks[0] !== null && secret.picks[1] !== null) return { kind: "together", found: secret.kind === "hunt" }
    const player = seat === "shared" ? holder : seat
    const locked = secret.picks[player] !== null
    // Only the diner needs its clues after locking to help the other station.
    if (locked && secret.kind !== "ticket") return { kind: "waiting", player }
    if (covered[player]) return { kind: "cover", player, job: job(secret, player) }
    return {
      kind: "private", player, locked, partnerReady: secret.picks[other(player)] !== null,
      task: task(secret, player),
    }
  }

  function pick(secret: Secret, player: Player, value: unknown): boolean {
    if (secret.picks[player] !== null) return false
    switch (secret.kind) {
      case "excuse":
      case "guess":
        if (!index(value, 3)) return false
        secret.picks[player] = value
        break
      case "memory":
        if (player === lead()) {
          if (value !== true) return false
          secret.picks[player] = true
        } else {
          if (value !== 1 && value !== 3 && value !== 5) return false
          secret.picks[player] = value
        }
        break
      case "hunt":
        if (value !== true) return false
        secret.picks[player] = true
        break
      case "ticket":
        if (secret.readFirst) return false
        if (!index(value, player === lead() ? service.length : secret.ticket.kitchen.dishes.length)) return false
        secret.picks[player] = value
        break
      case "vote":
        if (!ballot(value, secret.hand.length)) return false
        secret.picks[player] = [...value]
        break
    }
    if (mode === "shared") {
      holder = other(player)
      covered = [true, true]
      turn++
    } else if (secret.picks[other(player)] !== null) resolve(secret)
    return true
  }

  function resolve(secret: Secret): void {
    switch (secret.kind) {
      case "excuse": {
        const [a, b] = secret.picks as Pair<number>
        callback = comeback(secret.scene, a, b)
        if (a === b) stars++
        enter({
          kind: "story", picks: [secret.scene.excuses[a], secret.scene.excuses[b]],
          line: callback.line, dare: callback.dare, outcome: a === b ? "match" : "split",
        })
        return
      }
      case "memory":
        enter({ kind: "clue", giver: lead(), words: secret.picks[other(lead())] as Words })
        return
      case "hunt":
        enter({ kind: "secret", secret: { kind: "guess", hunt: secret.hunt, picks: [null, null] } })
        return
      case "guess": {
        const { rows, keys } = secret.hunt
        const result = (p: Player) => {
          const guess = secret.picks[other(p)]!
          return { brief: rows[p][keys[p]], guess: rows[p][guess], hit: keys[p] === guess }
        }
        const results: Pair<ReturnType<typeof result>> = [result(0), result(1)]
        const earned = results.filter(answer => answer.hit).length
        stars += earned
        enter({ kind: "finds", results, earned })
        return
      }
      case "ticket": {
        const { ticket } = secret
        const dishRight = secret.picks[other(lead())] === ticket.dish
        const serviceRight = secret.picks[lead()] === ticket.serve
        if (dishRight && serviceRight) stars++
        else if (!secret.retry) {
          retryOrder = ticket
          enter({ kind: "receipt", dishRight, serviceRight, retry: true })
          return
        }
        enter({
          kind: "receipt", dishRight, serviceRight, retry: false, dish: ticket.kitchen.dishes[ticket.dish],
          service: service[ticket.serve], guest: ticket.counter.guest,
        })
        return
      }
      case "vote":
        enter({ kind: "matches", ideas: mutualPicks(secret.hand, secret.picks[0]!, secret.picks[1]!) })
    }
  }

  function act(seat: Seat, action: Action): boolean {
    if (!validSeat(seat) || !action || action.turn !== turn) return false
    const { type } = action
    if (type === "skip") {
      if (!canSkip(project(seat))) return false
      if (round === "alibi") callback = null
      advance()
      return true
    }
    switch (state.kind) {
      case "intro":
      case "changeShift":
        if (type !== "start") return false
        startRound()
        return true
      case "secret": {
        const { secret } = state
        const player = seat === "shared" ? holder : seat
        if (secret.picks[0] !== null && secret.picks[1] !== null) {
          if (seat !== "shared" || type !== "flip") return false
          resolve(secret)
          return true
        }
        if (covered[player]) {
          if (type !== "open" || (secret.picks[player] !== null && secret.kind !== "ticket")) return false
          covered[player] = false
          if (mode === "shared") turn++
          return true
        }
        if (seat === "shared" && type === "pass" && secret.kind === "ticket") {
          secret.readFirst = false
          holder = other(player)
          covered = [true, true]
          turn++
          return true
        }
        return type === "pick" && pick(secret, player, action.value)
      }
      case "story":
        if (state.outcome === "split") {
          if (type !== "rescue" || typeof action.success !== "boolean") return false
          if (action.success) stars++
          enter({ ...state, outcome: action.success ? "saved" : "busted" })
          return true
        }
        break
      case "clue":
        if (type !== "guessed" || seat === state.giver) return false
        enter({ ...state, kind: "judge" })
        return true
      case "judge":
        if (type !== "judge" || typeof action.correct !== "boolean" || (seat !== "shared" && seat !== state.giver)) return false
        if (action.correct) stars += wordStars[state.words]
        enter({ ...state, kind: "memoryResult", correct: action.correct })
        return true
      case "receipt":
        if (type === "retry" && state.retry && retryOrder) {
          startOrder(retryOrder, true)
          return true
        }
        break
      case "matches":
        if (type === "redraw") startRound()
        else if (type === "play" && state.ideas.length) enter({ kind: "date", idea: state.ideas[0], step: 0 })
        else return false
        return true
      case "date":
        if (type !== "done" || (seat !== "shared" && seat !== (state.step ? other(starter) : starter))) return false
        if (state.step === 0) enter({ ...state, step: 1 })
        else {
          stars++
          advance()
        }
        return true
      case "finale":
        if (type !== "replay" && type !== "swap") return false
        if (type === "swap") starter = other(starter)
        stars = 0
        number = 1
        round = game === "show" ? "alibi" : game
        enter({ kind: "intro" })
        return true
    }
    if (type !== "next") return false
    advance()
    return true
  }

  function pause(): void {
    // A paired phone keeps its own form under the shell's opaque pause screen.
    // On a shared phone either person could return, so require a new handoff.
    if (mode === "paired" || state.kind !== "secret") return
    covered = [true, true]
    turn++
  }

  return {
    act,
    view(seat: Seat): ShowView {
      return { game, round, turn, starter, number, stars, screen: project(seat) }
    },
    pause,
    share(): void {
      mode = "shared"
      if (state.kind === "secret") {
        holder = state.secret.picks[lead()] === null ? lead() : other(lead())
        pause()
      } else turn++
    },
  }
}
