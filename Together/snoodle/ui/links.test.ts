import test from "node:test"
import assert from "node:assert/strict"
import {Refusal} from "../core.ts"
import {homes} from "../life/home.ts"
import {widgetLink} from "./links.ts"

test("widget taps target a fresh sealed delivery within the signed-in pairing",()=>{
  const engine=homes({})
  const h=engine.create({name:"Sam",character:0,sofa:"lilac",zone:"UTC",pick:null,surprise:null},"Mia","paired",0)
  const send=(action:object)=>engine.apply(h,0,{area:"mail",action},10)
  send({type:"write",item:{kind:"note",text:"A letter"}})
  send({type:"invite",game:"bloom"})
  send({type:"hug"})
  const go=(route:string,seat:0|1=1)=>widgetLink(new URL("snoodle://"+route),"house",engine.project(h,seat,15))
  const url="mail?home=house&id=mail-1"
  assert.deepEqual(go(url),{route:"notes",detail:"letter/mail-1"})
  assert.throws(()=>go(url,0),Refusal)
  assert.equal(go("game?home=house&id=play-2").route,"inbox")
  assert.equal(go("hug?home=house&id=hug-3").detail,"hug/hug-3")
  send({type:"invite",game:"shop"})
  engine.apply(h,1,{area:"mail",action:{type:"open",id:"mail-1"}},17)
  for(const path of [url,"game?home=house&id=play-2","hug?home=other","game?id=play-4","mail?id=mail-1"])
    assert.throws(()=>go(path),Refusal)
  assert.throws(()=>widgetLink(new URL("snoodle://"+url),"house"),Refusal)
})
