import assert from "node:assert/strict"
import {execFileSync, spawn} from "node:child_process"
import {once} from "node:events"
import {mkdtemp, readFile, readdir, rm} from "node:fs/promises"
import {tmpdir} from "node:os"
import {dirname, join} from "node:path"
import {after, test} from "node:test"
import {chromium, webkit} from "@playwright/test"

const folder = await mkdtemp(join(tmpdir(), "Snoodle playtest "))
after(() => rm(folder, {recursive:true, force:true}))
execFileSync(process.execPath, [join(import.meta.dirname, "package.mjs"), folder])

async function launch(t) {
  const child = spawn(join(folder, "Play Snoodle.command"), [], {
    cwd: tmpdir(), stdio: ["pipe", "pipe", "inherit"],
    env: {PATH: dirname(process.execPath) + ":/usr/bin:/bin"},
  })
  const exit = once(child, "exit")
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL")
    await exit
  })
  const [chunk] = await once(child.stdout, "data", {signal: AbortSignal.timeout(5000)})
  const urls = chunk.toString().match(/https?:\/\/\S+/g)
  assert.equal(urls?.length, 1)
  assert.match(urls[0], /^http:\/\/127\.0\.0\.1:\d+\/play$/)
  const {origin} = new URL(urls[0])
  const get = (path, headers) => fetch(origin + path, {headers, signal: AbortSignal.timeout(4000)})
  const post = (path, data, session) => fetch(origin + "/v1/" + path, {
    method:"POST", headers:{"content-type":"application/json", authorization:"Bearer " + (session || "")},
    body:JSON.stringify(data), signal:AbortSignal.timeout(4000),
  })
  async function stop(action) {
    if (action === "Return") child.stdin.write("\n")
    else if (action === "EOF") child.stdin.end()
    else child.kill(action)
    assert.deepEqual(await exit, [0, null])
    await assert.rejects(get("/play"))
  }
  return {origin, get, post, stop}
}

test("standalone bundle limits framing and sign-in to the local sandbox", {timeout:15000}, async t => {
  assert.deepEqual((await readdir(folder)).sort(), ["Play Snoodle.command", "Play on two phones.command", "Start here.txt", "Support"])
  const guide = await readFile(join(folder, "Start here.txt"), "utf8")
  assert.match(guide, /Play Snoodle\.command/)
  assert.match(guide, /Play on two phones\.command/)
  assert.match(guide, /unencrypted/)
  const code = await readFile(join(folder, "Support/server.mjs"), "utf8")
  assert.doesNotMatch(code, /nodemailer|appleid\.apple\.com|SMTP_HOST|SNOODLE_ORIGIN|node_modules/)
  const {get, post, origin, stop} = await launch(t)
  assert.equal((await get("/play")).headers.get("x-frame-options"), "DENY")
  for (const id of ["A", "B"]) {
    const response = await get("/app?phone=" + id)
    assert.equal(response.headers.get("x-frame-options"), "SAMEORIGIN")
    assert.equal(response.headers.get("content-security-policy"), "frame-ancestors 'self'")
    assert.equal(response.headers.get("cache-control"), "no-store")
    assert.match(await response.text(), /snoodle-preview-invite/)
  }
  for (const path of ["/app", "/app?phone=C", "/app?phone=A&extra", "/server.mjs"]) {
    assert.equal((await get(path)).status, 404)
  }
  assert.equal((await get("/play", {origin:"https://example.test"})).status, 403)
  const info = await post("info", {})
  assert.equal(info.headers.get("x-frame-options"), "DENY")
  assert.deepEqual(await info.json(), {sandbox:true, apple:false, email:true, origin})
  assert.equal((await post("begin", {method:"email", email:"a@example.org"})).status, 400)
  const {key, testCode} = await (await post("begin", {method:"email", email:"a@example.test"})).json()
  const {session} = await (await post("verify", {key, proof:testCode})).json()
  assert.equal((await post("sync", {}, session)).status, 200)
  await stop("Return")
  const fresh = await launch(t)
  assert.equal((await fresh.post("sync", {}, session)).status, 401)
  await fresh.stop("EOF")
})

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  test("stops on " + signal, {timeout:8000}, async t => (await launch(t)).stop(signal))
}

async function click(frame, ...ids) {
  for (const id of ids) await frame.locator('[data-sn="' + id + '"]').click()
}

async function signIn(frame, id) {
  await frame.locator("[name=email]").fill(id.toLowerCase() + "@example.test")
  await click(frame, "email")
  await frame.locator("[name=otp]").waitFor()
  const code = (await frame.locator(".test-code").innerText()).match(/\d{8}/)[0]
  await frame.locator("[name=otp]").fill(code)
  await click(frame, "verify")
}

for (const [engine, sender, receiver, width] of [[chromium, "A", "B", 1200], [webkit, "B", "A", 320]]) {
  test(engine.name() + " pairs " + sender + " to " + receiver + " through the UI at " + width, {timeout:45000}, async t => {
    const {origin, stop} = await launch(t)
    const browser = await engine.launch()
    t.after(() => browser.close())
    const page = await browser.newPage({viewport:{width, height:width === 320 ? 660 : 920}})
    page.setDefaultTimeout(8000)
    const errors = []
    page.on("pageerror", error => errors.push(error.message))
    page.on("console", message => {
      if (message.type() === "error") errors.push(message.text())
    })
    await page.route("**/*", route => {
      if (new URL(route.request().url()).origin === origin) return route.continue()
      errors.push("Unexpected external request")
      return route.abort()
    })
    await page.goto(origin + "/play")
    // Only the two app frames can offer a local invite, and only a click can open it.
    await page.evaluate(() => {
      const source = document.querySelector("iframe").contentWindow
      const key = "/invite#" + "x".repeat(43)
      const type = "snoodle-preview-invite"
      const url = location.origin + key
      for (const message of [
        {source:window, origin:location.origin, data:{type, url}},
        {source, origin:"https://example.test", data:{type, url}},
        {source, origin:location.origin, data:{type, url:"https://example.test" + key}},
        {source, origin:location.origin, data:{type, url:url + "!"}},
      ]) window.dispatchEvent(new MessageEvent("message", message))
    })
    assert.equal(await page.locator("#invite").isVisible(), false)
    const phone = id => page.frameLocator("#" + id + " iframe")
    const select = async id => {
      if (width === 320) await page.locator('[aria-controls="' + id + '"]').click()
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.getByRole("button", {name:"How to pair"}).click()
    await page.getByRole("button", {name:"Got it"}).click()
    await select(sender)
    const owner = phone(sender)
    const guest = phone(receiver)
    await click(owner, "createHome")
    await owner.locator("[name=name]").fill("Mia")
    await click(owner, "next", "skip", "skip", "create")
    await signIn(owner, sender)
    await click(owner, "create")
    await owner.locator(".sn-qr").waitFor()
    await page.reload()
    await select(sender)
    await owner.getByRole("button", {name:/Prepare invite/i}).click()
    const send = page.getByRole("button", {name:"Open on Phone " + receiver})
    await send.waitFor()
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.getByRole("button", {name:"Dismiss invitation"}).click()
    await owner.getByRole("button", {name:/Prepare invite/i}).click()
    await send.waitFor()
    assert.equal(await guest.locator("[data-sn=createHome]").count(), 1)
    await send.click()
    await guest.locator("[name=guestName]").fill("Jo")
    await click(guest, "request")
    await signIn(guest, receiver)
    await click(guest, "request")
    await select(sender)
    await click(owner, "approve")
    await owner.locator(".mix-deck").waitFor()
    await select(receiver)
    await guest.locator(".mix-deck").waitFor()
    assert.deepEqual(errors, [])
    await page.close()
    await stop("Return")
  })
}

for (const engine of [chromium, webkit]) {
  test(engine.name() + " opens a separate demo couple and keeps the original setup intact", {timeout:35000}, async t => {
    const {origin, stop} = await launch(t)
    const browser = await engine.launch()
    t.after(() => browser.close())
    const page = await browser.newPage({viewport:{width:1040,height:900}})
    page.setDefaultTimeout(7000)
    const errors = []
    page.on("pageerror", error => errors.push(error.message))
    await page.goto(origin + "/play")
    const a = page.frameLocator("#A iframe")
    const b = page.frameLocator("#B iframe")
    await click(a, "createHome")
    await a.locator("[name=name]").fill("Jules")
    await click(a, "next")
    await page.getByRole("button", {name:"Try Mia & Sam"}).click()
    await a.locator(".mix-deck").waitFor()
    await b.locator(".mix-deck").waitFor()
    assert.equal(await page.locator("#A h2 span").innerText(), "Mia")
    assert.equal(await page.locator("#B h2 span").innerText(), "Sam")
    assert.equal(await page.evaluate(() => localStorage.length), 0)
    await click(b, "inbox", "letter/mail-1", "spot/0")
    assert.doesNotMatch(await b.locator("body").innerText(), /the warm side/)
    await click(b, "spot/1","heart")
    await a.getByText("1/3", {exact:true}).waitFor()
    await page.reload()
    await b.getByText("1/3", {exact:true}).waitFor()
    await page.setViewportSize({width:320,height:660})
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.getByRole("button", {name:"My phones"}).click()
    await click(a, "createHome")
    assert.equal(await a.locator("[name=name]").inputValue(), "Jules")
    await page.getByRole("button", {name:"Try Mia & Sam"}).click()
    await a.getByText("1/3", {exact:true}).waitFor()
    await click(a, "settings", "keepsakes", "leave", "unlink")
    await a.getByText("Make a home for two", {exact:true}).waitFor()
    await page.getByRole("button", {name:"My phones"}).click()
    await a.locator('[data-sn="createHome"]').waitFor()
    await page.getByRole("button", {name:"Try Mia & Sam"}).click()
    await a.getByText("0/3", {exact:true}).waitFor()
    await page.locator('[aria-controls="B"]').click()
    await b.locator(".mix-deck").waitFor()
    assert.equal(await page.evaluate(() => localStorage.length), 0)
    assert.deepEqual(errors, [])
    await stop("Return")
  })
}
