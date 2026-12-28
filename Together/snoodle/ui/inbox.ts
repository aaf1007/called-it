import {art,duoSVG} from "../art.ts"
import {other,safe} from "../core.ts"
import {gameTitles} from "../life/api.ts"
import {button,header,mounted,paint,primary,row,secondary,title,type Mount} from "./design.ts"
import {dateLabel} from "./paper.ts"

export const inbox:Mount = (root,ui,detail) => {
  const {session} = ui
  const draw = () => {
    const s = session.screen!
    const {letters,invite,hug,outgoing} = s.inbox
    const partner = s.names[other(s.seat)]
    const target = detail ? detail.split("/")[1] : ""
    const items = []
    if (invite?.status==="waiting") {
      items.push({id:invite.id,at:invite.at,html:`<section class="sn-paper sn-stack" data-kind="game">
        ${art("play","sn-stamp")}<h2>${safe(partner)} wants to play ${safe(gameTitles[invite.game])}</h2>
        ${primary("play/"+invite.id,"Accept and play")}${secondary("later/"+invite.id,"Maybe later")}</section>`})
    }
    if (hug) items.push({id:hug.id,at:hug.at,html:`<section class="sn-paper sn-stack" data-kind="note">
      ${duoSVG(s.characters[0] ? [s.looks[1],s.looks[0]] : s.looks,"happy")}<h2>${safe(partner)} sent a hug!</h2>
      ${primary("hug","Hug back")}${secondary("wave/"+hug.id,"Got it")}</section>`})
    for (const note of letters) {
      if (note.from===s.seat && note.loved && !note.thanked) {
        items.push({id:note.id,at:note.at,html:row("thanks/"+note.id,"heart",partner+" sent a heart","See your note","note")})
      } else if (!note.item) {
        items.push({id:note.id,at:note.at,html:row("letter/"+note.id,"mail","From "+partner,
          (note.search?.method==="instant"?"Sealed envelope":"A hidden surprise")+" · "+dateLabel(note.at),"note")})
      }
    }
    items.sort((a,b)=>Number(b.id===target)-Number(a.id===target)||b.at-a.at)
    let content = items.map(i=>i.html).join("")
    if (!content) content = '<div class="sn-paper sn-stack sn-center">'+art("mail","sn-stamp")+
      title("All caught up","Find previous letters and surprises in Notes.")+'</div>'
    if (outgoing?.status==="accepted")
      content += row("outgoing/"+outgoing.id,"play",partner+" accepted",gameTitles[outgoing.game],"game")
    else if (outgoing?.status==="waiting")
      content += row("outgoing/"+outgoing.id,"play","Invite sent",gameTitles[outgoing.game],"game")
    paint(root,header("Inbox")+ '<div class="sn-body inbox-stack">'+content+
      '<footer class="sn-footer">'+button("notes","Go to Notes")+secondary("write","Write a note")+"</footer></div>")
  }
  return mounted(root,draw,async id => {
    const [act,key] = id.split("/")
    const {invite,outgoing} = session.screen!.inbox
    switch (act) {
      case "back":return ui.back()
      case "notes":return ui.open("notes")
      case "write":return ui.open("notes","compose")
      case "play":
        if (invite?.id === key && await session.send("mail",{type:"accept",id:key}))
          ui.open("games",invite.game)
        return
      case "outgoing": if (outgoing?.id === key) ui.open("games",outgoing.game); return
      case "later":case "wave":return session.send("mail",{type:act,id:key})
      case "hug":
        if(await session.send("mail",{type:"hug"})) {
          ui.device.haptic("win")
          ui.toast("Hug sent!")
        }
        return
      case "thanks": if(!await session.send("mail",{type:act,id:key}))return
      // fall through
      case "letter":return ui.open("notes","letter/"+key)
    }
  },ui.warning)
}
