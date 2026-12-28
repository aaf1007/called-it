import {mkdirSync} from "node:fs"
import {readFile} from "node:fs/promises"
import {resolve,join} from "node:path"
import {check} from "../core.ts"
import {engine} from "../library.ts"
import {appleCredentials,appleRevocation} from "./apple-revoke.ts"
import {Database} from "./database.ts"
import {service} from "./http.ts"
import {apple,smtp,type Providers} from "./identity.ts"

const env = process.env
const sandbox = process.argv.includes("--sandbox")
const port = Number(env.SNOODLE_PORT ?? 8787)
check(Number.isInteger(port) && port > 0 && port <= 65535, "Set a port between 1 and 65535.")
const origin = sandbox ? "http://127.0.0.1:" + port : env.SNOODLE_ORIGIN
check(origin,"Set SNOODLE_ORIGIN to your public HTTPS origin or use --sandbox for local testing.")
const providers: Providers = {sandbox}
if (!sandbox) {
  const credentials = await appleCredentials(env)
  if (credentials) {
    providers.verify = apple(credentials.bundleId)
    providers.revoke = appleRevocation({...credentials,verify:providers.verify})
  }
  if (env.SMTP_HOST) {
    check(env.SMTP_FROM && env.SMTP_USER && env.SMTP_PASSWORD,"Configure your SMTP sender and credentials.")
    providers.send = smtp({host:env.SMTP_HOST,port:Number(env.SMTP_PORT ?? 465),
      user:env.SMTP_USER,password:env.SMTP_PASSWORD,from:env.SMTP_FROM})
  }
  check(providers.send || providers.verify,"Configure at least one sign-in method.")
}
process.umask(0o077)
const folder = resolve(env.SNOODLE_DATA ?? "data")
mkdirSync(folder,{recursive:true,mode:0o700})
const db = new Database(join(folder, sandbox ? "local-testing.sqlite" : "snoodle.sqlite"))
const server = service(db,engine,providers,{
  origin,appId:env.SNOODLE_APP_ID,install:env.SNOODLE_INSTALL,
  preview:sandbox ? () => readFile(new URL("../../dist/Snoodle.html",import.meta.url),"utf8") : undefined,
})
server.listen(port,"127.0.0.1",() => {
  console.log("Snoodle listening on loopback port " + port)
  if (sandbox) console.log("Local test service only. Use @example.test accounts. No email is sent.")
})
function stop() {
  server.close(() => db.close())
  server.closeIdleConnections()
}
process.once("SIGTERM",stop)
process.once("SIGINT",stop)
