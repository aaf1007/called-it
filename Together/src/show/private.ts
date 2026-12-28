import { button, element } from "../ui.ts"
import { badges, service } from "./diner.ts"
import { other, type Screen, type Task } from "./model.ts"
import {
  actButton, artStage, badge, big, box, copy, cta, icon, label, optionList, portrait,
  ticket, title, type Stage,
} from "./stage.ts"

const jobs: Record<Task["kind"], string> = {
  excuse: "Pick your excuse", think: "Think of a memory", wager: "Choose your odds",
  hunt: "Read your secret brief", guess: "Make your guess", vote: "Spend your five tokens",
  counter: "Read the order", kitchen: "Read the menu",
}

export function renderCover(stage: Stage, screen: Extract<Screen, { kind: "cover" }>, open: () => void): void {
  const { body, foot, context } = stage
  const me = context.names[screen.player]
  const partner = context.names[other(screen.player)]
  const shared = context.seat === "shared"
  body.append(
    artStage(screen.player ? "CatPhone" : "DogPhone", "hero"),
    label(jobs[screen.job]),
    title(shared ? "Pass to " + me : "Welcome back, " + me),
    copy(shared ? partner + ", eyes away for this bit." : "Your private card is face down."),
  )
  foot.append(actButton(shared ? "I’m " + me : "Show my card", open, "primary", "lock"))
}

export function renderTogether(stage: Stage, found: boolean): void {
  const { body, view } = stage
  body.append(artStage("Letter", "hero"), label(found ? "Both ready" : "Both locked"), title(found ? "Show your finds" : "Look together"),
    copy(found ? "Keep your briefs secret. You’ll each get three guesses to choose from."
      : view.round === "draft" ? "Only dates you both backed can appear here." : "Both of you back? Turn the card over."))
  cta(stage, found ? "Time to guess" : "Flip together", "flip")
}

export function renderWaiting(stage: Stage, screen: Extract<Screen, { kind: "waiting" }>): void {
  const { body, context } = stage
  body.append(artStage("Letter", "hero"), label("Locked in"), title("You’re all set"),
    copy("Waiting for " + context.names[other(screen.player)] + ". The next card opens on both phones."))
}

function draft(stage: Stage, ideas: string[]): void {
  const { body, foot, send, context } = stage
  const counts = ideas.map(() => 0)
  const remaining = label("")
  remaining.setAttribute("aria-live", "polite")
  const coins = box("ds-coins")
  const list = box("ds-ballot")
  const submit = actButton("Seal my ballot", () => send({ type: "pick", value: counts.slice() }), "primary", "lock")
  const rows = ideas.map((idea, i) => {
    const amount = element("output", "ds-amount", "0")
    amount.setAttribute("aria-label", idea)
    function adjust(change: number): void {
      counts[i] += change
      context.haptic("tap")
      update()
    }
    const minus = button("", () => adjust(-1), "ds-token")
    const plus = button("", () => adjust(1), "ds-token")
    minus.setAttribute("aria-label", "Remove a token from " + idea)
    plus.setAttribute("aria-label", "Add a token to " + idea)
    minus.append(icon("minus"))
    plus.append(icon("plus"))
    const row = box("ds-ballot-row", element("span", "", idea), minus, amount, plus)
    list.append(row)
    return { row, amount, minus, plus }
  })
  function update(): void {
    const left = 5 - counts.reduce((sum, count) => sum + count, 0)
    remaining.textContent = left ? left + " left" : "All in!"
    coins.replaceChildren(...ideas.map((_, i) => box("ds-coin" + (i >= left ? " ds-spent" : ""), icon("heart"))))
    rows.forEach(({ row, minus, plus, amount }, i) => {
      amount.textContent = String(counts[i])
      minus.disabled = counts[i] === 0
      plus.disabled = left === 0
      row.classList.toggle("ds-backed", counts[i] > 0)
    })
    submit.disabled = left !== 0
  }
  update()
  body.append(title("What sounds fun?"), copy("Spend all five. Stack them or spread them around."), box("ds-purse", coins, remaining), list)
  foot.append(submit)
}

function station(stage: Stage, task: Extract<Task, { kind: "counter" | "kitchen" }>, locked: boolean, partnerReady: boolean): void {
  const { body, context, foot, send } = stage
  const counter = task.kind === "counter"
  const shared = context.seat === "shared"
  if (task.retry) body.append(label("One more try • same order"))
  body.append(title(counter ? "At the counter" : "In the kitchen"))
  if (task.kind === "counter") {
    const { guest, badge: pin, quote } = task.ticket
    body.append(
      ticket(box("ds-order", label(guest), badge(pin)), big("“" + quote + "”")),
      copy("Read the quote and badge to the cook. Ask what to serve it in."),
    )
    if (task.readFirst) {
      body.append(copy("You’ll choose the container when you get the phone back."))
      cta(stage, "Pass to the cook", "pass", "swap")
      return
    }
    if (!locked) optionList(stage, service, "Lock the serving choice", { marks: ["plate", "box", "bag"], layout: "sides" })
  } else {
    const { codes, dishes, rules } = task.menu
    body.append(
      copy("Ask for the order and badge. Tell the counter which container goes with it."),
      box("ds-board",
        ...codes.map(([phrase, food]) => box("ds-code", element("span", "", phrase), element("strong", "", food))),
        box("ds-rules", ...badges.map((item, i) => box("ds-rule", badge(item), element("strong", "", rules[i])))),
      ),
    )
    if (!locked) optionList(stage, dishes, "Send my dish", { layout: "grid" })
  }
  if (locked) body.append(label("Locked • keep helping your partner"))
  if (shared) {
    const pass = counter ? "Pass to the cook" : "Pass to the counter"
    const check = counter ? "Check the menu again" : "Check the order again"
    const control = actButton(partnerReady ? check : pass, () => send({ type: "pass" }), locked ? "primary" : "secondary", "swap")
    if (partnerReady) foot.append(control)
    else foot.prepend(control)
  }
}

export function renderPrivate(stage: Stage, screen: Extract<Screen, { kind: "private" }>): void {
  const { body, foot, context, send, view } = stage
  const { player, task } = screen
  const partner = context.names[other(player)]
  const snack = view.round === "undercover"
  const ready = (text: string) => foot.append(actButton(text, () => send({ type: "pick", value: true }), "primary", "check"))
  const owner = portrait(player, context.names[player])
  if (context.seat !== "shared") {
    const status = element("span", "ds-status")
    status.setAttribute("aria-live", "polite")
    body.append(box("ds-id", owner, status))
  } else body.append(owner)
  switch (task.kind) {
    case "excuse":
      body.append(title("What’s our excuse?"), copy(task.premise), label("Pick what you think " + partner + " will say"))
      optionList(stage, [...task.excuses], "Seal my excuse")
      return
    case "think": {
      let i = 0
      const idea = big(task.sparks[i])
      const shuffle = actButton("Another idea", () => {
        i = (i + 1) % task.sparks.length
        idea.textContent = task.sparks[i]
        context.haptic("tap")
      }, "link", "swap")
      body.append(title("Think of a moment"), copy("Something " + partner + " would recognise. Keep it in your head. Today counts, too."),
        ticket(label("Need a spark?"), idea, shuffle), copy("You’ll find out how many words you get once you’re both ready."))
      ready("I’ve got one")
      return
    }
    case "wager":
      body.append(title("Feeling bold?"), copy("Choose how many words " + partner + " can give you. You get one guess."))
      optionList(stage, ["1 word", "3 words", "5 words"], "Lock my challenge", { values: [1, 3, 5], rewards: [3, 2, 1] })
      return
    case "hunt":
      body.append(
        artStage(snack ? "Groceries" : "Keepsake", "tiny"),
        title(snack ? "Find a snack for…" : "Find something for…"),
        ticket(label(task.callback && player === view.starter ? "Remember “" + task.callback + "”" : "Your secret brief"), big(task.brief)),
        copy(snack ? "Pick a snack nearby or describe one from memory. No need to buy it." : "Pick something within reach. Point, mime or describe it if you like."),
        copy("Keep the brief secret. Show your find when both of you are ready."),
      )
      ready("Found mine")
      return
    case "guess": {
      const reminder = element("details", "ds-reminder")
      reminder.append(element("summary", "", "Remind me of my brief"), copy(task.ownBrief))
      body.append(title("What did " + partner + " get?"), copy("Show your finds. Read these in your partner’s voice and pick the brief that fits."))
      if (task.callback && player === other(view.starter)) body.append(label("Remember “" + task.callback + "”"))
      optionList(stage, [...task.options], "Lock my guess")
      body.append(reminder)
      return
    }
    case "counter":
    case "kitchen":
      station(stage, task, screen.locked, screen.partnerReady)
      return
    case "vote":
      draft(stage, task.ideas)
  }
}
