import type { Direction } from "../src/arcade/session.ts"

// Safe hop times within each street at 60 Hz, including final steps on the grass.
// Use a fixed traffic seed in both the engine and browser for this route.
export const trafficSeed = 42
export const gaps = [
  [[0, 14, 42, 56, 70], [0, 14, 28, 42, 56]],
  [[0, 14, 364, 378, 392, 406, 420], [56, 70, 154, 168, 182, 196]],
  [[70, 84, 98, 112, 126, 140, 154, 168, 182], [0, 14, 28, 56, 70, 84, 98]],
  [[210, 224, 238, 350, 364, 378, 392, 406, 420], [56, 70, 84, 154, 168, 182, 196, 210, 224]],
]

// Absolute launch frames and directions. Wait on the flower for the thorn
// to pass on Bloom Path, and ride the long cloud sweeps on Cloud Ride.
export const launches: Record<string, [frame: number, direction: Direction][]> = {
  "Bloom Path": [
    [0, 1], [60, -1], [135, 0], [210, 1],
    [270, -1], [330, 0], [405, 1], [480, -1],
    [540, -1], [600, 1], [750, -1], [825, 1],
    [900, 1], [960, -1], [1035, -1], [1095, 1], [1170, 0],
  ],
  "Cloud Ride": [
    [0, 0], [60, 1], [120, -1], [180, -1], [240, 1],
    [315, 0], [390, 1], [630, -1], [825, -1], [885, 1],
    [945, -1], [1065, 1], [1155, 1], [1245, -1], [1410, -1], [1470, 1],
    [1560, 1], [1620, -1], [1770, -1], [1860, 1], [1920, 1], [1980, -1],
  ],
}
