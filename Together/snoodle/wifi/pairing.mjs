import QRCode from "qrcode/lib/core/qrcode.js"
import svg from "qrcode/lib/renderer/svg-tag.js"
import {faceSVG} from "../art.ts"

// Encode on the Mac. Neither the tickets nor the phone URLs appear in page
// links, image requests, Terminal output or a third-party QR service.
export function pairingPage(origin, seats) {
  const cards = seats.map(({name, ticket}, index) => {
    const code = QRCode.create(origin + "/wifi#" + ticket, {errorCorrectionLevel:"M"})
    const image = svg.render(code, {margin:4, width:(code.modules.size + 8) * 7})
    return `<section>
      <h2>${faceSVG(index, index ? "wink" : "open")}${name}</h2>
      <div role="img" aria-label="Scan to play as ${name}">${image}</div>
    </section>`
  })
  return `<!doctype html>
<html lang="en"><head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Snoodle · Play on two phones</title>
  <link rel="stylesheet" href="/wifi.css">
</head><body><main>
  <header>
    <b>snoodle</b>
    <h1>Scan a different code on each phone</h1>
    <p><strong>Demo ${new URL(origin).port}</strong> · Check that both phones show this number.</p>
    <p>Join the same private Wi-Fi as this Mac. Each code works once.</p>
  </header>
  <div class="phones">${cards.join("")}</div>
  <footer>
    <p>Play as Mia and Sam. Keep both tabs open and this Mac awake.</p>
    <p>HTTP is unencrypted. Use made-up details only.</p>
    <p>Press <strong>Return</strong> in Terminal to end the demo. It lasts up to two hours.</p>
  </footer>
</main></body></html>`
}
