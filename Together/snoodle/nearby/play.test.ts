import assert from "node:assert/strict"
import test from "node:test"
import {Guest,Host,type Board} from "./play.ts"
import {frames,Reader} from "./frames.ts"

function pair(){
  const shown:Board[]=[]
  const notices:string[]=[]
  const responses:Record<string,unknown>[]=[]
  const questions:Record<string,unknown>[]=[]
  const hostReader=new Reader(1),guestReader=new Reader(0)
  const options={toast:(text:string)=>notices.push(text),render:(view:Board)=>{shown[view.seat]=view}}
  const host=new Host({...options,name:"Elio",send:value=>{
    for(const part of frames(0,value)){
      const packet=guestReader.read(part)
      if(packet)responses.push(packet)
    }
  }},"bloom")
  const guest=new Guest({...options,name:"Bo",send:value=>{
    for(const part of frames(1,value)){
      const packet=hostReader.read(part)
      if(packet)questions.push(packet)
    }
  }})
  function pump(){
    let budget=16
    while(responses.length || questions.length){
      assert.ok(--budget>0,"protocol should become idle")
      if(responses.length)guest.receive(responses.shift()!)
      if(questions.length)host.receive(questions.shift()!)
    }
  }
  guest.receive({type:"ready"})
  pump()
  return {host,guest,shown,responses,questions,pump,notices}
}
const lock=(value:string)=>({game:"plot",type:"lock",round:0,revision:null,change:"first",value})

test("the guest sees only their own seat and receives the verdict through a concurrent poll",async()=>{
  const {shown,host,guest,questions,responses,notices,pump}=pair()
  assert.equal(guest.start,"bloom")
  assert.deepEqual(shown.map(s=>s.seat),[0,1])
  assert.deepEqual(shown[1].names,["Elio","Bo"])
  const seen=shown[1]
  guest.receive({type:"changed"})
  host.receive(questions.shift()!)
  assert.equal(responses[0].board,undefined)
  assert.ok(await host.move(lock("Our secret")))
  pump()
  assert.notEqual(shown[1],seen)
  assert.ok(!JSON.stringify(shown[1]).includes("Our secret"))
  const committed=guest.move(lock("The cat knows"))
  pump()
  assert.ok(await committed)
  assert.deepEqual(shown[0].view.plot.reveal,["Our secret","The cat knows"])
  assert.deepEqual(shown[1].view.plot.reveal,shown[0].view.plot.reveal)
  assert.deepEqual(notices,[])
})

test("a dropped reply can be replayed without refusing a valid move or granting extra hearts",async()=>{
  const {host,guest,shown,notices,questions,responses,pump}=pair()
  const start=shown[0].hearts
  await host.move(lock("We finished"))
  pump()
  const saved=guest.move(lock("under the stars"))
  const replay=guest.move({game:"plot",round:0,type:"replay",want:true})
  host.receive(questions.shift()!)
  const late=responses.shift()!
  guest.disconnect()
  guest.receive({type:"ready"})
  guest.receive(late)
  pump()
  assert.ok(await saved)
  assert.ok(await replay)
  assert.deepEqual(notices,[])
  for(const board of shown){
    assert.equal(board.hearts,start+5)
    assert.deepEqual(board.view.plot.again,[false,true])
  }
})

test("a rejected guest turn releases the next one and closing settles queued moves",async()=>{
  const {guest,shown,pump,notices}=pair()
  const invalid=guest.move({area:"name",action:"Not allowed"})
  const saved=guest.move(lock("my words"))
  pump()
  assert.equal(await invalid,false)
  assert.equal(await saved,true)
  assert.equal(shown[1].view.plot.mine,"my words")
  assert.equal(shown[0].view.plot.mine,null)
  assert.equal(notices.length,1)
  const waiting=guest.move(lock("Never sent"))
  guest.close()
  assert.equal(await waiting,false)
})

test("a delayed draft can cross a disconnect and a second edit can arrive before the first reply",async()=>{
  const {guest,shown,questions,notices,pump}=pair()
  guest.disconnect()
  const pending=guest.move({...lock("While away"),type:"draft"})
  assert.equal(questions.length,0)
  guest.receive({type:"ready"})
  const next=guest.move({...lock("Back again"),type:"draft",revision:"first",change:"second"})
  pump()
  assert.deepEqual(await Promise.all([pending,next]),[true,true])
  assert.equal(shown[1].view.plot.mine,"Back again")
  assert.ok(!JSON.stringify(shown[0]).includes("Back again"))
  assert.deepEqual(notices,[])
})

test("a slow round trip eventually receives the guest board without sending the move twice",async t=>{
  t.mock.timers.enable({apis:["Date"],now:1_800_000_000_000})
  const {host,guest,shown,responses,questions,notices}=pair()
  guest.disconnect()
  guest.receive({type:"ready"})
  const saved=guest.move(lock("At the lake"))
  // For each 1800ms trip the client checks the timeout before the reply arrives.
  for(let i=0;i<5 && questions.length;i++){
    host.receive(questions.shift()!)
    t.mock.timers.tick(1800)
    guest.tick()
    guest.receive(responses.shift()!)
  }
  assert.equal(questions.length,0)
  assert.ok(await saved)
  assert.equal(shown[1].view.plot.mine,"At the lake")
  assert.deepEqual(notices,[])
})
