import type { GameScreen, ScreenContext } from "../game.ts"
import { button, element, picture } from "../ui.ts"
import { reactions, type MovieView } from "./movie.ts"
import "./movie.css"

export function timecode(seconds: number): string {
  const value = Math.floor(seconds)
  return [Math.floor(value / 3600), Math.floor(value / 60) % 60, value % 60]
    .map(n => n.toString().padStart(2, "0")).join(":")
}

export function parseTime(input: string): number | undefined {
  if (/^0?6:00:00$/.test(input.trim())) return 21600
  if (!/^([0-5]:|0[0-5]:)?[0-5]?\d:[0-5]\d$/.test(input.trim())) return undefined
  return input.trim().split(":").map(Number).reduce((total, n) => total * 60 + n, 0)
}

export function movieScreen(root: HTMLElement, context: ScreenContext): GameScreen<MovieView> {
  const mine = context.seat === 1 ? 1 : 0
  const paired = context.seat !== "shared"
  const card = element("section", "movie-night")
  const screen = element("div", "cinema")
  const poster = picture("MovieNight", "movie-art")
  const video = element("video")
  video.playsInline = true
  video.muted = true
  video.defaultMuted = true
  video.disablePictureInPicture = true
  video.preload = "auto"
  video.hidden = true
  const counter = element("div", "movie-count")
  counter.setAttribute("role", "status")
  counter.setAttribute("aria-atomic", "true")
  const message = element("div", "movie-response")
  message.setAttribute("role", "status")
  const clock = element("strong", "movie-clock")
  const length = element("span", "movie-length")
  const file = element("input")
  file.type = "file"
  file.accept = "video/*"
  file.hidden = true
  file.setAttribute("aria-label", "Local video")
  const hint = element("p", "movie-hint")
  const note = element("p", "movie-note")
  note.setAttribute("role", "status")
  const cue = element("div", "movie-controls")
  const source = element("div", "movie-source")
  const timeline = element("div", "movie-timeline")
  const stickers = element("div", "movie-reactions")
  const sound = button("Sound off", () => {
    video.muted = !video.muted
    sound.textContent = video.muted ? "Sound off" : "Sound on"
    sound.setAttribute("aria-pressed", String(!video.muted))
  }, "movie-audio")
  sound.setAttribute("aria-label", "Video sound")
  sound.setAttribute("aria-pressed", "false")
  const unblock = button("Tap to play on this phone", () => requestPlay(), "movie-unlock")
  unblock.hidden = message.hidden = sound.hidden = counter.hidden = true
  screen.append(poster, video, sound, counter, unblock, message)
  const caption = element("div", "movie-caption")
  caption.append(clock, length)
  card.append(screen, caption, hint, source, timeline, cue, stickers, note)
  if (!context.movieFiles) card.append(file)
  root.append(card)

  let view: MovieView
  let localURL: string | undefined
  let duration: number | null = null
  let loading = false
  let destroyed = false
  let blocked = false
  let playingRequest = false
  let reactionNumber = 0
  let reactionTimer = 0
  let cueTimer = 0
  let activeVersion = -1
  let lastSeekEnd = -Infinity
  function send(type: string, data: Record<string, unknown> = {}) {
    if (view && !destroyed) context.send({ type, version: view.version, ...data })
  }

  const choose = button("Choose a video", async () => {
    if (!context.movieFiles) {
      file.value = ""
      file.click()
      return
    }
    choose.disabled = true
    try {
      const name = await context.movieFiles.choose()
      if (!name) return
      if (destroyed || view.phase !== "setup" || view.ready[mine]) context.movieFiles.remove(name)
      else loadMovie(name)
    } catch {
      note.textContent = "Couldn’t open that video. Try a local MP4 from Files."
    } finally {
      choose.disabled = false
    }
  }, "movie-chip")
  const clear = button("Use another screen", () => { unload(); note.textContent = ""; render() }, "movie-chip")
  source.append(choose, clear)
  const back = button("−10s", () => seek(view.position - 10), "movie-chip")
  const jump = button("Go to time", () => {
    const editor = element("form", "movie-editor")
    const input = element("input")
    input.setAttribute("aria-label", "Jump to hours, minutes and seconds")
    input.value = timecode(view.position)
    input.maxLength = 8
    const confirm = button("Go", () => jumpToInput(), "movie-chip")
    function jumpToInput() {
      const time = parseTime(input.value)
      if (time === undefined || time > maximum()) {
        note.textContent = "Use a time like 01:04:30 within the movie."
        return
      }
      note.textContent = ""
      timeline.replaceChildren(back, jump, forward)
      send("seek", { seconds: time })
    }
    editor.onsubmit = e => { e.preventDefault(); jumpToInput() }
    editor.append(input, confirm, button("Cancel", () => {
      timeline.replaceChildren(back, jump, forward)
      note.textContent = ""
    }, "movie-chip"))
    timeline.replaceChildren(editor)
    input.focus()
    input.select()
  }, "movie-chip")
  const forward = button("+10s", () => seek(view.position + 10), "movie-chip")
  timeline.append(back, jump, forward)
  function maximum() { return view.duration ?? duration ?? 21600 }
  function seek(seconds: number) { send("seek", { seconds: Math.min(maximum(), Math.max(0, seconds)) }) }
  reactions.forEach((label, i) => {
    const react = button("", () => {
      context.haptic("tap")
      send("react", { label })
    }, "movie-sticker")
    react.append(picture(["HighFive", "CatHello", "Oops", "Groceries"][i], "movie-stamp"), element("span", "", label))
    stickers.append(react)
  })

  function unload() {
    video.pause()
    video.hidden = sound.hidden = unblock.hidden = true
    poster.hidden = false
    const url = localURL
    localURL = undefined
    if (url) {
      video.removeAttribute("src")
      video.load()
      if (context.movieFiles) context.movieFiles.remove(url)
      else URL.revokeObjectURL(url)
    }
    duration = null
    lastSeekEnd = -Infinity
    video.playbackRate = 1
    loading = blocked = playingRequest = false
  }

  function showError() {
    if (!localURL || destroyed) return
    unload()
    if (view.phase !== "setup") send("pause")
    note.textContent = "Can’t play that video here. Try a short MP4 or cue it on another screen."
    render()
  }

  file.onchange = () => {
    const choice = file.files?.[0]
    if (!choice || destroyed || view.phase !== "setup" || view.ready[mine]) return
    loadMovie(URL.createObjectURL(choice))
    file.value = ""
  }
  function loadMovie(url: string) {
    unload()
    loading = true
    note.textContent = "Opening on this phone…"
    localURL = url
    video.src = url
    video.load()
    render()
  }
  video.onerror = showError
  video.onseeked = () => { lastSeekEnd = performance.now() }
  video.onloadedmetadata = () => {
    if (!localURL || destroyed) return
    if (!Number.isFinite(video.duration) || video.duration <= 0 || video.duration > 21600) return showError()
    duration = video.duration
    video.hidden = sound.hidden = false
    poster.hidden = true
    loading = false
    note.textContent = ""
    sync()
    render()
  }

  function requestPlay() {
    if (!localURL || loading || playingRequest || destroyed || view.phase !== "playing") return
    blocked = false
    playingRequest = true
    video.play().then(() => { unblock.hidden = true }).catch(() => {
      if (destroyed || !localURL || view.phase !== "playing") return
      blocked = true
      unblock.hidden = false
    }).finally(() => { playingRequest = false })
  }

  function sync(transportChanged = false) {
    if (!localURL || loading) return
    const playing = view.phase === "playing" && !document.hidden && !root.closest("[inert]")
    if (!playing) {
      video.pause()
      blocked = false
      unblock.hidden = true
    }
    const drift = view.position - video.currentTime
    // A slow keyframe seek can finish late. Let playback catch up before
    // attempting another automatic jump. Always honour manual transport changes.
    const manual = transportChanged || !playing
    const canSeek = manual || performance.now() - lastSeekEnd > 3000
    const jump = canSeek && Math.abs(drift) > (manual ? 0.08 : 1.25)
    if (jump && (!video.seeking || transportChanged)) video.currentTime = Math.min(video.duration, view.position)
    const adjust = playing && !jump && !video.seeking && Math.abs(drift) > 0.16
    const rate = adjust ? 1 + Math.sign(drift) * 0.05 : 1
    if (video.playbackRate !== rate) video.playbackRate = rate
    if (playing && video.paused && !blocked) requestPlay()
  }

  function render() {
    const { phase, ready, countdown } = view
    const waiting = ready[mine] && phase === "setup"
    const other = context.names[mine === 1 ? 0 : 1]
    const setup = phase === "setup"
    const counting = phase === "countdown"
    const watching = phase === "playing"
    const finished = phase === "finished"
    if (activeVersion !== view.version) {
      timeline.replaceChildren(back, jump, forward)
      activeVersion = view.version
    }
    length.textContent = view.duration || duration ? "/ " + timecode(maximum()) : "SHARED CLOCK"
    window.clearTimeout(cueTimer)
    counter.hidden = !counting
    counter.textContent = String(countdown)
    source.hidden = !setup || waiting
    choose.textContent = localURL ? "Change video" : "Choose a video"
    clear.hidden = !localURL
    const canSeek = !counting && !(setup && ready.some(Boolean))
    timeline.hidden = setup && ready.some(Boolean)
    back.disabled = !canSeek || view.position < 0.1
    forward.disabled = !canSeek || view.position >= maximum()
    jump.disabled = !canSeek
    cue.replaceChildren()
    if (setup) {
      const explanation = localURL
        ? (paired ? "Choose the same video on each phone. Only its duration and your controls are shared." : "Your video plays here and stays on this phone.")
        : (paired ? "Cue the same movie on separate screens and press play at zero. Or choose a local video on each phone." :
          "Press play on your TV at zero, or choose a video to watch right here.")
      const readyButton = button(paired ? "I’m ready" : "Start countdown", () => send("ready", { duration }))
      readyButton.disabled = loading
      hint.textContent = waiting ? "Ready! Waiting for " + other + "." : explanation
      if (paired && ready[mine === 0 ? 1 : 0]) hint.textContent = other + " is ready. " + explanation
      cue.append(waiting ? button("I need a moment", () => send("cancel"), "outline") : readyButton)
    } else if (counting || watching) {
      hint.textContent = counting ? (localURL ? "Here we go…" : "Press play when you see GO.") :
        localURL ? "Watching together" : "Watching together. Use the clock to stay in sync."
      cue.append(button(counting ? "Cancel countdown" : "Pause for both", () => send("pause")))
    } else {
      hint.textContent = finished ? "Roll credits! What scene are we still thinking about?" :
        localURL ? "Paused together. Ready to pick it back up?" : "Pause your other screen and match the clock before restarting."
      cue.append(button(finished ? "Watch again" : "Resume with countdown", () => send("play")),
        button("Change setup", () => send("setup"), "minor"))
    }
  }

  return {
    update(next) {
      const last = view
      view = next
      clock.textContent = timecode(view.position)
      if (!last || view.version !== last.version || view.countdown !== last.countdown ||
        view.ready.some((state, i) => state !== last.ready[i])) render()
      if (last?.phase === "countdown" && view.phase === "playing" && !localURL) {
        counter.textContent = "GO"
        counter.hidden = false
        cueTimer = window.setTimeout(() => { counter.hidden = true }, 1500)
      }
      if (!view.response) message.hidden = true
      if (view.response && view.response.number !== reactionNumber) {
        const { player, number, label } = view.response
        reactionNumber = number
        message.textContent = (paired ? context.names[player] + " · " : "") + label
        message.hidden = false
        window.clearTimeout(reactionTimer)
        reactionTimer = window.setTimeout(() => { message.hidden = true }, 2300)
      }
      if (last && last.countdown !== view.countdown && view.phase !== "paused" && view.phase !== "setup") {
        context.haptic(view.countdown ? "tap" : "success")
      }
      sync(last?.version !== view.version)
    },
    needsPauseOnHide: () => view.duration !== null && (view.phase === "countdown" || view.phase === "playing"),
    suspend() { video.pause() },
    destroy() {
      destroyed = true
      window.clearTimeout(reactionTimer)
      window.clearTimeout(cueTimer)
      unload()
      card.remove()
    },
  }
}
