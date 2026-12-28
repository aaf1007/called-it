import { other, type Context, type Pair, type Seat } from "../core.ts"
import { first, type PrivateChoices, type Round, type State } from "./rounds.ts"

function summary(s: Round, seat: Seat, waiting = false, hasDraft = false) {
  return {
    round: s.round,
    started: s.started || hasDraft,
    complete: s.complete,
    creditedWeek: s.creditedWeek,
    again: s.again,
    waiting: s.complete ? s.again[seat] : waiting,
  }
}

function sealed<T>(s: Round & PrivateChoices<T>, seat: Seat) {
  return {
    ...summary(s, seat, s.locked[seat], s.values[seat] !== null),
    revision: s.revisions[seat],
    mine: s.values[seat],
    locked: s.locked[seat],
    reveal: s.complete ? (s.values as Pair<T>) : null,
  }
}

function cookieView(s: State["cookies"], seat: Seat) {
  const reveal = !s.guesses.includes(null)
  const guessing = !s.claimed.includes(null)
  const waiting = reveal ? s.seen[seat] : guessing ? s.guesses[seat] !== null : s.claimed[seat] !== null
  return {
    ...summary(s, seat, waiting),
    heist: s.heist,
    scores: s.scores,
    hidden: s.hidden[seat],
    claimed: s.claimed[seat],
    claim: guessing ? s.claimed[other(seat)] : null,
    guess: s.guesses[seat],
    double: s.doubles[seat],
    reveal: reveal
      ? {
          hidden: s.hidden as Pair<number>,
          claimed: s.claimed as Pair<number>,
          guesses: s.guesses as Pair<number>,
          doubles: s.doubles,
        }
      : null,
  }
}

// Previews, guesses and drafts are omitted until their own release condition.
// In particular, the guessing phone never gets the artist's answer as metadata.
export function project(state: State, seat: Seat, _ctx: Context) {
  const { shop, auction, radar, plot, cookies, claw, bunny, signals, sketch, pairs, beach, stars, bloom } =
    state
  const writer = first(signals.round) === seat
  const artist = first(sketch.round) === seat
  const guide = first(bunny.round) === seat
  const active = claw.phase === "aim" ? claw.aim : other(claw.aim)
  const raceVisible = bloom.phase === "live" || bloom.phase === "closing" || bloom.phase === "over"
  return {
    shop: sealed(shop, seat),
    auction: { ...sealed(auction, seat), prompt: auction.prompt },
    radar: { ...sealed(radar, seat), prompt: radar.prompt },
    plot: { ...sealed(plot, seat), prompt: plot.prompt },
    cookies: cookieView(cookies, seat),
    claw: { ...claw, ...summary(claw, seat, claw.phase !== "swap" && seat !== active) },
    bunny: {
      ...summary(bunny, seat, guide ? bunny.signal !== null : bunny.signal === null),
      position: bunny.position,
      hasKey: bunny.hasKey,
      keyAt: bunny.keyAt,
      signal: bunny.signal,
      moves: bunny.moves,
      feedback: bunny.feedback,
      puddles: guide ? bunny.puddles : [],
    },
    signals: {
      ...summary(
        signals,
        seat,
        writer === (signals.phase === "guess"),
        writer ? !!(signals.phrase || signals.clues.length) : !!signals.guess,
      ),
      phase: signals.phase,
      revision: signals.revisions[seat],
      clues: writer || signals.phase !== "compose" ? signals.clues : [],
      phrase: writer || signals.complete ? signals.phrase : "",
      guess: !writer || signals.phase === "judge" ? signals.guess : "",
      correct: signals.complete ? signals.correct : null,
    },
    sketch: {
      ...summary(sketch, seat, artist === sketch.sent, artist && sketch.drawing.length > 0),
      sent: sketch.sent,
      revision: sketch.revisions[seat],
      word: artist || sketch.complete ? sketch.word : null,
      drawing: artist || sketch.sent ? sketch.drawing : [],
      options: !artist && sketch.sent ? sketch.options : [],
      pick: sketch.pick,
    },
    pairs: {
      ...summary(pairs, seat, pairs.turn !== seat),
      cards: pairs.decks[seat].map((n) => (pairs.matches.includes(n) || pairs.flips[seat] === n ? n : null)),
      matches: pairs.matches,
      flips: pairs.flips,
      turn: pairs.turn,
      tries: pairs.tries,
    },
    beach: {
      ...summary(beach, seat),
      scene: beach.beaches[seat],
      found: beach.found,
      wrong: beach.wrong[seat],
      hint: beach.hints[seat],
    },
    stars: { ...summary(stars, seat), turns: stars.turns },
    bloom: {
      ...summary(bloom, seat, bloom.phase === "ready" ? bloom.ready[seat] : bloom.stopped[seat]),
      ready: bloom.ready,
      readyUntil: bloom.readyUntil,
      phase: bloom.phase,
      start: bloom.start,
      end: bloom.end,
      stopped: bloom.stopped,
      letters: raceVisible ? bloom.letters : "",
      mine: raceVisible ? bloom.finds[seat] : [],
      reveal: bloom.complete ? bloom.finds : null,
    },
  }
}

export type View = ReturnType<typeof project>
