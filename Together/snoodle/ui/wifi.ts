import {record} from "../core.ts"

const ticketFormat = /^[\w-]{43}$/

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
  private ticket = location.hash.slice(1)
  error = ""

  constructor() {
    history.replaceState(null,"",location.pathname)
    if (!ticketFormat.test(this.ticket)) this.ticket = ""
  }

  get canJoin() {return !!this.ticket}

  close() {
    this.ticket = ""
    this.error = "This seat has closed. Restart the demo on the Mac and scan a fresh code."
  }

  async claim(): Promise<string | undefined> {
    if (!this.ticket) return
    this.error = ""
    try {
      const result = await fetch("/seat",{
        method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({ticket:this.ticket}),
        redirect:"error",mode:"same-origin",credentials:"omit",referrerPolicy:"same-origin",signal:AbortSignal.timeout(8000),
      })
      if (result.status === 410) {
        this.ticket = ""
        this.error = "This code has already been used or expired. Return to the original tab or restart the demo on the Mac."
        return
      }
      const body:unknown = await result.json()
      if (result.ok && record(body) && typeof body.session === "string" && ticketFormat.test(body.session)) {
        this.ticket = ""
        return body.session
      }
    } catch {
      // A brief Wi-Fi interruption can clear before the Mac gets the request.
    }
    this.error = "Can’t reach the demo. Check that both phones and the Mac are still on the same Wi-Fi."
  }
}
