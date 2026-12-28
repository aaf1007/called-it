import { L } from "../art.ts"
import { type Pair, type Stroke } from "../core.ts"
import { type Draft } from "./choices.ts"
import {
  arena,
  button,
  disabled,
  doneIcon,
  partner,
  pressed,
  primary,
  prompt,
  result,
  waiting,
  type Screen,
} from "./layout.ts"
import { maxPoints, palette, penWidth } from "./puzzles.ts"
import { first } from "./rounds.ts"

function path(stroke: Stroke) {
  return "M" + stroke.points.map(([x, y]) => x * 320 + " " + y * 244).join("L") + "l.01 0"
}

function paper(lines: Stroke[], editable = false) {
  const rules = Array.from({ length: 10 }, (_, k) => L("M10 " + (16 + k * 23) + "h300", "#e8ebfa", 1.3)).join(
    "",
  )
  const ink = lines.map((stroke) => L(path(stroke), stroke.color, stroke.width * 320)).join("")
  return `<svg class="paper ${editable ? "canvas" : ""}" viewBox="0 0 320 244" stroke-linejoin="round"
    stroke-linecap="round" aria-label="Three-stroke drawing" role="img">${rules}${ink}</svg>`
}

export function sketch(s: Screen, d: Draft) {
  const game = s.view.sketch
  const artist = first(game.round) === s.seat
  if (game.complete)
    return result(
      s,
      "sketch",
      game.pick === game.word ? "You got it!" : "Close enough?",
      "The word was " +
        game.word?.toLowerCase() +
        ". " +
        (artist ? partner(s) : "You") +
        " picked " +
        game.pick?.toLowerCase() +
        ".",
      paper(game.drawing),
      "Trade pencils",
    )
  if (game.waiting)
    return waiting(
      s,
      "sketch",
      artist
        ? "The picture is in. Your word is still a secret."
        : partner(s) + " has just three strokes to draw a secret word.",
      artist ? paper(game.drawing) : "",
    )
  const scene = { image: "", style: "paperGame" }
  if (!artist)
    return arena(
      s,
      "sketch",
      prompt("From " + partner(s), "What did they draw?", "Tap your guess to reveal the answer.") +
        paper(game.drawing) +
        `<div class="wordgrid">${game.options.map((word, i) => button("guess:" + i, word, "word")).join("")}</div>`,
      scene,
    )
  const pens = palette
    .map((color, index) =>
      button(
        "pen:" + index,
        index === d.pen ? doneIcon : "",
        "pen",
        `style="background:${color}" aria-label="${["Ink", "Pink", "Blue", "Mint"][index]} pen" ${pressed(index === d.pen)}`,
      ),
    )
    .join("")
  const left = 3 - d.drawing.length
  return arena(
    s,
    "sketch",
    prompt(
      "Secret word",
      game.word ?? "",
      left + (left === 1 ? " stroke" : " strokes") + " left. No letters!",
    ) +
      paper(d.drawing, true) +
      `<div class="pens">${pens}${button("undo", "Undo", "undo", disabled(!d.drawing.length))}</div>` +
      primary("send", "Send sketch", !!d.drawing.length),
    scene,
  )
}

// Normalize to the paper, keeping both taps and long curves within the same
// storage budget. Decimate the entire line, never silently truncate its tail.
export function bindPaper(pad: SVGSVGElement, d: Draft, begin: () => void, save: () => void) {
  let pointer: number | null = null
  let current: Stroke
  function add(e: PointerEvent) {
    if (e.pointerId !== pointer) return
    const matrix = pad.getScreenCTM()
    if (!matrix) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
    const normalized = (value: number) => Math.max(0, Math.min(1, Math.round(value * 1000) / 1000))
    const point: Pair<number> = [normalized(p.x / 320), normalized(p.y / 244)]
    const last = current.points.at(-1)
    if (last && Math.hypot(last[0] - point[0], last[1] - point[1]) < 0.003) return
    if (current.points.length === maxPoints) current.points = current.points.filter((_, i) => i % 2 === 0)
    current.points.push(point)
    pad.lastElementChild?.setAttribute("d", path(current))
  }
  pad.onpointerdown = (e) => {
    if (pointer !== null || d.drawing.length >= 3 || e.button !== 0) return
    e.preventDefault()
    begin()
    pointer = e.pointerId
    pad.setPointerCapture(pointer)
    current = { points: [], color: palette[d.pen], width: penWidth }
    pad.insertAdjacentHTML("beforeend", L("", current.color, 6))
    add(e)
  }
  pad.onpointermove = add
  function end(e: PointerEvent) {
    if (e.pointerId !== pointer) return
    if (e.type === "pointerup") add(e)
    pointer = null
    if (current.points.length) d.drawing.push(current)
    save()
  }
  pad.onpointerup = end
  pad.onpointercancel = end
  pad.onlostpointercapture = end
}
