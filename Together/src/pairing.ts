import "./pairing.css"
import QRCode from "qrcode"
import { button, element, picture } from "./ui.ts"

export function qrCode(url: string, label: string): HTMLCanvasElement {
  const code = element("canvas", "qr")
  code.setAttribute("aria-label", label)
  void QRCode.toCanvas(code, url, {
    width: 480, margin: 4, color: { dark: "#292323", light: "#ffffff" }, errorCorrectionLevel: "M",
  })
    // Keep the bitmap at 480 pixels but let CSS fit it to the screen.
    .then(() => code.removeAttribute("style"))
    .catch(() => code.remove())
  return code
}

// The Mac code is a public link to the local library. Phone A creates the
// actual room and shows its separate, single-guest invitation.
export function wifiSetup(playHere: () => void): HTMLElement {
  const url = location.origin + "/"
  const page = element("section", "wifi-setup")
  const header = element("header", "wifi-bar")
  header.append(picture("Logo", "wifi-logo", "Called It!"), button("Play on this Mac", playHere, "wifi-here"))
  const guide = element("div", "wifi-guide")
  const lead = element("div", "wifi-lead")
  lead.append(element("h1", "", "Play on two phones"),
    element("p", "", "Join the same trusted Wi-Fi as this Mac. No app downloads needed."))
  const code = element("section", "wifi-card")
  code.append(element("h2", "", "Scan with phone A"), qrCode(url, "Phone A game library QR code"),
    element("p", "", "Or type this address on phone A"), element("strong", "wifi-address", url))
  const steps = element("div", "wifi-steps")
  for (const [art, title, copy] of [
    ["DogPhone", "Phone A", "Scan this code and pick a game. Tap Use our own phones, then Create invite."],
    ["CatPhone", "Phone B", "Scan the new code on phone A and tap Join game."],
  ]) {
    const row = element("div", "wifi-step")
    const instruction = element("div")
    instruction.append(element("h2", "", title), element("p", "", copy))
    row.append(picture(art, "wifi-player"), instruction)
    steps.append(row)
  }
  const match = element("p", "wifi-match")
  match.append(element("strong", "", "Check the four characters. "), "If they match on both phones, tap Let them in on phone A.")
  steps.append(match)
  guide.append(lead, code, steps)
  page.append(header, guide, element("footer", "",
    "Keep this Mac awake and both phone tabs open. Press Return in Terminal to stop playing."))
  return page
}
