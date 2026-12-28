import type { Client, Stroke } from "../core.ts"
import { batchSize, palette, penWidth, type Point } from "./ink.ts"
import type { View } from "./server.ts"

interface PendingLine {
  pointer: number | null
  pen: number
  id?: string
  stroke: Stroke
  offset: number
  closed: boolean
}

// A queue belongs to one seat on one turn. Keep a local overlay until each
// complete stroke is acknowledged, even while receiving a partner's new points.
export function penQueue(client: Pick<Client<View>, "current" | "send">, changed: () => void) {
  const {
    seat,
    view: { session, phase },
  } = client.current
  const queue: PendingLine[] = []
  let timer: ReturnType<typeof setTimeout> | undefined
  let revision = client.current.view.revision
  let remaining = client.current.view.room
  let marksLeft = client.current.view.marksLeft
  let recoveryRevision: number | undefined
  let outstanding = 0
  let stopped = false

  function held(pointer: number): PendingLine | undefined {
    const line = queue.at(-1)
    return line && !line.closed && line.pointer === pointer ? line : undefined
  }

  function schedule(line: PendingLine): void {
    if (outstanding || timer || line.closed || line.offset === line.stroke.points.length) return
    timer = setTimeout(
      () => {
        timer = undefined
        submit(line)
      },
      phase === "live" ? 90 : 320,
    )
  }

  function submit(line: PendingLine): void {
    if (stopped || !queue.includes(line)) return
    clearTimeout(timer)
    timer = undefined
    const { offset, pen, stroke } = line
    const points = stroke.points.slice(offset, offset + batchSize)
    const end = line.closed && offset + points.length === stroke.points.length
    if (!points.length && !end) return
    line.offset += points.length
    outstanding++
    const action = { type: "draw", session, revision: revision++, pen, offset, points, end, lineId: line.id }
    void client.send(action).then((ok) => {
      outstanding--
      if (stopped || !queue.includes(line)) return
      // The idle timer may have closed the restored line first. A new gesture
      // queued behind that close has its own ID and may still be in progress.
      if (!ok && line.pointer !== null) {
        clearTimeout(timer)
        timer = undefined
        queue.length = 0
      } else if (end) {
        queue.splice(queue.indexOf(line), 1)
      }
      changed()
      const next = queue.at(-1)
      if (next) schedule(next)
    })
  }

  function recover(): void {
    if (stopped || queue.length) return
    const { view, seat: currentSeat } = client.current
    if (seat !== currentSeat || session !== view.session) return
    remaining = view.room
    marksLeft = view.marksLeft
    revision = view.revision
    const stroke = view.active[seat]
    if (!stroke || recoveryRevision === revision) return
    // A restored paper has no pointer for the last received stroke. End it
    // through the same ordered queue so a fresh gesture can start immediately.
    recoveryRevision = revision
    const line = {
      pointer: null,
      pen: palette.findIndex((item) => item.color === stroke.color),
      id: view.openLineId,
      stroke,
      offset: stroke.points.length,
      closed: true,
    }
    queue.push(line)
    submit(line)
  }

  function start(pointer: number, pen: number, point: Point): boolean {
    if (stopped || queue.at(-1)?.closed === false) return false
    const { view, seat: currentSeat } = client.current
    if (seat !== currentSeat || session !== view.session) return false
    if (!queue.length) {
      recoveryRevision = undefined
      recover()
    }
    if (remaining < 1 || marksLeft < 1) return false
    remaining--
    marksLeft--
    const line = {
      pointer,
      pen,
      id: crypto.getRandomValues(new Uint32Array(4)).join("-"),
      offset: 0,
      closed: false,
      stroke: { color: palette[pen].color, width: penWidth, points: [point] },
    }
    queue.push(line)
    if (phase === "live") submit(line)
    else schedule(line)
    return true
  }

  function move(pointer: number, point: Point): boolean {
    const line = held(pointer)
    if (!line || stopped || remaining <= 0) return false
    const points = line.stroke.points
    const [x, y] = points[points.length - 1]
    if (Math.hypot(point[0] - x, point[1] - y) < 0.005) return false
    remaining--
    points.push(point)
    if (!outstanding && points.length - line.offset >= batchSize) submit(line)
    else schedule(line)
    return true
  }

  function end(pointer: number): void {
    const line = held(pointer)
    if (stopped || !line) return
    line.closed = true
    // Hand off every remaining point to the client's ordered queue now. The user
    // can safely back out before the last request finishes.
    do {
      submit(line)
    } while (!stopped && line.offset < line.stroke.points.length)
  }

  return {
    recover,
    start,
    move,
    end,
    held,
    lift() {
      const last = queue.at(-1)
      if (last && last.pointer !== null) end(last.pointer)
    },
    destroy() {
      stopped = true
      clearTimeout(timer)
      queue.length = 0
    },
    busy: () => queue.length > 0,
    preview: () => queue.map((line) => line.stroke),
  }
}
