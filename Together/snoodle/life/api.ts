import type {Pair, Stroke} from "../core.ts"
import type {Access} from "./setup.ts"
import type {Screen} from "./home.ts"
import type {Archive} from "./shelf.ts"

export const challengeLifetime = 10 * 60_000

export interface Invitation {
  id: string
  kind: "join" | "recovery"
  access: Access
  expires: number
  side: "owner" | "guest" | "visitor"
  key?: string
  knock?: string
  stickers?: Pair<number>
  name?: string
  approved?: boolean
}
export interface PrivateArchive {
  home: string
  closed: number
  items: Archive
}
export interface Apartment {
  id: string
  revision: number
  help: boolean
  canHelp: boolean
  recovery?: string
  review?: {title:string, at:number}[]
  creations: number
  parts?: Record<string,string>
  picture?: {id:string,ink:Stroke[]}
  screen?: Screen
}
export interface Status {
  now: number
  account: string
  apartment?: Apartment
  invitation?: Invitation
  history?: PrivateArchive[]
  archives: number
}
export interface ServiceInfo {
  apple: boolean
  email: boolean
  sandbox: boolean
  origin: string
}
export interface WidgetState {
  home: string
  partner: string
  hug?: string
  game?: string
  challenge?: string
  mail?: string
}

export const gameTitles = {
  shop:"Sundae shop", beach:"Spot the swaps", stars:"Starry night", cookies:"Cookie Heist",
  claw:"Double Claw", bunny:"Bunny Rescue", signals:"Tiny Signals", pairs:"Perfect Pairs",
  auction:"Date Auction", sketch:"Sketch Dash", radar:"Love Radar", plot:"Plot Twist", bloom:"Word Bloom",
} as const
export const stickers = [["flower","Flower"],["tea","Tea"],["star","Star"],["movie","Movie"],
  ["heart","Heart"],["beach","Island"],["gift","Gift"],["cabin","Cabin"],["pet","Pup"]] as const
