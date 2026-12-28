import test from "node:test"
import assert from "node:assert/strict"
import {createLocalJWKSet, exportJWK, generateKeyPair, SignJWT} from "jose"
import {Refusal} from "../core.ts"
import {Database} from "./database.ts"
import {apple, identity, SignedOut} from "./identity.ts"

test("one-time codes are address-bound, expire, have a retry limit and never echo in production",async t => {
  const db = new Database(":memory:")
  t.after(() => db.close())
  let now = 1000
  const deliveries: Record<string,string> = {}
  const auth = identity(db,{send:async (email,code) => {deliveries[email] = code}},() => now)
  const email = "r@example.test"
  const start = () => auth.start({method:"email",email})
  const first = await start()
  assert.ok(!("testCode" in first))
  const proof = deliveries[email]
  const {session} = await auth.verify({key:first.key,proof})
  await assert.rejects(auth.verify({key:first.key,proof}),Refusal)
  const user = auth.authorized(session)
  const next = await auth.start({method:"email",email:email.toUpperCase()})
  const login = await auth.verify({key:next.key,proof:deliveries[email]})
  assert.equal(auth.authorized(login.session),user)
  auth.signOut(session)
  assert.throws(() => auth.authorized(session),SignedOut)
  assert.equal(auth.authorized(login.session),user)
  const retry = await start()
  for (let n=0; n<5; n++) await assert.rejects(auth.verify({key:retry.key,proof:"wrong"}),Refusal)
  await assert.rejects(auth.verify({key:retry.key,proof:deliveries[email]}),Refusal)
  const expired = await start()
  now += 600_000
  await assert.rejects(auth.verify({key:expired.key,proof:deliveries[email]}),Refusal)
  now += 90*86_400_000
  assert.throws(() => auth.authorized(login.session),SignedOut)
  await assert.rejects(auth.start({method:"email",email:"a@test.test,b@test.test"}),Refusal)
  for (let n=0;n<6;n++) await start()
  await assert.rejects(start(),/wait/)
})
test("undelivered and sandbox codes cannot sign in against a real address",async t => {
  const db = new Database(":memory:")
  t.after(() => db.close())
  const testOnly = identity(db,{sandbox:true})
  await assert.rejects(testOnly.start({method:"email",email:"a@example.com"}),/example.test/)
  const mail = identity(db,{send:async () => {throw new Error("simulated failure")}})
  await assert.rejects(mail.start({method:"email",email:"a@example.test"}),/couldn’t be sent/)
  assert.equal(db.get<{n:number}>("SELECT count(*) n FROM challenges")!.n,0)
})
test("Apple sessions require a verified token for this bundle and this one-time challenge", async t => {
  const db = new Database(":memory:")
  t.after(() => db.close())
  const {privateKey,publicKey} = await generateKeyPair("RS256")
  const verify = apple("ca.calledit.pilot",createLocalJWKSet({keys:[await exportJWK(publicKey)]}))
  const makeToken = async (nonce:string,aud="ca.calledit.pilot") => new SignJWT({nonce})
    .setProtectedHeader({alg:"RS256"}).setIssuer("https://appleid.apple.com").setAudience(aud)
    .setSubject("example").setIssuedAt().setExpirationTime("5 minutes").sign(privateKey)
  const auth = identity(db,{verify})
  const {key} = await auth.start({method:"apple"})
  await assert.rejects(auth.verify({key,proof:await makeToken("other")}),Refusal)
  await assert.rejects(auth.verify({key,proof:await makeToken(key,"example.invalid")}),Refusal)
  const proof = await makeToken(key)
  const attempts = await Promise.allSettled([auth.verify({key,proof}),auth.verify({key,proof})])
  assert.equal(attempts.filter(item => item.status === "fulfilled").length,1)
})

test("each address has its own daily code limit across many short windows",async t=>{
  const db = new Database(":memory:")
  t.after(()=>db.close())
  let now=0
  const auth=identity(db,{sandbox:true},()=>now)
  const request=()=>auth.start({method:"email",email:"rain@example.test"})
  for(let i=0;i<20;i++){
    const result=await request()
    assert.match(result.testCode!,/^\d{8}$/)
    now+=601_000
  }
  await assert.rejects(request(),/wait/)
  await auth.start({method:"email",email:"sun@example.test"})
  now+=86_400_000
  assert.ok((await request()).testCode)
})
