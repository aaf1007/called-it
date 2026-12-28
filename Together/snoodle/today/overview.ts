import {art, duoSVG, journeyScene, outfits} from "../art.ts"
import {other, safe} from "../core.ts"
import type {Moment} from "../life/daily.ts"
import type {Screen} from "../life/home.ts"
import {shift} from "../life/setup.ts"
import {button, icon, pressed, primary, title, type Mount} from "../ui/design.ts"
import {badges} from "../ui/notes.ts"
import {respond, waiting, waitingList} from "../ui/waiting.ts"
import {labels, mix, moments} from "./mix.ts"
import {overnightLink} from "./overnight.ts"
import {animalLooks, checkmark, room, sheet, show, top} from "./shared.ts"

function apartment(s: Screen): string {
  const count = badges(s)
  const partner = s.names[other(s.seat)]
  const mail = art("mail") + (count ? '<b>' + (count > 99 ? "99+" : count) + '</b>' : "")
  const tools = '<div class="mix-tools">' +
    button("inbox", mail, "sn-circle mix-inbox", count ? "Inbox, " + count + " unread" : "Inbox") +
    button("settings", icon("gear"), "sn-circle", "Settings") + '</div>'
  const swap = s.mode === "local" ? button("handoff", '<span>' + icon("switch") + 'Switch partner</span>',
    "mix-switch", "Switch partner to " + partner) : ""
  return '<div class="mix-room">' + top(s, "", tools) +
    '<div class="mix-doors">' +
    button("apartment", '<span>' + art("home") + 'Apartment</span>', "mix-apartment", "Open apartment") +
    swap + button("hug", '<span>' + art("heart") + 'Send hug</span>', "mix-hug", "Send hug to " + partner) +
    '</div>' + room(s) + '</div>'
}

type Cards = ReturnType<typeof mix>

function progress({plan}: Screen, cards: Cards, choosing: boolean): string {
  const n = plan.done.length
  const saved = cards.filter(card => card.waiting).length
  const ready = n === moments.length && !plan.opened
  const hint = saved && !choosing ? '<p class="mix-saved">' +
    (saved === 1 ? "1 turn saved." : saved + " turns saved.") + ' Finish each moment together.</p>' : ""
  return '<div class="mix-progress"><h1>Today’s mix</h1>' +
    button("personalize", icon(choosing ? "close" : "options"), "sn-circle",
      choosing ? "Close preferences" : "Personalize today’s mix", 'aria-expanded="' + choosing + '"') +
    '<b aria-live="polite">' + n + '/3</b>' +
    button("chest", art(plan.opened ? "open" : "chest"), "mix-chest" + (ready ? " mix-ready" : ""),
      "Daily chest, " + (plan.opened ? "opened" : ready ? "ready" : "complete all three moments to unlock")) +
    '</div><div class="mix-track" aria-hidden="true">' +
    moments.map((_, i) => i < n ? '<i class="filled"></i>' :
      i < n + saved ? '<i class="started"></i>' : '<i></i>').join("") + '</div>' + hint
}

function mixRow(id: string, moment: Moment, label: string, status: string, checked: boolean, preference = false) {
  const {image, kind} = labels[moment]
  return button(id, '<i>' + art(image) + '</i><span>' + safe(label) + '<small>' + safe(status) + '</small></span>' +
    (checked ? checkmark() : icon("next")), "sn-row", "",
    'data-kind="' + kind + '" ' + (preference ? pressed(checked) : ""))
}

function preferences(preferred: Moment): string {
  return '<section class="mix-preferences">' +
    '<h2>What comes first?</h2><p>We’ll put your favorite first when it’s your turn. You can still do all three in any order.</p>' +
    moments.map(id => mixRow("prefer/" + id, id, labels[id].title, labels[id].tip, id === preferred, true)).join("") +
    '</section>'
}

function activities(s: Screen, cards: Cards): string {
  const done = s.plan.done.length === moments.length
  const handoff = s.mode === "local" && cards[0].waiting
  const feature = done ? {
    id:s.plan.opened ? "journey" : "chest", prompt:"You two did it!", status:"All 3 complete",
    action:s.plan.opened ? "See your journey" : "Open your chest", image:"star", kind:"done",
  } : handoff ? {
    id:"handoff", prompt:"Your part is done!", status:"Ready to switch",
    action:"Pass to " + s.names[other(s.seat)], image:"mail", kind:"note",
  } : cards[0]
  return '<section class="mix-feature" data-kind="' + feature.kind + '">' +
    '<div><div><div class="sn-caption">' + safe(feature.status) + '</div><h2 class="sn-prompt">' +
    safe(feature.prompt) + '</h2></div>' + art(feature.image) + '</div>' +
    primary(feature.id, feature.action) + '</section>' +
    cards.slice(done || handoff ? 0 : 1).map(card =>
      mixRow(card.id, card.id, card.label, card.status, card.done)).join("")
}

export const home: Mount = (root, ui) => show(root, ui, () => {
  let choosing = false
  return {
    render(s) {
      const preferred = ui.session.prefs.preferred ?? "question"
      const cards = mix(s, preferred)
      return apartment(s) + '<section class="mix-deck">' + overnightLink(s) + progress(s, cards, choosing) +
        (choosing ? preferences(preferred) : activities(s, cards) + waitingList(waiting(s), 2)) + '</section>'
    },
    async activate(id) {
      if (id.startsWith("reply/")) return respond(ui, id)
      if (id === "personalize") {
        choosing = !choosing
        return
      }
      const selected = moments.find(moment => id === "prefer/" + moment)
      if (!selected) return
      const prefs = ui.session.prefs
      const old = prefs.preferred
      prefs.preferred = selected
      try {
        await ui.device.save()
        choosing = false
      } catch (error) {
        prefs.preferred = old
        throw error
      }
    },
  }
})

// Centers on the 390 × 756 trail from the artwork library, bottom to top.
const stops = [
  ["question", 109, 616], ["note", 244, 474], ["quick", 121, 327], ["chest", 237, 181],
] as const
const path = journeyScene.replace("<svg ", '<svg preserveAspectRatio="none" ')

export const journey: Mount = (root, ui) => show(root, ui, () => ({
  render(s) {
    const {plan} = s
    const locked = plan.done.length < moments.length
    const next = locked ? mix(s, ui.session.prefs.preferred)[0].id : "chest"
    const nodes = stops.map(([id, x, y]) => {
      const chest = id === "chest"
      const done = chest ? plan.opened : plan.done.includes(id)
      const {title, image} = chest ? {title:"Daily chest", image:done ? "open" : "chest"} : labels[id]
      const current = !done && id === next
      const mark = done ? checkmark() : chest && locked ? '<i class="today-lock">' + icon("lock") + '</i>' : ""
      const status = done ? ", complete" : chest && locked ? ", finish all three moments to unlock" : ""
      return button(id, '<span class="journey-step">' + art(image) + mark + '</span><b>' + title + '</b>',
        "journey-stop", title + status, 'style="left:' + x / 390 * 100 + '%;top:' + y / 756 * 100 + '%" ' +
        (current ? 'aria-current="step"' : ""))
    }).join("")
    const friends = button("hug", duoSVG(animalLooks(s), "open"), "journey-friends",
      "Send a hug to " + s.names[other(s.seat)])
    return '<div class="today-journey">' + top(s, "Our journey") +
      '<div class="journey-path">' + path + nodes + friends + '</div></div>'
  },
}))

const dateLabel = new Intl.DateTimeFormat("en", {weekday:"long", month:"long", day:"numeric", timeZone:"UTC"})

function week({plan, day}: Screen): string {
  return '<div class="today-week" role="list" aria-label="Last seven days">' +
    Array.from({length:7}, (_, i) => {
      const key = shift(day, i - 6)
      const label = dateLabel.format(Date.parse(key))
      const active = plan.active.includes(key)
      return '<div role="listitem" aria-label="' + label + (active ? ", complete" : ", open") + '"' +
        (i === 6 ? ' aria-current="date"' : "") + '><small>' + label[0] + '</small>' +
        (active ? checkmark() : '<i>·</i>') + '</div>'
    }).join("") + '</div>'
}

export const streak: Mount = (root, ui) => show(root, ui, () => ({
  render(s) {
    const count = s.plan.streak
    const headline = count ? count + (count === 1 ? " day" : " days") + " together" : "Start your streak"
    const copy = s.plan.active.includes(s.day) ? "You both showed up today." : "Finish one moment together to add today."
    return sheet(s, "streak", "flame", title(headline, copy) + week(s) +
      '<div class="today-summary"><div>' + art("heart") + '<b>' + s.hearts + '</b><small>Hearts</small></div>' +
      '<div>' + art("chest") + '<b>' + s.plan.wardrobe.length + '/' + outfits.length + '</b><small>Outfits</small></div></div>' +
      primary("journey", "See journey"))
  },
}))
