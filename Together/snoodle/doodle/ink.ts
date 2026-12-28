import type { Stroke } from "../core.ts"

export const palette = [
  { color: "#3982e6", name: "Blue" },
  { color: "#ff546c", name: "Pink" },
  { color: "#f38737", name: "Orange" },
  { color: "#ffbf22", name: "Yellow" },
  { color: "#0fb595", name: "Teal" },
  { color: "#8863ea", name: "Purple" },
  { color: "#28354b", name: "Ink" },
] as const

export const penWidth = 6 / 320
export const batchSize = 128
export const hintLimit = 38
export type Point = [number, number]
export type Stamp = "cat" | "face" | "hearts"

// The same normalized pen paths are used on the desk, in the envelope and in each archive.
function stroke(color: string, width: number, points: Point[]): Stroke {
  return {
    color,
    width: width / 320,
    points: points.map(([x, y]) => [Math.round(x * 10) / 3200, Math.round(y * 10) / 2720]),
  }
}

function hearts(x: number, y: number): Stroke[] {
  function one(size: number, atX: number, atY: number, color: string, tilt: number): Stroke {
    const points: Point[] = []
    for (let i = 0; i <= 32; i++) {
      const angle = (Math.PI * i) / 16
      const dx = size * 16 * Math.sin(angle) ** 3
      const dy =
        -size * (13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle))
      points.push([atX + dx * Math.cos(tilt) - dy * Math.sin(tilt), atY + dx * Math.sin(tilt) + dy * Math.cos(tilt)])
    }
    return stroke(color, 5 * size, points)
  }
  return [one(0.94, x, y, "#ff546c", -0.3), one(0.51, x + 24, y - 17, "#ff86a5", 0.3)]
}

export function stampInk(stamp: Stamp, index: number): Stroke[] {
  if (stamp === "hearts") {
    const spots = [
      [48, 63],
      [246, 209],
      [157, 44],
      [76, 206],
      [163, 132],
      [236, 63],
    ]
    const [x, y] = spots[(index + 4) % spots.length]
    return hearts(x, y)
  }
  if (stamp === "face") {
    const smile = (points: Point[]) => stroke(palette[0].color, 7, points)
    return [
      smile([
        [110, 148],
        [114, 140],
        [118, 137],
        [122, 137],
        [126, 139],
        [132, 145],
      ]),
      smile([
        [187, 144],
        [192, 139],
        [198, 137],
        [203, 140],
        [207, 148],
      ]),
      smile([
        [146, 171],
        [151, 175],
        [156, 174],
        [160, 168],
        [165, 174],
        [171, 174],
        [176, 169],
      ]),
      smile([
        [156, 159],
        [160, 163],
        [164, 159],
        [156, 159],
      ]),
      stroke("#ff96a0", 13, [
        [102, 165],
        [110, 165],
      ]),
      stroke("#ff96a0", 13, [
        [206, 166],
        [214, 166],
      ]),
      ...hearts(259, 81),
    ]
  }
  const outline = (points: Point[]) => stroke(palette[2].color, 6.6, points)
  return [
    outline([
      [73, 129],
      [71, 111],
      [71, 89],
      [73, 70],
      [75, 62],
      [80, 60],
      [89, 64],
      [101, 74],
      [121, 93],
      [138, 90],
      [154, 89],
      [169, 89],
      [187, 92],
      [205, 76],
      [221, 66],
      [231, 63],
      [237, 65],
      [240, 74],
      [241, 87],
      [240, 104],
      [239, 120],
      [249, 137],
      [254, 150],
      [255, 161],
      [253, 174],
      [246, 187],
      [235, 196],
      [220, 203],
      [203, 209],
      [183, 213],
      [160, 215],
      [140, 215],
      [117, 213],
      [98, 209],
      [86, 203],
      [73, 194],
      [65, 185],
      [61, 174],
      [60, 164],
      [63, 148],
      [73, 129],
    ]),
    outline([
      [131, 93],
      [134, 111],
    ]),
    outline([
      [154, 92],
      [154, 115],
    ]),
    outline([
      [177, 94],
      [175, 108],
    ]),
    outline([
      [81, 149],
      [41, 141],
    ]),
    outline([
      [79, 165],
      [39, 171],
    ]),
    outline([
      [239, 153],
      [272, 143],
    ]),
    outline([
      [240, 166],
      [276, 175],
    ]),
    stroke("#ffa0a0", 4.3, [
      [91, 86],
      [107, 101],
      [89, 109],
      [91, 86],
    ]),
    stroke("#ffa0a0", 4.3, [
      [206, 102],
      [224, 83],
      [223, 112],
      [206, 102],
    ]),
  ]
}
