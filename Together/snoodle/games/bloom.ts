import type { Pair } from "../core.ts"
import { shuffle } from "./puzzles.ts"
import { bloomWords, bloomRoot } from "./words.ts"

export const countdownMs = 3000
export const raceMs = 90_000
export const readyMs = 30_000
export const maxTrails = 16
// Budget a poll and one preceding batch before the final upload. With a
// symmetric 600ms RTT that adds up to 1500ms from the last tap to receipt.
export const deliveryMs = 1500
// The oldest word may also have waited locally for the preceding batch.
// This bounds its age without moving the server's reveal deadline.
export const maxTrailAgeMs = 2100

// The dictionary is a compact acyclic word graph. For each node, edges are
// consecutive in letter order. Each 24-bit edge ends with a 17-bit child ID.
function unpack(encoded: string, rootIndex: number) {
  const bytes = atob(encoded),
    edges = new Uint32Array(bytes.length / 3),
    offset = new Uint32Array(rootIndex + 1)
  let node = 1
  for (let j = 0; j < edges.length; j++) {
    const a = j * 3
    edges[j] = (bytes.charCodeAt(a) << 16) | (bytes.charCodeAt(a + 1) << 8) | bytes.charCodeAt(a + 2)
    if (edges[j] & 0x20000) offset[++node] = j + 1
  }
  return { edges, offset }
}
let graph: ReturnType<typeof unpack> | undefined
const positions = Array.from({ length: 16 }, (_, n) => n)
export const near = positions.map((i) =>
  positions.filter((j) => Math.max(Math.abs((i % 4) - (j % 4)), Math.abs((i >> 2) - (j >> 2))) === 1),
)
export function solve(board: string) {
  const { edges, offset } = (graph ??= unpack(bloomWords, bloomRoot))
  const extensions = new Set<string>()

  const results = new Map<string, number[]>()
  function extend(index: number, id: number, used: number, spelling: string, path: number[]) {
    const key = board[index].charCodeAt(0) - 65
    for (let e = offset[id]; ; e++) {
      const edge = edges[e],
        letter = edge >>> 19
      if (letter === key) {
        const text = spelling + board[index],
          child = edge & 0x1ffff
        path.push(index)
        if (edge & 0x40000) {
          if (!results.has(text)) results.set(text, path.slice())
          // Identical letters can follow different routes. Remember each route that
          // can still reach a word, so the next tap can start a fresh trail.
          for (let n = 1; n < path.length; n++) extensions.add(path.slice(0, n).join("."))
        }
        if (child) {
          const mask = used | (1 << index)
          for (const next of near[index]) if (!(mask & (1 << next))) extend(next, child, mask, text, path)
        }
        path.pop()
        return
      }
      if (letter > key || edge & 0x20000) return
    }
  }
  for (const start of positions) extend(start, bloomRoot, 0, "", [])
  return { letters: board, words: results, extensions }
}
// Grow a hidden word along a random path, then fill open cells independently.
// This gives each garden at least one approachable long find.
const anchors =
  "CLOVER BLOOM PLANT PETAL GARDEN SWEET PARTY CANDY BERRY HONEY BRUNCH COOKIE DANCE SPARK PAINT TRAIL LIGHT STARRY CLOUD NIGHT PIANO PAPER DREAM STONE WATER LEMON CHERRY STARS CROWN SMILE PEACH SUGAR BUNNY BEANS BEARS CHARM APPLE CHIPS SHINE SUNSET PICKLE COFFEE CUDDLE TABLE BREAD HEART SHORE BREEZE BEACH LAUGH TOAST HAPPY BLUSH LUCKY SUNNY STORM CABIN RIVER GAMES FLASH MUSIC SLEEP CREAM TOGETHER FLOWER CASTLE MAGIC PIZZA PUPPY SNUGGLE SUNDAY BUTTER STORY FRIEND PENCIL SILVER POCKET SPRING TIGER TULIP GINGER SCARF HIKING GHOST CHAIR ORANGE PASTA SUMMER WISHES WINGS CIDER CIRCLE CANDLE KITCHEN CAMERA MOVIE PEARL WINTER MAPLE GALAXY OCEAN GUESS".split(
    " ",
  )
const common = new Set(
  "ACE ACT AIR ALL AND ANT ANY APP ARE ARM ART ASK ATE BAD BAG BAR BAT BED BEE BIG BIT BLUE BOAT BOX BOY BUG BUS BUY CAN CAR CAT COLD COME COOK COOL CUP CUT DAY DEAR DID DOG DOT DRY EAR EAST EAT END EYE FACE FAN FAR FAST FAT FEEL FEET FEW FINE FIT FLY FOR FUN GAS GET GIRL GOD GOT HAD HAS HAT HEAR HER HERE HIM HIT HOT ICE ITS KEY KID LATE LAW LEG LET LIE LINE LIP LOG LOT LOVE MAN MAP MAY MEET MEN MIND MOM MOON NEW NET NOSE NOT NOW NUT OAT OFF OLD ONE ORANGE OUR OUT PAN PARK PART PAY PEN PET PIE PIG PIN PIT PLAY PUT RAIN RAN RAT READ RED REST RIDE RING ROAD ROCK ROSE RUN SAD SALT SAT SEA SEE SET SHE SHIP SIDE SIT SKY SLOW SMALL SNOW SOFT SON STAR STAY SUN TAKE TEA TEN THE TIE TIN TOP TOY TREE TRY TWO USE VAN WAS WAY WEAR WET WIN WISH YES YET YOU".split(
    " ",
  ),
)
const vowels = "AAAAAEEEEEEEIIIIOOOOUU"
const consonants = "BBCCCDDDDFFGGHHHJKLLLLMMNNNNNNPPQRRRRRRSSSSSSTTTTTTTVWWXYYZ"
const choose = <T>(a: ArrayLike<T>): T => a[Math.floor(Math.random() * a.length)]
function sample() {
  const cells: string[] = Array(16).fill(""),
    anchor = choose(anchors)
  let tile = choose(positions)
  for (const ch of anchor) {
    if (tile === undefined) return null
    cells[tile] = ch
    tile = choose(near[tile].filter((n) => !cells[n]))
  }
  let need = 6 + Math.floor(Math.random() * 2) - cells.filter((x) => x && vowels.includes(x)).length
  for (const p of shuffle(positions.filter((n) => !cells[n]))) {
    const pool = need > 0 ? vowels : consonants
    let c = choose(pool)
    for (let n = 0; n < 10 && cells.filter((v) => v === c).length >= 2; n++) c = choose(pool)
    cells[p] = c
    if (vowels.includes(c)) need--
  }
  if (cells.includes("Q") && !near[cells.indexOf("Q")].some((n) => cells[n] === "U")) return null
  const letters = cells.join("")
  const { words } = solve(letters)
  if (!words.has(anchor) || words.size < 45) return null
  let simple = 0,
    long = 0
  for (const w of words.keys()) {
    if (common.has(w)) simple++
    if (w.length >= 5) long++
  }
  return simple >= 4 && long >= 6 ? letters : null
}

export function deal(previous: string) {
  for (let attempt = 0; attempt < 80; attempt++) {
    const letters = sample()
    if (letters && letters !== previous) return letters
  }
  const fallback = "STARLOVEPINEDUST"
  return previous === fallback ? [...fallback].reverse().join("") : fallback
}

export function score(finds: Pair<string[]>) {
  const shared = new Set(finds[0].filter((word) => finds[1].includes(word)))
  const unique = finds.map((list) =>
    list.filter((word) => !shared.has(word)).sort((a, b) => b.length - a.length || a.localeCompare(b)),
  )
  const lengths = unique.map((list) => list[0]?.length ?? 0)
  const leader = lengths[0] === lengths[1] ? -1 : Number(lengths[0] < lengths[1])
  const points = unique.map((list, i) => list.join("").length + (leader === i ? 5 : 0))
  const winner = points[0] === points[1] ? -1 : Number(points[0] < points[1])
  return { shared: [...shared], unique, leader, points, winner }
}

// Verify one submitted path directly against the graph. Never trust a word or
// a claimed score from a phone. A longer submission also credits its prefixes.
export function pathWords(letters: string, path: unknown): string[] | null {
  if (!Array.isArray(path) || path.length < 3 || path.length > 16) return null
  const { edges, offset } = (graph ??= unpack(bloomWords, bloomRoot))
  const words: string[] = []
  let node = bloomRoot,
    used = 0,
    last = -1,
    word = ""
  for (const tile of path) {
    if (
      !Number.isInteger(tile) ||
      tile < 0 ||
      tile >= 16 ||
      !node ||
      used & (1 << tile) ||
      (last !== -1 && !near[last].includes(tile))
    )
      return null
    word += letters[tile]
    used |= 1 << tile
    last = tile
    const key = letters.charCodeAt(tile) - 65
    for (let i = offset[node]; ; i++) {
      const edge = edges[i],
        letter = edge >>> 19
      if (letter === key) {
        if (edge & 0x40000) words.push(word)
        node = edge & 0x1ffff
        break
      }
      if (letter > key || edge & 0x20000) return null
    }
  }
  return words.at(-1) === word ? words : null
}

export type Board = ReturnType<typeof solve>
export const centre = (tile: number) => [47 + 84 * (tile % 4), 47 + 84 * Math.floor(tile / 4)]

// Use the whole key for a tap. On a swipe, leave a corridor between the
// corners of the two neighbouring keys for diagonal movement.
export function tileAt(x: number, y: number, firstTouch: boolean) {
  const col = Math.round((x - 47) / 84)
  const row = Math.round((y - 47) / 84)
  if (col < 0 || col > 3 || row < 0 || row > 3) return -1
  const tile = col + 4 * row
  const [cx, cy] = centre(tile)
  const hit = firstTouch
    ? Math.max(Math.abs(x - cx), Math.abs(y - cy)) <= 38
    : Math.hypot(x - cx, y - cy) <= 34
  return hit ? tile : -1
}

export function spelling(board: Board, path: number[]) {
  return path.map((tile) => board.letters[tile]).join("")
}

// A separate tap can start a fresh word. A swipe stays on its trail until lift.
// Check reachability by tile path, since two routes to CAT may have different exits.
export function step(board: Board, path: number[], tile: number, newTouch: boolean) {
  const word = spelling(board, path)
  const adjacent = path.length === 0 || near[path[path.length - 1]].includes(tile)
  const next = path.concat(tile)
  if (newTouch && !adjacent && path.at(-1) !== tile) return { path: [tile], message: "" }
  if (newTouch && board.words.has(word)) {
    const extendsTrail =
      adjacent &&
      !path.includes(tile) &&
      (board.words.has(word + board.letters[tile]) || board.extensions.has(next.join(".")))
    if (!extendsTrail) return { path: [tile], message: "" }
  }
  if (path.at(-1) === tile) return { path, message: "" }
  if (path.at(-2) === tile) return { path: path.slice(0, -1), message: "" }
  if (path.includes(tile)) return { path, message: "Use each tile once per word." }
  if (!adjacent) return { path, message: "Choose a touching letter." }
  return { path: next, message: "" }
}

export function lift(board: Board, path: number[], swiped: boolean) {
  if (!swiped && (path.length < 3 || board.extensions.has(path.join(".")))) return { path, message: "" }
  const word = spelling(board, path)
  const message =
    word.length < 3
      ? "Use at least 3 letters."
      : board.words.has(word)
        ? ""
        : word + " isn’t in the word list."
  return { path: [], message }
}
