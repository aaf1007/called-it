import {art,faceSVG,svg} from "../art.ts"
import {check,safe,type Stroke} from "../core.ts"
import {nickname,promises,welcome,type Welcome} from "../life/setup.ts"
import {button,icon,lineArt,places,pressed,primary,scene,secondary,sofaImage,title} from "./design.ts"
import {fresh,type Draft} from "./device.ts"

export const sofas = ["peach","mint","lilac"] as const
export const stops = ["make","surprise","reveal","first"] as const
export type Stop = typeof stops[number]
const hello = (text:string) => text.slice(0,1).toUpperCase()+text.slice(1)
const option = (id:string,pic:string,name:string,selected:boolean) =>
  button(id,pic + "<span>" + safe(name) + "</span>","move-choice","",pressed(selected))

export const input = (field:string,label:string,value:string,extra="") =>
  `<label>${safe(label)}<input name="${safe(field)}" value="${safe(value)}" ${extra}></label>`
const footer = (body:string) => '<footer class="sn-footer">'+body+'</footer>'

export function setUp(draft: Draft): Welcome {
  const {name,character,sofa,pick,send,method,spot,kind,text,drawing,clues} = draft
  const item = {kind,text,drawing,index:0}
  const surprise = send ? {item,reveal:{method,spot,clue:clues[spot]}} : null
  return welcome({name,character,sofa,zone:Intl.DateTimeFormat().resolvedOptions().timeZone,pick,surprise})
}

// Preserve the gift type across the boundary. The service supplies its approved text.
export function publishSetup(draft: Draft) {
  const setup = setUp(draft)
  if (setup.surprise && draft.kind === "gift") {
    return {...setup,surprise:{...setup.surprise,item:{kind:"gift",index:0}}}
  }
  return setup
}

export function spots(selected:number | null, attempted:number[] = []) {
  return places.map((label,i) => button("spot/"+i,
    selected === i ? art("heart") : attempted.includes(i) ? icon("close") : "?",
    "move-spot s"+i,(selected === null?"Look at ":"Hide by ") + label.toLowerCase(),
    selected === null ? "" : pressed(selected === i))).join("")
}

export function movePage(step:Stop, draft:Draft, local:boolean): string {
  const {name,character,partner,sofa,kind,method,spot,text,pick} = draft
  const other = local && partner.trim() ? partner.trim() : "your partner"
  const number = step === "make" ? 1 : step === "first" ? 3 : 2
  const top = '<div class="scene-top">' + button("back",icon("back"),"sn-circle","Back") +
    '<b>Move in · '+number+' of 3</b></div>'
  const objects = step === "reveal" && method !== "instant" ? spots(spot) : ""
  const head = scene(draft,true,objects,top)
  let content: string
  let color = "question"
  if (step === "make") {
    const attrs = 'maxlength="24" autocomplete="off" enterkeyhint="done"'
    content = title("Make it yours") + '<div class="move-inputs">' +
      input("name","Your name",name,attrs)+(local?input("partner","Partner’s name",partner,attrs):"") + '</div>'+
      '<h2>Which one are you?</h2><div class="move-choices">' +
      ["Pup","Kitten"].map((s,i) => option("character/"+i,faceSVG(i,"open"),s,character===i)).join("") +
      '</div><h2>Pick a sofa</h2><div class="move-choices sofas">' +
      sofas.map((tone,i) => option("sofa/"+i,sofaImage(tone),hello(tone),tone===sofa)).join("")+"</div>"+
      footer(primary("next","Next"))
  } else if (step === "surprise") {
    color = "note"
    const content = kind === "note"
      ? `<textarea name="text" aria-label="Welcome note" placeholder="I saved you the sunny side of the sofa…" maxlength="500">${safe(text)}</textarea>`
      : kind === "doodle"
        ? '<div class="move-pad">'+svg(lineArt(draft.drawing),"0 0 1000 650","sketch")+
          button("undo","Undo","undo-doodle")+"</div>"
        : '<div class="sn-paper move-gift">'+art("tea")+'<div><strong>'+promises[0][0]+'</strong><p>'+promises[0][1]+"</p></div></div>"
    return head+`<section class="sn-body" data-kind="note">
      ${title("Leave " + other + " a surprise")}
      <div class="move-tabs">${["note","doodle","gift"].map(type => button("kind/"+type,hello(type),"", "",pressed(kind === type))).join("")}</div>
      ${content}
      ${footer(primary("store","Choose a reveal")+secondary("skip","Skip for now"))}</section>`
  } else if (step === "reveal") {
    color = "note"
    const buttons = ["instant","hunt","clue"].map((mode,i) =>
      option("reveal/"+mode,art(["mail","map","star"][i]),hello(mode),mode===method)).join("")
    const where = method === "instant" ? "<p>Ready to open the moment they move in.</p>" :
      '<h2>Hiding spot</h2><div class="move-tabs">'+places.map((p,i) =>
        button("spot/"+i,p,"","",pressed(spot===i))).join("")+"</div>" +
      (method === "clue" ? input("clue","Your clue",draft.clues[spot],'maxlength="80"') +
        secondary("suggest","Suggest a clue") : "<p>They can search the room or ask for a hint.</p>")
    content = title("How will they find it?") + '<div class="move-choices">'+buttons+'</div>'+
      where + footer(primary("next","Save surprise"))
  } else {
    color = "game"
    content = '<b class="sn-chip">Your first game</b>' + title("Who’s more likely to steal the last fry?") +
      '<div class="move-choices players">' +
      [name,local ? partner : "Them"].map((person,i) =>
        option("pick/"+i,faceSVG(i===0?character:1-character,"wink"),person,pick===i)).join("")+
      "</div><p>Both picks stay hidden until you finish.</p>"+
      footer(primary("next","Lock my pick",pick===null)+secondary("skip","Skip for now"))
  }
  return head + '<section class="sn-body" data-kind="'+color+'">'+content+'</section>'
}

export function moveAction(step:Stop,draft:Draft,local:boolean,id:string): Stop | "done" | "hello" {
  const [act,item] = id.split("/")
  const index = Number(item)
  if (act === "back") {
    if (step === "make") return "hello"
    if (step === "surprise") return "make"
    return step === "first" && draft.send ? "reveal" : "surprise"
  }
  switch (act) {
    case "character": draft.character = index === 1 ? 1 : 0; break
    case "sofa": draft.sofa = sofas[index]; break
    case "spot": draft.spot = index; break
    case "pick": draft.pick = index === 1 ? 1 : 0; break
    case "kind": draft.kind = item as Draft["kind"]; break
    case "reveal": draft.method = item as Draft["method"]; break
    case "undo": draft.drawing.pop(); break
    case "suggest": {
      const i = draft.spot
      const alternate = ["The greenest roommate.","Where we nap after lunch.","Between the pages."][i]
      draft.clues[i] = draft.clues[i] === alternate ? fresh().clues[i] : alternate
      break
    }
    case "store":
      check(draft.kind !== "note" || draft.text.trim(),"Write a short welcome or skip this step.")
      check(draft.kind !== "doodle" || draft.drawing.length,"Draw something first.")
      draft.send = true
      return "reveal"
    case "skip":
      if (step === "first") {draft.pick = null; return "done"}
      draft.send = false
      return "first"
    case "next":
      if (step === "make") {
        draft.name = nickname(draft.name)
        if (local) {
          check(draft.partner.trim(), "Add your partner’s name for handoffs.")
          draft.partner = nickname(draft.partner)
        }
        return "surprise"
      }
      setUp(draft)
      return step === "first" ? "done" : "first"
  }
  return step
}

export function pen(paper: SVGSVGElement, lines: Stroke[], save:()=>void):void {
  let drawing: Stroke | undefined
  let count = lines.reduce((n,s) => n+s.points.length,0)
  const ink = (e:PointerEvent) => {
    if (!drawing || !paper.hasPointerCapture(e.pointerId) || count >= 3200) return
    const box = paper.getBoundingClientRect()
    const normalize = (n:number) => Math.min(1,Math.max(0,Math.round(n*1000)/1000))
    drawing.points.push([normalize((e.clientX-box.left)/box.width),normalize((e.clientY-box.top)/box.height)])
    count++
    paper.innerHTML = lineArt(lines)
  }
  paper.onpointerdown = e => {
    if (drawing || lines.length >= 80 || count>=3200 || !e.isPrimary) return
    paper.setPointerCapture(e.pointerId)
    drawing = {color:"#eb476e",width:.016,points:[]}
    lines.push(drawing)
    ink(e)
  }
  paper.onpointermove = ink
  paper.onlostpointercapture = () => { drawing = undefined; save() }
}
