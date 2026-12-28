import assert from "node:assert/strict"
import test from "node:test"
import type { Action, GameOptions, GameSession, Player, Seat } from "../src/game.ts"
import { dates, exhibits } from "../src/show/cards.ts"
import { dealer } from "../src/show/deal.ts"
import { badges, menus, service, takeOrder, type Ticket } from "../src/show/diner.ts"
import { comeback, episodes, type Comeback } from "../src/show/episodes.ts"
import { showGames } from "../src/show/index.ts"
import { other, type GameId, type Pair, type Screen, type ShowView, type Task } from "../src/show/model.ts"

type Session = GameSession<ShowView>
type Mode = "shared" | "paired"
const modes: Mode[] = ["shared", "paired"]

function game(id: GameId, mode: Mode = "paired", seed = 73, earn?: GameOptions["earn"]): Session {
  const definition = showGames.find(def => def.id === id)
  assert.ok(definition)
  return definition.create({
    mode, seed, earn, names: ["Sam", "Alex"], saved: null,
    save() { assert.fail("The show must not persist anything") },
  })
}

function send(s: Session, seat: Seat, type: string, args: Partial<Action> = {}): void {
  const action = { type, turn: s.view(seat).turn, ...args }
  assert.equal(s.act(seat, action), true, seat + " sending " + type + " from " + s.view(seat).screen.kind)
  assert.equal(s.act(seat, action), false, "reject duplicate " + type)
}

function reject(s: Session, seat: Seat, type: string, args: Partial<Action> = {}): void {
  const before = ["shared", 0, 1].map(seat => JSON.stringify(s.view(seat as Seat)))
  assert.equal(s.act(seat, { type, turn: s.view(seat).turn, ...args }), false, "reject " + type)
  assert.deepEqual(["shared", 0, 1].map(seat => JSON.stringify(s.view(seat as Seat))), before)
}

function screen<K extends Screen["kind"]>(s: Session, seat: Seat, kind: K): Screen & { kind: K } {
  const result = s.view(seat).screen
  assert.equal(result.kind, kind)
  return result as Screen & { kind: K }
}

function task<K extends Task["kind"]>(s: Session, seat: Seat, kind: K): Task & { kind: K } {
  const card = screen(s, seat, "private").task
  assert.equal(card.kind, kind)
  return card as Task & { kind: K }
}

function seatFor(mode: Mode, p: Player = 0): Seat {
  return mode === "shared" ? "shared" : p
}

function episodeFor(card: Task) {
  assert.equal(card.kind, "excuse")
  const scene = episodes.find(scene => scene.premise === card.premise)
  assert.ok(scene)
  assert.deepEqual(card.excuses, scene.excuses)
  return scene
}

// Play both locks exactly as they would arrive over the wire. Every paired
// choice uses the original revision, even if the other lock arrived first.
function submit(s: Session, mode: Mode, answers: Pair<unknown>): Pair<Task> {
  const cards: Pair<Task> = [undefined!, undefined!]
  const turn = s.view(0).turn
  for (const p of [1, 0] as const) {
    const seat = seatFor(mode, p)
    if (mode === "shared") {
      screen(s, seat, "cover")
      reject(s, seat, "pick", { value: answers[p] })
      send(s, seat, "open")
    } else assert.equal(s.view(p).turn, turn)
    const { player, task: card } = screen(s, seat, "private")
    cards[player] = card
    send(s, seat, "pick", { value: answers[player] })
  }
  if (mode === "shared") {
    screen(s, "shared", "together")
    send(s, "shared", "flip")
  } else if (s.view(1).screen.kind !== "private") assert.deepEqual(s.view(0), s.view(1))
  return cards
}

function memoryRound(s: Session, mode: Mode, giver: Player, words: number, correct: boolean): void {
  const answers: Pair<unknown> = [words, words]
  answers[giver] = true
  const cards = submit(s, mode, answers)
  const seat = seatFor(mode, giver)
  assert.equal(cards[giver].kind, "think")
  assert.equal(cards[other(giver)].kind, "wager")
  assert.deepEqual(s.view(seat).screen, { kind: "clue", words, giver })
  if (mode === "paired") reject(s, giver, "guessed")
  reject(s, seat, "judge", { correct })
  send(s, seatFor(mode, other(giver)), "guessed")
  if (mode === "paired") reject(s, other(giver), "judge", { correct: true })
  reject(s, seat, "judge", { correct: 1 })
  send(s, seat, "judge", { correct })
  assert.equal(screen(s, seat, "memoryResult").correct, correct)
  send(s, seat, "next")
}

function hunt(s: Session, mode: Mode, callback: Comeback | null, misses: number): void {
  const cards = submit(s, mode, [true, true])
  const guesses = (p: Player): number => {
    const brief = cards[other(p)]
    assert.equal(brief.kind, "hunt")
    assert.equal(brief.callback, callback?.line ?? null)
    if (mode === "shared") {
      send(s, "shared", "open")
      assert.equal(screen(s, "shared", "private").player, p)
    }
    const { options, callback: line } = task(s, seatFor(mode, p), "guess")
    assert.equal(line, callback?.line ?? null)
    if (callback) {
      if (p === s.view(seatFor(mode)).starter) assert.ok(exhibits.some(row => row.includes(brief.brief)))
      else assert.deepEqual(options, callback.briefs)
    }
    const key = options.indexOf(brief.brief)
    assert.notEqual(key, -1)
    return p < misses ? (key + 1) % 3 : key
  }
  if (mode === "paired") submit(s, mode, [guesses(0), guesses(1)])
  else {
    const starter = s.view("shared").starter
    for (const p of [starter, other(starter)]) send(s, "shared", "pick", { value: guesses(p) })
    send(s, "shared", "flip")
  }
  const result = screen(s, seatFor(mode), "finds")
  assert.equal(result.earned, 2 - misses)
  assert.equal(result.results[0].hit, misses < 2)
  assert.equal(result.results[1].hit, misses < 1)
}

test("all seven games launch independently without writing saved progress", () => {
  assert.deepEqual(showGames.map(def => def.id), ["show", "alibi", "memory", "exhibit", "undercover", "shift", "draft"])
  for (const def of showGames) for (const mode of modes) {
    const s = game(def.id as GameId, mode)
    const seat = seatFor(mode)
    screen(s, seat, "intro")
    reject(s, seat, "next")
    send(s, seat, "start")
    screen(s, seat, mode === "paired" ? "private" : "cover")
  }
})

for (const mode of modes) {
  const seat = seatFor(mode)
  test(mode + " • complete show, six stars, opening callback, replay and swap", () => {
    const s = game("show", mode)
    send(s, seat, "start")
    const [original] = submit(s, mode, [1, 0])
    const joke = episodeFor(original).splits[0]
    assert.equal(screen(s, seat, "story").line, joke.line)
    reject(s, seat, "rescue", { success: "true" })
    reject(s, seat, "next")
    send(s, seat, "rescue", { success: true })
    reject(s, seat, "rescue", { success: true })
    send(s, seat, "next")
    send(s, seat, "start")
    memoryRound(s, mode, 0, 1, true)
    assert.equal(s.view(seat).stars, 4)
    memoryRound(s, mode, 1, 5, false)
    assert.equal(s.view(seat).stars, 4)
    send(s, seat, "start")
    hunt(s, mode, joke, 0)
    send(s, seat, "next")
    assert.equal(s.view(seat).stars, 6)
    assert.equal(screen(s, seat, "finale").line, joke.line)
    send(s, seat, "swap")
    assert.equal(s.view(seat).starter, 1)
    assert.equal(s.view(seat).stars, 0)
    send(s, seat, "start")
    const [next] = submit(s, mode, [2, 2])
    assert.notDeepEqual(original, next)
    assert.equal(s.view(seat).stars, 1)
    assert.equal(screen(s, seat, "story").outcome, "match")
    reject(s, seat, "rescue", { success: true })
    send(s, seat, "next")
    send(s, seat, "start")
    memoryRound(s, mode, 1, 3, true)
    memoryRound(s, mode, 0, 5, true)
    assert.equal(s.view(seat).stars, 4)
    send(s, seat, "skip")
    send(s, seat, "replay")
    assert.equal(s.view(seat).starter, 1)
    assert.equal(s.view(seat).stars, 0)
  })

  test(mode + " • skip after first lock discards the alibi and skips either memory turn independently", () => {
    const s = game("show", mode)
    send(s, seat, "start")
    if (mode === "shared") send(s, seat, "open")
    send(s, seat, "pick", { value: 0 })
    send(s, seatFor(mode, 1), "skip")
    send(s, seat, "start")
    send(s, seat, "skip")
    assert.equal(s.view(seat).number, 2)
    send(s, seat, "skip")
    send(s, seat, "start")
    hunt(s, mode, null, 1)
    send(s, seat, "next")
    assert.equal(screen(s, seat, "finale").line, null)
    assert.equal(s.view(seat).stars, 1)
  })

  for (const id of ["undercover", "exhibit"] as const) for (const misses of [0, 1, 2]) {
    test(mode + " • " + id + " scores both guesses once, " + misses + " wrong", () => {
      const s = game(id, mode)
      send(s, seat, "start")
      hunt(s, mode, null, misses)
      assert.equal(s.view(seat).stars, 2 - misses)
      reject(s, seat, "pick", { value: 0 })
      send(s, seat, "next")
      screen(s, seat, "finale")
    })
  }

  test(mode + " • five-token draft never publishes one-sided dates, handles zero matches and redeals", () => {
    const s = game("draft", mode)
    send(s, seat, "start")
    const seen = new Set<string>()
    for (let hand = 0; hand < dates.length / 5; hand++) {
      const [ballot] = submit(s, mode, [[5, 0, 0, 0, 0], [0, 0, 0, 0, 5]])
      assert.equal(ballot.kind, "vote")
      ballot.ideas.forEach(idea => seen.add(idea))
      assert.deepEqual(s.view(seat).screen, { kind: "matches", ideas: [] })
      reject(s, seat, "play")
      send(s, seat, "redraw")
    }
    assert.equal(seen.size, dates.length)
    const [ballot] = submit(s, mode, [[1, 1, 3, 0, 0], [0, 2, 1, 2, 0]])
    assert.equal(ballot.kind, "vote")
    const { ideas } = screen(s, seat, "matches")
    assert.deepEqual(ideas.map(idea => idea.title), [ballot.ideas[2], ballot.ideas[1]])
    for (const declined of [0, 3, 4]) assert.equal(JSON.stringify(s.view(seat)).includes(ballot.ideas[declined]), false)
    send(s, seat, "play")
    assert.equal(screen(s, seat, "date").idea.title, ballot.ideas[2])
    if (mode === "paired") reject(s, 1, "done")
    send(s, seat, "done")
    if (mode === "paired") reject(s, 0, "done")
    send(s, seatFor(mode, 1), "done")
    assert.equal(s.view(seat).stars, 1)
    screen(s, seat, "finale")
  })
}

test("the Show awards the star keepsake only at a scoring finale", () => {
  const earned: string[] = []
  const s = game("show", "paired", 2026, item => earned.push(item))
  send(s, 0, "start")
  submit(s, "paired", [0, 0])
  send(s, 0, "next")
  send(s, 0, "skip")
  send(s, 0, "skip")
  assert.deepEqual(earned, [])
  send(s, 0, "skip")
  assert.deepEqual(earned, ["star"])
  send(s, 0, "replay")
  for (let i = 0; i < 4; i++) send(s, 0, "skip")
  screen(s, 0, "finale")
  assert.deepEqual(earned, ["star"])
})

test("every matched and split alibi produces its own complete, order-independent joke and themed trio", () => {
  const lines = new Set<string>()
  for (const scene of episodes) {
    assert.ok(scene.premise.trim())
    assert.equal(new Set(scene.excuses).size, 3)
    assert.ok(scene.excuses.every(excuse => excuse.trim()))
    for (const [i, j, joke] of [
      [0, 0, scene.matches[0]], [1, 1, scene.matches[1]], [2, 2, scene.matches[2]],
      [0, 1, scene.splits[0]], [0, 2, scene.splits[1]], [1, 2, scene.splits[2]],
    ] as const) {
      assert.equal(comeback(scene, i, j), joke)
      assert.equal(comeback(scene, j, i), joke)
      assert.equal(new Set(joke.briefs).size, 3)
      assert.ok([joke.line, joke.dare, ...joke.briefs].every(text => text.trim()))
      lines.add(joke.line)
    }
  }
  assert.equal(lines.size, episodes.length * 6)
})

test("one seed repeats the Show opening and fresh seeds can open on every episode and prop row", () => {
  function opening(seed: number) {
    const s = game("show", "paired", seed)
    send(s, 0, "start")
    const scene = task(s, 0, "excuse")
    send(s, 0, "skip")
    send(s, 0, "skip")
    send(s, 0, "skip")
    send(s, 1, "start")
    submit(s, "paired", [true, true])
    return { scene, first: task(s, 1, "guess"), second: task(s, 0, "guess") }
  }
  assert.deepEqual(opening(2026), opening(2026))
  const launches = Array.from({ length: 256 }, (_, seed) => opening(seed))
  assert.deepEqual(new Set(launches.map(({ scene }) => scene.premise)), new Set(episodes.map(scene => scene.premise)))
  for (const seat of ["first", "second"] as const) {
    assert.deepEqual(new Set(launches.map(launch => launch[seat].options)), new Set(exhibits))
  }
})

for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
  test("every episode • " + i + " + " + j + " carries its joke through the prop hunt and finale", () => {
    const s = game("show")
    const seen = new Set<string>()
    for (let n = 0; n < episodes.length; n++) {
      send(s, 0, "start")
      const scene = episodeFor(task(s, 0, "excuse"))
      seen.add(scene.premise)
      submit(s, "paired", [i, j])
      const joke = comeback(scene, i, j)
      assert.deepEqual(screen(s, 0, "story"), {
        kind: "story", picks: [scene.excuses[i], scene.excuses[j]],
        line: joke.line, dare: joke.dare, outcome: i === j ? "match" : "split",
      })
      // Play each split both ways, saving one and keeping the other as a miss.
      const saved = i < j
      if (i !== j) send(s, 1, "rescue", { success: saved })
      assert.equal(s.view(0).stars, i === j || saved ? 1 : 0)
      send(s, 0, "next")
      send(s, 0, "skip")
      send(s, 0, "skip")
      send(s, 1, "start")
      hunt(s, "paired", joke, 0)
      send(s, 0, "next")
      assert.equal(screen(s, 0, "finale").line, joke.line)
      send(s, 1, "swap")
    }
    assert.equal(seen.size, episodes.length)
  })
}

test("the alibi deck plays every scene once and holds back the last six on refill", () => {
  const s = game("alibi")
  const seen: string[] = []
  for (let i = 0; i < episodes.length + 6; i++) {
    send(s, 0, "start")
    seen.push(task(s, 0, "excuse").premise)
    send(s, 1, "skip")
    send(s, 0, "replay")
  }
  assert.equal(new Set(seen.slice(0, episodes.length)).size, episodes.length)
  assert.equal(new Set(seen.slice(-12)).size, 12)
})

test("only call the episode back if the players kept the story", () => {
  const s = game("show")
  send(s, 0, "start")
  submit(s, "paired", [0, 1])
  send(s, 0, "skip")
  send(s, 0, "skip")
  send(s, 0, "skip")
  send(s, 0, "start")
  assert.equal(task(s, 0, "hunt").callback, null)
})

function solve(counter: Ticket["counter"], kitchen: Ticket["kitchen"]): { dish: number; serve: number } {
  const clues = kitchen.codes.filter(([phrase]) => counter.quote.includes(phrase))
  assert.equal(clues.length, 2)
  const matches = kitchen.dishes.filter(dish => clues.every(([, food]) => dish.split(" + ").includes(food)))
  assert.equal(matches.length, 1)
  const serve = service.indexOf(kitchen.rules[badges.indexOf(counter.badge)])
  assert.notEqual(serve, -1)
  return { dish: kitchen.dishes.indexOf(matches[0]), serve }
}

test("each shuffle consumes one fresh dealer draw per swap, including across successive shuffles", () => {
  for (const seed of [0, 1, 73, 2026, 0xffffffff]) {
    const deal = dealer(seed)
    const stream = dealer(seed)
    for (const length of [0, 1, menus.length, service.length, badges.length]) {
      deal.shuffle(Array.from({ length }, (_, i) => i))
      for (let size = length; size > 1; size--) stream.random(size)
      assert.equal(deal.random(2 ** 32), stream.random(2 ** 32))
    }
  }
})

test("two station cards solve every order, but each guest and badge still needs the cook’s container rule", () => {
  const containers = new Map<string, number[]>()
  for (let seed = 0; seed < 10; seed++) {
    const deal = dealer(seed)
    for (const menu of menus) for (let i = 0; i < 100; i++) {
      const { counter, kitchen, dish, serve } = takeOrder(menu, deal)
      assert.deepEqual(solve(counter, kitchen), { dish, serve })
      const clue = counter.guest + " • " + counter.badge
      const counts = containers.get(clue) ?? service.map(() => 0)
      counts[serve]++
      containers.set(clue, counts)
    }
  }
  // Roughly 500 orders per guest/badge pair. A reused shuffle stream made one count 100%.
  assert.ok(containers.size >= 36)
  for (const [clue, counts] of containers) {
    const total = counts.reduce((sum, count) => sum + count, 0)
    assert.ok(counts.every(count => Math.abs(count / total - 1 / service.length) < 0.1),
      clue + " received " + counts.join(", ") + " orders by container")
  }
})

function order(s: Session, mode: Mode, server: Player, miss: boolean): void {
  const front = seatFor(mode, server)
  const back = seatFor(mode, other(server))
  if (mode === "shared") send(s, front, "open")
  const { ticket } = task(s, front, "counter")
  if (mode === "shared") {
    assert.equal(task(s, front, "counter").readFirst, true)
    reject(s, front, "pick", { value: 0 })
    send(s, front, "pass")
    assert.equal(screen(s, back, "cover").job, "kitchen")
    send(s, back, "open")
  }
  const { menu } = task(s, back, "kitchen")
  const { dish, serve } = solve(ticket, menu)
  reject(s, back, "pick", { value: 4 })
  send(s, back, "pick", { value: miss ? (dish + 1) % 4 : dish })
  if (mode === "shared") send(s, front, "open")
  else assert.equal(screen(s, back, "private").locked, true)
  reject(s, front, "pick", { value: 3 })
  send(s, front, "pick", { value: serve })
  if (mode === "shared") send(s, front, "flip")
  assert.equal(screen(s, front, "receipt").dishRight, !miss)
}

for (const mode of modes) {
  test(mode + " • diner remakes one order, awards once, swaps at three, ends after six", () => {
    const s = game("shift", mode)
    const seat = seatFor(mode)
    send(s, seat, "start")
    order(s, mode, 0, true)
    assert.equal(s.view(seat).stars, 0)
    assert.deepEqual(s.view(seat).screen, { kind: "receipt", dishRight: false, serviceRight: true, retry: true })
    send(s, seat, "retry")
    for (let n = 1; n <= 6; n++) {
      if (n === 4) {
        screen(s, seat, "changeShift")
        send(s, seat, "start")
      }
      assert.equal(s.view(seat).number, n)
      order(s, mode, n > 3 ? 1 : 0, false)
      reject(s, seat, "retry")
      assert.equal(s.view(seat).stars, n)
      send(s, seat, "next")
    }
    screen(s, seat, "finale")
  })
}

test("diner permits one retry only and no peeking across stations", () => {
  const s = game("shift")
  send(s, 0, "start")
  const counter = task(s, 0, "counter")
  const kitchen = task(s, 1, "kitchen")
  assert.equal(JSON.stringify(s.view(0)).includes(kitchen.menu.dishes[0]), false)
  assert.equal(JSON.stringify(s.view(1)).includes(counter.ticket.guest), false)
  order(s, "paired", 0, true)
  send(s, 0, "retry")
  assert.deepEqual(task(s, 0, "counter").ticket, counter.ticket)
  order(s, "paired", 0, true)
  reject(s, 1, "retry")
  assert.equal(s.view(0).stars, 0)
  send(s, 0, "next")
  assert.equal(s.view(0).number, 2)
})

test("wrong seats, missing or stale turns, malformed actions and phase jumps are inert", () => {
  const s = game("show")
  for (const seat of ["shared", -1, 2, 0.5, "0", false, null, {}, undefined]) {
    assert.equal(s.act(seat as Seat, { type: "start", turn: 1 }), false)
    assert.deepEqual(s.view(seat as Seat).screen, { kind: "closed" })
  }
  for (const action of [null, undefined, false, 1, "start", {}, [], { type: "start" }, { type: "start", turn: "1" }]) {
    assert.equal(s.act(0, action as Action), false)
  }
  send(s, 0, "start")
  for (const type of ["open", "pass", "flip", "start", "next", "retry", "done", "judge", "rescue", "swap", "replay"]) reject(s, 1, type)
  for (const value of [false, true, -1, 1.1, "2", NaN, Infinity, 3, null, undefined, [], {}]) reject(s, 1, "pick", { value })
  reject(s, 0, "pick", { turn: 1, value: 1 })
  reject(s, 1, "pick", { turn: 3, value: 1 })
  s.share!()
  reject(s, 0, "open")
  reject(s, 1, "skip")
  reject(s, "shared", "flip")
  send(s, "shared", "open")
  reject(s, "shared", "pass")
  assert.equal(s.view("shared").stars, 0)
})

test("an alibi lock changes only ready status on the other phone, independent of the excuse", () => {
  const projections = [0, 1, 2].map(value => {
    const s = game("show")
    send(s, 0, "start")
    const before = s.view(0)
    const turn = before.turn
    send(s, 1, "pick", { value })
    assert.deepEqual(s.view(1).screen, { kind: "waiting", player: 1 })
    assert.deepEqual(s.view(0), { ...before, screen: { ...before.screen, partnerReady: true } })
    reject(s, 1, "pick", { value: (value + 1) % 3 })
    assert.equal(s.view(0).turn, turn)
    return s.view(0)
  })
  assert.deepEqual(projections[0], projections[1])
  assert.deepEqual(projections[1], projections[2])
})

test("invalid wagers and cross-role submissions never reveal a memory or change its reward", () => {
  const s = game("memory")
  send(s, 1, "start")
  const sparks = task(s, 0, "think").sparks
  assert.deepEqual(task(s, 1, "wager"), { kind: "wager" })
  for (const value of [2, 0, 4, true, "1", null, 1.2, 999]) reject(s, 1, "pick", { value })
  for (const value of [1, 3, 5, "true", false]) reject(s, 0, "pick", { value })
  send(s, 1, "pick", { value: 5 })
  assert.deepEqual(task(s, 0, "think"), { kind: "think", sparks })
  assert.equal(JSON.stringify(s.view(1)).includes(sparks[0]), false)
  send(s, 0, "pick", { value: true })
  send(s, 1, "guessed")
  send(s, 0, "skip")
  assert.equal(s.view(0).stars, 0)
  assert.equal(s.view(0).number, 2)
  reject(s, 0, "judge", { correct: true })
})

test("a handoff, pause or stale lock cannot open or guess a private brief", () => {
  const s = game("undercover", "shared")
  send(s, "shared", "start")
  send(s, "shared", "open")
  const before = task(s, "shared", "hunt")
  const turn = s.view("shared").turn
  s.pause!()
  assert.deepEqual(s.view("shared").screen, { kind: "cover", player: 0, job: "hunt" })
  reject(s, "shared", "pick", { value: true })
  send(s, "shared", "open")
  assert.deepEqual(task(s, "shared", "hunt"), before)
  reject(s, "shared", "pick", { value: true, turn })
  send(s, "shared", "pick", { value: true })
  assert.deepEqual(s.view("shared").screen, { kind: "cover", player: 1, job: "hunt" })
  send(s, "shared", "open")
  assert.equal(JSON.stringify(s.view("shared")).includes(before.brief), false)
  send(s, "shared", "skip")
  assert.deepEqual(s.view("shared").screen, { kind: "finale", line: null })
})

test("paired exhibit projections omit the answer key and all unpublished guesses, even after a pause", () => {
  const sessions = [0, 1, 2].map(value => {
    const s = game("exhibit")
    send(s, 0, "start")
    const a = task(s, 0, "hunt")
    const b = task(s, 1, "hunt")
    assert.notEqual(a.brief, b.brief)
    assert.equal(JSON.stringify(s.view(1)).includes(a.brief), false)
    assert.equal(JSON.stringify(s.view(0)).includes(b.brief), false)
    const before = [s.view(0), s.view(1)]
    s.pause!()
    assert.deepEqual([s.view(0), s.view(1)], before)
    assert.equal(task(s, 0, "hunt").brief, a.brief)
    assert.equal(task(s, 1, "hunt").brief, b.brief)
    assert.equal(JSON.stringify(s.view(1)).includes(a.brief), false)
    assert.equal(JSON.stringify(s.view(0)).includes(b.brief), false)
    submit(s, "paired", [true, true])
    const guess = task(s, 1, "guess")
    assert.deepEqual(Object.keys(guess).sort(), ["callback", "kind", "options", "ownBrief"])
    assert.equal(guess.ownBrief, b.brief)
    assert.ok(guess.options.includes(a.brief))
    send(s, 0, "pick", { value })
    assert.deepEqual(s.view(0).screen, { kind: "waiting", player: 0 })
    const result = s.view(1)
    send(s, 1, "skip")
    assert.deepEqual(s.view(0).screen, { kind: "finale", line: null })
    assert.equal(s.view(0).stars, 0)
    return result
  })
  assert.deepEqual(sessions[0], sessions[1])
  assert.deepEqual(sessions[1], sessions[2])
})

test("one-phone fallback blocks the old seats and finishes the unfinished memory with its previous score", () => {
  const s = game("show")
  send(s, 1, "start")
  submit(s, "paired", [2, 2])
  send(s, 0, "next")
  send(s, 0, "start")
  send(s, 1, "pick", { value: 3 })
  s.pause!()
  s.share!()
  assert.equal(s.view("shared").stars, 1)
  assert.equal(s.view(1).screen.kind, "closed")
  assert.equal(s.view(0).screen.kind, "closed")
  reject(s, 1, "pick", { value: 1 })
  assert.deepEqual(s.view("shared").screen, { kind: "cover", player: 0, job: "think" })
  send(s, "shared", "open")
  send(s, "shared", "pick", { value: true })
  send(s, "shared", "flip")
  assert.equal(screen(s, "shared", "clue").words, 3)
  send(s, "shared", "guessed")
  send(s, "shared", "judge", { correct: true })
  assert.equal(s.view("shared").stars, 3)
  s.share!()
  reject(s, "shared", "judge", { correct: true })
  assert.equal(s.view("shared").stars, 3)
})

test("a ballot must spend exactly five whole tokens on the current five ideas", () => {
  const s = game("draft")
  send(s, 0, "start")
  for (const value of [
    null, {}, false, [5], [5, 0, 0, 0, 0, 0], [6, -1, 0, 0, 0], [1, 1, 1, 1, 0], [5, 1, 0, 0, 0],
    [1.5, 1.5, 1, 1, 0], [0, 0, 0, 0, "5"], [1, 1, 1, 2, null], [5, , , , ], [NaN, 1, 1, 1, 1],
  ]) reject(s, 1, "pick", { value })
  const ballot = [2, 2, 1, 0, 0]
  const hand = task(s, 1, "vote").ideas
  send(s, 1, "pick", { value: ballot })
  ballot.fill(1)
  assert.deepEqual(s.view(1).screen, { kind: "waiting", player: 1 })
  assert.deepEqual(task(s, 0, "vote").ideas, hand)
  s.share!()
  assert.deepEqual(s.view("shared").screen, { kind: "cover", player: 0, job: "vote" })
  send(s, "shared", "open")
  send(s, "shared", "pick", { value: [0, 0, 0, 0, 5] })
  assert.deepEqual(s.view("shared").screen, { kind: "together", found: false })
  send(s, "shared", "flip")
  assert.deepEqual(s.view("shared").screen, { kind: "matches", ideas: [] })
  send(s, "shared", "redraw")
  send(s, "shared", "skip")
  assert.deepEqual(s.view("shared").screen, { kind: "finale", line: null })
})

test("diner fallback lets the team check a locked station’s clues again without changing its pick", () => {
  const s = game("shift")
  send(s, 0, "start")
  const counter = task(s, 0, "counter").ticket
  const kitchen = task(s, 1, "kitchen").menu
  const { dish, serve } = solve(counter, kitchen)
  send(s, 1, "pick", { value: dish })
  s.share!()
  send(s, "shared", "open")
  send(s, "shared", "pass")
  send(s, "shared", "open")
  assert.equal(screen(s, "shared", "private").locked, true)
  assert.deepEqual(task(s, "shared", "kitchen").menu, kitchen)
  reject(s, "shared", "pick", { value: (dish + 1) % 4 })
  send(s, "shared", "pass")
  send(s, "shared", "open")
  send(s, "shared", "pick", { value: serve })
  send(s, "shared", "flip")
  assert.equal(s.view("shared").stars, 1)
})
