import type { Action, Player } from "../game.ts"
import { atmosphere, backdrop, foreground } from "./cottage.ts"
import { at, cream, group, heart, ink, line, oval, star, svg } from "./draw.ts"
import { basket, embrace, friend, toy } from "./friends.ts"
import { furnishings, furnitureTransform } from "./furniture.ts"
import { constrain, furniture, isFurniture, type Category, type Furniture, type Point, type RoomView } from "./state.ts"
import { trickScene } from "./tricks.ts"

interface SceneControls {
  send(action: Action): void
  decorating(): Category | null
  select(item: Category): void
  visitPet(): void
  visitKeepsakes(): void
}

interface Drag {
  pointer: number
  start: Point
  origin: Point
  item: Furniture | "player" | null
  node: SVGGElement | null
  target: Element
  moved: boolean
}

const seats = [0, 1] as const
const hugOffset = 29

function positions(view: RoomView): [Point, Point] {
  if (!view.hugging) return view.players
  const [a, b] = view.players
  const x = Math.max(96, Math.min(304, Math.round((a.x + b.x) / 2)))
  const y = Math.round((a.y + b.y) / 2)
  return [{ x: x - hugOffset, y }, { x: x + hugOffset, y }]
}

function translate(node: SVGGElement, point: Point): void {
  node.style.transform = `translate(${point.x}px, ${point.y}px)`
}

function shadow(active: boolean): string {
  return oval(1, -1, 36, 9, "#5323373b") +
    (active ? oval(0, -1, 32, 8, "none", cream, 1.9) : "")
}

export function createScene(container: HTMLElement, controls: SceneControls) {
  container.innerHTML = svg("0 0 400 480",
    group("op-back", "") + group("op-objects", "") + group("op-sunlight", "") +
    seats.map(id => `<g class="op-walker" data-friend="${id}"><g class="op-shadow"/><g class="op-figure"/></g>`).join("") +
    group("op-embrace", "") + group("op-pet", "") + group("op-front", foreground()))
  const scene = container.querySelector("svg")!
  scene.setAttribute("preserveAspectRatio", "none")
  const layer = (name: string) => scene.querySelector<SVGGElement>(".op-" + name)!
  const walkers = Array.from(scene.querySelectorAll<SVGGElement>(".op-walker"))
  const hug = layer("embrace")
  const pet = layer("pet")
  const objects = layer("objects")
  let view: RoomView
  let drag: Drag | null = null
  let petTimer: number | undefined

  function updatePlayer(id: Player, previous: RoomView | undefined): void {
    const walker = walkers[id]
    const player = view.players[id]
    const before = previous?.players[id]
    const moved = before && (player.x !== before.x || player.y !== before.y || previous?.hugging !== view.hugging)
    const here = positions(view)[id]
    if (drag?.node !== walker) translate(walker, here)
    if (!previous || previous.player !== view.player || previous.hugging !== view.hugging) {
      walker.querySelector(".op-shadow")!.innerHTML = shadow(view.player === id && !view.hugging)
    }
    if (before && !moved && before.hat === player.hat && before.top === player.top &&
      previous?.moods[id] === view.moods[id]) return
    const size = view.hugging ? 1 : 1 + (here.y - 374) / 780
    const art = friend(id, player, view.moods[id], view.hugging)
    walker.querySelector(".op-figure")!.innerHTML =
      at(0, 0, moved ? group("op-stroll", art) : art, `scale(${size})`)
  }

  function updatePet(cared: boolean): void {
    clearTimeout(petTimer)
    const bunny = view.pet
    const task = cared ? bunny?.last?.task : undefined
    const art = basket(bunny, bunny?.coat ?? 0, task)
    const response = group("op-reward", heart(-28, -45, 0.7) + heart(23, -54, 0.65) +
      star(-13, -62, 0.6, cream) + star(32, -36, 0.5))
    const yarn = task === "play" ? at(-34, -8, group("op-ball", toy("play")), "scale(.82)") : ""
    pet.innerHTML = at(200, bunny ? 451 : 444, cared ? group("op-cheer", art) + response + yarn : art)
    if (cared) petTimer = window.setTimeout(() => updatePet(false), 1500)
  }

  function markSelection(): void {
    const selected = controls.decorating()
    container.classList.toggle("op-editing", !!selected)
    objects.querySelector(".op-grip")?.remove()
    if (!isFurniture(selected) || (selected === "Rug" && view.decor.Rug === 3)) return
    const node = objects.querySelector<SVGGElement>(`[data-item="${selected}"]`)!
    const grip = oval(0, 0, 14, 14, cream, ink, 2) +
      line("M-9 0H9M0 -9V9M-6 -3L-9 0L-6 3M6 -3L9 0L6 3M-3 -6L0 -9L3 -6M-3 6L0 9L3 6", ink, 1.8)
    node.insertAdjacentHTML("beforeend", group("op-grip", at(0, selected === "Rug" ? 5 : -29, grip)))
  }

  function update(next: RoomView): void {
    const prev = view
    view = next
    if (!prev || view.night !== prev.night || view.displayed !== prev.displayed ||
      view.decor.Wall !== prev.decor.Wall || view.decor.Floor !== prev.decor.Floor) {
      layer("back").innerHTML = backdrop(view)
      layer("sunlight").innerHTML = atmosphere(view.night)
    }
    const changed = (item: Furniture) => !prev || prev.decor[item] !== view.decor[item] ||
      prev.layout[item].x !== view.layout[item].x || prev.layout[item].y !== view.layout[item].y
    if (furniture.some(changed)) {
      // Keep a local drag under the finger while the other player moves a different piece.
      const moving = drag?.node
      objects.innerHTML = furnishings(view)
      if (drag && moving && isFurniture(drag.item)) {
        const restored = objects.querySelector<SVGGElement>(`[data-item="${drag.item}"]`)!
        if (changed(drag.item)) drag = null
        else {
          restored.replaceWith(moving)
        }
      }
      markSelection()
    }
    for (const id of seats) updatePlayer(id, prev)
    if (!prev || prev.hugging !== view.hugging || prev.players.some((entry, id) => entry.top !== view.players[id].top)) {
      const [left] = positions(view)
      hug.innerHTML = view.hugging ? at(left.x + hugOffset, left.y, group("op-hug-in", embrace(view.players))) : ""
    }
    if (!view.hugging) {
      const front = walkers[view.players[0].y > view.players[1].y ? 0 : 1]
      if (front.nextElementSibling !== hug) scene.insertBefore(front, hug)
    }
    const routine = view.routine
    if (prev && view.pet && routine?.moves.length && routine.turn !== prev.routine?.turn) {
      clearTimeout(petTimer)
      pet.innerHTML = at(200, 451, trickScene(view.pet, routine, positions(view), view.displayed))
      petTimer = window.setTimeout(() => updatePet(false), routine.moves.length === routine.size ? 1900 : 950)
    } else if (!prev || view.pet?.hearts !== prev.pet?.hearts || view.pet?.coat !== prev.pet?.coat ||
      view.pet?.last?.task !== prev.pet?.last?.task || view.pet?.last?.by !== prev.pet?.last?.by) {
      updatePet(!!prev && !!view.pet)
    }
  }

  function point(event: PointerEvent): Point {
    const rect = scene.getBoundingClientRect()
    return { x: (event.clientX - rect.left) * 400 / rect.width, y: (event.clientY - rect.top) * 480 / rect.height }
  }

  function tap(target: Element, where: Point): void {
    if (target.closest(".op-keepsake-frame")) return controls.visitKeepsakes()
    const selected = controls.decorating()
    if (selected) {
      const item = target.closest("[data-item]")?.getAttribute("data-item")
      if (isFurniture(item) && item !== "Rug") controls.select(item)
      else if (isFurniture(selected)) controls.send({ type: "place", item: selected, ...constrain(selected, where.x, where.y) })
      else controls.select(where.y < 218 ? "Wall" : "Floor")
      return
    }
    if (target.closest(".op-pet")) return controls.visitPet()
    const player = target.closest("[data-friend]")?.getAttribute("data-friend")
    if (player != null) {
      if (view.hugging || String(view.player) !== player) controls.send({ type: "hug" })
      else controls.send({ type: "mood", mood: view.moods[view.player] === "happy" ? "love" : "happy" })
      return
    }
    if (target.closest('[data-item="Sofa"]')) controls.send({ type: "hug" })
    else if (where.y < 204) controls.send({ type: "light" })
    else controls.send({ type: "move", ...constrain("player", where.x, where.y) })
  }

  scene.addEventListener("pointerdown", event => {
    if (!view || drag || event.button !== 0 || !(event.target instanceof Element)) return
    const target = event.target
    const start = point(event)
    const decorating = controls.decorating()
    const hit = target.closest<SVGGElement>("[data-item]")
    const item = hit?.getAttribute("data-item")
    const own = walkers[view.player]
    drag = { pointer: event.pointerId, start, target, origin: start, item: null, node: null, moved: false }
    if (decorating && hit && isFurniture(item)) {
      drag.item = item
      drag.node = hit
      drag.origin = view.layout[item]
    } else if (!decorating && own.contains(target)) {
      drag.item = "player"
      drag.node = own
      drag.origin = positions(view)[view.player]
    }
    scene.setPointerCapture(event.pointerId)
  })

  function destination(d: Drag, event: PointerEvent): Point {
    const p = point(event)
    return constrain(d.item!, d.origin.x + p.x - d.start.x, d.origin.y + p.y - d.start.y)
  }

  scene.addEventListener("pointermove", event => {
    if (event.pointerId !== drag?.pointer || !drag.item || !drag.node) return
    const p = point(event)
    if (!drag.moved && Math.hypot(p.x - drag.start.x, p.y - drag.start.y) < 4) return
    drag.moved = true
    drag.node.classList.add("op-dragging")
    const where = destination(drag, event)
    if (drag.item === "player") translate(drag.node, where)
    else drag.node.setAttribute("transform", furnitureTransform(drag.item, view.decor[drag.item], where))
  })

  function release(event: PointerEvent): void {
    if (event.pointerId !== drag?.pointer) return
    const d = drag
    drag = null
    if (d.moved && d.node) {
      d.node.classList.remove("op-dragging")
      if (d.item === "player") translate(d.node, positions(view)[view.player])
      else if (d.item) d.node.setAttribute("transform", furnitureTransform(d.item, view.decor[d.item], view.layout[d.item]))
    }
    if (event.type !== "pointerup") return
    if (!d.moved || !d.item) return tap(d.target, d.start)
    const where = destination(d, event)
    if (d.item === "player") controls.send({ type: "move", ...where })
    else {
      controls.select(d.item)
      controls.send({ type: "place", item: d.item, ...where })
    }
  }
  scene.addEventListener("pointerup", release)
  scene.addEventListener("pointercancel", release)
  scene.addEventListener("lostpointercapture", release)
  container.tabIndex = 0
  container.setAttribute("role", "group")
  container.addEventListener("keydown", event => {
    if (!view) return
    const { x, y } = view.players[view.player]
    const dx = event.key === "ArrowRight" ? 18 : event.key === "ArrowLeft" ? -18 : 0
    const dy = event.key === "ArrowDown" ? 14 : event.key === "ArrowUp" ? -14 : 0
    if (!dx && !dy) return
    event.preventDefault()
    const item = controls.decorating()
    if (isFurniture(item)) {
      const pos = view.layout[item]
      controls.send({ type: "place", item, ...constrain(item, pos.x + dx, pos.y + dy) })
    } else controls.send({ type: "move", ...constrain("player", x + dx, y + dy) })
  })

  return { update, markSelection, destroy() { clearTimeout(petTimer) } }
}
