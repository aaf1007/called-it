import { penQueue } from "./pen.ts"
import assert from "node:assert/strict"
import { Refusal, type Creation, type Mutation, type Pair, type Seat } from "../core.ts"
import { feature } from "./server.ts"

export function game() {
  const memories: { id: string; item: Creation; parts?: Pair<Creation | null> }[] = []
  const mailbox: { from: Seat; item: Creation }[] = []
  const drafts: Pair<Creation | null> = [null, null]
  const context: Mutation = {
    now: Date.UTC(2026, 11, 27, 9),
    day: "2026-12-27",
    week: "2026-12-21",
    mode: "paired",
    startedAt: 0,
    names: ["Mia", "Sam"],
    characters: [0, 1],
    looks: [0, 0],
    hearts: 0,
    stamps: [],
    memories: [],
    spend: () => assert.fail(),
    reward: () => assert.fail(),
    finishGame: () => assert.fail(),
    saveOwn(seat, id, item) {
      assert.match(id, /^doodle-/)
      drafts[seat] = structuredClone(item)
    },
    remember(id, item, parts) {
      memories.push(structuredClone({ id, item, parts }))
    },
    deliver(from, item) {
      mailbox.push(structuredClone({ from, item }))
    },
  }
  const state = feature.initial(context)
  function see(seat: Seat) {
    return feature.project(state, seat, context)
  }
  function action(seat: Seat, type: string, params = {}) {
    const { session, revision } = see(seat)
    return { type, session, revision, ...params }
  }
  function send(seat: Seat, payload: unknown) {
    feature.apply(state, seat, payload, context)
  }
  function act(seat: Seat, type: string, params = {}) {
    send(seat, action(seat, type, params))
  }
  function reject(seat: Seat, payload: unknown) {
    const before = structuredClone({ state, drafts, memories, mailbox })
    assert.throws(() => send(seat, payload), Refusal)
    assert.deepEqual({ state, drafts, memories, mailbox }, before)
  }
  function draw(seat: Seat, pen = seat as number) {
    act(seat, "draw", {
      pen,
      points: [
        [0, 0],
        [0.75, 1],
      ],
      offset: 0,
      end: true,
    })
  }
  function live() {
    act(0, "invite", { share: see(0).hasDraft })
    act(1, "join", { share: see(1).hasDraft, id: see(1).invite!.id })
  }
  return { state, context, see, send, act, reject, action, draw, live, memories, drafts, mailbox }
}

export function delayedPen(g: ReturnType<typeof game>) {
  const commands: { payload: unknown; resolve: (ok: boolean) => void }[] = []
  const pen = penQueue(
    {
      get current() {
        return { ...g.context, seat: 0 as const, view: g.see(0) }
      },
      send(payload) {
        return new Promise((resolve) => commands.push({ payload, resolve }))
      },
    },
    () => {},
  )
  async function receive() {
    const command = commands.shift()
    assert.ok(command)
    g.send(0, command.payload)
    command.resolve(true)
    await Promise.resolve()
  }
  return { pen, commands, receive }
}
