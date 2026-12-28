import {art} from "../art.ts"
import {check, other, safe, type Memory} from "../core.ts"
import {promises} from "../life/setup.ts"
import {dailyLetter, type Envelope} from "../life/mail.ts"
import type {Screen} from "../life/home.ts"
import type {View as Room} from "../apartment/server.ts"
import {button,header,icon,mounted,paint,places,primary,row,scene,secondary,title,type Mount} from "./design.ts"
import {fresh,type Draft} from "./device.ts"
import {input,spots,sofas} from "./move.ts"
import {dateLabel,itemIcon,paper} from "./paper.ts"
import "./notes.css"

export function badges(s:Screen):number {
  const {letters,hug,invite} = s.inbox
  return letters.filter(m => !m.item || (m.from === s.seat && m.loved && !m.thanked)).length +
    Number(!!hug) + Number(invite?.status === "waiting")
}

const folders = [
  ["Letters","mail","#ffbb40","#ec9134","#fff2cc"],["Surprises","gift","#fe97ab","#ef5578","#ffe5ee"],
  ["Answers","question","#64ccff","#369ae5","#e9f7ff"],["Game nights","play","#b4a3ff","#8e72fc","#efe7ff"],
]
function file(i:number,n:number) {
  const [name,picture,front,back,sheet] = folders[i]
  const pair = art(["heart","star","mail","heart"][i])
  return button("folder/"+i,`<div class="files" style="--file:${front};--back:${back};--paper:${sheet}">
    <i>${art(picture)}</i><i>${pair}</i><div><b>${name}</b><small>${n} ${n===1?"item":"items"}</small></div></div>`,
    "folder",name+", "+n+" items")
}

function currentMoment(s:Screen):string {
  const incoming = dailyLetter(s)
  return incoming ? "letter/"+incoming.id : "compose"
}

function noteStatus(s:Screen,letter:Envelope):string {
  const mine = letter.from === s.seat
  if (letter.loved) return mine ? "They sent a heart!" : "Heart sent!"
  if (!s.plan.done.includes("note") && s.day === letter.day) {
    return mine ? "Reading is private. A reply or heart from " + safe(s.names[other(s.seat)]) + " finishes today’s note." :
      "Reading is private. Send a heart or write back to finish today’s note."
  }
  return mine ? "Only a heart tells you they’ve seen it." : "Only tapping the heart sends a reaction."
}

function readyChest(s:Screen):string {
  return s.plan.done.length === 3 && !s.plan.opened ? primary("chest","Open daily chest") : ""
}

function memoryList(s:Screen,folder:number) {
  return s.memories.filter(m => folder===2 ? m.id.startsWith("daily/question/") : !m.id.startsWith("daily/question/"))
}

export const notes:Mount = (root,ui,detail) => {
  const {session,device} = ui
  const initial = session.screen!
  let page = detail === "today" ? currentMoment(initial) : detail
  let folder = -1
  let spot = -1
  let method:Draft["method"] = "hunt"
  const clues = fresh().clues
  let message:Memory|undefined
  let sent = ""
  let index = 0
  const navigate = (next:string) => {
    page = next
    draw()
    root.scrollTop=0
  }

  function library(s:Screen,partner:string) {
    const {letters} = s.inbox
    const counts = [letters.filter(x=>!x.gift).length, letters.filter(x=>x.gift).length,
      memoryList(s,2).length, memoryList(s,3).length]
    const badge = badges(s)
    return '<div class="sn-body notes-files"><div class="folder-heading"><h1>Notes</h1>'+
      button("inbox",art("mail")+(badge?'<b>'+badge+'</b>':""),"folder-mail","Inbox")+
      '</div><p>The things you’ve shared with '+safe(partner)+'.</p>'+
      '<div class="files-grid">'+counts.map((n,i)=>file(i,n)).join("")+'</div>'+
      button("compose",icon("pen")+"Write a note","sn-primary")+
      secondary("draw","Doodle together")+'</div>'
  }

  function letterBox(s:Screen,letter:Envelope,partner:string) {
    const fromYou = letter.from === s.seat
    if (!letter.item) {
      const {sofa} = (s.features.apartment as Room).room
      const method = letter.search
      const hide = method && method.method !== "instant"
      const clue = hide ? (method.hint ?? method.clue ?? "Tap the question marks to find it.") : ""
      const tip = hide && method.tried.length ? '<small>Nothing there. Try another spot.</small>' : ""
      return '<div class="sn-entrance">'+scene({sofa:sofas[sofa],character:0},false,
        hide ? spots(null,method.tried) : "",'<div class="scene-top">'+button("back",icon("back"),"sn-circle","Back")+'</div>')+
        '<section class="sn-body" data-kind="note">'+art(hide?"gift":"mail","sn-stamp")+
        title(hide ? partner+" hid something" : "A note from "+partner, clue||"Opening it is private. A heart is up to you.")+
        tip + (hide && !method.hint ? secondary("help","Give me a hint") : "")+primary("open",hide?"Just open it":"Open envelope")+"</section></div>"
    }
    return header("Envelope") + '<section class="sn-body sn-center" data-kind="note">'+
      '<div class="sn-chip">'+(fromYou?"For ":"From ")+safe(partner)+" · "+dateLabel(letter.at)+"</div>"+
      paper(letter.item,session)+"<p>"+noteStatus(s,letter)+"</p><footer class=\"sn-footer\">"+readyChest(s)+
      (!fromYou && !letter.loved ? button("heart",art("heart")+"Send a heart","sn-primary heart-back"):"")+
      secondary(fromYou?"back":"compose",fromYou?"Done":"Write back")+"</footer></section>"
  }
  function draw() {
    const s=session.screen!
    const partner=s.names[other(s.seat)]
    const {letters}=s.inbox
    if (root.querySelector("textarea:focus,input:focus")) return
    if (page==="") { paint(root,library(s,partner));return }
    if (page.startsWith("letter/")) {
      const letter = letters.find(m=>m.id===page.slice(7))
      if (letter) { paint(root,letterBox(s,letter,partner));return }
    }
    let body = ""
    if (page==="list") {
      const rows = folder<2 ? letters.filter(m=>m.gift===!!folder).map(m =>
        row("letter/"+m.id,m.loved?"heart":m.gift?"gift":"mail",(m.from===s.seat?"To ":"From ")+partner,
          (!m.item?"Sealed · ":"")+dateLabel(m.at),"note")):
        memoryList(s,folder).map(m=>row("memory/"+m.id,itemIcon(m),m.title,dateLabel(m.at)))
      body = title(folders[folder][0])+(rows.length?rows.join(""):"<p>Make your first one together.</p>")+
        primary(["compose","gift","question","games"][folder],["Write a note","Hide a surprise","Today’s question","Choose a game"][folder])
    } else if(page==="memory" && message) {
      body = paper(message,session)+secondary("keep","Review keepsakes")
    } else if (page==="compose") {
      body = art("mail","sn-stamp")+title("A note for "+partner,"What would make them smile today?")+
        '<textarea name="letter" aria-label="Your note" rows="6" maxlength="500" placeholder="I was just thinking…">'+
        safe(session.prefs.note ?? "")+'</textarea>'+primary("send","Send note",!session.prefs.note?.trim())+
        secondary("gift","Hide a surprise instead")
    } else if (page==="gift") {
      body = title("A surprise for "+partner)+promises.map(([name,text],i) =>
        row("present/"+i,["tea","movie","heart"][i],name,text,"note")).join("")
    } else if (page==="hide") {
      const {sofa} = (s.features.apartment as Room).room
      const modes = ["instant","hunt","clue"]
      body = title("How will they find it?",promises[index][0]) +
        '<div class="move-tabs">'+modes.map((key,i)=>button("method/"+key,["Instant","Hunt","Clue"][i],
          "","","aria-pressed="+(method===key))).join("")+"</div>"
      if (method==="instant") body += art("gift","sn-stamp")+primary("hide","Send surprise")
      else body += scene({character:0,sofa:sofas[sofa]},false,spots(spot),"<div></div>")+
        '<div class="move-tabs">'+places.map((label,i) => button("spot/"+i,label,"","","aria-pressed="+(spot===i))).join("")+
        "</div>"+(method==="clue" && spot>=0 ? input("hint","Your clue",clues[spot],'maxlength="80"') : "")+
        primary("hide","Hide it here",spot<0)
    } else if (page==="sent") {
      const tip = s.plan.done.includes("note") ? "You can find it in Notes." :
        "A heart or note back from "+partner+" will finish today’s note."
      body = art("heart","sn-stamp")+title(sent,tip)+readyChest(s)+
        (s.mode==="local"?primary("swap","Pass to "+partner):primary("home","Back home"))+secondary("notes","View notes")
    }
    paint(root,header("Notes")+'<div class="sn-body notes-body" data-kind="note">'+body+"</div>")
  }
  const listener = (e:Event) => {
    if(e.target instanceof HTMLInputElement && e.target.name==="hint") clues[spot]=e.target.value
    if (e.target instanceof HTMLTextAreaElement) {
      session.prefs.note=e.target.value
      const send=root.querySelector<HTMLButtonElement>("[data-sn=send]")
      if (send) send.disabled=!e.target.value.trim()
      void device.save().catch(ui.warning)
    }
  }
  root.addEventListener("input",listener)
  return mounted(root,draw,async id => {
    const s = session.screen!
    const [act,value] = id.split("/")
    const letter = s.inbox.letters.find(m=>m.id===page.slice(7))
    switch(act) {
      case "back":
        if(page==="hide")return navigate("gift")
        if(folder>=0 && page!=="list")return navigate("list")
        if(!detail && page) { folder=-1;return navigate("") }
        return ui.back()
      case "inbox":return ui.open("inbox")
      case "question":return ui.open("daily","question")
      case "chest":return ui.open("daily","chest")
      case "games":return ui.open("games")
      case "home":return ui.open("home")
      case "swap":ui.open("home");return ui.handoff()
      case "keep":return ui.open("keepsakes")
      case "notes":return ui.open("notes")
      case "draw":return ui.open("doodle")
      case "folder":folder=Number(value);return navigate("list")
      case "compose":case "gift":return navigate(act)
      case "memory":message=s.memories.find(m=>m.id===id.slice(7));return navigate("memory")
      case "present":index=Number(value);spot=-1;return navigate("hide")
      case "method":method=value as Draft["method"];return draw()
      case "help":if(letter)return session.send("mail",{type:"hint",id:letter.id});return
      case "spot":
        if(page==="hide") {spot=Number(value);return draw()}
        if(!letter?.search || letter.search.method==="instant")return
        if(await session.send("mail",{type:"look",id:letter.id,spot:Number(value)}) &&
          session.screen?.inbox.letters.some(m=>m.id===letter.id && m.item)) device.haptic("win")
        return
      case "send":case "hide": {
        const item = act==="send"?{kind:"note",text:session.prefs.note}:{kind:"gift",index}
        const reveal = act==="hide"?{method,spot,clue:clues[spot]}:undefined
        if(!await session.send("mail",{type:"write",item,reveal})) return
        if(act==="send" && s.mode==="local" && session.prefs.note===item.text) delete session.prefs.note
        sent=act==="send"?"Note sent!":method==="instant"?"Surprise sent!":"Surprise hidden!"
        device.haptic("win")
        navigate("sent")
        return device.save()
      }
      case "letter":return navigate(id)
      case "heart":case "open":
        check(letter)
        if(await session.send("mail",{type:act,id:letter.id}) && act==="heart") device.haptic("win")
    }
  },ui.warning,()=>root.removeEventListener("input",listener))
}
