import {createServer,type IncomingMessage} from "node:http"
import {isIP} from "node:net"
import {Busy,check,Closed,record,Refusal,safe} from "../core.ts"
import type {Homes} from "../life/home.ts"
import {apartments} from "./apartments.ts"
import {Database,digest} from "./database.ts"
import {identity,SignedOut,type Providers} from "./identity.ts"
import {widgets} from "./widgets.ts"

export interface Site {
  origin: string
  appId?: string
  install?: string
  preview?: () => Promise<string>
}

async function payload(req: IncomingMessage): Promise<Record<string,unknown>> {
  check(req.headers["content-type"]?.split(";")[0] === "application/json")
  const chunks: Buffer[] = []
  let length = 0
  for await (const chunk of req) {
    length += chunk.length
    check(length <= 256 * 1024,"That message is too large.")
    chunks.push(chunk)
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString("utf8"))
    if (record(value)) return value
  } catch {}
  throw new Refusal("Check your request and try again.")
}

// start.ts listens on loopback only, so in production the socket is always the
// TLS proxy. Its last X-Forwarded-For entry is the caller; trust nobody else's.
export function caller(peer: string, forwarded?: string): string {
  const proxy = ["127.0.0.1","::1","::ffff:127.0.0.1"].includes(peer)
  const last = forwarded?.split(",").at(-1)?.trim()
  const ip = proxy && last && isIP(last) ? last : peer
  if (isIP(ip) !== 6) return ip
  const canonical = new URL("http://[" + ip.split("%")[0] + "]/").hostname.slice(1,-1)
  // Map IPv4 peers the same way on both socket families. Group rotating IPv6
  // addresses by the network prefix, without saving the source in plain text.
  if (canonical.startsWith("::ffff:")) {
    const octets = canonical.slice(7).split(":").flatMap(hex => {
      const word = parseInt(hex,16)
      return [word >>> 8,word & 255]
    })
    if (octets.length === 4) return octets.join(".")
  }
  const [left,right] = canonical.split("::")
  const prefix = left ? left.split(":") : []
  const suffix = right ? right.split(":") : []
  return [...prefix,...Array(8-prefix.length-suffix.length).fill("0"),...suffix].slice(0,4).join(":")
}

function landing(install?: string) {
  // The key stays after # in the original message. Previews, link scanners
  // and this landing page receive no credentials and cannot accept an invite.
  return `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Snoodle · A spare key</title>
<style>body{background:#ffefcf;margin:0;color:#293243;font:600 18px/1.45 ui-rounded,system-ui}
main{padding:12vh 28px;max-width:380px;margin:auto}b{font-size:32px;letter-spacing:-1px;color:#d94e28}
h1{font-size:36px;line-height:1.08}a{display:block;margin:28px 0;padding:14px;border-radius:16px;
background:#08679d;box-shadow:0 5px #064571;color:white;text-align:center;text-decoration:none}</style>
<main><b>snoodle</b><h1>A spare key for two.</h1><p>Install Snoodle on your iPhone, then tap the original invitation again.</p>
${install ? '<a href="' + safe(install) + '">Get Snoodle</a>' : '<p>Use the installation link from the person who invited you to the pilot.</p>'}
<p>Already installed? Copy the original link and choose “I have a spare key” inside Snoodle.</p>
<p>Opening this page leaves your key unused.</p></main></html>`
}

export function service(db: Database, engine: Homes, providers: Providers, site: Site) {
  const auth = identity(db,providers)
  const rooms = apartments(db,engine)
  const desk = widgets(db,rooms)
  const url = new URL(site.origin)
  check(url.origin === site.origin && (
    providers.sandbox ? url.protocol === "http:" && url.hostname === "127.0.0.1" : url.protocol === "https:"
  ),"Configure a valid public HTTPS origin.")
  check(!site.preview || providers.sandbox)
  check(!site.install || /^https:\/\/(apps\.apple\.com|testflight\.apple\.com)\//.test(site.install))
  const info = {origin:url.origin, sandbox:!!providers.sandbox, email:!!(providers.sandbox || providers.send),
    apple:!!providers.verify}

  async function api(req: IncomingMessage, path: string) {
    const input = await payload(req)
    const session = req.headers.authorization?.match(/^Bearer ([\w-]{43})$/)?.[1] ?? ""
    if (path === "info") return info
    if (path === "begin" || path === "verify" || path === "peek") {
      const forwarded = req.headers["x-forwarded-for"]
      const ip = caller(req.socket.remoteAddress ?? "",
        !providers.sandbox && typeof forwarded === "string" ? forwarded : undefined)
      auth.throttle((path === "peek" ? "peek/" : "entry/") + ip,providers.sandbox ? 3000 : 180,60_000)
      if (path === "begin") return auth.start(input,undefined,ip)
      if (path === "verify") return auth.verify(input)
      return rooms.peek(input.key,Date.now(),session ? auth.authorized(session) : undefined)
    }
    if (path === "widget") return {state:desk.read(session,input,Date.now())}
    const uid = auth.authorized(session)
    if (path === "account") {
      auth.throttle("account/" + uid,20,60_000)
      check(input.account === digest("device/" + uid),"Check which account is signed in.")
      if (input.action === "signOutOthers") {
        db.run("DELETE FROM sessions WHERE uid=? AND key<>?",uid,digest(session))
        return {}
      }
      const home = db.member(uid)?.home
      check((home ?? null) === input.home,"Your apartment changed. Review it before deleting.")
      const removal = {uid,session,home}
      if (input.action === "begin") return auth.start(input,removal)
      check(input.action === "delete")
      await auth.confirmDeletion(input,removal)
      check(auth.authorized(session) === uid)
      rooms.erase(uid,home,Date.now())
      return {deleted:true}
    }
    if (path === "grant") return desk.link(session,uid,input.home)
    if (path === "logout") { auth.signOut(session); return {} }
    check(path === "sync")
    if (input.command !== undefined) auth.throttle("write/" + uid,1500,60_000)
    return rooms.request(uid,input,Date.now())
  }

  return createServer({requestTimeout:20_000,headersTimeout:10_000},async (req,res) => {
    res.setHeader("Cache-Control","no-store")
    res.setHeader("Content-Type","application/json; charset=utf-8")
    res.setHeader("Referrer-Policy","no-referrer")
    res.setHeader("X-Content-Type-Options","nosniff")
    res.setHeader("X-Frame-Options","DENY")
    try {
      check(req.headers.host === url.host && (!req.headers.origin || req.headers.origin === url.origin))
      const path = req.url ?? ""
      if (req.method === "GET" && path === "/.well-known/apple-app-site-association") {
        const details = site.appId ? [{appIDs:[site.appId],components:[{"/":"/invite"}]}] : []
        return res.end(JSON.stringify({applinks:{details}}))
      }
      if (req.method === "GET" && (path === "/" || path === "/invite")) {
        res.setHeader("Content-Type","text/html; charset=utf-8")
        res.setHeader("Content-Security-Policy","default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'")
        return res.end(landing(site.install))
      }
      if (site.preview && req.method === "GET" && path === "/app") {
        const html = await site.preview()
        res.setHeader("Content-Type","text/html; charset=utf-8")
        return res.end(html)
      }
      if (req.method !== "POST" || !path.startsWith("/v1/")) {
        res.statusCode = 404
        return res.end("{}")
      }
      const result = await api(req,path.slice(4))
      res.end(JSON.stringify(result))
    } catch (error) {
      const known = error instanceof Refusal || error instanceof SignedOut
      res.statusCode = error instanceof SignedOut ? 401 : error instanceof Closed ? 410 : error instanceof Busy ? 429 : known ? 400 : 500
      if (!known) console.error("Snoodle request failed",error instanceof Error ? error.name : "Error")
      res.end(JSON.stringify({error:known ? error.message : "Couldn’t reach the apartment. Try again."}))
    }
  })
}
