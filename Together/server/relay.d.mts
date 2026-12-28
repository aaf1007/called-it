import type { Server } from "node:http"
export function createRelay(options: {
  page: Buffer | string
  tls?: { cert: Buffer; key: Buffer }
  lifetime?: number
  grace?: number
}): { server: Server; close(): Promise<void> }
