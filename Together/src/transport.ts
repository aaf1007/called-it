export interface NativeLaunch {
  selected: string
  progress: Record<string, unknown>
  relay?: string
  players?: [string, string]
  // WebKit has no access to the paid content unless the host explicitly launched that date.
  date?: DateDeck
}

export interface DateDeck {
  id: string
  title: string
  prompts: { id: string; question: string; options: string[] }[]
  mission?: { title: string; steps: string[]; noSpend: string; reunion: string; vote: string; badge: string } | null
}

interface NativeWindow extends Window {
  calledItLaunch?: NativeLaunch
  webkit?: { messageHandlers?: { together?: { postMessage: (value: object) => void } } }
  receiveFromPhone?: (event: Record<string, unknown>) => void
}

const phoneWindow = window as NativeWindow
export const launch = phoneWindow.calledItLaunch
export function phone(value: object): void {
  phoneWindow.webkit?.messageHandlers?.together?.postMessage(value)
}

type Selection = { resolve(name: string | null): void; reject(error: Error): void }
let movieSelection: Selection | undefined
export const movieFiles = launch && phoneWindow.webkit?.messageHandlers?.together ? {
  choose(): Promise<string | null> {
    if (movieSelection) return Promise.resolve(null)
    return new Promise((resolve, reject) => {
      movieSelection = { resolve, reject }
      phone({ t: "chooseMovie" })
    })
  },
  remove(name: string) { phone({ t: "removeMovie", name }) },
} : undefined

export type LinkEvent =
  | { t: "ready"; link?: string }
  | { t: "peer"; code: string }
  | { t: "approved" }
  | { t: "left" }
  | { t: "guestLeft" }
  | { t: "data"; data: unknown }
  | { t: "offline" }
  | { t: "ended"; reason: string; retryable?: boolean }

export interface Link {
  approve(code: string): void
  send(data: object): void
  close(options?: { rejoining?: boolean }): void
}

function randomToken(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, "0")).join("")
}

function seatKey(room: string): string {
  // A reload in this tab can reclaim a seat. Opening a forwarded invite cannot.
  const token = randomToken()
  try {
    const old = sessionStorage.getItem("called-it-seat-" + room)
    if (old && /^[a-f0-9]{32}$/.test(old)) return old
    sessionStorage.setItem("called-it-seat-" + room, token)
  } catch { /* Private browsing may disable storage. The current page can still reconnect. */ }
  return token
}

export function readInvite(url: URL): { id: string; socket: URL } | null {
  const params = new URLSearchParams(url.hash.substring(1))
  const id = params.get("room")
  if (!id || !/^[a-f0-9]{32}$/.test(id) || !["http:", "https:"].includes(url.protocol)) return null
  const socket = new URL("/rooms", url)
  socket.protocol = url.protocol === "https:" ? "wss:" : "ws:"
  // Only the embedded LAN server uses a separate WebSocket port.
  const port = params.get("ws")
  if (port && url.protocol === "http:" && /^\d{1,5}$/.test(port) && Number(port) <= 65535) socket.port = port
  return { id, socket }
}

type Report = (event: LinkEvent) => void

export function joinSocket(invite: { id: string; socket: URL }, receive: Report, hostLink?: string): Link {
  const { id, socket: address } = invite
  const key = hostLink ? randomToken() : seatKey(id)
  let socket: WebSocket
  let reconnect = 0
  let heartbeat = 0
  let retries = 0
  let connected = false
  let ended = false

  function send(message: object): void {
    if (socket?.readyState !== WebSocket.OPEN) return
    if (socket.bufferedAmount > 512 * 1024) { socket.close(); return }
    socket.send(JSON.stringify(message))
  }

  function stop(): void {
    ended = true
    clearInterval(heartbeat)
    clearTimeout(reconnect)
    socket?.close()
  }

  function fail(reason: string, retryable = false): void {
    stop()
    receive({ t: "ended", reason, retryable })
  }

  function closed(full: boolean): void {
    if (full) fail("Both seats are taken. Open your original tab or ask for a new invite.")
    else fail(hostLink ? "The other phone left or the room expired." :
      "This invitation has ended. Ask your partner to open a new room.")
  }

  function connect(): void {
    if (ended) return
    try { socket = new WebSocket(address) }
    catch { fail("Can’t open this room. Check the server address."); return }
    const current = socket
    let heard = performance.now()
    let lastCheck = heard
    heartbeat = window.setInterval(() => {
      const now = performance.now()
      // After suspension, allow queued pongs and one fresh heartbeat to arrive.
      if (now - lastCheck > 9000) heard = now
      lastCheck = now
      if (now - heard > 12000) current.close()
      else if (current.readyState === WebSocket.OPEN) send({ t: "ping" })
    }, 3000)
    current.onopen = () => send({ role: hostLink ? "host" : "guest", id, key, version: 1, resume: connected })
    current.onmessage = ({ data }) => {
      if (ended || typeof data !== "string" || data.length > 100000) return
      heard = performance.now()
      let packet
      try { packet = JSON.parse(data) } catch { return }
      switch (packet?.t) {
        case "ready":
          connected = true
          retries = 0
          receive({ t: "ready", link: hostLink })
          break
        case "approved":
          if (hostLink) receive({ t: "approved" })
          break
        case "peer":
          if (typeof packet.code === "string" && /^[A-F0-9]{4}$/.test(packet.code)) {
            receive({ t: "peer", code: packet.code })
          }
          break
        case "data": receive({ t: "data", data: packet.data }); break
        case "left": receive({ t: "left" }); break
        case "ended": closed(packet.reason === "full"); break
      }
    }
    current.onclose = (event) => {
      clearInterval(heartbeat)
      if (ended) return
      if (event.code === 4001) {
        if (event.reason === "Server stopped") {
          fail(hostLink ? "The room server stopped. Start it again, then invite your partner." :
            "The room server stopped. Ask your partner for a new invite when it restarts.")
          return
        }
        if (hostLink && event.reason === "Guest left") {
          stop()
          receive({ t: "guestLeft" })
          return
        }
        closed(event.reason === "Room full")
        return
      }
      if (retries++ >= (connected ? 100 : 4)) {
        fail("Can’t reach your partner. Check your connection or ask for another invite.", true)
        return
      }
      receive({ t: "offline" })
      reconnect = window.setTimeout(connect, Math.min(3000, 250 * 2 ** retries))
    }
  }

  connect()
  return {
    approve: code => send({ t: "approve", code }),
    send: (data) => send({ t: "data", data }),
    close(options) {
      if (!options?.rejoining) send({ t: "end" })
      stop()
    },
  }
}

export function hostOnline(base: string, receive: Report): Link {
  const id = randomToken()
  const url = new URL("/#room=" + id, base)
  const invite = readInvite(url)
  if (!invite) throw new Error("Invalid relay URL")
  return joinSocket(invite, receive, url.toString())
}

let nativeConnection: { id: string; receive: Report } | null = null

export function hostNearby(receive: Report): Link {
  const id = randomToken()
  nativeConnection = { id, receive }
  phone({ t: "nearby", id })
  return {
    approve: code => phone({ t: "approve", id, code }),
    send: (data) => phone({ t: "data", id, data }),
    close() {
      if (nativeConnection?.id === id) nativeConnection = null
      phone({ t: "end", id })
    },
  }
}

export function installBridge(lifecycle: (active: boolean) => void, saveError: () => void): void {
  phoneWindow.receiveFromPhone = (message) => {
    if (message.t === "movie") {
      const selection = movieSelection
      movieSelection = undefined
      const name = message.name
      if (message.failed) selection?.reject(new Error("Movie import failed"))
      else selection?.resolve(typeof name === "string" && /^[a-f0-9-]{36}\.[a-z0-9]+$/i.test(name) ? name : null)
      return
    }
    if (message.t === "active") { lifecycle(message.active === true); return }
    if (message.t === "saveError") { saveError(); return }
    if (!nativeConnection || message.id !== nativeConnection.id) return
    switch (message.t) {
      case "ready":
        if (typeof message.link === "string") nativeConnection.receive({ t: "ready", link: message.link })
        break
      case "peer":
        if (typeof message.code === "string") nativeConnection.receive({ t: "peer", code: message.code })
        break
      case "approved": nativeConnection.receive({ t: "approved" }); break
      case "left": nativeConnection.receive({ t: "left" }); break
      case "guestLeft": nativeConnection.receive({ t: "guestLeft" }); break
      case "data": nativeConnection.receive({ t: "data", data: message.data }); break
      case "ended": nativeConnection.receive({ t: "ended", reason: String(message.reason) }); break
    }
  }
}
