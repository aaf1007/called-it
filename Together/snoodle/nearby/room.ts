import {art,duoSVG,faceSVG} from "../art.ts"
import {safe,type GameId} from "../core.ts"
import {catalog} from "../games/catalog.ts"
import {sticker} from "../games/pictures.ts"
import {button,icon,primary,secondary,title} from "../ui/design.ts"
import {qr} from "../ui/key.ts"
import "./room.css"

export function welcome(host:boolean,initial:GameId|"",name:string,rejoin?:GameId|"quest"|"all") {
  if(rejoin){
    const page=rejoin==="all" || rejoin==="quest" ? "your games" : catalog[rejoin].title
    return '<div class="near-welcome" data-kind="game"><div class="near-hero">'+duoSVG([0,0],"happy")+'</div>'+
      '<section class="sn-body">'+title("Welcome back","Use the same Wi-Fi to return to "+page+". The clock keeps running during timed rounds.")+
      primary("begin","Rejoin room")+'</section></div>'
  }
  const heading=!host?"Join your partner":initial?catalog[initial].title:"Play nearby"
  const text=host?"Your partner scans a code and plays in their browser. No second app or account needed.":
    "Check the code with your partner. Keep this tab open and your screen awake to stay in the game."
  const placeholder=host?"Pup":"Kitten"
  return '<div class="near-welcome" data-kind="game">'+
    '<header>'+button("quit",icon("back"),"sn-circle","Go back")+'<span class="sn-brand">snoodle</span></header>'+
    '<div class="near-hero">'+duoSVG([0,0],"happy")+'</div>'+
    '<section class="sn-body">'+title(heading,text)+
    '<label>Nickname<input name="player" maxlength="24" autocomplete="off" placeholder="'+placeholder+
    '" value="'+safe(name)+'" enterkeyhint="done"></label>'+
    '<div class="sn-paper">Use trusted Wi-Fi. This room is unencrypted. Choose a nickname and keep personal details out of play.</div>'+
    '<footer class="sn-footer">'+primary("begin",host?"Create nearby room":"Join room")+
    '<small>Hearts and progress last until the room closes. Your apartment stays separate.</small></footer>'+
    '</section></div>'
}

export function returnPrompt(partner:string){
  return title("Reconnect "+partner+"?","The old link will stop working. Only let the same partner back in. They’ll see their previous private turns and drafts.")+
    primary("reissue","Create new code")+secondary("wait","Keep waiting")
}

export function inviteScreen(link:string,replacing=false) {
  return '<span class="sn-brand">snoodle</span>'+title("Scan to join","Open the camera on the other phone. Both phones need to be on the same Wi-Fi.")+
    qr(link)+primary("copy","Copy invite link")+(replacing?secondary("ask","Leave room"):secondary("quit","Cancel room"))
}

export function approveScreen(host:boolean,code:string,returning?:string) {
  const help=returning?"Compare the code with "+returning+". Only they should get their earlier answers and drafts.":
    host?"Compare this code with the one on your partner’s phone before letting them in.":
    "Ask your partner to check this code and let you in."
  return duoSVG([0,0],"open")+title("Do the codes match?",help)+
    '<strong class="near-code" aria-label="Code '+code.split("").join(" ")+'">'+safe(code)+'</strong>'+
    (host ? primary("approve","Let them in")+secondary("replace","Make a new code") :
      '<b class="sn-chip">Waiting for your partner</b>')+(returning?secondary("ask","Leave room"):secondary("quit","Cancel"))
}

export function partners(my:0|1,names:[string,string],request:GameId|"") {
  return '<header class="near-team">'+faceSVG(my,"open")+'<strong>'+safe(names[my])+
    ' <small>Playing with '+safe(names[1-my])+'</small></strong>'+button("ask","Leave")+'</header>'+
    (request?proposal(request,names[1-my]):"")
}
export function proposal(id:GameId,partner:string){
  return '<div class="near-invite" data-kind="game">'+button("accept",sticker(id)+
    '<span>'+safe(partner)+' invited you<small>Play '+catalog[id].title+'</small></span>'+icon("next"),"near-join")+
    button("decline",icon("close"),"sn-circle","Maybe later")+'</div>'
}

export function leaving(host:boolean) {
  return art("play","sn-stamp")+title(host?"Close this room?":"Leave this room?",
    "This ends the games for both of you. Your progress in this room will disappear.")+
    primary("continue","Keep playing")+secondary("quit",host?"Close for both":"Leave game")
}
