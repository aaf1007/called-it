import type { Entry } from "./server.ts"

const fullTime = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
})
const day = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" })
const clock = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" })

export function when(at: number): string {
  return fullTime.format(at)
}
export function slotDay(at: number): string {
  return day.format(at)
}
export function slotTime(at: number): string {
  return clock.format(at)
}

// datetime-local is a wall clock value on this phone. Only instants cross the wire.
export function inputValue(at: number): string {
  const local = new Date(at)
  return new Date(at - local.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

export function instant(value: string): number | null {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) return null
  const at = new Date(value).getTime()
  // Reject a skipped spring-forward hour instead of silently moving the date.
  return Number.isFinite(at) && inputValue(at) === value ? at : null
}

export function suggestions(now: number, plan: Entry): number[] {
  return [
    [5, 19],
    [6, 16],
    [0, 18],
  ]
    .map(([weekday, hour]) => {
      const date = new Date(now)
      date.setDate(date.getDate() + ((weekday + 7 - date.getDay()) % 7))
      date.setHours(hour, 0, 0, 0)
      while (date.getTime() <= now || date.getTime() === plan.offer?.at || date.getTime() === plan.time) {
        date.setDate(date.getDate() + 7)
      }
      return date.getTime()
    })
    .sort((a, b) => a - b)
}
