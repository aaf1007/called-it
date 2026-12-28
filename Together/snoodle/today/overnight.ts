import {art, E, L, P, shine, star, svg} from "../art.ts"
import {other, safe} from "../core.ts"
import {chestContents, type Previous, type SavedChest} from "../life/daily.ts"
import type {Screen} from "../life/home.ts"
import {shift} from "../life/setup.ts"
import {button, icon, primary, row, secondary, title, type UI} from "../ui/design.ts"
import {labels} from "./mix.ts"
import {reveal} from "./reveal.ts"
import {back, sheet, type Page} from "./shared.ts"

const moon = svg(E(32,32,30,"#6651b2") +
  P("M34 10a22 22 0 1 0 19 34Q24 43 34 10","#ffb838") +
  P("M34 10a21 21 0 1 0 19 34Q23 41 34 10","#ffdf72") +
  L("M18 30q4 5 8 0","#78451d",2.6) + E(18,36,3.3,"#ff9d6b",2) +
  star(46,21,.51,"#fff9db",12) + shine(39,33,.42) + shine(14,15,.45))

const calendar = new Intl.DateTimeFormat("en", {month:"short", day:"numeric", year:"numeric", timeZone:"UTC"})
const date = (day: string) => calendar.format(Date.parse(day))
const pending = (item: Previous) => item.kind === "chest" ? !item.reward : !item.seen
const key = (item: Previous) => item.kind + "/" + item.day

function when(item: Previous, today: string): string {
  if (item.kind === "chest" && item.since && item.count > 1) return date(item.since) + " – " + date(item.day)
  return (item.day === shift(today,-1) ? "Yesterday · " : "") + date(item.day)
}

export function overnightLink(s: Screen): string {
  const {previous} = s.plan
  if (!previous?.length) return ""
  const remaining = previous.filter(pending)
  const first = remaining[0] ?? previous[0]
  const yesterday = first.day === shift(s.day,-1)
  const label = yesterday ? "Yesterday’s mix" : "Mix from " + date(first.day)
  if (!remaining.length) {
    return button("overnight",moon + '<span>Revisit ' + (yesterday ? "yesterday’s mix" : date(first.day)) +
      '</span>' + icon("next"), "past-link past-revisit")
  }
  const reveals = remaining.filter(item => item.kind !== "chest").length
  const chests = remaining.reduce((count,item) => count + (item.kind === "chest" ? item.count : 0),0)
  const status = [
    reveals === 1 ? "1 reveal" : reveals ? reveals + " reveals" : "",
    chests === 1 ? "1 chest" : chests ? chests + " chests" : "",
  ].filter(Boolean).join(" · ")
  const several = remaining.some(item => item.day !== first.day || (item.kind === "chest" && item.count > 1))
  return button("overnight", moon + '<span>' + (several ? "Past mixes" : label) + '<small>' + status +
    '<span> waiting</span></small></span>' + (chests ? art("chest") : "") + icon("next"), "past-link", "", 'data-kind="game"')
}

function handoff(s: Screen): string {
  return s.mode === "local" ? secondary("handoff","Pass to " + s.names[other(s.seat)]) : ""
}

function list(s: Screen): string {
  let day = ""
  const rows = s.plan.previous.map(item => {
    const heading = item.day !== day ? '<h2>' + when(item,s.day) + '</h2>' : ""
    day = item.day
    const entry = "past/" + key(item)
    if (item.kind === "chest") {
      return heading + row(entry, item.reward ? "open" : "chest", item.count > 1 ? item.count + " chests" : "Daily chest",
        item.reward ? "Opened together" : "Ready to open", "note")
    }
    const {title,image,kind} = labels[item.kind]
    return heading + row(entry,image,title,item.seen ? "See again" : "Reveal your picks",kind)
  }).join("")
  return '<section class="sn-body past-list" data-step="past"><header>' + title("Past mixes") + back() +
    '</header>' + rows + '<footer>' + primary("today","Today’s mix") + handoff(s) + '</footer></section>'
}

export function chestLabel(s: Screen, chest?: SavedChest): string {
  const {prize,hearts} = chestContents(s.plan.wardrobe,chest)
  if (prize === "hearts") return hearts + " bonus hearts"
  return "Daisy for both of you" + (hearts ? " and " + hearts + " bonus hearts" : "")
}

function savedChest(s: Screen, item: SavedChest, actions: string): string {
  const opened = !!item.reward
  const plural = item.count > 1
  const gift = chestLabel(s,item)
  const heading = opened ? (plural ? "Chests opened!" : "Chest opened!") :
    plural ? item.count + " saved chests" : "You earned a chest!"
  const copy = opened ? "You unlocked " + gift + "." : "You finished all three moments together. Inside you’ll find " + gift + "."
  const wear = item.reward === "daisy" ? secondary("daisy","Visit closet") : ""
  return sheet(s, (opened ? "opened/" : "ready/") + item.day, opened ? "open" : "chest",
    '<div class="turn-tag" data-kind="note">' + when(item,s.day) + '</div>' +
    title(heading,copy) + actions + wear)
}

export function overnightPage(ui: UI, initial: Screen, target?: Previous): Page {
  const {previous} = initial.plan
  const home = ui.session.home
  // Keep a stable date and activity through partner updates. Only an explicit
  // step forward acknowledges this seat's reveal. Closing or passing never does.
  let selected = key(target ?? previous.find(pending) ?? previous[0])
  const current = (s: Screen) => s.plan.previous.find(item => key(item) === selected)
  const next = (s: Screen) => s.plan.previous.find(item => key(item) !== selected && pending(item))
  return {
    render(s) {
      const item = current(s)
      if (!item) return list(s)
      const upcoming = next(s)
      const label = !upcoming ? "Today’s mix" : upcoming.kind === "chest" ? "View saved chest" :
        upcoming.kind === "quick" ? "See game picks" : "See answers"
      const action = item.kind === "chest" && !item.reward ?
        '<div data-kind="note">' + primary("claim-saved",item.count === 1 ? "Open chest" : "Open chests") + '</div>' :
        primary("continue",label)
      const actions = action + '<div class="past-tools">' + secondary("past","Past mixes") + handoff(s) + '</div>'
      return item.kind === "chest" ? savedChest(s,item,actions) : reveal(s,item,actions,when(item,s.day))
    },
    async activate(id,s) {
      if (id === "today") return ui.open("home")
      if (id === "daisy") return ui.open("closet","daisy")
      if (id === "past" || id.startsWith("past/")) {
        selected = id.slice(5)
        return
      }
      const item = current(s)
      if (!item) return
      const {day,kind} = item
      if (id === "claim-saved" && item.kind === "chest" && !item.reward) {
        if (await ui.session.send("daily",{type:"chest",day,count:item.count})) ui.device.haptic("win")
        return
      }
      if (id !== "continue") return
      const upcoming = next(s)
      if (item.kind !== "chest" && !item.seen && !await ui.session.send("daily",{type:"seen",day,kind})) return
      if (home !== ui.session.home || ui.session.screen?.seat !== s.seat) return
      if (upcoming) selected = key(upcoming)
      else ui.open("home")
    },
  }
}
