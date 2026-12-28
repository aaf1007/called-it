import {record} from "../core.ts"

const tokenFormat = /^[\w-]{43}$/
const ticketFormat = /^(Mia|Sam)\.[\w-]{43}$/
const pendingKey = "snoodle.join.wifi"

// The Mac only serves the marked page on a private IPv4 interface. A QR
// opened in the camera's preview must not use up the ticket before a tap.
export function wifiPage(): boolean {
  if (location.protocol !== "http:" || location.pathname !== "/wifi" || window.top !== window) return false
  const host = location.hostname
  const local = host === "127.0.0.1" ||
    /^(?:10\.\d+|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d+\.\d+$/.test(host)
  return local && !!document.querySelector('meta[name="snoodle-playtest"][content="wifi"]')
}

export class WifiSeat {
  readonly demoId = location.port
  private ticket = ""
  private nonce = ""
  error = ""

  constructor() {
    const scanned = location.hash.slice(1)
    history.replaceState(null,"",location.pathname)
    // A second QR in this tab can be a fragment-only navigation. Run
    // the same startup path to strip the ticket and show the new seat.
    window.addEventListener("hashchange",() => {
      if (location.hash) location.reload()
    })
    try {this.restore(scanned)}
    catch {
      this.ticket = this.nonce = ""
      this.error = "Allow tab storage in your browser, then scan your code again."
    }
  }

  private restore(scanned:string) {
    const saved = sessionStorage.getItem(pendingKey)
    if (saved) {
      try {
        const data:unknown = JSON.parse(saved)
        if (record(data) && typeof data.ticket === "string" && ticketFormat.test(data.ticket) &&
            typeof data.nonce === "string" && (!data.nonce || tokenFormat.test(data.nonce))) {
          this.ticket = data.ticket
          this.nonce = data.nonce
        }
      } catch {
        // A fresh scan can replace incomplete tab state.
      }
    }
    if (scanned && scanned !== this.ticket) {
      this.nonce = ""
      this.ticket = ticketFormat.test(scanned) ? scanned : ""
      if (this.ticket) sessionStorage.setItem(pendingKey,JSON.stringify({ticket:this.ticket,nonce:""}))
      else this.clearAttempt()
    }
  }

  get name() {return this.ticket.split(".")[0]}
  get canJoin() {return !!this.ticket}

  private clearAttempt() {
    sessionStorage.removeItem(pendingKey)
    this.ticket = ""
    this.nonce = ""
  }

  joined() {
    this.clearAttempt()
  }

  close() {
    this.clearAttempt()
    this.error = "This seat has closed. Restart the demo on the Mac and scan a fresh code."
  }

  async claim(): Promise<string | undefined> {
    if (!this.ticket) return
    this.error = ""
    try {
      // Persist before sending. Only this tab can retry a lost response,
      // and the device clears the pair once it has saved the session.
      this.nonce ||= btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
        .replaceAll("+","-").replaceAll("/","_").slice(0,-1)
      const body = JSON.stringify({ticket:this.ticket,nonce:this.nonce})
      sessionStorage.setItem(pendingKey,body)
      const result = await fetch("/seat",{
        method:"POST", headers:{"content-type":"application/json"}, body,
        redirect:"error",mode:"same-origin",credentials:"omit",referrerPolicy:"same-origin",signal:AbortSignal.timeout(8000),
      })
      const reply:unknown = await result.json()
      if (result.status === 410) {
        this.clearAttempt()
        this.error = record(reply) && typeof reply.error === "string" ? reply.error : "Scan a fresh code on the Mac."
        return
      }
      if (result.ok && record(reply) && typeof reply.session === "string" && tokenFormat.test(reply.session)) {
        return reply.session
      }
    } catch {
      // A brief Wi-Fi interruption can clear before the Mac gets the request.
    }
    this.error = "Can’t reach the demo. Check the Wi-Fi and try again in this tab."
  }
}
