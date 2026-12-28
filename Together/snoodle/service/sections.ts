import {record} from "../core.ts"
import type {View as Paper} from "../doodle/server.ts"
import {compactInk} from "./inkDelta.ts"
import type {Apartment} from "../life/api.ts"
import type {Screen} from "../life/home.ts"
import {Database,digest} from "./database.ts"

// Match only the *projected* version. A private edit on the other phone
// must never change a version, nor should a version follow an account switch.
export function sections(db:Database, result:Apartment, screen:Screen, previous:unknown) {
  const parts: Record<string,string> = {}
  const same = (name:string,value:unknown) => {
    const key = digest(result.id+"/"+screen.seat+"/"+name+"/"+JSON.stringify(value))
    parts[name] = key
    return record(previous) && previous[name] === key
  }
  if (same("letters",screen.inbox.letters)) {
    // The native widget bridge needs only the first unopened delivery.
    const first = screen.inbox.letters.find(note => !note.item)
    screen.inbox.letters = first ? [first] : []
  }
  if (same("memories",screen.memories)) screen.memories = []
  else {
    // The room always has its latest framed doodle, even on a cold launch.
    const latest = screen.memories.find(m=>m.kind==="doodle")
    if (latest?.picture) {
      const drawing = db.picture(result.id,latest.picture)
      screen.memories = screen.memories.map(m=>m===latest ? {...m,drawing} : m)
    }
  }
  for (const [id,value] of Object.entries(screen.features)) {
    if (same("activity/"+id,value)) delete screen.features[id]
    else if (id==="doodle") screen.features[id] = compactInk(value as Paper,result.id,screen.seat,parts,previous)
  }
  result.parts = parts
}

// An opaque picture ID is not permission to fetch it. Authorize from the
// fresh projection, never directly from the table or a previously open page.
export function picture(db:Database, result:Apartment, screen:Screen, id:string) {
  const visible = screen.memories.some(m=>m.picture===id) ||
    screen.inbox.letters.some(m=>m.item?.picture===id)
  if (visible) result.picture = {id,ink:db.picture(result.id,id)}
}
