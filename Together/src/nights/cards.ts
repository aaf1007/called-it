export interface SillyCard {
  id: string
  question: string
  options?: string[]
  after: string
}

type Scenario = [string, string, string, string, string, string]
const dares: Scenario[] = [
  ["The waiter says “Enjoy your meal” and I say “You too.” What’s next?", "Disappear into my napkin", "Ask them to join us", "Double down with a toast", "Repeat it at every course", "Give the five-second toast that would save the evening."],
  ["We have to enter a talent show tonight. What am I claiming I can do?", "Mind reading", "Dog impressions", "Speed folding laundry", "An emotional magic trick", "Introduce your partner to the audience like you’ve sold out an arena."],
  ["My birthday party is now a heist. What’s my job?", "Lookout with snacks", "Distract the guards", "Drive the getaway scooter", "Forget the plan", "What’s the first thing I’d do that would get us caught?"],
  ["A goose steals my lunch. Where do you find me?", "Negotiating a trade", "Filming the crime", "Buying lunch again", "Assembling a search party", "Give the goose one sentence of legal advice."],
  ["A clone of me knocks on the door. Which test gives it away?", "My coffee order", "How I say your name", "My laugh", "The way I load a bag", "Show me the exact giveaway."],
  ["I have one hour of invisibility. What do I waste it on?", "Pet every dog", "Skip a line", "Prank you", "Take a nap", "What would you still hear me doing?"],
  ["Our kitchen becomes a restaurant. My special is…", "Fancy instant noodles", "A perfectly timed egg", "Whatever’s left", "Delivery on a plate", "Pitch it like a very expensive tasting menu."],
  ["My phone gets a new button just for me. What does it do?", "Find my other shoe", "Skip small talk", "Call a cat", "Order emergency fries", "Where would I wear that button out?"],
  ["A documentary crew follows me for a day. What’s the title?", "Five More Minutes", "Where Is My Phone?", "An Unexpected Snack", "Planning the Plan", "Narrate the opening shot in a wildlife voice."],
  ["I accidentally join a parade. How do I get out?", "Lead it home", "Pretend I’m security", "Keep waving", "Text you a rescue pin", "What’s on the banner above my head?"],
  ["We miss our stop and end up at the beach. What do I say first?", "It’s a sign", "Did we bring towels?", "Let’s stay for sunset", "There’s a bus back in six", "Pick one thing to take home from the detour."],
  ["What do I insist on packing for a one-night trip to the moon?", "A hoodie", "Hot sauce", "Six spare outfits", "A pillow from home", "Which item would you sneak out of my bag?"],
  ["I can only send one text to say I miss you. Which one?", "Look at this dog", "Did you eat?", "Your side is cold", "You’d hate it here ❤️", "Say it in your best impression of me."],
  ["We’ve adopted a tiny dragon. Where did I let it sleep?", "In a cereal bowl", "Inside my hoodie", "On your pillow", "Under the kettle", "What are we naming the little menace?"],
  ["I get a walk-on role in a detective show. Who am I?", "The suspicious neighbour", "The chatty witness", "The undercover baker", "The one who trips", "Say the line that makes everyone suspect me."],
  ["We need a secret signal for “let’s leave.” What do I suggest?", "Touch my ear", "Ask about the plants", "A dramatic yawn", "Two little squeezes", "Try the signal. Would anyone notice?"],
  ["If my brain played hold music, what would it sound like?", "Elevator jazz", "A kettle boiling", "Stadium applause", "An ice cream truck", "When do you see me buffering in real life?"],
  ["We have to give our sofa a name. What would I call it?", "Headquarters", "The Crumb Bank", "Cloud Nine", "Sir Sits-a-Lot", "What object swallowed by the sofa would you most like back?"],
]

const votes: [string, string][] = [
  ["Who would get adopted by a neighbourhood cat and start paying rent to it?", "What would the cat demand first?"],
  ["Who could turn a two-minute voice note into a podcast?", "Give the show a title."],
  ["Who would ask for a bite and take the best one?", "Show me the size of a fair bite."],
  ["Who would wave back at someone waving at the person behind us?", "Demonstrate the smoothest possible recovery."],
  ["Who is more likely to make friends with the person checking our tickets?", "What’s the first thing they’d find out?"],
  ["Who would buy a houseplant and give it a full legal name?", "What’s the plant’s middle name?"],
  ["Who would plan a surprise and accidentally spoil it in the group chat?", "Give the exact sentence that gives it away."],
  ["Who would get emotional at a badly made dog commercial?", "What happens in the last three seconds?"],
  ["Who would get lost looking for the car and call it a sunset walk?", "Name one time a detour made the day better."],
  ["Who would pack snacks for a ten-minute journey?", "Which snack would already be open?"],
  ["Who would pretend to understand the rules until the final round?", "Make up one ridiculous rule for tonight."],
  ["Who could spend an hour choosing what to watch and fall asleep in five minutes?", "What’s your cover story when the credits roll?"],
]

export const scenarios: SillyCard[] = dares.map(([question, a, b, c, d, after], i) =>
  ({ id: "s" + i, question, options: [a, b, c, d], after }))
export const likely: SillyCard[] = votes.map(([question, after], i) => ({ id: "v" + i, question, after }))
