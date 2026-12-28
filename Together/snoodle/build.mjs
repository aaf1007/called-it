import {build} from "esbuild"
import {createHash} from "node:crypto"
import {mkdir,readFile,realpath,writeFile} from "node:fs/promises"
import {dirname,resolve} from "node:path"
import {fileURLToPath} from "node:url"

// Xcode can supply /tmp while Node resolves the same checkout under /private/tmp.
const base = await realpath(fileURLToPath(new URL(".",import.meta.url)))
const target = process.argv[2] || resolve(base,"../dist/Snoodle.html")
const entry = await realpath(resolve(base,process.argv[3] || "ui/main.ts"))
const result = await build({
  entryPoints:[entry], absWorkingDir:base, bundle:true, format:"iife", platform:"browser",
  target:["safari17","chrome110"], loader:{".woff2":"dataurl"}, charset:"utf8",
  outdir:"memory", minify:true, write:false, legalComments:"inline",
})
const css = result.outputFiles.find(f=>f.path.endsWith(".css")).text
const js = result.outputFiles.find(f=>f.path.endsWith(".js")).text.replaceAll("</script","<\\/script")
const hash = createHash("sha256").update(js).digest("base64")
// The guest room listens on a separate WebSocket port on the same phone.
// The main application never needs browser access to another host.
const connect = entry === resolve(base,"nearby/main.ts") ? "ws:" : "'self'"
const policy = `default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src ${connect}; base-uri 'none'; form-action 'none'; object-src 'none'`
const licenses = await Promise.all(["fredoka","nunito"].map(name =>
  readFile(resolve(base,"../../Design/Snoodle/Web/Fonts/" + name + "-LICENSE.txt"),"utf8")))
const html = `<!doctype html><html lang="en"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="referrer" content="no-referrer"><title>Snoodle</title>
<style>${css}</style></head><body class="sn">
<main id="app"></main><section id="cover" aria-modal="true" role="dialog" hidden></section>
<aside id="toast" aria-live="polite" hidden></aside>
<script>${js}</script></body></html>
<!--${licenses.join("\n").replaceAll("--","- -")}-->`
await mkdir(dirname(target),{recursive:true})
await writeFile(target,html)
console.log("Snoodle bundle: " + (Buffer.byteLength(html)/1024).toFixed(0) + " KiB")
