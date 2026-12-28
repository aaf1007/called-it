import {check,record,type Seat} from "../core.ts"

// NearbyRoom accepts 4 KiB from the browser and sends up to 96 KiB per
// frame. A three-stroke drawing can be much larger than a guest frame.
const width = [48 * 1024, 2048] as const
const cap = [192 * 1024, 64 * 1024] as const
interface Frame {offset:number, last:boolean, bytes:string}

export function frames(sender:Seat, value:object):Frame[] {
  const data = new TextEncoder().encode(JSON.stringify(value))
  check(data.length <= cap[sender], "That turn is too large to send.")
  const packets:Frame[]=[]
  for(let offset=0;offset<data.length;offset+=width[sender]) {
    const slice = data.subarray(offset,offset+width[sender])
    packets.push({offset,last:offset+slice.length===data.length,bytes:btoa(String.fromCharCode(...slice))})
  }
  return packets
}

// WebSockets preserve order. A fresh first frame replaces a half-received
// turn on reconnect. Never combine the tails of different players' turns.
export class Reader {
  private data:Uint8Array
  private length=0
  private sender:Seat

  constructor(sender:Seat){
    this.sender=sender
    this.data=new Uint8Array(cap[sender])
  }
  reset(){this.length=0}
  read(part:unknown):Record<string,unknown> | undefined {
    try {
      if(!record(part) || typeof part.last!=="boolean" || typeof part.bytes!=="string")throw Error()
      if(part.offset===0)this.reset()
      const size=width[this.sender]
      if(part.offset!==this.length || part.bytes.length>4*Math.ceil(size/3))throw Error()
      const binary=atob(part.bytes)
      if(!binary.length || binary.length>size || !part.last && binary.length!==size ||
         this.length+binary.length>this.data.length)throw Error()
      for(let i=0;i<binary.length;i++)this.data[this.length++]=binary.charCodeAt(i)
      if(!part.last)return
      const body=new TextDecoder("utf-8",{fatal:true}).decode(this.data.subarray(0,this.length))
      this.reset()
      const value:unknown=JSON.parse(body)
      return record(value)?value:undefined
    } catch {
      this.reset()
      return
    }
  }
}
