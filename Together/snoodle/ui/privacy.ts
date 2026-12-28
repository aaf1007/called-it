import {art,faceSVG} from "../art.ts"
import {check,other,safe,type Creation,type Memory} from "../core.ts"
import type {PrivateArchive} from "../life/api.ts"
import {button,header,icon,mounted,paint,pressed,primary,row,secondary,title,type Mount} from "./design.ts"
import {keyPage} from "./key.ts"
import {input} from "./move.ts"
import {dateLabel,itemIcon,paper} from "./paper.ts"
import "./privacy.css"

function archived(history:PrivateArchive[], inspect:string, draftOf:(home:string)=>string|undefined) {
  let selected:Creation|undefined
  const sections = history.map(({items,closed,home}) => {
    const entries = (heading:string,list:Creation[],type:string) => list.length ?
      "<h2>"+heading+"</h2>"+list.map((item,i)=>{
        const key = home+"-"+type+i
        if (key === inspect) selected = item
        const preview = item.kind==="note" ? item.text?.slice(0,64) : undefined
        return row("item/"+key,itemIcon(item),item.title,preview || (item.drawing?"Drawing":"Read privately"),"note")
      }).join("") : ""
    const draft=draftOf(home)
    const unsent=draft ? entries("Only on this phone",[{kind:"note",title:"Unsent draft",text:draft}],"d") : ""
    return '<b class="sn-chip">'+dateLabel(closed)+'</b>'+
      (unsent+entries("Yours",items.personal.map(p=>p.item),"p")+entries("Kept together",items.together,"t") ||
      "<p>No saved items from this apartment.</p>")
  }).join("")
  return selected ? paper(selected) : art("notes","sn-stamp")+
    title("My private archive","Only you can open these copies.")+(sections||"<p>No past apartments yet.</p>")
}

export const keepsakes:Mount = (root,ui,detail) => {
  const {session} = ui
  let inspect = ""
  let confirm = false
  let version = 0
  const archive = detail === "archive"
  const draw = () => {
    const account = session.status
    const s = session.screen
    if (archive) {
      paint(root,header("Archive")+'<div class="sn-body">'+archived(account?.history ?? [],inspect,home=>session.archivedDraft(home))+"</div>")
      return
    }
    if (!s) return
    const count = s.memories.filter(m=>m.kept.every(Boolean)).length
    const partner = s.names[other(s.seat)]
    const selected = s.memories.find(m=>m.id===inspect)
    const itemRow = (m:Memory) => {
      const label = m.kept.every(Boolean) ? "Both chose Keep" : m.kept[s.seat] ? "You chose Keep" :
        m.kept[other(s.seat)] ? partner+" chose Keep" : "Neither saved yet"
      return row("memory/"+m.id,itemIcon(m),m.title,label,m.kept.every(Boolean)?"done":"question")
    }
    const owned = account?.apartment?.creations ?? 0
    const personal = owned+" of your own creations"
    const together = count+" shared "+(count===1?"memory":"memories")
    const entries = (name:string,items:{title:string,at:number}[]) => !items.length ? "" :
      '<div class="archive-review"><h3>'+name+'</h3><ul>'+items.map(item=>
        '<li>'+safe(item.title)+'<small>'+dateLabel(item.at)+'</small></li>').join("")+"</ul></div>"
    let body:string
    if (confirm) body=art("home","sn-stamp")+title("Unlink this apartment?",
      "Both of you lose access to this apartment, partner widgets, invites and recovery. You can’t undo this.")+
      '<section class="sn-paper sn-stack"><h2>If you leave now</h2><p>'+personal+" and "+together+
      " will go to your private archive.</p>"+
      (session.prefs.note?.trim()?"<p>Your unsent draft stays private on this phone until you sign out.</p>":"")+
      entries("Your own work",account?.apartment?.review ?? [])+
      entries("Kept together",s.memories.filter(m=>m.kept.every(Boolean)))+
      entries("No shared copy",s.memories.filter(m=>!m.kept.every(Boolean)))+
      "</section><p>Messages from your partner stay with them. Shared copies use both people’s latest choices when you leave. You don’t need to wait for an answer.</p>"+
      '<footer class="sn-footer sn-danger">'+primary("unlink","Unlink now")+secondary("stay","Stay together")+"</footer>"
    else if (selected) {
      const kept = selected.kept[s.seat]
      const changed = version !== selected.version
      const waiting = selected.kept[other(s.seat)] ? partner+" chose Keep." : partner+" hasn’t chosen Keep."
      body=paper(selected,session)+title("Keep this version?",ui.device.wifi?"Demo keepsakes last until the Mac ends the session.":changed?"This memory changed. Review the new version before deciding.":
        waiting+" Only two Keep choices save a copy for each of you after unlinking.")+
        (changed ? primary("review","Review new version") : primary(kept?"undo":"keep",kept?"Undo Keep":"Keep"))+
        secondary("back","Back to keepsakes")
    } else {
      const help = ui.device.wifi ? "These demo memories disappear when the session ends." : s.mode==="local" ? "These memories are saved on this phone." :
        "Your creations stay yours. Both of you must choose Keep on the same version to take a shared copy when you unlink."
      body=title("Your keepsakes",help)
      if (s.mode==="paired" && !ui.device.wifi) body += '<div class="sn-paper sn-stack"><strong>'+personal+'</strong><small>'+
        together+" kept by both of you</small>"+secondary("leave","Review unlinking")+"</div>"
      body += s.memories.map(itemRow).join("") || "<p>Completed questions, stories, dates and framed drawings will appear here.</p>"
      if (account?.archives) body+=secondary("history","My private archive")
    }
    paint(root,header(confirm?"Unlinking":"Keepsakes")+'<div class="sn-body account-page">'+body+"</div>")
  }
  const go = () => {draw();root.scrollTop=0}
  return mounted(root,draw,async id => {
    if (id==="back" || id==="stay") {
      if (confirm || inspect) {session.endReview();inspect="";confirm=false;return go()}
      return ui.back()
    }
    if (id.startsWith("item/")) {inspect=id.slice(5);return go()}
    if (id==="history") {await session.refresh(true);return ui.open("keepsakes","archive")}
    if (id==="leave") {await session.review();confirm=true;return go()}
    if (id==="unlink" && confirm && session.home) {
      await session.command({type:"unlink",home:session.home})
      ui.toast("Unlinked. Your private archive is ready.")
      return
    }
    if (id.startsWith("memory/")) inspect=id.slice(7)
    const item = session.screen?.memories.find(m=>m.id===inspect)
    check(item)
    if (id==="keep" || id==="undo") {
      check(version === item.version)
      if (await session.send("keep",{id:inspect,version,value:id==="keep"})) {
        ui.toast(id==="keep"?"Keep selected":"Choice withdrawn")
        inspect=""
      }
    } else version=item.version
    go()
  },ui.warning,()=>session.endReview())
}

export const settings:Mount = (root,ui,detail) => {
  const {session,device}=ui
  let page = detail
  let name = session.screen!.names[session.screen!.seat]
  let sharedKey = session.status?.invitation
  function draw() {
    if (page === "name" && root.querySelector("input:focus")) return
    const s = session.screen!
    const {names,seat}=s
    const partner=names[other(seat)]
    const account=session.status?.apartment
    const invite = session.status?.invitation
    if (invite) sharedKey=invite
    let body = ""
    if (device.wifi) {
      body=faceSVG(s.characters[seat],"happy",s.looks[seat])+title("Playing as "+names[seat],
        "You’re playing with "+partner+" on the Mac’s Wi-Fi. Keep both tabs open. Use made-up notes only because the connection is unencrypted.")+
        row("apartment","home","Our apartment","Decorate and visit Clover")+
        row("inbox","mail","Open inbox","See what "+partner+" left for you","note")+
        row("keepsakes","notes","Your keepsakes","For this demo only","question")+
        "<p>Press Return in Terminal on the Mac to end the demo. The apartment disappears after two hours at most.</p>"
    } else if (page==="name") {
      body = title("Your name")+input("name","Shown in the apartment",name,'maxlength="24"')+primary("save","Save")
    } else if (page==="recovery" && account) {
      if (invite) body = keyPage(invite,device.origin,device.native,device.preview)
      else {
        body = title("Partner help","Your own Apple or email sign-in restores your apartment and inbox. If you lose it, you can let your partner help a new account move in.")+
          '<p>After both confirmations, you keep your pet and furniture. Both inboxes and date plans start empty. Each original account keeps its own creations and only the memories you both saved. Phones using the replaced account sign out and lose unsent drafts.</p>'+
          (account.recovery ? '<strong>There’s an active recovery key for your account. Turn help off to cancel it.</strong>' : "")+
          button("consent","Allow "+safe(partner)+" to help me<span>"+(account.help?"On":"Off")+"</span>","privacy-toggle","",pressed(account.help))+
          (account.canHelp ? primary("help","Help "+partner+" return") : "<p>"+safe(partner)+" hasn’t enabled your help.</p>")
      }
    } else if (page==="widgets") {
      body=art("mail","sn-stamp")+title("On your Home Screen",
        "Touch and hold your iPhone Home Screen. Choose Edit, then Add Widget, and search for Snoodle.")+
        "<h2>Pin your own mix</h2><p>Choose sealed mail, hugs or a game invitation. Your partner can pick a different set.</p>"+
        "<p>Notes and doodles only open in the app. Sending a heart is always up to you. iOS decides when widgets refresh.</p>"+
        secondary("inbox","Open inbox")
    } else if (page==="exit") {
      body=title(account?"Sign out?":"Put this apartment away?",account?
        "Keep your apartment, messages and pair. You’ll need your sign-in to come back. Unsent notes on this device will be cleared.":
        "Your shared-phone home stays on this device. Choose Resume on one phone to return.")+
        primary("exit",account?"Sign out":"Back to welcome")+secondary("back","Stay here")
    } else {
      body='<div class="profile-head">'+faceSVG(s.characters[seat],"happy",s.looks[seat])+
        '<div><h1>'+safe(names[seat])+'</h1><small>'+(account?"Paired with ":"Sharing with ")+safe(partner)+'</small></div>'+
        button("name",icon("pen"),"sn-circle","Edit my name")+'</div>'+
        row("apartment","home","Our apartment","Decorate and visit Clover")+
        row("keepsakes","notes","Your keepsakes",account?"Keep memories or unlink":"Saved on this phone","note")
      if(account) {
        if (session.status?.archives) body+=row("archive","chest","My private archive","Past apartments","note")
        body+=row("recovery","heart","Partner help",invite?"Review a recovery request":account.help?"Enabled for you":"Off for you","game")+
          row("widgets","mail","Widgets","Notes, hugs and game invites","note")+
          row("account","home","Account","Manage other phones or delete your account")
      } else body += row("swap","heart","Pass to "+partner,"Cover your screen for the next turn","note")
      if (device.native) body+=row("classics","play","Original games","Date shows, arcade nights and more","game")
      body+=secondary("ask",account?"Sign out":"Back to welcome")
    }
    paint(root,header("Settings")+'<div class="sn-body account-page">'+body+"</div>")
  }
  const listener=(e:Event) => {if(e.target instanceof HTMLInputElement)name=e.target.value}
  root.addEventListener("input",listener)
  return mounted(root,draw,async id=>{
    const home=session.home
    const invite=sharedKey
    switch(id) {
      case "back":if(!page)return ui.back();page="";break
      case "name":case "recovery":case "widgets":page=id;break
      case "save": if(await session.send("name",name))page="";break
      case "swap":return ui.handoff()
      case "apartment":case "inbox":case "keepsakes":case "account":return ui.open(id)
      case "archive":await session.refresh(true);return ui.open("keepsakes","archive")
      case "classics":return device.classics()
      case "ask":page="exit";break
      case "exit":return session.exit()
      case "consent":return session.command({type:"consent",home,value:!session.status?.apartment?.help})
      case "help":return session.command({type:"help",home})
      case "cancel":case "approve":
        check(invite)
        return session.command({type:id,id:invite.id,knock:invite.knock})
      case "copy":case "share":
        check(invite?.key)
        await device.share(invite.key,id==="copy")
        if(id==="copy")ui.toast(device.preview?"Invite ready above the phones":"Link copied")
        return
    }
    draw()
    root.scrollTop=0
  },ui.warning,()=>root.removeEventListener("input",listener))
}
