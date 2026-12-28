// One stream per sitting, never part of a projection.
export function dealer(seed: number) {
  let state = seed >>> 0
  function random(limit: number): number {
    // Mulberry32 mixes even adjacent launch seeds before we scale the high bits.
    state = (state + 0x6d2b79f5) >>> 0
    let bits = Math.imul(state ^ (state >>> 15), state | 1)
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61)
    return Math.floor(((bits ^ (bits >>> 14)) >>> 0) / 2 ** 32 * limit)
  }
  function shuffle<T>(items: readonly T[]): T[] {
    // Advance the same stream for every swap. Forking it here let the counter
    // draw its badge and guest from the cook’s container shuffle.
    const cards = [...items]
    for (let i = cards.length - 1; i > 0; i--) {
      const j = random(i + 1)
      ;[cards[i], cards[j]] = [cards[j], cards[i]]
    }
    return cards
  }
  function deck<T>(items: readonly T[]): () => T {
    let queue = shuffle(items)
    const recent: T[] = []
    return () => {
      if (!queue.length) {
        const next = shuffle(items)
        queue = [...next.filter(item => !recent.includes(item)), ...next.filter(item => recent.includes(item))]
      }
      const card = queue.shift()!
      recent.push(card)
      if (recent.length > Math.min(6, items.length - 1)) recent.shift()
      return card
    }
  }
  return { random, shuffle, deck }
}

export type Dealer = ReturnType<typeof dealer>
