import { svg } from "../art.ts"
import { other, safe, type Pair, type Stroke } from "../core.ts"
import {
  arena,
  button,
  disabled,
  doneIcon,
  minor,
  name,
  partner,
  pressed,
  primary,
  prompt,
  result,
  singleIcon,
  waitAction,
  waiting,
  type Screen,
} from "./layout.ts"
import { cup, parlour, scoop, tokens, toppingsArt } from "./pictures.ts"
import { clueNames, combineStory, dials, episodes, perks } from "./prompts.ts"
import { cups, flavours, seats, toppings } from "./puzzles.ts"
import { first, type Bids } from "./rounds.ts"

export interface Draft {
  sundae: Pair<number>
  bids: Bids
  scale: number
  line: string
  memory: string
  clues: number[]
  drawing: Stroke[]
  pen: number
  cup: number | null
  double: boolean
  hint: boolean
}

export function draft({ seat, view: s }: Screen): Draft {
  return {
    sundae: s.shop.mine ? [...s.shop.mine] : [seat, seat],
    bids: s.auction.mine ? [...s.auction.mine] : [0, 0, 0],
    scale: s.radar.mine ?? 50,
    line: s.plot.mine ?? "",
    memory: s.signals.phase === "compose" ? s.signals.phrase : s.signals.guess,
    clues: s.signals.clues.slice(),
    drawing: s.sketch.drawing.slice(),
    pen: 0,
    cup: null,
    double: false,
    hint: false,
  }
}

function field(label: string, value: string) {
  return `<input type="text" autocomplete="off" maxlength="80" data-write="text"
    aria-label="${safe(label)}" placeholder="${safe(label)}" value="${safe(value)}">`
}

export function shop(s: Screen, d: Draft) {
  const game = s.view.shop
  const them = other(s.seat)
  const chef = first(game.round)
  const guessing = s.seat === chef
  const image = parlour(s.seat, d.sundae, game.reveal, game.locked, s.characters[them], s.looks[them])
  const scene = { image, wash: s.seat ? "#d5f5ed" : "#ffebd2" }
  const order = ([a, b]: Pair<number>) => flavours[a] + " · " + toppings[b]
  if (game.reveal) {
    const [a, b] = game.reveal
    const score = a.filter((choice, index) => choice === b[index]).length
    const receipt = game.reveal
      .map(
        (values, index) =>
          `<div><b>${name(s, seats[index])}${chef === index ? " guessed" : " ordered"}</b><span>${order(values)}</span></div>`,
      )
      .join("")
    return result(
      s,
      "shop",
      ["Two new favourites!", "One sweet match!", "A perfect order!"][score],
      score + " of 2 matched",
      `<div class="receipt">${receipt}</div>`,
      "Swap roles",
      scene,
    )
  }
  if (game.locked)
    return waiting(
      s,
      "shop",
      "Your picks stay hidden until you both lock in.",
      `<div class="receipt small"><b>Your ${guessing ? "guess" : "order"}</b><span>${order(d.sundae)}</span></div>` +
        minor("edit", "Change my picks"),
      scene,
    )
  const menu = (row: number) =>
    (row ? toppings : flavours)
      .map((label, i) => {
        const selected = d.sundae[row] === i
        const picture = svg(row ? toppingsArt[i] : scoop(i), "-36 -32 72 65")
        return button(
          "choose:" + (row * 3 + i),
          picture + label + (selected ? `<i>${doneIcon}</i>` : ""),
          "choice",
          pressed(selected),
        )
      })
      .join("")
  return arena(
    s,
    "shop",
    prompt(
      guessing ? "Your prediction" : "Your order",
      guessing ? "Make " + partner(s) + "’s sundae" : "Order your sundae",
      guessing
        ? "Guess the flavour and topping " + partner(s) + " will pick."
        : "Choose a flavour and topping. " + partner(s) + " will guess.",
    ) +
      `<div class="menuRow">${menu(0)}</div><div class="menuRow">${menu(1)}</div>` +
      primary("lock", guessing ? "Lock in my guess" : "Lock in my order"),
    { ...scene, kind: s.seat ? "question" : "note" },
  )
}

export function auction(s: Screen, d: Draft) {
  const game = s.view.auction
  const items = perks[game.round % perks.length]
  if (game.reveal) {
    const [mine, theirs] = game.reveal
    const rows = items
      .map((item, i) => {
        const a = mine[i],
          b = theirs[i]
        return `<div class="auctionRow"><span>${item}<small>${name(s, 0)} ${a} · ${name(s, 1)} ${b}</small></span><b>${a === b ? "Share" : name(s, a > b ? 0 : 1)}</b></div>`
      })
      .join("")
    return result(
      s,
      "auction",
      "Going, going, gone!",
      "Tied bids are shared. Keep the ideas you both like.",
      rows,
      "New auction",
    )
  }
  const left = 5 - d.bids.reduce((sum, v) => sum + v, 0)
  const rows = items
    .map((item, i) => {
      const control = (more: boolean) =>
        button(
          (more ? "more:" : "less:") + i,
          more ? "+" : "−",
          "inc",
          `aria-label="Spend ${more ? "more" : "less"} on ${item}" ${disabled(more ? !left : !d.bids[i])}`,
        )
      return `<div class="auctionRow"><span>${item}</span>${game.locked ? "" : control(false)}<b>${d.bids[i]}</b>${game.locked ? "" : control(true)}</div>`
    })
    .join("")
  if (game.locked)
    return waiting(
      s,
      "auction",
      "Your bids stay hidden until both of you spend five coins.",
      rows + minor("edit", "Change bids"),
    )
  return arena(
    s,
    "auction",
    prompt(
      "5 coins each",
      left + (left === 1 ? " coin" : " coins") + " left",
      "Spend five coins across three perks. Highest bid wins each one.",
    ) +
      rows +
      primary("lock", "Seal my bids", left === 0),
  )
}

export function radar(s: Screen, d: Draft) {
  const game = s.view.radar
  const leader = first(game.round),
    rating = leader === s.seat
  const [l, r, question] = dials[game.round % dials.length]
  const bar = (who: string, value: number) =>
    `<div class="dialRead"><b>${who}</b><b>${value}%</b></div><div class="bar"><span style="left:${value}%"></span></div>`
  if (game.reveal) {
    const diff = Math.abs(game.reveal[0] - game.reveal[1])
    return result(
      s,
      "radar",
      diff <= 5 ? "In sync!" : diff + " points apart",
      question,
      bar(name(s, leader) + "’s answer", game.reveal[leader]) +
        bar(name(s, other(leader)) + "’s prediction", game.reveal[other(leader)]),
      "Next question",
    )
  }
  if (game.locked)
    return waiting(
      s,
      "radar",
      "A gap of 5 or less is a perfect read.",
      bar(rating ? "Your answer" : "Your prediction", d.scale) + minor("edit", "Change my number"),
    )
  return arena(
    s,
    "radar",
    prompt(
      rating ? "Your honest answer" : "Predict " + partner(s) + "’s answer",
      question,
      rating ? "How would you rate it?" : "Get within 5 points of their answer.",
    ) +
      `<div class="readout">${d.scale}%</div>
      <input type="range" min="0" max="100" aria-label="Your rating from ${l} to ${r}" data-write="scale" value="${d.scale}">
      <div class="dialRead"><b>${l}</b><b>${r}</b></div>` +
      primary("lock", rating ? "Seal my rating" : "Lock in my guess"),
  )
}

export function plot(s: Screen, d: Draft) {
  const game = s.view.plot
  const opener = first(game.round)
  const index = game.round % episodes.length
  const [title, opening, ending, starts, ends] = episodes[index]
  const start = s.seat === opener
  if (game.reveal) {
    const story = safe(combineStory(index, game.reveal[opener], game.reveal[other(opener)]))
    return result(s, "plot", "That’s our story!", title, `<div class="quote">${story}</div>`, "Next scene")
  }
  if (game.locked)
    return waiting(
      s,
      "plot",
      "Nobody sees your half until both lines are in.",
      `<div class="quote">${safe(game.mine)}</div>` + minor("edit", "Change my line"),
    )
  const options = (start ? starts : ends)
    .map((line, i) => button("option:" + i, line, "option", pressed(d.line === line)))
    .join("")
  return arena(
    s,
    "plot",
    prompt(start ? "Write the opening" : "Write the ending", title, start ? opening : ending) +
      `<div class="punchlines">${options}</div>` +
      field("Or write your own…", d.line) +
      primary("lock", "Seal my half", !!d.line.trim()),
  )
}

export function signals(s: Screen, d: Draft) {
  const game = s.view.signals
  const writer = first(game.round) === s.seat
  const clues = `<div class="pictos">${game.clues.map((index) => `<span role="img" aria-label="${clueNames[index]}">${singleIcon(tokens[index])}</span>`).join("")}</div>`
  if (game.complete)
    return result(
      s,
      "signals",
      game.correct ? "You got it!" : "A new inside joke",
      `“${safe(game.phrase)}”<br>${name(s, other(first(game.round)))} guessed “${safe(game.guess)}”`,
      clues,
      "Send one back",
    )
  if (game.phase === "judge") {
    if (!writer)
      return waiting(
        s,
        "signals",
        "You guessed “" + safe(game.guess) + "”. Only " + partner(s) + " knows how close you got.",
        clues,
      )
    return arena(
      s,
      "signals",
      prompt(
        "You meant “" + safe(game.phrase) + "”",
        partner(s) + " guessed…",
        "“" + safe(game.guess) + "”",
      ) +
        clues +
        minor("missed", "Different memory") +
        primary("right", "That’s the one"),
    )
  }
  if (game.waiting)
    return waiting(
      s,
      "signals",
      writer
        ? "Your clues are on their way. The answer stays hidden."
        : partner(s) + " is picking three clues for a memory you share.",
      writer ? clues : "",
    )
  if (!writer)
    return arena(
      s,
      "signals",
      prompt("Three little clues", "What’s the memory?", "Name the moment these pictures remind you of.") +
        clues +
        field("My guess", d.memory) +
        primary("guess", "Send guess", !!d.memory.trim()),
    )
  const stickers = tokens
    .map((token, i) => {
      const digit = d.clues.indexOf(i) + 1
      return button(
        "sticker:" + i,
        singleIcon(token) + (digit ? `<b>${digit}</b>` : ""),
        "sticker",
        `aria-label="${clueNames[i]}" ${pressed(!!digit)} ${disabled(!digit && d.clues.length === 3)}`,
      )
    })
    .join("")
  return arena(
    s,
    "signals",
    prompt("For " + partner(s), "Send a memory", "Keep the answer secret. Tap three clues in order.") +
      field("Try “Movie night”", d.memory) +
      `<div class="stickers">${stickers}</div>` +
      primary("send", "Send three clues", d.clues.length === 3 && !!d.memory.trim()),
  )
}

export function cookies(s: Screen, d: Draft) {
  const game = s.view.cookies
  const seat = s.seat,
    them = other(seat)
  const tally = `<div class="scoreBox">${seats.map((i) => `<b>${name(s, i)} · ${game.scores[i]}</b>`).join("")}</div>`
  const badge = "Heist " + game.heist + " of 3"
  if (game.reveal) {
    const { hidden, claimed, guesses, doubles } = game.reveal
    const receipts = seats
      .map((i) => {
        const j = other(i)
        return `<div class="slip">${singleIcon(cup(hidden[i]))}<span><b>${name(s, i)} hid it under ${cups[hidden[i]]}</b>
        <small>Claimed ${cups[claimed[i]]} · ${name(s, j)} guessed ${cups[guesses[j]]}${doubles[j] ? " ×2" : ""}</small></span></div>`
      })
      .join("")
    if (game.complete) {
      const [a, b] = game.scores
      return result(
        s,
        "cookies",
        a === b ? "A tie!" : name(s, a > b ? 0 : 1) + " wins!",
        "Three heists later, the cookie jar is empty.",
        tally + receipts,
        "Play three more",
      )
    }
    const verdict =
      guesses[seat] === hidden[them] ? "Found it!" : doubles[seat] ? "Lost the bet" : "Missed it"
    const action = game.waiting
      ? `<p>Waiting for ${partner(s)}.</p>` + waitAction(s)
      : primary("next", "Next heist")
    return arena(
      s,
      "cookies",
      prompt(
        badge,
        verdict,
        partner(s) + (claimed[them] === hidden[them] ? " told the truth." : " tried to bluff."),
      ) +
        tally +
        receipts +
        action,
    )
  }
  if (game.waiting)
    return waiting(
      s,
      "cookies",
      game.guess === null
        ? "Both claims stay hidden until you’ve each made one."
        : "Both cookies stay hidden until the guesses are in.",
      tally,
    )
  const guessing = game.claim !== null
  const claiming = game.hidden !== null
  const instructions =
    game.claim !== null
      ? prompt(
          badge,
          partner(s) + " says “" + cups[game.claim] + ".”",
          "Which cup hides their cookie? Find it for 1 point.",
        )
      : game.hidden !== null
        ? prompt(
            badge,
            "Tell the truth or bluff?",
            "Your cookie is under " + cups[game.hidden] + ". Tell " + partner(s) + " where to look.",
          )
        : prompt(badge, "Hide your cookie", "Choose a cup in secret. Then decide whether to lie about it.")
  const options = cups
    .map((label, i) => button("cup:" + i, singleIcon(cup(i)) + label, "chip", pressed(d.cup === i)))
    .join("")
  const bet =
    button("bet", (d.double ? "✓ " : "") + "Double down", "bet", pressed(d.double)) +
    '<small class="betFine">A hit earns 2. A miss gives them 1.</small>'
  return arena(
    s,
    "cookies",
    instructions +
      `<div class="trio">${options}</div>` +
      (guessing ? bet : tally) +
      primary("commit", guessing ? "Call it" : claiming ? "Send my claim" : "Hide here", d.cup !== null),
  )
}
