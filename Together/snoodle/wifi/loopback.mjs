// Test-only. Exercise the packaged launcher and decode the same two SVGs a
// camera sees. There is no endpoint for retrieving tickets as plain text.
import {join} from "node:path"
import {PassThrough} from "node:stream"
import {pathToFileURL} from "node:url"
import jsQR from "jsqr"
import sharp from "sharp"

async function decode(image) {
  const {data, info} = await sharp(Buffer.from(image)).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  const link = jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data
  if (!/^http:\/\/127\.0\.0\.1:\d+\/wifi#(?:Mia|Sam)\.[\w-]{43}$/.test(link)) throw Error("Expected a loopback QR code.")
  return link
}

export async function launchLoopback(output, {allows, consent = "yes\n"} = {}) {
  const {playLoopback} = await import(pathToFileURL(join(output, "Support/wifi.mjs")))
  const input = new PassThrough()
  const ready = Promise.withResolvers()
  let log = ""
  const done = playLoopback({input, output:{write:message => {log += message}}, allows, showPairing:ready.resolve})
  const stop = async () => {
    if (!input.writableEnded && !input.destroyed) input.end("\n")
    await done
  }
  try {
    input.write(consent)
    const hostURL = await Promise.race([ready.promise, done])
    if (!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(hostURL)) throw Error("Expected a Mac-only pairing address.")
    const response = await fetch(hostURL, {redirect:"error", signal:AbortSignal.timeout(4000)})
    const html = await response.text()
    const codes = html.match(/<svg [^>]*shape-rendering="crispEdges"[^>]*>.*?<\/svg>/gs)
    if (codes?.length !== 2) throw Error("Expected two QR codes on the Mac page.")
    const [mia, sam] = await Promise.all(codes.map(decode))
    return {hostURL, mia, sam, stop, input, done, transcript:() => log}
  } catch (error) {
    await stop()
    throw error
  }
}
