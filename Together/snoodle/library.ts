import {homes} from "./life/home.ts"
import {feature as apartment, setSofa, type State as Room} from "./apartment/server.ts"
import {feature as dates} from "./dates/server.ts"
import {feature as doodle} from "./doodle/server.ts"
import {feature as games} from "./games/server.ts"

export const engine = homes({apartment,dates,doodle,games},{
  arrange: (room,sofa) => setSofa(room as Room,sofa),
  preserve(from,to) {
    const shared = structuredClone((from as Room).shared)
    shared.hop = null
    // A replacement account cannot see old shared art or dates.
    if (shared.room.frame !== 2) shared.room.frame = null
    const fresh = to as Room
    fresh.shared = shared
  },
})
