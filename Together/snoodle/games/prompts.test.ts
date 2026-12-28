import assert from "node:assert/strict"
import test from "node:test"
import { combineStory, dials, episodes, perks } from "./prompts.ts"
import { first, fresh } from "./rounds.ts"
import { room } from "./round-fixture.ts"

test("a custom ending uses the bridge only once and keeps its punctuation", () => {
  assert.equal(combineStory(0, "The cake exploded.", "and then we ran home!"),
    "We ran out of the wedding because the cake exploded, and then we ran home!")
  assert.equal(combineStory(3, "Mia won!", "So naturally, I got a hat"),
    "We went viral because Mia won, so naturally I got a hat.")
  assert.equal(combineStory(1, "our cover slipped…", "Sam found us?"),
    "The mission failed because our cover slipped, so Sam found us?")
})

test("every pair of suggested clauses makes a complete story", () => {
  for (const [index, [, opening, instruction, starts, ends, link]] of episodes.entries()) {
    assert.ok(instruction.includes(link + "…"))
    for (const start of starts) {
      for (const end of ends) {
        assert.equal(combineStory(index,start,end), opening.slice(0,-1) + " " + start + ", " + link + " " + end + ".")
      }
    }
  }
})

for (const [id, cards] of [["plot",episodes],["radar",dials],["auction",perks]] as const) {
  test(id + " rotates all prompts before repeating and the returning lead alternates", () => {
    for (const opener of cards.keys()) {
      const leads = new Set<string>()
      let game = fresh(id)
      assert.equal(game.prompt,0)
      game.prompt = opener
      for (let i=0; i<cards.length*2; i++) {
        assert.equal(game.prompt, (opener+i)%cards.length)
        leads.add(game.prompt+"/"+first(game.round))
        game=fresh(id,game)
      }
      assert.equal(leads.size,cards.length*2)
    }
  })
}

test("a draft from before the deck grew keeps its original question through the shared reveal", () => {
  const r=room()
  const old=r.state()
  for (const id of ["plot","radar","auction"] as const) {
    old[id].round=8
    Reflect.deleteProperty(old[id],"prompt")
  }
  assert.equal(r.tick(),true)
  assert.equal(r.tick(),false)
  assert.equal(r.read(0).view.plot.prompt,0)
  assert.equal(r.read(1).view.radar.prompt,2)
  assert.equal(r.read(0).view.auction.prompt,0)
  r.send(0,"plot","lock",{value:"The cake exploded."})
  r.send(1,"plot","lock",{value:"And then we ran!"})
  for (const seat of [0,1] as const) {
    assert.equal(r.read(seat).memories[0].text,"We ran out of the wedding because the cake exploded, and then we ran!")
  }
})
