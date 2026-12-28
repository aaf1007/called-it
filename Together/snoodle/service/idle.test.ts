import test from "node:test"
import assert from "node:assert/strict"
import {Database,token} from "./database.ts"
import {apartments} from "./apartments.ts"
import {engine} from "../library.ts"
import {type State as Games} from "../games/server.ts"
import {type State as Dates} from "../dates/server.ts"
import {type State as Doodle} from "../doodle/server.ts"
import {dayAt} from "../life/setup.ts"

const setup={name:"Jo",character:0,sofa:"peach",zone:"America/New_York",surprise:null,pick:null} as const

test("idle checks avoid parsing the album but still catch a new day, partner changes and loss of access",t=>{
  const start=Date.parse("2026-03-09T03:59:00Z")
  const db=new Database(":memory:")
  t.after(()=>db.close())
  const state=engine.create(setup,"Fay","paired",start)
  const home=db.open(state,"a","b")
  const first=apartments(db,engine)
  const second=apartments(db,engine)
  const load=t.mock.method(db,"load")
  const request={home,parts:{},revision:first.request("a",{parts:{}},start).apartment!.revision}
  for (let i=1;i<=300;i++) {
    const r=first.request(i%2?"a":"b",request,start+i*175)
    assert.equal(r.apartment!.screen,undefined)
  }
  assert.equal(load.mock.callCount(),1)
  const changed=first.request("a",request,start+60_000).apartment!
  assert.equal(changed.screen!.day,"2026-03-09")
  request.revision=changed.revision
  second.request("b",{id:token(),command:{type:"consent",home,value:true}},start+61_000)
  const consent=first.request("a",request,start+62_000).apartment!
  assert.equal(consent.canHelp,true)
  assert.equal(consent.screen,undefined)
  second.request("b",{id:token(),command:{type:"act",home,command:{area:"name",action:"River"}}},start+63_000)
  const update=first.request("a",request,start+64_000).apartment!
  assert.equal(update.screen!.names[1],"River")
  request.revision=update.revision
  second.request("b",{id:token(),command:{type:"unlink",home}},start+65_000)
  assert.equal(first.request("a",request,start+66_000).apartment,undefined)
})

test("the race wakes at readiness, countdown, last letter and scoring deadlines", t=>{
  const db=new Database(":memory:")
  t.after(()=>db.close())
  const now=Date.parse("2026-09-07T12:00:00Z")
  const state=engine.create(setup,"Fay","paired",now)
  const home=db.open(state,"a","b")
  const rooms=apartments(db,engine)
  const query={home,parts:{},revision:1}
  const ready=(uid:string,at:number)=>{
    const action={game:"bloom",type:"ready",round:(state.features.games as Games).bloom.round,ready:true}
    query.revision=rooms.request(uid,{...query,id:token(),command:{type:"act",home,
      command:{area:"games",action}}},at).apartment!.revision
  }
  const game=()=> (db.load(home).state.features.games as Games).bloom
  const deadline=(at:number,phase:string)=>{
    assert.equal(rooms.request("a",query,at-1).apartment!.screen,undefined)
    const fresh=rooms.request("a",query,at).apartment!
    assert.ok(fresh.screen)
    assert.equal(game().phase,phase)
    query.revision=fresh.revision
  }
  ready("a",now)
  deadline(game().readyUntil,"ready")
  ready("a",now+60_000)
  ready("b",now+60_100)
  deadline(game().start,"live")
  deadline(game().end,"closing")
  deadline(game().end+1500,"over")
})

test("date offers and unfinished strokes can wake an idle apartment",()=>{
  const now=Date.parse("2026-12-01T18:00:00Z")
  const state=engine.create(setup,"Fay","paired",now)
  assert.equal(state.plan.day,dayAt(now,state.zone))
  assert.equal(engine.schedule(state).next,Infinity)
  const dates=state.features.dates as Dates
  const paper=state.features.doodle as Doodle
  dates.jar=[{offer:{at:now+5000},time:now+7000}] as Dates["jar"]
  assert.equal(engine.schedule(state).next,now+5000)
  paper.active[1]={until:now+1000} as NonNullable<Doodle["active"][1]>
  assert.equal(engine.schedule(state).next,now+1000)
})
