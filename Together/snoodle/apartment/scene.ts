import {
  E, G, L, P, R, W, cloud, cls, coral, daisy, duo, gem, gift, heart, many, shine, star, svg, sym,
} from "../art.ts"
import type { Context, Snapshot } from "../core.ts"
import type { Choice, Slot } from "./catalog.ts"
import { awards, bunny, bunting, finds, frame, mushroom, rug, scale, upholstery } from "./decor.ts"
import type { View } from "./server.ts"

export function crowned(ctx: Context): boolean {
  return new Set(ctx.stamps).size >= 4
}

const moonlight = R(67, 80, 260, 149, 1, "#4e4e99") + E(243, 122, 21, "#fff2bd") +
  E(252, 116, 18, "#4e4e99") + many(19, (i: number) =>
    shine(74 + (41 * i) % 236, 93 + (17 * i) % 74, i % 4 === 0 ? 0.45 : 0.21, "#fff4d1"))
const daylight = R(67, 80, 260, 149, 1, "#8ad9ff") + E(248, 124, 23, "#fff38e") +
  cls("cloud", cloud(112, 134, 0.52) + cloud(259, 148, 0.69) + cloud(198, 115, 0.28))

function windowBay(id: string, night: boolean): string {
  const arch = "M75 223V160A120 67 0 0 1 315 160V223Z"
  const beam = "#fff8ec"
  const sky = `<defs><clipPath id="${id}"><path d="${arch}"/></clipPath></defs><g clip-path="url(#${id})">` +
    (night ? moonlight : daylight) +
    P("M71 179Q119 123 187 168Q226 187 262 161Q302 134 339 158V229H66Z", night ? "#5668a6" : "#66c3bc") +
    R(50, 174, 280, 60, 0, night ? "#465796" : "#53bdde") +
    P("M285 153Q296 172 349 169V201H248Q263 196 285 153Z", night ? "#476c9c" : "#40a696") +
    L("M92 184h18m49 6h34m44-5h25", beam, 3) +
    P("M79 100l32-17h33L76 162zM76 177l88-95h10L76 190z", "#ffffff25") +
    L("M193 83V198M74 158H315", beam, 8) + "</g>"
  return L(arch, "#eabb7d", 19) + L(arch, beam, 13) + sky + R(57, 209, 273, 12, 6, "#ffcb84")
}

const shelf = R(-29, 74, 69, 42, 8, "#d5814b") + R(-33, 69, 77, 10, 5, "#ecac60") +
  R(-7, 56, 39, 13, 4, "#8992ff") + R(-9, 47, 36, 10, 3, "#fffaf4") +
  G(-1, 40, E(0, -3, 14, "#7fc466", 18) + R(-13, 0, 26, 28, 7, "#ffa079") + R(-16, -2, 32, 8, 3, "#ffbe8f"))
const foliage = G(29, 241,
  L("M0 7Q0-58-10-83M0-10Q4-42 15-66", "#4da268", 4) +
  G(-10, -61, P("M0 0Q-23-11-19-45Q14-37 0 0", "#73c564"), 1, -9) +
  G(2, -33, P("M0 0Q-21-19 18-44Q27-15 0 0", "#4bad68") + P("M2 0Q-36 0-38-32Q-16-33 2 0", "#88cf5d")) +
  R(-23, -11, 45, 54, 12, "#cf8963") + R(-28, -18, 55, 15, 7, "#f0a664"))

function couch(index: Choice): string {
  const [rim, back, seat, base, cushion, arm, edge, piping, shadow] = upholstery[index]
  return E(196, 298, 155, "#d0a06a", 11) + R(63, 187, 264, 102, 34, rim) +
    R(59, 183, 270, 90, 30, back) + R(67, 193, 256, 91, 21, seat) +
    G(93, 227, R(-26, -31, 53, 67, 12, "#5ac4ac") + L("M-8-30V32M7-30V32", "#9cdebd", 6), 1, -20) +
    G(292, 230, R(-28, -29, 56, 62, 13, "#ffda68") + daisy(3, -3, 1.35, "#fff4d2"), 1, 20) +
    R(47, 247, 296, 61, 17, base) + R(50, 246, 290, 41, 17, cushion) +
    sym(194, 0, R(-155, 232, 46, 73, 15, arm) + R(-155, 229, 46, 26, 13, edge) +
      R(-155, 237, 46, 22, 11, piping)) + E(195, 273, 112, shadow, 11)
}

const boards = R(0, 262, 390, 230, 0, "#f6c583") + R(0, 253, 390, 10, 0, "#face98") +
  many(4, (i: number) => L(`M0 ${290 + i * 45}H390`, "#edb272") +
    many(4, (k: number) => L(`M${k * 124 + (i % 2 ? 68 : 6)} ${290 + i * 45}v44`, "#edb272")))
const twinkle = cls("hearts", gem(0, 0, 0.76, 8) + heart(-20, 9, 0.32, "#ff7b84", -16) +
  shine(18, -5, 0.45) + shine(-13, -14, 0.38))
const lights = L("M-10 79Q80 143 195 85Q298 136 400 77", "#a8725c", 2.5) +
  sym(195, 0, many(6, (i: number) => G(18 + 32 * i, 88 + Math.sin(i * 0.61) * 22,
    E(0, 3, 10, "#ffed9955") + E(0, 4, 4, "#fffcc8", 5))))

function garland(index: Choice | null, { night, home }: { night: boolean, home: boolean }): string {
  if (index === null) return night ? lights : ""
  const strand = scale(1.3, 0.98, bunting(index, home ? 9 : 23))
  return G(0, 96, strand) + G(195, 96, strand)
}

function clover(ctx: Snapshot<View>, happy: boolean): string {
  if (ctx.view.trip) return ""
  return cls("apt-clover", bunny({
    happy: happy || ctx.view.hop !== null,
    care: ctx.view.care,
    crowned: crowned(ctx),
  }))
}

const joy = cls("apt-joy", gem(241, 336, 0.56, 14) + heart(255, 326, 0.28, coral, 15) +
  shine(143, 356, 1.05) + shine(257, 376, 0.75))
const paw = E(0, 1, 7, "#78344339", 5) + sym(0, 0, E(6, -5, 2.5, "#78344339", 3.7)) + E(0, -8, 2.5, "#78344339", 3.7)

interface Interior {
  home: boolean
  preview?: Slot
  celebrate?: boolean
}

// Home uses a shorter foreground so both sets of paws,
// the rug and the souvenir stay above the sheet. It always shows the shared room.
export function interior(ctx: Snapshot<View>, { home, preview, celebrate = false }: Interior): string {
  const { view, characters, looks } = ctx
  const room = { ...view.room }
  const draft = view.preview
  if (!home && draft && !draft.changed && preview === draft.slot) room[draft.slot] = draft.index
  const animalHats = characters[0] === 0 ? looks : [looks[1], looks[0]]
  const pair = duo(animalHats, celebrate ? "happy" : "open")
  const wall = R(0, 0, 390, 466, 0, view.night ? "#f9ccb3" : "#ffefcf")
  const picture = G(0, -3, frame(ctx, room.frame), 0.94, 7)
  const backdrop = windowBay(home ? "sn-home-bay" : "sn-apartment-bay", view.night) +
    G(355, home ? 148 : 159, shelf + picture) + foliage
  const award = room.milestone === null ? "" : G(45, home ? 135 : 161, awards[room.milestone], home ? 0.94 : 1.05, -8)
  const treasure = room.find === null ? "" : E(0, 22, 30, "#9c626538", 7) + finds[room.find]
  const bunnyArt = clover(ctx, celebrate)
  const hopping = view.hop !== null
  const runner = view.trip ? G(178, 395, paw, 1, 20) + G(195, 386, paw, 1, 32) + G(198, 368, paw, 1, 18) : ""
  const sparkle = shine(72, 169, 0.65) + shine(305, 215, 0.52) + shine(104, 128, 0.44)
  const string = garland(room.garland, { night: view.night, home })

  if (home) {
    return svg(
      wall + G(0, -18, boards) + backdrop + G(0, -20, couch(room.sofa)) +
      G(0, 3, scale(1, 0.92, string)) + award +
      G(195, 287, scale(1, 0.59, rug(room.rug))) +
      G(195, 251, pair, 1.15) + G(193, 127, twinkle) + sparkle +
      (bunnyArt ? E(71, 277, 29, "#68354d24", 6) + G(71, hopping ? 231 : 248, bunnyArt, 0.72) : "") +
      G(316, 251, treasure, 0.9),
      "0 0 390 320", "roomArt",
    )
  }

  return svg(
    wall + G(0, 25, boards + backdrop + couch(room.sofa) + G(195, 266, pair, 1.15) +
      G(193, 142, twinkle) + sparkle) + string + award +
    G(195, 382, rug(room.rug)) + G(285, 369, treasure, 1.12) + runner +
    (bunnyArt ? E(195, 408, 49, "#68354d24", 9) + G(195, hopping ? 360 : 379, bunnyArt, 0.87) : "") +
    (celebrate && bunnyArt ? joy : ""),
    "0 46 390 420", "apt-art",
  )
}

export function outing(ctx: Context, trail: Choice, ready: boolean): string {
  const wall = ["#97d9ff", "#a0dfff", "#d0ecfe"][trail]
  const ground = ["#8bcf75", "#ffda8f", "#6ec693"][trail]
  const horizon = trail === 1 ?
    R(0, 163, 390, 126, 0, "#4dbde5") + L("M0 215Q60 204 130 231T390 197", "#d8fbff", 9) :
    E(111, 251, 269, "#76bea5", 121) + E(330, 252, 189, "#b2d879", 110)
  const meadow = many(12, (i: number) => daisy(14 + (53 * i) % 375, 237 + (i * 47) % 174,
    0.62 + i % 3 * 0.32, i % 3 === 1 ? "#ffc1d6" : W))
  const woods = sym(195, 0, G(152, 310, R(-13, -177, 26, 177, 5, "#955740") +
    E(0, -171, 69, "#469965", 109) + E(-30, -212, 55, "#6ab669", 78) + mushroom, 0.7))
  const shore = L("M0 213Q50 246 90 222T229 207T390 217", W, 7) +
    many(9, (i: number) => star(30 + (69 * i) % 327, 260 + (i * 41) % 148, 0.42, "#ff9b71", 17 * i))
  const surprise = ready ? G(201, 293, gift(), 1.37, 9) + shine(283, 283, 1.4) + shine(301, 320, 0.86)
    : many(5, (i: number) => G(42 + 22 * i, 399 - 7 * i + (i % 2) * 6, paw, 1.15, 54))
  return svg(
    R(0, 0, 390, 469, 0, wall) + cloud(29, 132, 0.9) + cloud(268, 113, 0.78) +
    E(316, 117, 34, "#fff199") + horizon + R(0, 215, 390, 254, 0, ground) +
    [meadow, shore, woods][trail] + E(ready ? 171 : 195, 370, 95, "#80455632", 15) +
    G(ready ? 153 : 195, 305, bunny({ happy: ready, crowned: crowned(ctx) }), 1.83) + surprise,
    "0 46 390 420", "apt-art",
  )
}
