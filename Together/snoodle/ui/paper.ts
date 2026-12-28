import {art,svg} from "../art.ts"
import {safe,type Creation} from "../core.ts"
import {lineArt} from "./design.ts"
import type {Session} from "./session.ts"

export const dateLabel = (time:number) => new Date(time).toLocaleDateString(undefined,{
  month:"short",day:"numeric",year:"numeric",
})

export function itemIcon(item:Creation) {
  return {story:"notes",sketch:"closet",doodle:"heart",memory:"star",date:"movie",note:"mail"}[item.kind]
}

export function paper(item:Creation,session?:Session):string {
  const scheduled = item.kind==="date" && item.text && Date.parse(item.text)
  const text = typeof scheduled==="number" && Number.isFinite(scheduled)
    ? new Date(scheduled).toLocaleString(undefined,{dateStyle:"full",timeStyle:"short"}) : item.text
  const drawing = item.drawing ?? (item.picture ? session?.drawing(item.picture) : undefined)
  const height = item.kind==="sketch" ? 762.5 : item.kind==="doodle" && item.title!=="A little drawing" ? 850 : 650
  const image = drawing?.length ? svg(lineArt(drawing,height),"0 0 1000 "+height,"sn-drawing")
    : item.picture ? '<p role="status">'+(drawing===null ? "This drawing is no longer available." : "Opening drawing…")+"</p>"
    : art(itemIcon(item),"sn-stamp")
  return '<article class="letter-paper">'+image+'<h2>'+safe(item.title)+'</h2>'+
    (text?'<div>'+safe(text)+'</div>':"")+'</article>'
}
