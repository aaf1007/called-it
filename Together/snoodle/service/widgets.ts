import {check,record} from "../core.ts"
import {Database,digest,validToken} from "./database.ts"
import type {Apartments} from "./apartments.ts"

// The extension never needs the account session. Its narrow grant is bound
// to both a specific apartment and the session that issued it.
export function widgets(db: Database, rooms: Apartments) {
  db.sql.exec(`CREATE TABLE IF NOT EXISTS widgets(
    grantHash TEXT PRIMARY KEY,
    sessionHash TEXT NOT NULL REFERENCES sessions(key) ON DELETE CASCADE,
    home TEXT NOT NULL REFERENCES apartments(id) ON DELETE CASCADE
  ) STRICT;`)
  function link(session: string, uid: string, home: unknown) {
    const member = db.require(uid,home)
    const grant = digest("widget/" + session + "/" + member.home)
    db.run("INSERT OR IGNORE INTO widgets VALUES(?,?,?)",digest(grant),digest(session),member.home)
    return {grant}
  }
  function read(grant: unknown, input: unknown, now: number) {
    if (!validToken(grant) || !record(input)) return null
    const row = db.get<{uid:string,home:string}>(`SELECT uid,home FROM widgets
      JOIN sessions ON sessionHash=key WHERE grantHash=? AND expires>?`,digest(grant),now)
    if (!row || input.home !== row.home) return null
    if (input.hug !== undefined) {
      check(typeof input.hug === "string")
      rooms.request(row.uid,{id:input.hug, command:{type:"act",home:row.home,
        command:{area:"mail",action:{type:"hug"}}}},now)
    }
    return rooms.widget(row.uid,row.home)
  }
  return {link,read}
}
