import { createServer as httpServer } from "node:http"
import { createServer as httpsServer } from "node:https"
import { WebSocketServer, WebSocket } from "ws"

const maxPayload = 96 * 1024
const tokenFormat = /^[a-f0-9]{32}$/
const maxRooms = 256
const roomLifetime = 2 * 60 * 60 * 1000
const reconnectWindow = 5 * 60 * 1000

// This service routes frames between two sockets. Only the host runs the game and owns its state.
export function createRelay({ page, tls, lifetime = roomLifetime, grace = reconnectWindow }) {
  const rooms = new Map()
  const server = tls ? httpsServer(tls) : httpServer()
  server.on("request", (request, response) => {
    response.setHeader("Cache-Control", "no-store")
    response.setHeader("Referrer-Policy", "no-referrer")
    response.setHeader("X-Content-Type-Options", "nosniff")
    response.setHeader("X-Frame-Options", "DENY")
    if (request.url !== "/" || !["GET", "HEAD"].includes(request.method)) {
      response.writeHead(404).end()
      return
    }
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" })
    response.end(request.method === "GET" ? page : undefined)
  })
  const wss = new WebSocketServer({ noServer: true, maxPayload, perMessageDeflate: false })
  server.on("upgrade", (request, socket, head) => {
    const host = request.headers.host
    const origin = request.headers.origin
    if (request.url !== "/rooms" || !host ||
        (origin && origin !== "null" && origin !== "https://" + host && origin !== "http://" + host)) {
      socket.destroy()
      return
    }
    wss.handleUpgrade(request, socket, head, (client) => wss.emit("connection", client))
  })

  function terminate(room, reason) {
    if (rooms.get(room.id) !== room) return
    clearTimeout(room.expires)
    clearTimeout(room.grace)
    rooms.delete(room.id)
    for (const seat of [room.host, room.guest]) seat?.socket?.close(4001, reason)
  }

  function ownsSeat({ room, role }, socket) {
    // A replacement can itself leave before the old socket completes its close handshake.
    return rooms.get(room.id) === room && room[role]?.socket === socket
  }

  function leave({ room, role, other }) {
    if (!room.approved && role === "guest") room.guest = null
    else room[role].socket = null
    send(room[other]?.socket, { t: "left" })
    // The host owns the game. A sleeping guest can return as long as the host keeps it open.
    if (room.approved && role === "host") {
      room.grace = setTimeout(() => terminate(room, "Room closed"), grace)
    }
  }

  function send(socket, msg) {
    if (socket?.readyState !== WebSocket.OPEN) return
    if (socket.bufferedAmount > 8 * maxPayload) {
      socket.close(4003, "Backlog")
      return
    }
    socket.send(JSON.stringify(msg))
  }

  function arrive(socket, message) {
    const { role, id, key, version } = message
    if (version !== 1 || !["host", "guest"].includes(role) ||
        typeof id !== "string" || !tokenFormat.test(id) ||
        typeof key !== "string" || !tokenFormat.test(key) || key === id) {
      return socket.close(4001, "Invalid invitation")
    }
    let room = rooms.get(id)
    if (!room) {
      if (role !== "host" || message.resume === true) return socket.close(4001, "Room closed")
      if (rooms.size >= maxRooms) {
        // Map iteration follows invitation creation order, even across reconnects.
        const empty = rooms.values().find(r => !r.approved && !r.host?.socket && !r.guest?.socket)
        if (!empty) return socket.close(4001, "Server busy")
        terminate(empty, "Room expired")
      }
      room = { id, host: null, guest: null, approved: false }
      room.expires = setTimeout(() => terminate(room, "Room expired"), lifetime)
      rooms.set(id, room)
    }
    const other = role === "host" ? "guest" : "host"
    const previous = room[role]
    if ((previous && previous.key !== key) || room[other]?.key === key) {
      return socket.close(4001, "Room full")
    }
    room[role] = { key, socket }
    previous?.socket?.close(4001, "Rejoined elsewhere")
    if (role === "host") {
      clearTimeout(room.grace)
      room.grace = undefined
    }
    send(socket, { t: "ready" })
    if (room[other]?.socket?.readyState === WebSocket.OPEN) {
      const paired = { t: "peer", code: room.guest.key.slice(-4).toUpperCase() }
      send(socket, paired)
      send(room[other].socket, paired)
    }
    return { room, role, other }
  }

  // A laptop or phone can vanish without closing TCP, even while its partner stays on the line.
  const heartbeats = new WeakMap()
  const heartbeatTimer = setInterval(() => {
    for (const client of wss.clients) {
      if (client.readyState !== WebSocket.OPEN) continue
      if (heartbeats.get(client) === false) { client.terminate(); continue }
      heartbeats.set(client, false)
      client.ping()
    }
  }, 10000)
  heartbeatTimer.unref()
  wss.on("connection", (socket) => {
    socket.on("pong", () => heartbeats.set(socket, true))
    let membership
    let periodStart = Date.now()
    let messages = 0
    const authenticationTimeout = setTimeout(() => socket.close(4001, "No invitation"), 8000)
    socket.on("error", () => socket.terminate())
    socket.on("message", (bytes, binary) => {
      if (membership && !ownsSeat(membership, socket)) return
      if (binary || socket.readyState !== WebSocket.OPEN) return socket.close(4001, "Bad frame")
      const now = Date.now()
      if (now - periodStart >= 1000) { messages = 0; periodStart = now }
      if (++messages > 150) return socket.close(4001, "Too many messages")
      let message
      try { message = JSON.parse(bytes.toString("utf8")) } catch { return socket.close(4001, "Invalid message") }
      if (!message || typeof message !== "object") return socket.close(4001, "Invalid message")
      if (!membership) {
        clearTimeout(authenticationTimeout)
        membership = arrive(socket, message)
        return
      }
      const { room, role, other } = membership
      if (message.t === "end") {
        if (!room.approved && role === "guest") {
          leave(membership)
          return socket.close(4001, "Left invitation")
        }
        return terminate(room, role === "guest" ? "Guest left" : "Room closed")
      }
      if (message.t === "ping") return send(socket, { t: "pong" })
      if (message.t === "approve" && role === "host") {
        const current = room.guest
        if (current?.socket?.readyState !== WebSocket.OPEN || current.key.slice(-4).toUpperCase() !== message.code) return
        room.approved = true
        clearTimeout(room.expires)
        return send(socket, { t: "approved" })
      }
      if (!room.approved || message.t !== "data" || (role === "guest" && bytes.length > 4096)) return
      send(room[other]?.socket, { t: "data", data: message.data })
    })
    socket.on("close", () => {
      clearTimeout(authenticationTimeout)
      if (membership && ownsSeat(membership, socket)) leave(membership)
    })
  })

  return {
    server,
    close: async () => {
      clearInterval(heartbeatTimer)
      for (const room of rooms.values()) terminate(room, "Server stopped")
      for (const socket of wss.clients) socket.terminate()
      wss.close()
      await new Promise((resolve) => server.close(resolve))
    },
  }
}
