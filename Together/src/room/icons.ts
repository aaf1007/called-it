import type { Player } from "../game.ts"
import { floors, paints, wallpaper } from "./cottage.ts"
import { at, box, fill, flower, gold, heart, ink, line, oval, repeat, shape, star, svg } from "./draw.ts"
import { bunny, hatArt, portrait, shirt } from "./friends.ts"
import { furnishing } from "./furniture.ts"
import type { Category, Mood } from "./state.ts"

export const tabs = ["React", "Dress", "Decor", "Pet"] as const
export type Tab = typeof tabs[number]

export function tabArt(tab: Tab): string {
  switch (tab) {
    case "React": return svg("-17 -16 34 32", heart(0, 0, 1.29) + star(11, -9, 0.6))
    case "Dress": return svg("-19 -16 38 32",
      shape("M-6 -12Q0 -3 6 -12L16 -6L11 1L9 -1V13H-9V-1L-12 1L-16 -6Z", "#82c6e8", ink, 2.2) + flower(0, 2, 0.44))
    case "Decor": return svg("-21 -16 42 32",
      line("M-12 9v4M12 9v4", ink, 3) + box(-14, -11, 28, 19, 6, "#ffb056", ink, 2.4) +
      box(-12, 1, 24, 9, 2, "#ffdf8c", ink, 2.1) + box(-18, -4, 8, 14, 4, "#ffa35b", ink, 2.2) +
      box(10, -4, 8, 14, 4, "#ffa35b", ink, 2.2) + line("M0 0V-8", ink, 1.6))
    case "Pet": return svg("-30 -61 60 63", bunny(0, 0))
  }
}

export function lightArt(night: boolean): string {
  const moon = shape("M3 -12A13 13 0 1 0 13 5Q-3 6 3 -12Z", "#b5b0ef", ink, 2.2) + star(10, -7, 0.8)
  const sun = oval(0, 0, 9, 9, gold, ink, 2.4) + repeat(8, i => at(0, 0, line("M0 -12V-15", ink, 2.2), `rotate(${i * 45})`))
  return svg("-17 -17 34 34", night ? sun : moon)
}

export function reaction(id: Player, mood: Mood): string {
  const face = at(0, 0, portrait(id, mood), mood === "sulk" ? "rotate(-8)" : "rotate(5)")
  let accent = ""
  switch (mood) {
    case "happy":
      return svg("-74 -60 148 120",
        at(-26, 5, portrait(0, "happy", 0, true), "scale(.8) rotate(8)") +
        at(26, 4, portrait(1, "happy", 0, true), "scale(.8) rotate(-8)") + heart(0, -39, 1.8))
    case "sulk":
      accent = line("M31 -34q-6 -21 12 -11q16 -4 13 10q1 9 -14 8q-6 -7 2 -9", "#755e70", 5.6)
      break
    case "nap":
      accent = line("M32 -46H55L32 -24H55", "#564c96", 7)
      break
    case "dance":
      accent = line("M41 -18V-45L57 -50", ink, 7) + oval(35, -18, 10, 7, ink)
      break
    case "silly":
      accent = star(38, -35, 1.7) + star(-41, -32, 1.05)
      break
  }
  return svg("-62 -55 124 100", face + accent)
}

export function outfitArt(part: "hat" | "top", style: number): string {
  if (part === "top") return svg("-36 -30 72 60", shirt(style))
  if (style === 0) return svg("-24 -22 48 44", oval(0, 0, 14, 14, "none", "#a58676", 3) + line("M-10 10L10 -10", "#a58676", 3))
  return svg("-26 -24 52 46", hatArt(style))
}

export function swatch(item: Category, style: number): string {
  switch (item) {
    case "Wall": {
      const [base, , , edge] = paints[style]
      return svg("-3 -2 63 46", box(0, 0, 57, 42, 7, base, edge, 2.2) +
        at(2, 3, wallpaper(style), "scale(.84)") + at(28, 3, wallpaper(style), "scale(.84)"))
    }
    case "Floor": {
      const [base, light, groove] = floors[style]
      return svg("-3 -2 63 46", box(0, 0, 57, 42, 7, base, groove, 2.2) +
        fill("M1 14H56V27H1Z", light) + line("M1 14H56M1 27H56M19 1V14M19 27V41M38 14V27", groove, 2))
    }
    case "Rug":
      return style === 3 ? outfitArt("hat", 0) : svg("-168 -90 336 182", furnishing(item, style))
    case "Sofa": return svg("-104 -105 208 120", furnishing(item, style))
    case "Shelf": return svg("-70 -156 140 169", furnishing(item, style))
    case "Plant": return svg("-65 -148 130 158", furnishing(item, style))
  }
}
