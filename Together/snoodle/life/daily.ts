import { check, other, record, type Pair, type Seat } from "../core.ts"
import type { Post } from "./mail.ts"
import { shift } from "./setup.ts"
import { remember, reward, spend, type Shelf } from "./shelf.ts"

type Choice = [label: string, icon: string]
type Question = [title: string, ...answers: [Choice, Choice, Choice, Choice]]
export const questions: Question[] = [
  ["Where should we sneak off to?",["The beach","beach"],["A cozy cabin","cabin"],["The city","city"],["A forest","park"]],
  ["What’s our perfect Sunday?",["Movie day","movie"],["Brunch","tea"],["A picnic","flower"],["A long walk","park"]],
  ["What would make you smile today?",["A love note","mail"],["A big hug","heart"],["A surprise","gift"],["A silly game","play"]],
  ["Our next apartment needs a…",["Sunny nook","tea"],["Garden","flower"],["Game room","play"],["Big sofa","home"]],
  ["What kind of snapshot should we frame?",["First trip","map"],["A goofy selfie","pet"],["Date night","movie"],["A sunset","beach"]],
  ["Our date just got rained out. Now what?",["Bake cookies","tea"],["Pillow fort","cabin"],["Film marathon","movie"],["Run in the rain","park"]],
  ["Which tiny luxury wins?",["Fresh sheets","home"],["Late checkout","star"],["Slow breakfast","tea"],["Fresh flowers","flower"]],
  ["We have ten minutes together. Pick one.",["Dance break","heart"],["Trade stories","question"],["A short stroll","mapPin"],["One quick game","play"]],
  ["Where would we open a café?",["By the sea","beach"],["On a rooftop","city"],["In the woods","park"],["On our street","home"]],
  ["Which tradition would you start?",["Friday films","movie"],["Sunday walks","map"],["Monthly letters","notes"],["Breakfast dates","tea"]],
  ["What would you put in a time capsule?",["Our private joke","question"],["A letter","mail"],["A ticket stub","movie"],["A pressed flower","flower"]],
  ["You pick the playlist for a road trip.",["Old favourites","heart"],["Singalongs","star"],["A soundtrack","movie"],["A podcast","question"]],
  ["What should we learn together?",["A new recipe","tea"],["A dance","heart"],["A language","map"],["A card trick","play"]],
  ["A perfect first stop on holiday?",["Old town","city"],["The water","beach"],["A bakery","tea"],["A lookout","park"]],
  ["Choose a surprise for our front door.",["Flowers","flower"],["Takeout","tea"],["A postcard","mail"],["An old friend","pet"]],
  ["Which side quest would you take?",["Thrift shop","closet"],["Try a new snack","tea"],["Wander downtown","city"],["Pet every dog","pet"]],
  ["Our dream garden grows…",["Wildflowers","flower"],["Apple trees","park"],["Mint for tea","tea"],["A secret path","map"]],
  ["What should we make with our hands?",["Two mugs","tea"],["A little book","notes"],["A birdhouse","home"],["A blanket","heart"]],
  ["A perfect seat for two?",["A porch swing","cabin"],["A café booth","tea"],["Front row","movie"],["A park bench","park"]],
  ["If today were a movie, what genre?",["Romance","heart"],["Comedy","play"],["Mystery","question"],["Adventure","map"]],
  ["Pick a first for our next trip.",["Camping","park"],["Night train","city"],["Surf lesson","beach"],["Cabin stay","cabin"]],
  ["What would our pet be famous for?",["Epic naps","home"],["Stealing snacks","tea"],["Big cuddles","heart"],["Clever tricks","star"]],
  ["Which moment deserves a replay?",["First hello","mail"],["A surprise","gift"],["A trip","mapPin"],["A long hug","heart"]],
  ["Choose our next double act.",["Game hosts","play"],["Bakers","tea"],["Film critics","movie"],["Tour guides","map"]],
  ["A day with no phones. First stop?",["Botanic garden","flower"],["The coast","beach"],["Favourite café","tea"],["Back to bed","home"]],
  ["We have one spare suitcase. Pack…",["Board games","play"],["Extra outfits","closet"],["Gifts","gift"],["All the snacks","tea"]],
  ["Which view should we wake up to?",["Mountains","cabin"],["A skyline","city"],["Waves","beach"],["Each other","heart"]],
  ["What gives you butterflies?",["A surprise visit","home"],["A handwritten note","notes"],["A song","star"],["A compliment","heart"]],
  ["We found a treasure map. Where does it end?",["Tree house","park"],["Tiny island","beach"],["Hidden café","tea"],["Our sofa","home"]],
  ["Pick an excuse to celebrate.",["Small win","star"],["Friday night","movie"],["Good weather","beach"],["Just because","heart"]],
]
export const quick = [
  "steal the last fry", "fall asleep during a movie", "take more photos on a trip",
  "get adopted by a stray cat", "start a kitchen dance party", "pack a week’s worth for one night",
  "make up a song about the other", "plan a surprise day out", "win a staring contest",
  "ask for directions first", "suggest pancakes for dinner", "bring home another plant",
  "choose the window seat", "wake up before the alarm", "talk to a dog in a baby voice",
  "remember a tiny detail from our first date", "order the same thing every time", "start a new hobby tomorrow",
  "befriend the table next to us", "find the perfect meme", "make an elaborate snack plate",
  "buy matching socks", "take a wrong turn on purpose", "say just one more episode",
  "laugh before finishing a joke", "give our furniture names", "turn a walk into a photo shoot",
  "hit snooze five times", "save a ticket stub forever", "plan a holiday on the way home",
].map(ending => "Who’s more likely to " + ending + "?")

export type Moment = "question" | "note" | "quick"
type Prediction = [number,number]
export interface Daily {
  day: string
  index: number
  game: number
  answers: Pair<Prediction | null>
  picks: Pair<Seat | null>
  active: string[]
  done: Moment[]
  opened: boolean
  reward?: "daisy" | "hearts"
  wardrobe: number[]
  looks: Pair<number>
}
export interface Today extends Omit<Daily,"answers" | "picks"> {
  answer: Prediction | null
  pick: Seat | null
  theirAnswer: number | null
  theirPick: Seat | null
  answered: boolean
  voted: boolean
  streak: number
}

export function daily(day: string, pick: Seat | null): Daily {
  return {
    day, index:0, game:0, answers:[null,null], picks:[pick,null], active:[],
    opened:false, wardrobe:[0], looks:[0,0], done:[],
  }
}
export function newDay(d: Daily, day: string): void {
  // Keep an unanswered turn playable even if the partners are a day apart.
  const elapsed = Math.round((Date.parse(day) - Date.parse(d.day)) / 86_400_000)
  if (d.answers.every(Boolean) || d.answers.every(v => v === null)) {
    d.index = (d.index + elapsed) % questions.length
    d.answers = [null,null]
  }
  if (d.picks.every(v => v !== null) || d.picks.every(v => v === null)) {
    d.game = (d.game + elapsed) % quick.length
    d.picks = [null,null]
  }
  d.day = day
  d.opened = false
  delete d.reward
  d.done = []
}
export function today({answers,picks,...d}: Daily, seat: Seat): Today {
  const partner = other(seat)
  const answer = answers[seat]
  const pick = picks[seat]
  let streak = 0
  let cursor = d.active[0] === d.day ? d.day : shift(d.day,-1)
  for (const date of d.active) {
    if (cursor !== date) break
    cursor = shift(cursor,-1)
    streak++
  }
  return {
    ...d, streak, answer, pick,
    answered: answers[partner] !== null, voted: picks[partner] !== null,
    theirAnswer: answer ? answers[partner]?.[0] ?? null : null,
    theirPick: pick !== null ? picks[partner] : null,
  }
}

function finish(d: Daily, balance: Shelf, kind: Moment): void {
  if (d.done.includes(kind)) return
  if (d.active[0] !== d.day) d.active.unshift(d.day)
  d.done.push(kind)
  reward(balance, "daily/" + d.day + "/" + kind, 5)
}

export function countNotes(d: Daily, balance: Shelf, mail: Post): void {
  const sent = new Set<Seat>()
  for (const note of mail.letters) {
    if (note.heartDay === d.day) return finish(d,balance,"note")
    if (note.day === d.day) sent.add(note.from)
    if (sent.size === 2) return finish(d,balance,"note")
  }
}

export const prices = [0,0,15,25,30,45]
export function playDaily(d: Daily, balance: Shelf, seat: Seat, names: Pair<string>, action: unknown, now: number): void {
  check(record(action))
  if (action.type === "wear") {
    const {who, hat} = action
    check(who === 0 || who === 1)
    check(typeof hat === "number" && Number.isInteger(hat) && hat >= 0 && hat < prices.length)
    if (!d.wardrobe.includes(hat)) {
      check(hat !== 1 && action.cost === prices[hat], "Confirm the price before buying.")
      spend(balance, prices[hat])
      d.wardrobe.push(hat)
    }
    d.looks[who] = hat
    return
  }
  check(action.day === d.day, "It’s a new day. Check today’s pick.")
  if (action.type === "chest") {
    check(d.done.length === 3, "Finish all three moments first.")
    if (d.opened) return
    d.opened = true
    d.reward = d.wardrobe.includes(1) ? "hearts" : "daisy"
    if (d.reward === "hearts") reward(balance,"chest/" + d.day,5)
    else d.wardrobe.push(1)
    return
  }
  let title: string
  let answers: string[]
  let kind: Moment
  if (action.type === "answer") {
    check(!d.answers[seat] && action.index === d.index)
    const {pick,guess} = action
    check(typeof pick === "number" && typeof guess === "number" &&
      [pick,guess].every(x => Number.isInteger(x) && x >= 0 && x < 4))
    d.answers[seat] = [pick,guess]
    if (!d.answers[other(seat)]) return
    const [question,...options] = questions[d.index]
    title = question
    answers = d.answers.map(answer => options[answer![0]][0])
    kind = "question"
  } else {
    check(action.type === "vote" && d.picks[seat] === null && action.index === d.game)
    check(action.pick === 0 || action.pick === 1)
    d.picks[seat] = action.pick
    if (d.picks[other(seat)] === null) return
    title = quick[d.game]
    answers = d.picks.map(v => names[v!])
    kind = "quick"
  }
  finish(d,balance,kind)
  const text = answers.map((answer, s) => names[s] + " picked " + answer).join("\n")
  remember(balance,now,"daily/" + kind + "/" + d.day,{kind:"memory", title, text})
}
