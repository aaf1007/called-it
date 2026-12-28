import { gameTitles } from "../life/api.ts"
import type { GameId } from "../core.ts"

export const moods = ["All", "Funny", "Sweet", "Team", "Duel"] as const
export type Mood = (typeof moods)[number]
export const times = ["All times", "Anytime", "Together"] as const
export type Time = (typeof times)[number]
interface Listing {
  title: string
  mood: Exclude<Mood, "All">
  time: Exclude<Time, "All times">
  description: string
  shade: string
  accent: string
}
export const catalog = {
  shop: {
    title: gameTitles.shop,
    mood: "Sweet",
    time: "Anytime",
    description: "Guess your partner’s order, right down to the sprinkles.",
    shade: "#ffd9df",
    accent: "#ff9bab",
  },
  beach: {
    title: gameTitles.beach,
    mood: "Team",
    time: "Together",
    description: "Compare two beaches. Find the three things that changed.",
    shade: "#b6edff",
    accent: "#5eb8ed",
  },
  stars: {
    title: gameTitles.stars,
    mood: "Team",
    time: "Together",
    description: "Turn your own stars to help two hearts find each other.",
    shade: "#5d52b9",
    accent: "#9c86ff",
  },
  cookies: {
    title: gameTitles.cookies,
    mood: "Duel",
    time: "Anytime",
    description: "Hide your cookie. Tell a lie. Can your partner catch you?",
    shade: "#ffe1a7",
    accent: "#ffaa3c",
  },
  claw: {
    title: gameTitles.claw,
    mood: "Team",
    time: "Together",
    description: "One aims. One grabs. Rescue three plushies from the arcade.",
    shade: "#e5d8ff",
    accent: "#bb93f1",
  },
  bunny: {
    title: gameTitles.bunny,
    mood: "Team",
    time: "Together",
    description: "One sees the traps. One moves Clover. Find the key and get home.",
    shade: "#caf3cd",
    accent: "#70cf92",
  },
  signals: {
    title: gameTitles.signals,
    mood: "Sweet",
    time: "Anytime",
    description: "Send a memory in three pictures. Will they know the one?",
    shade: "#ffdce9",
    accent: "#ff92b3",
  },
  pairs: {
    title: gameTitles.pairs,
    mood: "Team",
    time: "Anytime",
    description: "Two secret decks. Take turns looking for six matching pairs.",
    shade: "#cbefff",
    accent: "#73b7f5",
  },
  auction: {
    title: gameTitles.auction,
    mood: "Duel",
    time: "Anytime",
    description: "Five coins, three date perks. How much is the last bite worth?",
    shade: "#ffe9aa",
    accent: "#f6ad43",
  },
  sketch: {
    title: gameTitles.sketch,
    mood: "Funny",
    time: "Anytime",
    description: "Can you get your partner to guess a mystery word in three strokes?",
    shade: "#c9f5ec",
    accent: "#6bd1c2",
  },
  radar: {
    title: gameTitles.radar,
    mood: "Sweet",
    time: "Anytime",
    description: "Rate a date idea in secret. Can they guess within five points?",
    shade: "#ffd4e7",
    accent: "#ed82ad",
  },
  plot: {
    title: gameTitles.plot,
    mood: "Funny",
    time: "Anytime",
    description: "Write a ridiculous cover story together without seeing the other half.",
    shade: "#ffdcca",
    accent: "#ff9465",
  },
  bloom: {
    title: gameTitles.bloom,
    mood: "Duel",
    time: "Together",
    description: "Race the clock on the same board. Only words your partner missed count.",
    shade: "#c9f4df",
    accent: "#77d6a6",
  },
} as const satisfies Record<GameId, Listing>

export const order: GameId[] = [
  "bloom",
  "cookies",
  "claw",
  "bunny",
  "signals",
  "sketch",
  "radar",
  "pairs",
  "auction",
  "plot",
  "shop",
  "beach",
  "stars",
]
