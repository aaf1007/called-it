import test from "node:test"
import assert from "node:assert/strict"
import {Refusal, type Seat} from "../core.ts"
import {daily,today,playDaily,countNotes,newDay} from "./daily.ts"
import {shelf} from "./shelf.ts"
import {postbox,mailAction} from "./mail.ts"

function setup() {
  const d = daily("2026-12-27",0)
  const s = shelf("2026-12-21")
  const box = postbox()
  return {d,s,
    play: (seat:Seat, type:string, params = {}) => playDaily(d,s,seat,["Fin","Kai"],
      {type,day:d.day,index:0,...params},1),
    mail: (seat:Seat,type:string, params = {}) => {
      mailAction(box,s,seat,{type,...params},1,d.day)
      countNotes(d,s,box)
    },
  }
}

test("the welcome pick carries overnight, and only the picked answer is revealed", () => {
  const {d,s,play} = setup()
  assert.ok(today(d,1).voted)
  assert.equal(today(d,1).theirPick,null)
  play(1,"answer",{pick:2,guess:1})
  assert.equal(today(d,0).theirAnswer,null)
  newDay(d,"2026-12-28")
  play(1,"vote",{pick:0})
  assert.equal(today(d,1).theirPick,0)
  play(0,"answer",{pick:3,guess:0})
  assert.equal(today(d,0).theirAnswer,2)
  assert.doesNotMatch(JSON.stringify(s.memories),/beach|cabin/)
  assert.equal(s.hearts,30)
  assert.equal(today(d,0).streak,1)
  assert.throws(() => play(1,"vote",{pick:1}),Refusal)
  newDay(d,"2026-12-29")
  assert.equal(today(d,1).index,1)
  assert.equal(today(d,1).pick,null)
  assert.throws(() => play(1,"answer",{pick:1,guess:3}),Refusal)
})

test("all three moments unlock Daisy and clothing purchases charge exactly once", () => {
  const {d,s,play,mail} = setup()
  assert.throws(() => play(0,"chest"),Refusal)
  assert.throws(() => play(0,"wear",{hat:1,who:1,cost:0}),Refusal)
  play(1,"vote",{pick:1})
  for (const seat of [0,1] as const) {
    play(seat,"answer",{pick:seat,guess:2})
    mail(seat,"write",{item:{kind:"note",text:"See you soon!"}})
  }
  play(1,"chest")
  play(0,"chest")
  assert.equal(today(d,0).reward,"daisy")
  assert.equal(s.hearts,35)
  assert.deepEqual(d.wardrobe,[0,1])
  play(1,"wear",{who:1,hat:1})
  assert.throws(() => play(1,"wear",{who:1,hat:3,cost:1}),Refusal)
  for (const who of [0,1]) play(1,"wear",{who,hat:3,cost:25})
  assert.deepEqual(d.looks,[3,3])
  assert.equal(s.hearts,10)
})

test("an opened chest remembers its prize through a reload and forgets it at midnight", () => {
  const {d,s,play} = setup()
  d.done = ["note","quick","question"]
  play(0,"chest")
  assert.equal(today(structuredClone(d),1).reward,"daisy")
  newDay(d,"2026-12-28")
  assert.equal(today(d,0).reward,undefined)
  d.done = ["note","quick","question"]
  play(1,"chest")
  play(0,"chest")
  assert.equal(today(structuredClone(d),0).reward,"hearts")
  assert.equal(s.hearts,25)
})

test("reading never earns a reward, and repeating yesterday’s heart cannot earn twice", () => {
  const {d,s,mail} = setup()
  mail(0,"write",{item:{kind:"gift",index:1}})
  const letter = {id:"mail-1"}
  mail(1,"open",letter)
  assert.equal(s.hearts,20)
  newDay(d,"2026-12-28")
  mail(1,"heart",letter)
  newDay(d,"2026-12-29")
  mail(1,"heart",letter)
  assert.equal(s.hearts,25)
  assert.equal(today(d,1).streak,1)
  newDay(d,"2026-12-30")
  assert.equal(today(d,1).streak,0)
})
