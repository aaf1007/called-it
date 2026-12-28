import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { test } from "node:test"

const root = resolve(import.meta.dirname, "..")

test("an aliased checkout gives only the nearby page access to the guest WebSocket", t => {
  const folder = mkdtempSync(join(tmpdir(), "Snoodle checkout "))
  t.after(() => rmSync(folder, { recursive: true, force: true }))
  const alias = join(folder, "Source")
  symlinkSync(root, alias, "dir")

  function page(directory: string, entry: "nearby" | "ui") {
    const html = join(folder, entry + ".html")
    execFileSync(process.execPath, [join(directory, "build.mjs"), html, join(directory, entry, "main.ts")])
    return readFileSync(html, "utf8")
  }

  const guest = page(alias, "nearby")
  assert.match(guest.slice(0, 700), /connect-src ws:;/)
  assert.ok(guest === page(root, "nearby"), "The same guest page must ship through either path")
  assert.match(page(alias, "ui").slice(0, 700), /connect-src 'self';/)
})
