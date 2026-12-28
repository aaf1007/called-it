import assert from "node:assert/strict"
import test from "node:test"
import {fileURLToPath} from "node:url"
import {createLocalJWKSet, exportJWK, generateKeyPair, jwtVerify, SignJWT, type JWTPayload} from "jose"
import {Refusal} from "../core.ts"
import {appleCredentials, appleRevocation} from "./apple-revoke.ts"
import {apple} from "./identity.ts"

const issuer = "https://appleid.apple.com"
const bundleId = "test.example.snoodle"
const teamId = "TEAM123456"
const keyId = "SIGN123456"
const code = "fixture+single/use=code&test"
const subject = "fixture-subject"
const nonce = "fixture-challenge"
const client = await generateKeyPair("ES256")
const provider = await generateKeyPair("RS256")
const verify = apple(bundleId,createLocalJWKSet({keys:[await exportJWK(provider.publicKey)]}))

function idToken(claims: JWTPayload = {}, signingKey = provider.privateKey) {
  const now = Math.floor(Date.now()/1000)
  return new SignJWT({iss:issuer,aud:bundleId,sub:subject,nonce,iat:now,exp:now+300,...claims})
    .setProtectedHeader({alg:"RS256"}).sign(signingKey)
}

function fixture(...responses: (Response | Error)[]) {
  const requests: Request[] = []
  const revoke = appleRevocation({
    bundleId,teamId,keyId,privateKey:client.privateKey,verify,
    fetch:async (input,init) => {
      requests.push(new Request(input,init))
      const next = responses.shift()
      if (!next || next instanceof Error) throw next ?? new Error("Unexpected provider request")
      return next
    },
  })
  return {requests,revoke:() => revoke(code,subject,nonce)}
}

test("native code exchange signs a short-lived Apple client secret and revokes only the refresh token",async () => {
  const response = Response.json({id_token:await idToken(),refresh_token:"refresh+&=",access_token:"access"})
  const {requests,revoke} = fixture(response,new Response(null,{status:200}))
  assert.equal(await revoke(),undefined)
  assert.deepEqual(requests.map(r => r.url),[issuer + "/auth/token",issuer + "/auth/revoke"])
  for (const request of requests) {
    assert.equal(request.method,"POST")
    assert.equal(request.redirect,"error")
    assert.equal(request.headers.get("content-type"),"application/x-www-form-urlencoded")
  }
  const exchange = Object.fromEntries(new URLSearchParams(await requests[0].text()))
  const secret = exchange.client_secret
  const {payload,protectedHeader} = await jwtVerify(secret,client.publicKey,{
    algorithms:["ES256"],issuer:teamId,subject:bundleId,audience:issuer,requiredClaims:["iat","exp"],
  })
  assert.equal(protectedHeader.kid,keyId)
  assert.equal(payload.exp! - payload.iat!,300)
  assert.deepEqual(exchange,{client_id:bundleId,client_secret:secret,code,grant_type:"authorization_code"})
  const revocation = Object.fromEntries(new URLSearchParams(await requests[1].text()))
  assert.deepEqual(revocation,{client_id:bundleId,client_secret:secret,token:"refresh+&=",token_type_hint:"refresh_token"})
})

test("a verified exchange with only an access token uses the matching hint",async () => {
  const {requests,revoke} = fixture(Response.json({id_token:await idToken(),access_token:"access"}),new Response())
  await revoke()
  const form = new URLSearchParams(await requests[1].text())
  assert.equal(form.get("token"),"access")
  assert.equal(form.get("token_type_hint"),"access_token")
})

for (const [reason,claims] of Object.entries({
  "wrong issuer":{iss:"https://example.test"},
  "another bundle":{aud:"test.example.other"},
  "another account":{sub:"another-subject"},
  "another challenge":{nonce:"different"},
  "no nonce":{nonce:undefined},
  "expired token":{exp:1},
  "old token":{iat:1},
})) {
  test("no revocation for an exchanged identity with " + reason,async () => {
    const {requests,revoke} = fixture(Response.json({id_token:await idToken(claims),refresh_token:"refresh"}))
    await assert.rejects(revoke(),Refusal)
    assert.equal(requests.length,1)
  })
}

test("the exchange must be signed by the trusted Apple key",async () => {
  const foreign = await generateKeyPair("RS256")
  const {requests,revoke} = fixture(Response.json({id_token:await idToken({},foreign.privateKey),refresh_token:"refresh"}))
  await assert.rejects(revoke(),Refusal)
  assert.equal(requests.length,1)
})

test("failed and incomplete exchanges stop before revocation and never expose provider details",async () => {
  const valid = await idToken()
  for (const response of [
    new Error("network error " + code),
    new Response("sensitive provider message",{status:400}),
    new Response("sensitive malformed JSON"),
    Response.json({refresh_token:"sensitive"}),
    Response.json({id_token:valid,refresh_token:"sensitive",error:"invalid_grant"}),
    Response.json({id_token:valid}),
    Response.json({id_token:valid,refresh_token:" "}),
  ]) {
    const {requests,revoke} = fixture(response)
    await assert.rejects(revoke(),{name:"Refusal",message:"Apple couldn’t disconnect this account. Verify again to retry."})
    assert.equal(requests.length,1)
  }
})

test("revocation needs Apple’s empty 200 response and never retries a consumed code",async () => {
  for (const response of [
    new Error("sensitive network error"),
    new Response("sensitive provider message",{status:503}),
    new Response(null,{status:202}),
    Response.json({error:"sensitive"}),
  ]) {
    const {requests,revoke} = fixture(Response.json({id_token:await idToken(),refresh_token:"sensitive"}),response)
    await assert.rejects(revoke(),{name:"Refusal",message:"Apple couldn’t disconnect this account. Verify again to retry."})
    assert.equal(requests.length,2)
  }
})

test("Apple settings may be omitted together, but partial settings and invalid key files fail at startup",async () => {
  assert.equal(await appleCredentials({}),undefined)
  const env = {
    APPLE_BUNDLE_ID:bundleId,APPLE_TEAM_ID:teamId,APPLE_KEY_ID:keyId,
    APPLE_PRIVATE_KEY_FILE:fileURLToPath(import.meta.url),
  }
  for (const name of Object.keys(env)) {
    await assert.rejects(appleCredentials({...env,[name]:" "}),new RegExp(name))
  }
  await assert.rejects(appleCredentials({...env,APPLE_BUNDLE_ID:"test.*"}),/APPLE_BUNDLE_ID/)
  await assert.rejects(appleCredentials({...env,APPLE_TEAM_ID:"invalid"}),/APPLE_TEAM_ID/)
  await assert.rejects(appleCredentials({...env,APPLE_KEY_ID:"invalid"}),/APPLE_KEY_ID/)
  await assert.rejects(appleCredentials(env),/APPLE_PRIVATE_KEY_FILE.*\.p8/)
})
