import {execFileSync} from "node:child_process"
import {mkdtemp, readFile, rm} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {engine} from "../library.ts"
import {Database} from "../service/database.ts"
import {service} from "../service/http.ts"

const port = Number(process.argv[2])
const dir = await mkdtemp(join(tmpdir(), "snoodle-e2e-"))
const target = join(dir, "phone.html")
let html
try {
  execFileSync(process.execPath, ["build.mjs",target])
  html = await readFile(target,"utf8")
} finally {
  await rm(dir,{recursive:true,force:true})
}
const db = new Database(":memory:")
const server = service(db, engine, {sandbox:true}, {
  origin:"http://127.0.0.1:" + port,
  preview:async () => html,
})
server.listen(port,"127.0.0.1")
const stop = () => server.close(() => db.close())
process.once("SIGTERM",stop)
process.once("SIGINT",stop)
