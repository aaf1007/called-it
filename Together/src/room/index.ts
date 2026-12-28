import "./room.css"
import type { Action, GameDefinition, GameScreen, Player, ScreenContext } from "../game.ts"
import { button, element } from "../ui.ts"
import { keepsakeFrame } from "./cottage.ts"
import { box, cream, gold, ink, line, oval, star, svg } from "./draw.ts"
import { bunny, portrait, toy } from "./friends.ts"
import { lightArt, outfitArt, reaction, swatch, tabArt, tabs, type Tab } from "./icons.ts"
import { keepsakeArt, keepsakeDetails } from "./keepsakes.ts"
import { createScene } from "./scene.ts"
import {
  canCare, coats, createRoom, hatCost, hats, isFurniture, keepsakeKinds, moods, petName, readView,
  reward, stage, stages, styles, tasks, tops, trickCue, trickLength, tricks, type Category, type RoomView,
} from "./state.ts"
import { trickIcon } from "./tricks.ts"

function icon(art: string): HTMLElement {
  const holder = element("span", "op-icon")
  holder.innerHTML = art
  return holder
}

function choice(label: string, art: string, onClick: () => void, selected?: boolean): HTMLButtonElement {
  const control = button("", onClick, "op-choice")
  control.append(icon(art), element("span", "op-label", label))
  if (selected !== undefined) control.setAttribute("aria-pressed", String(selected))
  return control
}

function symbol(label: string, art: string, onClick: () => void): HTMLButtonElement {
  const control = button("", onClick, "op-symbol")
  control.setAttribute("aria-label", label)
  control.append(icon(art))
  return control
}

function toggle(label: string, active: boolean, onClick: () => void): HTMLButtonElement {
  const control = button(label, onClick, "op-toggle")
  control.setAttribute("aria-pressed", String(active))
  return control
}

function mountRoom(root: HTMLElement, context: ScreenContext): GameScreen<RoomView> {
  const room = element("div", "our-place")
  const game = element("div", "op-game")
  const stageBox = element("div", "op-stage")
  const drawing = element("div", "op-drawing")
  const bar = element("div", "op-toolbar")
  const toast = element("div", "op-toast")
  toast.setAttribute("role", "status")
  toast.hidden = true
  const decorTip = element("div", "op-decor-tip")
  decorTip.setAttribute("role", "status")
  decorTip.hidden = true
  const petTag = button("", () => chooseTab("Pet"), "op-pet-tag")
  const tray = element("div", "op-tray")
  const tools = element("div", "op-tools")
  const options = element("div", "op-options")
  const cueText = element("div", "op-cue")
  cueText.id = "op-trick-cue"
  cueText.setAttribute("role", "status")
  cueText.setAttribute("aria-atomic", "true")
  const steps = element("div", "op-steps")
  const nav = element("div", "op-nav")
  const cover = element("div", "op-cover")
  const invitation = element("div", "op-cover op-invitation")
  cover.hidden = invitation.hidden = true
  let tab: Tab = "React"
  let category: Category = "Sofa"
  let garment: "top" | "hat" = "top"
  let coat = 0
  let practicing = false
  let view: RoomView
  let toastTimer: number | undefined
  let updateCollection: (() => void) | undefined
  let beforeInvite: HTMLElement | undefined
  let destroyed = false

  function feedback(message: string): void {
    toast.textContent = message
    toast.hidden = false
    clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => { toast.hidden = true }, 2100)
  }

  function send(action: Action): void {
    if (destroyed) return
    context.haptic(action.type === "hug" || action.type === "adopt" ? "success" : "tap")
    // Both players can act on the same picture before either sees the other phone's update.
    if (action.type === "hug") return context.send({ type: "hug", hugging: !view.hugging })
    if (action.type === "light") return context.send({ type: "light", night: !view.night })
    context.send(action)
  }

  const scene = createScene(drawing, {
    send,
    decorating: () => tab === "Decor" ? category : null,
    select(item) { category = item; controls() },
    visitPet: () => chooseTab("Pet"),
    visitKeepsakes: keepsakeDialog,
  })
  stageBox.append(drawing, bar, petTag, decorTip, toast)
  tray.append(tools, options, nav)
  game.append(stageBox, tray)
  room.append(game, cover, invitation)
  root.replaceChildren(room)

  function chooseTab(next: Tab): void {
    toast.hidden = true
    practicing = false
    tab = next
    context.haptic("tap")
    controls()
  }

  for (const label of tabs) {
    const control = choice(label, tabArt(label), () => chooseTab(label))
    control.dataset.tab = label
    nav.append(control)
  }
  const keepsakes = choice("Keepsakes", "", keepsakeDialog)
  keepsakes.classList.add("op-keepsakes")
  keepsakes.setAttribute("aria-label", "Keepsakes")
  keepsakes.setAttribute("aria-haspopup", "dialog")
  nav.append(keepsakes)

  function toolbar(): void {
    const duo = element("div", "op-duo")
    for (const id of [0, 1] as const) {
      const shared = context.seat === "shared"
      const name = context.names[id]
      const selected = view.player === id
      const face = icon(svg("-57 -48 114 87", portrait(id, "happy")))
      const title = element("bdi", "op-name", name)
      const person = shared
        ? button("", () => send({ type: "switch", player: id }), "op-person")
        : element("span", "op-person")
      person.append(face, title)
      person.classList.toggle("op-selected", selected)
      if (shared) {
        person.setAttribute("aria-pressed", String(selected))
        person.setAttribute("aria-label", "Play as " + name)
      }
      duo.append(person)
    }
    const lights = symbol(view.night ? "Switch to sunset" : "Switch to moonlight", lightArt(view.night), () => send({ type: "light" }))
    const menu = symbol("Room options", svg("-16 -16 32 32",
      [-10, 0, 10].map(x => oval(x, 0, 2.9, 2.9, ink)).join("")), settings)
    bar.replaceChildren(duo, lights, menu)
  }

  function reactions(by: Player): void {
    const names = ["Hug", "Love", "Sulk", "Silly", "Nap", "Dance"]
    const hint = view.hugging ? "Tap Hug again to let go" : "Tap the floor to walk or your partner to hug"
    tools.append(element("span", "op-hint", hint))
    moods.forEach((mood, i) => {
      const active = i === 0 ? view.hugging : !view.hugging && view.moods[by] === mood
      options.append(choice(names[i], reaction(by, mood), () => {
        if (i === 0) send({ type: "hug" })
        else send({ type: "mood", mood: active ? "happy" : mood })
      }, active))
    })
  }

  function wardrobe(by: Player): void {
    const outfit = view.players[by]
    const other = view.players[1 - by]
    const matched = outfit.top === other.top && outfit.hat === other.hat
    const match = button(matched ? "Matching!" : "Match us", () => send({ type: "match" }), "op-action")
    match.disabled = matched
    tools.append(
      toggle("Tops", garment === "top", () => { garment = "top"; controls() }),
      toggle("Hats", garment === "hat", () => { garment = "hat"; controls() }),
      match,
    )
    const part = garment
    const designs = part === "top" ? tops : hats
    designs.forEach((name, style) => {
      const cost = part === "hat" ? hatCost(style) : 0
      const locked = cost > (view.pet?.hearts ?? 0)
      const tile = choice(locked ? cost + " ♥" : name, outfitArt(part, style), () => {
        if (locked) return feedback("Earn " + cost + " hearts with your pet to unlock " + name)
        send({ type: "wear", part, style })
      }, style === outfit[part])
      if (locked) {
        tile.classList.add("op-locked")
        tile.setAttribute("aria-label", name + " unlocks at " + cost + " hearts")
      }
      options.append(tile)
    })
  }

  function decorate(): void {
    const selected = category
    const visible = selected !== "Rug" || view.decor.Rug !== 3
    const tip = isFurniture(selected) && visible ? "Drag the " + selected.toLowerCase() + " or tap to place it" :
      visible ? "Choose a colour below" : "Choose a rug to place it"
    decorTip.textContent = tip
    drawing.setAttribute("aria-label", "Decorating. " + tip + ". Use arrow keys to move furniture.")
    for (const item of Object.keys(styles) as Category[]) {
      tools.append(toggle(item, item === selected, () => {
        category = item
        controls()
      }))
    }
    styles[selected].forEach((label, style) =>
      options.append(choice(label, swatch(selected, style), () =>
        send({ type: "decorate", item: selected, style }), view.decor[selected] === style)))
  }

  function focusTrick(): void {
    tray.querySelector<HTMLButtonElement>(".op-help, .op-options button:enabled")?.focus({ preventScroll: true })
  }

  function toggleTricks(): void {
    context.haptic("tap")
    toast.hidden = true
    practicing = !practicing
    controls()
    if (practicing) focusTrick()
    else tools.querySelector<HTMLButtonElement>(".op-tricks")?.focus({ preventScroll: true })
  }

  function showTurn(): void {
    const { pet, routine } = view
    if (!pet) return
    const cue = trickCue(routine)
    const player = cue?.player ?? view.player
    const waiting = context.seat !== "shared" && context.seat !== player
    const turn = routine?.turn ?? 0
    const count = cue && routine ? routine.moves.length : 0
    const size = cue && routine ? routine.size : trickLength(pet)
    const restore = options.contains(document.activeElement) || steps.contains(document.activeElement)
    const instruction = cue?.copy ? "Copy " + cue.copy : "Pick a move"
    const who = element("strong", "op-who")
    if (context.seat === player) who.textContent = cue ? "Your turn" : "You can start"
    else who.append(element("bdi", "op-name", context.names[player]), "’s turn")
    const prompt = element("span", "op-prompt")
    prompt.append(who, element("span", "op-next", instruction + " · " + (count + 1) + "/" + size))
    cueText.replaceChildren(icon(svg("-57 -48 114 87", portrait(player, "happy"))), prompt)
    steps.replaceChildren()
    if (waiting) {
      const help = button("Bunny helps", () => send({ type: "bunnyHelp", turn }), "op-help")
      help.setAttribute("aria-describedby", cueText.id)
      steps.append(help)
    } else {
      for (let i = 0; i < size; i++) {
        const color = i < count ? "#7cc7a5" : i === count ? gold : "#ecdecc"
        const paw = oval(0, 2, 6, 4.8, color, ink, 1.4) + oval(-6, -4, 2, 2.7, ink) +
          oval(0, -6, 2, 2.7, ink) + oval(6, -4, 2, 2.7, ink)
        steps.append(icon(svg("-10 -10 20 20", paw + (i < count ? line("M-3 2L-1 4L3 0", ink, 1.7) : ""))))
      }
    }
    // Capture this turn in each handler so a delayed tap can never choose the following move.
    options.replaceChildren(...tricks.map(move => {
      const action = choice(move, trickIcon(pet, move), () => send({ type: "trick", turn, move }))
      action.disabled = waiting || (!!cue?.copy && cue.copy !== move)
      action.classList.toggle("op-copy", cue?.copy === move)
      action.setAttribute("aria-describedby", cueText.id)
      return action
    }))
    if (restore) focusTrick()
  }

  function nursery(by: Player): void {
    const pet = view.pet
    if (!pet) {
      tools.append(element("span", "op-hint", "Choose a sprout bunny"),
        button("Adopt", nameDialog, "op-action"))
      coats.forEach((label, i) => options.append(choice(label, svg("-40 -63 80 67", bunny(i, 0)), () => {
        coat = i
        controls()
      }, coat === i)))
      return
    }
    if (practicing) {
      const back = button("Care", toggleTricks, "op-care")
      back.prepend(icon(svg("-7 -10 14 20", line("M4 -7L-3 0L4 7", ink, 3))))
      tools.append(back, cueText, steps)
      showTurn()
      return
    }
    const level = stage(pet.hearts)
    const next = stages[level + 1]
    const name = button("", nameDialog, "op-rename")
    name.append(element("bdi", "op-name", pet.name), icon(svg("-12 -12 24 24", line("M-7 7L6 -6M-4 9L9 -4M5 -8L10 -3M-9 10L-7 6L-4 9Z", ink, 2.5))))
    name.setAttribute("aria-label", "Rename " + pet.name)
    const meter = element("span", "op-meter", stages[level].title + "  ·  " + pet.hearts + (next ? " / " + next.hearts : "") + " ♥")
    meter.title = next ? next.hearts + " hearts to grow and unlock a new hat" : "Fully grown"
    const practice = button("Tricks", toggleTricks, "op-tricks")
    practice.prepend(icon(svg("-13 -13 26 26", star(-3, 2, 1.06, ink) + star(7, -6, .58, ink))))
    tools.append(name, meter, practice)
    tasks.forEach((task, i) => {
      const action = choice(["Feed", "Play", "Pat"][i], svg("-21 -21 42 42", toy(task)), () => send({ type: "care", task }))
      action.disabled = !canCare(pet, by, task)
      if (!action.disabled) action.append(element("span", "op-earned", "+" + reward(pet, by) + " ♥"))
      options.append(action)
    })
  }

  // Keep a touch in progress when an unrelated partner update arrives.
  function changedControls(before: RoomView | undefined): boolean {
    if (!before || before.player !== view.player || tab !== tray.dataset.active) return true
    switch (tab) {
      case "React": return before.hugging !== view.hugging || before.moods[view.player] !== view.moods[view.player]
      case "Dress": return before.pet?.hearts !== view.pet?.hearts ||
        before.players.some((p, id) => p.top !== view.players[id].top || p.hat !== view.players[id].hat)
      case "Decor": return before.decor[category] !== view.decor[category]
      case "Pet": return before.pet?.hearts !== view.pet?.hearts || before.pet?.name !== view.pet?.name ||
        before.pet?.last?.task !== view.pet?.last?.task || before.pet?.last?.by !== view.pet?.last?.by
    }
  }

  function controls(): void {
    scene.markSelection()
    decorTip.hidden = tab !== "Decor"
    drawing.setAttribute("aria-label", "Our room. Tap the floor or use arrow keys to walk. Tap your partner for a hug.")
    tools.replaceChildren()
    options.replaceChildren()
    tray.dataset.active = tab
    tray.classList.toggle("op-practicing", practicing)
    for (const child of nav.querySelectorAll("[data-tab]")) {
      child.setAttribute("aria-pressed", String(child.getAttribute("data-tab") === tab))
    }
    switch (tab) {
      case "React": reactions(view.player); break
      case "Dress": wardrobe(view.player); break
      case "Decor": decorate(); break
      case "Pet": nursery(view.player); break
    }
  }

  function closeDialog(): void {
    cover.hidden = true
    cover.replaceChildren()
    game.inert = false
    if (updateCollection) {
      updateCollection = undefined
      keepsakes.focus({ preventScroll: true })
    }
    if (view.invitations?.pending) showInvitation()
  }

  function dialog(title: string, layer = cover): HTMLDivElement {
    const box = element("div", "op-dialog")
    box.setAttribute("role", "dialog")
    box.setAttribute("aria-modal", "true")
    box.setAttribute("aria-label", title)
    box.append(element("strong", "op-heading", title))
    layer.replaceChildren(box)
    layer.hidden = false
    game.inert = true
    return box
  }

  function showInvitation(): void {
    const { pending, turn } = view.invitations ?? {}
    // Keep the input, its selection and the keyboard in place until the name is saved or cancelled.
    const notice = cover.querySelector(".op-name-invite")
    if (notice) {
      notice.textContent = pending ? "Invited to play " + keepsakeDetails[pending.kind].game +
        ". Finish naming your bunny to reply." : ""
      return
    }
    if (!pending) {
      if (invitation.hidden) return
      invitation.hidden = true
      invitation.replaceChildren()
      cover.inert = false
      game.inert = !cover.hidden
      beforeInvite?.focus({ preventScroll: true })
      beforeInvite = undefined
      return
    }
    if (invitation.hidden && document.activeElement instanceof HTMLElement) beforeInvite = document.activeElement
    cover.inert = true
    const { by, kind } = pending
    const { name, game: title, hint } = keepsakeDetails[kind]
    const sender = context.seat === by
    const prompt = dialog(sender ? "Invitation sent" : "Play for the " + name + "?", invitation)
    const message = element("p", "op-explain")
    message.id = "op-invitation-message"
    prompt.setAttribute("aria-describedby", message.id)
    if (context.seat === "shared") message.textContent = hint
    else {
      const partner = element("bdi", "", context.names[1 - context.seat])
      if (sender) message.append("Waiting for ", partner, " to join you in ", title, ".")
      else message.append(partner, " invited you to play ", title, ".")
    }
    prompt.prepend(icon(svg("-32 -27 64 54", keepsakeArt(kind) + star(-25, -12, .64) + star(24, 12, .55))))
    prompt.append(message)
    if (!sender) prompt.append(button("Start " + title, () => send({ type: "acceptInvite", kind, turn }), "op-action"))
    const stay = button(sender ? "Cancel invitation" : "Stay here", () =>
      send({ type: sender ? "cancelInvite" : "declineInvite", kind, turn }), "op-cancel")
    prompt.append(stay)
    stay.focus({ preventScroll: true })
  }

  function keepsakeDialog(): void {
    context.haptic("tap")
    const album = dialog("Our keepsakes")
    cover.dataset.kind = "keepsakes"
    album.classList.add("op-collection")
    const summary = element("span", "op-tally")
    summary.setAttribute("role", "status")
    const grid = element("div", "op-keepsake-grid")
    grid.setAttribute("role", "group")
    grid.setAttribute("aria-label", "Display a keepsake or play together to earn one")
    grid.tabIndex = 0
    const lock = line("M-4 0V-3A4 4 0 0 1 4 -3V0", ink, 2.4) + box(-6, -1, 12, 9, 2, ink) + oval(0, 3, 1.2, 1.8, cream)
    const check = oval(0, 0, 10, 10, ink) + line("M-5 0L-1 4L5 -4", cream, 2.5)
    const tiles = keepsakeKinds.map(kind => {
      const { name, hint } = keepsakeDetails[kind]
      const tile = button("", () => {
        if (view.keepsakes.includes(kind)) {
          if (kind !== view.displayed) send({ type: "display", kind })
        } else if (view.invitations && !view.invitations.pending) {
          send({ type: "invite", kind, turn: view.invitations.turn })
        }
      }, "op-keepsake")
      const title = element("strong")
      const description = element("span", "op-unlock", hint)
      description.id = "op-unlock-" + kind
      tile.setAttribute("aria-describedby", description.id)
      const badge = element("span", "op-badge")
      badge.innerHTML = svg("-10 -10 20 20", lock) + svg("-10 -10 20 20", check)
      tile.append(icon(svg("-24 -24 48 48", keepsakeArt(kind))), title, description, badge)
      grid.append(tile)
      return { tile, title, name, kind }
    })
    // Refresh the shared choice in place so a partner's tap keeps this phone's focus and scroll.
    updateCollection = () => {
      const current = view.displayed
      const count = view.keepsakes.length
      const status = current ? keepsakeDetails[current].name + " on display" :
        count ? "Choose one to display" : "Play to fill the frame"
      summary.textContent = count + " of " + tiles.length + " earned · " + status
      for (const { tile, title, name, kind } of tiles) {
        const earned = view.keepsakes.includes(kind)
        const label = (earned ? "Display " : "Play for ") + name
        tile.disabled = !earned && !view.invitations
        tile.classList.toggle("op-play-for", !earned)
        tile.setAttribute("aria-label", label)
        if (earned) tile.setAttribute("aria-pressed", String(current === kind))
        else tile.removeAttribute("aria-pressed")
        title.textContent = current === kind ? name : label
      }
    }
    updateCollection()
    const done = button("Back to our room", closeDialog, "op-action")
    album.append(summary, grid, done)
    done.focus({ preventScroll: true })
  }

  function nameDialog(): void {
    const pet = view.pet
    const box = dialog(pet ? "A new nickname" : "Name your bunny")
    cover.dataset.kind = "name"
    const invitationNotice = element("span", "op-name-invite")
    invitationNotice.setAttribute("role", "status")
    const illustration = icon(svg("-39 -84 78 88", bunny(pet?.coat ?? coat, pet?.hearts ?? 0)))
    const input = element("input")
    input.setAttribute("aria-label", "Pet name")
    input.maxLength = 32
    input.autocomplete = "off"
    input.value = pet?.name ?? ["Pip", "Posy", "Bean"][coat]
    const hint = element("span", "op-explain", "Use a nickname. It’s saved on the host’s phone.")
    hint.setAttribute("role", "status")
    function confirm(): void {
      const name = petName(input.value)
      if (!name) {
        hint.textContent = "Start with a letter and use up to 16 letters, numbers, spaces, hyphens or apostrophes."
        input.focus()
        return
      }
      closeDialog()
      if (!pet) send({ type: "adopt", name, coat })
      else if (name !== pet.name) send({ type: "rename", name })
    }
    input.addEventListener("keydown", event => { if (event.key === "Enter" && !event.isComposing) confirm() })
    box.append(invitationNotice, illustration, input, hint, button(pet ? "Save name" : "Bring home", confirm, "op-action"),
      button("Cancel", closeDialog, "op-cancel"))
    input.focus({ preventScroll: true })
    input.select()
  }

  function settings(): void {
    const box = dialog("Our Place")
    cover.dataset.kind = "help"
    const help = [
      context.seat === "shared" ? "Tap a name to switch players. Drag your character or tap the floor to walk." :
        "Drag your character or tap the floor to walk. Tap your partner for a hug.",
      "In Decor, drag furniture around. Tap the window to change the light when you’re done.",
      "Take turns caring for your bunny for double hearts. Earn 6 hearts for a flower and 18 for a crown in Hats.",
      "In Pet → Tricks, pick a move each, then copy each other. Care and keepsakes change the finale.",
    ]
    for (const text of help) box.append(element("p", "op-explain", text))
    const done = button("Back to our room", closeDialog, "op-action")
    box.append(done)
    if (context.seat !== 1) box.append(button("Reset room…", () => {
      const prompt = dialog("Start over?")
      const cancel = button("Keep our place", closeDialog, "op-cancel")
      prompt.append(element("p", "op-explain", "This clears your decorations, outfits, pet progress and keepsakes for both of you."),
        button("Reset room", () => {
          closeDialog()
          tab = "React"
          garment = "top"
          category = "Sofa"
          coat = 0
          toast.hidden = true
          send({ type: "reset", confirm: true })
        }, "op-action"), cancel)
      cancel.focus({ preventScroll: true })
    }, "op-cancel"))
    done.focus({ preventScroll: true })
  }

  cover.addEventListener("keydown", event => { if (event.key === "Escape") closeDialog() })
  cover.addEventListener("click", event => { if (event.target === cover) closeDialog() })
  invitation.addEventListener("keydown", event => {
    if (event.key === "Escape") invitation.querySelector<HTMLButtonElement>(".op-cancel")?.click()
  })

  return {
    update(raw) {
      if (destroyed) return
      const previous = view
      view = readView(raw)
      if (!previous || previous.player !== view.player || previous.night !== view.night) toolbar()
      const displayChanged = !previous || previous.displayed !== view.displayed
      if (displayChanged) {
        keepsakes.querySelector(".op-icon")!.innerHTML = svg("-36 -33 72 69", keepsakeFrame(view.displayed))
      }
      if (updateCollection && (displayChanged || !!previous.invitations !== !!view.invitations ||
        previous.keepsakes.length !== view.keepsakes.length ||
        previous.keepsakes.some(kind => !view.keepsakes.includes(kind)))) {
        updateCollection()
      }
      scene.update(view)
      const pet = view.pet
      if (previous && previous.pet?.name !== pet?.name && cover.dataset.kind === "name" && !cover.hidden) closeDialog()
      if (previous?.invitations?.turn !== view.invitations?.turn) showInvitation()
      if (previous && pet && !previous.pet) feedback("Welcome home, " + pet.name + "!")
      if (pet && previous?.pet && pet.hearts > previous.pet.hearts) {
        const level = stage(pet.hearts)
        const points = pet.hearts - previous.pet.hearts
        feedback(level !== stage(previous.pet.hearts)
          ? pet.name + " grew! " + hats[level + 3] + " unlocked"
          : points > 1 ? "Teamwork! +2 ♥" : "Take turns for double hearts!")
      }
      petTag.textContent = pet?.name ?? "Adopt me!"
      petTag.setAttribute("aria-label", pet ? "Care for " + pet.name : "Meet your pet")
      if (!pet) practicing = false
      const routine = view.routine
      const turnChanged = previous && routine?.turn !== previous.routine?.turn
      const cue = trickCue(routine)
      const invited = cue && (context.seat === "shared" || cue.player === context.seat)
      tray.classList.toggle("op-invited", !!invited)
      if (turnChanged && routine?.moves.length && pet) {
        if (!cue) {
          context.haptic("success")
          feedback(routine.duet ? "Bunny duet!" : "Bravo, " + pet.name + "!")
        } else if (invited && !practicing) feedback("Your turn! Pet → Tricks")
        else toast.hidden = true
      }
      if (changedControls(previous)) controls()
      else if (practicing && turnChanged) showTurn()
    },
    destroy() {
      destroyed = true
      clearTimeout(toastTimer)
      scene.destroy()
      room.remove()
    },
  }
}

export const roomGames: GameDefinition<RoomView>[] = [
  { id: "room", title: "Our Place", create: createRoom, mount: mountRoom },
]
