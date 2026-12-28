import assert from "node:assert/strict"
import test from "node:test"
import { Refusal, type Creation, type Mutation, type Seat } from "../core.ts"
import { feature, type View } from "./server.ts"
import { ideas } from "./ideas.ts"
import { inputValue, instant, suggestions } from "./time.ts"
import { homes } from "../life/home.ts"
import { archive } from "../life/shelf.ts"
import { jarScreen, pickerNote, planScreen, roundScreen } from "./screens.ts"

function game() {
  const memories: { id: string; item: Creation }[] = []
  const context: Mutation = {
    now: Date.UTC(2026, 11, 27, 9),
    day: "2026-12-27",
    week: "2026-12-21",
    mode: "paired",
    startedAt: 0,
    names: ["Mia", "Sam"],
    characters: [0, 1],
    looks: [0, 0],
    hearts: 0,
    stamps: [],
    memories: [],
    remember(id, item, parts) {
      assert.equal(parts, undefined)
      memories.push({ id, item: structuredClone(item) })
    },
    spend: () => assert.fail(),
    reward: () => assert.fail(),
    finishGame: () => assert.fail(),
    deliver: () => assert.fail(),
    saveOwn: () => assert.fail(),
  }
  const state = feature.initial(context)
  function see(seat: Seat) {
    return feature.project(state, seat, context)
  }
  function send(seat: Seat, action: unknown) {
    feature.apply(state, seat, action, context)
  }
  function privateAction(seat: Seat, type: string, yes?: boolean) {
    const { round, ballot } = see(seat)
    assert.ok(ballot)
    return { type, round, revision: ballot.revision, ...(yes === undefined ? {} : { yes }) }
  }
  function vote(seat: Seat, yes: boolean) {
    send(seat, privateAction(seat, "vote", yes))
  }
  function finish(seat: Seat, choices = [0]) {
    for (let i = 0; i < 6; i++) vote(seat, choices.includes(i))
  }
  function planAction(type: string, at?: number) {
    const { id, version } = see(0).jar[0]
    return { type, id, version, ...(at === undefined ? {} : { at }) }
  }
  function reject(seat: Seat, action: unknown) {
    const before = structuredClone({ state, memories })
    assert.throws(() => send(seat, action), Refusal)
    assert.deepEqual({ state, memories }, before)
  }
  return { context, state, memories, see, send, reject, privateAction, vote, finish, planAction }
}

test("six blank ideas and editable private picks, then only two yeses make a match", () => {
  const { see, send, state, vote, privateAction, finish, memories, reject } = game()
  const { cards } = see(0)
  assert.equal(new Set(cards).size, 6)
  assert.deepEqual(see(1).cards, cards)
  assert.deepEqual(see(1).ballot?.picks, Array(6).fill(null))
  const initial = structuredClone(see(1))
  const first = privateAction(0, "vote", false)
  send(0, first)
  reject(0, first)
  assert.deepEqual(see(1), initial)
  send(0, privateAction(0, "previous"))
  finish(0, [0, 1, 2])
  assert.equal(see(0).ballot?.cursor, 6)
  assert.equal(see(1).matches, null)
  assert.deepEqual(see(1).jar, [])
  send(0, privateAction(0, "review"))
  assert.deepEqual(see(0).ballot?.picks, [true, true, true, false, false, false])
  finish(1, [0, 2, 4])
  assert.equal(see(1).matches, null)
  vote(0, true)
  for (let i = 1; i < 6; i++) vote(0, i === 1)
  for (const seat of [0, 1] as const) {
    assert.deepEqual(see(seat).matches, [cards[0]])
    assert.deepEqual(see(seat).jar, [{ id: cards[0], time: null, offer: null, version: 0, mission: null }])
    assert.equal(see(seat).ballot, null)
    assert.equal(JSON.stringify(see(seat)).includes("picks"), false)
  }
  assert.equal(JSON.stringify(state).includes("picks"), false)
  assert.equal(memories.length, 0)
})

test("another person's selections cannot be inferred from the private projection or final passes", () => {
  const yes = game(),
    no = game()
  yes.finish(0, [0, 1, 2, 3, 4, 5])
  no.finish(0, [])
  assert.deepEqual(yes.see(1), no.see(1))
  for (const g of [yes, no]) {
    g.finish(1, [])
    assert.deepEqual(g.see(0).matches, [])
    assert.deepEqual(g.see(1).jar, [])
    g.send(1, { type: "again", round: g.see(1).round })
  }
  assert.deepEqual(yes.see(1), no.see(1))
  assert.deepEqual(yes.state, no.state)
})

for (const mode of ["paired", "local"] as const) {
  for (const choices of [[], [0, 2, 5]]) {
    test(`${mode} play retains a ${choices.length}-match reveal until each partner continues`, () => {
      const { context, state, see, send, finish, reject } = game()
      context.mode = mode
      finish(0, choices)
      finish(1, choices)
      const before = see(0)
      const again = { type: "again", round: before.round }
      send(1, again)
      reject(1, again)
      assert.equal(see(1).round, before.round + 1)
      assert.equal(see(1).ballot?.cursor, 0)
      const reveal = { ...before, nextStarted: true }
      assert.deepEqual(see(0), reveal)
      reject(0, { type: "vote", round: see(1).round, revision: 0, yes: true })
      reject(0, { type: "again", round: see(1).round })
      finish(1, [1, 3, 4])
      const restored = JSON.parse(JSON.stringify(state))
      assert.deepEqual(feature.project(restored, 0, context), reveal)
      assert.match(roundScreen({ ...context, seat: 0, view: see(0) }, 0), /Join next round/)
      send(0, again)
      reject(0, again)
      assert.equal(see(0).round, see(1).round)
      assert.deepEqual(see(0).ballot?.picks, Array(6).fill(null))
      assert.equal(see(0).matches, null)
      finish(0, [1])
      assert.deepEqual(see(0).matches, [see(0).cards[1]])
      assert.deepEqual(see(0), see(1))
    })
  }
}

test("two simultaneous next-round taps on a legacy reveal deal only one round", () => {
  const { context, state, see, send, reject } = game()
  Object.assign(state, { round: 1, ballots: null, matches: [] })
  const again = { type: "again", round: 1 }
  send(0, again)
  send(1, again)
  for (const seat of [0, 1] as const) {
    reject(seat, again)
    assert.equal(see(seat).round, 2)
    assert.equal(see(seat).nextStarted, false)
    assert.equal(see(seat).ballot?.cursor, 0)
  }
  assert.equal(feature.tick!(state, context), false)
})

test("a counter replaces only the proposal, and only the recipient can confirm the current version", () => {
  const { see, send, finish, reject, planAction, context, memories } = game()
  finish(1)
  finish(0)
  const first = context.now + 60_000
  const second = first + 60_000
  const offer = planAction("suggest", first)
  send(0, offer)
  reject(0, offer)
  reject(0, planAction("accept"))
  reject(0, planAction("suggest", second))
  reject(1, planAction("suggest", first))
  const old = planAction("accept")
  send(1, planAction("suggest", second))
  assert.deepEqual(see(0).jar[0].offer, { by: 1, at: second })
  assert.equal(see(0).jar[0].mission, null)
  assert.equal(memories.length, 0)
  reject(1, planAction("accept"))
  reject(0, old)
  send(0, planAction("accept"))
  assert.equal(see(1).jar[0].time, second)
  assert.equal(see(1).jar[0].offer, null)
  const film = see(0).jar[0].mission
  const snack = see(1).jar[0].mission
  assert.ok(film && snack)
  assert.match(film.text, /emoji/)
  assert.match(snack.text, /snack/)
  assert.equal(JSON.stringify(see(0)).includes(snack.title), false)
  assert.equal(JSON.stringify(see(1)).includes(film.title), false)
  assert.deepEqual(memories, [
    { id: "date-movie", item: { kind: "date", title: "Movie picnic", text: new Date(second).toISOString() } },
  ])
  reject(0, planAction("accept"))
  send(1, planAction("suggest", first))
  assert.equal(see(0).jar[0].time, second)
  send(0, planAction("leave"))
  assert.equal(see(0).jar[0].time, second)
  send(1, planAction("suggest", first))
  send(1, planAction("leave"))
  assert.equal(memories.length, 1)
  send(0, planAction("suggest", first))
  send(1, planAction("accept"))
  assert.equal(memories.length, 2)
  assert.equal(memories[1].id, memories[0].id)
  assert.notDeepEqual(memories[1].item, memories[0].item)
})

test("repeat rounds rotate six ideas, retain every match, confirmation and pending change", () => {
  const { see, send, finish, reject, planAction, privateAction, context, memories } = game()
  const all = [0, 1, 2, 3, 4, 5]
  const old = privateAction(0, "vote", true)
  finish(0, all)
  finish(1, all)
  const time = context.now + 120_000
  send(1, planAction("suggest", time))
  send(0, planAction("accept"))
  send(0, planAction("suggest", time + 60_000))
  const existing = structuredClone(see(0).jar[0])
  const cards = see(0).cards
  for (let i = 0; i < 4; i++) {
    const again = { type: "again", round: see(0).round }
    send(0, again)
    send(1, again)
    reject(1, again)
    reject(0, old)
    if (!i) assert.notDeepEqual(see(0).cards, cards)
    assert.equal(new Set(see(0).cards).size, 6)
    finish(1, all)
    finish(0, all)
    assert.deepEqual(see(0).jar[0], existing)
  }
  const ids = see(0).jar.map((entry) => entry.id)
  assert.equal(ids.length, Object.keys(ideas).length)
  assert.equal(new Set(ids).size, ids.length)
  assert.equal(memories.length, 1)
  assert.deepEqual(JSON.parse(JSON.stringify(see(0))), see(0))
})

test("server time governs suggestions and expiry, including while both phones are asleep", () => {
  const { see, send, finish, reject, planAction, context, memories, state } = game()
  finish(0)
  finish(1)
  for (const at of [
    context.now,
    context.now - 60_000,
    context.now + 0.4,
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER,
    "12:00",
    null,
    {},
  ]) {
    reject(0, { ...planAction("suggest"), at })
  }
  send(0, planAction("suggest", context.now + 120_000))
  send(1, planAction("accept"))
  send(1, planAction("suggest", context.now + 60_000))
  assert.equal(feature.tick!(state, context), false)
  context.now += 60_000
  reject(0, planAction("accept"))
  assert.equal(feature.tick!(state, context), true)
  assert.equal(feature.tick!(state, context), false)
  assert.equal(see(0).jar[0].offer, null)
  assert.equal(see(0).jar[0].time, context.now + 60_000)
  assert.equal(memories.length, 1)
  for (const seat of [0, 1] as const) {
    const screen = { ...context, seat, view: see(seat) }
    const plan = screen.view.jar[0]
    assert.equal(plan.expiredOffer, context.now)
    assert.match(jarScreen(screen), /Suggested time passed/)
    assert.match(planScreen(screen, plan, null, false, context.now), /passed without a reply/)
    assert.ok(plan.mission)
  }
  send(1, planAction("suggest", context.now + 180_000))
  assert.equal(see(0).jar[0].expiredOffer, undefined)
})

test("both private missions survive the start and a counteroffer until the twelve-hour cut-off", () => {
  const { state, see, context, send, planAction } = game()
  const start = context.now + 60_000
  state.jar.push({ id: "movie", version: 2, time: start, offer: null })
  send(0, planAction("suggest", start + 24 * 3600_000))
  assert.equal(feature.nextTick!(state), start)
  const end = start + 12 * 3600_000
  const missions = [see(0).jar[0].mission!, see(1).jar[0].mission!]
  assert.notEqual(missions[0].text, missions[1].text)
  for (const now of [start - 1, start, end - 1]) {
    context.now = now
    assert.equal(feature.tick!(state, context), now === start)
    for (const seat of [0, 1] as const) {
      const screen = { ...context, seat, view: see(seat) }
      const plan = screen.view.jar[0]
      const covered = planScreen(screen, plan, null, false, now)
      const opened = planScreen(screen, plan, null, true, now)
      assert.deepEqual(plan.mission, missions[seat])
      assert.ok(covered.includes("Open my mission"))
      assert.ok(!covered.includes(missions[seat].text))
      assert.ok(opened.includes(missions[seat].text))
      assert.ok(!JSON.stringify(screen).includes(missions[1 - seat].text))
    }
  }
  send(0, planAction("leave"))
  const screen = { ...context, seat: 0 as const, view: see(0) }
  assert.match(jarScreen(screen), /Date started/)
  assert.match(planScreen(screen, screen.view.jar[0], null, false, context.now), /Open my mission/)
  assert.equal(feature.nextTick!(state), end)
  context.now = end
  assert.equal(see(1).jar[0].mission, null)
  assert.equal(feature.tick!(state, context), true)
  assert.equal(feature.nextTick!(state), Infinity)
  assert.equal(feature.tick!(state, context), false)
  assert.equal(see(0).jar[0].mission, null)
  send(0, planAction("suggest", end + 3600_000))
  send(1, planAction("accept"))
  assert.ok(see(0).jar[0].mission)
  context.now += 3600_000
  assert.equal(feature.tick!(state, context), true)
  assert.ok(see(1).jar[0].mission)
})

test("an elapsed legacy date outside the mission window stays in the jar before the first tick", () => {
  const { context, state, see, send, planAction } = game()
  const past = context.now - 12 * 3600_000
  state.jar.push({ id: "movie", version: 2, time: past, offer: null })
  const screen = () => ({ ...context, seat: 0 as const, view: see(0) })
  const plan = () => planScreen(screen(), see(0).jar[0], null, true, context.now)
  const first = see(0)
  assert.equal(first.jar[0].time, null)
  assert.equal(first.jar[0].past, past)
  assert.equal(first.jar[0].mission, null)
  assert.equal(see(1).jar[0].mission, null)
  assert.match(jarScreen(screen()), /Past date/)
  assert.match(plan(), /Past date/)
  assert.match(plan(), /Plan it again/)
  assert.doesNotMatch(plan(), /mission|emoji|It’s a date|Find another time/)
  assert.doesNotMatch(pickerNote(screen(), first.jar[0]), /Your plan stays/)
  assert.equal(feature.tick!(state, context), true)
  assert.equal(feature.tick!(state, context), false)
  assert.deepEqual(see(0), first)
  send(1, planAction("suggest", context.now + 60_000))
  assert.doesNotMatch(plan(), /Still on for|Keep our agreed time/)
  send(0, planAction("leave"))
  assert.equal(see(0).jar[0].past, past)
  assert.equal(see(0).jar[0].mission, null)
})

test("booking the same idea again keeps every past date and its two approvals, even across a pending change", () => {
  const engine = homes({ dates: feature })
  let now = Date.UTC(2026, 11, 27)
  const home = engine.create(
    { name: "R", character: 0, zone: "UTC", sofa: "mint", surprise: null, pick: null },
    "J",
    "paired",
    now,
  )
  const state = home.features.dates as ReturnType<typeof feature.initial>
  state.jar = [{ id: "movie", version: 0, time: null, offer: null }]
  function send(seat: Seat, type: string, at?: number) {
    const { id, version } = state.jar[0]
    engine.apply(home, seat, { area: "dates", action: { type, id, version, at } }, now)
  }
  function keepLatest() {
    const { id, version } = home.shelf.memories[0]
    for (const seat of [0, 1] as const) {
      engine.apply(home, seat, { area: "keep", action: { id, version, value: true } }, now)
    }
    return structuredClone(home.shelf.memories[0])
  }
  const firstTime = now + 60_000
  send(1, "suggest", firstTime)
  send(0, "accept")
  const first = keepLatest()
  assert.equal(first.id, "dates/date-movie")
  assert.deepEqual(state.jar, [{ id: "movie", version: 2, time: firstTime, offer: null }])
  send(0, "suggest", firstTime + 60_000)
  now = firstTime
  send(1, "accept")
  const second = keepLatest()
  assert.notEqual(second.id, first.id)
  assert.equal(second.version, 1)
  assert.deepEqual(home.shelf.memories[1], first)
  send(1, "suggest", now + 120_000)
  send(0, "accept")
  assert.equal(home.shelf.memories[0].id, second.id)
  assert.equal(home.shelf.memories[0].version, second.version + 1)
  assert.deepEqual(home.shelf.memories[0].kept, [false, false])
  const revised = keepLatest()
  now += 180_000
  send(0, "suggest", now + 60_000)
  send(1, "accept")
  assert.equal(new Set(home.shelf.memories.map((item) => item.id)).size, 3)
  assert.deepEqual(home.shelf.memories[0].kept, [false, false])
  assert.deepEqual(home.shelf.memories.slice(1), [revised, first])
  for (const seat of [0, 1] as const) {
    const saved = archive(home.shelf, seat).together
    assert.deepEqual(saved.map((date) => date.text), [revised.text, first.text])
    assert.doesNotMatch(JSON.stringify(saved), /picks|mission|offer|emoji|snack/i)
    assert.ok((engine.project(home, seat, now).features.dates as View).jar[0].mission)
  }
})

test("invalid seats, plans, ballot transitions and untrusted payloads fail without side effects", () => {
  const { state, context, finish, reject, privateAction, see } = game()
  for (const seat of [-1, 2, "0", null] as unknown as Seat[]) {
    reject(seat, privateAction(0, "vote", false))
    assert.throws(() => feature.project(state, seat, context), Refusal)
  }
  for (const action of [
    null,
    [],
    "vote",
    {},
    { type: "again", round: see(0).round },
    { type: "suggest", id: "movie", version: 0, at: context.now + 60_000 },
    privateAction(0, "previous"),
    privateAction(0, "review"),
    { ...privateAction(0, "vote"), yes: 1 },
    privateAction(0, "vote"),
    privateAction(0, "skip"),
  ]) {
    reject(0, action)
  }
  finish(0)
  reject(0, privateAction(0, "vote", true))
  finish(1)
  for (const id of ["__proto__", "pastry", "toString", 0, {}, null]) {
    reject(1, { type: "suggest", version: 0, id, at: context.now + 60_000 })
  }
})
test("local time round trips, rejects invalid dates and rolls suggestions into the next week", () => {
  const now = new Date(2026, 11, 25, 19, 0).getTime()
  const base = { id: "movie" as const, version: 0, time: null, offer: null, mission: null }
  const times = suggestions(now, base)
  assert.equal(times.length, 3)
  assert.deepEqual(times.map(inputValue), ["2026-12-26T16:00", "2026-12-27T18:00", "2027-01-01T19:00"])
  for (const at of times) assert.equal(instant(inputValue(at)), at)
  const others = suggestions(now, { ...base, time: times[0], offer: { at: times[1], by: 1 } })
  assert.equal(
    others.some((at) => at === times[0] || at === times[1]),
    false,
  )
  for (const bad of [
    "",
    "2026-01-00T20:15",
    "2026-02-29T21:30",
    "2026-09-20T24:00",
    "2026-08-13",
    "2026-05-17T14:00Z",
  ]) {
    assert.equal(instant(bad), null)
  }
})

test("the date archive needs fresh approval for a new time and contains no votes, proposals or missions", () => {
  const engine = homes({ dates: feature })
  const now = Date.UTC(2026, 11, 27)
  const home = engine.create(
    { name: "R", character: 0, zone: "UTC", sofa: "mint", surprise: null, pick: null },
    "J",
    "paired",
    now,
  )
  const view = (seat: Seat) => engine.project(home, seat, now).features.dates as View
  const send = (seat: Seat, action: object) => engine.apply(home, seat, { area: "dates", action }, now)
  for (const seat of [0, 1] as const) {
    for (let i = 0; i < 6; i++)
      send(seat, {
        type: "vote",
        round: view(seat).round,
        revision: view(seat).ballot?.revision,
        yes: i === 0 || i === seat + 1,
      })
  }
  assert.equal(home.shelf.memories.length, 0)
  const time = now + 60_000
  send(1, { type: "suggest", id: "movie", version: 0, at: time })
  assert.equal(home.shelf.memories.length, 0)
  send(0, { type: "accept", id: "movie", version: 1 })
  const first = home.shelf.memories[0]
  assert.deepEqual(first.kept, [false, false])
  for (const seat of [0, 1] as const) {
    engine.apply(home, seat, { area: "keep", action: { id: first.id, version: first.version, value: true } }, now)
  }
  send(0, { type: "suggest", id: "movie", version: 2, at: time + 60_000 })
  for (const seat of [0, 1] as const) {
    assert.deepEqual(archive(home.shelf, seat), {
      personal: [],
      together: [
        {
          kind: "date",
          title: "Movie picnic",
          text: new Date(time).toISOString(),
        },
      ],
    })
  }
  send(1, { type: "accept", id: "movie", version: 3 })
  assert.equal(home.shelf.memories.length, 1)
  assert.equal(home.shelf.memories[0].version, first.version + 1)
  assert.deepEqual(home.shelf.memories[0].kept, [false, false])
  assert.deepEqual(archive(home.shelf, 0), { personal: [], together: [] })
})

test("tickets render every idea and confirmed missions stay covered until opened", () => {
  const { see, context, vote, send, planAction } = game()
  context.names[1] = "A <b>+ B</b>"
  const screen = () => ({ ...context, seat: 0 as const, view: see(0) })
  const illustrations = new Set<string>()
  for (let round = 1; round <= 3; round++) {
    for (const seat of [0, 1] as const) {
      for (let i = 0; i < 6; i++) {
        if (seat === 0) {
          const markup = roundScreen(screen(), 0)
          assert.ok(markup.includes(ideas[see(0).cards[i]].title))
          const picture = markup.match(/<div class="art">(.+?)<\/div>/)?.[1]
          assert.ok(picture && picture.includes("<svg"))
          assert.doesNotMatch(picture, /undefined|NaN/)
          illustrations.add(picture)
        }
        vote(seat, true)
      }
    }
    if (round < 3) {
      send(0, { type: "again", round })
      send(1, { type: "again", round })
    }
  }
  assert.equal(illustrations.size, Object.keys(ideas).length)
  send(0, planAction("suggest", context.now + 60_000))
  const plan = (open: boolean) => planScreen(screen(), see(0).jar[0], null, open, context.now)
  assert.doesNotMatch(plan(false), /<b>\+ B/)
  send(1, planAction("accept"))
  assert.doesNotMatch(plan(false), /emoji|Pack a surprise/)
  assert.match(plan(true), /emoji/)
  assert.doesNotMatch(plan(true), /Pack a surprise/)
})
