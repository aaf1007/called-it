import {check, other, record} from "../core.ts"
import {gameTitles, type Status, type WidgetState} from "../life/api.ts"
import type {Home, Homes} from "../life/home.ts"
import {archive} from "../life/shelf.ts"
import {Database, digest, type Member} from "./database.ts"
import {invitations} from "./invitations.ts"
import {picture,sections} from "./sections.ts"

export function apartments(db: Database, engine: Homes) {
  const keys = invitations(db)

  // While the phones wait, a poll needs membership and clock checks, not a
  // copy of the couple’s entire history. Never cache a screen or a credential.
  type Idle = {revision:number,counts:number[],clock:ReturnType<Homes["schedule"]>}
  const idle = new Map<string,Idle>()

  function separate(member: Member, now: number, reason: "unlink" | "switch" | "erase"): Home {
    const {home} = member
    const {state} = db.load(home)
    engine.tick(state,now)
    const partner = keys.partner(member)
    for (const {uid,seat} of [member,partner]) {
      if (reason !== "erase" || uid !== member.uid) {
        const items = archive(state.shelf,seat)
        // Account deletion withdraws sharing in the current apartment. Their
        // partner keeps their own drafts, strokes and separate contributions.
        if (reason === "erase") items.together = []
        db.run("INSERT INTO archives VALUES(?,?,?,?)",uid,home,now,JSON.stringify(items))
      }
      db.run("DELETE FROM invites WHERE owner=? OR guest=?",uid,uid)
    }
    db.run("DELETE FROM apartments WHERE id=?",home)
    idle.delete(home)
    if (reason === "switch") db.run("DELETE FROM sessions WHERE uid=?",partner.uid)
    return state
  }

  function erase(uid:string, home:string|undefined, now:number) {
    db.transaction(()=>{
      const member = db.member(uid)
      check(member?.home === home,"Your apartment changed. Check it before deleting your account.")
      if (member) separate(member,now,"erase")
      const invite = keys.pending(uid,now)
      if (invite?.side === "guest") {
        keys.apply(uid,{type:"withdraw",id:invite.id,knock:invite.knock},now,()=>check(false))
      }
      db.run("DELETE FROM invites WHERE owner=? OR guest=?",uid,uid)
      db.run("DELETE FROM archives WHERE uid=?",uid)
      db.run("DELETE FROM sessions WHERE uid=?",uid)
      db.run("DELETE FROM challenges WHERE address=?",uid)
      db.run("DELETE FROM receipts WHERE uid=?",uid)
    })
    db.sql.exec("PRAGMA wal_checkpoint(TRUNCATE)")
  }
  function change(uid: string, cmd: Record<string,unknown>, now: number): void {
    const {type,home} = cmd
    if (type === "unlink") {
      if (typeof home === "string" && db.get("SELECT 1 FROM archives WHERE home=? AND uid=?",home,uid)) return
      separate(db.require(uid,home),now,"unlink")
      return
    }
    if (type === "consent") {
      const member = db.require(uid,home)
      check(typeof cmd.value === "boolean")
      db.run("UPDATE members SET help=? WHERE uid=?",Number(cmd.value),uid)
      if (!cmd.value) db.run("DELETE FROM invites WHERE owner=?",keys.partner(member).uid)
      return
    }
    if (type === "act") {
      const member = db.require(uid,home)
      const book = db.load(member.home,"turn")
      engine.apply(book.state,member.seat,cmd.command,now)
      db.save(member.home,book)
      return
    }
    keys.apply(uid,cmd,now,(key,guest,name) => {
      if (key.kind === "join") {
        db.open(engine.create(key.setup,name,"paired",now),key.owner,guest)
        return
      }
      const member = db.require(key.owner,key.home)
      const old = separate(member,now,"switch")
      const next = engine.replace(old,other(member.seat),name,now)
      if (member.seat === 0) db.open(next,member.uid,guest)
      else db.open(next,guest,member.uid)
    })
  }

  function read(uid: string, request: Record<string,unknown>, now: number, remember:(value:Idle)=>void): Status {
    const archives = db.get<{n:number}>("SELECT count(*) n FROM archives WHERE uid=?",uid)!.n
    const result: Status = {now, account:digest("device/" + uid), invitation:keys.pending(uid,now),archives}
    if (request.history === true) result.history = db.archives(uid)
    const member = db.member(uid)
    if (!member) return result
    const {home,seat} = member
    const compact = record(request.parts)
    const partner = keys.partner(member)
    const recovery = member.help ? keys.pending(partner.uid,now) : undefined
    const common = {
      id:home, help:!!member.help, canHelp:!!partner.help,
      recovery:recovery?.kind==="recovery" && recovery.side==="owner" ? recovery.id : undefined,
    }
    const known=idle.get(home)
    if (known && request.home===home && request.revision===known.revision &&
        request.picture===undefined && (request.review!==home || request.reviewRevision===known.revision) &&
        !engine.due(known.clock,now) &&
        db.get("SELECT 1 FROM apartments WHERE id=? AND revision=?",home,known.revision)) {
      result.apartment={...common,revision:known.revision,creations:known.counts[seat]}
      return result
    }
    const book = db.load(home, compact ? "catalog" : "all")
    if (engine.tick(book.state,now)) db.save(home,book)
    const unchanged = request.home === home && request.revision === book.revision
    const counts=book.state.shelf.personal.map(items=>items.length)
    result.apartment = {...common,revision:book.revision,creations:counts[seat]}
    remember({revision:book.revision,counts,clock:engine.schedule(book.state)})
    if (request.review === home && (!unchanged || request.reviewRevision !== book.revision)) {
      result.apartment.review = book.state.shelf.personal[seat].map(({item,at})=>({
        at, title:item.kind==="note" && item.text ? item.text.slice(0,64) : item.title,
      }))
    }
    const fetch = compact && request.home === home && typeof request.picture === "string"
    if (!unchanged || fetch) {
      const screen = engine.project(book.state,seat,now)
      if (fetch) picture(db,result.apartment,screen,request.picture as string)
      if (!unchanged) {
        if (compact) sections(db,result.apartment,screen,request.home === home ? request.parts : {})
        result.apartment.screen = screen
      }
    }
    return result
  }
  function request(uid: string, body: unknown, now: number): Status {
    check(record(body))
    let memo:Idle|undefined
    const result=db.transaction(() => {
      if (body.command !== undefined) {
        const command = body.command
        check(record(command))
        db.once(uid,body.id,command,() => change(uid,command,now))
      }
      return read(uid,body,now,value=>{memo=value})
    })
    if (memo && result.apartment) {
      if (idle.size>=512) idle.delete(idle.keys().next().value!)
      idle.set(result.apartment.id,memo)
    }
    if (record(body.command) && (body.command.type==="unlink" || body.command.type==="confirm")) {
      db.sql.exec("PRAGMA wal_checkpoint(TRUNCATE)")
    }
    return result
  }

  // A widget gets opaque delivery IDs and a game title only. No messages,
  // strokes, secret picks or read state ever leave this boundary.
  function widget(uid: string, home: unknown): WidgetState | null {
    const member = db.member(uid)
    if (!member || member.home !== home) return null
    const {state} = db.load(member.home,"catalog")
    const {seat} = member
    const mail = state.post.letters.find(note => note.from !== seat && !note.open)
    const challenge = state.post.invites[seat]
    const invite = challenge?.status === "waiting" ? challenge : null
    return {
      home:member.home,partner:state.names[other(seat)],hug:state.post.hugs[seat]?.id,mail:mail?.id,
      game:invite ? gameTitles[invite.game] : undefined, challenge:invite?.id,
    }
  }
  return {request, peek:keys.peek, widget, erase}
}
export type Apartments = ReturnType<typeof apartments>
