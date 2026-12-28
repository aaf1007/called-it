import {animal,art,E,G,heart,L,P,R,room,duo,svg,sym} from "../art.ts"
import {safe, type Mounted, type Route, type Stroke} from "../core.ts"
import type {Device,Draft} from "./device.ts"
import type {Session} from "./session.ts"

export interface UI {
  device: Device
  session: Session
  open(route: Route, detail?:string): void
  back():void
  handoff():void
  hold():void
  toast(text:string):void
  warning(error:unknown):void
}
export type Mount = (root:HTMLElement, ui:UI, detail:string) => Mounted

export const shapes = {
  back:"M15 5l-7 7 7 7", next:"M9 5l7 7-7 7", close:"M6 6l12 12M18 6L6 18", yes:"M4 13l5 5L20 6",
  switch:"M3 8h17l-4-4m5 12H4l4 4", lock:"M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5Z",
  options:"M3 6h6m4 0h8M3 12h10m4 0h4M3 18h4m4 0h10M11 4v4m4 2v4m-6 2v4",
  pen:"M4 20l4-1L20 7l-3-3L5 16Zm10-13 3 3", plus:"M5 12h14M12 5v14",
  gear:"M20 12l1 3-3 1-1 3-3-.4-2 2-2-2-3 .4-1-3-3-1 1-3-1-3 3-1 1-3 3 .4 2-2 2 2 3-.4 1 3 3 1ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  date:"M3 6h18v15H3Zm4-3v5m10-5v5M3 11h18m-12 4h6",
  help:"M6 8a6 6 0 0 1 12 0c0 4-6 3-6 7m0 4v1",
}
export const icon = (name:keyof typeof shapes) =>
  svg(L(shapes[name],"currentColor",2.45),"0 0 24 24","sn-icon")
export const button = (id:string,html:string,style="sn-soft",label="",attr="") =>
  `<button type="button" data-sn="${safe(id)}" class="${style}" ${label?'aria-label="'+safe(label)+'"':""} ${attr}>${html}</button>`
export const primary = (id:string,title:string,disabled=false) =>
  button(id,safe(title),"sn-primary","",disabled ? "disabled":"")
export const secondary = (id:string,title:string) => button(id,safe(title))
export const pressed = (yes:boolean) => 'aria-pressed="' + yes + '"'
export const title = (text:string,body="") => "<h1>"+safe(text)+"</h1>"+(body?"<p>"+safe(body)+"</p>":"")
export const row = (id:string,image:string,label:string,status="",kind="question") =>
  button(id,`<i>${art(image)}</i><span>${safe(label)}${status?"<small>"+safe(status)+"</small>":""}</span>${icon("next")}`,
    "sn-row","","data-kind=\"" + kind + "\"")
export const header = (name:string, right="") => '<header class="sn-header">' +
  button("back",icon("back"),"sn-circle","Back") + '<strong>' + safe(name) + '</strong>' + (right || '<i></i>') + '</header>'

const sofaPaint = {
  peach:["#ff9672","#ffb590","#ff9d6d","#e27e54","#ffb380","#fa8c68","#ffc198","#ffa478","#d8744f"],
  mint: ["#58b99e","#8bdbbe","#63c9ac","#379786","#9be4c9","#4bb89b","#a3e5d1","#77d5b8","#43aa91"],
  lilac:["#a497ec","#cfc4ff","#b1a2fc","#8671d1","#cabbff","#9f8de7","#d8d1ff","#b8a8fe","#8871d2"],
}
const tint = (pic:string,sofa:Draft["sofa"]) =>
  sofaPaint.peach.reduce((out,hex,i) => out.replaceAll(hex,sofaPaint[sofa][i]),pic)

export function sofaImage(key: Draft["sofa"]): string {
  const back = R(11,10,74,35,10,"#ffb590")+R(14,15,68,34,8,"#ff9d6d")
  const seat = R(7,35,82,20,6,"#e27e54")+R(7,34,82,15,6,"#ffb380")
  const arms = sym(48,0,R(27,27,17,27,6,"#fa8c68")+R(27,25,17,22,6,"#ffa478"))
  return svg(tint(back + seat + arms + G(63,29,R(-9,-10,19,19,4,"#ffdf61"),1,14),key),"0 0 96 59")
}
export const box = G(0,0,R(-34,-25,70,50,4,"#de8e47")+R(-35,-24,70,43,4,"#ffc875")+
  R(-7,-24,14,15,1,"#ffe5a7")+heart(0,4,.54)+P("M-35-24L-45-37H-9L0-24Z","#ffdd96")+
  P("M0-24L11-37H46L35-24Z","#ffe2a4")+L("M-29 11h9m-9 5h6","#e49d3c",3))

export const places = ["Plant","Cushion","Books"]
export function scene(draft: Pick<Draft,"sofa"|"character">, alone: boolean, spots = "",top = "") {
  const pic = room([0,0],"open")
  const half = G(225,262,animal(draft.character,"open"),1.19)+G(135,239,box,1.06,-6)
  const hero = alone ? pic.replace(G(195,266,duo([0,0],"open"),1.15),half) : pic
  return '<div class="sn-scene">'+tint(hero,draft.sofa)+
    (top || '<span class="sn-brand">snoodle</span>')+spots+'</div>'
}

export function lineArt(lines: Stroke[], height = 650) {
  return lines.map(({color,width,points}) => {
    const coords = points.map(([x,y]) => [Math.round(x*1000),Math.round(y*height)])
    if (!coords.length) return ""
    const paint = safe(color)
    return coords.length === 1 ? E(coords[0][0],coords[0][1],width*500,paint) :
      L("M"+coords.join("L"),paint,width*1000)
  }).join("")
}

const painted = new WeakMap<HTMLElement,string>()
// Replacing identical markup drops a tap in progress and VoiceOver's place.
export function paint(root:HTMLElement,html:string) {
  if (painted.get(root) === html) return
  painted.set(root,html)
  root.innerHTML = html
}
export function mounted(root:HTMLElement, draw:()=>void, handle:(id:string)=>unknown,
                        warn:(e:unknown)=>void, onClose?:()=>void):Mounted {
  let busy = false
  const listen = async (e:Event) => {
    const target = e.target instanceof Element && e.target.closest<HTMLButtonElement>("[data-sn]")
    if (!target || target.disabled || busy) return
    busy = true
    const wait = window.setTimeout(() => target.setAttribute("aria-busy","true"),300)
    try { await handle(target.dataset.sn!) } catch (error) { warn(error) }
    finally {
      busy = false
      window.clearTimeout(wait)
      target.removeAttribute("aria-busy")
    }
  }
  root.addEventListener("click",listen)
  draw()
  return {update:draw,destroy() {root.removeEventListener("click",listen);onClose?.()}}
}
