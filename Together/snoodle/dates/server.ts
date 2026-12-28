import { check, other, record, type Feature, type Mutation, type Pair, type Seat } from "../core.ts"
import { cardsFor, ideas, roundSize, type IdeaId } from "./ideas.ts"

interface Mission {
  title: string
  text: string
}

// Keep the assignments out of the card catalogue sent to both phones.
const missions: Record<IdeaId, Pair<Mission>> = {
  movie: [
    { title: "Pick the film", text: "Send three emoji clues. Keep the title a secret until the opening credits." },
    {
      title: "Pack a surprise",
      text: "Bring a snack from a day you both still talk about. Let your partner guess the memory.",
    },
  ],
  pastry: [
    { title: "Write a pastry review", text: "Name the pastry after an inside joke. Write a tiny review on the bag." },
    {
      title: "Choose a picnic spot",
      text: "Find a bench with a great view. Lead your partner there without giving it away.",
    },
  ],
  portraits: [
    { title: "Make a tiny gallery", text: "Hang both portraits and give the exhibition a dramatic name." },
    {
      title: "Hide a detail",
      text: "Sneak a tiny reference to your first date into the portrait. See if your partner spots it.",
    },
  ],
  sunset: [
    { title: "Catch the light", text: "Find a long shadow of you both. Take a photo while your shadows hold hands." },
    {
      title: "Pick a soundtrack",
      text: "Choose a song that reminds you of a day together. Play it as the sun slips away.",
    },
  ],
  sundae: [
    { title: "Invent a special", text: "Give your creation a name inspired by your partner. Announce it like a chef." },
    {
      title: "Leave a sweet note",
      text: "Hide a compliment under your partner’s bowl. Save the surprise for the last bite.",
    },
  ],
  postcards: [
    { title: "Make a stamp", text: "Draw a tiny postage stamp of something you would both pack for the trip." },
    { title: "Bring a souvenir", text: "Find something at home and tell a tall tale about buying it on your trip." },
  ],
  stars: [
    {
      title: "Make a wish",
      text: "Write down one little thing you hope to do together this year. Read it under the stars.",
    },
    { title: "Map the sky", text: "Sketch the shape you both like best. Tuck the map into a pocket for later." },
  ],
  breakfast: [
    { title: "Start a diner", text: "Fold a menu out of scrap paper. Name the diner after a place you both love." },
    { title: "Make a pancake smile", text: "Use fruit or chocolate chips to give the top pancake an expression." },
  ],
  colours: [
    { title: "Find a heart", text: "Look out for a heart shape in your colour. Point it out on the walk home." },
    { title: "Take a cover photo", text: "Find a backdrop in your colour and ask for a photo together there." },
  ],
}

interface Ballot {
  revision: number
  cursor: number
  picks: (boolean | null)[]
}

interface Schedule {
  id: IdeaId
  version: number
  offer: { by: Seat; at: number } | null
  time: number | null
  past?: number
  expiredOffer?: number
}

// A mission can be something to do on the date itself, including after midnight.
const missionWindow = 12 * 60 * 60_000

interface Plan extends Schedule {
  // First bookings, including previously saved plans, use the original date-<idea> key.
  occurrence?: number
  missionClosed?: boolean
}

export interface State {
  round: number
  cards: IdeaId[]
  ballots: Pair<Ballot> | null
  matches: IdeaId[] | null
  reveal?: { seat: Seat; round: number; cards: IdeaId[]; matches: IdeaId[] }
  jar: Plan[]
}

export interface Entry extends Schedule {
  mission: Mission | null
}

export interface View {
  round: number
  cards: IdeaId[]
  ballot: Ballot | null
  matches: IdeaId[] | null
  nextStarted: boolean
  jar: Entry[]
}

function ballot(): Ballot {
  return { revision: 0, cursor: 0, picks: Array(roundSize).fill(null) }
}

function newRound(round: number, jar: Plan[]): State {
  return { round, cards: cardsFor(round), ballots: [ballot(), ballot()], matches: null, jar }
}

function again(state: State, actor: Seat, round: unknown): void {
  if (state.reveal) {
    check(state.reveal.seat === actor && state.reveal.round === round)
    delete state.reveal
    return
  }
  check(state.matches !== null && state.round === round)
  // One partner can start picking right away. The other keeps the whole reveal
  // until they choose to join, even if they were away when the round ended.
  state.reveal = { seat: other(actor), round, cards: state.cards, matches: state.matches }
  Object.assign(state, newRound(state.round + 1, state.jar))
}

function pick(state: State, actor: Seat, action: Record<string, unknown>): void {
  check(state.ballots && state.reveal?.seat !== actor && action.round === state.round, "That round has ended.")
  const mine = state.ballots[actor]
  check(action.revision === mine.revision)
  switch (action.type) {
    case "review":
      check(mine.cursor === roundSize)
      mine.cursor = 0
      break
    case "previous":
      check(mine.cursor > 0 && mine.cursor < roundSize)
      mine.cursor--
      break
    case "vote":
      check(mine.cursor < roundSize && typeof action.yes === "boolean")
      mine.picks[mine.cursor++] = action.yes
      break
    default:
      check(false)
  }
  mine.revision++
  if (state.ballots.some((entry) => entry.cursor < roundSize)) return

  const [left, right] = state.ballots
  state.matches = state.cards.filter((_, i) => left.picks[i] && right.picks[i])
  // The intersection is the entire result. Discard the two individual ballots.
  state.ballots = null
  for (const id of state.matches) {
    if (state.jar.some((plan) => plan.id === id)) continue
    state.jar.push({ id, version: 0, time: null, offer: null })
  }
}

function pastDate(plan: Plan, now: number): number | undefined {
  return plan.time !== null && plan.time <= now ? plan.time : plan.past
}

function schedule(state: State, actor: Seat, action: Record<string, unknown>, context: Mutation): void {
  const plan = state.jar.find((item) => item.id === action.id)
  check(plan && plan.version === action.version, "This plan changed. Check the latest time.")
  if (action.type === "suggest") {
    const at = action.at
    check(
      typeof at === "number" &&
        Number.isSafeInteger(at) &&
        at % 60_000 === 0 &&
        at > context.now &&
        at < Date.UTC(10000, 0, 1),
      "Choose a time in the future.",
    )
    check(plan.offer?.by !== actor, "Take back your suggestion before sending another.")
    check(at !== plan.offer?.at && at !== plan.time, "Pick a different time.")
    plan.offer = { by: actor, at }
    delete plan.expiredOffer
  } else {
    check(plan.offer)
    if (action.type === "accept") {
      check(plan.offer.by !== actor, "Only your partner can accept this time.")
      check(plan.offer.at > context.now, "That time has passed. Suggest another.")
      // Accepting a change before the date edits the same keepsake. Once its
      // time has passed, a new booking must leave that date and its approvals alone.
      if (pastDate(plan, context.now) !== undefined) {
        plan.occurrence = (plan.occurrence ?? 1) + 1
        delete plan.past
        delete plan.missionClosed
      }
      plan.time = plan.offer.at
      const suffix = plan.occurrence ? "-" + plan.occurrence : ""
      context.remember("date-" + plan.id + suffix, {
        kind: "date",
        title: ideas[plan.id].title,
        text: new Date(plan.time).toISOString(),
      })
    } else {
      check(action.type === "leave")
    }
    plan.offer = null
  }
  plan.version++
}

export const feature: Feature<State, View> = {
  initial: () => newRound(1, []),
  apply(state, actor, action, context) {
    check((actor === 0 || actor === 1) && record(action))
    switch (action.type) {
      case "again":
        return again(state, actor, action.round)
      case "suggest":
      case "accept":
      case "leave":
        return schedule(state, actor, action, context)
      default:
        return pick(state, actor, action)
    }
  },
  nextTick({ jar }) {
    return jar.reduce((next, plan) => {
      const close = plan.past !== undefined && !plan.missionClosed ? plan.past + missionWindow : Infinity
      return Math.min(next, plan.time ?? Infinity, plan.offer?.at ?? Infinity, close)
    }, Infinity)
  },
  tick(state, context) {
    let changed = false
    for (const plan of state.jar) {
      if (plan.time !== null && plan.time <= context.now) {
        plan.past = plan.time
        plan.time = null
        changed = true
      }
      if (plan.past !== undefined && !plan.missionClosed && plan.past + missionWindow <= context.now) {
        plan.missionClosed = true
        changed = true
      }
      if (plan.offer && plan.offer.at <= context.now) {
        plan.expiredOffer = plan.offer.at
        plan.offer = null
        plan.version++
        changed = true
      }
    }
    return changed
  },
  project(state, seat, context) {
    check(seat === 0 || seat === 1)
    const reveal = state.reveal?.seat === seat ? state.reveal : null
    const { round, cards, matches } = reveal ?? state
    const mine = !reveal && state.ballots?.[seat]
    return {
      round,
      cards: [...cards],
      ballot: mine ? { ...mine, picks: [...mine.picks] } : null,
      matches: matches && [...matches],
      nextStarted: !!reveal,
      jar: state.jar.map((plan) => {
        const { id, version, offer } = plan
        const past = pastDate(plan, context.now)
        const time = past === undefined ? plan.time : null
        const active = past !== undefined && !plan.missionClosed && context.now < past + missionWindow
        return {
          id,
          version,
          time,
          ...(past === undefined ? {} : { past }),
          ...(plan.expiredOffer === undefined ? {} : { expiredOffer: plan.expiredOffer }),
          offer: offer && { ...offer },
          mission: time !== null || active ? { ...missions[id][seat] } : null,
        }
      }),
    }
  },
}
