import { arcadeGames } from "./arcade/index.ts"
import { roomGames } from "./room/index.ts"
import { showGames } from "./show/index.ts"
import { nightGames } from "./nights/index.ts"
import type { GameDefinition } from "./game.ts"

export const games = new Map<string, GameDefinition<unknown>>()
for (const game of [...showGames, ...arcadeGames, ...roomGames, ...nightGames]) {
  games.set(game.id, game)
}

export interface Cover {
  id: string
  art: string
  color: string
  detail: string
}

function cover(id: string, art: string, color: string, detail: string): Cover {
  return { id, art, color, detail }
}

export const shelves = [
  {
    title: "Together",
    covers: [
      cover("room", "OurPlace", "peach", "Decorate, dress up and raise a pet."),
      cover("climb", "Skyward", "sky", "Climb together on a springy rope."),
      cover("crossing", "Picnic", "mint", "Dodge traffic. Meet in the middle."),
      cover("silly", "SillyFive", "sun", "Five ridiculous bets on each other."),
      cover("lights", "Fireflies", "lilac", "Guide two little lights home."),
      cover("movie", "MovieNight", "sky", "Start, pause and catch up together."),
    ],
  },
  {
    title: "Date night",
    covers: [
      cover("show", "HighFive", "lilac", "Three rounds, one inside joke."),
      cover("alibi", "Oops", "peach", "Get your stories straight."),
      cover("memory", "PhotoStrip", "lilac", "One memory. Five words at most."),
      cover("exhibit", "Letter", "sky", "Find a clue and guess what it means."),
      cover("undercover", "Groceries", "sun", "A snack hunt with a secret brief."),
      cover("shift", "Bistro", "mint", "Two jobs, one bustling diner."),
      cover("draft", "Medal", "peach", "Bid on what to do next."),
    ],
  },
  { title: "Classics", covers: [cover("classic", "Cart", "sun", "Make your picks in private.")] },
]

const covers = shelves.flatMap(shelf => shelf.covers)
export function coverFor(id: string): Cover {
  return covers.find(c => c.id === id) ?? covers[0]
}
