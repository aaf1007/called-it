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
  ["DJ on the drive home", "Steal a hoodie", "Choose a midnight snack"],
  ["Skip the dishes", "Get the window seat", "Be the little spoon"],
  ["Pick a new recipe", "Request a terrible poem", "Last slice of pizza"],
  ["One slow dance", "Breakfast delivery", "Pick a board game"],
  ["Choose a sunset spot", "Get a foot rub", "Keep the photo strip"],
] as const
export const dials = [
  ["Unromantic", "Romantic", "A grocery run in matching pyjamas"],
  ["Disaster", "Dream date", "Karaoke on a first date"],
  ["Stay in", "Go out", "A rainy Friday with nothing planned"],
  ["Just a bit", "Obsessed", "Sending each other animal videos"],
  ["Too soon", "Perfect timing", "A surprise trip this weekend"],
  ["Tiny effort", "Huge gesture", "Learning to cook your favourite meal"],
  ["Hard pass", "Sign me up", "A double date where everyone swaps outfits"],
  ["A minute", "An hour", "How long we’d last in an escape room before asking for a hint"],
  ["No thanks", "Perfect", "A whole Sunday with both our phones switched off"],
  ["Let it go", "Tell me", "Finding out I’ve had spinach in my teeth all through dinner"],
  ["Very chill", "Out for blood", "How competitive I get at mini golf"],
  ["Cringe", "Adorable", "Getting a matching souvenir from every trip"],
  ["Plan it all", "Wing it", "A weekend in a city neither of us has visited"],
  ["I’d hide", "I’d join in", "You starting a dance in the supermarket aisle"],
  ["Just a bite", "Half of it", "How much of your dessert I mean by “can I try it?”"],
] as const
export const episodes = [
  [
    "Why we left the wedding early",
    "We ran out of the wedding because…",
    "Finish the excuse with “and then…”",
    ["the cake started moving", "we spotted my ex in the band", "Clover stole both rings"],
    ["the DJ followed us home", "we joined a different wedding", "my mum asked for the footage"],
    "and then",
  ],
  [
    "Our first night as spies",
    "The mission failed because…",
    "Finish the story with “so…”",
    ["you winked at the wrong spy", "I sneezed in the air vent", "our disguises were matching bathrobes"],
    ["we adopted the guard dog", "we made it a date", "we blamed the moon"],
    "so",
  ],
  [
    "Why we’re banned from the zoo",
    "It all started when…",
    "End with “and now…”",
    ["you flirted with a penguin", "the monkeys stole our keys", "I let the parrots hear our nicknames"],
    ["we owe a seal rent", "the giraffe knows too much", "the lions have our number"],
    "and now",
  ],
  [
    "When we got famous",
    "We went viral because…",
    "Finish with “so naturally…”",
    ["we got stuck in a vending machine", "our cat proposed to the mayor", "we wore the same dress"],
    ["we hired Clover as our manager", "we started a world tour", "we blamed the algorithm"],
    "so naturally",
  ],
  [
    "The restaurant called back",
    "Dinner was going well until…",
    "Finish with “and now…”",
    ["I toasted the wrong anniversary", "you ordered in a pirate voice", "the waiter opened our time capsule"],
    ["we have a table there for life", "our picture is on the menu", "the chef wants an apology"],
    "and now",
  ],
  [
    "Our very first heist",
    "We almost got away with it until…",
    "End with “so…”",
    ["my getaway bike got a flat", "you stopped to pet a dog", "my mum called on speaker"],
    ["we hid in a photo booth", "we returned all the bread", "we confessed to the wrong crime"],
    "so",
  ],
  [
    "When the neighbours knocked",
    "The walls started shaking because…",
    "Finish with “and somehow…”",
    ["we tried a lift from a dance movie", "Clover joined a metal band", "you read a recipe out loud"],
    ["we got a standing ovation", "we got booked for a wedding", "someone ordered an encore"],
    "and somehow",
  ],
  [
    "Our honeymoon in space",
    "We missed the last shuttle because…",
    "End with “so now…”",
    ["we were taking a selfie with Earth", "you lost the moon keys", "my suit was full of popcorn"],
    ["we run a café on Mars", "we’re sharing one toothbrush", "we have a pen pal on Pluto"],
    "so now",
  ],
  [
    "Next stop, wrong city",
    "We realised we’d boarded the wrong train when…",
    "End with “but at least…”",
    ["the conductor handed us skis", "you spotted a camel", "everyone started speaking in rhyme"],
    ["the snacks were free", "we finally had time to talk", "I got to wear my good hat"],
    "but at least",
  ],
] as const

// Leave names and the partners’ original halves intact. Smooth only the
// boundary between the two clauses in the shared version of the story.
export function combineStory(index: number, beginning: string, ending: string): string {
  const [, opening, , , , join] = episodes[index]
  const first = beginning.trim().replace(/[,.!?…:;]+$/u, "").trimEnd() || beginning
  const last = ending.trim().replace(new RegExp("^" + join + "[,.:…]?\\s+", "i"), "") || ending
  const clause = (line: string) =>
    line.replace(/^(The|A|An|We|They|You|Our|It|My|Your)\b/u, word => word.toLowerCase())
  const stop = /[.!?…]["’”)]?$/u.test(last) ? "" : "."
  return opening.replace("…", " ") + clause(first) + ", " + join + " " + clause(last) + stop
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
