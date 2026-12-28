import assert from "node:assert/strict"
import test from "node:test"
import {art, illustrations} from "../art.ts"
import {questions} from "../life/daily.ts"
import {fresh} from "./device.ts"
import {button, lineArt, row, scene} from "./design.ts"
test("the approved character and couch are visible in a solo room and every daily option has artwork", () => {
  assert.equal(Object.keys(illustrations()).length,43)
  const solo = scene({...fresh(),sofa:"lilac"},true)
  assert.match(solo,/#de8e47/)
  assert.match(solo,/#a497ec/)
  assert.doesNotMatch(scene(fresh(),false),/#de8e47/)
  for (const [, ...options] of questions) for (const [, illustration] of options) {
    assert.notEqual(art(illustration),art("missing"), illustration)
  }
})
test("controls, rows and pictures never parse a partner name or colour as markup", () => {
  const input = '"><img src=bad>'
  assert.doesNotMatch(button(input,"Go","ok",input) + row("profile","heart",input) +
    lineArt([{color:input,points:[[0,1]],width:.03}]),/<img/)
})
