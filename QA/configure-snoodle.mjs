import {execFileSync} from "node:child_process"
import {mkdirSync} from "node:fs"
import {dirname, join, resolve} from "node:path"
import {fileURLToPath} from "node:url"

const types = [
  "UserID", "Name", "EmailAddress", "EmailsOrTextMessages", "OtherUserContent",
  "GameplayContent", "ProductInteraction",
]
function plist(path) {
  return JSON.parse(execFileSync("/usr/bin/plutil", ["-convert","json","-o","-",path], {encoding:"utf8"}))
}
function check(rule, message) {
  if (!rule) throw Error(message)
}

// The native app normalizes origins, but the associated-domains entitlement
// interpolates SNOODLE_DOMAIN verbatim. Both must agree before code signing.
export function prepare(env, warn = console.warn) {
  const root = env.SRCROOT
  const domain = env.SNOODLE_DOMAIN ?? ""
  const required = env.SNOODLE_REQUIRE_ONLINE ?? "NO"
  check(["YES","NO"].includes(required),"SNOODLE_REQUIRE_ONLINE must be YES or NO.")
  const manifest = plist(join(root,"App/PrivacyInfo.xcprivacy"))
  const entitlementPath = env.CODE_SIGN_ENTITLEMENTS || env.SNOODLE_CAPABILITIES
  check(entitlementPath,"Configure the Snoodle app group for the app and widgets.")
  const rights = plist(resolve(root,entitlementPath))
  const groups = rights["com.apple.security.application-groups"] ?? []
  check(groups.includes("$(SNOODLE_GROUP)") || groups.includes(env.SNOODLE_GROUP),
    "The app and widgets must use the same SNOODLE_GROUP.")
  const domains = rights["com.apple.developer.associated-domains"] ?? []
  if (!domain) {
    check(required === "NO" && !domains.length,"Set SNOODLE_DOMAIN for the online build.")
    if (env.CONFIGURATION === "Release") {
      warn("warning: Snoodle will run without the account service. Set SNOODLE_DOMAIN and online capabilities for paired apartments.")
    }
    return manifest
  }
  const labels = domain.split(".")
  check(domain.length <= 253 && labels.length >= 2 && /^[a-z]{2,63}$/.test(labels.at(-1)) &&
    labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)),
    "Use a lowercase hostname like play.example.org for SNOODLE_DOMAIN. Omit the scheme, port and path.")
  check(domains.includes("applinks:$(SNOODLE_DOMAIN)") || domains.includes("applinks:" + domain),
    "Use Configuration/Online.entitlements for SNOODLE_CAPABILITIES so spare keys open in Snoodle.")
  manifest.NSPrivacyCollectedDataTypes = types.map(type => ({
    NSPrivacyCollectedDataType:"NSPrivacyCollectedDataType" + type,
    NSPrivacyCollectedDataTypeLinked:true,
    NSPrivacyCollectedDataTypeTracking:false,
    NSPrivacyCollectedDataTypePurposes:["NSPrivacyCollectedDataTypePurposeAppFunctionality"],
  }))
  return manifest
}

export function writeManifest(env) {
  const manifest = prepare(env)
  const destination = join(env.TARGET_BUILD_DIR,env.UNLOCALIZED_RESOURCES_FOLDER_PATH,"PrivacyInfo.xcprivacy")
  mkdirSync(dirname(destination),{recursive:true})
  execFileSync("/usr/bin/plutil",["-convert","xml1","-o",destination,"-"],{input:JSON.stringify(manifest)})
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    writeManifest(process.env)
  } catch (error) {
    console.error("error: " + error.message)
    process.exitCode = 1
  }
}
