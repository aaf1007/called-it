import { fps } from "./session.ts"

export interface Ledge {
  x: number
  y: number
  width: number
  kind?: "flag" | "spring" | "cloud" | "basket"
  drift?: number
  speed?: number
  heart?: number // Offset from the ledge's centre.
}

interface Bramble {
  x: number
  y: number
  range: number
  speed: number
}

export const zones = ["Daisy Bluffs", "Windmill Hill", "Apricot Glow", "Moonrise"]

export function brambleX(bramble: Bramble, frame: number): number {
  return bramble.x + bramble.range * Math.sin(bramble.speed * frame / fps + bramble.y)
}

// Only the route index travels with the climbers. The host and both painters
// use the same ledge positions, including when a cloud carries a heart.
function route(layout: { name: string; detail: string; ledges: Ledge[]; brambles: Bramble[] }) {
  const { ledges } = layout
  return {
    ...layout,
    summit: ledges.length - 1,
    flags: ledges.flatMap((ledge, index) => ledge.kind === "flag" ? [index] : []),
    hearts: ledges.flatMap((ledge, index) => ledge.heart !== undefined ? [index] : []),
    ledgeX(index: number, frame: number): number {
      const ledge = ledges[index]
      if (!ledge.drift) return ledge.x
      return ledge.x + ledge.drift * Math.sin(index + frame / fps * (ledge.speed ?? 1.25))
    },
  }
}

// Height starts at the launch garden. A regular jump clears 106 units,
// a flower clears 173. Each flag is a safe regrouping place.
const kiteTrail = route({
  name: "Kite Trail", detail: "Classic climb",
  ledges: [
    { x: 180, y: 0, width: 272 },
    { x: 83, y: 70, width: 123, heart: -10 },
    { x: 182, y: 143, width: 116 },
    { x: 278, y: 218, width: 120, heart: 12 },
    { x: 256, y: 299, width: 97 },
    { x: 154, y: 371, width: 184, kind: "flag", heart: -10 },

    { x: 61, y: 451, width: 102, kind: "spring" },
    { x: 180, y: 586, width: 126, heart: -12 },
    { x: 277, y: 661, width: 94, kind: "cloud", drift: 28 },
    { x: 176, y: 733, width: 102, kind: "spring", heart: 0 },
    { x: 73, y: 875, width: 102 },
    { x: 173, y: 953, width: 180, kind: "flag" },

    { x: 264, y: 1036, width: 98, kind: "cloud", drift: 39, heart: 0 },
    { x: 161, y: 1110, width: 96 },
    { x: 66, y: 1186, width: 96, kind: "cloud", drift: 17, heart: -4 },
    { x: 158, y: 1271, width: 93, kind: "spring" },
    { x: 273, y: 1407, width: 102, kind: "cloud", drift: 30, heart: 10 },
    { x: 181, y: 1495, width: 173, kind: "flag" },

    { x: 89, y: 1581, width: 90, kind: "cloud", drift: 37, speed: 1.7 },
    { x: 183, y: 1662, width: 94, kind: "spring", heart: -12 },
    { x: 289, y: 1806, width: 98, kind: "cloud", drift: 19, speed: 1.7 },
    { x: 195, y: 1892, width: 85, kind: "cloud", drift: 52, speed: 1.7, heart: 4 },
    { x: 90, y: 1962, width: 90, kind: "spring" },
    { x: 204, y: 2102, width: 157, kind: "basket", heart: 0 },
  ],
  brambles: [
    { x: 80, y: 256, range: 44, speed: 1.7 },
    { x: 264, y: 476, range: 60, speed: 1.4 },
    { x: 290, y: 813, range: 48, speed: 1.9 },
    { x: 100, y: 1074, range: 72, speed: 1.6 },
    { x: 235, y: 1229, range: 84, speed: 1.9 },
    { x: 74, y: 1398, range: 48, speed: 1.5 },
    { x: 230, y: 1614, range: 80, speed: 2.1 },
    { x: 103, y: 1789, range: 74, speed: 1.65 },
    { x: 266, y: 1988, range: 90, speed: 1.8 },
  ],
})

// Wide, still flowers give the pair room to line up for consecutive boosts.
// The first two sections each introduce a different straight-up jump.
const bloomPath = route({
  name: "Bloom Path", detail: "Big bounces",
  ledges: [
    { x: 180, y: 0, width: 272 },
    { x: 280, y: 74, width: 134, kind: "spring", heart: 0 },
    { x: 148, y: 210, width: 130, kind: "spring", heart: -8 },
    { x: 140, y: 354, width: 132, heart: 6 },
    { x: 240, y: 434, width: 180, kind: "flag" },

    { x: 140, y: 509, width: 124, kind: "spring", heart: -10 },
    { x: 140, y: 647, width: 122, kind: "spring", heart: 12 },
    { x: 270, y: 795, width: 122, heart: 0 },
    { x: 170, y: 875, width: 180, kind: "flag" },

    { x: 74, y: 954, width: 118, kind: "spring", heart: -4 },
    { x: 206, y: 1096, width: 120, kind: "spring", heart: 14 },
    { x: 76, y: 1240, width: 120, kind: "spring", heart: 0 },
    { x: 206, y: 1384, width: 181, kind: "flag" },

    { x: 296, y: 1460, width: 106, kind: "spring" },
    { x: 166, y: 1602, width: 116, heart: -18 },
    { x: 68, y: 1684, width: 110, kind: "spring", heart: -8 },
    { x: 195, y: 1827, width: 116, kind: "spring", heart: 4 },
    { x: 195, y: 1976, width: 164, kind: "basket", heart: -6 },
  ],
  brambles: [
    { x: 268, y: 300, range: 54, speed: 1.4 },
    { x: 243, y: 588, range: 67, speed: 1.6 },
    { x: 72, y: 760, range: 48, speed: 1.8 },
    { x: 274, y: 1175, range: 74, speed: 1.45 },
    { x: 269, y: 1301, range: 59, speed: 1.9 },
    { x: 80, y: 1535, range: 53, speed: 1.75 },
    { x: 241, y: 1776, range: 70, speed: 1.6 },
  ],
})

// Long sweeps across the middle bridge the two sides. Shorter clouds at
// the edges turn the trip back into a choice of when to jump or ride.
const cloudRide = route({
  name: "Cloud Ride", detail: "Moving clouds",
  ledges: [
    { x: 180, y: 0, width: 272 },
    { x: 142, y: 72, width: 124, kind: "cloud", drift: 48, speed: 0.9, heart: 0 },
    { x: 273, y: 146, width: 122, heart: 8 },
    { x: 186, y: 224, width: 122, kind: "cloud", drift: 74, speed: 1.08 },
    { x: 74, y: 302, width: 118, heart: -10 },
    { x: 174, y: 380, width: 176, kind: "flag" },

    { x: 200, y: 460, width: 120, kind: "cloud", drift: 78, speed: 1.1, heart: 0 },
    { x: 288, y: 538, width: 116, kind: "spring" },
    { x: 167, y: 678, width: 116, kind: "cloud", drift: 64, speed: 0.98, heart: -8 },
    { x: 82, y: 757, width: 108, kind: "cloud", drift: 22 },
    { x: 173, y: 835, width: 184, kind: "flag" },

    { x: 74, y: 918, width: 114, kind: "spring", heart: -8 },
    { x: 183, y: 1056, width: 118, kind: "cloud", drift: 78, speed: 1.18, heart: 12 },
    { x: 276, y: 1138, width: 112, kind: "cloud", drift: 23, speed: 0.82 },
    { x: 188, y: 1216, width: 116, kind: "cloud", drift: 69, speed: 1.26, heart: 2 },
    { x: 81, y: 1297, width: 116, kind: "spring" },
    { x: 212, y: 1435, width: 184, kind: "flag" },

    { x: 282, y: 1519, width: 102, kind: "cloud", drift: 24, speed: 1.1, heart: -4 },
    { x: 183, y: 1597, width: 108, kind: "cloud", drift: 74, speed: 1.4 },
    { x: 72, y: 1677, width: 108, kind: "cloud", drift: 16, speed: 1.5, heart: 8 },
    { x: 175, y: 1759, width: 112, kind: "cloud", drift: 65, speed: 1.15, heart: -6 },
    { x: 278, y: 1836, width: 110, kind: "spring" },
    { x: 159, y: 1978, width: 163, kind: "basket", heart: 0 },
  ],
  brambles: [
    { x: 66, y: 144, range: 43, speed: 1.7 },
    { x: 280, y: 288, range: 56, speed: 1.5 },
    { x: 86, y: 602, range: 60, speed: 1.8 },
    { x: 256, y: 795, range: 68, speed: 1.7 },
    { x: 273, y: 993, range: 61, speed: 2 },
    { x: 75, y: 1163, range: 55, speed: 1.5 },
    { x: 285, y: 1364, range: 58, speed: 1.8 },
    { x: 281, y: 1665, range: 58, speed: 1.7 },
    { x: 107, y: 1896, range: 88, speed: 1.9 },
  ],
})

export const routes = [kiteTrail, bloomPath, cloudRide]
