import { check, record, type Seat, type Snapshot } from "../core.ts"
import { feature as games, type View } from "../games/server.ts"
import { homes, workingCopy, type Home } from "../life/home.ts"
import { nickname } from "../life/setup.ts"

const rules = homes({ games }, { calendar: "session" })

// The host owns one table for the lifetime of a nearby session.
export class Table {
  #home: Home
  #revision = 1

  constructor(hostName: string, guestName: string, now: number) {
    this.#home = rules.create(
      { name: nickname(hostName), character: 0, zone: "UTC", sofa: "peach", surprise: null, pick: null },
      guestName,
      "paired",
      now,
    )
  }

  get revision(): number {
    return this.#revision
  }

  tick(now: number): boolean {
    if (!rules.tick(this.#home, now)) return false
    this.#revision++
    return true
  }

  apply(seat: Seat, action: unknown, now: number): void {
    check(record(action) && !("area" in action))
    // The game ignores late releases. A release still has to identify a ready tap.
    if (action.game === "bloom" && action.type === "leave") {
      check(typeof action.until === "number" && Number.isSafeInteger(action.until) && action.until > 0)
    }

    const next = workingCopy(this.#home)
    rules.apply(next, seat, { area: "games", action }, now)
    // Active rounds already hold their drafts and reveals. Drop the archive copies.
    next.shelf.memories = []
    next.shelf.personal = [[], []]
    this.#home = next
    this.#revision++
  }

  snapshot(seat: Seat, now: number): Snapshot<View> {
    check(seat === 0 || seat === 1)
    this.tick(now)
    const { day, week, startedAt, startedOn, mode, names, characters, looks, hearts, stamps, features } =
      rules.project(this.#home, seat, now)
    // Project first, then detach the allowed fields so even the host UI cannot edit the table.
    return structuredClone({
      seat, now, day, week, startedAt, startedOn, mode, names, characters, looks, hearts, stamps,
      memories: [],
      view: features.games as View,
    })
  }
}
