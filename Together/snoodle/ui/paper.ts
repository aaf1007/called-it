import {art,svg} from "../art.ts"
import {safe,type Creation} from "../core.ts"
import {lineArt} from "./design.ts"

export const dateLabel = (time:number) => new Date(time).toLocaleDateString(undefined,{
  month:"short",day:"numeric",year:"numeric",
})

export function itemIcon(item:Creation) {
  return {story:"notes",sketch:"closet",doodle:"heart",memory:"star",date:"movie",note:"mail"}[item.kind]
}

export function paper(item:Creation):string {
  const image = item.drawing?.length ? svg(lineArt(item.drawing),"0 0 1000 650","sn-drawing")
    : art(itemIcon(item),"sn-stamp")
  return '<article class="letter-paper">'+image+'<h2>'+safe(item.title)+'</h2>'+
    (item.text?'<div>'+safe(item.text)+'</div>':"")+'</article>'
}
