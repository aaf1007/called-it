import {check, other, record, type Context, type Feature, type Mutation, type Pair, type Seat} from "../core.ts"
import {countNotes, currentCredits, daily, migrateDaily, newDay, playDaily, today, type Daily, type Today} from "./daily.ts"
import {deliver, inbox, mailAction, postbox, type Inbox, type Post} from "./mail.ts"
import {dayAt, monday, nickname, type Sofa, type Welcome} from "./setup.ts"
import {finishGame, keep, own, remember, reward, shelf, spend, type Shelf} from "./shelf.ts"

export interface Home {
  schema?: number
  startedAt: number
  startedOn?: string
  mode: Context["mode"]
  zone: string
  names: Pair<string>
  characters: Pair<Seat>
  plan: Daily
  post: Post
  shelf: Shelf
  features: Record<string,unknown>
}

const schema = 2

// Preserve immutable pages and ink between local turns. Only their envelopes,
// Keep choices, and the active game data can change during a turn.
export function workingCopy(home: Home): Home {
  const {shelf, post, ...live} = home
  return {
    ...structuredClone(live),
    post:{
      ...structuredClone({...post, letters:[]}),
      letters:post.letters.map(letter => ({...letter, tried:letter.tried?.slice()})),
    },
    shelf:{
      ...shelf, credits:[...shelf.credits], stamps:[...shelf.stamps],
      memories:shelf.memories.map(memory => ({...memory,kept:[...memory.kept]})),
      personal:[shelf.personal[0].slice(),shelf.personal[1].slice()],
    },
  }
}

export interface Screen extends Context {
  seat: Seat
  plan: Today
  inbox: Inbox
  features: Record<string,unknown>
}
export type Library = Record<string,Feature<unknown,unknown>>
interface HomeOptions {
  calendar?: "daily" | "session"
  arrange?: (state: unknown, sofa: Sofa) => void
  preserve?: (from: unknown, to: unknown) => void
}

function context(h: Home, now: number): Context {
  const {names,startedAt,startedOn,mode,characters} = h
  const {hearts,memories,stamps,week} = h.shelf
  return {now,day:h.plan.day,week,names,characters,startedAt,startedOn,mode,looks:h.plan.looks,hearts,stamps,memories}
}

function mutation(h: Home, now: number, module: string): Mutation {
  const data = context(h,now)
  return {
    ...data,
    spend(cost) {
      spend(h.shelf,cost)
      this.hearts = h.shelf.hearts
    },
    reward(key,amount) {
      const changed = reward(h.shelf,module + "/" + key,amount)
      this.hearts = h.shelf.hearts
      return changed
    },
    finishGame(id) {
      const credited = finishGame(h.shelf,id)
      this.hearts = h.shelf.hearts
      return credited
    },
    remember(id,item,parts) { remember(h.shelf,now,module + "/" + id,item,parts) },
    saveOwn(seat,id,item) { own(h.shelf,seat,module + "/" + id,item,now) },
    deliver(from,item) {
      deliver(h.post,from,item,now,h.plan.day)
      countNotes(h.plan,h.shelf,h.post)
    },
  }
}

// One rulebook for two independently signed-in phones and pass-and-play.
// The database and local client both run mutations on an isolated working copy.
export function homes(library: Library, options: HomeOptions = {}) {
  const features = Object.entries(library)
  // A temporary game table has one set of stamps until it closes. Its
  // gameplay deadlines still use the real time supplied to each tick.
  const rollsOver = (day:string, zone:string, now:number) =>
    options.calendar !== "session" && dayAt(now,zone) > day

  function create(setup: Welcome, partner: string, mode: Home["mode"], now: number): Home {
    const day = dayAt(now,setup.zone)
    const home: Home = {
      schema, startedAt:now, startedOn:day, mode, zone:setup.zone, names:[setup.name,nickname(partner)],
      characters:[setup.character,other(setup.character)], plan:daily(day,setup.pick),
      post:postbox(), shelf:shelf(monday(day)), features:{},
    }
    if (setup.surprise) {
      const {item,reveal} = setup.surprise
      const id = deliver(home.post,0,item,now,day,reveal)
      own(home.shelf,0,id,item,now)
    }
    for (const [id, feature] of features) home.features[id] = feature.initial(context(home,now))
    options.arrange?.(home.features.apartment,setup.sofa)
    return home
  }

  function replace(old: Home, seat: Seat, name: string, now: number): Home {
    const names: Pair<string> = [...old.names]
    names[seat] = nickname(name)
    const h = create({name:names[0],character:old.characters[0],zone:old.zone,sofa:"peach",
      surprise:null,pick:null},names[1],"paired",now)
    // Retain joint possessions. Private drafts, correspondence, in-flight games
    // and approvals belong to the original two accounts.
    h.startedAt = old.startedAt
    h.startedOn = old.startedOn ?? dayAt(old.startedAt,old.zone)
    h.shelf.hearts = old.shelf.hearts
    h.shelf.credits = currentCredits(old.shelf,h.plan.day)
    if (h.shelf.week === old.shelf.week) h.shelf.stamps = [...old.shelf.stamps]
    h.plan.wardrobe = [...old.plan.wardrobe]
    h.plan.looks = [...old.plan.looks]
    options.preserve?.(old.features.apartment,h.features.apartment)
    return h
  }

  function schedule(h:Home) {
    let next=Infinity
    for (const [key,feature] of features) {
      if (!feature.tick) continue
      next=Math.min(next,feature.nextTick?.(h.features[key]) ?? 0)
    }
    return {next,day:h.plan.day,zone:h.zone}
  }
  function due({next,day,zone}:ReturnType<typeof schedule>, now:number):boolean {
    return !(now < next) || rollsOver(day,zone,now)
  }

  function tick(h: Home, now: number): boolean {
    check(h.schema === undefined || h.schema <= schema,"Update Snoodle to open this apartment.")
    let changed = h.schema !== schema || !h.startedOn
    if (h.schema !== schema) migrateDaily(h.plan,h.shelf)
    h.schema = schema
    h.startedOn ??= dayAt(h.startedAt,h.zone)
    if (rollsOver(h.plan.day,h.zone,now)) {
      const day = dayAt(now,h.zone)
      newDay(h.plan,day)
      h.shelf.credits = currentCredits(h.shelf,day)
      const week = monday(day)
      if (h.shelf.week !== week) {
        h.shelf.week = week
        h.shelf.stamps = []
      }
      changed = true
    }
    for (const [key,feature] of features) {
      if (!Object.hasOwn(h.features,key)) {
        h.features[key] = feature.initial(context(h,now))
        changed = true
      }
      if (feature.tick?.(h.features[key],mutation(h,now,key))) changed = true
    }
    return changed
  }

  function apply(h: Home, seat: Seat, request: unknown, now: number): void {
    check(seat === 0 || seat === 1)
    check(record(request) && typeof request.area === "string")
    const {area,action} = request
    tick(h,now)
    switch (area) {
      case "daily": return playDaily(h.plan,h.shelf,seat,h.names,action,now)
      case "mail":
        mailAction(h.post,h.shelf,seat,action,now,h.plan.day)
        countNotes(h.plan,h.shelf,h.post)
        return
      case "keep":
        check(record(action))
        return keep(h.shelf,seat,action.id,action.version,action.value)
      case "name":
        h.names[seat] = nickname(action)
        return
      default:
        check(Object.hasOwn(library,area))
        library[area].apply(h.features[area],seat,action,mutation(h,now,area))
    }
  }

  function project(h: Home, seat: Seat, now: number): Screen {
    const ctx = context(h,now)
    const views = Object.fromEntries(features.map(([key,feature]) =>
      [key, feature.project(h.features[key],seat,ctx)]))
    return {...ctx,seat,features:views,inbox:inbox(h.post,seat),plan:today(h.plan,seat)}
  }
  return {create,replace,tick,apply,project,schedule,due}
}

export type Homes = ReturnType<typeof homes>
