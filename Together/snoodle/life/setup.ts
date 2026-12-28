import {check, record, type Creation, type Seat, type Stroke} from "../core.ts"

export type Sofa = "peach" | "mint" | "lilac"
export type Access = "ask" | "instant"
export type Reveal =
  | {method: "instant"}
  | {method: "hunt", spot: number}
  | {method: "clue", spot: number, clue: string}
export interface Welcome {
  name: string
  character: Seat
  sofa: Sofa
  zone: string
  pick: Seat | null
  surprise: {item: Creation, reveal: Reveal} | null
}

export function words(text: unknown, max: number, label: string): string {
  check(typeof text === "string", "Enter " + label + ".")
  const clean = text.normalize("NFC").replace(/\r\n?/g, "\n").trim()
  check(clean && clean.length <= max && !/[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/u.test(clean),
    "Check " + label + " and use up to " + max + " characters.")
  return clean
}

export const nickname = (input: unknown): string =>
  words(input, 24, "your name").replace(/\s+/gu, " ")

export function zoneName(value: unknown): string {
  check(typeof value === "string" && value.length <= 80, "Choose a valid time zone.")
  try {
    return new Intl.DateTimeFormat("en", {timeZone: value}).resolvedOptions().timeZone
  } catch {
    check(false, "Choose a valid time zone.")
  }
}

const calendars = new Map<string,Intl.DateTimeFormat>()
export function dayAt(now: number, zone: string): string {
  let calendar=calendars.get(zone)
  if (!calendar) {
    calendar=new Intl.DateTimeFormat("sv-SE", {timeZone:zone,year:"numeric",month:"2-digit",
      day:"2-digit",calendar:"gregory",numberingSystem:"latn"})
    if (calendars.size>=32) calendars.delete(calendars.keys().next().value!)
    calendars.set(zone,calendar)
  }
  return calendar.format(now)
}

export function shift(day: string, amount: number): string {
  return new Date(Date.parse(day) + amount * 86_400_000).toISOString().slice(0, 10)
}

export function monday(day: string): string {
  return shift(day, -((new Date(day).getUTCDay() + 6) % 7))
}

function drawing(input: unknown): Stroke[] {
  check(Array.isArray(input) && input.length > 0 && input.length <= 80, "Draw a little something first.")
  let count = 0
  return input.map(line => {
    check(record(line) && typeof line.color === "string" && /^#[0-9a-f]{6}$/i.test(line.color))
    check(typeof line.width === "number" && line.width > 0 && line.width <= 0.15)
    check(Array.isArray(line.points) && line.points.length > 0)
    count += line.points.length
    check(count <= 3200, "That sketch is full. Try a shorter line.")
    return {
      color: line.color, width: line.width,
      points: line.points.map((p): [number, number] => {
        check(Array.isArray(p) && p.length === 2 &&
          p.every(n => typeof n === "number" && n >= 0 && n <= 1))
        return [p[0], p[1]]
      }),
    }
  })
}

export const promises = [
  ["Coffee for two", "Your next coffee is on me. You pick the café."],
  ["Movie night", "You choose the movie. I’ll bring the popcorn."],
  ["Bear hug", "One extra-long hug, whenever you need it."],
] as const

export function letter(input: unknown): Creation {
  check(record(input))
  if (input.kind === "gift") {
    check(typeof input.index === "number" && Number.isInteger(input.index) && !!promises[input.index])
    const [title, text] = promises[input.index]
    return {kind: "note", title, text}
  }
  if (input.kind === "doodle") return {kind: "doodle", title: "A little drawing", drawing: drawing(input.drawing)}
  check(input.kind === "note")
  return {kind: "note", title: "A love note", text: words(input.text, 500, "your note")}
}

export function readReveal(value: unknown): Reveal {
  check(record(value))
  if (value.method === "instant") return {method: "instant"}
  const spot = value.spot
  check(spot === 0 || spot === 1 || spot === 2)
  if (value.method === "hunt") return {method: "hunt", spot}
  check(value.method === "clue")
  return {method: "clue", spot, clue: words(value.clue, 80, "a clue")}
}

export function welcome(value: unknown): Welcome {
  check(record(value))
  const {character, sofa, pick, surprise} = value
  check(character === 0 || character === 1)
  check(sofa === "peach" || sofa === "mint" || sofa === "lilac")
  check(pick === null || pick === 0 || pick === 1)
  check(surprise === null || record(surprise))
  return {
    name: nickname(value.name), character, sofa, zone: zoneName(value.zone), pick,
    surprise: surprise && {item: letter(surprise.item), reveal: readReveal(surprise.reveal)},
  }
}
