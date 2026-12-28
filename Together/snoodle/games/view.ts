import { gameIds, type Client, type GameId, type Mounted } from "../core.ts"
import { beach, claw, pairs, rescue, stars } from "./boards.ts"
import { moods, times } from "./catalog.ts"
import { auction, cookies, draft, plot, radar, shop, signals, type Draft } from "./choices.ts"
import { refreshControls } from "./controls.ts"
import { draftQueue } from "./drafts.ts"
import { hopQueue, readyControl, starQueue } from "./inputs.ts"
import { minor, type Screen } from "./layout.ts"
import { library, type Filters } from "./library.ts"
import { clawPosition } from "./puzzles.ts"
import { bindRace, bloom, type RaceController } from "./race.ts"
import { hasDraft } from "./rounds.ts"
import type { View } from "./server.ts"
import { bindPaper, sketch } from "./sketch.ts"
import "./games.css"

export function gamePage(s: Screen, id: GameId, d: Draft): string {
  switch (id) {
    case "bloom":
      return bloom(s)
    case "shop":
      return shop(s, d)
    case "beach":
      return beach(s)
    case "stars":
      return stars(s, d.hint)
    case "cookies":
      return cookies(s, d)
    case "claw":
      return claw(s)
    case "bunny":
      return rescue(s)
    case "signals":
      return signals(s, d)
    case "pairs":
      return pairs(s)
    case "auction":
      return auction(s, d)
    case "sketch":
      return sketch(s, d)
    case "radar":
      return radar(s, d)
    case "plot":
      return plot(s, d)
  }
}

function bindClaw(root: HTMLElement, client: Client<View>) {
  const game = client.current.view.claw
  const grip = root.querySelector(".movingClaw")!
  const marker = root.querySelector<HTMLElement>(".movingGauge")
  let frame = 0
  let shownAt = 0
  function move() {
    shownAt = Math.floor(client.now())
    const value = clawPosition(game, shownAt)
    if (marker) marker.style.left = value * 100 + "%"
    else grip.setAttribute("transform", `translate(${(value - 0.5) * 256} 0)`)
    frame = requestAnimationFrame(move)
  }
  move()
  return {
    shownAt: () => shownAt,
    destroy() {
      cancelAnimationFrame(frame)
    },
  }
}

// A transition between decisions clears private working controls. A receipt
// acknowledging the current text, slider or drawing keeps the live elements.
function decision(s: Screen, id: GameId | null) {
  if (!id) return [s.seat, "library"]
  const game = s.view[id]
  const key = [s.seat, id, game.round, game.complete]
  if (game.complete) return key
  switch (id) {
    case "shop":
    case "auction":
    case "plot":
    case "radar":
      return [...key, s.view[id].locked]
    case "signals":
      return [...key, s.view.signals.phase]
    case "sketch":
      return [...key, s.view.sketch.sent]
    case "cookies": {
      const v = s.view.cookies
      return [...key, v.heist, v.hidden, v.claimed, v.claim, v.guess, !!v.reveal]
    }
    case "bloom":
      return [...key, s.view.bloom.phase === "closing" ? "live" : s.view.bloom.phase]
    case "claw":
      return [...key, s.view.claw.phase, s.view.claw.attempts]
    default:
      return key
  }
}

// These changes invalidate a held control without resetting the screen.
// In particular the mover's queue must survive each confirmed hop.
function controlKey(s: Screen, id: GameId | null) {
  const key: unknown[] = decision(s, id)
  if (id && s.view[id].complete) key.push(s.view[id].again[s.seat])
  else if (id === "bunny") key.push(s.view.bunny.moves)
  else if (id === "pairs") key.push(s.view.pairs.tries, s.view.pairs.turn)
  else if (id === "claw") key.push(s.view.claw.since)
  else if (id === "bloom" && s.view.bloom.ready[s.seat]) key.push(s.view.bloom.readyUntil)
  return JSON.stringify(key)
}

function privateInput(id: GameId, d: Draft) {
  switch (id) {
    case "shop":
      return { value: d.sundae.slice() }
    case "auction":
      return { value: d.bids.slice() }
    case "plot":
      return { value: d.line }
    case "radar":
      return { value: d.scale }
    case "signals":
      return { value: d.memory, clues: d.clues.slice() }
    case "sketch":
      return { drawing: d.drawing.slice() }
    default:
      return {}
  }
}

export function mount(root: HTMLElement, client: Client<View>): Mounted {
  const id = gameIds.find((game) => game === client.detail) ?? null
  const filters: Filters = {
    page: client.detail === "all" ? "all" : client.detail === "quest" ? "quest" : "today",
    mood: "All",
    time: "All times",
    offset: 0,
  }
  const pane = document.createElement("div")
  pane.className = "daily-games"
  root.replaceChildren(pane)
  let d = draft(client.current)
  let race: RaceController | undefined
  let cabinet: ReturnType<typeof bindClaw> | undefined
  let rotations: ReturnType<typeof starQueue> | undefined
  let hops: ReturnType<typeof hopQueue> | undefined
  let starMarkup = ""
  let displayed = ""
  const checking = new Set<number>()
  const readiness = id === "bloom" ? readyControl(client) : undefined
  let inviting = false
  let fingerprint = "",
    stage = ""
  let busy = false,
    destroyed = false
  let editor: ReturnType<typeof draftQueue> | undefined

  function leave() {
    editor?.flush()
    race?.flush()
    rotations?.flush()
    readiness?.leave()
  }

  function visibilityChanged() {
    if (document.hidden) leave()
  }

  function save(delay = 0) {
    if (!id || busy || destroyed) return
    editor?.save(privateInput(id, d), delay)
  }

  async function commit(type: string, params: Record<string, unknown> = {}) {
    if (busy || !id) return
    if (editor?.conflicted) return client.toast("Choose which draft to keep first.")
    const round = client.current.view[id].round
    busy = true
    const edit = editor?.commit()
    pane.setAttribute("aria-busy", "true")
    const controls = editor && pane.querySelector<HTMLElement>(".tabletop")
    if (controls) controls.inert = true
    if (type === "stop" && id === "claw") cabinet?.destroy()
    if (type === "stop" && id === "bloom") race?.setFinishing(true)
    try {
      const ok = await client.send({ game: id, round, type, ...edit, ...params })
      if (!destroyed && !ok && type === "stop" && id === "claw") render()
    } finally {
      if (type === "stop" && id === "bloom") race?.setFinishing(false)
      if (controls) controls.inert = false
      busy = false
      pane.removeAttribute("aria-busy")
    }
  }

  function showConflict() {
    if (!editor?.conflicted || pane.querySelector(".draftConflict")) return
    pane
      .querySelector(".tabletop")
      ?.insertAdjacentHTML(
        "afterbegin",
        '<div class="draftConflict tip" role="status"><span>A newer draft was saved. Keep your edit or load the saved version.</span>' +
          minor("loadDraft", "Load saved") +
          minor("keepDraft", "Keep my edit") +
          "</div>",
      )
  }

  function render() {
    race?.destroy()
    cabinet?.destroy()
    race = undefined
    cabinet = undefined
    const s = client.current
    const key = controlKey(s, id)
    const html = rotations ? stars(s, d.hint, rotations.preview()) : id ? gamePage(s, id, d) : library(s, filters)
    if (rotations && html === starMarkup) return
    if (!editor && key === displayed) refreshControls(pane, html)
    else pane.innerHTML = html
    displayed = key
    if (rotations) starMarkup = html
    showConflict()
    if (id === "bloom" && s.view.bloom.phase !== "ready" && s.view.bloom.phase !== "over") {
      race = bindRace(pane, client)
    }
    if (id === "claw" && s.view.claw.phase !== "swap") {
      cabinet = bindClaw(pane, client)
    }
    const pad = pane.querySelector<SVGSVGElement>("svg.canvas")
    if (pad)
      bindPaper(
        pad,
        d,
        () => editor?.beginStroke(),
        () => {
          save()
          render()
        },
      )
  }

  function update() {
    if (destroyed) return
    const s = client.current
    const nextStage = JSON.stringify(decision(s, id))
    const current = id ? s.view[id] : s.view
    const fingerprintNext = JSON.stringify([
      s.seat,
      s.names,
      s.characters,
      s.looks,
      s.mode,
      s.nearby,
      s.day,
      s.week,
      s.stamps,
      s.hearts,
      current,
    ])
    if (fingerprintNext === fingerprint) {
      if (race && s.view.bloom.phase === "live") race.update()
      return
    }
    fingerprint = fingerprintNext
    if (stage !== nextStage) {
      if (stage && id && s.view[id].complete) client.haptic("win")
      editor?.discard()
      hops?.destroy()
      hops = id === "bunny" && !s.view.bunny.complete ? hopQueue(client) : undefined
      rotations =
        id === "stars" && !s.view.stars.complete
          ? starQueue(client, () => {
              if (!destroyed && rotations) render()
            })
          : undefined
      starMarkup = ""
      checking.clear()
      editor = id && hasDraft(id) && !s.view[id].complete ? draftQueue(client, id) : undefined
      stage = nextStage
      d = draft(s)
      root.scrollTop = 0
    } else if (race && id === "bloom" && s.view.bloom.phase !== "count") {
      race.update()
      return
    } else if (editor) {
      const change = editor.sync()
      if (change === "conflict") showConflict()
      if (change !== "refresh") return
      d = { ...draft(s), pen: d.pen }
    }
    render()
  }

  pane.oninput = (e) => {
    const target = e.target
    if (!(target instanceof HTMLInputElement) || busy) return
    if (target.dataset.write === "scale") {
      d.scale = target.valueAsNumber
      pane.querySelector(".readout")!.textContent = d.scale + "%"
    } else if (target.dataset.write === "text") {
      if (id === "plot") d.line = target.value
      else d.memory = target.value
      const composing = id === "signals" && client.current.view.signals.phase === "compose"
      pane.querySelector<HTMLButtonElement>(".tabletop .primary")!.disabled =
        !target.value.trim() || (composing && d.clues.length !== 3)
      for (const option of pane.querySelectorAll(".option"))
        option.setAttribute("aria-pressed", String(option.textContent === target.value))
    } else return
    save(350)
  }

  function navigate(target: "today" | "all" | "quest") {
    editor?.flush()
    if (id) {
      client.open("games", target)
      return
    }
    filters.page = target
    filters.offset = 0
    root.scrollTop = 0
    render()
  }

  function stopClaw() {
    if (!cabinet || destroyed || busy || displayed !== controlKey(client.current, id)) return
    const { attempts, phase, since } = client.current.view.claw
    // Score the frame the player actually saw, at press rather than release.
    void commit("stop", { attempts, phase, since, at: cabinet.shownAt() })
  }

  pane.onpointerdown = (e) => {
    if (id !== "claw" || e.button !== 0 || !(e.target instanceof Element)) return
    if (!e.target.closest('[data-game-action="stop"]:enabled')) return
    e.preventDefault()
    stopClaw()
  }

  pane.onclick = (e) => {
    if (destroyed || !(e.target instanceof Element)) return
    const control = e.target.closest<HTMLButtonElement>("[data-game-action]")
    if (!control || control.disabled) return
    const [command, arg] = control.dataset.gameAction!.split(":")
    const index = Number(arg)
    const s = client.current
    const v = s.view
    switch (command) {
      case "today":
      case "all":
      case "quest":
        navigate(command)
        return
      case "visit":
        client.open("apartment")
        return
      case "open":
        if (gameIds.some((game) => game === arg)) client.open("games", arg)
        return
      case "pass":
        editor?.flush()
        rotations?.flush()
        client.handoff()
        return
      case "nearby":
        if (id) client.nearby?.(id)
        return
      case "invite":
        if (id && !inviting) {
          inviting = true
          void client.invite(id).finally(() => {
            inviting = false
          })
        }
        return
      case "swap":
        filters.offset++
        render()
        return
      case "mood":
        filters.mood = moods[index]
        filters.offset = 0
        render()
        return
      case "time":
        filters.time = times[(times.indexOf(filters.time) + 1) % times.length]
        filters.offset = 0
        render()
        return
      case "reset":
        filters.time = "All times"
        filters.offset = 0
        render()
        return
    }
    // The session can expose a new snapshot just before update() paints it.
    // Never apply a button to another turn, heist, square or round.
    if (!id || busy || displayed !== controlKey(s, id)) return
    const game = v[id]
    if (game.complete && command !== "replay") return
    const cookie = v.cookies
    const motion = v.claw
    switch (command) {
      case "loadDraft":
      case "keepDraft":
        if (!editor?.conflicted) return
        editor.resolve()
        if (command === "loadDraft") d = draft(s)
        else save()
        break
      case "replay":
        void commit("replay", { want: !game.again[s.seat] })
        return
      case "ready":
        if (readiness) {
          control.disabled = true
          void readiness.toggle().finally(() => {
            control.disabled = false
          })
        }
        return
      case "stopRace":
        void commit("stop", { stop: !v.bloom.stopped[s.seat] })
        return
      case "edit":
        void commit("edit")
        return
      case "lock":
      case "send":
        void commit(command, privateInput(id, d))
        return
      case "choose":
        d.sundae[Math.floor(index / 3)] = index % 3
        save()
        break
      case "more":
      case "less":
        d.bids[index] += command === "more" ? 1 : -1
        save()
        break
      case "option":
        d.line = control.textContent ?? ""
        save()
        break
      case "sticker":
        if (d.clues.includes(index)) d.clues = d.clues.filter((k) => k !== index)
        else if (d.clues.length < 3) d.clues.push(index)
        save()
        break
      case "pen":
        d.pen = index
        break
      case "undo":
        d.drawing.pop()
        save()
        break
      case "guess":
        void commit("guess", id === "sketch" ? { option: index } : privateInput(id, d))
        return
      case "right":
      case "missed":
        void commit("judge", { correct: command === "right" })
        return
      case "cup":
        d.cup = index
        break
      case "bet":
        d.double = !d.double
        break
      case "commit":
        void commit(cookie.claim !== null ? "guess" : cookie.hidden !== null ? "claim" : "hide", {
          cup: d.cup,
          heist: cookie.heist,
          double: d.double,
        })
        return
      case "next":
        void commit(
          "next",
          id === "cookies"
            ? { heist: cookie.heist }
            : id === "pairs"
              ? { tries: v.pairs.tries }
              : { attempts: motion.attempts, phase: motion.phase },
        )
        return
      case "stop":
        if (!e.detail) stopClaw()
        return
      case "speed":
        void commit(command, {
          attempts: motion.attempts,
          phase: motion.phase,
          slow: !motion.slow,
          since: motion.since,
        })
        return
      case "dir":
        hops?.tap(index)
        return
      case "flip":
        void commit("flip", { tries: v.pairs.tries, index })
        return
      case "spot":
        if (checking.has(index) || v.beach.found.includes(index)) return
        checking.add(index)
        void client
          .send({ game: id, round: game.round, type: "spot", index })
          .then(() => checking.delete(index))
        return
      case "hint":
        void commit("hint")
        return
      case "help":
        d.hint = true
        break
      case "rotate":
        d.hint = false
        rotations?.rotate(index)
        return
      default:
        return
    }
    render()
  }

  update()
  document.addEventListener("visibilitychange", visibilityChanged)
  window.addEventListener("pagehide", leave)
  return {
    update,
    destroy() {
      destroyed = true
      document.removeEventListener("visibilitychange", visibilityChanged)
      window.removeEventListener("pagehide", leave)
      leave()
      hops?.destroy()
      race?.destroy()
      cabinet?.destroy()
      pane.remove()
    },
  }
}
