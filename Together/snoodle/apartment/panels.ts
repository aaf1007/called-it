import { L, R, W, art, gift, svg } from "../art.ts"
import { gameIds, other, safe, type Snapshot } from "../core.ts"
import {
  anniversaries, canPreview, choices, labels, memoryFor, places, prices, travelSeconds, type Choice, type Slot,
} from "./catalog.ts"
import { careIcons, moon, sun, swatch } from "./decor.ts"
import { crowned, interior, outing } from "./scene.ts"
import type { View } from "./server.ts"

type Home = Snapshot<View>
export type Panel = Slot | "clover"
export interface Screen {
  panel: Panel
  inspect: Choice | null
  celebrate: boolean
  learned: boolean
}

const back = svg(L("M15 5l-7 7 7 7", "currentColor", 2.9), "0 0 24 24")
const forward = svg(L("M9 5l7 7-7 7", "currentColor", 2.9), "0 0 24 24")
const checkmark = svg(L("M5 12l5 5L19 7", W, 3.4), "0 0 24 24")
const lock = svg(L("M7 10V8a5 5 0 0 1 10 0v2", W, 3) + R(4, 9, 16, 13, 4, W), "0 0 24 24")
const themes: Record<Panel, string> = {
  sofa: "question", rug: "question", frame: "game", clover: "note",
  garland: "game", find: "question", milestone: "note",
}

function button(action: string, label: string, style: string, attributes = ""): string {
  return `<button type="button" class="apt-${style}" data-apt="${action}" ${attributes}>${label}</button>`
}

const link = (action: string, title: string): string => button(action, title, "link")
const primary = (action: string, title: string): string => button(action, title, "primary")
const titleRow = (title: string, link: string): string =>
  `<div class="apt-title"><h1>${title}</h1>${link}</div>`
const caption = (text: string): string => `<p class="apt-caption">${text}</p>`

interface Tile {
  index: Choice
  selected: boolean
  image: string
  label: string
  description?: string
  locked?: boolean
}

function tile({ index, selected, image, label, description, locked }: Tile): string {
  const mark = locked ? `<i class="apt-lock">${lock}</i>` : selected ? `<i>${checkmark}</i>` : ""
  const name = safe(description ?? label) + (locked ? ", locked" : "")
  return button("choose", image + `<span>${label}</span>` + mark, "choice",
    `data-index="${index}" aria-label="${name}" aria-pressed="${selected}"`)
}

function tabs(panel: Panel): string {
  const tab = (target: Panel, label: string, selected = target === panel): string =>
    button(target, label, "tab", `aria-pressed="${selected}"`)
  const drawer = panel === "garland" || panel === "find" || panel === "milestone"
  const links = drawer
    ? tab("garland", "Shop") + tab("find", "Adventures") + tab("milestone", "Milestones")
    : tab("sofa", "Decor", panel === "sofa" || panel === "rug") + tab("clover", "Clover") + tab("frame", "Keepsakes")
  return `<div class="apt-tabs${drawer ? " apt-drawer" : ""}" role="group" aria-label="Choose a section">${links}</div>`
}

export function selection(ctx: Home, slot: Slot, inspect: Choice | null): Choice {
  const { preview, room } = ctx.view
  if (inspect !== null) return inspect
  if (preview?.slot === slot) return preview.index
  if (room[slot] !== null) return room[slot]
  if (slot === "frame") return choices.find(index => canPreview(ctx, ctx.view, slot, index)) ?? 0
  return 0
}

function tiles(ctx: Home, slot: Slot, selected: Choice): string {
  const { found, owned } = ctx.view
  return '<div class="apt-tiles">' + choices.map(index => {
    const name = labels[slot][index]
    let label = name
    let description: string | undefined
    if (slot === "milestone") label = anniversaries[index]
    if (slot === "find" && !found[index]) label = places[index]
    if (slot === "garland") {
      description = name + (owned[index] ? ", owned" : ", " + prices[index] + " shared hearts")
      if (!owned[index]) label = prices[index] + " ♥"
    }
    return tile({
      index, selected: index === selected, label, description,
      image: swatch(ctx, slot, index, found),
      locked: slot !== "find" && !canPreview(ctx, ctx.view, slot, index),
    })
  }).join("") + "</div>"
}

interface Prompt {
  title: string
  caption: string
  action: string
}

function framePrompt(ctx: Home, index: Choice): Prompt {
  const memory = memoryFor(ctx, index)
  if (memory) return {
    title: safe(memory.title),
    caption: index === 0 ? "Your latest drawing together." : "A souvenir from your latest confirmed date.",
    action: primary("apply", "Hang it up"),
  }
  if (index === 0) return {
    title: "Your first doodle",
    caption: "Finish a drawing together to frame it here.",
    action: primary("doodle", "Draw together"),
  }
  if (index === 1) return {
    title: "Your next date",
    caption: "Confirm a date to get a souvenir for your wall.",
    action: primary("dates", "Open Date Match"),
  }
  return {
    title: "Clover’s first trick",
    caption: ctx.view.trained ? "You taught Clover to hop!" : "Teach Clover a trick to unlock this.",
    action: ctx.view.trained ? primary("apply", "Hang it up") : primary("clover", "Visit Clover"),
  }
}

function shopPrompt(ctx: Home, index: Choice): Prompt {
  const name = labels.garland[index]
  const title = "Window garlands"
  const price = prices[index]
  if (ctx.view.owned[index]) return {
    title, caption: "You both own " + name + ".", action: primary("apply", "Hang " + name),
  }
  if (ctx.hearts < price) {
    const gap = price - ctx.hearts
    const allPlayed = new Set(ctx.stamps).size === gameIds.length
    return {
      title, caption: `${gap} more heart${gap === 1 ? "" : "s"} for ${name}. ` +
        (allPlayed ? "New game rewards next week." : "Earn 5 per new game this week."),
      action: allPlayed ? primary("room", "Back to the room") : primary("games", "Play a daily game"),
    }
  }
  const draft = ctx.view.preview
  if (draft?.slot === "garland" && draft.index === index && draft.price !== null) return {
    title: "Buy " + name + "?",
    caption: `Your shared balance will be ${ctx.hearts - price} heart${ctx.hearts - price === 1 ? "" : "s"}.`,
    action: primary("confirm", "Confirm · " + price + " hearts"),
  }
  return {
    title, caption: "Preview first. Pay with shared hearts.",
    action: primary("quote", `Spend ${price} hearts on ${name}`),
  }
}

function prompt(ctx: Home, slot: Slot, index: Choice): Prompt {
  const name = labels[slot][index]
  switch (slot) {
    case "sofa":
    case "rug": return {
      title: "Choose a " + slot, caption: "Only you see this preview.",
      action: primary("apply", `Use ${name} ${slot}`),
    }
    case "frame": return framePrompt(ctx, index)
    case "garland": return shopPrompt(ctx, index)
    case "find": {
      const trail = places[index].toLowerCase()
      if (ctx.view.found[index]) return {
        title: ["Clover found tulips!", "Clover found a pearl!", "A tiny mushroom!"][index],
        caption: "A little souvenir from the " + trail + ".",
        action: primary("apply", "Keep in the room"),
      }
      if (ctx.view.hop !== null) return {
        title: "Clover’s mid-hop!",
        caption: "Finish the trick before heading out.",
        action: primary("clover", "Visit Clover"),
      }
      return {
        title: "Send Clover exploring",
        caption: `A ${travelSeconds[index]}-second trip with a surprise gift.`,
        action: primary("explore", "Visit the " + trail),
      }
    }
    case "milestone": {
      const when = ["first month", "100 days", "first anniversary"][index]
      return ctx.view.milestones[index] ? {
        title: name, caption: "A gift for your " + when + " together.",
        action: primary("apply", "Put up " + name.toLowerCase()),
      } : {
        title: name, caption: "Unlocks on your " + ["one-month anniversary.", "100th day together.", "first anniversary."][index],
        action: primary("find", "Explore with Clover"),
      }
    }
  }
}

function furniture(ctx: Home, slot: Slot, inspect: Choice | null): string {
  const index = selection(ctx, slot, inspect)
  const draft = ctx.view.preview
  const trying = draft?.slot === slot && draft.index === index
  const next = slot === "sofa" ? "rug" : "sofa"
  const basic = slot === "sofa" || slot === "rug"
  const info = prompt(ctx, slot, index)
  let outside = basic ? link(next, (next === "rug" ? "Rug" : "Sofa") + forward)
    : slot === "frame" ? "" : link("room", back + "Room")

  if (trying) {
    if (basic || slot === "frame" || draft.price !== null) outside = link("cancel", "Cancel")
    if (draft.changed) {
      info.title = "Take another look"
      info.caption = "The room changed. Here’s how it looks now."
      info.action = primary("preview", "Refresh preview")
    } else if (slot === "frame" || slot === "find") {
      info.caption = "Only you see this preview."
    }
  } else if (ctx.view.room[slot] === index) {
    if (basic) {
      info.caption = slot === "sofa" ? "Tap the heart to send a hug." : "Try a new look on your phone."
      info.action = primary(next, "Choose a " + next)
    } else {
      info.caption = labels[slot][index] + " · In your room"
      info.action = primary("remove", "Take down")
    }
  } else if (canPreview(ctx, ctx.view, slot, index)) {
    info.action = primary("preview", "Preview " + labels[slot][index])
  }
  return titleRow(info.title, outside) + caption(info.caption) + tiles(ctx, slot, index) + info.action
}

function pet(ctx: Home, learned: boolean): string {
  const { care, hop, trained } = ctx.view
  const partner = safe(ctx.names[other(ctx.seat)])
  const waiting = hop === ctx.seat
  const tools = choices.map(index => tile({
    index, selected: care === index, label: ["Feed", "Play", "Pet"][index], image: careIcons[index],
  })).join("")
  let title = care === null ? "Meet Clover" : ["Clover loves carrots!", "Look at that catch!", "Clover feels loved"][care]
  let text = trained ? "Try another hop together." : "Teach a trick to earn a keepsake."
  let action = primary("hop", trained ? "Hop together" : "Teach Clover to hop")
  let extra = link("find", "Explore" + forward)
  if (hop !== null) {
    title = waiting ? "Clover’s in the air!" : "High five, " + safe(ctx.names[ctx.seat]) + "!"
    text = waiting ? partner + " can give Clover a high five." : partner + " got Clover to jump."
    extra = waiting && ctx.mode === "local" ? link("stop", "Cancel") : ""
    action = waiting ? ctx.mode === "local" ? primary("handoff", "Pass to " + partner) : primary("stop", "Cancel trick")
      : primary("highFive", "High five Clover")
  } else if (learned) {
    title = "Clover learned Hop!"
    text = "You earned a framed clover and 5 shared hearts."
    action = primary("reward", "See the keepsake")
  }
  const progress = crowned(ctx) ? "Clover earned a crown this week!" :
    `Clover’s crown · ${new Set(ctx.stamps).size} of 4 games this week`
  return titleRow(title, extra) + caption(text) + '<div class="apt-tiles">' + tools + "</div>" + action +
    button("games", art("play") + "<span>" + progress + "</span>" + forward, "games")
}

function toolbar(ctx: Home, ui: Screen): string {
  const { night, hop, trip } = ctx.view
  const partner = safe(ctx.names[other(ctx.seat)])
  const nightLabel = night ? "Switch to day" : "Switch to night"
  const light = button("light", svg(night ? sun : moon), "light", `aria-label="${nightLabel}"`)
  const wallet = button("garland", art("heart") + ctx.hearts + "<span>Shop</span>", "wallet",
    `aria-label="Shop, ${ctx.hearts} shared hearts"`)
  let first = '<span class="sn-wordmark">snoodle</span>'
  if (hop === other(ctx.seat) && ui.panel !== "clover") {
    first = button("highFive", "High five with " + partner + forward, "ping")
  } else if (ui.learned && ui.panel !== "clover") {
    first = button("clover", "Clover learned Hop!" + forward, "ping")
  } else if (trip) {
    first = button("find", "Visit Clover" + forward, "ping")
  }
  return `<div class="apt-toolbar">${first}${wallet}${light}</div>`
}

function targets(ctx: Home): string {
  const hit = (target: string, name: string) =>
    button(target, "", "hit", `aria-label="${safe(name)}"`)
  return hit("clover", "Visit Clover") + hit("frame", "Change the picture") +
    hit("sofa", "Change the sofa") + hit("rug", "Change the rug") +
    button(ctx.view.room.find === null ? "rug" : "find", "", "hit apt-right", 'aria-hidden="true" tabindex="-1"') +
    hit("hug", "Hug " + ctx.names[other(ctx.seat)])
}

function adventure(ctx: Home, now: number, trip: NonNullable<View["trip"]>): string {
  const { trail, returnsAt } = trip
  const remaining = Math.max(0, Math.ceil((returnsAt - now) / 1000))
  const ready = remaining === 0
  const scene = outing(ctx, trail, ready) +
    '<div class="apt-toolbar"><span class="sn-wordmark">snoodle</span>' +
    button("room", back + "Room", "ping") + "</div>"
  const progress = ready ? svg(gift()) :
    `<progress max="${travelSeconds[trail]}" value="${travelSeconds[trail] - remaining}" aria-label="Trail progress"></progress>`
  const prompt = ready ? primary("unpack", "Open together") : primary("room", "Back to the room")
  return `<div class="apt-scene">${scene}</div><section class="apt-sheet apt-trip" data-kind="note">
    <strong>${places[trail]} adventure</strong>
    <h1>${ready ? "Clover found something!" : "Clover is exploring"}</h1>
    ${caption(ready ? "It’s a surprise for both of you." : `Back in ${remaining} second${remaining === 1 ? "" : "s"}. You can leave and come back.`)}
    ${progress}${prompt}</section>`
}

export function page(ctx: Home, ui: Screen, now: number): string {
  const { panel, inspect, celebrate, learned } = ui
  const { trip, preview } = ctx.view
  if (trip && (panel === "find" || panel === "clover")) return adventure(ctx, now, trip)
  const trial = preview && panel === preview.slot && (inspect === null || inspect === preview.index) ? panel : undefined
  const room = interior(ctx, { home: false, preview: trial, celebrate })
  const controls = panel === "clover" ? pet(ctx, learned) : furniture(ctx, panel, inspect)
  return `<div class="apt-scene${celebrate ? " apt-happy" : ""}">${room}${toolbar(ctx, ui)}${targets(ctx)}</div>
    <section class="apt-sheet" data-kind="${themes[panel]}">${tabs(panel)}${controls}</section>`
}
