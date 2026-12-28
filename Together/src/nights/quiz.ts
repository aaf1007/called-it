import type { Action, GameOptions, GameSession, Player, Seat } from "../game.ts"
import type { DateDeck } from "../transport.ts"
import { shuffled } from "../ui.ts"
import { likely, scenarios, type SillyCard } from "./cards.ts"

type Pair<T> = [T, T]
type Phase = "choose" | "next" | "handoff" | "looking" | "reveal" | "mission" | "hunt" | "votes" | "badge" | "finish"
interface Choice { pick: number; prediction?: number; double?: boolean }
type PromptKind = "predict" | "vote" | "classic" | "approve"
interface Revealed {
  choices: Pair<Choice>
  earned: Pair<number>
}
export interface QuizView {
  phase: Phase
  turn: number
  count: number
  token: number
  scores: Pair<number>
  classic: boolean
  kind: PromptKind
  lead: Player
  player: Player
  replayPrivateTurn?: boolean
  canDouble: boolean
  card?: SillyCard
  revealed?: Revealed
  mission?: DateDeck["mission"]
  missionArt?: string
  remaining?: number
  back?: Pair<boolean>
  badge?: string
}

function index(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < max
}

function opposite(player: Player): Player { return player === 0 ? 1 : 0 }

function pairedBrief(date?: DateDeck): DateDeck["mission"] {
  if (!date?.mission) return
  const replacements: Record<string, string[]> = {
    snack: ["Choose a spot to meet or stay on a call.", "Find a snack you think the other person would pick.",
      "Show your snacks together or describe what you found."],
    style: ["Pick clothes you have permission to use.", "Put together an outfit for each other.",
      "Show or describe each piece and say why it made you think of them."],
    remix: ["Retell a favourite date together.", "Each find one thing that brings back a detail from that day.",
      "Show or describe what you found. How would you bring it into your next date?"],
  }
  return {
    ...date.mission,
    steps: replacements[date.id] ?? date.mission.steps,
    reunion: date.id === "snack" ? "Show or describe your snacks. Vote privately on the snack they picked for you." :
      date.mission.reunion,
  }
}

export function quizSession(options: GameOptions, date?: DateDeck): GameSession<QuizView> {
  const classic = !!date
  const brief = pairedBrief(date)
  const artwork: Record<string, string> = { snack: "Groceries", order: "Bistro", style: "FittingRoom", remix: "PhotoStrip" }
  const count = classic ? 6 : 5
  let mode = options.mode
  let seed = options.seed
  let lead: Player = 0
  let turn = 0
  let token = 0
  let scores: Pair<number> = [0, 0]
  let used: Pair<boolean> = [false, false]
  let locked: Pair<Choice | null> = [null, null]
  let revealed: Revealed | undefined
  let earnedBadge: string | undefined
  let phase: Phase = "choose"
  let remaining: number | undefined
  let back: Pair<boolean> = [false, false]
  let holder: Player = 0
  let covered = mode === "shared"
  let replayPrivateTurn = false
  const drawn = new Map<string, SillyCard[]>()
  const recent: string[] = []
  const promptDeck = date?.prompts.map(prompt => ({ ...prompt, after: "" }))
  let prompt = nextCard()

  function nextCard(): SillyCard {
    const deck = promptDeck ?? (turn % 2 ? likely : scenarios)
    const key = deck[0].id
    let queue = drawn.get(key)
    if (!queue?.length) {
      const fresh = shuffled(deck, ++seed)
      queue = [...fresh.filter(c => !recent.includes(c.id)), ...fresh.filter(c => recent.includes(c.id))]
      drawn.set(key, queue)
    }
    const next = queue.shift()!
    recent.push(next.id)
    if (recent.length > count) recent.shift()
    return next
  }

  function enter(next: Phase): void {
    phase = next
    replayPrivateTurn = false
    if (next !== "hunt") remaining = undefined
    back = [false, false]
    token++
    locked = [null, null]
    covered = mode === "shared"
    holder = lead
    if (next !== "reveal" && next !== "badge") revealed = undefined
  }

  function kind(): PromptKind {
    if (phase === "votes" || phase === "badge") return "approve"
    return classic ? "classic" : prompt.options ? "predict" : "vote"
  }

  function reveal(): void {
    const [a, b] = locked
    if (!a || !b) return
    const choices: Pair<Choice> = [a, b]
    const earned: Pair<number> = [0, 0]
    if (phase === "votes") {
      if (a.pick === 0 && b.pick === 0) earnedBadge = date?.mission?.badge
      enter("badge")
    } else {
      if (classic) {
        const guesser = opposite(lead)
        const doubled = !!choices[guesser].double
        if (doubled) used[guesser] = true
        earned[guesser] = a.pick === b.pick ? (doubled ? 2 : 1) : 0
      } else if (kind() === "vote") {
        earned[0] = earned[1] = Number(a.pick === b.pick)
      } else {
        earned[0] = Number(a.prediction === b.pick)
        earned[1] = Number(b.prediction === a.pick)
      }
      scores = [scores[0] + earned[0], scores[1] + earned[1]]
      enter("reveal")
    }
    revealed = { choices, earned }
  }

  function advance(): void {
    if (turn + 1 === count) {
      enter("finish")
      if (!classic) options.earn?.("heart")
      return
    }
    ++turn
    lead = opposite(lead)
    prompt = nextCard()
    enter("choose")
  }

  function submit(player: Player, action: Action): boolean {
    if ((phase !== "choose" && phase !== "votes") || locked[player] || covered) return false
    const { pick, prediction, double } = action
    if (!index(pick, phase === "votes" ? 2 : prompt.options?.length ?? 2)) return false
    const choice: Choice = { pick }
    if (kind() === "predict") {
      if (!index(prediction, 4)) return false
      choice.prediction = prediction
    }
    if (double === true) {
      if (kind() !== "classic" || player === lead || used[player]) return false
      choice.double = true
    }
    locked[player] = choice
    if (locked[0] && locked[1]) {
      if (mode === "shared") token++
      else reveal()
    } else if (mode === "shared") {
      covered = true
      holder = opposite(player)
      token++
    }
    return true
  }

  function view(seat: Seat): QuizView {
    const player = seat === "shared" ? holder : seat
    let display: Phase = phase
    if (phase === "choose" || phase === "votes") {
      if (locked[0] && locked[1]) display = "looking"
      else if (covered) display = "handoff"
      else if (locked[player]) display = "next"
    }
    const answers = display === "choose" || display === "reveal"
    const mission = ["mission", "hunt", "votes", "badge"].includes(phase)
    return {
      phase: display, turn: turn + 1, count, token, scores, classic, kind: kind(), lead, player,
      replayPrivateTurn: seat === "shared" && display === "handoff" && replayPrivateTurn,
      canDouble: kind() === "classic" && player !== lead && !used[player],
      card: answers ? prompt : undefined,
      mission: mission ? (mode === "paired" ? brief : date?.mission) : undefined,
      missionArt: mission && date ? artwork[date.id] ?? "Letter" : undefined,
      remaining: remaining === undefined ? undefined : Math.ceil(remaining),
      back: phase === "hunt" ? [...back] : undefined,
      revealed, badge: earnedBadge,
    }
  }

  return {
    view,
    backgroundClock: () => phase === "hunt" && remaining !== undefined && remaining > 0,
    tick: !date?.mission ? undefined : (seconds: number) => {
      if (remaining === undefined || remaining <= 0 || !Number.isFinite(seconds) || seconds <= 0) return false
      const before = Math.ceil(remaining)
      remaining = Math.max(0, remaining - seconds)
      return Math.ceil(remaining) !== before
    },
    pause() {
      if (mode === "shared" && (phase === "choose" || phase === "votes")) {
        covered = true
        ++token
      }
    },
    share() {
      mode = "shared"
      if (phase === "choose" || phase === "votes") {
        // Never carry an unpublished choice from a departed phone onto a shared screen.
        enter(phase)
        replayPrivateTurn = true
      }
    },
    act(seat, action) {
      if (mode === "shared" ? seat !== "shared" : seat !== 0 && seat !== 1) return false
      if (!action || action.token !== token) return false
      const player = seat === "shared" ? holder : seat
      switch (action.type) {
        case "ready":
          if (view(seat).phase !== "handoff") return false
          covered = false
          replayPrivateTurn = false
          ++token
          return true
        case "lock": return submit(player, action)
        case "timer":
          if (phase !== "hunt" || remaining !== undefined) return false
          remaining = 300
          return true
        case "open":
          if (view(seat).phase !== "looking") return false
          reveal()
          return true
        case "skip":
          if (phase === "choose") {
            prompt = nextCard()
            enter("choose")
          } else if (phase === "mission" || phase === "hunt" || phase === "votes") advance()
          else return false
          return true
        case "next":
          if (phase === "reveal" && turn === 2 && date?.mission) enter("mission")
          else if (phase === "reveal" || phase === "badge") advance()
          else if (phase === "mission") enter("hunt")
          else if (phase === "hunt") {
            if (seat !== "shared") {
              if (back[player]) return false
              back[player] = true
              if (!back[opposite(player)]) return true
            }
            enter("votes")
          }
          else return false
          return true
        case "again":
          if (phase !== "finish") return false
          if (count % 2) lead = opposite(lead)
          turn = 0
          used = [false, false]
          earnedBadge = undefined
          scores = [0, 0]
          prompt = nextCard()
          enter("choose")
          return true
        default: return false
      }
    },
  }
}
