import {check, Refusal, other, type Seat} from "../core.ts"
import type {Status, Invitation} from "../life/api.ts"
import type {Homes,Screen} from "../life/home.ts"
import {welcome} from "../life/setup.ts"
import {nonce, Offline, SignInNeeded, type StoragePort, type Pending} from "./device.ts"

export class Session {
  private storage: StoragePort
  private engine: Homes
  private tasks: Promise<unknown> = Promise.resolve()
  private skew = 0
  status?: Status
  screen?: Screen
  problem?: Error
  onChange: () => void = () => {}
  onWarning: (error:unknown) => void = () => {}

  constructor(storage:StoragePort,engine:Homes) {
    this.storage = storage
    this.engine = engine
  }

  get local() { return this.storage.data.useLocal ? this.storage.data.local : undefined }
  get home() { return this.local?.id ?? this.status?.apartment?.id }
  get active() { return !!this.local || this.storage.signed }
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
    const next = structuredClone(current)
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

  private async remote(pending?: Pending, history = false): Promise<void> {
    const data = this.storage.data
    const prior = this.status
    const sent = Date.now()
    const status = await this.storage.api<Status>("sync",{
      id:pending?.id,command:pending?.command,history,
      home:prior?.apartment?.id,revision:this.screen ? prior?.apartment?.revision : undefined,
    })
    const received = Date.now()
    if (received - sent < 1500) this.skew = status.now - Math.round((sent+received)/2)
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
    if (pending) delete data.pending
    if (changed || pending) await this.storage.save()
    if (update) this.onChange()
  }

  private fail(error: unknown) {
    if (error instanceof Offline || error instanceof SignInNeeded) {
      this.problem = error
      this.screen = undefined
      this.status = undefined
      this.onChange()
    }
    throw error
  }

  private async retry(pending: Pending): Promise<void> {
    const {data} = this.storage
    if (this.status?.account !== pending.account || pending.home !== this.home) {
      delete data.pending
      await this.storage.save()
      return
    }
    try { await this.remote(pending) }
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
        await this.remote(undefined,history)
        const pending = this.storage.data.pending
        if (pending) await this.retry(pending)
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
        if (this.storage.signed) await this.storage.api("logout",{})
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
