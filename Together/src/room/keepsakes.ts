import { at, box, coral, cream, fill, gold, heart, ink, line, oval, repeat, shape, star } from "./draw.ts"
import type { Keepsake } from "./state.ts"

export const keepsakeDetails = {
  balloon: { name: "Balloon", id: "climb", game: "Skyward Tails", hint: "Reach the balloon together in Skyward Tails." },
  basket: { name: "Basket", id: "crossing", game: "Picnic Crossing", hint: "Meet at all four picnics in Picnic Crossing." },
  lantern: { name: "Lantern", id: "lights", game: "Glow Patrol", hint: "Finish a garden in Glow Patrol." },
  star: { name: "Star", id: "show", game: "The Five-Minute Show", hint: "Earn a team star in The Five-Minute Show." },
  heart: { name: "Heart", id: "silly", game: "Silly Five", hint: "Finish Silly Five." },
  popcorn: { name: "Popcorn", id: "movie", game: "Movie Night", hint: "Start watching together in Movie Night." },
} as const satisfies Record<Keepsake, { name: string; id: string; game: string; hint: string }>

// The same little 48 × 48 drawings go in the album and the frame by the window.
export function keepsakeArt(kind: Keepsake): string {
  switch (kind) {
    case "balloon":
      return line("M-8 4L-5 14M8 4L5 14", ink, 2.2) +
        shape("M-8 7C-27 -9 -15 -21 0 -21S27 -9 8 7Z", "#f3727e", ink, 2.4) +
        shape("M-4 7Q-15 -16 0 -21Q15 -16 4 7Z", "#ffd58a", "#a74445", 1.6) +
        heart(0, -6, .56, cream) + box(-8, 5, 16, 4, 2, gold, ink) +
        shape("M-7 13H7L5 21H-5Z", "#e69850", ink, 2.2) + line("M-3 16H3", cream, 1.5)
    case "basket":
      return line("M-15 0C-17 -27 17 -27 15 0", ink, 6) +
        line("M-15 0C-17 -27 17 -27 15 0", "#eeab61", 2.5) +
        oval(5, -4, 7, 7, coral, ink) + shape("M5 -11Q5 -18 13 -15Q12 -9 5 -11Z", "#68b77a") +
        shape("M-19 -1H19L15 14Q14 18 10 18H-10Q-14 18 -15 14Z", "#e99647", ink, 2.5) +
        line("M-14 9H14M-8 5L-6 15M0 6V15M8 5L6 15", "#ffc970", 2.8) +
        box(-21, -4, 42, 7, 3, cream, ink, 2.4) +
        repeat(5, i => box(-18 + i * 8, -3, 4, 5, 0, "#fa7181"))
    case "lantern":
      return oval(0, -14, 7, 7, "none", ink, 2.5) +
        box(-12, -7, 24, 24, 6, "#ffa339", ink, 2.6) + oval(0, 5, 9, 9, "#ffda6c") +
        star(0, 5, 1, "#fffede") +
        shape("M-15 -6L-7 -14H7L15 -6Z", "#589e95", ink, 2.5) + line("M-5 -11H5", "#b4ecd1", 2) +
        box(-14, 15, 28, 6, 3, "#589e95", ink, 2.5) + star(-18, 7, .62) + star(19, -2, .45)
    case "star":
      return at(0, 0,
        shape("M-3 -19Q0 -25 3 -19L8 -9L19 -7Q25 -6 20 -1L12 7L14 17Q15 23 9 20L0 15L-9 20Q-15 23 -14 17L-12 7L-20 -1Q-25 -6 -19 -7L-8 -9Z",
          gold, ink, 2.5) +
        line("M-14 -3L-5 -5L-1 -13", "#fff7bb", 3) +
        oval(-5, 1, 1.6, 2.4, ink) + oval(5, 1, 1.6, 2.4, ink) + line("M-3 6Q0 9 3 6", ink, 2) +
        oval(-9, 5, 2.5, 1.5, "#ff9973") + oval(9, 5, 2.5, 1.5, "#ff9973"), "rotate(7)")
    case "heart":
      return at(-2, 2, heart(0, 0, 1.75, "#fa6b80") +
        line("M-12 -5Q-10 -11 -6 -9", cream, 3.4), "rotate(-12)") +
        at(11, 7, heart(0, 0, .94, "#ffb2b4"), "rotate(14)") + star(14, -14, .85)
    case "popcorn":
      return shape("M-17 -1Q-24 -13 -13 -14Q-12 -22 -5 -18Q0 -26 6 -18Q15 -21 15 -13Q23 -11 17 -1Z",
        "#ffe48e", ink, 2.5) +
        line("M-12 -8Q-11 -13 -6 -10M-3 -14Q-1 -18 3 -14M6 -9Q9 -13 12 -9", cream, 3.6) +
        shape("M-18 -4Q-12 1 -6 -4Q0 1 6 -4Q12 1 18 -4L13 20H-13Z", "#f25950", ink, 2.5) +
        fill("M-13 -1H-8L-6 19H-10ZM-2 -1H2V19H-2ZM8 -1H13L10 19H6Z", cream) +
        heart(0, 9, .72, gold)
  }
}
