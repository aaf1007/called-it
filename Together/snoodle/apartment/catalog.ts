import type { Context, Memory } from "../core.ts"

export const slots = ["sofa", "rug", "frame", "garland", "find", "milestone"] as const
export type Slot = typeof slots[number]
export type Choice = 0 | 1 | 2
export type Trio<T> = [T, T, T]
export const choices: Choice[] = [0, 1, 2]

export type Action =
  | { type: "preview", slot: Slot, index: Choice, version: number }
  | { type: "remove", slot: Slot, version: number }
  | { type: "cancel" | "apply", id: number }
  | { type: "quote" | "confirm", id: number, price: number }
  | { type: "light", night: boolean, version: number }
  | { type: "care", index: Choice }
  | { type: "hop" | "highFive" | "stop", id: number }
  | { type: "explore" | "unpack", trail: Choice }

export const sofaColors = ["peach", "mint", "lilac"] as const
export type SofaColor = typeof sofaColors[number]
export const labels: Record<Slot, Trio<string>> = {
  sofa: ["Peach", "Mint", "Lilac"],
  rug: ["Daisies", "Hearts", "Stars"],
  frame: ["Doodle", "Date", "Clover"],
  garland: ["Daisies", "Starlight", "Fiesta"],
  find: ["Tulips", "Pearl", "Mushroom"],
  milestone: ["Heart balloons", "Golden sun", "Twin moons"],
}
export const prices: Trio<number> = [10, 15, 25]
export const places: Trio<string> = ["Meadow", "Seaside", "Woods"]
export const travelSeconds: Trio<number> = [8, 12, 16]
export const anniversaries: Trio<string> = ["One month", "100 days", "One year"]

export function isSlot(value: unknown): value is Slot {
  return slots.some(slot => slot === value)
}

export function isChoice(value: unknown): value is Choice {
  return value === 0 || value === 1 || value === 2
}

// Context contains only shared creations in newest-first order. An equipped
// frame follows the latest keepsake of its kind, without copying any artwork.
export function memoryFor(context: Context, index: Choice): Memory | undefined {
  if (index === 2) return
  const kind = index === 0 ? "doodle" : "date"
  return context.memories.find(memory => memory.kind === kind)
}

interface Unlocks {
  trained: boolean
  found: Trio<boolean>
  milestones: Trio<boolean>
}

// The shop allows trying unowned garlands. All other previews require access.
export function canPreview(ctx: Context, unlocks: Unlocks, slot: Slot, index: Choice): boolean {
  switch (slot) {
    case "frame": return index === 2 ? unlocks.trained : !!memoryFor(ctx, index)
    case "find": return unlocks.found[index]
    case "milestone": return unlocks.milestones[index]
    default: return true
  }
}
