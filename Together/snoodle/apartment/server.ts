import { check, other, record, Refusal } from "../core.ts"
import type { Context, Feature, Mutation, Pair, Seat } from "../core.ts"
import {
  canPreview, isChoice, isSlot, memoryFor, prices, sofaColors, travelSeconds,
  type Choice, type Slot, type SofaColor, type Trio,
} from "./catalog.ts"

export type Room = Record<Slot, Choice | null> & { sofa: Choice, rug: Choice }

interface Shared {
  room: Room
  versions: Record<Slot | "night", number>
  owned: Trio<boolean>
  found: Trio<boolean>
  milestones: Trio<boolean>
  night: boolean
  care: Choice | null
  hop: Seat | null
  hopId: number
  trained: boolean
  trip: { trail: Choice, returnsAt: number } | null
}

interface Preview {
  id: number
  slot: Slot
  index: Choice
  version: number
  memory: { id: string, version: number } | null
  price: number | null
}

interface Personal {
  sequence: number
  preview: Preview | null
  receipt: { id: number, price: number } | null
}

export interface State {
  shared: Shared
  personal: Pair<Personal>
}

export interface View extends Shared {
  preview: (Preview & { changed: boolean }) | null
}

function personal(): Personal {
  return { sequence: 0, preview: null, receipt: null }
}

function initial(ctx: Context): State {
  return {
    shared: {
      room: { sofa: 0, rug: 0, frame: null, garland: null, find: null, milestone: null },
      versions: { sofa: 0, rug: 0, frame: 0, garland: 0, find: 0, milestone: 0, night: 0 },
      owned: [false, false, false],
      found: [false, false, false],
      milestones: milestones(ctx),
      night: false,
      care: null,
      hop: null,
      hopId: 0,
      trained: false,
      trip: null,
    },
    personal: [personal(), personal()],
  }
}

// The third swatch in the approved palette is Lilac.
export function setSofa(state: State, color: SofaColor | "blue"): void {
  const index = sofaColors.indexOf(color === "blue" ? "lilac" : color)
  check(isChoice(index), "Choose a sofa colour.")
  if (state.shared.room.sofa !== index) install(state, "sofa", index)
}

// Calendar arithmetic on plain dates keeps a late evening move-in on its
// original day. Clamp the 29th–31st to the end of the destination month.
function afterMonths(startedAt: number, months: number): number {
  const date = new Date(startedAt)
  const day = date.getUTCDate()
  date.setUTCMonth(date.getUTCMonth() + months + 1, 0)
  date.setUTCDate(Math.min(day, date.getUTCDate()))
  return date.getTime()
}

function milestones({ startedAt, startedOn, day }: Context, earned?: Trio<boolean>): Trio<boolean> {
  const first = Date.parse(startedOn ?? new Date(startedAt).toISOString().slice(0, 10))
  const today = Date.parse(day)
  return [
    earned?.[0] || today >= afterMonths(first, 1),
    earned?.[1] || today >= first + 100 * 86_400_000,
    earned?.[2] || today >= afterMonths(first, 12),
  ]
}

// Reads only publish new snapshots when the home revision changes. Publish
// a gift when it unlocks even if neither partner has touched the room today.
function tick({ shared }: State, ctx: Mutation): boolean {
  const gifts = milestones(ctx, shared.milestones)
  if (gifts.every((earned, index) => earned === shared.milestones[index])) return false
  shared.milestones = gifts
  return true
}

function requirePreview(shared: Shared, slot: Slot, index: Choice, ctx: Context): void {
  const unlocks = { trained: shared.trained, found: shared.found, milestones: milestones(ctx, shared.milestones) }
  check(canPreview(ctx, unlocks, slot, index), "That decoration is still locked.")
}

// Per-slot versions catch a change even when someone put the original piece
// back. A trick, a new outfit or a change to another slot leaves a draft valid.
function changed(shared: Shared, preview: Preview, ctx: Context): boolean {
  if (shared.versions[preview.slot] !== preview.version) return true
  if (!preview.memory) return false
  const current = memoryFor(ctx, preview.index)
  return current?.id !== preview.memory.id || current.version !== preview.memory.version
}

function project(state: State, seat: Seat, ctx: Context): View {
  const preview = state.personal[seat].preview
  return structuredClone({
    ...state.shared,
    milestones: milestones(ctx, state.shared.milestones),
    preview: preview && { ...preview, changed: changed(state.shared, preview, ctx) },
  })
}

function install(state: State, slot: Slot, index: Choice | null): void {
  const { room, versions } = state.shared
  if (slot === "sofa" || slot === "rug") {
    check(index !== null)
    room[slot] = index
  } else {
    room[slot] = index
  }
  versions[slot]++

  // If both people chose the same thing, both are done. A delayed confirmation
  // can acknowledge that purchase but must never install the item again.
  for (const person of state.personal) {
    const preview = person.preview
    if (!preview || preview.slot !== slot || preview.index !== index) continue
    if (preview.price !== null) person.receipt = { id: preview.id, price: preview.price }
    person.preview = null
  }
}

type Payload = Record<string, unknown>

function fields(action: Payload, ...keys: string[]): void {
  check(Object.keys(action).length === keys.length + 1 && keys.every(key => Object.hasOwn(action, key)))
}

function edit(state: State, seat: Seat, action: Payload, ctx: Mutation): void {
  const { shared } = state
  const person = state.personal[seat]
  if (action.type === "preview") {
    fields(action, "slot", "index", "version")
    const { slot, index } = action
    check(isSlot(slot) && isChoice(index))
    check(action.version === shared.versions[slot], "The room changed. Try that piece again.")
    requirePreview(shared, slot, index, ctx)
    check(shared.room[slot] !== index, "That’s already in your room.")
    const memory = slot === "frame" && memoryFor(ctx, index)
    person.preview = {
      slot, index, id: ++person.sequence, version: action.version,
      memory: memory ? { id: memory.id, version: memory.version } : null,
      price: null,
    }
    return
  }

  if (action.type === "remove") {
    fields(action, "slot", "version")
    const { slot } = action
    check(isSlot(slot) && slot !== "sofa" && slot !== "rug")
    check(action.version === shared.versions[slot] && shared.room[slot] !== null,
      "The room changed. Check what’s up before taking it down.")
    install(state, slot, null)
    return
  }

  const shopping = action.type === "quote" || action.type === "confirm"
  if (shopping) fields(action, "id", "price")
  else fields(action, "id")
  if (action.type === "confirm" && person.receipt && person.receipt.id === action.id) {
    check(person.receipt.price === action.price)
    return
  }

  const preview = person.preview
  check(preview && action.id === preview.id, "Choose a decoration to preview first.")
  if (action.type === "cancel") {
    person.preview = null
    return
  }
  check(!changed(shared, preview, ctx), "Your room changed. Review the new look first.")
  const { slot, index } = preview
  if (shopping) {
    check(slot === "garland" && !shared.owned[index])
    const price = prices[index]
    check(action.price === price, "Check the price again.")
    check(ctx.hearts >= price, "You need more shared hearts.")
    if (action.type === "quote") {
      preview.price = price
      return
    }
    check(preview.price === price, "Review the cost before buying.")
    ctx.spend(price)
    shared.owned[index] = true
  } else {
    check(action.type === "apply" && (slot !== "garland" || shared.owned[index]))
    requirePreview(shared, slot, index, ctx)
  }
  install(state, slot, index)
}

function apply(state: State, actor: Seat, action: unknown, ctx: Mutation): void {
  check(record(action) && Object.hasOwn(action, "type"))
  const { shared } = state
  switch (action.type) {
    case "preview":
    case "cancel":
    case "apply":
    case "quote":
    case "confirm":
    case "remove":
      return edit(state, actor, action, ctx)
    case "light":
      fields(action, "night", "version")
      check(typeof action.night === "boolean" && action.version === shared.versions.night)
      shared.night = action.night
      shared.versions.night++
      return
    case "care":
      fields(action, "index")
      check(isChoice(action.index))
      check(!shared.trip, "Clover is out exploring.")
      shared.care = action.index
      return
    case "hop":
      fields(action, "id")
      check(!shared.trip && shared.hop === null && action.id === shared.hopId)
      shared.hop = actor
      shared.hopId++
      shared.care = null
      return
    case "stop":
      fields(action, "id")
      check(shared.hop === actor && action.id === shared.hopId)
      shared.hop = null
      return
    case "highFive":
      fields(action, "id")
      check(shared.hop === other(actor) && action.id === shared.hopId, "It takes two to teach Clover.")
      if (!shared.trained) ctx.reward("apartment:clover:hop", 5)
      shared.hop = null
      shared.trained = true
      return
    case "explore": {
      fields(action, "trail")
      const { trail } = action
      check(isChoice(trail) && !shared.found[trail])
      check(!shared.trip && shared.hop === null, "Finish Clover’s activity first.")
      shared.trip = { trail, returnsAt: ctx.now + travelSeconds[trail] * 1000 }
      shared.care = null
      return
    }
    case "unpack": {
      fields(action, "trail")
      const { trip } = shared
      check(trip && action.trail === trip.trail, "That gift has already been opened.")
      check(ctx.now >= trip.returnsAt, "Clover is still exploring.")
      shared.found[trip.trail] = true
      shared.trip = null
      return
    }
    default:
      throw new Refusal("Choose something in your apartment.")
  }
}

export const feature: Feature<State, View> = {
  initial, apply, project, tick,
  nextTick: () => Infinity, // Milestones change with the apartment’s local day.
}
