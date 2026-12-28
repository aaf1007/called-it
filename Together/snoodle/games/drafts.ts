import type { Client } from "../core.ts"
import type { DraftGame } from "./rounds.ts"
import type { View } from "./server.ts"

// Each pending write names the exact version it replaces. A failed save and
// its queued seal cannot accidentally build on a different phone's change.
function changeId() {
  return crypto.getRandomValues(new Uint32Array(3)).join("-")
}

export function draftQueue(client: Pick<Client<View>, "current" | "send">, game: DraftGame) {
  const { seat, view } = client.current
  const { round } = view[game]
  let observed = view[game].revision
  let head = observed
  let dirty = false
  let generation = 0
  let conflicted = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending: object | undefined
  const sending = new Set<string>()

  function discard() {
    clearTimeout(timer)
    timer = undefined
    pending = undefined
  }

  function flush() {
    if (!pending || conflicted) return
    const fields = pending
    discard()
    if (client.current.seat !== seat || client.current.view[game].round !== round) return
    const revision = head
    const submitted = generation
    const change = changeId()
    head = change
    sending.add(change)
    void client.send({ game, round, type: "draft", revision, change, ...fields }).then((ok) => {
      sending.delete(change)
      if (!ok && head === change) head = observed
      if (ok && submitted === generation && !conflicted) dirty = false
      if (!sending.size && !timer) flush()
    })
  }

  function beginEdit() {
    dirty = true
    generation++
  }

  function save(fields: object, delay = 0) {
    beginEdit()
    discard()
    if (conflicted) return
    pending = fields
    if (delay) {
      timer = setTimeout(() => {
        timer = undefined
        if (!sending.size) flush()
      }, delay)
    } else if (!sending.size) flush()
  }

  // A receipt for this editor leaves the live controls and cursor intact.
  // An independent save may replace only a clean copy, including a screen
  // remounted while the old instance's final request was still in transit.
  function sync() {
    const { revision } = client.current.view[game]
    if (observed === revision) return "unchanged"
    observed = revision
    if (revision && sending.has(revision)) return "unchanged"
    if (dirty) {
      discard()
      conflicted = true
      return "conflict"
    }
    head = revision
    return "refresh"
  }

  function resolve() {
    head = observed
    dirty = false
    conflicted = false
  }

  function commit() {
    discard()
    return { revision: head, change: changeId() }
  }

  return {
    save,
    flush,
    discard,
    sync,
    resolve,
    commit,
    beginStroke: beginEdit,
    get conflicted() {
      return conflicted
    },
  }
}
