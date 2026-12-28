import {
  check,
  gameIds,
  other,
  record,
  type Creation,
  type Feature,
  type GameId,
  type Mutation,
  type Pair,
  type Seat,
  type Stroke,
} from "../core.ts"
import {
  countdownMs,
  deal,
  deliveryMs,
  maxTrails,
  pathWords,
  raceMs,
  readyMs,
} from "./bloom.ts"
import {
  first,
  flags,
  fresh,
  initial,
  makeHeist,
  migrate,
  type PrivateChoices,
  type State,
} from "./rounds.ts"
import { clueNames, combineStory, episodes } from "./prompts.ts"
import {
  clawPosition,
  maxPressAgeMs,
  maxPoints,
  maxRotations,
  nextHop,
  owner,
  palette,
  penWidth,
  seats,
  traceStars,
} from "./puzzles.ts"
import { project, type View } from "./projection.ts"

export type { View } from "./projection.ts"
export type { State } from "./rounds.ts"

type Action = Record<string, unknown>
const isGame = (value: unknown): value is GameId => gameIds.some((id) => id === value)

function integer(value: unknown, max: number): number {
  check(typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max)
  return value
}

// The adjusted phone clock may lead slightly on asymmetric connections.
// Limit both how far ahead it can be and how far back a press can reach.
function inputTime(value: unknown, now: number, earliest: number) {
  const at = integer(value, now + 100)
  check(at >= earliest, "That move arrived too late.")
  return at
}

function list(value: unknown, length: number, max: number) {
  check(Array.isArray(value) && value.length === length)
  return Array.from(value, (item) => integer(item, max))
}

function text(value: unknown) {
  check(
    typeof value === "string" &&
      value.length <= 80 &&
      !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value),
    "Use a single line up to 80 characters.",
  )
  return value.trim()
}

function flag(value: unknown) {
  check(typeof value === "boolean")
  return value
}

function parseDrawing(value: unknown): Stroke[] {
  check(Array.isArray(value) && value.length <= 3, "Use up to three strokes.")
  return Array.from(value, (stroke) => {
    check(record(stroke) && typeof stroke.color === "string" && palette.includes(stroke.color))
    check(
      stroke.width === penWidth &&
        Array.isArray(stroke.points) &&
        stroke.points.length > 0 &&
        stroke.points.length <= maxPoints,
    )
    const points = Array.from(stroke.points, (point): Pair<number> => {
      check(Array.isArray(point) && point.length === 2)
      const [x, y] = point
      check(Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= 1 && y >= 0 && y <= 1)
      return [x, y]
    })
    return { color: stroke.color, width: penWidth, points }
  })
}

function finish(state: State, id: GameId, ctx: Mutation) {
  const game = state[id]
  if (game.complete) return
  game.complete = true
  if (id === "bloom" && !state.bloom.finds.some((words) => words.length)) return
  if (ctx.finishGame(id)) game.creditedWeek = ctx.week
}

function choices<T>(game: PrivateChoices<T>, actor: Seat, action: Action, parse: (value: unknown) => T) {
  if (action.type === "edit") {
    check(game.locked[actor] && !game.locked[other(actor)])
    game.locked[actor] = false
    return false
  }
  check(!game.locked[actor] && (action.type === "draft" || action.type === "lock"))
  const value = parse(action.value)
  game.values[actor] = value
  game.locked[actor] = action.type === "lock"
  return game.locked.every(Boolean)
}

// Replace any in-progress copies with the final authored parts.
function archive(ctx: Mutation, key: string, shared: Creation, parts: Pair<Creation>) {
  for (const seat of seats) ctx.saveOwn(seat, key, null)
  ctx.remember(key, shared, parts)
}

function writeStory(state: State, actor: Seat, action: Action, ctx: Mutation) {
  const s = state.plot
  const [title] = episodes[s.prompt]
  const key = "plot-" + s.round
  const part = (line: string): Creation => ({ kind: "story", title, text: line })
  const done = choices(s, actor, action, (value) => {
    const line = text(value)
    check(action.type === "draft" || line.length, "Write your half first.")
    return line
  })
  if (!done) {
    const line = s.values[actor]
    ctx.saveOwn(actor, key, line ? part(line) : null)
    return
  }
  const lines = s.values as Pair<string>
  const start = first(s.round)
  const story = combineStory(s.prompt, lines[start], lines[other(start)])
  archive(ctx, key, part(story), [part(lines[0]), part(lines[1])])
  finish(state, "plot", ctx)
}

function signal(state: State, actor: Seat, action: Action, ctx: Mutation) {
  const s = state.signals
  const writer = first(s.round)
  const key = "signals-" + s.round
  const piece = (title: string, line: string): Creation => ({ kind: "memory", title, text: line })
  const phrase = () => piece("Tiny Signals · My memory", s.phrase)
  const guess = () => piece("Tiny Signals · My guess", s.guess)
  if (s.phase === "compose") {
    check(actor === writer && (action.type === "draft" || action.type === "send"))
    const line = text(action.value)
    check(Array.isArray(action.clues) && action.clues.length <= 3)
    const clues = list(action.clues, action.clues.length, clueNames.length - 1)
    check(new Set(clues).size === clues.length)
    check(
      action.type === "draft" || (line && clues.length === 3),
      "Write a memory and choose three pictures.",
    )
    s.phrase = line
    s.clues = clues
    if (action.type === "send") s.phase = "guess"
    ctx.saveOwn(actor, key, line ? phrase() : null)
    return
  }
  if (s.phase === "guess") {
    check(actor !== writer && (action.type === "draft" || action.type === "guess"))
    const line = text(action.value)
    check(action.type === "draft" || line, "Write your guess first.")
    s.guess = line
    if (action.type === "guess") s.phase = "judge"
    ctx.saveOwn(actor, key, line ? guess() : null)
    return
  }
  check(actor === writer && action.type === "judge")
  s.correct = flag(action.correct)
  const clues = s.clues.map((k) => clueNames[k]).join(" · ")
  const shared = piece("Tiny Signals", clues + "\n“" + s.phrase + "”\nThe guess was “" + s.guess + "”.")
  archive(ctx, key, shared, writer === 0 ? [phrase(), guess()] : [guess(), phrase()])
  finish(state, "signals", ctx)
}

function sketch(state: State, actor: Seat, action: Action, ctx: Mutation) {
  const s = state.sketch
  const artist = first(s.round)
  const key = "sketch-" + s.round
  const picture = (): Creation => ({ kind: "sketch", title: s.word, drawing: s.drawing })
  if (!s.sent) {
    check(actor === artist && (action.type === "draft" || action.type === "send"))
    const drawing = parseDrawing(action.drawing)
    check(action.type === "draft" || drawing.length, "Draw at least one stroke.")
    s.drawing = drawing
    s.sent = action.type === "send"
    ctx.saveOwn(actor, key, drawing.length ? picture() : null)
    return
  }
  check(actor !== artist && action.type === "guess")
  s.pick = s.options[integer(action.option, 3)]
  const guess: Creation = { kind: "memory", title: "Sketch Dash · My guess", text: s.pick }
  archive(
    ctx,
    key,
    { ...picture(), text: "The guess was " + s.pick.toLowerCase() + "." },
    artist === 0 ? [picture(), guess] : [guess, picture()],
  )
  finish(state, "sketch", ctx)
}

function heist(state: State, actor: Seat, action: Action, ctx: Mutation) {
  const s = state.cookies
  check(s.heist === action.heist)
  switch (action.type) {
    case "hide":
      check(s.hidden[actor] === null)
      s.hidden[actor] = integer(action.cup, 2)
      return
    case "claim":
      check(s.hidden[actor] !== null && s.claimed[actor] === null)
      s.claimed[actor] = integer(action.cup, 2)
      return
    case "guess": {
      check(s.claimed.every((n) => n !== null) && s.guesses[actor] === null)
      const cup = integer(action.cup, 2)
      s.doubles[actor] = flag(action.double)
      s.guesses[actor] = cup
      if (s.guesses.includes(null)) return
      for (const seat of seats) {
        if (s.guesses[seat] === s.hidden[other(seat)]) s.scores[seat] += s.doubles[seat] ? 2 : 1
        else if (s.doubles[seat]) s.scores[other(seat)]++
      }
      if (s.heist === 3) finish(state, "cookies", ctx)
      return
    }
    case "next":
      check(s.heist < 3 && !s.guesses.includes(null) && !s.seen[actor])
      s.seen[actor] = true
      if (s.seen.every(Boolean)) Object.assign(s, makeHeist(s.heist + 1, s.scores))
      return
    default:
      check(false)
  }
}

function claw(state: State, actor: Seat, action: Action, ctx: Mutation) {
  const s = state.claw
  check(action.phase === s.phase && action.attempts === s.attempts)
  if (s.phase === "swap") {
    check(action.type === "next")
    s.aim = other(s.aim)
    s.phase = "aim"
    s.since = ctx.now
    return
  }
  check(actor === (s.phase === "aim" ? s.aim : other(s.aim)))
  if (action.type === "speed") {
    check(action.since === s.since)
    s.slow = flag(action.slow)
    s.since = ctx.now
    return
  }
  check(action.type === "stop" && action.since === s.since)
  const at = inputTime(action.at, ctx.now, ctx.now - maxPressAgeMs)
  check(at >= s.since)
  const position = clawPosition(s, Math.min(ctx.now, at))
  if (s.phase === "aim") {
    s.column = Math.round(position * 4)
    if (!s.prizes.includes(s.column)) {
      s.phase = "grip"
      s.since = ctx.now
      return
    }
    s.caught = false
  } else {
    s.caught = Math.abs(position - 0.5) <= 0.165
    if (s.caught) s.prizes.push(s.column)
  }
  s.attempts++
  s.phase = "swap"
  if (s.attempts === 5 || s.prizes.length === 3) finish(state, "claw", ctx)
}

function hop(state: State, actor: Seat, action: Action, ctx: Mutation) {
  const s = state.bunny
  check(action.moves === s.moves)
  const direction = integer(action.direction, 3)
  const next = nextHop(s.position, direction)
  check(next !== null)
  if (actor === first(s.round)) {
    check(action.type === "guide")
    s.signal = direction
    return
  }
  check(action.type === "hop")
  s.previousPosition = s.position
  s.moves++
  s.signal = null
  if (s.puddles.includes(next)) s.feedback = "Splash! Try another way."
  else if (next === 24 && !s.hasKey) s.feedback = "You still need the golden key."
  else {
    s.position = next
    s.feedback = ""
    if (next === s.keyAt) s.hasKey = true
    if (next === 24) finish(state, "bunny", ctx)
  }
}

function pairs(state: State, actor: Seat, action: Action, ctx: Mutation) {
  const s = state.pairs
  check(s.tries === action.tries)
  if (action.type === "next") {
    // The first player acknowledges the reveal, so neither misses a card while away.
    check(actor === s.lead && !s.flips.includes(null))
    s.flips = [null, null]
    s.lead = other(s.lead)
    s.turn = s.lead
    return
  }
  check(action.type === "flip" && s.turn === actor && s.flips[actor] === null)
  const index = integer(action.index, 5)
  const card = s.decks[actor][index]
  check(!s.matches.includes(card))
  s.flips[actor] = card
  s.turn = other(actor)
  if (s.flips[other(actor)] === null) return
  s.tries++
  if (s.flips[0] === s.flips[1]) s.matches.push(card)
  if (s.matches.length === 6) finish(state, "pairs", ctx)
}

function beach(state: State, actor: Seat, action: Action, ctx: Mutation) {
  const s = state.beach
  const changed = (index: number) => s.beaches[0][index] !== s.beaches[1][index]
  if (action.type === "hint") {
    s.hints[actor] = s.beaches[0].findIndex((_, index) => changed(index) && !s.found.includes(index))
    s.wrong[actor] = null
    return
  }
  check(action.type === "spot")
  const index = integer(action.index, 5)
  if (!changed(index)) {
    s.wrong[actor] = index
    return
  }
  s.found.push(index)
  for (const seat of seats) {
    if (s.hints[seat] === index) s.hints[seat] = null
    s.wrong[seat] = null
  }
  if (s.found.length === 3) finish(state, "beach", ctx)
}

function rotate(state: State, actor: Seat, action: Action, ctx: Mutation) {
  const moves = action.type === "rotate" ? [action] : action.type === "rotations" && action.moves
  check(Array.isArray(moves) && moves.length && moves.length <= maxRotations)
  // Validate the complete burst on a copy. If a partner closed the last
  // gap in the meantime, keep the first solution even with more taps queued.
  const turns = state.stars.turns.slice()
  let solved: number[] | undefined
  for (const move of moves) {
    check(record(move))
    const tile = integer(move.tile, 8)
    check(owner(tile) === actor && move.turn === turns[tile])
    turns[tile] = (turns[tile] + 1) % 4
    if (!solved && traceStars(turns).connected) solved = turns.slice()
  }
  state.stars.turns = solved ?? turns
  if (solved) finish(state, "stars", ctx)
}

// Tick runs even on reads of other features. No foreground timer owns the race.
function tick(state: State, ctx: Mutation): boolean {
  const changed = migrate(state)
  const s = state.bloom
  if (s.phase === "ready") {
    if (!s.ready.some(Boolean) || ctx.now < s.readyUntil) return changed
    s.ready = flags()
    s.readyUntil = 0
    s.started = false
    return true
  }
  if (s.phase === "over") return changed
  if (ctx.now >= s.end + deliveryMs) {
    s.phase = "over"
    finish(state, "bloom", ctx)
    return true
  }
  if (ctx.now >= s.end && s.phase !== "closing") {
    s.phase = "closing"
    return true
  }
  if (s.phase === "count" && ctx.now >= s.start) {
    s.phase = "live"
    return true
  }
  return changed
}

function race(state: State, actor: Seat, action: Action, ctx: Mutation) {
  const s = state.bloom
  check(ctx.mode === "paired", "You’ll need two phones to race.")
  if (action.type === "leave") {
    // A release can cross the other phone's countdown or a new ready tap.
    if (s.phase === "ready" && s.ready[actor] && action.until === s.readyUntil) {
      s.ready[actor] = false
      s.started = false
      s.readyUntil = 0
    }
    return
  }
  if (action.type === "ready") {
    check(s.phase === "ready")
    const ready = flag(action.ready)
    check(ready !== s.ready[actor])
    if (!ready && action.until !== undefined) check(action.until === s.readyUntil)
    // A queued tap owns only the time remaining on its original 30s clock.
    const at = action.at === undefined ? ctx.now : inputTime(action.at, ctx.now, ctx.now - readyMs + 1)
    s.ready[actor] = ready
    s.started = ready
    s.readyUntil = ready ? at + readyMs : 0
    if (s.ready.every(Boolean)) {
      s.letters = deal(s.letters)
      s.phase = "count"
      s.readyUntil = 0
      s.start = ctx.now + countdownMs
      s.end = s.start + raceMs
    }
    return
  }
  check(
    (s.phase === "live" || s.phase === "closing") && ctx.now >= s.start && ctx.now < s.end + deliveryMs,
    "The clock isn’t running.",
  )
  if (action.type === "stop") {
    check(s.phase === "live" && ctx.now < s.end)
    s.stopped[actor] = flag(action.stop)
    if (s.stopped.every(Boolean)) {
      s.phase = "over"
      finish(state, "bloom", ctx)
    }
    return
  }
  check(!s.stopped[actor])
  // Older phones can still send one path. An untimed path gets receipt time
  // and therefore cannot claim the delivery window.
  const trails =
    action.type === "trail"
      ? [{ path: action.path, at: action.at === undefined ? ctx.now : action.at }]
      : action.type === "trails" && action.trails
  check(Array.isArray(trails) && trails.length > 0 && trails.length <= maxTrails)
  const found = new Set<string>()
  for (const trail of trails) {
    check(record(trail))
    // Receipt has a hard deadline above. Validate each original last-letter
    // time against the same round even if it waited behind a slow poll.
    const at = inputTime(trail.at, ctx.now, s.start)
    check(at < s.end, "The clock isn’t running.")
    const words = pathWords(s.letters, trail.path)
    check(words, "Choose touching tiles to spell a word.")
    for (const word of words) found.add(word)
  }
  for (const word of found) if (!s.finds[actor].includes(word)) s.finds[actor].unshift(word)
}

// These two races can also cross the final move. Acknowledge only an
// actual find or a guide arrow legal on the immediately preceding square.
// Neither may clear a newer hint, append a second find or award a stamp.
function overtaken(state: State, actor: Seat, action: Action) {
  if (action.game === "claw" && action.type === "next" && action.phase === "swap") {
    const { attempts, phase } = state.claw
    // Both players can request the same handoff. Only the first one changes the controls.
    return attempts > 0 && attempts === action.attempts && phase !== "swap"
  }
  if (action.game === "beach" && action.type === "spot") {
    return state.beach.found.includes(integer(action.index, 5))
  }
  if (action.game !== "bunny" || action.type !== "guide") return false
  const s = state.bunny
  return (
    actor === first(s.round) &&
    s.previousPosition != null &&
    action.moves === s.moves - 1 &&
    nextHop(s.previousPosition, integer(action.direction, 3)) !== null
  )
}

function apply(state: State, actor: Seat, action: unknown, ctx: Mutation) {
  check(record(action) && isGame(action.game))
  const id = action.game
  const game = state[id]
  check(action.round === game.round, "That round has already ended.")
  if (overtaken(state, actor, action)) return
  if (action.type === "replay") {
    check(game.complete)
    game.again[actor] = flag(action.want)
    if (game.again.every(Boolean)) Object.assign(game, fresh(id, game))
    return
  }
  check(!game.complete)
  // A delayed save or seal must not overwrite a newer draft by this seat.
  // Clients name their next revision so queued writes can depend on precisely
  // that edit, even if a different phone writes first.
  let change: string | undefined
  if ("revisions" in game) {
    check(action.revision === game.revisions[actor], "Your draft changed. Check it before continuing.")
    check(typeof action.change === "string" && /^[a-z0-9-]{1,48}$/i.test(action.change))
    check(action.change !== action.revision)
    change = action.change
  }
  switch (id) {
    case "shop":
      if (
        choices(state.shop, actor, action, (value) => {
          const [flavour, topping] = list(value, 2, 2)
          return [flavour, topping] as Pair<number>
        })
      )
        finish(state, id, ctx)
      break
    case "auction":
      if (
        choices(state.auction, actor, action, (value) => {
          const [a, b, c] = list(value, 3, 5)
          check(
            action.type === "lock" ? a + b + c === 5 : a + b + c <= 5,
            "Split five coins between the perks.",
          )
          return [a, b, c] as [number, number, number]
        })
      )
        finish(state, id, ctx)
      break
    case "radar":
      if (choices(state.radar, actor, action, (value) => integer(value, 100))) finish(state, id, ctx)
      break
    case "plot":
      writeStory(state, actor, action, ctx)
      break
    case "signals":
      signal(state, actor, action, ctx)
      break
    case "sketch":
      sketch(state, actor, action, ctx)
      break
    case "cookies":
      heist(state, actor, action, ctx)
      break
    case "claw":
      claw(state, actor, action, ctx)
      break
    case "bunny":
      hop(state, actor, action, ctx)
      break
    case "pairs":
      pairs(state, actor, action, ctx)
      break
    case "beach":
      beach(state, actor, action, ctx)
      break
    case "stars":
      rotate(state, actor, action, ctx)
      break
    case "bloom":
      race(state, actor, action, ctx)
      return
  }
  if (change && "revisions" in game) game.revisions[actor] = change
  if (action.type !== "draft") game.started = true
}

export const feature: Feature<State, View> = {
  initial, apply, project, tick,
  nextTick({ bloom: game }) {
    switch (game.phase) {
      case "ready": return game.ready.some(Boolean) ? game.readyUntil : Infinity
      case "count": return game.start
      case "live": return game.end
      case "closing": return game.end + deliveryMs
      case "over": return Infinity
    }
  },
}
