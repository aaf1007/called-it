import { build } from "esbuild"
import { chmod, copyFile, mkdir } from "node:fs/promises"
import { fileURLToPath } from "node:url"

process.chdir(fileURLToPath(new URL("../", import.meta.url)))
const output = "dist/CalledItRelay"
await mkdir(output + "/dist", { recursive: true })
await build({
  entryPoints: ["server/start.mjs", "server/wifi.mjs"],
  outdir: output + "/server", outExtension: { ".js": ".mjs" },
  platform: "node", target: "node24", format: "esm", bundle: true,
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
})
await copyFile("dist/Together.html", output + "/dist/Together.html")
await copyFile("node_modules/ws/LICENSE", output + "/ws-license.txt")
await copyFile("node_modules/qrcode/license", output + "/qrcode-license.txt")
await copyFile("node_modules/dijkstrajs/LICENSE.md", output + "/dijkstrajs-license.txt")
const launcher = "Play on Wi-Fi.command"
await copyFile("server/" + launcher, output + "/" + launcher)
await chmod(output + "/" + launcher, 0o755)
await copyFile("server/README.md", output + "/README.md")
console.log("Standalone room server in " + output)
