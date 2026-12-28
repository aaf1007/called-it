import { test } from "node:test"
import assert from "node:assert/strict"
import type { GameOptions } from "../src/game.ts"
import { movieSession } from "../src/nights/movie.ts"
import { timecode, parseTime } from "../src/nights/movie-screen.ts"

const options: GameOptions = {
  mode: "paired", names: ["Blue", "Red"], seed: 2, saved: null, save() { throw new Error("No movie saves") },
}

test("both phones cue the same timeline and stop at the shorter video without sharing file data", () => {
  const session = movieSession(options)
  const a = { type: "ready", version: 0, duration: 34.2, file: "never share.mov", src: "blob:private" }
  assert.ok(!session.act("shared", a))
  assert.ok(session.act(0, a))
  assert.ok(!session.act(0, a))
  assert.deepEqual(session.view(1).ready, [true, false])
  assert.equal(session.view(1).phase, "setup")
  assert.doesNotMatch(JSON.stringify(session.view(1)), /never share|blob:/)
  assert.ok(!session.act(1, { type: "seek", version: 0, seconds: 30 }))
  assert.ok(session.act(1, { ...a, duration: 42.8 }))
  assert.equal(session.view(0).countdown, 3)
  assert.equal(session.view(1).duration, 34.2)
  for (let i=0; i<30; i++) session.tick!(0.1)
  assert.equal(session.view(1).phase, "playing")
  const pause = { type: "pause", version: session.view(1).version }
  session.tick!(2.4)
  assert.ok(session.act(1, pause))
  assert.ok(!session.act(0, pause))
  session.tick!(5)
  assert.equal(session.view(1).position, 2.4)
  assert.ok(session.act(0, { type: "play", version: session.view(0).version }))
  session.tick!(3)
  session.tick!(36)
  assert.equal(session.view(0).phase, "finished")
  assert.equal(session.view(0).position, 34.2)
  assert.ok(session.act(1, { type: "play", version: session.view(1).version }))
  assert.equal(session.view(1).position, 0)
})

test("seeking to the end during setup cannot bypass readiness or award popcorn before play", () => {
  const items: string[] = []
  const session = movieSession({ ...options, earn: kind => items.push(kind) })
  assert.ok(session.act(1, { type: "seek", seconds: 21600, version: 0 }))
  assert.equal(session.view(0).phase, "setup")
  assert.ok(!session.act(1, { type: "play", version: 1 }))
  assert.ok(session.act(0, { type: "ready", duration: 20, version: 1 }))
  assert.ok(session.act(1, { type: "ready", duration: null, version: 1 }))
  session.tick!(2.5)
  assert.ok(session.act(1, { type: "react", label: "Love it", version: 2 }))
  assert.deepEqual(items, [])
  session.tick!(0.75)
  assert.equal(session.view(1).position, 0.25)
  assert.deepEqual(items, ["popcorn"])
})

test("resume, disconnect and switching to one phone preserve time and require fresh consent", () => {
  const session = movieSession(options)
  const start = { type: "ready", duration: null, version: 0 }
  assert.ok(session.act(1, start))
  assert.ok(session.act(1, { type: "cancel", version: 0 }))
  assert.ok(session.act(0, start))
  assert.ok(session.act(1, start))
  session.tick!(3)
  assert.ok(session.act(1, { type: "seek", version: session.view(1).version, seconds: 1297 }))
  const command = { type: "react", label: "Love it", version: session.view(1).version }
  assert.ok(session.act(1, command))
  assert.equal(session.view(0).response?.label, "Love it")
  session.pause!()
  assert.equal(session.view(0).phase, "setup")
  assert.deepEqual(session.view(0).ready, [false, false])
  assert.equal(session.view(0).response, undefined)
  assert.ok(!session.act(1, command))
  session.share!()
  const solo = { ...start, version: session.view("shared").version }
  assert.ok(!session.act(1, solo))
  assert.ok(session.act("shared", solo))
  assert.equal(session.view("shared").countdown, 3)
  assert.equal(session.view("shared").position, 1297)
})

for (const elapsed of [2, 70]) {
  test("inviting again at " + elapsed + "s freezes the TV clock until a fresh cue", () => {
    const session = movieSession(options)
    const ready = { type: "ready", version: 0, duration: null }
    assert.ok(session.act(0, ready))
    assert.ok(session.act(1, ready))
    session.tick!(elapsed)
    assert.equal(session.needsBothPhones!(), false)
    session.pause!("disconnect")
    assert.equal(session.backgroundClock!(), true)
    session.pause!("reinvite")
    const cue = session.view(0)
    assert.equal(cue.phase, "paused")
    assert.equal(cue.position, Math.max(0, elapsed - 3))
    assert.equal(session.tick!(90), false)
    assert.deepEqual(session.view(1), cue)
    assert.ok(session.act(1, { type: "play", version: cue.version }))
    assert.equal(session.view(0).countdown, 3)
  })
}

test("a disconnected player must confirm local media again before a restart", () => {
  const session = movieSession(options)
  assert.ok(session.act(0, { type: "ready", version: 0, duration: null }))
  assert.ok(session.act(1, { type: "ready", version: 0, duration: 80 }))
  session.tick!(20)
  assert.equal(session.needsBothPhones!(), true)
  session.pause!("disconnect")
  assert.equal(session.view(0).position, 17)
  assert.equal(session.view(0).phase, "setup")
  assert.deepEqual(session.view(1).ready, [false, false])
  assert.equal(session.tick!(60), false)
})

test("rejects malformed commands, validates the timeline and accepts a user-entered timecode", () => {
  const session = movieSession({ ...options, mode: "shared" })
  for (const n of [-1, 99999999, NaN, Infinity, false, "8", [], {}]) {
    assert.ok(!session.act("shared", { type: "seek", version: 0, seconds: n }))
    assert.ok(!session.act("shared", { type: "ready", version: 0, duration: n }))
  }
  assert.ok(!session.act("shared", { type: "react", version: 0, label: "arbitrary" }))
  for (const value of ["6:00:01", "4:79", "5:5", "", "1:02:03:04", "-1:20"]) assert.equal(parseTime(value), undefined)
  assert.equal(parseTime("4:02"), 242)
  assert.equal(parseTime("02:00:01"), 7201)
  assert.equal(timecode(7201.1), "02:00:01")
  assert.equal(parseTime(timecode(21600)), 21600)
})
