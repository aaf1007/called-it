export const clueNames = [
  "Cookie",
  "Ice cream",
  "Love",
  "Star",
  "Cat",
  "Ball",
  "Beach",
  "Movie",
  "Carrot",
  "Trip",
  "Bunny",
  "Note",
] as const
export const perks = [
  ["Pick the movie", "Get a shoulder rub", "Choose dessert"],
  ["First bite", "Choose a day trip", "Claim the comfy spot"],
  ["Get a love note", "Pick the playlist", "Breakfast in bed"],
  ["A silly portrait", "Name our next date", "One long hug"],
] as const
export const dials = [
  ["Unromantic", "Romantic", "A grocery run in matching pyjamas"],
  ["Disaster", "Dream date", "Karaoke on a first date"],
  ["Stay in", "Go out", "A rainy Friday with nothing planned"],
  ["Just a bit", "Obsessed", "Sending each other animal videos"],
  ["Too soon", "Perfect timing", "A surprise trip this weekend"],
  ["Tiny effort", "Huge gesture", "Learning to cook your favourite meal"],
] as const
export const episodes = [
  [
    "Why we left the wedding early",
    "We ran out of the wedding because…",
    "Finish the excuse with “and then…”",
    ["the cake started moving", "we spotted my ex in the band", "Clover stole both rings"],
    ["the DJ followed us home", "we joined a different wedding", "my mum asked for the footage"],
  ],
  [
    "Our first night as spies",
    "The mission failed because…",
    "Finish the story with “so…”",
    ["you winked at the wrong spy", "I sneezed in the air vent", "our disguises were matching bathrobes"],
    ["we adopted the guard dog", "we made it a date", "we blamed the moon"],
  ],
  [
    "Why we’re banned from the zoo",
    "It all started when…",
    "End with “and now…”",
    ["you flirted with a penguin", "the monkeys stole our keys", "I let the parrots hear our nicknames"],
    ["we owe a seal rent", "the giraffe knows too much", "the lions have our number"],
  ],
  [
    "When we got famous",
    "We went viral because…",
    "Finish with “so naturally…”",
    ["we got stuck in a vending machine", "our cat proposed to the mayor", "we wore the same dress"],
    ["we hired Clover as our manager", "we started a world tour", "we blamed the algorithm"],
  ],
] as const
export const joins = ["and then", "so", "and now", "so naturally"] as const
export function combineStory(index: number, beginning: string, ending: string): string {
  return episodes[index][1].replace("…", " ") + beginning + ", " + joins[index] + " " + ending + "."
}

export const sketchWords = [
  "A ghost",
  "A cactus",
  "Clover",
  "A snowman",
  "A crown",
  "A slice of pizza",
  "A rocket",
  "A fish",
  "A donut",
  "A kite",
  "A coffee mug",
  "A snail",
  "A tent",
  "A rainbow",
  "A strawberry",
  "A sleepy cat",
] as const
