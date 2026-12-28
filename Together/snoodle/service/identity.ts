import {randomInt, timingSafeEqual} from "node:crypto"
import {createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey} from "jose"
import nodemailer from "nodemailer"
import {Busy, check, record, Refusal} from "../core.ts"
import {Database, digest, token, validToken} from "./database.ts"

type SendCode = (email:string,code:string) => Promise<void>
type VerifyApple = (jwt:string,nonce:string) => Promise<string>
export interface Providers {
  send?: SendCode
  verify?: VerifyApple
  // Restricted to the isolated loopback test service. No external delivery.
  sandbox?: boolean
}

export function apple(audience: string, keys: JWTVerifyGetKey =
  createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"))): VerifyApple {
  return async (jwt, nonce) => {
    const {payload} = await jwtVerify(jwt,keys,{
      issuer:"https://appleid.apple.com", audience, algorithms:["RS256"], maxTokenAge:"10m",
      requiredClaims:["sub","exp","iat","nonce"],
    })
    check(payload.nonce === nonce && payload.sub)
    return payload.sub
  }
}

export function smtp(options: {host:string,port:number,user:string,password:string,from:string}): SendCode {
  const {host,port,user,password,from} = options
  const mailer = nodemailer.createTransport({
    host,port,auth:{user,pass:password},secure:port === 465,requireTLS:true,disableFileAccess:true,
    disableUrlAccess:true,connectionTimeout:10_000,greetingTimeout:10_000,socketTimeout:15_000,
  })
  return async (address,code) => {
    await mailer.sendMail({
      from,to:{name:"",address},subject:"Your Snoodle sign-in code",
      text:"Your Snoodle code is " + code + ". It expires in 10 minutes.\n\n" +
        "Keep this code to yourself. If you didn’t request it, you can ignore this message.",
    })
  }
}

interface Challenge {
  proof:string
  address:string
  attempts:number
  expires:number
}

export class SignedOut extends Error {}
export function identity(db: Database, providers: Providers, clock = Date.now) {
  const timeout = 600_000
  const invalid = "That code is incorrect or expired. Check it or request a new one."

  function throttle(bucket: string, max: number, interval: number): void {
    const now = clock()
    db.run("DELETE FROM limits WHERE until<=?",now)
    const row = db.get<{count:number}>(`INSERT INTO limits VALUES(?,1,?)
      ON CONFLICT(key) DO UPDATE SET count = count + 1 RETURNING count`,digest(bucket),now+interval)
    if (!row || row.count > max) throw new Busy("Please wait before trying again.")
  }

  async function start(body: unknown) {
    check(record(body))
    const key = token()
    const now = clock()
    db.run("DELETE FROM challenges WHERE expires<=?",now)
    db.run("DELETE FROM sessions WHERE expires<=?",now)
    if (body.method === "apple") {
      check(providers.verify,"Apple sign-in isn’t configured on this server.")
      db.run("INSERT INTO challenges VALUES(?,?,?, ?,0)",digest(key),"apple","",now+timeout)
      return {key}
    }
    check(body.method === "email" && typeof body.email === "string")
    check(providers.send || providers.sandbox,"Email sign-in isn’t configured on this server.")
    const email = body.email.trim().toLowerCase()
    check(email.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email),
      "Enter one valid email address.")
    if (providers.sandbox) check(email.endsWith("@example.test"),"Use an @example.test address on this test server.")
    const address = digest("email/" + email)
    throttle(address,6,timeout)
    throttle(address + "/day",20,86_400_000)
    if (!providers.sandbox) throttle("outgoing-email",300,60_000)
    const code = String(randomInt(100_000_000)).padStart(8,"0")
    db.run("INSERT INTO challenges VALUES(?,?,?,?,0)",digest(key),address,digest(key + code),now+timeout)
    if (providers.sandbox) return {key, testCode:code}
    try {
      await providers.send!(email,code)
      return {key}
    } catch {
      db.run("DELETE FROM challenges WHERE key=?",digest(key))
      throw new Refusal("Your code couldn’t be sent. Try again shortly.")
    }
  }
  async function verify(body: unknown) {
    check(record(body) && validToken(body.key) && typeof body.proof === "string",invalid)
    const {key,proof} = body
    const challenge = db.get<Challenge>(`UPDATE challenges SET attempts=attempts+1
      WHERE key=? AND attempts<5 AND expires>? RETURNING *`,digest(key),clock())
    check(challenge,invalid)
    let uid: string
    if (challenge.address === "apple") {
      check(providers.verify && proof.length <= 8192)
      try {
        uid = digest("apple/" + await providers.verify(proof,key))
      } catch {
        throw new Refusal("Apple sign-in couldn’t be verified. Try signing in again.")
      }
    } else {
      check(/^\d{8}$/.test(proof) &&
        timingSafeEqual(Buffer.from(challenge.proof),Buffer.from(digest(key+proof))),invalid)
      uid = challenge.address
    }
    return db.transaction(() => {
      const removed = db.run("DELETE FROM challenges WHERE key=? AND expires>?",digest(key),clock())
      check(removed.changes === 1,invalid)
      const session = token()
      db.run("INSERT INTO sessions VALUES(?,?,?)",digest(session),uid,clock()+90*86_400_000)
      return {session}
    })
  }
  function authorized(session: unknown): string {
    const user = validToken(session) && db.get<{uid:string}>(
      "SELECT uid FROM sessions WHERE key=? AND expires>?",digest(session),clock())
    if (!user) throw new SignedOut("Sign in again to continue.")
    return user.uid
  }
  function signOut(session: string): void { db.run("DELETE FROM sessions WHERE key=?",digest(session)) }

  return {start,verify,authorized,signOut,throttle}
}
