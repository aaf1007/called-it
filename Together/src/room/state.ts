import type { Action, GameOptions, GameSession, Player, Seat } from "../game.ts"

export const styles = {
  Wall: ["Honey", "Sage", "Rose", "Sky"],
  Floor: ["Oak", "Cocoa", "Birch", "Tile"],
  Rug: ["Lagoon", "Peach", "Lilac", "Bare"],
  Sofa: ["Paprika", "Ivy", "Plum", "Butter"],
  Plant: ["Fig", "Daisies", "Cactus", "Fern", "Fir tree"],
  Shelf: ["Library", "Records", "Tea", "Aquarium", "Fireplace"],
} as const
export type Category = keyof typeof styles
export const tops = ["Overalls", "Heart", "Sailor", "Daisy", "Scout", "Berry"] as const
export const hats = ["None", "Beret", "Bow", "Beanie", "Bloom", "Crown"] as const
export const coats = ["Honey", "Peony", "Mint"] as const
export const moods = ["happy", "love", "sulk", "silly", "nap", "dance"] as const
export const tasks = ["feed", "play", "pet"] as const
export const tricks = ["Hop", "Twirl", "Kiss"] as const
export type Move = typeof tricks[number]
export type Routine = {
  turn: number
  lead: Player
  size: number
  moves: Move[]
  duet: boolean
}
export const keepsakeKinds = ["balloon", "basket", "lantern", "star", "heart", "popcorn"] as const
export type Keepsake = typeof keepsakeKinds[number]
type Invitations = {
  turn: number
  pending?: { kind: Keepsake; by: Player }
}
export type Mood = typeof moods[number]
export type Task = typeof tasks[number]
export type Point = { x: number; y: number }
export type Outfit = { top: number; hat: number }
export type Pet = {
  name: string
  coat: number
  hearts: number
  last: { by: Player; task: Task } | null
}
export type Furniture = "Rug" | "Sofa" | "Plant" | "Shelf"
type Progress = {
  version: 1
  night: boolean
  decor: Record<Category, number>
  layout: Record<Furniture, Point>
  players: [Point & Outfit, Point & Outfit]
  pet: Pet | null
  keepsakes: Keepsake[]
  displayed: Keepsake | null
}
export type RoomView = Progress & {
  player: Player
  moods: [Mood, Mood]
  hugging: boolean
  routine?: Routine
  invitations?: Invitations
}
export const furniture: Furniture[] = ["Rug", "Sofa", "Plant", "Shelf"]
export const stages = [
  { hearts: 0, title: "Sprout" },
  { hearts: 6, title: "Bud" },
  { hearts: 18, title: "Bloom" },
]
export function stage(hearts: number): number {
  return hearts >= stages[2].hearts ? 2 : hearts >= stages[1].hearts ? 1 : 0
}
export function hatCost(hat: number): number {
  return stages[hat - 3]?.hearts ?? 0
}
export function canCare(pet: Pet, by: Player, task: Task): boolean {
  return pet.last?.by !== by || pet.last.task !== task
}
export function reward(pet: Pet, by: Player): number {
  return pet.last && pet.last.by !== by ? 2 : 1
}
export function trickLength(pet: Pet): number {
  return 2 + stage(pet.hearts)
}

// Each person makes up one move. A Bud copies the second, a Bloom echoes both in reverse.
export function trickCue(routine?: Routine): { player: Player; copy?: Move } | null {
  if (!routine || !routine.moves.length || routine.moves.length === routine.size) return null
  const step = routine.moves.length
  const player = step % 2 ? (routine.lead === 0 ? 1 : 0) : routine.lead
  return { player, copy: step >= 2 ? routine.moves[3 - step] : undefined }
}

function newRoutine(turn: number, lead: Player, size: number): Routine {
  return { turn, lead, size, moves: [], duet: false }
}

function readRoutine(raw: unknown, pet: Pet | null): Routine | undefined {
  if (!pet || !record(raw)) return
  const { turn, lead, size, moves, duet } = raw
  if (typeof turn !== "number" || !Number.isSafeInteger(turn) || turn < 1 ||
    (lead !== 0 && lead !== 1) || typeof duet !== "boolean" ||
    typeof size !== "number" || !Number.isInteger(size) || size < 2 || size > trickLength(pet) ||
    !Array.isArray(moves) || moves.length > size || moves.length > turn || (duet && moves.length < 2)) return
  const routine = newRoutine(turn, lead, size)
  for (const move of moves) {
    const copy = trickCue(routine)?.copy
    if (!choice(move, tricks) || (copy && move !== copy)) return
    routine.moves.push(move)
  }
  routine.duet = duet
  return routine
}

export function freshRoom(): Progress {
  return {
    version: 1,
    night: false,
    decor: { Wall: 0, Floor: 0, Rug: 0, Sofa: 0, Plant: 0, Shelf: 0 },
    layout: {
      Rug: { x: 200, y: 367 }, Sofa: { x: 198, y: 280 },
      Plant: { x: 49, y: 296 }, Shelf: { x: 344, y: 286 },
    },
    players: [{ x: 140, y: 374, top: 0, hat: 0 }, { x: 258, y: 375, top: 1, hat: 0 }],
    pet: null,
    keepsakes: [],
    displayed: null,
  }
}

// Coordinates are in the illustration's 400 × 480 viewBox. Keep feet on the
// floor and leave the front edge free for the rabbit and its basket.
const bounds = {
  player: [54, 346, 318, 408],
  Rug: [155, 245, 323, 400],
  Sofa: [100, 300, 258, 317],
  Plant: [40, 360, 255, 344],
  Shelf: [51, 349, 261, 328],
} as const
type Movable = keyof typeof bounds
export function constrain(item: Movable, x: number, y: number): Point {
  const [left, right, back, front] = bounds[item]
  return {
    x: Math.round(Math.max(left, Math.min(x, right))),
    y: Math.round(Math.max(back, Math.min(y, front))),
  }
}
export function isFurniture(value: unknown): value is Furniture {
  return furniture.some(item => item === value)
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}
function choice<T extends string>(value: unknown, list: readonly T[]): value is T {
  return list.some(item => item === value)
}
function index(value: unknown, list: readonly unknown[]): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < list.length
}
function validPoint(item: Movable, point: unknown): point is Point {
  if (!record(point) || typeof point.x !== "number" || typeof point.y !== "number") return false
  const target = constrain(item, point.x, point.y)
  return target.x === point.x && target.y === point.y
}
export function petName(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 48) return null
  const name = value.trim().normalize("NFC")
  if (Array.from(name).length > 16 || !/^\p{L}[\p{L}\p{M}\p{N} ’'-]*$/u.test(name)) return null
  return name
}
function loadPet(data: unknown): Pet | null {
  if (!record(data) || !index(data.coat, coats)) return null
  const { hearts, last } = data
  const name = petName(data.name)
  if (!name || typeof hearts !== "number" || !Number.isSafeInteger(hearts) || hearts < 0 || hearts > 999999) return null
  if (last === null && hearts === 0) return { name, hearts, coat: data.coat, last: null }
  if (!record(last) || !choice(last.task, tasks) || (last.by !== 0 && last.by !== 1)) return null
  return { name, hearts, coat: data.coat, last: { by: last.by, task: last.task } }
}

// Rebuild only known fields, so extra data can never be saved or sent to the other phone.
function loadRoom(saved: unknown): Progress {
  const room = freshRoom()
  if (!record(saved) || saved.version !== 1) return room
  room.night = saved.night === true
  room.pet = loadPet(saved.pet)
  if (Array.isArray(saved.keepsakes)) {
    for (const kind of saved.keepsakes) {
      if (choice(kind, keepsakeKinds) && !room.keepsakes.includes(kind)) room.keepsakes.push(kind)
    }
    if (choice(saved.displayed, room.keepsakes)) room.displayed = saved.displayed
  }
  for (const key of Object.keys(styles) as Category[]) {
    const value = record(saved.decor) && saved.decor[key]
    if (index(value, styles[key])) room.decor[key] = value
  }
  for (const item of furniture) {
    const pos = record(saved.layout) && saved.layout[item]
    if (validPoint(item, pos)) room.layout[item] = { x: pos.x, y: pos.y }
  }
  room.players.forEach((player, id) => {
    const data = Array.isArray(saved.players) && saved.players[id]
    if (!record(data)) return
    if (index(data.top, tops)) player.top = data.top
    if (index(data.hat, hats) && hatCost(data.hat) <= (room.pet?.hearts ?? 0)) player.hat = data.hat
    if (validPoint("player", data)) Object.assign(player, { x: data.x, y: data.y })
  })
  return room
}

// Only the host awards souvenirs after a game.
export function withKeepsake(saved: unknown, kind: Keepsake): ReturnType<typeof freshRoom> | null {
  if (!choice(kind, keepsakeKinds)) return null
  const room = loadRoom(saved)
  if (room.keepsakes.includes(kind)) return null
  if (room.keepsakes.length === 0) room.displayed = kind
  room.keepsakes.push(kind)
  return room
}

function readInvitations(raw: unknown, earned: Keepsake[]): Invitations | undefined {
  if (!record(raw)) return
  const { turn, pending } = raw
  if (typeof turn !== "number" || !Number.isSafeInteger(turn) || turn < 0) return
  if (pending === undefined) return { turn }
  if (!turn || !record(pending)) return
  const { kind, by } = pending
  if (!choice(kind, keepsakeKinds) || earned.includes(kind) || (by !== 0 && by !== 1)) return
  return { turn, pending: { kind, by } }
}

// A projection crosses the same trust boundary as a save on a guest phone.
export function readView(raw: unknown): RoomView {
  const data = record(raw) ? raw : {}
  const room = loadRoom(raw)
  const routine = readRoutine(data.routine, room.pet)
  const invitations = readInvitations(data.invitations, room.keepsakes)
  const mood = (id: Player): Mood => {
    const value = Array.isArray(data.moods) && data.moods[id]
    return choice(value, moods) ? value : "happy"
  }
  return {
    ...room, player: data.player === 1 ? 1 : 0,
    moods: [mood(0), mood(1)], hugging: data.hugging === true,
    ...(routine && { routine }),
    ...(invitations && { invitations }),
  }
}

export function createRoom(options: GameOptions): GameSession<RoomView> {
  let room = loadRoom(options.saved)
  let shared = options.mode === "shared"
  let selected: Player = 0
  let hugging = false
  let routine: Routine | undefined
  const { playFor } = options
  let invitations: Invitations | undefined = playFor ? { turn: 0 } : undefined
  const expressions: [Mood, Mood] = ["happy", "happy"]

  // Advance even when idle so a delayed proposal cannot cross a seat change or reset.
  function clearInvitation(): void {
    if (invitations) invitations = { turn: invitations.turn + 1 }
  }

  function save(): boolean {
    options.save(structuredClone(room))
    return true
  }

  function act(seat: Seat, action: Action): boolean {
    if (!record(action) || (shared ? seat !== "shared" : seat !== 0 && seat !== 1)) return false
    const by = seat === "shared" ? selected : seat
    const player = room.players[by]
    const pet = room.pet
    switch (action.type) {
      case "switch":
        if (!shared || (action.player !== 0 && action.player !== 1) || action.player === selected) return false
        selected = action.player
        return true
      case "move": {
        if (!validPoint("player", action)) return false
        const friend = room.players[1 - by]
        // Avoid completely hiding a partner when both tap the same spot.
        const dx = action.x - friend.x
        const gap = Math.abs(action.y - friend.y) < 58 ? 81 : 62
        let x = action.x
        if (Math.abs(dx) < gap) {
          const left = friend.x - gap
          const right = friend.x + gap
          const preferLeft = dx < 0 || (dx === 0 && player.x < friend.x)
          x = (preferLeft && left >= bounds.player[0]) || right > bounds.player[1] ? left : right
        }
        if (!hugging && x === player.x && action.y === player.y && expressions[by] === "happy") return false
        player.x = x
        player.y = action.y
        expressions[by] = "happy"
        hugging = false
        return save()
      }
      case "hug":
        if (typeof action.hugging !== "boolean" || hugging === action.hugging) return false
        hugging = action.hugging
        expressions.fill("happy")
        return true
      case "mood":
        if (!choice(action.mood, moods) || (!hugging && action.mood === expressions[by])) return false
        hugging = false
        expressions[by] = action.mood
        return true
      case "wear": {
        const { part, style } = action
        if (part !== "top" && part !== "hat") return false
        if (!index(style, part === "top" ? tops : hats) || style === player[part]) return false
        if (part === "hat" && hatCost(style) > (pet?.hearts ?? 0)) return false
        player[part] = style
        return save()
      }
      case "match": {
        const partner = room.players[1 - by]
        if (partner.top === player.top && partner.hat === player.hat) return false
        partner.top = player.top
        partner.hat = player.hat
        return save()
      }
      case "decorate": {
        const { item, style } = action
        if (typeof item !== "string" || !Object.hasOwn(styles, item)) return false
        const category = item as Category
        if (!index(style, styles[category]) || room.decor[category] === style) return false
        room.decor[category] = style
        return save()
      }
      case "place": {
        const { item } = action
        if (!isFurniture(item) || !validPoint(item, action)) return false
        if (room.layout[item].x === action.x && room.layout[item].y === action.y) return false
        room.layout[item] = { x: action.x, y: action.y }
        return save()
      }
      case "light":
        if (typeof action.night !== "boolean" || room.night === action.night) return false
        room.night = action.night
        return save()
      case "display":
        if (!choice(action.kind, room.keepsakes) || action.kind === room.displayed) return false
        room.displayed = action.kind
        return save()
      case "invite":
      case "acceptInvite":
      case "declineInvite":
      case "cancelInvite": {
        const { kind, turn } = action
        if (!invitations || turn !== invitations.turn || !choice(kind, keepsakeKinds) || room.keepsakes.includes(kind)) return false
        if (Object.keys(action).some(key => key !== "type" && key !== "kind" && key !== "turn")) return false
        const { pending } = invitations
        if (action.type === "invite") {
          if (pending) return false
          invitations = { turn: turn + 1, pending: { kind, by } }
          return true
        }
        if (!pending || kind !== pending.kind) return false
        const sender = !shared && pending.by === seat
        if ((action.type === "cancelInvite") !== sender) return false
        clearInvitation()
        if (action.type === "acceptInvite") playFor?.(kind)
        return true
      }
      case "adopt": {
        const name = petName(action.name)
        if (pet || !name || !index(action.coat, coats)) return false
        room.pet = { name, coat: action.coat, hearts: 0, last: null }
        return save()
      }
      case "rename": {
        const name = petName(action.name)
        if (!pet || !name || name === pet.name) return false
        pet.name = name
        return save()
      }
      case "care": {
        const { task } = action
        if (!pet || !choice(task, tasks) || !canCare(pet, by, task)) return false
        pet.hearts = Math.min(999999, pet.hearts + reward(pet, by))
        pet.last = { by, task }
        return save()
      }
      case "trick":
      case "bunnyHelp": {
        const turn = routine?.turn ?? 0
        if (!pet || action.turn !== turn) return false
        const cue = trickCue(routine)
        const helping = action.type === "bunnyHelp"
        let move: Move
        if (helping) {
          if (shared || !cue || cue.player === by || action.move !== undefined) return false
          move = cue.copy ?? (pet.last?.task === "feed" ? "Hop" : pet.last?.task === "play" ? "Twirl" : "Kiss")
        } else {
          if (cue && !shared && cue.player !== by) return false
          if (!choice(action.move, tricks) || (cue?.copy && action.move !== cue.copy)) return false
          move = action.move
        }
        // A shared screen passes the cue automatically without changing the selected room character.
        if (!routine || !cue) routine = newRoutine(turn, by, trickLength(pet))
        if (!helping && cue && cue.player !== routine.lead) routine.duet = true
        routine.moves.push(move)
        routine.turn++
        return true
      }
      case "reset":
        if (seat === 1 || action.confirm !== true) return false
        room = freshRoom()
        clearInvitation()
        // Invalidate delayed taps even if a new bunny is adopted immediately.
        routine = newRoutine((routine?.turn ?? 0) + 1, 0, 2)
        hugging = false
        expressions.fill("happy")
        selected = 0
        return save()
      default:
        return false
    }
  }

  return {
    view(seat) {
      return {
        ...structuredClone(room), player: seat === "shared" ? selected : seat, moods: [...expressions], hugging,
        ...(room.pet && routine && { routine: structuredClone(routine) }),
        ...(invitations && { invitations: structuredClone(invitations) }),
      }
    },
    act,
    partnerLeft: clearInvitation,
    share() {
      clearInvitation()
      shared = true
    },
  }
}
