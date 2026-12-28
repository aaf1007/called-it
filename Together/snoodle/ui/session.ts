import {check, record, Refusal, other, type Stroke} from "../core.ts"
import type {View as Paper} from "../doodle/server.ts"
import type {InkPrefix} from "../service/inkDelta.ts"
import type {Apartment,Status,Invitation} from "../life/api.ts"
import {workingCopy, type Homes, type Screen} from "../life/home.ts"
import {welcome} from "../life/setup.ts"
import {fresh, nonce, Offline, SignInNeeded, type StoragePort, type Pending} from "./device.ts"

function restoreInk(status:Status, prior?:Status, screen?:Screen): boolean {
  const next = status.apartment
  const previous = prior?.apartment
  if (!next) return true
  const sameHome = prior?.account === status.account && previous?.id === next.id
  if (!next.screen) return sameHome && !!screen
  if (previous?.id === next.id && !sameHome && screen) return false
  const paper = next.screen.features.doodle as (Paper & {inkPrefix?:InkPrefix}) | undefined
  if (!paper?.inkPrefix) return true
  const prefix = paper.inkPrefix
  const cached = screen?.features.doodle as Paper | undefined
  if (!sameHome || screen?.seat !== next.screen.seat || !cached ||
      prefix.base !== previous?.parts?.["activity/doodle"] ||
      cached.paper !== paper.paper || cached.session !== paper.session ||
      (prefix.drawing && cached.drawing.length !== prefix.drawing)) return false
  for (const {seat,points,at} of prefix.lines) {
    const before = cached.active[seat]
    const stroke = at === undefined ? paper.active[seat] : paper.drawing[at]
    if (!stroke || before?.points.length !== points) return false
    stroke.points = before.points.concat(stroke.points)
  }
  if (prefix.drawing) paper.drawing = cached.drawing.concat(paper.drawing)
  delete paper.inkPrefix
  return true
}

function restoreParts(next:Apartment, previous:Apartment, screen:Screen) {
  const {parts} = next
  if (!next.screen) {
    next.parts = previous.parts
    return
  }
  if (!parts || next.screen.seat !== screen.seat) return
  for (const [key,id] of Object.entries(parts)) {
    if (previous.parts?.[key] !== id) continue
    if (key === "letters") next.screen.inbox.letters = screen.inbox.letters
    if (key === "memories") next.screen.memories = screen.memories
    if (key.startsWith("activity/")) {
      const name = key.slice(9)
      next.screen.features[name] = screen.features[name]
      if (name === "doodle") {
        for (const key of ["ink","pen0","pen1"]) {
          const token = previous.parts?.[key]
          if (token) parts[key] = token
        }
      }
    }
  }
}

interface Sync {
  pending?: Pending
  history?: boolean
  deferRender?: boolean
  picture?: string
  review?: boolean
}

export class Session {
  private storage: StoragePort
  private engine: Homes
  private tasks: Promise<unknown> = Promise.resolve()
  private skew = 0
  private sample = {time:0,duration:Infinity}
  private ink = new Map<string,Stroke[] | null | undefined>()
  status?: Status
  screen?: Screen
  problem?: Error
  onChange: () => void = () => {}
  onWarning: (error:unknown) => void = () => {}
  onReplay: (command:object) => void = () => {}

  constructor(storage:StoragePort,engine:Homes) {
    this.storage = storage
    this.engine = engine
  }

  get local() { return this.storage.data.useLocal ? this.storage.data.local : undefined }
  get home() { return this.local?.id ?? this.status?.apartment?.id }
  get active() { return !!this.local || this.storage.signed }
  get needsConfirmation() {
    const command = this.storage.data.pending?.command
    return record(command) && ["unlink","approve","confirm","consent","request"].includes(String(command.type))
  }
  get prefs() {
    const seat = this.screen?.seat ?? 0
    check(this.home)
    const prefs=this.storage.data.preferences[this.home + "/" + seat] ??= {}
    if (!this.local && this.status) prefs.owner=this.status.account
    return prefs
  }
  archivedDraft(home:string) {
    const draft=this.storage.data.privateDrafts?.[home]
    return draft && draft.owner===this.status?.account ? draft.text : undefined
  }
  now() { return this.local ? Date.now() : Date.now()+this.skew }

  private queue<T>(job: () => Promise<T>) {
    const task = this.tasks.then(job,job)
    this.tasks = task.catch(() => {})
    return task
  }

  private async offline(command?: object, switchUser = false): Promise<void> {
    const current = this.local
    check(current)
    const now = Date.now()
    if (!command && !switchUser && this.screen && this.screen.mode==="local" &&
        !this.engine.due(this.engine.schedule(current.home),now)) return
    const next = {...current,home:workingCopy(current.home)}
    const advanced = this.engine.tick(next.home,now)
    if (command) this.engine.apply(next.home,next.seat,command,now)
    if (switchUser) next.seat = other(next.seat)
    if (!advanced && !command && !switchUser && this.screen) return
    const screen = this.engine.project(next.home,next.seat,now)
    if (advanced || command || switchUser) {
      this.storage.data.local = next
      try { await this.storage.save() }
      catch {
        this.storage.data.local = current
        throw new Refusal("This phone couldn’t save your turn. Free some storage and try again.")
      }
    }
    this.problem = undefined
    this.screen = screen
    this.onChange()
  }

  async startLocal(input:unknown, name:string) {
    const {data} = this.storage
    const home = this.engine.create(welcome(input),name,"local",Date.now())
    check(!data.local,"Your shared phone already has an apartment.")
    data.local = {id:nonce(),seat:0,home}
    data.useLocal = true
    try { await this.storage.save() }
    catch (error) { delete data.local; delete data.useLocal; throw error }
    await this.offline()
  }
  switchSeat() { return this.queue(() => this.offline(undefined,true)) }

  private async remote({pending,history = false,deferRender,picture,review}: Sync): Promise<boolean> {
    const data = this.storage.data
    const prior = this.status
    const sent = Date.now()
    const read = {
      history,picture,
      review:review || prior?.apartment?.review ? prior?.apartment?.id : undefined,
      reviewRevision:prior?.apartment?.review ? prior.apartment.revision : undefined,
      home:prior?.apartment?.id,
    }
    let status = await this.storage.api<Status>("sync",{
      ...read,id:pending?.id,command:pending?.command,
      parts:this.screen ? {...prior?.apartment?.parts,inkV1:"1"} : {},
      revision:this.screen ? prior?.apartment?.revision : undefined,
    })
    const restored = restoreInk(status,prior,this.screen)
    if (!restored) {
      // A stale base or an account switch needs a fresh projection. A command
      // in the first request has already been applied, so retry only the read.
      status = await this.storage.api<Status>("sync",{...read,parts:{}})
    }
    const received = Date.now()
    const duration = received - sent
    if (duration >= 0 && duration < 3000 && (duration <= this.sample.duration ||
        received - this.sample.time > 60_000 || received < this.sample.time)) {
      this.skew = status.now - Math.round((sent+received)/2)
      this.sample = {time:received,duration}
    }
    const changed = prior?.account !== status.account || prior?.apartment?.id !== status.apartment?.id
    const previous = prior?.apartment?.id
    if (changed) {
      // The other person may have left while this phone was asleep. A private
      // draft follows only its writer, on this device, until they sign out.
      for (const [key,prefs] of Object.entries(data.preferences)) {
        const home=key.split("/")[0]
        if (home===status.apartment?.id || home===data.local?.id) continue
        if (!prefs.owner && previous!==home) continue
        if (prefs.owner===status.account && prefs.note?.trim()) {
          data.privateDrafts ??= {}
          data.privateDrafts[home]={owner:status.account,text:prefs.note}
        }
        delete data.preferences[key]
      }
      if (status.apartment || data.welcomeOwner!==status.account) delete data.welcomeOwner
    }
    if (record(pending?.command)) {
      if (pending.command.type==="create" && status.invitation?.side==="owner") data.welcomeOwner=status.account
      if (pending.command.type==="cancel") delete data.welcomeOwner
    }
    if (prior?.account === status.account && status.archives === prior.archives) status.history ??= prior.history
    const update = changed || !!this.problem || !!status.apartment?.screen || history ||
      prior?.apartment?.help !== status.apartment?.help || prior?.apartment?.canHelp !== status.apartment?.canHelp ||
      prior?.apartment?.recovery !== status.apartment?.recovery ||
      prior?.archives !== status.archives || JSON.stringify(prior?.invitation) !== JSON.stringify(status.invitation)
    if (changed) {
      this.screen = undefined
      this.ink.clear()
    } else if (this.screen && status.apartment && prior?.apartment) {
      if (restored) restoreParts(status.apartment,prior.apartment,this.screen)
      if (status.apartment.revision === prior.apartment.revision) status.apartment.review ??= prior.apartment.review
      if (picture) this.ink.set(picture,status.apartment.picture?.ink ?? null)
    }
    this.problem = undefined
    this.status = status
    if (status.apartment) {
      this.screen = status.apartment.screen ?? this.screen
      check(this.screen,"Please open Snoodle again.")
    } else this.screen = undefined
    if (pending) {
      const command = pending.command
      const payload = record(command) && command.type==="act" && record(command.command) ? command.command : null
      const action = payload?.area === "mail" && record(payload.action) ? payload.action : null
      // Clear only this version, in the same save as its receipt. A new draft
      // typed while the phone was sending belongs to the next letter.
      if (this.screen && pending.home === this.home && action?.type==="write" &&
          record(action.item) && action.item.kind==="note" && this.prefs.note === action.item.text) {
        delete this.prefs.note
      }
      delete data.pending
    }
    if (changed || pending) {
      try { await this.storage.save() }
      catch { this.onWarning(new Refusal("Your change reached Snoodle. Free some storage to save it on this phone.")) }
    }
    if ((update || picture) && !deferRender) this.onChange()
    return update
  }

  review(): Promise<void> {
    const home = this.home
    return this.queue(async () => {
      check(home && home === this.home && !this.local)
      try { await this.remote({review:true}) }
      catch (error) { this.fail(error) }
      check(home === this.home && this.status?.apartment?.review,"Your apartment has changed.")
    })
  }
  endReview() {
    if (this.status?.apartment) delete this.status.apartment.review
  }

  // Keep only the last few opened pages in memory and discard them whenever
  // the identity, link, or connection changes.
  drawing(id:string): Stroke[] | undefined | null {
    if (this.ink.has(id)) return this.ink.get(id)
    const origin = this.home
    if (!origin || this.local) return null
    if (this.ink.size >= 4) this.ink.delete(this.ink.keys().next().value!)
    this.ink.set(id,undefined)
    void this.queue(async () => {
      if (origin !== this.home || !this.screen) return
      try { await this.remote({picture:id}) }
      catch (error) {
        this.ink.set(id,null)
        this.fail(error)
      }
    }).catch(this.onWarning)
    return undefined
  }

  private fail(error: unknown) {
    if (error instanceof Offline || error instanceof SignInNeeded) {
      this.problem = error
      this.screen = undefined
      this.ink.clear()
      if (error instanceof SignInNeeded) {
        if(this.storage.data.key)error.message="This phone was signed out. Open the invitation again to continue."
        this.clearAccount()
        this.problem = error
        void this.storage.save().catch(this.onWarning)
      }
      else if (this.status?.apartment) delete this.status.apartment.screen
      this.onChange()
    }
    throw error
  }

  private async retry(pending: Pending): Promise<boolean> {
    const {data} = this.storage
    if (this.status?.account !== pending.account || pending.home !== this.home) {
      delete data.pending
      await this.storage.save()
      return false
    }
    try { await this.remote({pending}); return true }
    catch (error) {
      if (error instanceof Refusal) {
        delete data.pending
        await this.storage.save()
      }
      throw error
    }
  }

  refresh(history = false): Promise<void> {
    return this.queue(async () => {
      if (this.local) return this.offline()
      if (!this.storage.signed) return
      try {
        const pending = this.storage.data.pending
        const render = await this.remote({history,deferRender:!!pending})
        if (!pending) return
        // A reconnect can discover a completed unlink, but it must never start
        // one. Confirming access also requires a fresh decision after a loss.
        const stale=pending.since!==undefined && this.now()-pending.since>30*86_400_000
        if (this.needsConfirmation || stale) {
          delete this.storage.data.pending
          if (render) this.onChange()
          await this.storage.save()
          if (pending.home === this.home) this.onWarning(new Refusal(stale ?
            "Your old request was not sent again. Check its status before trying again." :
            "Check the current status before confirming again."))
          return
        }
        try {
          if (await this.retry(pending)) this.onReplay(pending.command)
        } finally {
          if (render) this.onChange()
        }
      } catch (error) { this.fail(error) }
    })
  }

  // Capture the identity and apartment *before* enqueueing. A late tap must
  // not turn into a move for the other partner or a new relationship.
  command(command: object): Promise<void> {
    const account = this.status?.account
    const home = this.home
    return this.queue(async () => {
      check(account && account === this.status?.account && home === this.home && !this.local,
        "Your apartment changed. Try again.")
      const data = this.storage.data
      check(!data.pending,"Finishing your last change. Try again in a moment.")
      const pending = {account,home,command,id:nonce(),since:this.now()}
      data.pending = pending
      try { await this.storage.save() }
      catch {
        delete data.pending
        throw new Refusal("Couldn’t save the request. Check this phone’s storage.")
      }
      try { await this.retry(pending) }
      catch (error) { this.fail(error) }
    })
  }

  send(area:string,action:unknown): Promise<boolean> {
    const local = this.local
    const command = {area,action}
    const apply = local ? this.queue(async () => {
      check(local.id === this.local?.id && local.seat === this.local.seat)
      await this.offline(command)
    }) : this.command({type:"act",home:this.home,command})
    return apply.then(() => true,error => {this.onWarning(error);return false})
  }

  peek(key:string): Promise<Invitation> {
    return this.storage.api<Invitation>("peek",{key}).catch(error=>{
      if (error instanceof SignInNeeded) this.fail(error)
      throw error
    })
  }

  private clearAccount() {
    const {data} = this.storage
    delete data.key
    delete data.guestName
    delete data.welcomeOwner
    delete data.privateDrafts
    data.draft = fresh()
    delete data.pending
    data.preferences = Object.fromEntries(Object.entries(data.preferences).filter(([key]) =>
      data.local && key.startsWith(data.local.id + "/")))
    this.screen = undefined
    this.ink.clear()
    this.problem = undefined
    this.status = undefined
  }

  // A destructive operation is never placed in the offline retry queue.
  account<T>(action:"begin" | "delete" | "signOutOthers", input:object = {}):Promise<T> {
    const account = this.status?.account
    const home = this.home
    return this.queue(async () => {
      check(!this.local && account && this.status?.account===account && home===this.home)
      check(!this.storage.data.pending,"Finish your previous change first.")
      try {
        const result = await this.storage.api<T>("account",{...input,action,account,home:home ?? null})
        if (action==="delete") {
          check(record(result) && result.deleted===true)
          this.clearAccount()
          this.onChange()
          await this.storage.save()
        }
        return result
      } catch (error) {
        if (error instanceof SignInNeeded) this.fail(error)
        if (error instanceof Offline && action==="delete")
          throw new Refusal("Deletion couldn’t be confirmed. Check your account. We won’t retry automatically.")
        throw error
      }
    })
  }

  async exit(): Promise<void> {
    await this.queue(async () => {
      const data = this.storage.data
      if (this.local) data.useLocal = false
      else {
        if (this.storage.signed) {
          try { await this.storage.api("logout",{}) }
          catch (e) { if (!(e instanceof SignInNeeded)) throw e }
        }
        this.clearAccount()
      }
      this.screen = undefined
      this.ink.clear()
      this.problem = undefined
      this.status = undefined
      this.onChange()
      await this.storage.save()
    })
  }
}
