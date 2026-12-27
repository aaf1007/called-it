import "./base.css"
import {art,faceSVG} from "../art.ts"
import {check,other,Refusal} from "../core.ts"
import {engine} from "../library.ts"
import {primary,secondary,title,type UI} from "./design.ts"
import {Device,fresh,Offline,SignInNeeded} from "./device.ts"
import {keyFromLink} from "./key.ts"
import {widgetLink} from "./links.ts"
import {navigation} from "./navigation.ts"
import {Session} from "./session.ts"

const app=document.querySelector<HTMLElement>("#app")!
const veil=document.querySelector<HTMLElement>("#cover")!
const notice=document.querySelector<HTMLElement>("#toast")!
const device=new Device()
const session=new Session(device,engine)
const ui:UI={device,session,handoff,toast,warning,
  open:(route,detail)=>pages.open(route,detail),back:()=>pages.back()}
const pages=navigation(app,ui)
let toastTimer=0
let suspended=false
let moving=false
let ready=false
let privacy=false
let swapping=false
let lastHome=""
let lastLink=""
let pollTimer=0

function toast(text:string) {
  clearTimeout(toastTimer)
  if(suspended || swapping || privacy)return
  notice.hidden=false
  notice.textContent=text
  toastTimer=window.setTimeout(()=>{notice.hidden=true},3150)
}
function warning(error:unknown) {
  if(error instanceof Offline && session.problem)return
  device.haptic("error")
  toast(error instanceof Refusal || error instanceof Offline || error instanceof SignInNeeded ?
    error.message:"Couldn’t finish that. Try again.")
}

function cover() {
  const s=session.screen
  let content=""
  if(suspended)content='<div class="sn-brand">snoodle</div>'
  else if(!ready)content=art("home","sn-stamp")+title("Opening Snoodle…")
  else if(session.problem instanceof Offline) {
    content=art("home","sn-stamp")+title("Let’s reconnect","We’ll check the apartment before showing your private things.")+
      primary("retry","Try again",moving)
    if(device.native)content+=secondary("classics","Original date-night games")
  } else if(swapping && s) {
    const next=other(s.seat)
    content=faceSVG(s.characters[next],"open",s.looks[next])+title("Pass to "+s.names[next],"Your turn is covered.")+
      primary("take","I’m ready",moving)+secondary("stay","Cancel handoff")
  } else if(privacy) {
    const name=session.local && s ? "Continue as "+s.names[s.seat] : "Continue"
    content=art("home","sn-stamp")+title("Welcome back")+
      primary("resume",name,moving)+(s && session.local ? secondary("swap","Switch partner"):"")
  }
  app.inert=!!content
  if(content)notice.hidden=true
  veil.hidden=!content
  const markup=content?'<div class="sn-body sn-center sn-curtain">'+content+'</div>':""
  if(veil.dataset.state!==markup){
    veil.dataset.state=markup
    veil.innerHTML=markup
    if(content && !suspended)veil.querySelector("button")?.focus({preventScroll:true})
  }
}

function changed() {
  const home=session.home ?? ""
  if(home!==lastHome){
    const ended=lastHome && !home && session.status
    swapping=false
    lastHome=home
    if(session.status?.apartment && (device.data.key || device.data.draft.name || device.data.guestName)){
      delete device.data.key
      delete device.data.guestName
      device.data.draft=fresh()
      void device.save().catch(warning)
    }
    if(ended)toast("This apartment is closed. Your private archive is ready.")
  }
  if(session.problem instanceof SignInNeeded) {
    session.problem=undefined
    privacy=false
    delete device.data.pending
    void device.save().catch(warning)
  }
  pages.update()
  if(!pollTimer && ready && session.active)schedule()
  cover()
}
session.onChange=changed
session.onWarning=warning
function handoff() {
  if(!session.local || !session.screen)return
  swapping=true
  cover()
}
function schedule() {
  clearTimeout(pollTimer)
  pollTimer=0
  if(!ready || suspended || !session.active)return
  const {route}=pages.page
  const live=route==="games" || route==="doodle"
  const ms=session.problem ? 5000 : live ? 175 : session.local ? 475 : route==="apartment" ? 430 : 1150
  pollTimer=window.setTimeout(async()=>{
    if(suspended)return
    try {await session.refresh()}
    catch(e){warning(e)}
    finally {schedule()}
  },ms)
}
async function resume() {
  if(session.active)await session.refresh()
  if(suspended)return
  privacy=false
  if(lastLink)await follow()
}
veil.onclick=async e=>{
  const target=e.target instanceof Element && e.target.closest<HTMLButtonElement>("[data-sn]")
  if(!target || moving || suspended)return
  moving=true
  try {
    switch(target.dataset.sn){
      case "retry":case "resume":await resume();break
      case "stay":swapping=false;break
      case "swap":handoff();break
      case "take":await session.switchSeat();swapping=false;privacy=false;break
      case "reload":location.reload();break
      case "classics":device.classics();break
    }
  } catch(error){warning(error)}
  finally{moving=false;cover();schedule()}
}
async function follow() {
  const href=lastLink
  lastLink=""
  if(!href)return
  if(href.startsWith("snoodle:")){
    const {route,detail}=widgetLink(new URL(href),session.home,session.screen)
    pages.open(route,detail)
    return
  }
  const key=keyFromLink(href,device.origin)
  check(!session.home && !session.status?.invitation,"You already have an apartment or an invitation in progress.")
  device.data.key=key
  await device.save()
  pages.update(true)
}

window.snoodleLink=href=>{
  lastLink=href
  if(!ready || suspended || swapping || privacy)return
  void resume().catch(warning).finally(cover)
}
function active(value:boolean) {
  if(!value){
    suspended=true
    privacy=privacy || !!session.screen || !!session.status
    clearTimeout(pollTimer)
    cover()
    return
  }
  if(!suspended)return
  suspended=false
  cover()
  if(!ready)return
  if(!privacy && lastLink)void resume().catch(warning).finally(cover)
  schedule()
}
window.snoodleActive=active
document.addEventListener("visibilitychange",()=>active(!document.hidden))
window.addEventListener("pagehide",()=>active(false))
window.addEventListener("pageshow",()=>active(!document.hidden))
window.addEventListener("online",()=>{if(ready && !suspended && session.problem)void session.refresh().catch(warning)})
async function start() {
  cover()
  const url=await device.launch()
  lastLink ||= url ?? ""
  if(location.hash && !device.native)history.replaceState(null,"",location.pathname)
  if(session.active)await session.refresh().catch(warning)
  if(session.local)privacy=true
  ready=true
  changed()
  if(lastLink && !suspended && !session.problem && !privacy)await follow().catch(warning)
  schedule()
}
void start().catch(()=>{
  veil.hidden=false
  veil.innerHTML='<div class="sn-body sn-center">'+title("Couldn’t open Snoodle","Your saved data hasn’t been replaced.")+
    primary("reload","Try again")+'</div>'
})
