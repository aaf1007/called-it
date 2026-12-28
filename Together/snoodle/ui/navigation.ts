import {art} from "../art.ts"
import {gameIds,other,safe,type Client,type Mounted,type Route,type Snapshot} from "../core.ts"
import {mount as apartment} from "../apartment/view.ts"
import {mount as dates} from "../dates/view.ts"
import {mount as doodle} from "../doodle/view.ts"
import {mount as games} from "../games/view.ts"
import {home,journey,closet,daily,streak} from "../today/index.ts"
import {button,icon,type Mount,type UI} from "./design.ts"
import {account} from "./account.ts"
import {entrance} from "./entrance.ts"
import {inbox} from "./inbox.ts"
import {notes,badges} from "./notes.ts"
import {play} from "./play.ts"
import {waiting} from "./waiting.ts"
import {keepsakes,settings} from "./privacy.ts"
import "./navigation.css"

type Page = Exclude<Route,"classics">
type Activity = "apartment" | "dates" | "games" | "doodle"
type Position = {route:Page,detail:string}
const first:Position = {route:"home",detail:""}
const tabs = [
  ["home","home","Home"],["journey","map","Journey"],["play","play","Play"],
  ["notes","notes","Notes"],["closet","closet","Closet"],
] as const
const labels = {apartment:"Our apartment",dates:"Date Match",doodle:"Doodle Together",games:"Games"}

function activity<V>(name:Activity,mount:(root:HTMLElement,client:Client<V>)=>Mounted):Mount {
  return (root,ui,detail)=>{
    const {session,device}=ui
    const seat=session.screen!.seat
    const id=session.home
    let alive=true
    const valid=()=>alive && id===session.home && seat===session.screen?.seat
    const read=():Snapshot<V>=>{
      const s=session.screen!
      return {...s,view:s.features[name] as V,nearby:device.native && session.local?"available":undefined}
    }
    // A controller may flush a private edit as it is destroyed. Give it its
    // last snapshot for cleanup but never let it write to a new pairing.
    let last=read()
    const client:Client<V>={
      get current(){return valid() ? last=read() : last},
      detail,now:()=>session.now(),
      send:async action=>valid() && await session.send(name,action),
      open:(route,detail)=>{if(valid())ui.open(route,detail)},
      back:()=>{if(valid())ui.back()},
      handoff:()=>{if(valid())ui.handoff()},
      toast:text=>{if(valid())ui.toast(text)},
      haptic:style=>{if(valid())device.haptic(style)},
      nearby:game=>{if(valid() && game==="bloom" && session.local)void device.nearby(game).catch(ui.warning)},
      async invite(game){
        if(!valid() || !await session.send("mail",{type:"invite",game}))return false
        client.toast("Invitation sent to "+last.names[other(seat)]+"!")
        client.haptic("win")
        return true
      },
      async hug(){
        if(!valid() || !await session.send("mail",{type:"hug"}))return false
        client.toast("Hug sent!")
        return true
      },
    }
    const panel=mount(root,client)
    return {update:()=>panel.update(),destroy(){panel.destroy();alive=false}}
  }
}
const views:Record<Page,Mount>={
  home,journey,closet,daily,streak,play,inbox,notes,keepsakes,settings,account,
  games:activity("games",games), apartment:activity("apartment",apartment),
  dates:activity("dates",dates),doodle:activity("doodle",doodle),
}

export function navigation(app:HTMLElement,ui:UI) {
  let page=first
  let stack:Position[]=[]
  let mounted:Mounted|undefined
  let identity=""
  const {session,device}=ui
  const clear=()=>{
    mounted?.destroy()
    mounted=undefined
    app.replaceChildren()
  }
  function navbar(route:Page) {
    const nav=document.createElement("nav")
    nav.className="sn-nav"
    nav.ariaLabel="Snoodle"
    nav.innerHTML=tabs.map(([name,picture,label])=>button(name,
      "<span>"+art(picture)+(name==="notes" || name==="play"?"<i hidden></i>":"")+"</span>"+label,
      "",label,name===route?'aria-current="page"':"")).join("")
    nav.onclick=e=>{
      const target=e.target instanceof Element && e.target.closest<HTMLButtonElement>("[data-sn]")
      if(!target)return
      device.haptic()
      open(target.dataset.sn as Page)
    }
    app.append(nav)
  }

  function top(name:Activity) {
    const header=document.createElement("header")
    header.className="sn-header sn-sub"
    const tool=session.local ? button("swap",icon("switch"),"sn-circle","Switch partner") :
      button("inbox",art("mail")+"<i hidden></i>","sn-circle","Inbox")
    header.innerHTML=button("back",icon("back"),"sn-circle","Back")+"<strong>"+safe(labels[name])+"</strong>"+tool
    header.onclick=e=>{
      const target=e.target instanceof Element && e.target.closest<HTMLButtonElement>("[data-sn]")
      if(!target)return
      switch(target.dataset.sn){
        case "back":return back()
        case "swap":return ui.handoff()
        case "inbox":return open("inbox")
      }
    }
    app.append(header)
  }
  function update(force=false) {
    const {screen}=session
    // Leave the page under its cover until the apartment has been checked
    // again. A different account, home or seat still clears it below.
    if(session.problem && !screen)return
    const key=screen ? session.home+"/"+screen.seat : ""
    if (!screen && !session.status && (page.route==="account" || page.route==="keepsakes")) {
      page=first
      stack=[]
      force=true
    }
    if(key!==identity){
      if(!screen || !identity || !key.startsWith(identity.slice(0,-1))) {
        page=first
        stack=[]
      }
      identity=key
      force=true
    }
    if(mounted && !force)mounted.update()
    else {
      clear()
      const root=document.createElement("div")
      root.className="sn-scroll"
      const {route,detail}=page
      const signedPage=session.status && (route==="account" || (route==="keepsakes" && detail==="archive"))
      if(!screen && !signedPage){
        app.append(root)
        mounted=entrance(root,ui)
        return
      }
      const game=route==="games" && gameIds.some(id=>id===detail)
      if(game)root.classList.add("sn-match")
      else if(Object.hasOwn(labels,route))top(route as Activity)
      if(game || Object.hasOwn(labels,route))root.classList.add("sn-activity")
      app.append(root)
      if(tabs.some(([name])=>name===route) && !(route==="notes" && detail))navbar(route)
      mounted=views[route](root,ui,detail)
    }
    const dot=app.querySelector<HTMLElement>(".sn-nav [data-sn=notes] i,.sn-sub i")
    if(dot && screen)dot.hidden=!badges(screen)
    const playDot=app.querySelector<HTMLElement>(".sn-nav [data-sn=play] i")
    if(playDot && screen) {
      const count=waiting(screen).length
      playDot.hidden=!count
      if (count) playDot.closest("button")!.setAttribute("aria-description",count+" waiting for you")
      else playDot.closest("button")!.removeAttribute("aria-description")
    }
  }
  function open(route:Route,detail="") {
    if(route==="classics")return device.classics()
    if(!session.screen && !(session.status && (route==="account" || (route==="keepsakes" && detail==="archive"))))return
    if(!detail && tabs.some(([name])=>name===route))stack=[]
    else if(!(route==="games" && page.route==="games")){
      stack=stack.filter(p=>p.route!==route || p.detail!==detail)
      stack.push(page)
    }
    page={route,detail}
    update(true)
  }
  function back() {
    page=stack.pop() ?? first
    update(true)
  }
  return {update,open,back,clear,get page(){return page}}
}
