import {gameIds, other} from "../core.ts"
import {jarArt} from "../dates/artwork.ts"
import {catalog} from "../games/catalog.ts"
import {suggestions} from "../games/library.ts"
import {cover, sticker} from "../games/pictures.ts"
import type {View as Games} from "../games/server.ts"
import {button, icon, mounted, primary, row, type Mount} from "./design.ts"
import {respond, waiting, waitingList} from "./waiting.ts"
import "./play.css"

export const play:Mount = (root,ui) => {
  let offset = 0
  let previous = ""
  function draw() {
    const s = ui.session.screen!
    const view = s.features.games as Games
    const list = suggestions({...s,view},{page:"today",mood:"All",time:"All times",offset:0})
      .filter(id=>s.mode==="paired" || id!=="bloom")
    const pick = list[offset%list.length]
    const {title,mood,time,description} = catalog[pick]
    const status = view[pick]
    const partner = s.names[other(s.seat)]
    const replies = waiting(s)
    const marker = (route:"doodle"|"dates") => replies.some(r=>r.route===route) ? " needs-reply" : ""
    const cta = status.again[other(s.seat)] ? "See rematch" :
      status.complete ? "See results" : status.waiting && status.started ? "Check turn" :
      status.started ? "Resume" : "Play with "+partner
    const earned = Math.min(4,s.stamps.length)
    const html = '<section class="sn-body sn-play" data-kind="game">'+
      '<header><h1>Play</h1>'+button("all","All "+gameIds.length+" games"+icon("next"))+'</header>'+
      '<section class="sn-feature">'+cover(pick)+'<div class="pick-copy">'+
      '<div class="sn-chip">'+mood+' · '+time+'</div><h2>'+title+'</h2><p>'+description+'</p>'+
      '<div class="play-actions">'+primary("open/"+pick,cta)+
      button("swap",icon("switch"),"swap-game","Swap pick")+'</div></div></section>'+
      '<div class="play-pair">'+button("doodle",sticker("sketch")+"<span>Doodle Together</span>","paint"+marker("doodle"))+
      button("dates",jarArt+"<span>Date Match</span>","match"+marker("dates"))+'</div>'+
      waitingList(replies)+
      row("quest",earned===4?"star":"pet","Clover’s carnival",earned===4?"Crown earned!":earned+" of 4 stamps this week","game")+
      (ui.device.native?row("nearby","play","Play nearby","Open a temporary room on two phones over Wi-Fi.","question"):"")+
      (ui.device.native?row("classics","play","Date-night games","The original collection on one or two phones."):"")+
      row("apartment","home","Our apartment","Decorate or play with Clover.","note")+
      '</section>'
    if(previous===html)return
    previous=html
    root.innerHTML=html
  }
  return mounted(root,draw,id=>{
    const [cmd,detail]=id.split("/")
    switch(cmd) {
      case "reply":return respond(ui,id)
      case "swap":offset++;draw();ui.device.haptic();return
      case "all":case "quest":return ui.open("games",cmd)
      case "open":return ui.open("games",detail)
      case "doodle":case "dates":case "apartment":return ui.open(cmd)
      case "classics":return ui.device.classics()
      case "nearby":return ui.device.nearby()
    }
  },ui.warning)
}
