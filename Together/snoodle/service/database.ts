import {DatabaseSync, type SQLInputValue} from "node:sqlite"
import {createHash, randomBytes} from "node:crypto"
import {check, type Creation, type Seat, type Stroke} from "../core.ts"
import type {Home} from "../life/home.ts"
import type {Archive} from "../life/shelf.ts"

export const token = (): string => randomBytes(32).toString("base64url")
export const digest = (text: string): string => createHash("sha256").update(text).digest("base64url")
export const validToken = (s: unknown): s is string => typeof s === "string" && /^[a-zA-Z0-9_-]{43}$/.test(s)

export interface Member {
  uid: string
  home: string
  seat: Seat
  help: 0 | 1
}
export interface Book {
  state: Home
  revision: number
}

export class Database {
  readonly sql: DatabaseSync
  private nextCleanup = 0

  constructor(file: string) {
    this.sql = new DatabaseSync(file)
    this.sql.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      PRAGMA busy_timeout = 5000;
      PRAGMA foreign_keys = ON;
      PRAGMA secure_delete = ON;
      CREATE TABLE IF NOT EXISTS apartments (
        id TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 1, body TEXT NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS pictures (
        home TEXT NOT NULL REFERENCES apartments(id) ON DELETE CASCADE,
        id TEXT NOT NULL, ink TEXT NOT NULL, PRIMARY KEY(home,id)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS members (
        uid TEXT PRIMARY KEY, home TEXT NOT NULL REFERENCES apartments(id) ON DELETE CASCADE,
        seat INTEGER NOT NULL CHECK(seat IN (0,1)), help INTEGER NOT NULL DEFAULT 0,
        UNIQUE(home,seat)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS invites (
        id TEXT PRIMARY KEY, owner TEXT UNIQUE NOT NULL, guest TEXT UNIQUE,
        expires INTEGER NOT NULL, body TEXT NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS archives (
        uid TEXT NOT NULL, home TEXT NOT NULL, closed INTEGER NOT NULL, body TEXT NOT NULL,
        PRIMARY KEY(uid,home)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS receipts (
        uid TEXT NOT NULL, request TEXT NOT NULL, fingerprint TEXT NOT NULL, created INTEGER NOT NULL,
        PRIMARY KEY(uid,request)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS sessions (
        key TEXT PRIMARY KEY, uid TEXT NOT NULL, expires INTEGER NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS challenges (
        key TEXT PRIMARY KEY, address TEXT NOT NULL, proof TEXT NOT NULL,
        expires INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0
      ) STRICT;
      CREATE TABLE IF NOT EXISTS limits (
        key TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL
      ) STRICT;
    `)
    // Older installations only had the request fingerprint. Preserve their
    // acknowledgements for a full session from the day of the upgrade.
    this.transaction(() => {
      if (!this.get("SELECT 1 FROM pragma_table_info('receipts') WHERE name='created'")) {
        this.sql.exec("ALTER TABLE receipts ADD COLUMN created INTEGER NOT NULL DEFAULT 0")
        this.run("UPDATE receipts SET created=?",Date.now())
      }
      this.sql.exec("CREATE INDEX IF NOT EXISTS receipt_age ON receipts(created)")
      this.sql.exec("CREATE INDEX IF NOT EXISTS limit_age ON limits(until)")
    })
  }

  get<T>(query: string, ...params: SQLInputValue[]): T | undefined {
    return this.sql.prepare(query).get(...params) as T | undefined
  }
  run(query: string,...params: SQLInputValue[]) {
    return this.sql.prepare(query).run(...params)
  }
  close(): void { this.sql.close() }

  transaction<T>(fn: () => T): T {
    this.sql.exec("BEGIN IMMEDIATE")
    try {
      const result = fn()
      this.sql.exec("COMMIT")
      return result
    } catch (error) {
      this.sql.exec("ROLLBACK")
      throw error
    }
  }

  // The receipt commits with the change. Replays get a fresh authorized
  // projection, never a cached copy of former partner content.
  once(uid: string, request: unknown, command: unknown, fn: () => void): void {
    check(typeof request === "string" && /^[a-zA-Z0-9_-]{16,90}$/.test(request))
    const hash = digest(JSON.stringify(command))
    const seen = this.get<{fingerprint:string}>("SELECT fingerprint FROM receipts WHERE uid=? AND request=?",uid,request)
    if (seen) {
      check(seen.fingerprint === hash, "This request has already been used.")
      return
    }
    fn()
    const now = Date.now()
    this.run("INSERT INTO receipts VALUES(?,?,?,?)",uid,request,hash,now)
    // Receipts outlive every session (90 days) and every client retry.
    if (now>=this.nextCleanup) {
      this.run("DELETE FROM receipts WHERE created<?",now - 100*86_400_000)
      this.nextCleanup = now + 86_400_000
    }
  }

  member(uid: string): Member | undefined {
    return this.get<Member>("SELECT * FROM members WHERE uid=?",uid)
  }
  require(uid: string, home: unknown): Member {
    const member = this.member(uid)
    check(member && member.home === home, "This apartment is no longer linked.")
    return member
  }
  open(state: Home, first: string, second: string): string {
    check(first !== second && !this.member(first) && !this.member(second), "One person is already paired.")
    const id = token()
    this.run("INSERT INTO apartments(id,body) VALUES (?,'{}')",id)
    this.run("UPDATE apartments SET body=? WHERE id=?",this.encode(id,state),id)
    this.run("INSERT INTO members(uid,home,seat) VALUES(?,?,0),(?,?,1)",first,id,second,id)
    this.run("DELETE FROM invites WHERE owner IN (?,?) OR guest IN (?,?)", first,second,first,second)
    return id
  }
  // Completed strokes can occur in a memory, two letters and both archives.
  // Store one copy per home. Active paper and unsent work stay editable in place.
  private encode(home: string, state: Home): string {
    const refs = new Set<string>()
    let inserted = false
    const store = (item: Creation) => {
      if (item.picture) {
        refs.add(item.picture)
        return item
      }
      if (!item.drawing) return item
      const {drawing,...page} = item
      const ink = JSON.stringify(drawing)
      const picture = digest(home + "/" + ink)
      this.run("INSERT OR IGNORE INTO pictures VALUES(?,?,?)",home,picture,ink)
      refs.add(picture)
      inserted = true
      return {...page,picture}
    }
    const {post,shelf} = state
    const letters = post.letters.map(letter => ({...letter,item:store(letter.item)}))
    const memories = shelf.memories.map(store)
    const personal = shelf.personal.map(list => list.map(p =>
      p.id.startsWith("piece/") || p.id.startsWith("mail-") ? {...p,item:store(p.item)} : p))
    if (inserted) {
      this.run("DELETE FROM pictures WHERE home=? AND id NOT IN (SELECT value FROM json_each(?))",
        home,JSON.stringify([...refs]))
    }
    return JSON.stringify({...state,post:{...post,letters},shelf:{...shelf,memories,personal}})
  }
  picture(home: string, id: string): Stroke[] {
    const row = this.get<{ink:string}>("SELECT ink FROM pictures WHERE home=? AND id=?",home,id)
    check(row,"This drawing is no longer available.")
    return JSON.parse(row.ink)
  }
  load(home: string, images: "all" | "catalog" | "turn" = "all"): Book {
    const row = this.get<{revision:number,body:string}>("SELECT revision,body FROM apartments WHERE id=?",home)
    check(row, "This home has closed.")
    const state: Home = JSON.parse(row.body)
    if (images === "all") {
      const restore = (item: Creation) => {
        if (!item.picture) return
        item.drawing = this.picture(home,item.picture)
        delete item.picture
      }
      for (const {item} of state.post.letters) restore(item)
      for (const memory of state.shelf.memories) restore(memory)
      for (const pages of state.shelf.personal) for (const {item} of pages) restore(item)
    } else if (images === "turn") {
      // Only a revision of the same drawing needs its previous strokes for
      // version comparison. Neither spreading a page nor saving reads them.
      for (const page of state.shelf.memories) {
        const id = page.picture
        if (id) Object.defineProperty(page,"drawing",{get:() => this.picture(home,id)})
      }
    }
    return {state,revision:row.revision}
  }
  save(home: string, book: Book): void {
    const result = this.run("UPDATE apartments SET revision=revision+1, body=? WHERE id=? AND revision=?",
      this.encode(home,book.state),home,book.revision)
    check(result.changes === 1, "Your apartment changed. Please try again.")
    book.revision++
  }
  archives(uid: string) {
    return this.sql.prepare("SELECT home,closed,body FROM archives WHERE uid=? ORDER BY closed DESC")
      .all(uid).map(row => ({home:String(row.home), closed:Number(row.closed), items:JSON.parse(String(row.body)) as Archive}))
  }
}
