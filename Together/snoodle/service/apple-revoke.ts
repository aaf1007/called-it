import {readFile} from "node:fs/promises"
import {importPKCS8, SignJWT, type CryptoKey} from "jose"
import {check, record, Refusal} from "../core.ts"
import type {Providers} from "./identity.ts"

interface AppleCredentials {
  bundleId: string
  teamId: string
  keyId: string
  privateKey: CryptoKey
}

export async function appleCredentials(env: NodeJS.ProcessEnv): Promise<AppleCredentials | undefined> {
  const bundleId = env.APPLE_BUNDLE_ID?.trim()
  const teamId = env.APPLE_TEAM_ID?.trim()
  const keyId = env.APPLE_KEY_ID?.trim()
  const file = env.APPLE_PRIVATE_KEY_FILE?.trim()
  if (!bundleId && !teamId && !keyId && !file) return
  check(bundleId && teamId && keyId && file,
    "Set APPLE_BUNDLE_ID, APPLE_TEAM_ID, APPLE_KEY_ID and APPLE_PRIVATE_KEY_FILE together to enable Sign in with Apple.")
  check(/^[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*$/.test(bundleId),"Set APPLE_BUNDLE_ID to the native app’s bundle ID.")
  check(/^[A-Z0-9]{10}$/.test(teamId),"Set APPLE_TEAM_ID to your 10-character Apple Developer Team ID.")
  check(/^[A-Z0-9]{10}$/.test(keyId),"Set APPLE_KEY_ID to the 10-character ID of your Sign in with Apple key.")
  try {
    const privateKey = await importPKCS8((await readFile(file,"utf8")).trim(),"ES256")
    return {bundleId,teamId,keyId,privateKey}
  } catch {
    throw new Error("Set APPLE_PRIVATE_KEY_FILE to a readable Sign in with Apple .p8 private key file.")
  }
}

interface RevocationOptions extends AppleCredentials {
  verify: NonNullable<Providers["verify"]>
  fetch?: typeof fetch
}

export function appleRevocation(options: RevocationOptions): NonNullable<Providers["revoke"]> {
  const {bundleId,teamId,keyId,privateKey,verify,fetch:request = fetch} = options
  const issuer = "https://appleid.apple.com"
  return async (authorizationCode,subject,nonce) => {
    try {
      check(authorizationCode.trim() && subject && nonce)
      const issuedAt = Math.floor(Date.now()/1000)
      const secret = await new SignJWT({}).setProtectedHeader({alg:"ES256",kid:keyId})
        .setIssuer(teamId).setSubject(bundleId).setAudience(issuer)
        .setIssuedAt(issuedAt).setExpirationTime(issuedAt + 300).sign(privateKey)
      const signal = AbortSignal.timeout(10_000)
      async function post(endpoint: "token" | "revoke", fields: Record<string,string>) {
        const response = await request(issuer + "/auth/" + endpoint,{
          method:"POST",redirect:"error",signal,
          headers:{"content-type":"application/x-www-form-urlencoded"},
          body:new URLSearchParams({client_id:bundleId,client_secret:secret,...fields}),
        })
        if (response.status !== 200) {
          await response.body?.cancel()
          throw new Error("Apple rejected the request.")
        }
        return response
      }

      const exchange = await post("token",{grant_type:"authorization_code",code:authorizationCode})
      const tokens: unknown = await exchange.json()
      check(record(tokens) && !("error" in tokens) && typeof tokens.id_token === "string")
      // A code and the native proof can come from different Apple accounts or challenges.
      check(await verify(tokens.id_token,nonce) === subject)
      const hint = tokens.refresh_token ? "refresh_token" : "access_token"
      const token = tokens[hint]
      check(typeof token === "string" && token.trim())
      const revoked = await post("revoke",{token,token_type_hint:hint})
      check((await revoked.text()).trim() === "")
    } catch {
      // Provider errors and JSON parse errors can contain credentials.
      throw new Refusal("Apple couldn’t disconnect this account. Verify again to retry.")
    }
  }
}
