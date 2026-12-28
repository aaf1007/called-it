import {check,gameIds,record,Refusal,type GameId,type Snapshot} from "../core.ts"
import type {View} from "../games/server.ts"
import {nickname} from "../life/setup.ts"
import {Table} from "./table.ts"

export type Board = Snapshot<View>
export function isGame(value:unknown):value is GameId {return gameIds.some(id=>id===value)}
const failed = (e:unknown)=>e instanceof Refusal?e.message:"Couldn’t play that turn. Try again."

interface Options {
  name:string
  send:(payload:object)=>void
  render:(board:Board)=>void
  toast:(text:string)=>void
}

export interface Player {
  now():number
  move(action:unknown):Promise<boolean>
  receive(input:Record<string,unknown>):void
  tick():void
  disconnect():void
  close():void
}

// Only the iPhone has a table. There is one outstanding guest move at
// a time. An acknowledgement lost when switching apps can be repeated.
export class Host implements Player {
  private table?:Table
  private display=0
  private answered=0
  private previousError=""
  private options:Options
  private start:GameId | ""
  constructor(options:Options,start:GameId|""){
    this.options=options
    this.start=start
  }
  // A fresh tab has no last page. Resume the game on the host's screen
  // without replacing the table or resetting the guest's sequence.
  resumeAt(page:string){this.start=isGame(page)?page:""}
  now(){return Date.now()}
  private update(now:number){
    if(!this.table || this.display===this.table.revision)return
    this.options.render(this.table.snapshot(0,now))
    this.display=this.table.revision
  }
  tick(){
    const now=this.now()
    if(!this.table?.tick(now))return
    this.update(now)
    this.options.send({type:"changed"})
  }
  async move(action:unknown) {
    if(!this.table)return false
    const now=this.now()
    try {this.table.apply(0,action,now)}
    catch(error){this.options.toast(failed(error));return false}
    this.update(now)
    this.options.send({type:"changed"})
    return true
  }
  receive(input:Record<string,unknown>){
    const {request,revision,sequence,action}=input
    if(input.type!=="sync" || typeof request!=="number" || !Number.isSafeInteger(request))return
    const now=this.now()
    if(!this.table){
      try{this.table=new Table(this.options.name,nickname(input.name),now)}
      catch{this.options.send({type:"badName"});return}
    }
    this.table.tick(now)
    if(typeof sequence==="number" && sequence===this.answered+1){
      this.answered=sequence
      this.previousError=""
      try{this.table.apply(1,action,now)}
      catch(error){this.previousError=failed(error)}
    }
    this.update(now)
    this.options.send({
      type:"reply",request,now,start:this.start,revision:this.table.revision,
      answered:this.answered,issue:sequence===this.answered?this.previousError:"",
      board:revision===this.table.revision?undefined:this.table.snapshot(1,now),
    })
  }
  disconnect(){}
  close(){this.table=undefined}
}

interface Move {
  sequence:number
  action:unknown
  finish:(ok:boolean)=>void
}

export class Guest implements Player {
  start:GameId|""=""
  private options:Options
  private skew=0
  private sample={received:0,rtt:Infinity}
  private revision=0
  private seated=false
  private retryAfter=1600
  private answered=0
  private moves:Move[]=[]
  private sent=0
  private request=0
  private online=false
  private busy=false
  private invalidated=false
  constructor(options:Options){this.options=options}
  now(){return Date.now()+this.skew}
  private sync() {
    if(!this.online || this.busy)return
    const move=this.moves[0]
    this.sent=Date.now()
    this.busy=true
    this.invalidated=false
    try{
      this.options.send({
        type:"sync",request:++this.request,revision:this.revision,
        name:this.options.name,sequence:move?.sequence,action:move?.action,
      })
    } catch(error){
      this.busy=false
      this.options.toast(failed(error))
      if(move) {
        // No frame was sent. Keep consecutive sequence numbers for later turns.
        this.moves.shift()
        for(const pending of this.moves)pending.sequence--
        move.finish(false)
      }
    }
  }
  tick() {
    if(!this.online)return
    const elapsed=Date.now()-this.sent
    // A retry replaces the request number. On slow Wi-Fi, leave enough time
    // for one of those requests to finish before replacing it again.
    if(this.busy && (elapsed>=this.retryAfter || elapsed<0)){
      this.busy=false
      this.retryAfter=Math.min(this.retryAfter*2,12_800)
    }
    if(this.moves.length || elapsed>=900 || elapsed<0)this.sync()
  }
  move(action:unknown):Promise<boolean>{
    // A reconnect needs a fresh projection, but an editor may still be
    // flushing the last keystroke from the already approved guest.
    if(!this.seated || this.moves.length>=32)return Promise.resolve(false)
    return new Promise(finish=>{
      this.moves.push({action,finish,sequence:this.answered+this.moves.length+1})
      this.sync()
    })
  }
  receive(input:Record<string,unknown>){
    if(input.type==="ready"){
      this.online=true
      this.busy=false
      this.sample={received:0,rtt:Infinity}
      this.sync()
      return
    }
    if(!this.online)return
    if(input.type==="changed"){
      this.invalidated=true
      this.sync()
      return
    }
    if(input.type!=="reply" || !this.busy || input.request!==this.request)return
    const {now,revision,board,answered}=input
    check(typeof revision==="number" && typeof now==="number" && typeof answered==="number")
    const received=Date.now()
    const rtt=received-this.sent
    this.retryAfter=Math.max(1600,Math.min(12_800,2*rtt))
    if(rtt>=0 && (rtt<=this.sample.rtt || received-this.sample.received>60_000)) {
      this.skew=now-Math.round((received+this.sent)/2)
      this.sample={received,rtt}
    }
    this.answered=answered
    this.busy=false
    if(isGame(input.start))this.start=input.start
    if(board){
      check(record(board) && board.seat===1 && record(board.view))
      this.revision=revision
      this.seated=true
    }
    const first=this.moves[0]
    if(first && first.sequence===answered){
      this.moves.shift()
      if(typeof input.issue==="string" && input.issue)this.options.toast(input.issue)
      first.finish(!input.issue)
    }
    if(board)this.options.render(board as unknown as Board)
    if(this.moves.length || this.invalidated)this.sync()
  }
  disconnect(){
    this.online=this.busy=false
    this.revision=0
  }
  close(){
    this.seated=false
    this.disconnect()
    for(const move of this.moves.splice(0))move.finish(false)
  }
}
