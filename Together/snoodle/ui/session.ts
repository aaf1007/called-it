import {check, record, Refusal, other} from "../core.ts"
import type {Status, Invitation} from "../life/api.ts"
import {workingCopy, type Homes, type Screen} from "../life/home.ts"
import {welcome} from "../life/setup.ts"
import {nonce, Offline, SignInNeeded, type StoragePort, type Pending} from "./device.ts"

export class Session {
  private storage: StoragePort
  private engine: Homes
  private tasks: Promise<unknown> = Promise.resolve()
  private skew = 0
  private sample = {time:0,duration:Infinity}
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
    return this.storage.data.preferences[this.home + "/" + seat] ??= {}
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

  private async remote(pending?: Pending, history = false, deferRender = false): Promise<boolean> {
    const data = this.storage.data
    const prior = this.status
    const sent = Date.now()
    const status = await this.storage.api<Status>("sync",{
      id:pending?.id,command:pending?.command,history,
      home:prior?.apartment?.id,revision:this.screen ? prior?.apartment?.revision : undefined,
    })
    const received = Date.now()
    const duration = received - sent
    if (duration >= 0 && duration < 3000 && (duration <= this.sample.duration ||
        received - this.sample.time > 60_000 || received < this.sample.time)) {
      this.skew = status.now - Math.round((sent+received)/2)
      this.sample = {time:received,duration}
    }
    const changed = prior?.account !== status.account || prior?.apartment?.id !== status.apartment?.id
    const previous = prior?.apartment?.id
    if (previous && changed) {
      for (const seat of [0,1]) delete data.preferences[previous+"/"+seat]
    }
    if (prior?.account === status.account && status.archives === prior.archives) status.history ??= prior.history
    const update = changed || !!this.problem || !!status.apartment?.screen || history ||
      prior?.apartment?.help !== status.apartment?.help || prior?.apartment?.canHelp !== status.apartment?.canHelp ||
      prior?.archives !== status.archives || JSON.stringify(prior?.invitation) !== JSON.stringify(status.invitation)
    if (changed) this.screen = undefined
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
    if (update && !deferRender) this.onChange()
    return update
  }

  private fail(error: unknown) {
    if (error instanceof Offline || error instanceof SignInNeeded) {
      this.problem = error
      this.screen = undefined
      if (error instanceof SignInNeeded) this.status = undefined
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
    try { await this.remote(pending); return true }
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
        const render = await this.remote(undefined,history,!!pending)
        if (!pending) return
        // A reconnect can discover a completed unlink, but it must never start
        // one. Confirming access also requires a fresh decision after a loss.
        if (this.needsConfirmation) {
          delete this.storage.data.pending
          if (render) this.onChange()
          await this.storage.save()
          if (pending.home === this.home) this.onWarning(new Refusal("Check the current status before confirming again."))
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
      const pending = {account,home,command,id:nonce()}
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
    return this.storage.api("peek",{key})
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
        delete data.key
        delete data.pending
        data.preferences = Object.fromEntries(Object.entries(data.preferences).filter(([key]) =>
          data.local && key.startsWith(data.local.id + "/")))
      }
      this.screen = undefined
      this.problem = undefined
      this.status = undefined
      await this.storage.save()
      this.onChange()
    })
  }
}
