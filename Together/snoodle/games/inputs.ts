import type { Client } from "../core.ts"
import { deliveryMs, maxTrails, readyMs } from "./bloom.ts"
import { maxRotations, nextHop, owner, traceStars } from "./puzzles.ts"
import { first } from "./rounds.ts"
import type { View } from "./server.ts"

type Phone = Pick<Client<View>, "current" | "send">

// A poll and a write occupy the same serial transport. Until a receipt
// arrives, accumulate new input locally instead of serializing every tap.
function batches<T>(
  limit: number,
  send: (items: T[]) => Promise<boolean>,
  settled: (items: T[], ok: boolean) => void,
) {
  const pending: T[] = []
  let sent = 0
  function submit() {
    const batch = pending.slice(sent, sent + limit)
    sent += batch.length
    void send(batch).then((ok) => {
      pending.splice(0, batch.length)
      sent -= batch.length
      settled(batch, ok)
      if (!sent && pending.length) submit()
    })
  }
  function add(item: T) {
    pending.push(item)
    if (!sent) submit()
  }
  // Hand off all remaining input before navigation, suspension or an
  // explicit finish, while this client still belongs to the same seat.
  function flush() {
    while (pending.length > sent) submit()
  }
  return { pending, add, flush }
}

interface Find {
  word: string
  path: number[]
  at: number
  retried?: boolean
}

export function trailQueue(client: Phone, settled: (failed: string[]) => void) {
  const {
    seat,
    view: {
      bloom: { round },
    },
  } = client.current
  const pending = new Set<string>()
  const failed: Find[] = []
  const queue = batches<Find>(
    maxTrails,
    async (batch) => {
      const {
        seat: currentSeat,
        view: { bloom },
      } = client.current
      if (currentSeat !== seat || bloom.round !== round || bloom.complete) return false
      const trails = batch.map(({ path, at }) => ({ path, at }))
      return client.send({ game: "bloom", round, type: "trails", trails })
    },
    (batch, ok) => {
      if (!ok) failed.push(...batch.filter((find) => !find.retried))
      const words = batch.map((find) => find.word)
      for (const word of words) pending.delete(word)
      settled(ok ? [] : words)
    },
  )

  function collect(find: Find) {
    const { bloom } = client.current.view
    if (pending.has(find.word) || bloom.mine.includes(find.word)) return false
    pending.add(find.word)
    queue.add(find)
    return true
  }

  // A disconnect can strand the second batch behind the first. The next
  // projection tells us which words actually arrived. Retry only missing
  // words once, with the original times and only on the original board.
  function sync() {
    if (!failed.length) return
    const {
      now,
      seat: currentSeat,
      view: { bloom },
    } = client.current
    const missing = failed.splice(0)
    if (seat !== currentSeat || round !== bloom.round || bloom.complete || bloom.stopped[seat]) return
    if (now >= bloom.end + deliveryMs) return
    for (const find of missing) collect({ ...find, retried: true })
  }

  return { collect, pending, sync, flush: queue.flush }
}

export function readyControl(client: Pick<Client<View>, "current" | "send" | "now">) {
  const { seat } = client.current
  let sending = false
  let requestedUntil = 0
  let releasedUntil = 0
  async function toggle() {
    const { bloom } = client.current.view
    if (client.current.seat !== seat || bloom.phase !== "ready" || sending) return
    sending = true
    const ready = !bloom.ready[seat]
    const at = Math.floor(client.now())
    // Remember the expiry before the receipt so an immediate departure is
    // ordered behind the ready request, even on a slow connection.
    if (ready) requestedUntil = at + readyMs
    try {
      const cancel = ready ? {} : { until: bloom.readyUntil }
      await client.send({ game: "bloom", round: bloom.round, type: "ready", ready, at, ...cancel })
    } finally {
      sending = false
      requestedUntil = 0
    }
  }
  function leave() {
    const { bloom } = client.current.view
    const until = requestedUntil || (bloom.ready[seat] ? bloom.readyUntil : 0)
    if (!until || until === releasedUntil || bloom.phase !== "ready" || client.current.seat !== seat) return
    releasedUntil = until
    void client.send({ game: "bloom", round: bloom.round, type: "leave", until })
  }
  return { toggle, leave }
}

export function starQueue(client: Phone, changed: () => void) {
  const {
    seat,
    view: {
      stars: { round },
    },
  } = client.current
  const queue = batches<{ tile: number; turn: number }>(
    maxRotations,
    async (moves) => {
      const {
        seat: currentSeat,
        view: { stars },
      } = client.current
      if (seat !== currentSeat || stars.round !== round || stars.complete) return false
      return client.send({ game: "stars", round, type: "rotations", moves })
    },
    changed,
  )
  function preview() {
    const { stars } = client.current.view
    const turns = stars.turns.slice()
    // Applying absolute destinations also works during the update just
    // before send() resolves, when the receipt is already in the projection.
    if (stars.round === round && !stars.complete) {
      for (const { tile, turn } of queue.pending) turns[tile] = (turn + 1) % 4
    }
    return turns
  }
  function rotate(tile: number) {
    const turns = preview()
    if (owner(tile) !== seat || traceStars(turns).connected) return
    queue.add({ tile, turn: turns[tile] })
    changed()
  }
  return { rotate, preview, flush: queue.flush }
}

// A mover cannot predict hidden puddles. Apply rapid hops in order using
// each receipt's position, stopping at a splash or a locked cottage.
export function hopQueue(client: Phone) {
  const {
    seat,
    view: {
      bunny: { round },
    },
  } = client.current
  const directions: number[] = []
  let active = true
  async function move() {
    while (active && directions.length) {
      const {
        seat: currentSeat,
        view: { bunny },
      } = client.current
      const direction = directions[0]
      if (
        seat !== currentSeat ||
        bunny.round !== round ||
        bunny.complete ||
        nextHop(bunny.position, direction) === null
      )
        break
      const ok = await client.send({ game: "bunny", round, type: "hop", moves: bunny.moves, direction })
      if (!ok || bunny.position === client.current.view.bunny.position) break
      directions.shift()
    }
    directions.length = 0
  }
  function tap(direction: number) {
    if (!active) return
    if (seat === first(round)) {
      const { moves } = client.current.view.bunny
      void client.send({ game: "bunny", round, type: "guide", moves, direction })
    } else if (directions.push(direction) === 1) void move()
  }
  return {
    tap,
    destroy() {
      active = false
    },
  }
}
