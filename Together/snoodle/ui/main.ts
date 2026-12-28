import "./base.css"
import {art,faceSVG} from "../art.ts"
import {check,other,record,Refusal,safe} from "../core.ts"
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
const ui:UI={device,session,handoff,hold,toast,warning,
  open:(route,detail)=>pages.open(route,detail),back:()=>pages.back()}
const pages=navigation(app,ui)
let toastTimer=0
let suspended=false
let moving=false
let ready=false
let privacy=false
let swapping=false
let broken=false
let slow=false
let blocked=""
let later=""
let misses=0
let lastHome=""
let lastAccount=""
let leavingOffline=false
let lastLink=""
let acknowledgedRecovery=""
let pollTimer=0

function toast(text:string) {
  clearTimeout(toastTimer)
  if(suspended || swapping || privacy || !ready || session.problem) {later=text;return}
  later=""
  notice.hidden=false
  notice.textContent=text
  toastTimer=window.setTimeout(()=>{notice.hidden=true},3150)
}
function warning(error:unknown) {
  // The cover already explains a lost connection. The change is saved and will be retried.
  if(session.problem && !leavingOffline)return
  device.haptic("error")
  const text=error instanceof Refusal || error instanceof Offline || error instanceof SignInNeeded ?
    error.message:"Couldn’t finish that. Try again."
  if(ready && !suspended && (swapping || privacy || leavingOffline))blocked=text
  else toast(text)
}

function cover() {
  const s=session.screen
  let content=""
  const trouble=blocked?'<p role="alert">'+safe(blocked)+"</p>":""
  if(suspended)content='<div class="sn-brand">snoodle</div>'
  else if(broken)content=title("Couldn’t open Snoodle","Your saved data hasn’t been replaced.")+
    primary("reload","Try again")+(device.native?secondary("classics","Original date-night games"):"")
  else if(!ready)content=art("home","sn-stamp")+title("Opening Snoodle…",slow?"Still checking your apartment.":"")+
    (slow && device.native?secondary("classics","Original date-night games"):"")
  else if(device.wifi && !device.signed) {
    const demo=device.wifi
    content=art("home","sn-stamp")+(demo.canJoin ?
      title("Play on two phones","Demo "+demo.demoId+" · Check that both phones show this number. This Wi-Fi demo is unencrypted. Use made-up notes and drawings only. Keep this tab open while you play.")+
        (demo.error?'<p role="alert">'+safe(demo.error)+'</p>':"")+
        primary("joinDemo",moving?"Joining…":"Join as "+demo.name,moving):
      title("Scan your own code",demo.error || "Scan a different QR code on each phone. Each code works once."))
  }
  else if(leavingOffline) {
    content=title("Sign out on this phone?",
      "Unsent drafts and changes on this phone will be cleared. Anything already delivered stays in the apartment.")+
      trouble+primary("confirmLogout","Sign out",moving)+secondary("stayOnline","Keep trying")
  } else if(session.problem instanceof Offline) {
    content=art("home","sn-stamp")+title("Let’s reconnect",device.wifi?
      "Keep this tab open and reconnect to the Mac’s Wi-Fi. If the demo ended, restart it and scan new codes.":
      session.needsConfirmation?
      "We couldn’t confirm the change to your apartment. We’ll check its status without sending the request again.":
      device.data.pending?"Your last change is saved. We’ll finish it when you’re back online.":
      "We’ll check the apartment before showing your private things.")+
      primary("retry","Try again",moving)
    if(device.signed && !device.wifi)content+=secondary("offlineLogout","Sign out on this phone")
    if(device.native)content+=secondary("classics","Original date-night games")
  } else if(swapping && s) {
    const next=other(s.seat)
    content=faceSVG(s.characters[next],"open",s.looks[next])+title("Pass to "+s.names[next],"Your turn is covered.")+trouble+
      primary("take","I’m ready",moving)+secondary("stay","Cancel handoff")
  } else if(privacy) {
    const name=session.local && s ? "Continue as "+s.names[s.seat] : "Continue"
    content=art("home","sn-stamp")+title("Welcome back")+trouble+
      primary("resume",name,moving)+(s && session.local ? secondary("swap","Switch partner"):"")
  } else if(s && !session.local && session.status?.apartment?.recovery &&
    acknowledgedRecovery!==session.status.apartment.recovery) {
    content=art("mail","sn-stamp")+title("Was this you?",
      "Your partner made a recovery key. If they approve a new account and that person confirms, this account will lose access to the apartment.")+
      trouble+primary("stopHelp","Turn off partner help",moving)+secondary("aware","I asked for help")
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
  if(!content && later)toast(later)
}

function changed() {
  const home=session.home ?? ""
  if(home!==lastHome && !(session.problem instanceof Offline)){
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
  // A fresh invitation belongs to the tap, even when checking the previous
  // session signs us out. A widget destination belongs to the old account.
  const newInvite=session.problem instanceof SignInNeeded && !!device.origin &&
    lastLink.startsWith(device.origin+"/invite#")
  if(session.problem instanceof SignInNeeded) {
    session.problem=undefined
    privacy=false
  }
  const signedOut=!!lastAccount && !session.status && !session.local
  if (signedOut) {
    leavingOffline=false
    privacy=false
    if(!newInvite)lastLink=""
    later=""
    notice.hidden=true
    notice.textContent=""
  }
  lastAccount=session.status?.account ?? ""
  if(device.wifi && !device.signed)pages.clear()
  else pages.update(signedOut)
  if(newInvite && ready && !suspended)void follow().catch(warning)
  if(!pollTimer && ready && session.active)schedule()
  cover()
}
session.onChange=changed
session.onWarning=warning
// A change that finished after a reconnect. Its page may still hold the draft.
session.onReplay=change=>{
  const command=record(change) && change.type==="act" && record(change.command) ? change.command : undefined
  const action=command?.area==="mail" && record(command.action) ? command.action : undefined
  if(action?.type!=="write" || !session.home)return
  pages.open("notes")
  toast(record(action.item) && action.item.kind==="gift" ? "Your surprise was sent." : "Your note was sent.")
}
function handoff() {
  if(!session.local || !session.screen)return
  swapping=true
  cover()
}
// Resuming a shared phone asks who is holding it before showing a page.
function hold() {
  privacy=true
  cover()
}
function schedule() {
  clearTimeout(pollTimer)
  pollTimer=0
  if(!ready || suspended || !session.active || leavingOffline)return
  const {route}=pages.page
  const live=route==="games" || route==="doodle"
  const ms=session.problem ? (misses<3 ? 700 : 5000) : live ? 175 : session.local ? 475 : route==="apartment" ? 430 : 1150
  pollTimer=window.setTimeout(async()=>{
    if(suspended)return
    try {
      await session.refresh()
      misses=0
      if(lastLink && !suspended && !privacy && !swapping)await follow()
    } catch(e){
      misses=e instanceof Offline ? misses+1 : 0
      warning(e)
    } finally {schedule()}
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
  blocked=""
  cover()
  try {
    switch(target.dataset.sn){
      case "joinDemo":
        if(await device.joinDemo())await session.refresh()
        break
      case "offlineLogout":leavingOffline=true;break
      case "stayOnline":leavingOffline=false;break
      case "confirmLogout":
        await session.exit()
        privacy=leavingOffline=false
        lastLink=""
        break
      case "retry":case "resume":await resume();break
      case "aware":acknowledgedRecovery=session.status?.apartment?.recovery ?? "";break
      case "stopHelp":await session.command({type:"consent",home:session.home,value:false});break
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
  // The shared-phone apartment stays saved. "Resume on one phone" returns to it.
  if(session.local) {
    // Save the incoming key with the mode switch, before checking the online
    // account. A failed sync or a restart must not discard the invitation.
    device.data.key=key
    await session.exit()
  }
  if(session.active && !session.status) {
    try {await session.refresh()}
    catch(error){
      if(error instanceof Offline && !lastLink)lastLink=href
      if(!(error instanceof SignInNeeded))throw error
    }
  }
  check(!session.home,"You already have an apartment. Check who sent you this link.")
  check(session.status?.invitation?.key!==key,"This is the spare key you created.")
  device.data.key=key
  await device.save()
  pages.update(true)
}

window.snoodleLink=href=>{
  if(device.wifi)return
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
window.addEventListener("online",()=>{if(ready && !suspended && !leavingOffline && session.problem)void session.refresh().catch(warning)})
async function start() {
  cover()
  setTimeout(()=>{slow=true;if(!ready)cover()},2500)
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
void start().catch(()=>{broken=true;cover()})
