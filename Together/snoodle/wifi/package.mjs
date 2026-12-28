import {build} from "esbuild"
import {chmod, copyFile, mkdir, writeFile} from "node:fs/promises"
import {join} from "node:path"

const launcher = "Play on two phones.command"
const source = name => new URL(name, import.meta.url)

// The desktop packager supplies Snoodle.html and the QR encoder's license files.
export async function packageWifi(output) {
  const bundle = await build({
    absWorkingDir:import.meta.dirname, entryPoints:["server.mjs"], bundle:true, write:false,
    platform:"node", target:"node24.2", format:"esm", metafile:true, minify:true,
  })
  const [server] = Object.values(bundle.metafile.outputs)
  if (server.imports.some(entry => !entry.path.startsWith("node:")) ||
      Object.keys(server.inputs).some(path => /node_modules\/(?!(qrcode|dijkstrajs)\/)/.test(path) ||
        /service\/(identity|http|apple-revoke)\.ts$/.test(path))) {
    throw Error("Wi-Fi play must run offline with only the game, QR encoder and Node built-ins.")
  }
  const support = join(output, "Support")
  await mkdir(support, {recursive:true})
  await writeFile(join(support, "wifi.mjs"), bundle.outputFiles[0].contents)
  await copyFile(source("wifi.css"), join(support, "wifi.css"))
  await copyFile(source(launcher), join(output, launcher))
  await chmod(join(output, launcher), 0o755)
}
