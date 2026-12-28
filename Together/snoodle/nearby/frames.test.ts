import {test} from "node:test"
import assert from "node:assert/strict"
import {frames,Reader} from "./frames.ts"

for(const sender of [0,1] as const) {
  test("nearby seat "+sender+" stays within both transport limits and preserves text across frame boundaries",()=>{
    const value={answer:"🌷é名".repeat(sender ? 6650:19800),nickname:'Sam "tea"'}
    const parts=frames(sender,value)
    assert.ok(parts.length>1)
    const reader=new Reader(sender)
    for(const [index,part] of parts.entries()){
      const wire=JSON.stringify({t:"data",data:part})
      assert.ok(Buffer.byteLength(wire)<(sender ? 4096:96*1024))
      const input=JSON.parse(wire)
      assert.deepEqual(reader.read(input.data),index===parts.length-1 ? value:undefined)
    }
    assert.throws(()=>frames(sender,{answer:value.answer.repeat(2)}))
  })
}

test("partial or invalid nearby turns never become actions",()=>{
  const two=frames(1,{draft:"z".repeat(3100)})
  const reader=new Reader(1)
  for(const input of [null,"",two[1],{...two[1],offset:-1},{offset:0,bytes:"wrong!",last:true},
    {offset:0,bytes:btoa("null"),last:true},{offset:0,bytes:btoa("}"),last:false},...Array(5).fill(two[0])])
    assert.equal(reader.read(input),undefined)
  const vote={vote:5}
  assert.deepEqual(reader.read(frames(1,vote)[0]),vote)
  assert.equal(reader.read(two[1]),undefined)
  assert.equal(reader.read(two[0]),undefined)
  reader.reset()
  assert.equal(reader.read(two[1]),undefined)
  assert.deepEqual(reader.read(frames(1,vote)[0]),vote)
})
