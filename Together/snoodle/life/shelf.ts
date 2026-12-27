import { check, gameIds, type Creation, type GameId, type Memory, type Pair, type Seat } from "../core.ts"

export interface Personal {
  id: string
  at: number
  item: Creation
}
export interface Shelf {
  memories: Memory[]
  personal: Pair<Personal[]>
  hearts: number
  credits: string[]
  stamps: GameId[]
  week: string
}
export interface Archive {
  personal: Personal[]
  together: Creation[]
}
export function shelf(week: string): Shelf {
  return {memories: [], personal: [[], []], hearts: 20, credits: [], stamps: [], week}
}

// Copy only the actual item. Approval state, private projections and references
// to a former apartment have no place in a personal archive.
export function creation({kind, title, text, drawing}: Creation): Creation {
  const copy: Creation = {kind, title}
  if (text !== undefined) copy.text = text
  if (drawing) copy.drawing = structuredClone(drawing)
  return copy
}

export function archive(state: Shelf, seat: Seat): Archive {
  return {
    personal: structuredClone(state.personal[seat]),
    together: state.memories.filter(m => m.kept.every(Boolean)).map(creation),
  }
}

export function own(state: Shelf, seat: Seat, id: string, item: Creation | null, now: number): void {
  const list = state.personal[seat]
  const index = list.findIndex(saved => saved.id === id)
  if (index !== -1) list.splice(index, 1)
  if (item) list.unshift({id, at: now, item: creation(item)})
}

export function remember(state: Shelf, now: number, id: string, item: Creation,
                         parts?: Pair<Creation | null>): void {
  const index = state.memories.findIndex(m => m.id === id)
  const previous = state.memories[index]
  const next = creation(item)
  if (parts) {
    own(state, 0, "piece/" + id, parts[0], now)
    own(state, 1, "piece/" + id, parts[1], now)
  }
  if (previous) {
    if (JSON.stringify(creation(previous)) === JSON.stringify(next)) return
    state.memories.splice(index, 1)
  }
  state.memories.unshift({...next, id, at: now, version: (previous?.version ?? 0) + 1, kept: [false, false]})
}

export function keep(state: Shelf, seat: Seat, id: unknown, version: unknown, value: unknown): void {
  const item = state.memories.find(m => m.id === id)
  check(item && item.version === version, "That memory changed. Take another look before saving.")
  check(typeof value === "boolean")
  item.kept[seat] = value
}

export function spend(state: Shelf, cost: number): void {
  check(Number.isSafeInteger(cost) && cost > 0)
  check(state.hearts >= cost, "You need a few more hearts.")
  state.hearts -= cost
}

export function reward(state: Shelf, key: string, amount: number): boolean {
  check(Number.isSafeInteger(amount) && amount > 0)
  if (state.credits.includes(key)) return false
  state.credits.push(key)
  state.hearts += amount
  return true
}

export function finishGame(state: Shelf, id: GameId): boolean {
  check(gameIds.includes(id))
  if (state.stamps.includes(id)) return false
  state.stamps.push(id)
  state.hearts += 5
  return true
}
