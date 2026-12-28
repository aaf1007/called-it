import { other, type Client, type Mounted } from "../core.ts"
import type { IdeaId } from "./ideas.ts"
import type { Entry, View } from "./server.ts"
import { jarScreen, pickerNote, planScreen, roundScreen, type Picker } from "./screens.ts"
import { inputValue, instant, suggestions } from "./time.ts"
import "./dates.css"

export function mount(root: HTMLElement, client: Client<View>): Mounted {
  const container = document.createElement("div")
  container.className = "sn-dates"
  root.replaceChildren(container)
  let seat = client.current.seat
  let round = client.current.view.round
  let page = 0
  let jar = client.detail === "jar"
  const entries = client.current.view.jar
  const initial =
    !client.detail && client.current.mode === "local"
      ? entries.find((item) => item.offer?.by === other(seat))
      : entries.find((item) => item.id === client.detail || "date-" + item.id === client.detail)
  let detail: IdeaId | null = initial?.id ?? null
  let picker: Picker | null = null
  let mission: number | null = null
  let busy = false
  let destroyed = false
  let last = ""
  const drafts = new Map<IdeaId, string>()
  const selected = () => client.current.view.jar.find((plan) => plan.id === detail)

  function navigate(): void {
    last = ""
    root.scrollTop = 0
    update()
  }

  function choose(plan: Entry): void {
    const slots = suggestions(client.now(), plan)
    picker = { id: plan.id, version: plan.version, slots, value: drafts.get(plan.id) ?? inputValue(slots[0]) }
    navigate()
  }

  function refreshPicker(plan: Entry): void {
    if (!picker) return
    const changed = plan.version !== picker.version
    const status = container.querySelector<HTMLElement>(".change")!
    status.hidden = !changed
    const submit = container.querySelector<HTMLButtonElement>('[data-date-action="suggest"]')!
    if (changed) {
      status.textContent = "The plan changed. Your choice is saved while you check the new time."
      submit.textContent = "Review updated plan"
    } else {
      container.querySelector<HTMLElement>(".picker-note")!.innerHTML = pickerNote(client.current, plan)
    }
    for (const slot of container.querySelectorAll<HTMLButtonElement>("[data-time]")) {
      slot.setAttribute("aria-pressed", String(inputValue(Number(slot.dataset.time)) === picker.value))
    }
  }

  function update(): void {
    if (destroyed) return
    const s = client.current
    if (seat !== s.seat) {
      seat = s.seat
      detail = s.view.jar.find((plan) => plan.offer?.by === other(seat))?.id ?? null
      picker = null
      mission = null
      drafts.clear()
      page = 0
      jar = false
      root.scrollTop = 0
    }
    if (round !== s.view.round) {
      round = s.view.round
      page = 0
    }
    const plan = selected()
    if (!plan?.mission || mission !== (plan.time ?? plan.past)) mission = null
    // Never replace the native date editor underneath a keyboard or calendar.
    if (picker && plan && container.querySelector("input")) {
      refreshPicker(plan)
      return
    }
    const signature = JSON.stringify([seat, s.names, s.looks, s.characters, s.mode, plan ?? s.view, mission, page, jar])
    if (last === signature) return
    last = signature
    const top = root.scrollTop
    container.innerHTML = plan
      ? planScreen(s, plan, picker, mission !== null, client.now())
      : jar
        ? jarScreen(s)
        : roundScreen(s, page)
    root.scrollTop = top
  }

  function hideMission(): void {
    if (mission === null) return
    mission = null
    update()
  }

  function setTime(value: string): void {
    if (!picker) return
    picker.value = value
    drafts.set(picker.id, value)
    const plan = selected()
    if (plan) refreshPicker(plan)
  }

  async function send(action: unknown): Promise<boolean> {
    const from = seat
    busy = true
    try {
      const ok = await client.send(action)
      return ok && !destroyed && from === client.current.seat
    } finally {
      busy = false
    }
  }

  async function click(event: MouseEvent): Promise<void> {
    const button =
      event.target instanceof Element ? event.target.closest<HTMLButtonElement>("[data-date-action]") : null
    if (!button || button.disabled || busy) return
    const action = button.dataset.dateAction
    const { view, mode } = client.current
    const { matches, ballot } = view
    const plan = selected()
    switch (action) {
      case "handoff":
        if (mode === "local") {
          hideMission()
          client.handoff()
        }
        return
      case "like":
      case "pass":
      case "previous":
      case "review": {
        if (!ballot) return
        const base = { round: view.round, revision: ballot.revision }
        const move =
          action === "like" || action === "pass" ? { type: "vote", yes: action === "like" } : { type: action }
        if (await send({ ...base, ...move })) {
          if (client.current.view.matches?.length) client.haptic("win")
          root.scrollTop = 0
          update()
        }
        return
      }
      case "again":
        if (await send({ type: "again", round: view.round })) {
          page = 0
          jar = false
          navigate()
        }
        return
      case "prev":
      case "next":
        if (!matches?.length) return
        page = (page + (action === "next" ? 1 : -1) + matches.length) % matches.length
        break
      case "jar":
      case "return":
        detail = null
        mission = null
        picker = null
        jar = action === "jar"
        break
      case "slip":
        detail = view.jar.find((item) => item.id === button.dataset.id)?.id ?? null
        break
      case "plan": {
        if (!matches?.length) return
        detail = matches[page]
        const item = selected()
        if (item && !item.offer && !item.mission && !item.expiredOffer && item.time === null) return choose(item)
        break
      }
      case "mission":
        if (plan?.mission) mission = plan.time ?? plan.past ?? null
        break
      case "cover":
        return hideMission()
      case "choose":
        if (plan) choose(plan)
        return
      case "later":
        picker = null
        break
      case "slot": {
        const input = container.querySelector("input")
        if (!input || !picker) return
        input.value = inputValue(Number(button.dataset.time))
        setTime(input.value)
        return
      }
      case "suggest": {
        if (!plan || !picker) return
        if (plan.version !== picker.version) {
          picker = null
          break
        }
        const at = instant(container.querySelector("input")?.value ?? picker.value)
        if (at === null || at <= client.now()) {
          client.toast("Choose a date and time in the future.")
          return
        }
        if (at === plan.time || at === plan.offer?.at) {
          client.toast("Pick a different time.")
          return
        }
        if (!(await send({ type: "suggest", id: plan.id, version: picker.version, at }))) return
        drafts.delete(plan.id)
        picker = null
        break
      }
      case "accept":
      case "leave":
        if (!plan || !(await send({ type: action, id: plan.id, version: plan.version }))) return
        if (action === "accept") client.haptic("win")
        break
      default:
        return
    }
    navigate()
  }

  container.addEventListener("click", click)
  const timeChanged = (event: Event) => {
    if (event.target instanceof HTMLInputElement) setTime(event.target.value)
  }
  container.addEventListener("input", timeChanged)
  container.addEventListener("change", timeChanged)
  const coverWhenHidden = () => {
    if (document.hidden) hideMission()
  }
  document.addEventListener("visibilitychange", coverWhenHidden)
  window.addEventListener("pagehide", hideMission)
  window.addEventListener("blur", hideMission)
  navigate()
  return {
    update,
    destroy() {
      destroyed = true
      document.removeEventListener("visibilitychange", coverWhenHidden)
      window.removeEventListener("pagehide", hideMission)
      window.removeEventListener("blur", hideMission)
      container.remove()
      drafts.clear()
    },
  }
}
