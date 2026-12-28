import {record, type Seat} from "../core.ts"
import type {View} from "../doodle/server.ts"
import {digest, validToken} from "./database.ts"

export interface InkPrefix {
  base: string
  drawing: number
  // A lifted pen can now be a completed stroke in the transmitted suffix.
  lines: {seat:Seat, points:number, at?:number}[]
}

// Only the current projection is available here. The client supplies lengths
// and opaque hashes, never a drawing to look up or a history to retain.
export function compactInk(view:View, home:string, seat:Seat, parts:Record<string,string>, previous:unknown) {
  const scope = [home,seat,view.paper,view.session].join("/")
  const fingerprint = (key:string, values:unknown[]) =>
    values.length + "." + digest(scope + "/" + key + "/" + JSON.stringify(values))
  const remember = (key:string, values:unknown[]) => {
    if (values.length) parts[key] = fingerprint(key,values)
  }
  remember("ink",view.drawing)
  for (const by of [0,1] as const) remember("pen"+by,view.active[by]?.points ?? [])

  // Older clients echo all response parts. Only a new client adds this flag.
  if (!record(previous) || previous.inkV1 !== "1" || !validToken(previous["activity/doodle"])) return view
  function matched(key:string, values:unknown[], version:unknown, full?:string) {
    if (typeof version !== "string" || !/^[1-9]\d{0,5}\.[\w-]{43}$/.test(version)) return 0
    const count = parseInt(version,10)
    if (count > values.length) return 0
    if (count === values.length && full) return full === version ? count : 0
    return fingerprint(key,values.slice(0,count)) === version ? count : 0
  }
  const count = matched("ink",view.drawing,previous.ink,parts.ink)
  const drawing = view.drawing.slice(count)
  const active = [...view.active] as View["active"]
  const inkPrefix:InkPrefix = {base:previous["activity/doodle"],drawing:count,lines:[]}
  for (const by of [0,1] as const) {
    const key = "pen"+by
    const open = active[by]
    const points = open && matched(key,open.points,previous[key],parts[key])
    if (open && points) {
      active[by] = {...open,points:open.points.slice(points)}
      inkPrefix.lines.push({seat:by,points})
      continue
    }
    // Both pens may have closed between polls. Send any unmatched lines whole.
    for (let at=0;at<Math.min(2,drawing.length);at++) {
      if (inkPrefix.lines.some(line=>line.at===at)) continue
      const stroke = drawing[at]
      const length = matched(key,stroke.points,previous[key])
      if (!length) continue
      drawing[at] = {...stroke,points:stroke.points.slice(length)}
      inkPrefix.lines.push({seat:by,points:length,at})
      break
    }
  }
  return count || inkPrefix.lines.length ? {...view,drawing,active,inkPrefix} : view
}
