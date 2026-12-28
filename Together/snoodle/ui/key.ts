import QRCode from "qrcode"
import {art,gem,G,heart,L,P,R,shine,svg} from "../art.ts"
import {check, safe} from "../core.ts"
import {stickers, type Invitation} from "../life/api.ts"
import {button, icon, primary, pressed, secondary, title} from "./design.ts"
import type {Draft} from "./device.ts"

export function keyFromLink(source: string, origin: string) {
  const key = source.trim()
  if (/^[a-zA-Z0-9_-]{43}$/.test(key)) return key
  const page = origin + "/invite#"
  check(origin && key.startsWith(page) && /^[a-zA-Z0-9_-]{43}$/.test(key.slice(page.length)),
    "Paste the whole invitation link for this Snoodle server.")
  return key.slice(page.length)
}

export function qr(url:string) {
  const {modules} = QRCode.create(url,{errorCorrectionLevel:"M"})
  let d = ""
  for (let y = 0; y < modules.size; y++) for (let x = 0; x < modules.size; x++) {
    if (modules.get(y,x)) d += "M"+x+" "+y+"h1v1h-1z"
  }
  const side = modules.size+8
  return `<svg role="img" aria-label="Invitation QR code" class="sn-qr" viewBox="-4 -4 ${side} ${side}" shape-rendering="crispEdges">
    <path d="${d}" fill="#19283b"/></svg>`
}

const keyArt = svg(G(31,31,R(-6,-4,12,41,4,"#e89924")+R(-5,-4,10,39,4,"#ffce45")+
  R(2,22,14,8,2,"#f7ad2b")+R(3,20,12,7,2,"#ffcf47")+
  G(0,-11,heart(0,1,1.16,"#ea8b34")+heart(0,-2,1.16,"#ffce45")+gem(0,-2,.59)) ,1,-40)+
  shine(50,15,.6,"#ff9273")+shine(11,44,.46,"#f9bc38"))
const lockArt = svg(L("M18 25V19A14 14 0 0 1 46 19V25","#477dba",8)+
  L("M18 23V17A14 14 0 0 1 46 17V23","#92cefd",6)+R(7,24,50,37,10,"#277fcd")+
  R(7,20,50,37,10,"#49aeff")+P("M29 42a7 7 0 1 1 6 0v6h-6Z","#145587"))
export function access(draft:Draft) {
  const option = (type:Draft["access"],picture:string,heading:string,body:string) =>
    button(type,picture+"<span>"+heading+"<small>"+body+"</small></span>"+
      (type===draft.access ? icon("yes") : ""),"sn-row key-choice","",pressed(type===draft.access))
  return '<b class="sn-chip">A spare key</b>'+title("How can they join?")+
    option("ask",lockArt,"Ask me first","They knock. You decide who gets in. Valid for 7 days.")+
    option("instant",keyArt,"Instant access","The first person to accept moves in, even if the link is forwarded. Valid for 24 hours.")+
    '<footer class="sn-footer">'+primary("create","Create invite")+secondary("edit","Edit my welcome")+"</footer>"
}

export function keyPage(t:Invitation,origin:string,native:boolean,preview=false) {
  const host = t.side === "owner"
  const expires = new Date(t.expires).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})
  const recovery = t.kind === "recovery"
  if (t.knock && t.stickers) {
    const heading = host ? t.approved ? "One last step" : t.name + " is at the door!" :
      t.approved ? "Ready to come back?" : "You knocked!"
    const warning = t.approved ? (host ? "Your partner must confirm the new account." :
      "This replaces your old sign-in for the apartment. Earlier notes won’t move here. Your old phones will sign out and lose unsent drafts.") :
      "Compare these stickers in a conversation. Only continue if you know who’s on the other phone."
    const first = host && !t.approved ? primary("approve", recovery ? "Approve new account" : "Let them in") :
      !host && t.approved ? primary("confirm","Confirm new account") : ""
    const reset = recovery ? '<section class="sn-paper"><h2>What changes for both of you</h2>'+
      '<p>Your pet, furniture, outfits and hearts move with you. Your inboxes, scheduled dates and unfinished games start empty.</p>'+
      '<p>Each original account keeps its own work and only the memories you both chose to keep. Messages from your partner won’t be copied.</p>'+
      (host ? secondary("keepsakes","Review keepsakes") : "")+'</section>' : ""
    return '<b class="sn-chip">'+(recovery?"Partner help":"Spare key")+"</b>"+title(heading,warning)+
      '<div class="key-pair">'+t.stickers.map(i => '<span>'+art(stickers[i][0])+safe(stickers[i][1])+'</span>').join("")+
      '</div><small>Expires '+safe(expires)+'</small>'+reset+'<footer class="sn-footer">'+first+
      (host ? secondary("cancel",t.approved?"Cancel switch":"Decline request") : secondary("withdraw","Withdraw request"))+
      "</footer>"
  }
  const message = recovery ? "Only share this with the partner whose phone you’re replacing. You’ll both confirm." :
    t.access === "instant" ? "Only send this directly to your partner. The first person who accepts gets in." :
      "Share privately. Wait for a knock, then check who’s there."
  return '<b class="sn-chip">'+(recovery?"Partner help":"One-time invitation")+'</b>'+
    title(recovery?"Your recovery key":"Their key is ready",message)+
    qr(origin + "/invite#" + t.key)+ '<small>Expires '+safe(expires)+'</small>'+
    '<footer class="sn-footer">'+(native ? primary("share","Share invite") + secondary("copy","Copy link") :
      primary("copy",preview?"Prepare invite":"Copy link"))+secondary("cancel","Cancel invite")+"</footer>"
}
