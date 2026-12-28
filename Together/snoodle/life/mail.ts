import { check, gameIds, other, record, type Creation, type GameId, type Pair, type Seat } from "../core.ts"
import { letter, readReveal, promises, type Reveal } from "./setup.ts"
import { creation, own, type Shelf } from "./shelf.ts"

interface Letter {
  id: string
  from: Seat
  at: number
  day: string
  item: Creation
  reveal: Reveal
  tried?: number[]
  hint?: boolean
  open: boolean
  loved: boolean
  heartDay?: string
  thanked: boolean
}
interface Ping {
  id: string
  at: number
}
export interface Challenge extends Ping {
  game: GameId
  status: "waiting" | "accepted" | "later"
}
export interface Post {
  counter: number
  letters: Letter[]
  hugs: Pair<Ping | null>
  invites: Pair<Challenge | null>
}
export interface Envelope extends Omit<Letter,"heartDay" | "open" | "reveal" | "item" | "tried" | "hint"> {
  gift: boolean
  item?: Creation
  search?: {method:"instant"} | {method:"hunt" | "clue", clue?:string, tried:number[], hint?:string}
}
export interface Inbox {
  letters: Envelope[]
  hug: Ping | null
  invite: Challenge | null
  outgoing: Challenge | null
}

export const postbox = (): Post => ({counter:0, letters:[], hugs:[null,null], invites:[null,null]})

export function dailyLetter({inbox,seat,day}:{inbox:Inbox,seat:Seat,day:string}):Envelope|undefined {
  return inbox.letters.find(m => m.from !== seat && !m.item) ??
    inbox.letters.find(m => m.from !== seat && m.day === day)
}

export function deliver(
  post: Post, from: Seat, item: Creation, now: number, day: string, reveal: Reveal = {method:"instant"},
): string {
  const id = "mail-" + ++post.counter
  post.letters.unshift({id, from, at:now, day, item:creation(item), reveal, open:false, loved:false, thanked:false})
  return id
}

// No read receipt. The author sees identical information before and after
// a letter is opened. Only sending a heart makes a response visible.
export function inbox(post: Post, seat: Seat): Inbox {
  return {
    letters: post.letters.map(({from,id,at,day,item,reveal,open,loved,thanked,tried,hint}) => {
      const gift = item.kind === "note" && promises.some(([name]) => name === item.title)
      const base = {id,from,at,day,loved,gift,thanked:from === seat && thanked}
      if (from === seat || open) return {...base,item}
      if (reveal.method === "instant") return {...base,search:reveal}
      return {...base,search:{
        method:reveal.method, tried:tried ?? [],
        clue:reveal.method === "clue" ? reveal.clue : undefined,
        hint:hint ? ["It needs water.","It’s soft and yellow.","Look between the pages."][reveal.spot] : undefined,
      }}
    }),
    hug: post.hugs[seat],
    invite: post.invites[seat],
    outgoing: post.invites[other(seat)],
  }
}

export function mailAction(
  post: Post, shelf: Shelf, seat: Seat, action: unknown, now: number, day: string,
): void {
  check(record(action))
  const {type, id} = action
  if (type === "write") {
    const note = letter(action.item)
    const reveal = action.reveal === undefined ? undefined : readReveal(action.reveal)
    const key = deliver(post,seat,note,now,day,reveal)
    own(shelf,seat,key,note,now)
    return
  }
  if (type === "hug") {
    post.hugs[other(seat)] = {at:now, id:"hug-" + ++post.counter}
    post.hugs[seat] = null
    return
  }
  if (type === "wave") {
    check(post.hugs[seat]?.id === id && !!id)
    post.hugs[seat] = null
    return
  }
  if (type === "invite") {
    const game = gameIds.find(game => game === action.game)
    check(game, "Choose a game.")
    post.invites[other(seat)] = {at:now,id:"play-" + ++post.counter,game,status:"waiting"}
    return
  }
  if (type === "accept" || type === "later") {
    const invite = post.invites[seat]
    check(invite && invite.id === id && invite.status === "waiting", "That invitation has changed.")
    invite.status = type === "accept" ? "accepted" : "later"
    return
  }
  const message = post.letters.find(note => note.id === id)
  check(message,"That letter is no longer here.")
  if (type === "thanks") {
    check(message.from === seat && message.loved)
    message.thanked = true
    return
  }
  check(message.from !== seat)
  if (type === "look" || type === "hint") {
    const {reveal} = message
    check(!message.open && reveal.method !== "instant")
    if (type === "hint") message.hint = true
    else {
      const {spot} = action
      check(typeof spot === "number" && [0,1,2].includes(spot))
      if (spot === reveal.spot) message.open = true
      else if (!message.tried?.includes(spot)) (message.tried ??= []).push(spot)
    }
    return
  }
  if (type === "open") message.open = true
  else {
    check(type === "heart" && message.open, "Open the envelope before sending a heart.")
    message.heartDay ??= day
    message.loved = true
  }
}
