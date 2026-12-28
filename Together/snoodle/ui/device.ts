import {Busy, check, Closed, record, Refusal, type Seat, type Stroke} from "../core.ts"
import {challengeLifetime} from "../life/api.ts"
import type {Home} from "../life/home.ts"
import type {Access, Sofa} from "../life/setup.ts"
import type {Moment} from "../life/daily.ts"
import {wifiPage,WifiSeat} from "./wifi.ts"

export interface Draft {
  name: string
  partner: string
  character: Seat
  sofa: Sofa
  kind: "note" | "gift" | "doodle"
  text: string
  drawing: Stroke[]
  send: boolean
  method: "instant" | "clue" | "hunt"
  spot: number
  clues: string[]
  pick: Seat | null
  access: Access
}
export function fresh(): Draft {
  return {
    name:"",partner:"",character:0,sofa:"peach",kind:"note",text:"",drawing:[],send:false,
    method:"instant",spot:1,pick:null,access:"ask",
    clues:["I need water and a little sunshine.","I’m soft, yellow and perfect for naps.","Find the bedtime stories."],
  }
}
export interface Pending {
  since?: number
  account: string
  home?: string
  id: string
  command: object
}
export interface Preferences {
  owner?: string
  preferred?: Moment
  note?: string
}
export interface Saved {
  local?: {id:string,seat:Seat,home:Home}
  useLocal?: boolean
  draft: Draft
  key?: string
  guestName?: string
  welcomeOwner?: string
  privateDrafts?: Record<string,{owner:string,text:string}>
  pending?: Pending
  preferences: Record<string,Preferences>
}

interface Boot {
  origin: string
  saved?: string
  signed: boolean
  apple: boolean
  url?: string
}
interface Bridge {
  postMessage(body: object): Promise<unknown>
}
type SnoodleWindow = Window & {webkit?: {messageHandlers?: {snoodle?: Bridge}}}
declare global {
  interface Window {
    snoodleLink?: (url:string) => void
    snoodleActive?: (active:boolean) => void
  }
}

export function nonce(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),b => b.toString(16).padStart(2,"0")).join("")
}
export class SignInNeeded extends Error {}
export class Offline extends Error {}

async function replyOf(bridge:Bridge, message:object, limit=35_000):Promise<unknown> {
  let timeout: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      bridge.postMessage(message),
      new Promise<never>((_,reject)=>{
        timeout=setTimeout(()=>reject(new Offline("Snoodle isn’t responding. Try again.")),limit)
      }),
    ])
  } finally {clearTimeout(timeout)}
}

export interface StoragePort {
  data: Saved
  signed: boolean
  save(): Promise<void>
  api<T>(path: string, params:object): Promise<T>
}

export class Device implements StoragePort {
  private bridge = (window as SnoodleWindow).webkit?.messageHandlers?.snoodle
  private saving: Promise<void> = Promise.resolve()
  private memory = "snoodle.v1"
  private access = "snoodle.session"
  preview = false
  wifi?: WifiSeat
  readonly native = !!this.bridge
  origin = ""
  apple = false
  signed = false
  data: Saved = {draft:fresh(),preferences:{}}

  private get browserStorage(): Storage {
    return this.preview || this.wifi ? sessionStorage : localStorage
  }

  async launch(): Promise<string | undefined> {
    const local = location.hostname === "127.0.0.1" && location.protocol === "http:"
    if (!this.native && wifiPage()) {
      this.wifi = new WifiSeat()
      if (this.wifi.error) return
      this.memory += ".wifi"
      this.access += ".wifi"
    }
    if (!this.native && local && window.parent !== window && location.pathname === "/app" &&
        /^\?phone=[AB](?:&demo=1)?$/.test(location.search)) {
      this.preview = true
      this.memory += location.search
      this.access += location.search
    }
    const info: Boot = this.bridge
      ? await replyOf(this.bridge,{op:"load"}) as Boot
      : {origin:local || this.wifi ? location.origin : "", apple:false,
        signed:(local || !!this.wifi) && !!this.browserStorage.getItem(this.access),saved:this.browserStorage.getItem(this.memory) ?? undefined}
    this.origin = info.origin
    this.signed = info.signed
    this.apple = info.apple
    if (info.saved) {
      const data = JSON.parse(info.saved)
      check(record(data) && data.draft && data.preferences,"The saved apartment couldn’t be opened.")
      this.data = data as unknown as Saved
    }
    return info.url ?? (location.hash ? location.href : undefined)
  }

  async joinDemo(): Promise<boolean> {
    if (!this.wifi || this.signed) return false
    const session=await this.wifi.claim()
    if (!session) return false
    this.browserStorage.setItem(this.access,session)
    this.wifi.joined()
    this.signed=true
    return true
  }

  save(): Promise<void> {
    const value = JSON.stringify(this.data)
    const write = async () => {
      if (this.bridge) await replyOf(this.bridge,{op:"save",value})
      else this.browserStorage.setItem(this.memory,value)
    }
    this.saving = this.saving.catch(() => {}).then(write)
    return this.saving
  }

  async api<T>(path:string, params:object): Promise<T> {
    check(this.origin,"This build has no invitation server configured.")
    check(!this.wifi || path==="sync","Only gameplay is available in this demo.")
    let reply: {status:number, body:unknown}
    try {
      if (this.bridge) {
        // Match JSON's omission of optional fields. WebKit otherwise bridges
        // undefined to null, which would turn an idle poll into a malformed action.
        reply = await replyOf(this.bridge,{op:"request",path,params:JSON.parse(JSON.stringify(params))}) as typeof reply
      } else {
        // Only the test services accept browser requests. Native account
        // sessions stay in Keychain, outside the document.
        const headers = new Headers({"content-type":"application/json"})
        const session = this.browserStorage.getItem(this.access)
        if (session) headers.set("authorization","Bearer " + session)
        const response = await fetch(this.origin + "/v1/" + path, {
          method:"POST",headers,body:JSON.stringify(params),signal:AbortSignal.timeout(path==="logout"?3000:12000),redirect:"error",
          mode:"same-origin",credentials:"omit",referrerPolicy:"same-origin",
        })
        reply = {status:response.status,body:await response.json()}
        if (response.ok && path === "verify" && record(reply.body)) {
          this.browserStorage.setItem(this.access,String(reply.body.session))
          reply.body = {}
        }
      }
    } catch {
      if (!this.native && path === "logout") {
        this.browserStorage.removeItem(this.access)
        this.signed = false
        return {} as T
      }
      throw new Offline("Can’t reach Snoodle. Check your connection and try again.")
    }
    const deleted = path === "account" && record(reply.body) && reply.body.deleted === true
    if (reply.status === 401 || ((path === "logout" || deleted) && reply.status === 200)) {
      this.signed = false
      this.wifi?.close()
      if (!this.native) this.browserStorage.removeItem(this.access)
    }
    if (reply.status === 401) throw new SignInNeeded("Sign in again to continue.")
    if (reply.status >= 500) throw new Offline("Snoodle is unavailable right now.")
    if (reply.status !== 200) {
      const message = record(reply.body) && reply.body.error
      const Kind = reply.status === 410 ? Closed : reply.status === 429 ? Busy : Refusal
      throw new Kind(typeof message === "string" ? message : "That didn’t work. Try again.")
    }
    if (path === "verify") this.signed = true
    return reply.body as T
  }

  async appleProof(key:string): Promise<string> {
    check(this.bridge && this.apple)
    try {
      const proof = await replyOf(this.bridge,{op:"apple",key},challengeLifetime)
      check(typeof proof === "string")
      return proof
    } catch {
      throw new Refusal("Apple sign-in didn’t finish. Your setup is still here.")
    }
  }
  async confirmAppleDeletion(key:string) {
    check(this.bridge && this.apple)
    try {
      const response = await replyOf(this.bridge,{op:"apple",key,deleting:true},challengeLifetime)
      check(record(response) && typeof response.proof==="string" && typeof response.authorizationCode==="string")
      return {proof:response.proof,authorizationCode:response.authorizationCode}
    } catch { throw new Refusal("Your account is still here. Verify with Apple to continue.") }
  }
  async share(key: string, copy = false): Promise<void> {
    check(/^[\w-]{43}$/.test(key))
    if (this.bridge) await replyOf(this.bridge,{op:copy ? "copy" : "share",key})
    else if (this.preview) {
      window.parent.postMessage({type:"snoodle-preview-invite",url:this.origin + "/invite#" + key},this.origin)
    }
    else await navigator.clipboard.writeText(this.origin + "/invite#" + key)
  }
  classics(): void {
    if (this.bridge) void this.bridge.postMessage({op:"classics"})
    else throw new Refusal("Open the iPhone app for the original game collection.")
  }
  async nearby(game:"bloom"|"all"="all") {
    check(this.bridge,"Open Snoodle on an iPhone to host a nearby game.")
    await replyOf(this.bridge,{op:"nearby",game})
  }
  haptic(style = "tap"): void {
    if (this.bridge) void this.bridge.postMessage({op:"haptic",style}).catch(() => {})
  }
}
