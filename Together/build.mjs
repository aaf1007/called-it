import { build } from "esbuild"
import { readFile, writeFile, mkdir } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import { createHash } from "node:crypto"
import sharp from "sharp"

process.chdir(fileURLToPath(new URL(".", import.meta.url)))
const assets = "../App/Assets.xcassets"
const images = Object.create(null)
// The partner downloads the whole page on each visit. Only include art used
// in the games, sized for the largest place it appears on a phone.
const art = [
  "Bistro", "Cart", "Cat", "CatHello", "CatPhone", "Dog", "DogHello", "DogPhone",
  "Fireflies", "FittingRoom", "Groceries", "HighFive", "Keepsake", "Letter", "Logo",
  "Medal", "MovieNight", "Oops", "OurPlace", "PhotoStrip", "Picnic", "SillyFive",
  "Skyward", "Television", "Trophy",
]
const widths = { Dog: 192, Cat: 192, Logo: 600, MovieNight: 700 }
for (const name of art) {
  const path = assets + "/" + name + ".imageset/" + name + ".png"
  const width = widths[name] ?? 512
  const full = await sharp(path).resize({ width, height: 448, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 85, alphaQuality: 90 }).toBuffer()
  images[name] = "data:image/webp;base64," + full.toString("base64")
}
const result = await build({
  entryPoints: ["src/main.ts"], outfile: "Together.js", write: false, bundle: true, minify: true,
  format: "iife", platform: "browser", legalComments: "inline", target: ["safari17", "chrome110"],
})
const notices = await Promise.all(["qrcode/license", "dijkstrajs/LICENSE.md"].map(async path =>
  "/*! " + path.split("/")[0] + "\n" + (await readFile("node_modules/" + path, "utf8")).replaceAll("*/", "* /") + " */\n"))
const script = notices.join("").replaceAll("\r\n", "\n") + "window.calledItArt=" + JSON.stringify(images) + ";\n" +
  result.outputFiles.find(f => f.path.endsWith(".js")).text.replaceAll("</script", "<\\/script")
const styles = result.outputFiles.find(f => f.path.endsWith(".css")).text
const policy = "default-src 'none'; script-src 'sha256-" + createHash("sha256").update(script).digest("base64") +
  "'; img-src data: blob:; media-src blob: file:; style-src 'unsafe-inline'; connect-src ws: wss:; base-uri 'none'; form-action 'none'; object-src 'none'"
const html = [
  '<!doctype html><html lang="en"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
  '<meta http-equiv="Content-Security-Policy" content="' + policy + '">',
  '<meta name="referrer" content="no-referrer"><meta name="theme-color" content="#fffdf7">',
  '<title>Called It!</title><style>' + styles + '</style></head>',
  '<body><main id="app"></main><aside id="curtains" hidden></aside>',
  '<script>' + script + '</script></body></html>',
].join("\n")
if (!process.argv[2]) await mkdir("dist", { recursive: true })
await writeFile(process.argv[2] ?? "dist/Together.html", html)
console.log("Game bundle: " + (Buffer.byteLength(html)/1024).toFixed(0) + " KiB")
