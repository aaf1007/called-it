import { L, W, heart, svg } from "../art.ts"
import { other, safe, type Snapshot } from "../core.ts"
import { jarArt, locked, missionArt, paint, pairIcon, waitingArt } from "./artwork.ts"
import { ideas, type IdeaId } from "./ideas.ts"
import type { Entry, View } from "./server.ts"
import { inputValue, slotDay, slotTime, when } from "./time.ts"

type Screen = Snapshot<View>
export interface Picker {
  id: IdeaId
  version: number
  value: string
  slots: number[]
}

const icon = (path: string) => svg(L(path, "currentColor", 2.7), "0 0 24 24")
const back = icon("M15 5l-7 7 7 7")
const next = icon("M9 5l7 7-7 7")
const partner = (screen: Screen) => safe(screen.names[other(screen.seat)])
function button(action: string, label: string, style = "minor", attrs = ""): string {
  return `<button type="button" data-date-action="${action}" class="${style}" ${attrs}>${label}</button>`
}

function jarLink(s: Screen, saved = false): string {
  const waiting = s.view.jar.some((plan) => plan.offer?.by === other(s.seat))
  const label = waiting ? "Reply in our jar" : saved ? "Saved to our date jar" : "Our date jar"
  return button("jar", jarArt + label, "saved" + (waiting ? " incoming" : ""))
}

function ticket(id: IdeaId, reveal: boolean): string {
  const idea = ideas[id]
  return `<div class="ticket">
    <div class="art">${paint[id](reveal)}</div>
    <div class="copy"><div class="meta">${idea.meta}</div>
      <h2>${idea.title}</h2><p>${reveal ? idea.plan : idea.ask}</p>
    </div>
  </div>`
}

function picking(s: Screen): string {
  const { cards, ballot } = s.view
  if (!ballot) return ""
  const { cursor, picks } = ballot
  const meter = cards
    .map((_, i) => `<span class="${i === cursor ? "current" : i < cursor ? "filled" : ""}"></span>`)
    .join("")
  const vote = (yes: boolean, label: string) =>
    button(yes ? "like" : "pass", label, "primary", `aria-pressed="${picks[cursor] === yes}"`)
  const foot = cursor
    ? button("previous", back + "Previous idea", "previous")
    : `<p class="privacy">${locked}Only mutual picks are revealed</p>`
  return `<section class="picking" data-kind="game">
    <header><div>${pairIcon}<h1>Date Match</h1></div><span class="count">${cursor + 1} of ${cards.length}</span></header>
    <div class="meter" aria-hidden="true">${meter}</div>
    ${ticket(cards[cursor], false)}
    <div class="actions">${vote(false, icon("M6 6l12 12M18 6L6 18") + "Pass")}
      ${vote(true, svg(heart(12, 11, 0.53, W), "0 0 24 24") + "I’m in")}</div>
    <footer>${foot}${s.view.jar.length || cursor ? jarLink(s) : ""}</footer>
  </section>`
}

function waiting(s: Screen, empty: boolean): string {
  const name = partner(s)
  const heading = empty ? "No match this round" : "Your picks are in!"
  const title = s.view.nextStarted ? name + " started a new round" : empty ? "Try another night" : "Waiting for " + name
  const description = empty
    ? "Play again whenever you like. Your individual picks stay private."
    : `Once ${name} finishes, you’ll only see the dates you both picked.`
  const looks: [number, number] = s.characters[0] === 0 ? s.looks : [s.looks[1], s.looks[0]]
  const local = s.mode === "local" && !empty
  const action = empty
    ? button("again", s.view.nextStarted ? "Join next round" : "Play again", "primary")
    : button("review", "Review my picks", local ? "minor" : "primary")
  return `<section class="letter" data-kind="game">
    <div class="sun">Date Match</div><h1>${heading}</h1>
    ${waitingArt(looks, empty)}
    <div class="end"><h2>${title}</h2><p>${description}</p>
      ${local ? button("handoff", "Pass to " + name, "primary") : ""}
      ${action}
      ${s.view.jar.length ? jarLink(s) : ""}
    </div>
  </section>`
}

export function roundScreen(s: Screen, page: number): string {
  const { cards, ballot, matches, jar } = s.view
  if (!matches) return ballot?.cursor === cards.length ? waiting(s, false) : picking(s)
  if (!matches.length) return waiting(s, true)
  const id = matches[page]
  const plan = jar.find((item) => item.id === id)!
  const paging =
    matches.length === 1
      ? s.names.map(safe).join(" &amp; ")
      : button("prev", back, "arrow", 'aria-label="Previous match"') +
        `<b>${page + 1} of ${matches.length} matches</b>` +
        button("next", next, "arrow", 'aria-label="Next match"')
  const label = plan.offer?.by === other(s.seat)
    ? "See suggestion"
    : plan.offer || plan.time !== null || plan.mission || plan.expiredOffer
      ? "See plan"
      : plan.past !== undefined ? "Plan it again" : "Pick a time"
  return `<section class="result" data-kind="game">
    <div class="caption">You both said yes</div><h1>It’s a match!</h1>
    ${ticket(id, true)}<div class="paging">${paging}</div>
    ${button("plan", label, "primary")}
    <footer>${jarLink(s, true)}${button("again", s.view.nextStarted ? "Join next round" : "New round")}</footer>
  </section>`
}

export function jarScreen(s: Screen): string {
  const slips = s.view.jar
    .map(({ id, time, past, offer, mission, expiredOffer }) => {
      const label = offer
        ? offer.by === s.seat
          ? "Waiting for " + partner(s)
          : "Reply to " + partner(s)
        : time !== null
          ? safe(when(time))
          : past !== undefined ? (mission ? "Date started · " : "Past date · ") + safe(when(past)) : "Ready to plan"
      const expired = expiredOffer ? "<small>Suggested time passed</small>" : ""
      const body = paint[id](false) + `<span>${ideas[id].title}<small>${label}</small>${expired}</span>` + next
      return button("slip", body, "slip", `data-id="${id}"`)
    })
    .join("")
  return `<section class="collection" data-kind="game">
    <div class="jar-hero">${jarArt}<h1>Our date jar</h1><p>Every match goes here.</p></div>
    <div class="slips">${slips || "<p>When you both pick the same date, it’ll show up here.</p>"}</div>
    ${button("return", "Back to Date Match", "primary")}
  </section>`
}

export function pickerNote(s: Screen, plan: Entry): string {
  if (plan.offer) return `${partner(s)} suggested ${safe(when(plan.offer.at))}.`
  if (plan.time !== null) return `Your plan stays at ${safe(when(plan.time))} until you both agree.`
  if (plan.past !== undefined) return "Your past date will stay in Keepsakes."
  return `${partner(s)} can say yes or suggest another time.`
}

function timePicker(picker: Picker, s: Screen, plan: Entry, now: number): string {
  const options = picker.slots
    .map((time) =>
      button(
        "slot",
        `<span>${safe(slotDay(time))}</span>${safe(slotTime(time))}`,
        "slot",
        `data-time="${time}" aria-pressed="${picker.value === inputValue(time)}"`,
      ),
    )
    .join("")
  return `<h2>Pick a time</h2><p class="picker-note">${pickerNote(s, plan)}</p>
    <div class="slots">${options}</div>
    <label>Your local date and time
      <input type="datetime-local" required min="${inputValue(now + 60_000)}" value="${safe(picker.value)}">
    </label>
    <p role="status" class="change" hidden></p>
    ${button("suggest", "Suggest to " + partner(s), "primary")}
    ${button("later", "Maybe later")}`
}

export function planScreen(s: Screen, plan: Entry, picker: Picker | null, opened: boolean, now: number): string {
  const { id, time, past, offer, mission } = plan
  const name = partner(s)
  const theirs = other(s.seat)
  let poster = paint[id](true)
  let label = "In our date jar"
  let kind = "game"
  let body: string
  if (opened && mission) {
    label = "Only for " + safe(s.names[s.seat])
    kind = "note"
    poster = missionArt(s.characters[theirs], s.looks[theirs])
    body = `<h2>${safe(mission.title)}</h2><p>${safe(mission.text)}</p>` + button("cover", "Hide my mission", "primary")
  } else if (picker) {
    body = timePicker(picker, s, plan, now)
  } else if (offer) {
    const mine = offer.by === s.seat
    label = mine ? "Waiting for " + name : name + " suggested"
    const info =
      time !== null
        ? `Still on for ${safe(when(time))} until you both agree.`
        : past !== undefined
          ? "This would be a new date. Your past date stays in Keepsakes."
          : mine
            ? `You’re all set if ${name} says yes.`
            : "Does this time work for you?"
    body = `<h2>${safe(when(offer.at))}</h2><p>${info}</p>`
    if (mine) {
      if (s.mode === "local") body += button("handoff", "Pass to " + name, "primary")
      body += button("leave", "Take back suggestion", s.mode === "local" ? "minor" : "primary")
    } else {
      body +=
        button("accept", "Works for me", "primary") +
        button("choose", "Suggest another time") +
        button("leave", time !== null ? "Keep our agreed time" : "Keep it in the jar", "minor muted")
    }
    if (mission) body += button("mission", locked + "Open my mission")
  } else if (time !== null) {
    kind = "done"
    label = "It’s a date!"
    body =
      `<h2>${safe(when(time))}</h2><p>Want a secret mission? Your partner gets a different one. Open yours or leave it sealed.</p>` +
      button("mission", locked + "Open my mission", "primary") +
      button("choose", "Find another time")
  } else if (past !== undefined && mission) {
    kind = "done"
    label = "Date started"
    body =
      `<h2>${safe(when(past))}</h2><p>Your secret mission stays available for 12 hours after your date starts.</p>` +
      button("mission", locked + "Open my mission", "primary") +
      button("choose", "Plan it again")
  } else if (past !== undefined) {
    label = "Past date"
    body =
      `<h2>${safe(when(past))}</h2><p>This date is in Keepsakes. Want to do it again?</p>` +
      button("choose", "Plan it again", "primary")
  } else {
    body =
      `<h2>Make it a date</h2><p>${ideas[id].plan}</p>` +
      button("choose", "Pick a time", "primary") +
      button("jar", "See all our dates")
  }
  if (plan.expiredOffer && !opened && !picker) {
    body = `<p role="status">The suggestion for ${safe(when(plan.expiredOffer))} passed without a reply.</p>` + body
  }
  return `<section class="planning ${picker ? "choosing" : ""}" data-kind="${kind}">
    <header>${button("jar", back + "Date jar", "jar-link")}<h1>${ideas[id].title}</h1></header>
    <div class="poster">${poster}</div>
    <div class="plan-body"><div class="caption">${label}</div>${body}</div>
  </section>`
}
