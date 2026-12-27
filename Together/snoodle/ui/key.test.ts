import assert from "node:assert/strict"
import test from "node:test"
import {randomBytes} from "node:crypto"
import sharp from "sharp"
import jsqr from "jsqr"
import {Refusal} from "../core.ts"
import {keyFromLink,qr} from "./key.ts"

test("invite QR decodes with its full private fragment, and only the configured origin is accepted",async () => {
  const key = randomBytes(32).toString("base64url")
  const origin = "https://play.example.test"
  const url = origin + "/invite#" + key
  const svg = qr(url)
  const pixels = await sharp(Buffer.from(svg),{density:900}).resize(452,452).flatten({background:"#fff"}).ensureAlpha().raw().toBuffer()
  assert.equal(jsqr(new Uint8ClampedArray(pixels),452,452)?.data,url)
  assert.equal(keyFromLink(url,origin),key)
  assert.equal(keyFromLink(" "+key+" ",origin),key)
  for (const input of [url+"junk",url.replace("play","other"),url.replace("invite","game"),url.slice(0,-1)])
    assert.throws(() => keyFromLink(input,origin),Refusal)
})
