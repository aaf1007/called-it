import { readFile } from "node:fs/promises"
import { createRelay } from "./relay.mjs"

const page = await readFile(new URL("../dist/Together.html", import.meta.url))
const host = process.env.HOST ?? "127.0.0.1"
const port = Number(process.env.PORT || 7480)
const certificate = process.env.TLS_CERT_FILE
const privateKey = process.env.TLS_KEY_FILE
if (!!certificate !== !!privateKey) throw new Error("Provide both TLS_CERT_FILE and TLS_KEY_FILE for HTTPS.")
const tls = certificate ? { cert: await readFile(certificate), key: await readFile(privateKey) } : undefined
const relay = createRelay({ page, tls })

relay.server.listen(port, host, () => {
  const protocol = tls ? "https" : "http"
  console.log("Called It is ready on " + protocol + "://" + host + ":" + relay.server.address().port + "/")
})
process.once("SIGINT", () => void relay.close())
process.once("SIGTERM", () => void relay.close())
