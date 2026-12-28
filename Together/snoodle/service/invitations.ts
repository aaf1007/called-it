import {randomInt} from "node:crypto"
import {Busy, check, Closed, other, type Pair} from "../core.ts"
import {stickers, type Invitation} from "../life/api.ts"
import {nickname, welcome, type Access, type Welcome} from "../life/setup.ts"
import {Database, digest, token, validToken, type Member} from "./database.ts"

type Purpose = {kind:"join",setup:Welcome} | {kind:"recovery",home:string}
interface Knock {
  name: string
  id: string
  pair: Pair<number>
  approved: boolean
}
type Ticket = Purpose & {id:string, key:string, owner:string, guest:string|null, expires:number,
  access:Access, knock?:Knock}
type Command = Record<string,unknown>
const closed = "This spare key is closed. Ask for a fresh one."

function summarize(t: Ticket, uid?: string): Invitation {
  const side = uid === t.owner ? "owner" : uid === t.guest ? "guest" : "visitor"
  const view: Invitation = {side,id:t.id,access:t.access,expires:t.expires,kind:t.kind}
  if (side === "owner") view.key = t.key
  if (side !== "visitor" && t.knock) {
    const {name,id,pair,approved} = t.knock
    Object.assign(view,{name,knock:id,stickers:pair,approved})
  }
  return view
}

function matchingPair(): Pair<number> {
  const first = randomInt(stickers.length)
  return [first,(first + 1 + randomInt(stickers.length - 1)) % stickers.length]
}

export function invitations(db: Database) {
  function get(sql: string, arg: string, now: number): Ticket | undefined {
    const row = db.get<{body:string}>("SELECT body FROM invites WHERE (" + sql + ") AND expires>?",arg,now)
    return row && JSON.parse(row.body)
  }
  function current(uid: string, now: number): Ticket | undefined {
    return get("owner=?",uid,now) ?? get("guest=?",uid,now)
  }
  function save(t: Ticket): void {
    db.run(`INSERT INTO invites(id,owner,guest,expires,body) VALUES (?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET guest=excluded.guest, body=excluded.body`,
      t.id,t.owner,t.guest,t.expires,JSON.stringify(t))
  }
  function find(key: unknown, now: number): Ticket {
    const t = validToken(key) && get("id=?",digest(key),now)
    if (!t) throw new Closed(closed)
    return t
  }
  function peek(key: unknown, now: number, uid?: string): Invitation {
    const t = find(key,now)
    if (t.guest && t.owner !== uid && t.guest !== uid) throw new Busy("Someone is already waiting at this door.")
    return summarize(t,uid)
  }
  function pending(uid: string, now: number): Invitation | undefined {
    const t = current(uid,now)
    return t && summarize(t,uid)
  }
  function partner(member: Member): Member {
    const otherMember = db.get<Member>("SELECT * FROM members WHERE home=? AND seat=?", member.home,other(member.seat))
    check(otherMember)
    return otherMember
  }

  // All mutations run inside the same transaction as checking vacancy and
  // creating (or replacing) the membership. An old approval can't allow a new knock.
  function apply(uid: string, action: Command, now: number,
                 moveIn: (key: Ticket, guest: string, name: string) => void): void {
    db.run("DELETE FROM invites WHERE expires<=?",now)
    const t = current(uid,now)
    const {type,id} = action
    if (type === "create" || type === "help") {
      check(!t || (t.owner === uid && action.replace === t.id), "Close your current invitation first.")
      const isHelp = type === "help"
      const access = isHelp ? "ask" : action.access
      check(access === "ask" || access === "instant")
      let purpose: Purpose
      if (isHelp) {
        const member = db.require(uid,action.home)
        check(partner(member).help, "Your partner hasn’t enabled help.")
        purpose = {kind:"recovery", home:member.home}
      } else {
        check(!db.member(uid), "You’re already paired.")
        purpose = {kind:"join",setup:welcome(action.setup)}
      }
      const key = token()
      const expires = now + (isHelp ? 30 * 60_000 : (access === "ask" ? 7 : 1) * 86_400_000)
      if (t) db.run("DELETE FROM invites WHERE id=?",t.id)
      save({...purpose, key,id:digest(key), owner:uid,guest:null,access,expires})
      return
    }
    if (type === "request") {
      const invite = find(action.key,now)
      check(!db.member(uid) && !t && invite.owner !== uid && !invite.guest, "That spot isn’t available.")
      const name = nickname(action.name)
      if (invite.access === "instant") return moveIn(invite,uid,name)
      invite.guest = uid
      invite.knock = {name,id:token(),pair:matchingPair(),approved:false}
      save(invite)
      return
    }
    check(t && t.id === id,closed)
    if (type === "cancel") {
      check(t.owner === uid)
      db.run("DELETE FROM invites WHERE id=?",t.id)
      return
    }
    check(t.guest && t.knock && action.knock === t.knock.id, "The request has changed. Compare stickers again.")
    if (type === "withdraw") {
      check(t.guest === uid)
      t.guest = null
      delete t.knock
      save(t)
      return
    }
    if (type === "approve") {
      check(t.owner === uid && !t.knock.approved)
      if (t.kind === "join") return moveIn(t,t.guest,t.knock.name)
      check(partner(db.require(t.owner,t.home)).help)
      t.knock.approved = true
      save(t)
      return
    }
    check(type === "confirm" && t.kind === "recovery" && t.knock.approved && t.guest === uid)
    check(partner(db.require(t.owner,t.home)).help)
    moveIn(t,uid,t.knock.name)
  }
  return {peek,pending,apply,partner}
}
