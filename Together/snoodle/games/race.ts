import { face, G, svg } from "../art.ts"
import { other, type Client, type Mounted } from "../core.ts"
import { centre, lift, raceMs, readyMs, score, solve, spelling, step, tileAt } from "./bloom.ts"
import {
  button,
  doneIcon,
  finish,
  header,
  icon,
  minor,
  name,
  partner,
  primary,
  singleIcon,
  type Screen,
} from "./layout.ts"
import { blueCard, crown, hero, letterFlower, wildflower } from "./pictures.ts"
import { seats } from "./puzzles.ts"
import type { View } from "./server.ts"
import { trailQueue } from "./inputs.ts"

function intro(s: Screen) {
  const game = s.view.bloom
  const counting = game.phase === "count"
  const me = s.seat,
    ready = game.ready[me]
  const local = s.mode === "local"
  const title = counting
    ? "Here we go!"
    : ready
      ? "Waiting for " + partner(s)
      : game.ready[other(me)]
        ? partner(s) + " is ready!"
        : name(s, me) + " vs " + partner(s)
  const rule = (picture: string, text: string) =>
    `<div class="duelRule">${singleIcon(picture)}<span>${text}</span></div>`
  const action = local
    ? s.nearby === "available" ? primary("nearby", "Play on two phones") : primary("all", "Choose another game")
    : counting
      ? '<b class="duelCount" aria-live="polite"></b>'
      : ready
        ? minor("ready", "Cancel ready")
        : primary("ready", "I’m ready")
  const help = local
    ? s.nearby === "available"
      ? "Start a separate race on the same Wi-Fi. Your partner can join in a browser."
      : "You’ll need two paired phones to race at the same time."
    : counting
      ? "Your board opens together."
      : ready
        ? "Ready for " + readyMs / 1000 + " seconds. Leaving cancels before the countdown."
        : "The board opens when you’re both ready. Leaving won’t pause the clock."
  return `${hero(me, s.characters)}<section class="duelSheet">
    <div class="matchEyebrow">Word duel &nbsp;·&nbsp; 90 seconds</div>
    <h1>${title}</h1>
    <div class="duelRules">
      ${rule(letterFlower, "Tap or swipe through 3+ touching letters. Keep going from CAT to CATS to save both.")}
      ${rule(blueCard, "Score 1 point per letter. Words you both find cancel out.")}
      ${rule(crown, "Find the longest unique word for 5 extra points. No bonus if you tie.")}
    </div><p>${help}</p>${action}
  </section>`
}

function verdict(s: Screen) {
  const finds = s.view.bloom.reveal!
  const { unique, shared, leader, winner, points } = score(finds)
  const empty = !finds.some((list) => list.length)
  const title = empty
    ? "No words this time"
    : winner === -1
      ? "It’s a tie!"
      : name(s, seats[winner]) + " wins!"
  const cancelled =
    shared.length === 0
      ? "No words cancelled"
      : shared.length + " shared " + (shared.length === 1 ? "word" : "words") + " cancelled"
  const bonus = empty
    ? "Try again on a new board."
    : leader < 0
      ? "No longest-word bonus"
      : name(s, seats[leader]) + " +5 for " + unique[leader][0]
  const columns = seats
    .map((i) => {
      const words = unique[i]
        .map((word, k) => {
          const best = leader === i && k === 0
          return `<span class="${best ? "bigFind" : ""}">${word}<b>+${word.length + (best ? 5 : 0)}</b></span>`
        })
        .join("")
      const crossed = shared.map((word) => `<span class="crossed"><s>${word}</s><b>0</b></span>`).join("")
      return `<div class="raceColumn"><strong>${name(s, i)} <b>${points[i]} pts</b></strong>
      <div class="raceWords" tabindex="0">${words || "<em>No solo words</em>"}${crossed}</div></div>`
    })
    .join("")
  return `${hero(s.seat, s.characters, winner)}<section class="duelSheet duelEnd">
    <div class="matchEyebrow">${cancelled}</div><h1>${title}</h1><p>${bonus}</p>
    <div class="scoreLists">${columns}</div>${finish(s, "bloom", "Rematch")}
  </section>`
}

function board(s: Screen) {
  const letters = [...s.view.bloom.letters]
    .map((letter, index) =>
      button(
        "tile:" + index,
        letter,
        "letter",
        `aria-label="${letter}, row ${1 + Math.floor(index / 4)}, column ${1 + (index % 4)}" aria-pressed="false"`,
      ),
    )
    .join("")
  return `<section class="raceTrack"><div class="raceTop">
    <div class="racer">
      ${svg(G(32, 35, face(s.characters[s.seat], "happy", s.looks[s.seat]), 0.55))}<b>${name(s, s.seat)}</b>
    </div>
    <div class="raceActions">
      <div class="duelTime" role="timer"></div>${button("stopRace", "Finish early", "finishEarly")}
    </div>
    </div><div class="timeBar"><div></div></div></section>
    <div class="wordBed">${letters}
      <svg aria-hidden="true" viewBox="0 0 346 346"><polyline fill="none" stroke="#2a5a5a" stroke-width="9" stroke-linejoin="round"/></svg>
    </div>
    <section class="trailPane">
      <div class="wordControls">
        <span class="findMark" aria-hidden="true">${singleIcon(wildflower())}${doneIcon}</span>
        <b class="spelling"></b>
        ${button("clearPath", icon("M6 6l12 12M18 6L6 18"), "backTrail", 'aria-label="Clear trail"')}
      </div>
      <div class="growTip" role="status"></div>
      <div class="bagTitle"><b></b><span>Only you can see these</span></div>
      <div class="mine" role="region" aria-label="Your words" tabindex="0"></div>
    </section>`
}

export function bloom(s: Screen) {
  const game = s.view.bloom
  const tone = s.seat ? "question" : "done"
  const content =
    game.phase === "live" || game.phase === "closing"
      ? board(s)
      : game.phase === "over"
        ? verdict(s)
        : intro(s)
  return `<section class="race seat${s.seat}" data-kind="${tone}">${header(s, "bloom")}${content}</section>`
}

export interface RaceController extends Mounted {
  flush(): void
  setFinishing(value: boolean): void
}

export function bindRace(root: HTMLElement, client: Client<View>): RaceController {
  const state = () => client.current.view.bloom
  const initial = state()
  const seat = client.current.seat
  const el = (selector: string) => root.querySelector<HTMLElement>(selector)!
  const bed = el(".wordBed")
  const end = bed ? initial.end : initial.start
  let timer: number | undefined
  let active = true
  let finishing = false
  const expired = () => state().phase !== "live" || client.now() >= end
  const canPlay = () => active && !finishing && !expired() && !state().stopped[seat]
  let draw = () => {}
  let flush = () => {}
  let sync = () => {}
  function tick() {
    const remaining = state().phase === "closing" ? 0 : end - client.now()
    const left = Math.max(0, Math.ceil(remaining / 1000))
    if (!bed) el(".duelCount").textContent = left ? String(left) : "Go!"
    else {
      el(".duelTime").textContent = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0")
      el(".raceTrack").classList.toggle("urgent", left <= 10)
      el(".timeBar div").style.width = ((left * 1000) / raceMs) * 100 + "%"
      if (left === 0) {
        flush()
        draw()
      }
    }
    if (remaining > 0) timer = window.setTimeout(tick, Math.max(1, ((remaining - 1) % 1000) + 1))
  }
  if (bed) {
    const solution = solve(initial.letters)
    let path: number[] = [],
      saved = "",
      message = ""
    const queue = trailQueue(client, () => draw())
    const { pending } = queue
    flush = queue.flush
    sync = queue.sync
    let pointer: number | null = null,
      prior = -1,
      swiped = false,
      previous: PointerEvent
    const tiles = bed.querySelectorAll<HTMLButtonElement>(".letter")
    const finishButton = root.querySelector<HTMLButtonElement>(".finishEarly")!
    const clear = root.querySelector<HTMLButtonElement>(".backTrail")!
    const list = el(".mine")
    let lastList: string | undefined
    draw = () => {
      if (!active) return
      const game = state()
      const timeUp = expired()
      const stopped = game.stopped[seat] || finishing
      const blocked = stopped || timeUp
      tiles.forEach((tile, i) => {
        tile.setAttribute("aria-pressed", String(path.includes(i)))
        tile.classList.toggle("tip", i === path.at(-1))
        tile.disabled = blocked
      })
      bed.querySelector("polyline")!.setAttribute("points", path.map((i) => centre(i).join(",")).join(" "))
      // WebKit tracks the pressed text node when the other player finishes.
      finishButton.firstChild!.nodeValue = stopped
        ? "Keep playing"
        : game.stopped[other(seat)]
          ? "End round"
          : "Finish early"
      finishButton.setAttribute("aria-pressed", String(stopped))
      finishButton.disabled = timeUp || finishing
      clear.disabled = blocked || !path.length
      const word = spelling(solution, path)
      const label = timeUp ? "Time’s up!" : stopped ? "Ready to finish" : word || saved || "Find a word"
      const confirmed = !!saved && game.mine.includes(saved)
      el(".wordControls").classList.toggle("collected", !blocked && (confirmed || pending.has(saved)))
      el(".spelling").textContent = label
      el(".spelling").style.fontSize = stopped
        ? "21px"
        : label.length > 11
          ? "15px"
          : label.length > 8
            ? "21px"
            : ""
      const hint = confirmed
        ? saved + " saved · " + saved.length + " pts if unique"
        : pending.has(saved)
          ? saved + " · Saving…"
          : saved
            ? "Couldn’t save " + saved + ". Try it again."
            : word
              ? "Keep going. Diagonals count!"
              : "Tap or swipe. Words save automatically."
      const tip = timeUp
        ? "Counting the scores…"
        : stopped
          ? "Waiting for " + client.current.names[other(seat)] + " or the timer."
          : message || hint
      if (el(".growTip").textContent !== tip) el(".growTip").textContent = tip
      const words = [...new Set([...Array.from(pending).reverse(), ...game.mine])]
      const key = words.join(" ")
      if (lastList !== key) {
        lastList = key
        el(".bagTitle b").textContent = words.length + (words.length === 1 ? " word" : " words")
        list.innerHTML = words.length
          ? words.map((w) => `<span>${w}</span>`).join("")
          : '<span class="emptyFinds">Your words will appear here</span>'
        list.scrollTop = 0
      }
    }
    function advance(tile: number, newTouch: boolean) {
      const at = Math.floor(client.now())
      if (at >= end) return
      const next = step(solution, path, tile, newTouch)
      path = next.path
      saved = ""
      message = next.message
      const word = spelling(solution, path)
      if (!message && solution.words.has(word)) {
        if (queue.collect({ word, at, path: path.slice() })) {
          saved = word
          client.haptic()
        } else message = word + " is already on your list."
      }
      draw()
    }
    function endTrail(swipe: boolean) {
      const next = lift(solution, path, swipe)
      path = next.path
      if (!message) message = next.message
      draw()
    }
    function reset() {
      path = []
      saved = ""
      message = ""
      draw()
    }
    clear.onclick = reset
    function stroke(x: number, y: number) {
      const tile = tileAt(x, y, prior === -1)
      if (tile < 0 || prior === tile) return
      if (prior !== -1 && !swiped) {
        // Once the touch moves to a second tile it is a new swipe, even
        // when an unfinished tap trail was on the board at touch-down.
        path = [prior]
        swiped = true
      }
      prior = tile
      advance(tile, !swiped)
    }
    function follow(e: PointerEvent) {
      if (e.pointerId !== pointer || !canPlay()) return
      const r = bed.getBoundingClientRect()
      if (!r.width) return
      const dx = e.clientX - previous.clientX,
        dy = e.clientY - previous.clientY
      const n = Math.min(100, Math.ceil(Math.hypot(dx, dy) / 10))
      for (let i = 1; i <= n; i++)
        stroke(
          ((previous.clientX - r.left + (dx * i) / n) * 346) / r.width,
          ((previous.clientY - r.top + (dy * i) / n) * 346) / r.height,
        )
      previous = e
    }
    bed.onpointerdown = (e) => {
      if (pointer !== null || e.button !== 0 || !canPlay()) return
      e.preventDefault()
      pointer = e.pointerId
      previous = e
      prior = -1
      swiped = false
      bed.setPointerCapture(pointer)
      const r = bed.getBoundingClientRect()
      stroke(((e.clientX - r.left) * 346) / r.width, ((e.clientY - r.top) * 346) / r.height)
    }
    bed.onpointermove = (e) => {
      for (const sample of e.getCoalescedEvents?.() ?? []) follow(sample)
      follow(e)
    }
    bed.onpointerup = (e) => {
      if (pointer !== e.pointerId) return
      follow(e)
      pointer = null
      if (prior !== -1 && canPlay()) endTrail(swiped)
    }
    bed.onpointercancel = bed.onlostpointercapture = (e) => {
      if (pointer === e.pointerId) {
        pointer = null
        reset()
      }
    }
    tiles.forEach(
      (tile, i) =>
        (tile.onclick = (e) => {
          if (e.detail !== 0 || !canPlay()) return
          advance(i, true)
          endTrail(false)
        }),
    )
    draw()
  }
  tick()
  return {
    update() {
      sync()
      draw()
    },
    flush,
    setFinishing(value) {
      finishing = value
      if (finishing) flush()
      draw()
    },
    destroy() {
      active = false
      flush()
      window.clearTimeout(timer)
    },
  }
}
