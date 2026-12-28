import test from "node:test"
import assert from "node:assert/strict"
import { quizSession } from "../src/nights/quiz.ts"
import quick from "../../Sources/DateGame/Decks/quick.json" with { type: "json" }
import snack from "../../Sources/DateGame/Decks/snack.json" with { type: "json" }
import type { GameOptions } from "../src/game.ts"

const options: GameOptions = { mode: "paired", names: ["Sam", "Alex"], seed: 6, saved: null, save() {} }

test("Silly Five holds both answers until four picks land and scores only once", () => {
  const earned: string[] = []
  const game = quizSession({ ...options, earn: kind => earned.push(kind) })
  for (let i = 1; i <= 5; i++) {
    const { token, kind } = game.view(0)
    const vote = kind === "vote"
    const lock = { type: "lock", pick: 1, prediction: 1, token }
    if (!vote) assert.equal(game.act(0, { ...lock, prediction: -1 }), false)
    const before = game.view(1)
    assert.equal(game.act(0, lock), true)
    assert.deepEqual(game.view(1), before)
    assert.equal(game.view(0).phase, "next")
    assert.equal(game.act(0, lock), false)
    assert.equal(game.act(1, lock), true)
    assert.equal(game.act(1, lock), false)
    assert.equal(game.view(0).phase, "reveal")
    assert.deepEqual(game.view(0).scores, [i, i])
    assert.deepEqual(earned, [])
    const next = { type: "next", token: game.view(0).token }
    assert.equal(game.act(1, next), true)
    assert.equal(game.act(0, next), false)
  }
  assert.equal(game.view(1).phase, "finish")
  assert.deepEqual(earned, ["heart"])
})

for (const deck of [quick, snack]) {
  test(deck.title + " never repeats on a six-turn rematch, hides commitments and only spends legal doubles", () => {
    const game = quizSession({ ...options, earn: () => assert.fail("Only Silly Five earns the heart") }, deck)
    const seen = new Set<string>()
    for (let replay=0; replay<2; replay++) {
      for (let i=0; i<6; i++) {
        const { lead, token, card } = game.view(0)
        const guesser = lead === 1 ? 0 : 1
        assert.ok(card && !seen.has(card.id))
        seen.add(card.id)
        const action = { type: "lock", token, pick: 2, double: true }
        assert.equal(game.act(lead, action), false)
        assert.equal(game.act(guesser, { ...action, double: i < 2 }), true)
        assert.equal(game.view(lead).revealed, undefined)
        assert.equal(game.act(lead, { ...action, double: false }), true)
        assert.equal(game.act(1, { type: "next", token: game.view(1).token }), true)
        if (deck.mission && i === 2) {
          assert.equal(game.view(1).phase,"mission")
          for(const phase of ["hunt","votes"]) {
            const next = { type: "next", token: game.view(0).token }
            if (phase === "votes") {
              assert.ok(game.act(1, { type: "timer", token: next.token }))
              assert.ok(!game.act(0, { type: "timer", token: next.token }))
              assert.equal(game.view(0).remaining, 300)
              game.tick!(60)
              assert.equal(game.view(1).remaining, 240)
              assert.ok(game.act(1, next))
              assert.ok(!game.act(1, next))
              assert.deepEqual(game.view(0).back, [false, true])
            }
            assert.ok(game.act(0, next))
            assert.equal(game.view(1).phase,phase)
          }
          const choose = { type: "lock", token: game.view(0).token, pick: 0 }
          assert.ok(game.act(1, choose))
          assert.equal(game.view(0).revealed, undefined)
          assert.ok(game.act(0, choose))
          assert.equal(game.view(0).badge, deck.mission.badge)
          assert.ok(game.act(0,{ type:"next", token: game.view(0).token }))
        }
      }
      assert.deepEqual(game.view(1).scores, [4, 4])
      assert.ok(game.act(0, { type:"again", token: game.view(0).token }))
      assert.equal(game.view(1).lead,replay === 0 ? 1 : 0)
    }
  })
}

test("Fallback retires private entries. No handoff or skipped card exposes a decision.", () => {
  const game = quizSession(options)
  assert.ok(game.act(0,{ type:"lock", pick:3, prediction:0, token: 0 }))
  game.share?.()
  function send(type:string) {
    assert.ok(game.act("shared",{ type, pick:1,prediction:2,token: game.view("shared").token }))
  }
  for(let i=0; i<2; i++) {
    assert.equal(game.view("shared").phase, "handoff")
    assert.equal(game.view("shared").replayPrivateTurn, i === 0)
    assert.equal(game.view("shared").card, undefined)
    send("ready")
    send("lock")
  }
  assert.equal(game.view("shared").phase,"looking")
  assert.equal(game.view("shared").revealed,undefined)
  send("skip")
  assert.equal(game.view("shared").turn,1)
  assert.deepEqual(game.view("shared").scores,[0,0])
})
