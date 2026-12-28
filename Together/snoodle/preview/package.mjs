import {build} from "esbuild"
import {chmod, copyFile, mkdir, readFile, writeFile} from "node:fs/promises"
import {join, resolve} from "node:path"
import {packageWifi} from "../wifi/package.mjs"

if (!process.argv[2]) throw Error("Usage: node snoodle/preview/package.mjs <output-directory>")
const output = resolve(process.argv[2])
const support = join(output, "Support")
const source = path => new URL(path, import.meta.url)
const app = await readFile(source("../../dist/Snoodle.html"))
if (!app.includes("snoodle-preview-invite") || !app.includes("snoodle-playtest")) throw Error("Rebuild Snoodle.html with preview support first.")

// The sandbox uses identity.ts but never constructs its email or Apple providers.
// Let esbuild drop both imports and fail the package if any dependency survives.
const bundle = await build({
  absWorkingDir: import.meta.dirname, entryPoints: ["server.mjs"], bundle: true, write: false,
  platform: "node", target: "node24.2", format: "esm", metafile: true, minify: true,
  plugins: [{name: "sandbox", setup(builder) {
    builder.onResolve({filter: /^(jose|nodemailer)$/}, ({path}) => ({path, external: true, sideEffects: false}))
  }}],
})
const [server] = Object.values(bundle.metafile.outputs)
if (server.imports.some(entry => !entry.path.startsWith("node:")) ||
    Object.keys(server.inputs).some(file => file.includes("node_modules/"))) {
  throw Error("The playtest service must use only Snoodle and Node built-ins.")
}

await mkdir(support, {recursive: true})
await writeFile(join(support, "server.mjs"), bundle.outputFiles[0].contents)
await writeFile(join(support, "Snoodle.html"), app)
for (const file of ["play.html", "play.css", "play.js"]) await copyFile(source(file), join(support, file))
for (const [name, file] of [["qrcode", "license"], ["dijkstrajs", "LICENSE.md"]]) {
  await copyFile(source("../../node_modules/" + name + "/" + file), join(support, name + "-license.txt"))
}
const launcher = "Play Snoodle.command"
await copyFile(source("Start here.txt"), join(output, "Start here.txt"))
await copyFile(source(launcher), join(output, launcher))
await chmod(join(output, launcher), 0o755)
await packageWifi(output)
console.log(join(output, launcher))
console.log(join(output, "Play on two phones.command"))
