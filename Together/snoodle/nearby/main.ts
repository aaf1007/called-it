import {hostNearby,installBridge,joinSocket,launch,phone,readInvite,type Link,type LinkEvent} from "../../src/transport.ts"
import {other,Refusal,type Client,type GameId,type Mounted} from "../core.ts"
import {catalog} from "../games/catalog.ts"
import type {View} from "../games/server.ts"
import {mount} from "../games/view.ts"
import {refreshControls} from "../games/controls.ts"
import {nickname} from "../life/setup.ts"
import {primary,secondary,title} from "../ui/design.ts"
import {frames,Reader} from "./frames.ts"
import {Guest,Host,isGame,type Board,type Player} from "./play.ts"
import {approveScreen,inviteScreen,leaving,partners,proposal,returnPrompt,welcome} from "./room.ts"

const app=document.querySelector<HTMLElement>("#app")!
const cover=document.querySelector<HTMLElement>("#cover")!
const notice=document.querySelector<HTMLElement>("#toast")!
const isHost=!!launch
const first=isGame(launch?.selected)?launch.selected:""
const reader=new Reader(isHost?1:0)
const stored="snoodle.nearby"
let name=""
let banner=document.createElement("div")
let player:Player|undefined, link:Link|undefined
let board:Board|undefined, game:Mounted|undefined
let detail="", proposed:GameId|""=""
type Offer={type:"offer",game:GameId,number:number}
let pending:Offer|undefined, early:Offer|undefined, offerNumber=0
let hiding=false, covered=false, asking=false
let connecting=false, offline=false, approved=false
let unreachable=false,confirming=false
let url="", code="", ended=""
let noticeTimer=0, watch=0

// A reload reuses this tab's original invite and seat. No names, turns or
// answers are stored. Only a room served by the same phone can be resumed.
function currentInvite(){
  if(isHost || location.protocol!=="http:" || window!==window.top)return
  try{
    const candidate=new URL(location.href)
    if(!candidate.hash)candidate.hash=sessionStorage.getItem(stored) ?? ""
    const invitation=readInvite(candidate)
    if(!invitation || !new URLSearchParams(candidate.hash.slice(1)).has("ws"))return
    sessionStorage.setItem(stored,candidate.hash)
    history.replaceState(null,"",location.pathname)
    return invitation
  } catch {return readInvite(new URL(location.href)) ?? undefined}
}
const invitation=currentInvite()
const lastGame=stored+".page."+(invitation?.id ?? "")
function returningTo(){
  if(!invitation)return
  try{
    const page=sessionStorage.getItem(lastGame)
    if(page==="all" || page==="quest" || isGame(page))return page
  }catch{/* The current tab can still reconnect when storage is unavailable. */}
}
const rejoin=returningTo()

function toast(text:string){
  if(hiding || covered || ended)return
  clearTimeout(noticeTimer)
  notice.textContent=text
  notice.hidden=false
  noticeTimer=window.setTimeout(()=>{notice.hidden=true},2800)
}
let lastCover=""
function showCover(){
  let content=""
  if(hiding)content='<span class="sn-brand">snoodle</span>'
  else if(ended)content=title("Room closed",ended)+(isHost?primary("retry","New room")+secondary("quit","Back to Snoodle"):"")
  else if(asking)content=leaving(isHost)
  else if(unreachable)content=title("Can’t reach the room","Keep this tab open. Check that both phones are on the same Wi-Fi and the host still has Snoodle open.")+
    primary("reconnect","Try again")+secondary("ask","Leave room")
  else if(confirming && board)content=returnPrompt(board.names[1])
  else if(offline){
    const lost=isHost && !link
    content=title(lost?"Reconnect both phones":"Waiting for your partner",lost?
      "Join the same Wi-Fi and invite your partner back. Your progress is still on this phone.":
      "Keep both phones on the same Wi-Fi and reopen the original tab. The clock keeps running.")+
      (isHost && board?primary("reinvite","Invite again"):"")+secondary("ask","Leave room")
  }
  else if(covered)content=title("Welcome back","Your turn is covered. Timed games keep running.")+
    primary("continue","Continue playing")+secondary("ask","Leave room")
  else if(connecting){
    if(code && !approved)content=approveScreen(isHost,code,isHost?board?.names[1]:undefined)
    else if(url && !approved)content=inviteScreen(url,!!board)
    else content=title(approved?"Joining the games…":"Connecting…","Keep both phones on the same Wi-Fi.")+
      (board?secondary("ask","Leave room"):secondary("quit","Cancel"))
  }
  if(lastCover===content)return
  lastCover=content
  app.inert=!!content
  cover.hidden=!content
  if(content)notice.hidden=true
  cover.innerHTML=content?'<section data-kind="game" class="sn-body near-panel">'+content+'</section>':""
}

function send(payload:object){
  if(!link || !approved || offline)return
  for(const frame of frames(isHost?0:1,payload))link.send(frame)
}
function offer(id:GameId) {
  if(!link || !approved || offline)return false
  // A socket can go silent several seconds before the OS reports a drop.
  // Resend only the most recent invitation until the other phone has it.
  pending={type:"offer",game:id,number:++offerNumber}
  send(pending)
  return true
}

function receiveOffer(message:Offer){
  if(!board){
    early=message
    return
  }
  if(message.game!==detail){
    proposed=message.game
    showBanner()
  }else toast(board.names[other(board.seat)]+" is here for "+catalog[message.game].title+"!")
  send({type:"received",number:message.number,game:message.game})
}

function showBanner(){
  if(!board)return
  const {seat,names}=board
  const playing=isGame(detail)
  banner.className=playing?"near-banner":""
  banner.hidden=detail==="bloom" && !["ready","over"].includes(board.view.bloom.phase)
  refreshControls(banner,playing?(proposed?proposal(proposed,names[other(seat)]):""):partners(seat,names,proposed))
}

function open(target:string,inviting=false){
  if(!board || !player || ended)return
  game?.destroy()
  detail=target
  if(invitation){
    try{sessionStorage.setItem(lastGame,target)}catch{}
  }
  if(detail===proposed)proposed=""
  const page=document.createElement("div")
  page.className="sn-scroll sn-activity"+(isGame(detail)?" sn-match":"")
  banner=document.createElement("div")
  app.replaceChildren(banner,page)
  showBanner()
  const client:Client<View>={
    detail,
    get current(){return board!},
    now:()=>player!.now(),
    send:action=>player?.move(action) ?? Promise.resolve(false),
    open(route,to){open(route==="games" && to?to:"all",isGame(to))},
    back:()=>open("all"),invite:async id=>offer(id),
    handoff(){},hug:async()=>false,toast,
    haptic(style){if(isHost)phone({t:"haptic",style:style==="win"?"success":style})},
  }
  game=mount(page,client)
  if(inviting && isGame(target))offer(target)
}
function render(next:Board) {
  const initial=!board
  board={...next,nearby:"playing"}
  if(initial){
    connecting=false
    clearTimeout(watch)
    const entry=player instanceof Guest?(rejoin ?? player.start):first
    open(entry || "all")
    if(early){
      receiveOffer(early)
      early=undefined
    }
  }else {
    if(detail==="bloom")banner.hidden=!["ready","over"].includes(board.view.bloom.phase)
    game?.update()
  }
  if(initial || !cover.hidden)showCover()
}
function reset(){
  clearTimeout(watch)
  connecting=approved=asking=covered=offline=unreachable=confirming=false
  code=url=proposed=""
  pending=early=undefined
  const previous=link
  link=undefined
  previous?.close()
  reader.reset()
  game?.destroy()
  game=undefined
  player?.close()
  player=undefined
  board=undefined
  app.replaceChildren()
  notice.hidden=true
}
function finish(reason:string) {
  ended=reason
  reset()
  if(!isHost){
    try{
      sessionStorage.removeItem(stored)
      sessionStorage.removeItem(lastGame)
      if(invitation)sessionStorage.removeItem("called-it-seat-"+invitation.id)
    }catch{}
  }
  showCover()
}
function intro(){
  reset()
  ended=""
  if(!isHost && !invitation)return finish("Ask your partner to show you a new QR code in Snoodle.")
  app.innerHTML='<div class="sn-scroll">'+welcome(isHost,first,name,rejoin)+'</div>'
  showCover()
}
function packet(input:Record<string,unknown>){
  if(!isHost && input.type==="ready"){
    approved=true
    offline=false
    if(pending)send(pending)
    showCover()
  }
  if(!approved)return
  if(input.type==="badName" && !isHost)return finish("Choose a different nickname and scan the new code.")
  if(input.type==="offer" && isGame(input.game)){
    return receiveOffer({type:"offer",game:input.game,number:typeof input.number==="number"?input.number:0})
  }
  if(input.type==="received" && pending && pending.number===input.number && pending.game===input.game){
    pending=undefined
    if(board)toast("Invitation sent to "+board.names[other(board.seat)])
    return
  }
  try{player?.receive(input)}
  catch {finish("We couldn’t update this room. Start a fresh one together.")}
}
function ready(){
  approved=true
  offline=confirming=false
  if(board)connecting=false
  send({type:"ready"})
  if(pending)send(pending)
  showCover()
}

function handleEvent(event:LinkEvent){
  switch(event.t){
    case "ready":
      if(event.link)url=event.link
      clearTimeout(watch)
      if(!isHost && !board)offline=false
      break
    case "peer":
      code=event.code
      if(isHost && approved)return ready()
      break
    case "approved":return ready()
    case "data":{
      const input=reader.read(event.data)
      if(input)packet(input)
      return
    }
    case "left":case "offline":
      player?.disconnect()
      reader.reset()
      code=""
      offline=approved || !isHost
      break
    case "guestLeft":return finish("Your partner left. Your saved apartment hasn’t changed.")
    case "ended":
      if(!isHost && event.retryable)return pauseGuest()
      if(isHost && board)return lostListener()
      return finish(event.reason)
  }
  showCover()
}

function lostListener(){
  clearTimeout(watch)
  link?.close()
  link=undefined
  reader.reset()
  connecting=approved=confirming=false
  offline=true
  code=url=""
  showCover()
}

function hostRoom(){
  watch=window.setTimeout(()=>{
    if(board)lostListener()
    else finish("Check Wi-Fi and allow Snoodle to use your local network.")
  },18_000)
  link=hostNearby(handleEvent)
}

function replaceGuestLink(){
  if(!board || !(player instanceof Host) || !(confirming || (connecting && !approved)))return
  // Keep the old seat usable until the host explicitly requests a new code.
  // The native bridge rejects callbacks bearing the previous room ID.
  clearTimeout(watch)
  approved=confirming=offline=false
  connecting=true
  code=url=""
  link?.close()
  reader.reset()
  player.resumeAt(detail)
  showCover()
  hostRoom()
}

// A network timeout is local. Keep the tab's seat, editor and move queue
// intact. Sending an explicit departure here would end the host's game too.
function pauseGuest() {
  clearTimeout(watch)
  link?.close({rejoining:true})
  link=undefined
  reader.reset()
  player?.disconnect()
  code=""
  offline=unreachable=true
  showCover()
}
function connectGuest(){
  if(!invitation)return
  unreachable=false
  offline=!!board
  showCover()
  watch=window.setTimeout(pauseGuest,18_000)
  link=joinSocket(invitation,handleEvent)
}

function begin(){
  const text=app.querySelector<HTMLInputElement>("input")?.value.trim() ?? name
  try{name=nickname(text || (isHost?"Pup":"Kitten"))}
  catch(e){return toast(e instanceof Refusal?e.message:"Try a shorter nickname.")}
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
  const options={name,send,render,toast}
  player=isHost?new Host(options,first):new Guest(options)
  connecting=true
  showCover()
  if(!isHost)return connectGuest()
  hostRoom()
}

function click(e:MouseEvent){
  const target=e.target instanceof Element && e.target.closest<HTMLButtonElement>("[data-sn]")
  if(!target || hiding)return
  switch(target.dataset.sn){
    case "begin":begin();break
    case "copy":phone({t:"copy",link:url});toast("Link copied");break
    case "approve":if(code && isHost)link?.approve(code);break
    case "replace":if(board)replaceGuestLink();else {reset();begin()}break
    case "reinvite":if(isHost && offline && board){confirming=true;showCover()}break
    case "wait":confirming=false;showCover();break
    case "reissue":if(confirming)replaceGuestLink();break
    case "retry":intro();break
    case "reconnect":if(unreachable)connectGuest();break
    case "ask":asking=true;showCover();break
    case "continue":asking=covered=false;showCover();break
    case "quit":
      if(isHost){reset();phone({t:"dismiss"})}
      else finish("You’ve left the room. You can close this tab.")
      break
    case "accept":if(proposed)open(proposed);break
    case "decline":proposed="";showBanner();break
  }
}
app.addEventListener("click",click)
cover.addEventListener("click",click)
app.addEventListener("keydown",e=>{
  if(e.key==="Enter" && e.target instanceof HTMLInputElement && e.target.name==="player"){
    e.preventDefault()
    if(!connecting && !hiding)begin()
  }
})
function active(value:boolean){
  hiding=!value
  if(!value && board)covered=true
  showCover()
  if(value)player?.tick()
}
installBridge(active,()=>{})
document.addEventListener("visibilitychange",()=>active(!document.hidden))
window.addEventListener("pagehide",()=>active(false))
window.addEventListener("pageshow",()=>active(!document.hidden))
// A newly scanned link can reuse the same address and port. Changing only
// its fragment doesn't reload the page or read the new room automatically.
if(!isHost)window.addEventListener("hashchange",()=>{
  const url=new URL(location.href)
  const next=readInvite(url)
  if(!next || !new URLSearchParams(url.hash.slice(1)).has("ws"))return
  if(ended || unreachable || (!board && !connecting))return location.reload()
  history.replaceState(null,"",location.pathname)
  if(next.id!==invitation?.id)toast("Leave this room before opening a different invite.")
})
window.setInterval(()=>{if(!hiding && !ended && approved && !offline)player?.tick()},150)
intro()
