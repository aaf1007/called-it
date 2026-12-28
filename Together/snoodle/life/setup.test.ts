import { test } from "node:test"
import assert from "node:assert/strict"
import { Refusal, safe } from "../core.ts"
import { dayAt, letter, monday, nickname, welcome } from "./setup.ts"

const draft = {
  name: " Lee ", character: 1, sofa: "mint", zone: "America/Vancouver", pick: 0,
  surprise: {item:{kind:"note", text:"Boba?"}, reveal:{method:"instant", spot:2, clue:"private"}},
}

test("the published welcome contains only the chosen delivery details", () => {
  const result = welcome(draft)
  assert.equal(result.name, "Lee")
  assert.equal(result.pick, 0)
  assert.deepEqual(result.surprise?.reveal, {method:"instant"})
  assert.deepEqual(result.surprise?.item, {kind:"note", title:"A love note", text:"Boba?"})
  assert.equal(welcome({...draft, pick:null, surprise:null}).surprise, null)
  assert.throws(() => welcome({...draft, zone:"Not/AZone"}), Refusal)
  assert.throws(() => welcome({...draft, pick:2}), Refusal)
  assert.throws(() => welcome({...draft, surprise:{...draft.surprise, reveal:{method:"clue", spot:0}}}), Refusal)
})
test("visual input is bounded and safe inside text, attributes and artwork", () => {
  assert.equal(safe(nickname('  A & <B> "C"  ')), "A &amp; &lt;B&gt; &quot;C&quot;")
  assert.throws(() => nickname(" \u202eevil"), Refusal)
  assert.throws(() => nickname("a".repeat(25)), Refusal)
  const line = {color:"#404acF", width:.025, points:[[0,1],[.99,.3]]}
  const picture = (drawing: unknown) => letter({kind:"doodle",drawing})
  assert.deepEqual(picture([line]).drawing, [line])
  for (const patch of [{color:"url()"}, {width:-1}, {points:[[2,0]]}, {points:Array(3201).fill([0,1])}]) {
    assert.throws(() => picture([{...line, ...patch}]),Refusal)
  }
})
test("a home has one calendar through daylight saving, weeks and year boundaries", () => {
  const zone = "America/Vancouver"
  assert.equal(dayAt(Date.parse("2026-03-09T06:59Z"),zone),"2026-03-08")
  assert.equal(dayAt(Date.parse("2026-03-09T07:00Z"),zone),"2026-03-09")
  assert.equal(monday("2027-01-03"),"2026-12-28")
  assert.equal(monday("2027-01-04"),"2027-01-04")
})
