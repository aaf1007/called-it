import {
  check,
  other,
  record,
  type Creation,
  type Feature,
  type Mutation,
  type Pair,
  type Seat,
  type Stroke,
} from "../core.ts"
import { batchSize, hintLimit, palette, penWidth, stampInk, type Point, type Stamp } from "./ink.ts"

interface Mark {
  by: Seat
  stamp: Stamp | null
  strokes: Stroke[]
}

interface OpenLine {
  stroke: Stroke
  until: number
  id?: string
}
interface Invitation {
  from: Seat
  id: number
}

interface Paper {
  paper: number
  session: number
  phase: "turn" | "live" | "framed"
  turn: Seat
  hint: string
  resumed: boolean
  invite: Invitation | null
}

export interface State extends Paper {
  fixed: Mark[]
  current: Mark[]
  redo: Pair<Mark[]>
  active: Pair<OpenLine | null>
  revisions: Pair<number>
  invitationNumber: number
  framedCount: number
  sent: Pair<boolean>
  // The artwork already lives in Keepsakes. Only remember who has yet to see it.
  reveal?: { seat: Seat; paper: number }
  claimed?: boolean
}

export interface View extends Paper {
  drawing: Stroke[]
  active: Pair<Stroke | null>
  openLineId?: string
  revision: number
  stamp: Stamp
  hasDraft: boolean
  canUndo: boolean
  canRedo: boolean
  canPass: boolean
  canFrame: boolean
  onFridge: boolean
  sent: boolean
  room: number
  marksLeft: number
  waitingPicture?: number
  claimed?: boolean
}

// Reserve space independently so a long first turn can never crowd the second person off the paper.
const pointsPerSeat = 6000
const marksPerSeat = 160
const penIdleMs = 12_000
const seats = [0, 1] as const

function blank(turn: Seat, paper: number, session: number): State {
  return {
    paper,
    session,
    turn,
    phase: "turn",
    hint: "",
    resumed: false,
    invite: null,
    invitationNumber: 0,
    fixed: [],
    current: [],
    redo: [[], []],
    active: [null, null],
    revisions: [0, 0],
    framedCount: 0,
    sent: [false, false],
  }
}

function mayDraw(state: State, actor: Seat): boolean {
  return state.phase === "live" || (state.phase === "turn" && state.turn === actor)
}

function hasDraft(state: State, actor: Seat): boolean {
  return state.phase === "turn" && state.turn === actor && state.current.length > 0
}

function bothDrew(marks: Mark[], live?: State["active"]): boolean {
  return seats.every((seat) => live?.[seat] || marks.some((mark) => mark.by === seat))
}

function ink(marks: Mark[]): Stroke[] {
  return marks.flatMap((mark) => mark.strokes)
}

function capacity(state: State, actor: Seat) {
  const mine = [...state.fixed, ...state.current].filter((mark) => mark.by === actor)
  const used = ink(mine).reduce((count, stroke) => count + stroke.points.length, 0)
  const active = state.active[actor]
  const room = mine.length >= marksPerSeat ? 0 : pointsPerSeat - used - (active?.stroke.points.length ?? 0)
  return { room, marksLeft: marksPerSeat - mine.length - (active ? 1 : 0) }
}

function canPass(state: State, actor: Seat): boolean {
  if (state.phase !== "turn" || state.turn !== actor || state.active[actor] || state.invite) return false
  // Leaving live can give an artist whose ink is all fixed an empty turn.
  // They can still hand the sheet back to a partner with space left.
  return state.current.length > 0 || (capacity(state, actor).room === 0 && capacity(state, other(actor)).room > 0)
}

function nextStamp(marks: Mark[]): Stamp {
  if (!marks.length) return "cat"
  return marks[0].stamp === "cat" && !marks.some((mark) => mark.stamp === "face") ? "face" : "hearts"
}

function creation(drawing: Stroke[], title: string): Creation {
  return { kind: "doodle", title, drawing }
}

function saveWork(state: State, seat: Seat, context: Mutation): void {
  // Framed contributions already have their own parts under the shared memory.
  const marks = [...state.fixed.slice(state.framedCount), ...state.current]
  const drawing = ink(marks.filter((mark) => mark.by === seat))
  const line = state.active[seat]
  if (line) drawing.push(line.stroke)
  context.saveOwn(seat, "doodle-work-" + seat, drawing.length ? creation(drawing, "My doodle") : null)
}

function remember(state: State, context: Mutation): void {
  if (onFridge(state)) return
  const part = (seat: Seat) => creation(ink(state.fixed.filter((mark) => mark.by === seat)), "My part of our doodle")
  context.remember("doodle-" + state.paper, creation(ink(state.fixed), "Our doodle"), [part(0), part(1)])
  state.framedCount = state.fixed.length
  state.sent = [false, false]
  for (const seat of seats) saveWork(state, seat, context)
}

function onFridge(state: State): boolean {
  return state.framedCount > 0 && state.fixed.length === state.framedCount
}

function closeLine(state: State, seat: Seat, stroke: Stroke): void {
  state.current.push({ by: seat, stamp: null, strokes: [stroke] })
  state.active[seat] = null
}

function coordinate(value: unknown): number {
  check(typeof value === "number" && value >= 0 && value <= 1, "Draw inside the paper.")
  return Math.round(value * 1000) / 1000
}

function draw(state: State, actor: Seat, action: Record<string, unknown>, now: number): void {
  const { pen, points, end, offset, lineId } = action
  check(typeof pen === "number" && Number.isInteger(pen) && pen >= 0 && pen < palette.length)
  check(typeof end === "boolean" && Array.isArray(points) && points.length <= batchSize)
  check(lineId === undefined || (typeof lineId === "string" && lineId.length > 0 && lineId.length <= 64))
  const open = state.active[actor]
  const color = palette[pen].color
  // A retry from an interrupted gesture can have the new pen's offset and colour.
  // Only continuations of that exact line may append points. Old pens had no ID.
  check(offset === (open?.stroke.points.length ?? 0) && (!open || (open.stroke.color === color && open.id === lineId)))
  check(points.length || (open && end))
  check(points.length <= capacity(state, actor).room, "This paper is full. Undo a line or finish the picture.")
  const batch = Array.from(points, (point): Point => {
    check(Array.isArray(point) && point.length === 2)
    return [coordinate(point[0]), coordinate(point[1])]
  })
  const stroke = { color, width: penWidth, points: [...(open?.stroke.points ?? []), ...batch] }
  state.redo[actor] = []
  if (end) closeLine(state, actor, stroke)
  else state.active[actor] = { stroke, until: now + penIdleMs, ...(lineId === undefined ? {} : { id: lineId }) }
}

function edit(state: State, actor: Seat, action: Record<string, unknown>, context: Mutation): void {
  check(mayDraw(state, actor))
  // A waiting partner may invite mid-stroke. Their invitation never freezes the artist's pen.
  check(!state.invite || (state.invite.from !== actor && action.type === "draw"))
  if (action.type !== "draw") check(!state.active[actor])
  switch (action.type) {
    case "draw":
      draw(state, actor, action, context.now)
      break
    case "stamp": {
      const visible = [...state.fixed, ...state.current]
      const stamp = nextStamp(visible)
      check(action.stamp === stamp)
      const strokes = stampInk(stamp, visible.length)
      check(
        strokes.reduce((n, line) => n + line.points.length, 0) <= capacity(state, actor).room,
        "There’s no room left for a stamp.",
      )
      state.current.push({ by: actor, stamp, strokes })
      state.redo[actor] = []
      break
    }
    case "undo": {
      const index = state.current.map((mark) => mark.by).lastIndexOf(actor)
      check(index >= 0)
      state.redo[actor].push(state.current.splice(index, 1)[0])
      break
    }
    case "redo": {
      const next = state.redo[actor].pop()
      check(next)
      state.current.push(next)
      break
    }
    default:
      check(false)
  }
  state.revisions[actor]++
  saveWork(state, actor, context)
}

function invitation(state: State, actor: Seat, action: Record<string, unknown>): void {
  check(state.phase === "turn" && !state.active[actor])
  if (action.type === "decline") {
    check(state.invite && action.id === state.invite.id)
    state.invite = null
    return
  }
  check(action.share === hasDraft(state, actor), "Review your lines before sharing.")
  if (action.type === "invite") {
    check(!state.invite)
    state.invite = { from: actor, id: ++state.invitationNumber }
    // A delayed retry must not reopen an invitation after a decline.
    state.revisions[actor]++
    return
  }
  check(state.invite && action.id === state.invite.id && state.invite.from !== actor)
  check(!state.active[state.turn])
  state.invite = null
  state.phase = "live"
  state.redo = [[], []]
  state.hint = ""
  state.session++
}

function finishSession(state: State, actor: Seat, type: "pass" | "leave" | "frame", context: Mutation): void {
  check(!state.invite && state.phase !== "framed")
  if (!mayDraw(state, actor)) {
    // Either person may hang the last passed version. Keep the artist on their private
    // sheet, including an in-progress stroke. Only they can publish those changes.
    check(type === "frame" && bothDrew(state.fixed) && !onFridge(state))
    remember(state, context)
    return
  }
  check(!state.active[actor], "Lift your pen first.")
  const live = state.phase === "live"
  if (type === "pass") check(canPass(state, actor))
  if (type === "leave") check(live)
  if (type === "frame") {
    check(bothDrew([...state.fixed, ...state.current], live ? state.active : undefined), "You both need to draw first.")
  }
  // Live points have already been shared. Seal only the received prefix and
  // change the session so a delayed tail cannot reach the next private turn.
  const partner = other(actor)
  const line = state.active[partner]
  if (live && line) closeLine(state, partner, line.stroke)
  state.fixed.push(...state.current)
  state.current = []
  state.redo = [[], []]
  state.hint = ""
  state.resumed = type === "leave"
  delete state.claimed
  state.phase = type === "frame" ? "framed" : "turn"
  state.turn = partner
  state.session++
  if (type === "frame") {
    remember(state, context)
    state.reveal = { seat: partner, paper: state.paper }
  }
}

function takePaper(state: State, actor: Seat, context: Mutation): void {
  check(context.mode === "paired" && state.phase === "turn" && actor !== state.turn && !state.invite)
  // An untouched paper can change hands once. Never steal an unfinished line,
  // a private undo history or a handoff back from the person who requested it.
  check(!state.claimed && !state.current.length && !state.active.some(Boolean) &&
    !state.redo.some(lines => lines.length) && !onFridge(state) && !state.resumed,
    "Your partner has this turn. Leave a hint or invite them to draw together.")
  check(!state.fixed.length || state.fixed.at(-1)?.by === actor)
  state.turn = actor
  state.claimed = true
  state.hint = ""
  state.session++
}

export const feature: Feature<State, View> = {
  initial: () => blank(0, 1, 1),
  apply(state, actor, action, context) {
    check((actor === 0 || actor === 1) && record(action))
    // A pass or live invitation on the newer paper can cross this tap.
    // Acknowledging the older picture never edits the active session.
    if (action.type === "review") {
      check(state.reveal?.seat === actor && state.reveal.paper === action.paper)
      delete state.reveal
      return
    }
    check(
      state.session === action.session && state.revisions[actor] === action.revision,
      "The paper changed. Take another look.",
    )
    switch (action.type) {
      case "take":
        return takePaper(state, actor, context)
      case "invite":
      case "join":
      case "decline":
        return invitation(state, actor, action)
      case "hint":
        check(state.phase === "turn" && state.turn !== actor && !state.invite)
        check(typeof action.text === "string" && action.text.length <= hintLimit)
        state.hint = action.text.trim()
        state.revisions[actor]++
        return
      case "frame":
      case "pass":
      case "leave":
        return finishSession(state, actor, action.type, context)
      case "send":
        check(onFridge(state) && !state.sent[actor] && (state.phase === "framed" || !mayDraw(state, actor)))
        context.deliver(actor, creation(ink(state.fixed), "Our doodle"))
        state.sent[actor] = true
        if (state.reveal?.seat === actor && state.reveal.paper === state.paper) delete state.reveal
        return
      case "another":
        check(state.phase === "framed")
        if (state.reveal?.seat === actor) delete state.reveal
        delete state.claimed
        Object.assign(state, blank(actor, state.paper + 1, state.session + 1))
        return
      default:
        return edit(state, actor, action, context)
    }
  },
  nextTick({ active }) {
    return Math.min(active[0]?.until ?? Infinity, active[1]?.until ?? Infinity)
  },
  tick(state, context) {
    let changed = false
    for (const actor of seats) {
      const line = state.active[actor]
      if (!line || line.until > context.now) continue
      closeLine(state, actor, line.stroke)
      state.revisions[actor]++
      changed = true
    }
    return changed
  },
  project(state, seat) {
    check(seat === 0 || seat === 1)
    const artist = mayDraw(state, seat)
    const visible = artist ? [...state.fixed, ...state.current] : state.fixed
    const openLineId = state.active[seat]?.id
    const active = (by: Seat) => (by === seat || state.phase === "live" ? (state.active[by]?.stroke ?? null) : null)
    return {
      ...(state.reveal?.seat === seat ? {waitingPicture:state.reveal.paper} : {}),
      ...(state.claimed ? {claimed:true} : {}),
      paper: state.paper,
      session: state.session,
      phase: state.phase,
      turn: state.turn,
      hint: state.hint,
      resumed: state.resumed,
      invite: state.invite && { ...state.invite },
      revision: state.revisions[seat],
      drawing: ink(visible),
      active: [active(0), active(1)],
      ...(openLineId === undefined ? {} : { openLineId }),
      hasDraft: hasDraft(state, seat),
      stamp: nextStamp(visible),
      canUndo: artist && state.current.some((mark) => mark.by === seat),
      canRedo: artist && !!state.redo[seat].length,
      canPass: canPass(state, seat),
      canFrame:
        state.phase !== "framed" &&
        !state.active[seat] &&
        bothDrew(visible, state.phase === "live" ? state.active : undefined) &&
        (artist || !onFridge(state)),
      onFridge: onFridge(state),
      sent: state.sent[seat],
      ...capacity(state, seat),
    }
  },
}
