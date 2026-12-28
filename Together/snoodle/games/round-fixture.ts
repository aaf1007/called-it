import assert from "node:assert/strict"
import { Refusal, type GameId, type Seat } from "../core.ts"
import { homes } from "../life/home.ts"
import { archive } from "../life/shelf.ts"
import { draft } from "./choices.ts"
import { seats } from "./puzzles.ts"
import { hasDraft } from "./rounds.ts"
import { feature, type State, type View } from "./server.ts"
import { gamePage } from "./view.ts"

export function room(mode: "local" | "paired" = "paired") {
  const host = homes({ games: feature })
  let now = Date.parse("2026-12-23T10:00:00Z")
  let home = host.create(
    { name: "A < B", character: 1, zone: "UTC", sofa: "mint", surprise: null, pick: null },
    'B & "A"',
    mode,
    now,
  )
  const state = () => home.features.games as State
  const read = (seat: Seat) => {
    host.tick(home, now)
    const snapshot = host.project(home, seat, now)
    return { ...snapshot, view: snapshot.features.games as View }
  }
  function page(id: GameId, seat: Seat) {
    const s = read(seat)
    const html = gamePage(s, id, draft(s))
    assert.doesNotMatch(html, /undefined|NaN|\[object Object\]|A < B|B & "A"/u)
    return html
  }
  let sequence = 0
  function send(seat: Seat, game: GameId, type: string, params: Record<string, unknown> = {}) {
    const edit = hasDraft(game) ? { revision: state()[game].revisions[seat], change: String(++sequence) } : {}
    const action = { game, round: state()[game].round, type, ...edit, ...params }
    host.apply(home, seat, { area: "games", action }, now)
    // Treat every turn as a possible disconnect. The next read sees persisted JSON only.
    const saved = JSON.parse(JSON.stringify(home))
    assert.deepEqual(saved, home)
    home = saved
    for (const actor of seats) page(game, actor)
  }
  function reject(seat: Seat, game: GameId, type: string, params: Record<string, unknown> = {}) {
    const previous = structuredClone(home)
    assert.throws(() => send(seat, game, type, params), Refusal)
    assert.deepEqual(home, previous)
  }
  function replay(game: GameId) {
    const old = state()[game].round
    assert.equal(state()[game].complete, true)
    assert.ok(home.shelf.stamps.includes(game))
    send(1, game, "replay", { want: true })
    assert.equal(state()[game].complete, true)
    send(1, game, "replay", { want: false })
    send(0, game, "replay", { want: true })
    send(1, game, "replay", { want: true })
    assert.equal(state()[game].round, old + 1)
    assert.equal(state()[game].complete, false)
    reject(0, game, "replay", { round: old, want: true })
  }
  return {
    state,
    read,
    tick: () => host.tick(home, now),
    page,
    send,
    reject,
    replay,
    own: (seat: Seat) => archive(home.shelf, seat),
    now: () => now,
    advance: (duration: number) => {
      now += duration
    },
  }
}

// Keep receipts under test control. The real client updates its snapshot
// before resolving send(), including when the editor was remounted.
export function phone(r: ReturnType<typeof room>, seat: Seat = 0) {
  type Move = { game: GameId; type: string; [key: string]: unknown }
  const pending: { move: Move; resolve: (ok: boolean) => void }[] = []
  const client = {
    current: r.read(seat),
    send(move: unknown) {
      return new Promise<boolean>((resolve) => pending.push({ move: move as Move, resolve }))
    },
  }
  async function receive(update?: () => void) {
    const next = pending.shift()
    assert.ok(next)
    r.advance(300)
    r.send(seat, next.move.game, next.move.type, next.move)
    r.advance(300)
    client.current = r.read(seat)
    update?.()
    next.resolve(true)
    await new Promise<void>((resolve) => setImmediate(resolve))
  }
  return { client, pending, receive }
}
