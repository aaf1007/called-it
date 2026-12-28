import {Busy, check, Closed, record, Refusal} from "../core.ts"
import {engine} from "../library.ts"
import {apartments} from "../service/apartments.ts"
import {token, validToken} from "../service/database.ts"

// Only setup can issue apartment invitations. The phones receive separate
// one-time tickets for an already paired home, never an account credential.
export function demo(db) {
  const rooms = apartments(db, engine)
  const seats = ["Mia", "Sam"].map(name => ({name, uid:token(), ticket:name + "." + token()}))
  const [mia, sam] = seats
  const setup = {
    name:mia.name, character:0, sofa:"lilac", zone:Intl.DateTimeFormat().resolvedOptions().timeZone, pick:0,
    surprise:{
      item:{kind:"note", text:"I saved you the warm side of the sofa. Loser at Word Bloom makes the tea."},
      reveal:{method:"hunt", spot:1},
    },
  }
  const now = Date.now()
  const owner = rooms.request(mia.uid, {id:token(), command:{type:"create", access:"instant", setup}}, now)
  const guest = rooms.request(sam.uid, {
    id:token(), command:{type:"request", key:owner.invitation.key, name:sam.name},
  }, now)
  check(guest.apartment)

  const sessions = new Map()
  function claim({ticket, nonce}) {
    check(validToken(nonce))
    const seat = seats.find(person => person.ticket === ticket)
    if (!seat) throw new Closed("This code is invalid. Scan a code from the current demo on the Mac.")
    if (seat.claim && seat.claim.nonce !== nonce) {
      const available = seats.find(person => !person.claim)
      throw new Closed(available
        ? seat.name + "’s code has already been used. Scan " + available.name + "’s code on the Mac, or return to the original tab."
        : "Both seats are taken. Return to the original tabs or restart the demo on the Mac.")
    }
    if (!seat.claim) {
      seat.claim = {nonce, session:token()}
      sessions.set(seat.claim.session, seat.uid)
    }
    return {session:seat.claim.session}
  }
  function sync(uid, input) {
    if (input.command !== undefined) {
      const command = input.command
      check(record(command) && command.type === "act" && command.command?.area !== "name",
        "Only play is available in this demo.")
    }
    return rooms.request(uid, input, Date.now())
  }
  return {seats, claim, sync, sessions}
}

async function payload(request, limit) {
  check(request.headers["content-type"]?.split(";")[0].trim().toLowerCase() === "application/json")
  check(Number(request.headers["content-length"] ?? 0) <= limit, "That message is too large.")
  const chunks = []
  let length = 0
  for await (const chunk of request) {
    length += chunk.length
    check(length <= limit, "That message is too large.")
    chunks.push(chunk)
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"))
    if (record(data)) return data
  } catch {}
  throw new Refusal("Check your request and try again.")
}

export async function api(game, req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8")
  try {
    if (req.url === "/seat") {
      const input = await payload(req, 1024)
      check(Object.keys(input).length === 2 && "ticket" in input)
      return res.end(JSON.stringify(game.claim(input)))
    }
    const session = req.headersDistinct.authorization?.length === 1 &&
      req.headers.authorization.match(/^Bearer ([\w-]{43})$/)?.[1]
    const uid = game.sessions.get(session)
    if (!uid) return res.writeHead(401).end(JSON.stringify({error:"This playtest session is closed."}))
    const input = await payload(req, 256 * 1024)
    res.end(JSON.stringify(game.sync(uid, input)))
  } catch (error) {
    res.statusCode = error instanceof Closed ? 410 : error instanceof Busy ? 429 : error instanceof Refusal ? 400 : 500
    res.end(JSON.stringify({error:error instanceof Refusal ? error.message : "Couldn’t reach the apartment. Try again."}))
  }
}
