import "./shell.css"
import type { Action, GameScreen, GameSession, PauseReason, Seat } from "./game.ts"
import { coverFor, games, shelves } from "./library.ts"
import { qrCode, wifiSetup } from "./pairing.ts"
import { keepsakeDetails } from "./room/keepsakes.ts"
import { keepsakeKinds, withKeepsake, type Keepsake } from "./room/state.ts"
import { button, element, picture, question, stack } from "./ui.ts"
import {
  hostNearby, hostOnline, installBridge, joinSocket, launch, movieFiles, phone, readInvite,
  type Link, type LinkEvent,
} from "./transport.ts"

type Names = [string, string]
type Projection = { view: unknown; title: string; names: Names; game: string; epoch: number; run: number }
type PlayerScreen = { game: string; epoch: number; seat: Seat; screen: GameScreen<unknown> }
type Packet = Record<string, unknown>

const root = document.querySelector<HTMLElement>("#app")!
const curtains = document.querySelector<HTMLElement>("#curtains")!
const invite = readInvite(new URL(location.href))
const guest = invite !== null
const progress = launch?.progress ?? {}
const localFile = !launch && location.protocol === "file:"
const localServer = !launch && location.protocol === "http:"
let selected = launch?.selected ?? ""
const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" })
function limitNickname(text: string): string {
  let result = ""
  let count = 0
  for (const { segment } of segmenter.segment(text)) {
    if (count === 18 || result.length + segment.length > 128) break
    result += segment
    count++
  }
  return result
}
function nickname(value: string, seat: number): string {
  return limitNickname(value.trim().replace(/[\r\n]/g, " ")) || (seat ? "Player B" : "Player A")
}
let players = (launch?.players ?? ["Player A", "Player B"]).map(nickname) as Names
let link: Link | null = null
let linked = false
let approved = false
let session: GameSession<unknown> | undefined
let mounted: PlayerScreen | undefined
// Reconnecting changes the message epoch. A matching run keeps local,
// unsubmitted choices on the same tab while rejecting taps from the old socket.
let run = 0
let epoch = 0
let sequence = 0
let lastReceived = 0
let hidden = false
let remotePaused = false
let paused = false
// A network pause ends on reconnect. A pause this player requested only ends
// when they resume, even if the transport is replaced in the meantime.
let guestPause: "manual" | "hidden" | undefined
let covered = false
let wakeLock: WakeLockSentinel | undefined
let acquiringWakeLock = false
let lastFrame = 0
let lastClock = 0
let lastPublish = 0
let dirty = false
let animation = 0
let linkURL = ""
let nativeActive = true
let offline = false
let ended = false
let suspendedForPartner = false
let earned: Keepsake | undefined
let localNetwork = false

function changePage(...children: Node[]): void {
  root.replaceChildren(...children)
  root.scrollTop = 0
}

function shellIcon(symbol: string, label: string, click: () => void): HTMLButtonElement {
  const item = button(symbol, click, "shell-icon")
  item.setAttribute("aria-label", label)
  return item
}

function page(title: string, back: () => void, content: HTMLElement): void {
  const bar = element("div", "main-bar")
  bar.append(shellIcon("‹", "Back", back), element("strong", "bar-title", title), element("span"))
  const main = element("section", "sheet")
  main.append(content)
  changePage(bar, main)
}

function pop(title: string, detail: string, ...actions: HTMLElement[]): void {
  root.inert = true
  root.setAttribute("aria-hidden", "true")
  const box = stack(question(title, detail), ...actions)
  box.classList.add("pop")
  box.setAttribute("role", "dialog")
  box.setAttribute("aria-modal", "true")
  box.setAttribute("aria-label", title)
  curtains.replaceChildren(box)
  curtains.hidden = false
  box.querySelector("button")?.focus({ preventScroll: true })
}

function uncover(): void {
  curtains.hidden = true
  curtains.replaceChildren()
  root.inert = false
  root.removeAttribute("aria-hidden")
}

function closeRoom(options?: { rejoining?: boolean }): void {
  const old = link
  link = null
  old?.close(options)
  ended = approved = linked = offline = remotePaused = paused = false
  if (!options?.rejoining) {
    guestPause = undefined
    covered = false
  }
  suspendedForPartner = false
  root.querySelector(".connection-note")?.remove()
  linkURL = ""
  lastReceived = sequence = 0
  if (!mounted) void keepScreenAwake()
}

function wantsScreenAwake(): boolean {
  return !!(mounted || link) && !hidden && !ended
}

async function keepScreenAwake(): Promise<void> {
  if (launch || !navigator.wakeLock) return
  if (!wantsScreenAwake()) {
    const previous = wakeLock
    wakeLock = undefined
    await previous?.release().catch(() => {})
    return
  }
  if (acquiringWakeLock || (wakeLock && !wakeLock.released)) return
  acquiringWakeLock = true
  try {
    const lock = await navigator.wakeLock.request("screen")
    if (!wantsScreenAwake()) await lock.release()
    else wakeLock = lock
  } catch { /* Power saving and insecure origins can prevent a screen lock. */ }
  finally { acquiringWakeLock = false }
}

// Some browsers require a recent tap. Request while joining, then retry on
// interaction if the OS released the lock or rejected a previous request.
document.addEventListener("click", () => {
  if (wantsScreenAwake() && (!wakeLock || wakeLock.released)) void keepScreenAwake()
})

function destroyScreen(): void {
  const last = mounted
  mounted = undefined
  last?.screen.destroy()
  void keepScreenAwake()
}

function stopGame(): void {
  cancelAnimationFrame(animation)
  destroyScreen()
  session = undefined
  earned = undefined
  lastFrame = lastClock = lastPublish = 0
  dirty = false
  paused = remotePaused = covered = suspendedForPartner = false
  guestPause = undefined
  ++epoch
}

function closeApp(): void {
  closeRoom()
  stopGame()
  uncover()
  if (launch) phone({ t: "dismiss" })
  else if (guest) {
    ended = true
    changePage(stack(picture("HighFive"), question("Room closed", "You can close this tab.")))
  } else library()
}

function haptic(style: "tap" | "success" | "miss"): void {
  if (launch) phone({ t: "haptic", style })
}

function library(): void {
  selected = ""
  const menu = element("section", "library")
  const heading = element("div", "library-heading")
  heading.append(picture("Logo", "wordmark", "Called It!"))
  const message = approved ? "Choose another game for both of you." :
    localFile ? "Share this screen, or pair two phones with the app or Wi-Fi launcher." :
    localServer ? "Choose a game, then invite your partner from this phone." : "Play together on one phone or two."
  heading.append(element("p", "detail", message))
  if (launch || link) heading.append(shellIcon("×", link ? "Close room" : "Close games", () => {
    if (!link) return closeApp()
    pop("Close this room?", "Your partner will need a new link to play again.",
      button("Close room", closeApp), button("Stay together", uncover, "minor"))
  }))
  const collections = element("div", "collections")
  const headings: { title: string; node: HTMLElement }[] = []
  for (const shelf of shelves) {
    const list = element("section", "game-list")
    const title = element("h2", "shelf-title")
    title.id = "shelf-" + headings.length
    title.tabIndex = -1
    title.append(element("span", "", shelf.title))
    list.setAttribute("aria-labelledby", title.id)
    list.append(title)
    for (const item of shelf.covers) {
      const game = games.get(item.id)
      if (!game || item.id === "classic" && !launch?.date) continue
      const featured = item.id === "room" || item.id === "show"
      const play = button("", () => choose(item.id), "game-cover " + item.color)
      const copy = stack(element("strong", "", game.title), element("span", "", item.detail))
      play.append(picture(item.art, "cover-art"), copy)
      if (featured) {
        play.classList.add("spotlight")
        copy.append(element("span", "cover-start", item.id === "room" ? "Visit" : "Play"))
      } else {
        if (item.id === "movie" || item.id === "classic") play.classList.add("cover-wide")
        const arrow = element("span", "arrow", "›")
        arrow.setAttribute("aria-hidden", "true")
        play.append(arrow)
      }
      list.append(play)
    }
    if (list.childElementCount === 1) continue
    headings.push({ title: shelf.title, node: title })
    collections.append(list)
  }
  headings.forEach(({ node }, index) => {
    const other = headings[(index + 1) % headings.length]
    const jump = button(other.title, () => {
      other.node.focus({ preventScroll: true })
      other.node.scrollIntoView({ block: "start" })
    }, "shelf-jump")
    jump.setAttribute("aria-controls", other.node.id)
    if (index === headings.length - 1) jump.classList.add("jump-up")
    node.after(jump)
  })
  menu.append(heading, collections)
  changePage(menu)
  updateConnectionNote()
}

function choose(id: string): void {
  const game = games.get(id)
  if (!game) return library()
  selected = id
  if (approved && link && !ended) return startGame()
  const cover = coverFor(id)
  const nameRow = element("div", "player-row")
  const fields = players.map((name, index) => {
    const label = element("label", "player-name")
    const field = element("input")
    field.placeholder = index ? "Player B" : "Player A"
    field.setAttribute("aria-label", field.placeholder + " nickname")
    field.autocomplete = "off"
    function trimToFit() {
      const limited = limitNickname(field.value)
      if (limited !== field.value) field.value = limited
    }
    field.addEventListener("compositionend", trimToFit)
    field.addEventListener("input", event => {
      if (!(event instanceof InputEvent && event.isComposing)) trimToFit()
    })
    field.enterKeyHint = index === 0 ? "next" : "done"
    field.addEventListener("keydown", event => {
      if (event.key !== "Enter" || event.isComposing) return
      if (index === 0) fields[1].focus()
      else field.blur()
    })
    if (name !== field.placeholder) field.value = name
    label.append(picture(index ? "Cat" : "Dog", "mini"), field)
    nameRow.append(label)
    return field
  })
  function remember() {
    players = fields.map((f, index) => nickname(f.value, index)) as Names
  }
  const hero = element("div", "feature " + cover.color)
  hero.append(picture(cover.art, "feature-art"), question(game.title, cover.detail))
  const controls = stack()
  controls.append(button("Share one phone", () => { remember(); startGame() }))
  if (!localFile) controls.append(button("Use our own phones", () => {
    remember()
    pairOptions(uncover)
  }, "outline"))
  const help = launch
    ? (launch.relay ? "Same Wi-Fi or an online invite. No second install." :
      "On the same Wi-Fi, your partner can scan a code. No second install.")
    : localFile ? "For two phones, open Play on Wi-Fi on your Mac or use the iPhone app." :
      localServer ? "Tap Use our own phones and show your partner the next QR code." :
      "Invite your partner with a link. No account or download."
  const body = stack(hero, element("p", "caption", "NICKNAMES · OPTIONAL · 18 CHARACTERS MAX"), nameRow, controls, element("p", "detail small", help))
  body.classList.add("mode-picker")
  page("How do you want to play?", launch && launch.selected === id ? closeApp : library, body)
}

function pairOptions(cancel: () => void): void {
  if (!launch) pair(false)
  else if (!launch.relay) pair(true)
  else pop("Where are you playing?", "Nearby uses your Wi-Fi. Online uses your configured room server.",
    button("Same Wi-Fi", () => pair(true)), button("Online", () => pair(false), "outline"),
    button("Cancel", cancel, "minor"))
}

function pair(nearby: boolean): void {
  advanceClock()
  const rejoining = !!session
  const cueTV = selected === "movie" && session?.backgroundClock?.()
  if (cueTV) {
    session?.pause?.("reinvite")
    refreshGame()
  }
  function createInvite(): void {
    advanceClock()
    if (selected === "movie") session?.pause?.("reinvite")
    uncover()
    closeRoom()
    localNetwork = nearby
    if (session) {
      paused = true
      lastClock = lastFrame = 0
      destroyScreen()
      ++epoch
    }
    page("Two phones", abort, stack(picture("DogPhone"), question("Setting up the room…", "Keep this screen open.")))
    try {
      link = nearby ? hostNearby(onLink) : hostOnline(launch?.relay ?? location.origin, onLink)
    } catch {
      connectionEnded("This server address didn’t work. Try another network or share a phone.")
    }
  }
  const safety = rejoining ?
    "Only invite the same partner. They’ll rejoin this round with its current score, nicknames and reveals." :
    "You approve your partner first. They can see both nicknames and, if you visit Our Place, your saved home."
  const cue = "Pause your other screens now. Match the saved time before restarting together."
  const create = button("Create invite", createInvite)
  if (approved && !ended) {
    // Keep the old seat and the mounted form until the host commits to a new
    // room. A returning partner can still reconnect and dismiss this prompt.
    const detail = cueTV ? cue + " " + safety : safety
    return pop("Replace this invite?", "Creating a new link will close the old one. " + detail,
      create, button("Back", refreshPause, "minor"))
  }
  uncover()
  const wifi = nearby || localServer
  const info = wifi ? "Use a trusted Wi-Fi network. Someone on this network could read game messages, including private picks." :
    "Your room server carries game messages, including private picks. Only play on a server you trust."
  const content = stack(picture("Letter"), question(wifi ? "Same Wi-Fi" : "Play online", info),
    create, element("p", "detail small", safety))
  if (cueTV) content.append(element("p", "detail small", cue))
  if (localServer) content.append(element("p", "detail small",
    "Keep the computer running. This phone runs the game. Keep this tab open and use a longer Auto-Lock if needed."))
  if (!wifi) content.append(element("p", "detail small", "For date games, start a voice or video call first. You’ll talk and show each other things as you play."))
  page("Two phones", abort, content)
}

function abort(): void {
  closeRoom()
  uncover()
  if (session) {
    paused = true
    return connectionEnded("Invitation cancelled. Your game is still on this phone.")
  }
  if (selected === "classic" && launch?.date) return closeApp()
  choose(selected)
}

function invitePage(): void {
  if (guest || !linkURL || approved) return
  const code = qrCode(linkURL, "Invitation QR code")
  const body = stack(question("Scan to join", "Your partner can use their phone’s camera or open the link in a browser."), code)
  const input = element("input", "room-link")
  input.type = "text"
  input.readOnly = true
  input.setAttribute("aria-label", "Invite link")
  input.value = linkURL
  input.addEventListener("focus", () => input.select())
  const copy = button("Copy link", async () => {
    if (launch) phone({ t: "copy", link: linkURL })
    else {
      try { await navigator.clipboard.writeText(linkURL) }
      catch {
        input.focus(); input.select()
        if (!document.execCommand("copy")) { copy.textContent = "Select and copy the link"; return }
      }
    }
    copy.textContent = "Copied"
  }, "minor")
  body.append(input)
  if (launch || navigator.share) {
    body.append(button("Send invite", () => {
      if (launch) phone({ t: "share", link: linkURL })
      else void navigator.share({ url: linkURL }).catch(() => input.select())
    }))
  }
  body.append(copy, element("p", "detail small", "Waiting for your partner. Keep this room open."))
  page(games.get(selected)?.title ?? "Invite", abort, body)
}

function welcome(): void {
  if (!invite) return
  const message = "Open a two-player room with the person who sent you the invite. No account needed."
  const buttonJoin = button("Join game", () => {
    if (link) return
    ended = false
    buttonJoin.disabled = true
    buttonJoin.textContent = "Connecting…"
    link = joinSocket(invite, onLink)
  })
  changePage(stack(picture("Logo", "wordmark", "Called It!"), picture("CatHello"),
    question("Your seat’s ready", message), buttonJoin,
    element("p", "detail small", localServer ? "Use the same trusted Wi-Fi as the host. Local traffic is unencrypted." :
      "Game messages travel through a temporary room server. For date games, start a call with your partner too."),
    element("p", "detail small", "Keep this tab open. If your screen locks during play, a longer Auto-Lock setting can help.")))
}

function retryJoining(): void {
  closeRoom({ rejoining: true })
  destroyScreen()
  epoch = -1
  uncover()
  welcome()
}

function guestWaiting(code?: string): void {
  destroyScreen()
  const box = stack(picture("CatPhone"),
    question(code ? "Check your code" : "Picking a game…",
      code ? "Tell your partner the four characters below so they know it’s you." : "Your partner is choosing what to play next."))
  if (code) box.append(element("strong", "pairing-code", code))
  box.append(button("Leave room", closeApp, "minor"))
  changePage(box)
}

function askToJoin(code: string): void {
  const card = stack(picture("HighFive"), question("Is this your partner?", "Check that the same four characters appear on both phones."),
    element("strong", "pairing-code", code),
    button("Let them in", () => {
      if (!linked || approved) return
      link?.approve(code)
    }), button("Cancel invite", abort, "minor"))
  page("Two phones", abort, card)
}

function recoveryActions(): HTMLButtonElement[] {
  return [
    button("Invite again", () => pair(localNetwork)),
    button("Continue on one phone", fallBack, "outline"),
  ]
}

function waitingForGuest(): boolean {
  return !!link && !guest && approved && !linked && !ended && !suspendedForPartner
}

function updateConnectionNote(): void {
  const current = root.querySelector(".connection-note")
  if (!waitingForGuest()) {
    current?.remove()
    return
  }
  if (current) return
  const note = element("aside", "connection-note")
  const state = element("span", "", "Waiting for your partner to reconnect")
  state.setAttribute("role", "status")
  note.append(state, ...recoveryActions())
  root.insertBefore(note, root.querySelector(".game-stage") ?? root.firstChild)
}

function connectionEnded(reason: string, title = "Room unavailable"): void {
  ended = true
  linked = false
  session?.partnerLeft?.()
  updateConnectionNote()
  if (mounted) freeze("disconnect")
  void keepScreenAwake()
  const actions = []
  if (!guest && (session || approved || !selected)) actions.push(...recoveryActions())
  else if (!guest) actions.push(button("Try again", abort))
  if (guest) actions.push(button("Try again", retryJoining))
  actions.push(button(guest ? "Leave room" : "Close room", closeApp, "minor"))
  pop(title, reason, ...actions)
}

function onLink(event: LinkEvent): void {
  if (ended) return
  switch (event.t) {
    case "ready":
      offline = false
      if (event.link) linkURL = event.link
      if (!approved && !guest) { uncover(); invitePage() }
      if (guest && !approved) {
        uncover()
        changePage(stack(picture("CatPhone"), question("Waiting for the host", "Keep this tab open while your partner reconnects."),
          button("Leave room", closeApp, "minor")))
      }
      break
    case "approved":
      if (guest || !linked || approved) return
      approved = true
      if (!session && !selected) {
        uncover()
        library()
        link?.send({ kind: "lobby" })
      } else if (!session) startGame()
      else {
        paused = selected !== "movie"
        refreshGame()
        refreshPause()
      }
      break
    case "peer":
      offline = false
      // A new guest socket can replace an old one without an intervening leave.
      if (!guest && approved && linked) session?.partnerLeft?.()
      linked = true
      sequence = lastReceived = 0
      if (guest) {
        // Keep this tab's current form behind the reconnect cover until the
        // host confirms whether the same game is still running.
        if (!approved || !mounted) {
          uncover()
          guestWaiting(event.code)
        }
      } else if (!approved) {
        uncover()
        askToJoin(event.code)
      } else {
        ++epoch
        // A replacement may arrive without a "left" event. Never uncover the
        // host's screen on the strength of a new socket alone.
        holdRemotePause()
        if (session) {
          advanceClock()
          // A replacement socket may arrive before the previous one closes.
          if (!suspendedForPartner && session.needsBothPhones?.()) freeze("disconnect")
          if (mounted) mounted.epoch = epoch
          suspendedForPartner = false
          refreshPause()
          refreshGame()
        }
        else { updateConnectionNote(); uncover(); link?.send({ kind: "lobby" }) }
      }
      break
    case "guestLeft":
      connectionEnded("Invite them back or keep playing together on this phone.", "Your partner left")
      break
    case "ended": connectionEnded(event.reason); break
    case "offline":
    case "left":
      linked = false
      offline = event.t === "offline"
      if (approved && !guest) {
        holdRemotePause()
        if (session?.needsBothPhones?.()) {
          suspendedForPartner = true
          freeze("disconnect")
        }
        if (session?.partnerLeft) {
          session.partnerLeft()
          refreshGame()
        }
        refreshPause()
      } else if (guest || offline) {
        freeze("disconnect")
        refreshPause()
      } else { uncover(); invitePage() }
      break
    case "data": {
      if (!linked || !event.data || typeof event.data !== "object") return
      const message = event.data as Packet
      if (guest) receiveProjection(message)
      else if (approved) receiveAction(message)
      break
    }
  }
}

function holdRemotePause(): void {
  if (!remotePaused) return
  remotePaused = false
  paused = true
}

function fallBack(): void {
  if (guest) return
  advanceClock()
  closeRoom()
  uncover()
  if (!session) return library()
  session.share?.()
  lastClock = lastFrame = 0
  ++epoch
  sequence = lastReceived = 0
  refreshGame()
}

function leave(): void {
  if (guest) {
    const alreadyStopped = paused || remotePaused || covered
    if (!alreadyStopped) freeze("leave")
    pop("Leave the room?", "Your partner can keep playing on one phone.",
      button("Leave room", closeApp), button("Keep playing", alreadyStopped ? refreshPause : resume, "minor"))
    return
  }
  const alreadyStopped = paused || remotePaused || covered
  if (!alreadyStopped) freeze("leave")
  const actions = [button("Pick another game", () => {
    stopGame()
    uncover()
    if (approved) link?.send({ kind: "lobby" })
    library()
  })]
  if (selected !== "room") actions.push(button("Visit Our Place", () => {
    selected = "room"
    startGame()
  }, "outline"))
  if (launch || link) actions.push(button(link ? "Close room" : "Back to Called It", closeApp, "outline"))
  actions.push(button("Keep playing", alreadyStopped ? refreshPause : resume, "minor"))
  const detail = selected === "room" ? "Your room stays on the host’s phone." :
    earned ? "This round will end. Your new " + earned + " is waiting in Our Place." :
    selected === "movie" ? "This will stop the shared clock and close your video." :
    "This round will end and private choices will be cleared."
  pop("Leave this game?", detail, ...actions)
  publish()
}

function freeze(reason: PauseReason = "manual"): void {
  if (reason !== "manual" && session?.backgroundClock?.() && !paused && !remotePaused) return
  if (guest && (reason === "manual" || reason === "hidden")) guestPause ??= reason
  if (paused) {
    if (reason === "disconnect") session?.pause?.(reason)
    return
  }
  advanceClock()
  paused = true
  mounted?.screen.suspend?.()
  session?.pause?.(reason)
  lastFrame = lastClock = 0
  if (guest && reason !== "disconnect") link?.send({ kind: "pause", reason, epoch })
}

function resume(): void {
  if (hidden) return
  if (paused) {
    paused = false
    guestPause = undefined
    lastFrame = lastClock = 0
    advanceClock()
    if (guest) link?.send({ kind: "resume", epoch })
  }
  covered = false
  refreshPause()
  refreshGame()
}

function refreshPause(): void {
  if (ended) return
  updateConnectionNote()
  if (link && !linked && !waitingForGuest() && (approved || guest || offline)) {
    const actions = []
    if (!guest && approved) actions.push(...recoveryActions())
    if (guest) actions.push(button("Try again", retryJoining))
    actions.push(button("Leave room", closeApp, "minor"))
    const detail = guest ? "Keep this tab open while your host reconnects." :
      "Keep the game open. Your partner can return in the same tab."
    pop("Reconnecting…", detail, ...actions)
    return
  }
  if (paused) {
    const detail = selected === "room" ? "Your place is just as you left it." :
      selected === "movie" ? "The clock has stopped. Check your screen when you’re ready." :
      ["crossing", "climb", "lights"].includes(selected) ? "Your spot is saved." : "Your picks are covered."
    pop("Game paused", detail, button("Resume game", resume),
      button("Leave game", leave, "minor"))
  } else if (remotePaused) {
    pop("Partner paused", "The game will continue when they’re back.", button("Leave game", leave, "minor"))
  } else if (covered) {
    pop("Your picks are covered", "Only this phone is covered. Your partner can keep playing.",
      button("Resume game", resume), button("Leave game", leave, "minor"))
  } else uncover()
}

function hideScreen(): void {
  // Shared secrets need a fresh pass screen. On separate phones, protect only the
  // player who left. Their partner can still look for a prop or lock in a guess.
  const arcade = selected === "crossing" || selected === "climb"
  const privateTurn = !arcade && !["room", "movie", "lights"].includes(selected)
  if (arcade || mounted?.screen.needsPauseOnHide?.() || (privateTurn && !approved)) {
    freeze("hidden")
    refreshPause()
    refreshGame()
  } else if (privateTurn) {
    covered = true
    refreshPause()
  }
}

function activeChanged(): void {
  const inactive = document.hidden || !nativeActive
  if (hidden === inactive) return
  hidden = inactive
  void keepScreenAwake()
  if (!mounted || ended) return
  if (hidden) hideScreen()
  if (!hidden) {
    advanceClock()
    if (dirty) refreshGame()
  }
}
installBridge((active) => { nativeActive = active; activeChanged() }, indicateSavingIssue)
document.addEventListener("visibilitychange", activeChanged)
// Two invitations on the same server differ only by their URL fragment.
// Mobile browsers may reuse the previous tab without running this script again.
window.addEventListener("hashchange", event => {
  if (launch) return
  const next = readInvite(new URL(event.newURL))
  if (!next || next.id === invite?.id) return
  if (ended || (!session && !linked)) location.reload()
  else if (window.confirm("Leave this game and open the new invitation?")) {
    closeRoom()
    location.reload()
  } else history.replaceState(null, "", event.oldURL)
})

const savedGames = new Set(["room", "lights", "climb"])

function readProgress(key: string): unknown {
  if (progress[key] === undefined && !launch && savedGames.has(key)) {
    try { progress[key] = JSON.parse(localStorage.getItem("called-it-" + key) ?? "null") }
    catch { /* Saving is optional. */ }
  }
  return progress[key]
}

function saveProgress(key: string, value: unknown): void {
  if (!savedGames.has(key)) return
  progress[key] = value
  if (launch) phone({ t: "save", game: key, value })
  else {
    try { localStorage.setItem("called-it-" + key, JSON.stringify(value)) }
    catch { indicateSavingIssue() }
  }
}

function celebrate(keepsake: Keepsake): void {
  const bar = root.querySelector(".main-bar .stack")
  if (!bar) return
  const label = keepsake[0].toUpperCase() + keepsake.slice(1)
  const note = element("div", "keepsake-notice", label + " unlocked in Our Place!")
  note.setAttribute("role", "status")
  note.prepend(picture("OurPlace", "keepsake-home"))
  bar.append(note)
  window.setTimeout(() => note.remove(), 3600)
}

function earn(keepsake: Keepsake): void {
  const home = withKeepsake(readProgress("room"), keepsake)
  if (!home) return
  saveProgress("room", home)
  earned = keepsake
  celebrate(keepsake)
  if (approved && linked) link?.send({ kind: "earned", epoch, keepsake })
}

function playFor(kind: Keepsake): void {
  const room = session
  // Let the room finish handling the acceptance before unmounting it. The
  // destination is a local game mapped to a prize, never a guest-supplied URL.
  queueMicrotask(() => {
    if (!room || session !== room || selected !== "room" || ended || paused || remotePaused ||
        approved && !linked || !keepsakeKinds.includes(kind)) return
    selected = keepsakeDetails[kind].id
    startGame()
  })
}

function startGame(): void {
  const game = games.get(selected)
  if (!game) return library()
  stopGame()
  ++run
  const storageKey = selected
  session = game.create({
    mode: approved ? "paired" : "shared", names: players,
    seed: crypto.getRandomValues(new Uint32Array(1))[0],
    saved: readProgress(storageKey),
    save: value => saveProgress(storageKey, value),
    earn,
    playFor: selected === "room" ? playFor : undefined,
  })
  uncover()
  refreshGame()
  if (approved && !linked) {
    suspendedForPartner = !!session.needsBothPhones?.()
    if (suspendedForPartner) freeze("disconnect")
    refreshPause()
  }
  if (hidden) hideScreen()
  if (session.tick) animation = requestAnimationFrame(frame)
}

function indicateSavingIssue(): void {
  const note = element("div", "save-warning", "Can’t save on this device. You can still play.")
  note.role = "alert"
  document.body.append(note)
  window.setTimeout(() => note.remove(), 4500)
}

function advanceClock(): boolean {
  if (!session?.tick || !session.backgroundClock || paused || remotePaused) return false
  const now = Date.now()
  // requestAnimationFrame can stop entirely while the phone is locked.
  const elapsed = lastClock ? Math.max(0, (now - lastClock) / 1000) : 0
  lastClock = now
  if (!session.tick(elapsed)) return false
  dirty = true
  return true
}

function frame(now: number): void {
  if (!session?.tick) return
  const away = hidden || (approved && !linked)
  if (paused || remotePaused || (away && !session.backgroundClock?.())) lastFrame = 0
  else {
    const delta = lastFrame ? Math.min(0.1, Math.max(0, (now - lastFrame) / 1000)) : 0
    lastFrame = now
    if (session.backgroundClock ? advanceClock() : session.tick(delta)) {
      paint(session.view(approved ? 0 : "shared"))
      dirty = true
    }
    if (dirty && now - lastPublish >= 32) publish()
  }
  animation = requestAnimationFrame(frame)
}

function publish(): void {
  dirty = false
  if (!approved || !linked || !session || guest) return
  lastPublish = performance.now()
  const card: Projection = {
    epoch, run, names: players, game: selected, title: games.get(selected)!.title,
    view: session.view(1),
  }
  link?.send({ kind: "state", ...card, paused, remotePaused })
}

function refreshGame(): void {
  if (!session) return
  paint(session.view(approved ? 0 : "shared"))
  publish()
}

function applyAction(seat: Seat, action: Action): void {
  const elapsed = advanceClock()
  if (session?.act(seat, action) || elapsed) refreshGame()
}

function sendAction(action: Action): void {
  if (paused || remotePaused || hidden || covered || ended) return
  if (guest) {
    if (linked) link?.send({ kind: "action", action, epoch, seq: ++sequence })
  } else applyAction(approved ? 0 : "shared", action)
}

function receiveAction(message: Packet): void {
  if (!session || message.epoch !== epoch) return
  if (message.kind === "pause" || message.kind === "resume") {
    if (message.reason === "leave" && !session.needsBothPhones?.()) return
    // Cancelling an exit that never stopped the clock must not reset its baseline.
    if (message.kind === "resume" && !remotePaused) return
    advanceClock()
    remotePaused = message.kind === "pause"
    lastClock = lastFrame = 0
    if (remotePaused) {
      session.pause?.(message.reason === "leave" || message.reason === "hidden" ? message.reason : "manual")
      mounted?.screen.suspend?.()
    } else advanceClock()
    refreshPause()
    refreshGame()
    return
  }
  if (paused || remotePaused || message.kind !== "action") return
  const { action, seq } = message
  if (typeof seq !== "number" || !Number.isSafeInteger(seq) || seq <= lastReceived ||
      !action || typeof action !== "object" || typeof (action as Action).type !== "string") return
  lastReceived = seq
  applyAction(1, action as Action)
}

function receiveProjection(message: Packet): void {
  if (message.kind === "earned" && approved && message.epoch === epoch) {
    const keepsake = keepsakeKinds.find(item => item === message.keepsake)
    if (keepsake) celebrate(keepsake)
    return
  }
  if (message.kind === "lobby") {
    approved = true
    paused = remotePaused = covered = false
    guestPause = undefined
    uncover()
    guestWaiting()
    return
  }
  if (message.kind !== "state" || typeof message.game !== "string" ||
      typeof message.epoch !== "number" || typeof message.run !== "number" || !games.has(message.game) ||
      !Array.isArray(message.names) || message.names.length !== 2 ||
      !message.names.every(name => typeof name === "string" && name.length <= 128)) return
  approved = true
  const nextEpoch = message.epoch !== epoch
  const sameGame = message.run === run && message.game === selected
  run = message.run
  epoch = message.epoch
  selected = message.game
  players = message.names as Names
  const previous = remotePaused
  remotePaused = message.paused === true
  if (nextEpoch) {
    if (!sameGame) {
      guestPause = undefined
      covered = false
    } else if (mounted) mounted.epoch = epoch
    paused = !!guestPause || message.remotePaused === true
    if (guestPause) link?.send({ kind: "pause", reason: guestPause, epoch })
  }
  if (nextEpoch || previous !== remotePaused) refreshPause()
  paint(message.view, typeof message.title === "string" ? message.title : undefined)
  if (hidden && (nextEpoch || previous !== remotePaused || curtains.hidden)) hideScreen()
}

function paint(view: unknown, title?: string): void {
  const game = games.get(selected)!
  const seat = guest ? 1 : approved ? 0 : "shared"
  if (!mounted || mounted.game !== selected || mounted.epoch !== epoch || mounted.seat !== seat) {
    destroyScreen()
    const bar = element("header", "main-bar")
    const titleBox = stack(element("strong", "bar-title", title || game.title))
    if (seat !== "shared") titleBox.append(element("span", "bar-player", "Playing as " + players[seat]))
    bar.append(shellIcon("‹", "Leave game", leave), titleBox, shellIcon("Ⅱ", "Pause and hide", () => {
      freeze()
      refreshPause()
      publish()
    }))
    const stage = element("div", "game-stage")
    changePage(bar, stage)
    const screen: GameScreen<unknown> = game.mount(stage, {
      seat, names: players, haptic, leave, movieFiles,
      send(action) { if (mounted?.screen === screen) sendAction(action) },
    })
    mounted = { game: selected, epoch, screen, seat }
    void keepScreenAwake()
  }
  mounted.screen.update(view)
}

if (invite) welcome()
else if (localServer && location.hash === "#wifi") {
  changePage(wifiSetup(() => {
    history.replaceState(null, "", "/")
    library()
  }))
}
else if (selected === "classic" && launch?.date) pairOptions(closeApp)
else if (selected && games.has(selected)) choose(selected)
else library()
