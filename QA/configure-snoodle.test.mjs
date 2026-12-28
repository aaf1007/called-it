import {test} from "node:test"
import assert from "node:assert/strict"
import {mkdtempSync, rmSync} from "node:fs"
import {tmpdir} from "node:os"
import {join, resolve} from "node:path"
import {execFileSync} from "node:child_process"
import {prepare,writeManifest} from "./configure-snoodle.mjs"

const local = {
  SRCROOT:resolve(import.meta.dirname, ".."), SNOODLE_CAPABILITIES:"Configuration/Local.entitlements",
  CONFIGURATION:"Debug",
}
const online = {...local,SNOODLE_DOMAIN:"play.example.test",SNOODLE_REQUIRE_ONLINE:"YES",
  SNOODLE_CAPABILITIES:"Configuration/Online.entitlements"}

test("a deliberate local build keeps its original privacy reasons and warns for release",()=>{
  const messages = []
  const manifest = prepare({...local,CONFIGURATION:"Release"}, message => messages.push(message))
  assert.match(messages.join(" "),/without the account service/)
  assert.deepEqual(manifest.NSPrivacyCollectedDataTypes,[])
  assert.equal(manifest.NSPrivacyTracking,false)
  assert.ok(manifest.NSPrivacyAccessedAPITypes.some(item => item.NSPrivacyAccessedAPITypeReasons.includes("C617.1")))
})

test("production and local manifests can be built in either order", t=>{
  const folder = mkdtempSync(join(tmpdir(),"Snoodle config "))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  for(const config of [online,local,online]){
    const app="Snoodle.app"
    writeManifest({...config,TARGET_BUILD_DIR:folder,UNLOCALIZED_RESOURCES_FOLDER_PATH:app})
    const file=join(folder,app,"PrivacyInfo.xcprivacy")
    const actual=JSON.parse(execFileSync("/usr/bin/plutil",["-convert","json","-o","-",file]))
    assert.deepEqual(actual,prepare(config))
    const types=actual.NSPrivacyCollectedDataTypes
    assert.equal(types.length,config===local?0:7)
    for(const item of types) {
      assert.equal(item.NSPrivacyCollectedDataTypeLinked,true)
      assert.equal(item.NSPrivacyCollectedDataTypeTracking,false)
      assert.deepEqual(item.NSPrivacyCollectedDataTypePurposes,["NSPrivacyCollectedDataTypePurposeAppFunctionality"])
    }
  }
})

test("a paired release cannot silently ship in local mode or with a malformed universal link",()=>{
  assert.throws(()=>prepare({...local,SNOODLE_REQUIRE_ONLINE:"YES"}),/SNOODLE_DOMAIN/)
  assert.throws(()=>prepare({...local,SNOODLE_DOMAIN:online.SNOODLE_DOMAIN}),/Online.entitlements/)
  assert.throws(()=>prepare({...online,CODE_SIGN_ENTITLEMENTS:local.SNOODLE_CAPABILITIES}),/Online.entitlements/)
  for(const domain of ["","https://play.example.test","play.example.test/","a.b:443","127.0.0.1",
    "a..b.test","a-.test","-x.test","a.Example","a_1.local","x".repeat(64)+".test"]) {
    assert.throws(()=>prepare({...online,SNOODLE_DOMAIN:domain}),/SNOODLE_DOMAIN/)
  }
})
