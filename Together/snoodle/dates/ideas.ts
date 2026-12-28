export const ideas = {
  movie: {
    title: "Movie picnic",
    meta: "At home · 2 hours",
    ask: "Bring a blanket and a laptop. Watch a film under the stars.",
    plan: "One of you picks the film. The other packs the snacks.",
  },
  pastry: {
    title: "Pastry swap",
    meta: "Out and about · 30 min",
    ask: "Pick a pastry for each other in secret. Trade bags at the park.",
    plan: "Meet at your favourite bakery and split both treats.",
  },
  portraits: {
    title: "Portrait night",
    meta: "At home · 15 min",
    ask: "Draw each other without looking down. No peeking until the big reveal.",
    plan: "Grab two pens and a timer. Sign your portraits for the fridge.",
  },
  sunset: {
    title: "Sunset stroll",
    meta: "Out and about · 45 min",
    ask: "Take turns picking left or right at each corner. Catch the sunset on the way.",
    plan: "Check sunset time and meet half an hour before the sky turns pink.",
  },
  sundae: {
    title: "Sundae bar",
    meta: "At home · 20 min",
    ask: "Open a tiny ice cream shop in the kitchen. Make each other a mystery sundae.",
    plan: "Get two bowls, a favourite flavour and three wild toppings.",
  },
  postcards: {
    title: "Future postcards",
    meta: "Anywhere · 25 min",
    ask: "Imagine a trip together. Draw the view and write home from your last day.",
    plan: "Bring paper and pens. Read your postcards to each other.",
  },
  stars: {
    title: "Our constellations",
    meta: "Outside · 30 min",
    ask: "Find pictures in the night sky. Name a constellation after an inside joke.",
    plan: "Take a blanket somewhere quiet and look up together.",
  },
  breakfast: {
    title: "Breakfast for dinner",
    meta: "At home · 40 min",
    ask: "Wear your pyjamas and stack pancakes as high as you dare.",
    plan: "Mix a batch of batter and put on your favourite morning playlist.",
  },
  colours: {
    title: "Colour hunt",
    meta: "Out and about · 30 min",
    ask: "Pick a colour on a walk. Who can spot it in the most surprising place?",
    plan: "Bring your phones. Snap three finds each and trade favourites.",
  },
} as const

export type IdeaId = keyof typeof ideas
export const roundSize = 6

export function cardsFor(round: number): IdeaId[] {
  const ids = Object.keys(ideas) as IdeaId[]
  const start = ((round - 1) * 4) % ids.length
  return [...ids, ...ids].slice(start, start + roundSize)
}
