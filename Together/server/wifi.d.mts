import type { networkInterfaces } from "node:os"
import type { Readable, Writable } from "node:stream"

interface Network {
  address: string
  allows(peer: string | undefined): boolean
}

export function selectNetwork(interfaces: ReturnType<typeof networkInterfaces>): Network | undefined
export function playOnWifi(options: {
  page: Buffer | string
  input: Readable
  output: Writable
  getNetwork(): Network | undefined
  preferredPort?: number
  showPairing?(url: string): void
}): Promise<void>
