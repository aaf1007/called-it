import {randomInt, timingSafeEqual} from "node:crypto"
import {createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey} from "jose"
import nodemailer from "nodemailer"
import {Busy, check, record, Refusal} from "../core.ts"
import {challengeLifetime as timeout} from "../life/api.ts"
import {Database, digest, token, validToken} from "./database.ts"

type SendCode = (email:string,code:string,reason:"access" | "deletion") => Promise<void>
type VerifyApple = (jwt:string,nonce:string) => Promise<string>
export interface Providers {
  send?: SendCode
  verify?: VerifyApple
  revoke?: (authorizationCode:string,subject:string,nonce:string) => Promise<void>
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
  return async (address,code,reason) => {
    const purpose = reason === "deletion" ? "account deletion" : "sign-in"
    await mailer.sendMail({
      from,to:{name:"",address},subject:"Your Snoodle "+purpose+" code",
      text:"Your Snoodle "+purpose+" code is " + code + ". It expires in 10 minutes.\n\n" +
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

interface Deletion {
  session: string
  uid: string
  home?: string
}

// A login challenge cannot authorize removal. Deletion is bound to the
// requesting session and the exact pairing that the person reviewed.
function challengeKey(key:string, removal?:Deletion):string {
  return removal ? digest(["delete",removal.session,removal.home ?? "",key].join("/")) : digest(key)
}

export class SignedOut extends Error {}
const day = 86_400_000
const sessionLifetime = 90 * day

export function identity(db: Database, providers: Providers, clock = Date.now) {
  const invalid = "That code is incorrect or expired. Check it or request a new one."

  function throttle(bucket: string, max: number, interval: number): void {
    const now = clock()
    db.run("DELETE FROM limits WHERE until<=?",now)
    const row = db.get<{count:number}>(`INSERT INTO limits VALUES(?,1,?)
      ON CONFLICT(key) DO UPDATE SET count = count + 1 RETURNING count`,digest(bucket),now+interval)
    if (!row || row.count > max) throw new Busy("Please wait before trying again.")
  }

  async function start(body: unknown, removal?:Deletion, network?:string) {
    check(record(body))
    const key = token()
    const ticket = challengeKey(key,removal)
    const now = clock()
    db.run("DELETE FROM challenges WHERE expires<=?",now)
    db.run("DELETE FROM sessions WHERE expires<=?",now)
    if (body.method === "apple") {
      check(providers.verify,"Apple sign-in isn’t configured on this server.")
      if (removal) check(providers.revoke,"Apple account verification is unavailable.")
      db.run("INSERT INTO challenges VALUES(?,?,?, ?,0)",ticket,"apple","",now+timeout)
      return {key}
    }
    check(body.method === "email" && typeof body.email === "string")
    check(providers.send || providers.sandbox,"Email sign-in isn’t configured on this server.")
    const email = body.email.trim().toLowerCase()
    check(email.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email),
      "Enter one valid email address.")
    if (providers.sandbox) check(email.endsWith("@example.test"),"Use an @example.test address on this test server.")
    const address = digest("email/" + email)
    check(!removal || removal.uid === address,"Use the email address you signed in with.")
    // Give an already signed-in member a separate allowance for fresh proof.
    // Repeated requests from one network stop before spending the whole day's allowance.
    const budget = removal ? "deletion/" + address : address
    if (network && !removal && !providers.sandbox) {
      throttle(network + "/" + address,4,timeout)
      throttle(network + "/" + address + "/day",10,day)
    }
    throttle(budget,6,timeout)
    throttle(budget + "/day",20,day)
    if (!providers.sandbox) throttle(removal ? "deletion-email" : "outgoing-email",removal ? 30 : 300,60_000)
    const code = String(randomInt(100_000_000)).padStart(8,"0")
    db.run("INSERT INTO challenges VALUES(?,?,?,?,0)",ticket,address,digest(key + code),now+timeout)
    if (providers.sandbox) return {key, testCode:code}
    try {
      await providers.send!(email,code,removal ? "deletion" : "access")
      return {key}
    } catch {
      db.run("DELETE FROM challenges WHERE key=?",ticket)
      throw new Refusal("Your code couldn’t be sent. Try again shortly.")
    }
  }
  async function authenticate(body: unknown, removal?:Deletion) {
    check(record(body) && validToken(body.key) && typeof body.proof === "string",invalid)
    const {key,proof} = body
    const ticket = challengeKey(key,removal)
    const challenge = db.get<Challenge>(`UPDATE challenges SET attempts=attempts+1
      WHERE key=? AND attempts<5 AND expires>? RETURNING *`,ticket,clock())
    check(challenge,invalid)
    let uid: string
    let subject: string | undefined
    if (challenge.address === "apple") {
      check(providers.verify && proof.length <= 8192)
      try {
        subject = await providers.verify(proof,key)
        uid = digest("apple/" + subject)
      } catch {
        throw new Refusal("Apple sign-in couldn’t be verified. Try signing in again.")
      }
    } else {
      check(/^\d{8}$/.test(proof) &&
        timingSafeEqual(Buffer.from(challenge.proof),Buffer.from(digest(key+proof))),invalid)
      uid = challenge.address
    }
    check(!removal || uid === removal.uid,"Confirm with the same sign-in you used for this account.")
    const removed = db.run("DELETE FROM challenges WHERE key=? AND expires>?",ticket,clock())
    check(removed.changes === 1,invalid)
    if (removal && subject) {
      const {authorizationCode} = body
      check(providers.revoke && typeof authorizationCode==="string" && authorizationCode.length>0 &&
        authorizationCode.length<=4096,"Verify your Apple account again.")
      try {
        await providers.revoke(authorizationCode,subject,key)
      } catch {
        throw new Refusal("Apple couldn’t disconnect this account. Verify again to retry.")
      }
    }
    return uid
  }
  async function verify(body:unknown) {
    const uid = await authenticate(body)
    return db.transaction(() => {
      const session = token()
      db.run("INSERT INTO sessions VALUES(?,?,?)",digest(session),uid,clock()+sessionLifetime)
      return {session}
    })
  }
  function authorized(session: unknown): string {
    const now = clock()
    const user = validToken(session) && db.get<{uid:string,expires:number}>(
      "SELECT uid,expires FROM sessions WHERE key=? AND expires>?",digest(session),now)
    if (!user) throw new SignedOut("Sign in again to continue.")
    // One renewal per active day. Passive widget reads never extend sign-in.
    if (user.expires <= now + sessionLifetime - day) {
      db.run("UPDATE sessions SET expires=? WHERE key=? AND expires=?",now+sessionLifetime,digest(session),user.expires)
    }
    return user.uid
  }
  function signOut(session: string): void { db.run("DELETE FROM sessions WHERE key=?",digest(session)) }

  return {start,verify,authorized,signOut,throttle,
    confirmDeletion:(body:unknown,removal:Deletion)=>authenticate(body,removal)}
}
