import assert from "node:assert/strict"
import test, {type TestContext} from "node:test"
import {Device,Offline} from "./device.ts"
import {challengeLifetime} from "../life/api.ts"

function native(t:TestContext, wait:number):Device {
  t.mock.timers.enable({apis:["setTimeout"]})
  const bridge={
    postMessage({deleting}:{deleting?:boolean}){
      const response=deleting ? {proof:"proof",authorizationCode:"example"} : "proof"
      return new Promise(resolve=>setTimeout(()=>resolve(response),wait))
    },
  }
  const old=Object.getOwnPropertyDescriptor(globalThis,"window")
  Object.defineProperty(globalThis,"window",{configurable:true,value:{webkit:{messageHandlers:{snoodle:bridge}}}})
  t.after(()=>{
    if (old) Object.defineProperty(globalThis,"window",old)
    else Reflect.deleteProperty(globalThis,"window")
  })
  const device=new Device()
  device.apple=true
  device.origin="https://play.example.test"
  return device
}

test("both Apple prompts can remain open for more than 35 seconds",async t=>{
  const device=native(t,45_000)
  const login=device.appleProof("fixture")
  t.mock.timers.tick(45_000)
  assert.equal(await login,"proof")
  const deletion=device.confirmAppleDeletion("fixture")
  t.mock.timers.tick(45_000)
  assert.deepEqual(await deletion,{proof:"proof",authorizationCode:"example"})
})

test("ordinary requests fail promptly, a stuck Apple prompt still has an upper bound",async t=>{
  const device=native(t,challengeLifetime+1)
  const sync=assert.rejects(device.api("sync",{}),Offline)
  t.mock.timers.tick(35_000)
  await sync
  const signIn=assert.rejects(device.appleProof("fixture"),/didn’t finish/)
  t.mock.timers.tick(challengeLifetime)
  await signIn
})
