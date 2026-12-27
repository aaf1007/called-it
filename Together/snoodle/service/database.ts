import {DatabaseSync, type SQLInputValue} from "node:sqlite"
import {createHash, randomBytes} from "node:crypto"
import {check, type Seat} from "../core.ts"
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

  constructor(file: string) {
    this.sql = new DatabaseSync(file)
    this.sql.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      PRAGMA busy_timeout = 5000;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS apartments (
        id TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 1, body TEXT NOT NULL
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
        uid TEXT NOT NULL, request TEXT NOT NULL, fingerprint TEXT NOT NULL,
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
    this.run("INSERT INTO receipts VALUES(?,?,?)",uid,request,hash)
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
    this.run("INSERT INTO apartments(id,body) VALUES (?,?)",id,JSON.stringify(state))
    this.run("INSERT INTO members(uid,home,seat) VALUES(?,?,0),(?,?,1)",first,id,second,id)
    this.run("DELETE FROM invites WHERE owner IN (?,?) OR guest IN (?,?)", first,second,first,second)
    return id
  }
  load(home: string): Book {
    const row = this.get<{revision:number,body:string}>("SELECT revision,body FROM apartments WHERE id=?",home)
    check(row, "This home has closed.")
    return {state: JSON.parse(row.body),revision:row.revision}
  }
  save(home: string, book: Book): void {
    const result = this.run("UPDATE apartments SET revision=revision+1, body=? WHERE id=? AND revision=?",
      JSON.stringify(book.state),home,book.revision)
    check(result.changes === 1, "Your apartment changed. Please try again.")
    book.revision++
  }
  archives(uid: string) {
    return this.sql.prepare("SELECT home,closed,body FROM archives WHERE uid=? ORDER BY closed DESC")
      .all(uid).map(row => ({home:String(row.home), closed:Number(row.closed), items:JSON.parse(String(row.body)) as Archive}))
  }
}
