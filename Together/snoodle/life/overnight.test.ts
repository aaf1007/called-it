import assert from "node:assert/strict"
import test from "node:test"
import type {View as Apartment} from "../apartment/server.ts"
import {Refusal, type Seat} from "../core.ts"
import {engine} from "../library.ts"
import {apartments} from "../service/apartments.ts"
import {Database, token} from "../service/database.ts"
import type {Daily} from "./daily.ts"
import {homes, workingCopy, type Home} from "./home.ts"
import {shift} from "./setup.ts"

const start = Date.parse("2026-11-02T04:59:59Z") // last second of a 25-hour day in New York
const next = start + 1000
const setup = {name:"Fin",character:1,zone:"America/New_York",sofa:"mint",surprise:null,pick:null} as const
const plain = homes({})
const sendTo = (h: Home, now: number) => (seat: Seat,area: string,action: object) =>
  plain.apply(h,seat,{area,action},now)

function finishMix({day,index,game}: Pick<Daily,"day" | "index" | "game">, send: ReturnType<typeof sendTo>) {
  for (const seat of [0,1] as const) {
    send(seat,"daily",{type:"answer",day,index,pick:seat,guess:seat + 2})
    send(seat,"daily",{type:"vote",day,index:game,pick:seat})
    send(seat,"mail",{type:"write",item:{kind:"note",text:"Private letter"}})
  }
}

test("idle midnight saves only completed picks, and only my prediction and receipt reach my screen", () => {
  const h = plain.create(setup,"Kai","paired",start)
  const send = sendTo(h,start)
  const {day} = h.plan
  send(0,"daily",{type:"answer",day,index:0,pick:0,guess:3})
  send(1,"daily",{type:"vote",day,index:0,pick:0})
  assert.throws(() => send(0,"daily",{type:"seen",day,kind:"question"}),Refusal)
  send(1,"daily",{type:"answer",day,index:0,pick:2,guess:1})
  send(1,"daily",{type:"seen",day,kind:"question"})
  const clock = plain.schedule(h)
  assert.ok(!plain.due(clock,start))
  assert.ok(plain.due(clock,next))
  assert.ok(plain.tick(h,next))
  assert.ok(!plain.tick(h,next))
  assert.ok(!plain.due(plain.schedule(h),next))
  const read = (seat: Seat) => plain.project(h,seat,next).plan
  assert.deepEqual(read(0).previous,[{kind:"question",day,index:0,mine:0,theirs:2,guess:3,seen:false}])
  assert.deepEqual(read(1).previous,[{kind:"question",day,index:0,mine:2,theirs:0,guess:1,seen:true}])
  assert.doesNotMatch(JSON.stringify(read(0)),/history|answers|picks|guesses|choices/)
  assert.equal(read(0).theirPick,null)
  assert.equal(read(1).pick,0)
  assert.deepEqual(read(0).done,[])
  const act = sendTo(h,next)
  const wrong = [
    {type:"seen",kind:"quick",day}, {type:"seen",kind:"note",day}, {type:"seen",kind:"question",day:"2099-01-01"},
    {type:"chest",day}, {type:"vote",day,pick:0,index:0}, {type:"answer",day,pick:1,guess:1,index:0},
  ]
  for (const action of wrong) assert.throws(() => act(0,"daily",action),Refusal)
  for (const seat of [0,1] as const) act(seat,"daily",{type:"answer",day:h.plan.day,index:1,pick:1,guess:0})
  const other = read(1)
  const copy = workingCopy(h)
  sendTo(copy,next)(0,"daily",{type:"seen",day,kind:"question"})
  assert.partialDeepStrictEqual(read(0).previous[0],{seen:false})
  for (let i=0;i<2;i++) act(0,"daily",{type:"seen",day,kind:"question"})
  assert.deepEqual(read(1),other)
  assert.partialDeepStrictEqual(read(0).previous[0],{seen:true})
  assert.deepEqual(read(0).seen,[])
  assert.equal(h.shelf.hearts,30)
})

test("a schema-one save rolls once even after a long absence and keeps an old streak before trimming dates", () => {
  const h = plain.create(setup,"Kai","local",start)
  finishMix(h.plan,sendTo(h,start))
  const {day} = h.plan
  h.plan.active = Array.from({length:42},(_,i) => shift(day,-i))
  const legacy = JSON.parse(JSON.stringify(h, (key,value) =>
    ["history","seen","streak"].includes(key) ? undefined : value)) as Home
  legacy.schema = 1
  assert.ok(plain.tick(legacy,next))
  assert.equal(legacy.plan.streak,42)
  assert.equal(legacy.plan.active.length,7)
  const later = Date.parse("2027-06-03T14:00:00Z")
  assert.ok(plain.tick(legacy,later))
  assert.ok(!plain.tick(legacy,later))
  const screen = plain.project(legacy,0,later)
  assert.equal(screen.plan.streak,0)
  assert.deepEqual(screen.plan.previous.map(item => [item.kind,item.day]),[
    ["question",day],["quick",day],["chest",day],
  ])
  for (const seat of [1,0] as const) sendTo(legacy,later)(seat,"daily",{type:"chest",day})
  assert.deepEqual(legacy.plan.wardrobe,[0,1])
  assert.equal(legacy.plan.opened,false)
  assert.equal(legacy.shelf.hearts,35)
})

test("a long run bounds recent turns and receipts without losing any earned chest or shortening the streak", () => {
  const h = plain.create(setup,"Kai","paired",start)
  const days = 45
  let now = start
  for (let i=0;i<days;i++) {
    finishMix(h.plan,sendTo(h,now))
    now = next + i * 86_400_000
    plain.tick(h,now)
  }
  const {plan} = plain.project(h,0,now)
  assert.equal(plan.streak,days)
  assert.equal(plan.active.length,7)
  assert.equal(plan.previous.length,22)
  assert.equal(h.shelf.credits.length,0)
  const chests = plan.previous.filter(item => item.kind === "chest")
  assert.equal(chests.length,8)
  assert.equal(chests.at(-1)!.count,days - 7)
  const claim = sendTo(h,now)
  assert.throws(() => claim(1,"daily",{type:"chest",day:chests.at(-1)!.day,count:days}),Refusal)
  for (const {day,count} of chests.reverse()) {
    for (const seat of [0,1] as const) claim(seat,"daily",{type:"chest",day,count})
  }
  assert.deepEqual(h.plan.wardrobe,[0,1])
  assert.equal(h.shelf.hearts,20 + days * 15 + (days - 1) * 5)
  assert.deepEqual(h.plan.done,[])
  assert.equal(h.plan.opened,false)
  finishMix(h.plan,claim)
  for (const seat of [1,0] as const) claim(seat,"daily",{type:"chest",day:h.plan.day})
  assert.equal(h.plan.reward,"hearts")
  assert.equal(h.shelf.hearts,20 + days * 15 + (days - 1) * 5 + 20)
})

for (const reward of ["daisy","hearts","legacy daisy"]) {
  test("assisted recovery keeps furniture and payment once, clearing old answers and a " + reward + " receipt", t => {
    const db = new Database(":memory:")
    t.after(() => db.close())
    const rooms = apartments(db,engine)
    const old = engine.create(setup,"Former","paired",start)
    finishMix(old.plan,sendTo(old,start))
    const yesterday = old.plan.day
    if (reward === "hearts") sendTo(old,start)(0,"daily",{type:"chest",day:yesterday})
    engine.tick(old,next)
    finishMix(old.plan,sendTo(old,next))
    const {day} = old.plan
    sendTo(old,next)(1,"daily",{type:"chest",day})
    assert.equal(old.plan.reward,reward === "hearts" ? "hearts" : "daisy")
    const balance = old.shelf.hearts
    if (reward === "legacy daisy") {
      old.schema = 1
      old.shelf.credits = old.shelf.credits.filter(key => !key.startsWith("chest/"))
    }
    const home = db.open(old,"helper","former")
    const request = (uid: string,command?: object) => rooms.request(uid,{id:token(),command},next)
    request("former",{type:"consent",home,value:true})
    const {key,id} = request("helper",{type:"help",home}).invitation!
    const {knock} = request("new",{type:"request",key,name:"River"}).invitation!
    request("helper",{type:"approve",id,knock})
    const fresh = request("new",{type:"confirm",id,knock}).apartment!
    assert.notEqual(fresh.id,home)
    assert.equal(request("former").apartment,undefined)
    assert.throws(() => request("helper",{type:"act",home,command:{area:"daily",action:{type:"chest",day}}}),Refusal)
    const send = (seat: Seat,area: string,action: object) => {
      request(seat ? "new" : "helper",{type:"act",home:fresh.id,command:{area,action}})
    }
    assert.throws(() => send(1,"daily",{type:"chest",day:yesterday}),Refusal)
    assert.throws(() => send(1,"daily",{type:"chest",day}),Refusal)
    for (const uid of ["helper","new"]) {
      const screen = request(uid).apartment!.screen!
      assert.equal((screen.features.apartment as Apartment).room.sofa,1)
      assert.doesNotMatch(JSON.stringify(screen),/Former|Private letter|picked|Where should we sneak/)
      assert.equal(screen.hearts,balance)
      assert.deepEqual(screen.plan.wardrobe,[0,1])
      assert.deepEqual(screen.plan.previous,[])
      assert.deepEqual(screen.plan.active,[])
      assert.equal(screen.plan.pick,null)
      assert.equal(screen.plan.answer,null)
      assert.deepEqual(screen.memories,[])
      assert.deepEqual(screen.inbox.letters,[])
    }
    finishMix(fresh.screen!.plan,send)
    for (const seat of [0,1] as const) send(seat,"daily",{type:"chest",day})
    const replay = request("new").apartment!.screen!
    assert.equal(replay.hearts,balance)
    assert.equal(replay.plan.opened,true)
    assert.equal(replay.plan.reward,undefined)
  })
}
