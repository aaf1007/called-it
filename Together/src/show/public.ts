import type { Player } from "../game.ts"
import { element } from "../ui.ts"
import { other, titles, wordStars, type PublicScreen, type Round } from "./model.ts"
import { actButton, artStage, big, box, copy, cta, icon, label, portrait, stamp, stars, ticket, title, type Stage } from "./stage.ts"

const intros: Record<Round, { art: string; time: string; premise: string; action: string; button: string }> = {
  alibi: {
    art: "Oops", time: "45 sec · anywhere",
    premise: "You need the same excuse. Secretly choose the one you think your partner will pick.",
    action: "Match for a star. Split? Improvise your way out of it together to rescue the star.",
    button: "Hear the story",
  },
  memory: {
    art: "PhotoStrip", time: "90 sec · two turns",
    premise: "Think of a shared moment. Your partner picks a word limit, then gets one guess. Swap once.",
    action: "“Wet. Fries. Seagull.”\n“That bird that stole our lunch!”",
    button: "Pick a memory",
  },
  exhibit: {
    art: "Keepsake", time: "2 min · within reach",
    premise: "Each of you gets a secret brief. Find an object for it, then show your finds and guess each other’s brief.",
    action: "A charger for “How you flirt”? You gave me the long cable when I was at 8%. Each right guess earns a star.",
    button: "Open our briefs",
  },
  undercover: {
    art: "Cart", time: "3 min · kitchen or shop",
    premise: "Hunt for a snack that fits your secret brief. Show it, mime it or describe it. No shopping required.",
    action: "“My social battery” could be one last chip in a family bag. Guess each other’s briefs for a star apiece.",
    button: "Go undercover",
  },
  shift: {
    art: "Bistro", time: "5 min · six orders",
    premise: "One reads the customer’s order and badge aloud. The cook decodes the dish and calls out the container.",
    action: "Counter picks the container, cook picks the dish. Get both for a star. Swap jobs after three orders.",
    button: "Open the diner",
  },
  draft: {
    art: "Letter", time: "3 min · no spend",
    premise: "Each secretly spends five pretend tokens on tiny dates. Only ideas you both back come out of the envelope.",
    action: "Play the favourite together for a star. No overlap? Deal a fresh hand, no explanations needed.",
    button: "Deal five dates",
  },
}

function intro(stage: Stage): void {
  const { body, view, context } = stage
  const { round, game, starter } = view
  if (game === "show" && round === "alibi") {
    body.append(
      artStage("Television", "hero"), title("The Five-Minute Show"),
      copy("Three rounds, one team. Start with a terrible excuse and see where it comes back."),
      box("ds-bill", ...[
        ["Bad Alibi", "Match for a star or bluff to save it."],
        ["You Know the One", "Name a memory in five words or less."],
        ["Exhibit A", "Find a prop. Guess the brief."],
      ].map(([name, what], i) => box("ds-bill-row", element("span", "ds-index", String(i + 1)),
        box("ds-bill-text", element("strong", "", name), element("span", "", what))))),
      label("Stay seated • skip any time"),
    )
    cta(stage, "Start the show", "start")
    return
  }
  const card = intros[round]
  body.append(artStage(card.art, "spot"), label(card.time), title(titles[round]), copy(card.premise))
  if (round === "memory") {
    body.append(ticket(big(card.action)), label(context.names[starter] + " gives the first clue"))
  } else {
    body.append(ticket(copy(card.action)))
    if (round === "shift" && context.seat === "shared") body.append(copy("Read the order, then pass before you choose. You can check either side again."))
  }
  cta(stage, card.button, "start")
}

function resultButton(stage: Stage): void {
  const { round, game, number } = stage.view
  let caption = "See the finish"
  if (round === "alibi" && game === "show") caption = "Next • You Know the One"
  if (round === "memory") {
    if (number === 1) caption = "Swap clue givers"
    else if (game === "show") caption = "Next • Exhibit A"
  }
  if (round === "shift" && number < 6) caption = number === 3 ? "Change shifts" : "Next order"
  cta(stage, caption, "next")
}

function story(stage: Stage, screen: Extract<PublicScreen, { kind: "story" }>): void {
  const { body, foot, context, send } = stage
  const { outcome, picks, line, dare } = screen
  const tags = { match: "Same story • +1", split: "Busted!", saved: "Smooth save • +1", busted: "Worth a shot" }
  const matched = outcome === "match"
  const cards = ([0, 1] as const).map(i => box("ds-slip ds-p" + i, portrait(i, context.names[i]), big(picks[i])))
  body.append(
    artStage(matched || outcome === "saved" ? "HighFive" : "Oops", "spot"),
    stamp(tags[outcome], outcome === "split" || outcome === "busted"),
    box("ds-pair", ...cards), title("“" + line + "”"),
  )
  if (outcome === "split") {
    body.append(copy(dare), label("Can you sell it for a star?"))
    foot.append(
      actButton("We sold it!", () => send({ type: "rescue", success: true }), "primary", "star"),
      actButton("We cracked", () => send({ type: "rescue", success: false }), "link"),
    )
    return
  }
  body.append(copy(matched ? dare : outcome === "saved" ? "Nobody suspects a thing. Stick to that story." : "Your faces gave it away. The story stays."))
  resultButton(stage)
}

function memory(stage: Stage, screen: Extract<PublicScreen, { kind: "clue" | "judge" }>): void {
  const { body, foot, context, send } = stage
  const { giver, words, kind } = screen
  const guesser = other(giver)
  const speaking = kind === "clue"
  const active = speaking ? guesser : giver
  const canAnswer = context.seat === "shared" || context.seat === active
  const wordCount = words === 1 ? "one word" : words + " words"
  body.append(
    artStage(giver ? "CatHello" : "DogHello", "spot"),
    box("ds-id", portrait(giver, context.names[giver] + " gives clues"), stars(wordStars[words])),
    title(speaking ? "Up to " + wordCount : "Was that the moment?"),
  )
  if (speaking) {
    body.append(
      box("ds-words", ...Array.from({ length: words }, (_, i) => element("span", "ds-word", String(i + 1)))),
      copy(context.names[giver] + ", say, sign or show your clue in writing. " + context.names[guesser] + ", make one guess out loud or show it."),
    )
    if (canAnswer) cta(stage, context.seat === "shared" ? "Guess made" : "I’ve guessed", "guessed")
  } else {
    body.append(copy(context.names[giver] + ", you decide. Their own words count."))
    if (canAnswer) foot.append(
      actButton("That’s the one!", () => send({ type: "judge", correct: true }), "primary", "check"),
      actButton("Tell the story", () => send({ type: "judge", correct: false }), "secondary"),
    )
  }
  if (!canAnswer) foot.append(label("Waiting for " + context.names[active]))
}

function receipt(stage: Stage, screen: Extract<PublicScreen, { kind: "receipt" }>): void {
  const { body, foot, send } = stage
  const hit = screen.dishRight && screen.serviceRight
  function mark(item: string, right: boolean): HTMLElement {
    return box("ds-code", element("strong", "", item), element("strong", right ? "ds-green" : "ds-red", right ? "Correct" : "Check again"))
  }
  body.append(
    artStage(hit ? "HighFive" : "Oops", "spot"), stamp(hit ? "Served • +1" : "Order up?", !hit),
    title(hit ? "Compliments to the team" : screen.retry ? "Back to the kitchen!" : "It’s on the house"),
    box("ds-receipt", mark("Dish", screen.dishRight), mark("Container", screen.serviceRight)),
  )
  if (screen.retry) {
    body.append(copy("You get one more go at the same order. Repeat the clues and check the badge."))
    cta(stage, "Try this order again", "retry")
    foot.append(actButton("Move on", () => send({ type: "next" }), "link"))
    return
  }
  body.append(ticket(label(screen.guest + " ordered"), big(screen.dish + " • " + screen.service)))
  resultButton(stage)
}

function finale(stage: Stage, line: string | null): void {
  const { body, foot, view, context, send } = stage
  const tag = {
    show: "That’s a wrap!", alibi: "Case closed", memory: "One for the album", exhibit: "Exhibit closed",
    undercover: "Mission complete", shift: "Diner closed", draft: "Date night",
  }[view.game]
  body.append(
    artStage(view.stars ? (view.game === "undercover" ? "Medal" : "Trophy") : "HighFive", "hero"),
    stamp(tag),
    title(view.stars ? view.stars + (view.stars === 1 ? " team star" : " team stars") : "Take a bow"),
    line ? ticket(label("The line of the night"), big("“" + line + "”"))
      : copy(view.stars ? "Every star belongs to both of you." : "Fancy another go? We’ve saved a fresh scene for you."),
  )
  foot.append(
    actButton("Play another scene", () => send({ type: "replay" }), "primary", "arrow"),
    actButton("Swap roles", () => send({ type: "swap" }), "secondary", "swap"),
    actButton("Done", () => context.leave(), "link"),
  )
}

export function renderPublic(stage: Stage, screen: PublicScreen): void {
  const { context, body, view, foot, send } = stage
  const { names, seat } = context
  switch (screen.kind) {
    case "intro": return intro(stage)
    case "story": return story(stage, screen)
    case "clue":
    case "judge": return memory(stage, screen)
    case "memoryResult":
      body.append(
        artStage(screen.correct ? "HighFive" : "PhotoStrip", "hero"),
        stamp(screen.correct ? "+" + wordStars[screen.words] + " for the team" : "Story time", !screen.correct),
        title(screen.correct ? "That’s the one!" : "How did it go?"),
        copy(names[screen.giver] + (screen.correct ? ", tell the detail that made you pick it." : ", let us in on the memory.")),
      )
      resultButton(stage)
      return
    case "finds":
      body.append(
        artStage(screen.earned ? "HighFive" : "Oops", "tiny"),
        stamp(screen.earned ? "+" + screen.earned + " for the team" : "Plot twist", !screen.earned),
        title("The secret briefs"),
        ...([view.starter, other(view.starter)] as Player[]).map(player => {
          const result = screen.results[player]
          return box("ds-proof ds-p" + player, box("ds-id", portrait(player, names[player]), label(result.hit ? "Got it!" : "A surprise")),
            big(result.brief), copy(names[other(player)] + (result.hit ? " called it." : " guessed “" + result.guess + "”.")))
        }),
        copy("Take turns explaining your choices. Which detail gave it away?"),
      )
      resultButton(stage)
      return
    case "changeShift":
      body.append(artStage("Bistro", "hero"), label("Three more tickets"), title("Swap jobs"),
        box("ds-roster", portrait(other(view.starter), names[other(view.starter)] + " • Counter"),
          portrait(view.starter, names[view.starter] + " • Cook")), copy("Read the order and badge. Cook, call back the container."))
      cta(stage, "Start the late shift", "start")
      return
    case "receipt": return receipt(stage, screen)
    case "matches": {
      const [winner, ...rest] = screen.ideas
      if (!winner) {
        body.append(artStage("Letter", "hero"), title("Fresh hand?"), copy("No shared picks this time. Your ballots are gone. Five new dates are ready."))
        cta(stage, "Deal five new dates", "redraw")
        return
      }
      body.append(artStage("HighFive", "spot"), stamp("Both said yes"), title(winner.title), copy("Your top shared pick. Play it right here."))
      if (rest.length) body.append(ticket(label("You also both backed"), ...rest.map(idea => element("strong", "", idea.title))))
      cta(stage, "Play this date", "play")
      foot.append(actButton("Deal again", () => send({ type: "redraw" }), "link"))
      return
    }
    case "date": {
      const player = screen.step ? other(view.starter) : view.starter
      body.append(artStage(player ? "CatHello" : "DogHello", "spot"), portrait(player, names[player]), title(screen.idea.title),
        ticket(label(screen.step ? "The finish" : "The opening move"), big(screen.step ? screen.idea.second : screen.idea.first)))
      if (seat === player || seat === "shared") cta(stage, screen.step ? "We did it" : "Your turn", "done", screen.step ? "star" : "arrow")
      else foot.append(box("ds-on-deck", icon("clock"), label(names[player] + " is up")))
      return
    }
    case "finale": return finale(stage, screen.line)
  }
}
