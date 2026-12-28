import { E, L, W, art, duoSVG, faceSVG, gold, ink, svg } from "../art.ts"
import { other, safe, type Pair, type Snapshot } from "../core.ts"
import { graph, lines, refrigerator, washi } from "./artwork.ts"
import { palette, hintLimit, type Stamp } from "./ink.ts"
import type { View } from "./server.ts"

type Screen = Snapshot<View>
const icon = (path: string) => svg(L(path, "currentColor", 2.6), "0 0 24 24")
const checked = svg(L("M5 12l4 4L19 6", W, 3.6), "0 0 24 24")
const happy = svg(E(12, 12, 11, gold) + L("M7 10v1m10-1v1M8 15q4 5 8 0", ink, 2.2), "0 0 24 24")
const stampLabels: Record<Stamp, string> = {
  cat: faceSVG(1, "happy") + "Add a cat",
  face: happy + "Add face",
  hearts: art("heart") + "Add hearts",
}
const looks = (s: Screen): Pair<number> => (s.characters[0] === 0 ? s.looks : [s.looks[1], s.looks[0]])
function button(action: string, label: string, style = "minor", attrs = ""): string {
  return `<button type="button" data-doodle-action="${action}" class="${style}" ${attrs}>${label}</button>`
}

export function invitation(s: Screen, confirm: boolean): string {
  const { seat, view, mode } = s
  const name = safe(s.names[other(seat)])
  const own = view.invite?.from === seat
  const local = mode === "local"
  const title = confirm ? local ? "Share this paper?" : `Invite ${name}?` :
    own ? `Waiting for ${name}` : `${name} wants to draw!`
  const text = view.hasDraft
    ? `Your unfinished lines will be visible to ${name} when you both join.`
    : local ? "Pass the phone to agree. Both of you will see each new line on this paper." :
      "You’ll draw on the same paper. Either of you can go back to turns."
  const consent = `data-revision="${view.revision}" data-id="${view.invite?.id ?? ""}"`
  let actions: string
  if (confirm) {
    actions =
      button("confirm", local ? "Ask " + name : "Invite &amp; share when they join", "primary", consent) +
      button("cancel", "Keep it private")
  } else if (own) {
    actions =
      (mode === "local" ? button("handoff", "Pass to " + name, "primary") : "") +
      button("decline", "Cancel invitation", mode === "local" ? "minor" : "primary", consent)
  } else {
    actions =
      button("join", view.hasDraft ? "Share my lines &amp; join" : local ? "Share paper" : "Join live drawing", "primary", consent) +
      button("decline", "Keep taking turns", "minor", consent)
  }
  return `<section class="invitation" aria-label="Live drawing invitation" data-kind="question">
    <div class="fig">${duoSVG(looks(s), "happy")}</div>
    <h2 aria-live="polite">${title}</h2><p>${text}</p>${actions}
  </section>`
}

export function desk(s: Screen): string {
  const { view, seat, characters } = s
  const live = view.phase === "live"
  const name = safe(s.names[seat])
  return `<section class="desk ${live ? "together" : ""}">
    <header><h1>${live ? "Drawing together" : "Your turn, " + name + "!"}</h1>
      ${live ? '<span class="online">' + (s.mode === "local" ? "Shared" : "Live") + '</span>' :
        button("invite", s.mode === "local" ? "Share paper" : "Draw live", "online")}</header>
    <div class="prompt">${faceSVG(characters[seat], "wink", s.looks[seat])}<span aria-live="polite"></span></div>
    <div class="paper">
      <svg class="pad" viewBox="0 0 320 272" role="img" aria-label="Draw on the paper" stroke-linecap="round" stroke-linejoin="round">
        ${graph}<g class="ink"></g><g class="peer"></g><g class="preview"></g>
      </svg>${washi}
    </div>
  </section><div class="panel" data-kind="question"></div>`
}

export function prompt(s: Screen): string {
  const name = s.names[other(s.seat)]
  const v = s.view
  if (v.room === 0) {
    if (v.canUndo) return "Your part is full. Undo a line or finish up."
    if (v.phase === "live") return "Your part is full. Go back to turns or let " + name + " draw."
    if (v.canPass) return "Your part is full. Pass to " + name + " to keep drawing."
    return "Paper full. Hang it on the fridge!"
  }
  if (v.phase === "live") {
    if (s.mode === "local") return "Take turns on the same paper"
    return name + (v.active[other(s.seat)] ? " is drawing…" : " can see your lines")
  }
  if (v.hint) return v.hint
  if (v.onFridge) return "The last version is up. Your new lines are private."
  if (v.resumed) return "Live drawing ended. Your turn!"
  if (v.stamp === "face" && !v.hasDraft) return "Give my cat a face!"
  if (v.drawing.length) return "What would you add?"
  return "You draw the first part!"
}

export function controls(s: Screen): string {
  const { view, seat } = s
  const name = safe(s.names[other(seat)])
  const live = view.phase === "live"
  const swatches = palette
    .map(({ color, name }, i) =>
      button("pen", checked, "chip", `style="--pen:${color}" data-pen="${i}" aria-label="${name}"`),
    )
    .join("")
  const undo = button("undo", icon("M9 5l-6 6 6 6M3 11h10q8 0 8 8") + "Undo", "tool")
  const redo = button("redo", icon("M15 5l6 6-6 6M21 11H11q-8 0-8 8") + "Redo", "tool")
  const finish = !live && view.onFridge && !view.hasDraft ? "Done drawing" : "Hang it on the fridge"
  const actions = live
    ? button("frame", finish, "primary") +
      button("leave", "Go back to turns") +
      (s.mode === "local" ? button("handoff", "Pass to " + name) : "")
    : !view.room && !view.canPass && view.canFrame
      ? button("frame", finish, "primary")
      : button("pass", "Pass to " + name, "primary") +
        (view.canFrame
          ? button("frame", finish)
          : '<p class="tip">Your lines stay private until you pass or share the paper.</p>')
  return `<div class="studio"><div class="colors" role="group" aria-label="Pen colour">${swatches}</div>
    <div class="tools">${button("stamp", stampLabels[view.stamp], "tool")}${undo}${redo}</div>${actions}</div>`
}

function tray(s: Screen, hint: string | null): string {
  const { view, seat } = s
  const name = safe(s.names[other(seat)])
  const finished = view.phase === "framed"
  if (hint !== null) {
    return `<form><h2>Give ${name} a hint</h2><input aria-label="Your hint" maxlength="${hintLimit}"
       placeholder="A tiny hat, maybe?" value="${safe(hint)}">
      <button type="submit" class="primary">Send hint</button>${button("cancel", "Cancel")}</form>`
  }
  if (view.onFridge) {
    const names = s.names.map(safe).join(" &amp; ")
    const status = finished ? "Signed, " + names : `${name} can keep adding to the last version in private.`
    return `<div class="caption">Doodle together</div>
      <h1>Made by both of you</h1><p>${status}</p>
      ${
        view.sent
          ? '<p class="receipt" role="status">Sent in a sealed envelope</p>'
          : button("send", art("mail") + "Send to " + name, "primary")
      }
      ${view.waitingPicture === view.paper ? button("seen", "Back to Play") : ""}
      ${finished ? button("another", "Draw another", view.sent ? "primary" : "minor") :
        s.mode === "local" ? button("handoff", "Pass to " + name) : button("invite", "Draw together")}`
  }
  const title = view.drawing.length ? "Over to " + name + "!" : name + " goes first"
  const text = view.hint
    ? "“" + safe(view.hint) + "”"
    : view.resumed
      ? `Your live lines are here. ${name} can add more in private.`
      : view.drawing.length
        ? `You’ll see what ${name} adds when they pass it back or hang it up.`
        : `The first lines will show up here when ${name} passes the paper.`
  const action = s.mode === "local"
    ? button("handoff", "Pass to " + name, "primary")
    : button("invite", "Draw together", "primary")
  const take = s.mode === "paired" && !view.claimed && !view.resumed
    ? button("take", view.drawing.length ? "Take back the paper if untouched" : "Go first if the paper is blank")
    : ""
  return `<div class="caption">${view.drawing.length ? "Taking turns" : "Doodle together"}</div>
    <h1>${title}</h1><p>${text}</p>${action}
    <div class="tray-actions">${button("hint", view.hint ? "Edit hint" : "Leave a hint")}
      ${view.canFrame ? button("frame", "Hang it on the fridge") : ""}</div>${take}`
}

export function previousPicture(s: Screen): string {
  const id = "doodle/doodle-" + s.view.waitingPicture
  const ink = s.memories.find(memory => memory.id === id)?.drawing
  const partner = other(s.seat)
  const caption = safe(s.names[partner]) + " started another drawing. This one is saved in Keepsakes."
  return `<section class="kitchen framed">
    ${refrigerator(s.characters[partner], lines(ink ?? []), true, looks(s))}
    <header><span class="sn-wordmark">snoodle</span><span class="tag">${art("heart")}On our fridge</span></header>
  </section>
  <div class="tray" data-kind="done"><h1>Made by both of you</h1><p>${caption}</p>
    ${button("review", "See the new paper", "primary")}</div>`
}

export function fridge(s: Screen, hint: string | null): string {
  const v = s.view
  const picture = refrigerator(s.characters[v.turn], lines(v.drawing), v.onFridge, looks(s))
  const content = v.invite ? invitation(s, false) : tray(s, hint)
  return `<section class="kitchen ${v.onFridge ? "framed" : ""}">${picture}
    <header><span class="sn-wordmark">snoodle</span>
      <span class="tag">${art("heart")}${v.onFridge ? "On our fridge" : "In progress"}</span>
    </header></section>
    <div class="tray" data-kind="${v.onFridge ? "done" : "note"}">${content}</div>`
}
