import type { Trio } from "./episodes.ts"

export const exhibits: readonly Trio[] = [
  ["How you flirt", "What we always forget to pack", "The one thing we’d fight over on holiday"],
  ["Your morning energy", "Us trying to leave on time", "Our ideal Sunday"],
  ["Our future pet", "You after an excellent nap", "My last two brain cells"],
  ["My most persuasive argument", "Your secret superpower", "How we’d survive a power cut"],
  ["The villain in our love story", "Our very first sponsor", "A prop from our meet-cute"],
  ["Our getaway vehicle", "Evidence we’d leave at the scene", "What we’d steal from a museum"],
  ["A trophy you deserve", "My talent show act", "What we’d auction off for charity"],
  ["How you say sorry", "How I ask for attention", "How we say goodnight"],
  ["Our most chaotic errand", "A luxury we’d sneak camping", "The last thing we’d lend a friend"],
  ["Our best invention", "The mascot for our team", "My idea of a balanced breakfast"],
  ["Us on a long drive", "Your airport personality", "What we’d bring to a deserted island"],
  ["You picking a movie", "Me pretending to understand the plot", "What deserves a standing ovation"],
  ["Our new band name", "The cover of our debut album", "What our fans would throw onstage"],
  ["An extremely romantic gift", "An absolutely terrible gift", "A gift I’d secretly keep for myself"],
  ["What you’d put on a postcard", "What we’d save in a time capsule", "A statue of us in fifty years"],
  ["You in a group chat", "Me trying to keep a secret", "Us when the gossip is good"],
]

export const snacks: readonly Trio[] = [
  ["My social battery in snack form", "Us trying to leave on time", "Your best dance move"],
  ["Our road trip fuel", "A snack I’d hide from you", "What I’d bring to meet your family"],
  ["Me before coffee", "You after two coffees", "Our 3 p.m. slump"],
  ["Our first date as a flavour", "A snack with my sense of humour", "A snack that dresses like you"],
  ["A bribe for a cranky dragon", "A peace offering after stealing fries", "A reward for doing the dishes"],
  ["Your villain origin story", "My emergency comfort snack", "The real reason we go to the movies"],
  ["What I’d use as currency", "A snack worth queuing in the rain for", "What we’d smuggle into a fancy hotel"],
  ["A snack I’d trust to drive", "The last snack picked for dodgeball", "A snack that would win an election"],
  ["Your idea of fancy", "My idea of a salad", "Our midnight cooking skills"],
  ["The life of the picnic", "The first to leave the picnic", "What the ants came for"],
  ["Our entire wedding menu", "What we’d eat on a tiny balcony in Paris", "A snack for a very short hike"],
  ["A snack that needs a hug", "A snack that gives great advice", "A snack that knows too much"],
  ["A snack worthy of a love letter", "A snack that would ghost me", "A snack I’d introduce to my friends"],
  ["What our future pet would be called", "What we’d stockpile in a snowstorm", "The snack we’d invent together"],
  ["You defending your favourite film", "Me telling a long story", "Us laughing in a quiet place"],
  ["A snack I’d trade my seat for", "A snack for sharing on the bus", "A snack too loud for the bus"],
]

export const sparks: readonly string[] = [
  "The time a meal went off-script", "A tiny kindness you still remember", "Something you both saw today",
  "A plan that lasted about five minutes", "When directions made things worse", "Something you couldn’t stop quoting",
  "A surprisingly good seat", "An animal that stole the show", "A joke only the two of you got",
  "The last thing you shared", "An outfit that deserved applause", "A sound you’d both recognise",
  "An errand that turned into a date", "When someone almost kept a straight face", "Something that tasted better than it looked",
  "A place you were happy to get lost in", "An awkward hello", "A tiny win you celebrated together",
  "A prediction that aged terribly", "The photo just before the good one", "Something that took two people to open",
  "When the weather changed your plans", "A particularly good excuse", "The time one of you saved the day",
]

export interface DateIdea {
  title: string
  first: string
  second: string
}

function date(title: string, first: string, second: string): DateIdea {
  return { title, first, second }
}

// Titles are the entire ballot. The two prompts are dealt only for a mutual pick.
export const dates: readonly DateIdea[] = [
  date("Open a tiny restaurant", "Name a three-seat restaurant after something within reach. Describe the signature dish.", "Write a glowing one-sentence review with one very odd complaint."),
  date("Give each other awards", "Present a grand prize for an everyday thing your partner does brilliantly.", "Give an acceptance speech, then invent an award for your presenter."),
  date("Plan a $0 holiday", "Pick a place you could visit for free. Sell it like a luxury resort.", "Add a ridiculous amenity and give the resort a five-star name."),
  date("Pose for an album cover", "Name your band and direct the cover pose. Both hold it for three seconds.", "Name the first single and direct the reunion cover twenty years later."),
  date("Make a secret handshake", "Invent two small moves you can both do sitting down. Teach them slowly.", "Add a sound effect and one last move. Try all three together."),
  date("Trade pocket museums", "Show or describe one object worth keeping. Tell its story in ten seconds.", "Give the exhibit a museum label, then introduce an exhibit of your own."),
  date("Pitch a terrible movie", "Cast the two of you in a movie about your last errand. Describe the trailer.", "Announce the shocking twist and do the voice-over for the sequel."),
  date("Draw without looking", "Trace a portrait of your partner in the air with your eyes closed. Narrate the eyebrows.", "Return the favour, then name both masterpieces for the gallery."),
  date("Invent a dream sundae", "Build a three-layer sundae out loud. One layer must remind you of your partner.", "Choose a wildly impractical container and give the sundae its menu name."),
  date("Meet again as strangers", "Introduce yourself at an imaginary bus stop. Your job is real, your hobby is outrageous.", "Introduce yourself with an even stranger hobby. Arrange a second meeting."),
  date("Host a nature show", "Narrate a nearby object in its natural habitat. Explain its mating call.", "Perform the call. Introduce the object’s only natural predator."),
  date("Trade tiny compliments", "Describe something you like about your partner that takes less than five seconds to do.", "Return a five-second compliment. Show each other what you mean."),
  date("Start a neighbourhood tour", "Welcome a group of tourists to the room. Explain one totally made-up historical fact.", "Point out the best souvenir and tell visitors what happened to the last tour guide."),
  date("Recreate a favourite photo", "Describe a photo you love without saying where it was taken. Strike the pose.", "Guess the place, join the pose and direct a sillier second take."),
  date("Build a pillow fort", "Plan a fort where you’re sitting. What is the one house rule?", "Add a password and a secret room. Give the first guided tour with your hands."),
  date("Run a two-person radio show", "Open the breakfast show with a very local news story about today.", "Give the weather forecast for the other side of the room and a traffic update."),
  date("Coach a slow-motion sport", "Invent a sport you can play sitting down and demonstrate it in slow motion.", "Commentate on the instant replay. Explain the controversial penalty."),
  date("Swap silly superpowers", "Give your partner a superpower useful only on Tuesdays. Demonstrate it.", "Invent one for your partner. Solve a very small problem using both."),
  date("Choose an imaginary pet", "Describe an animal no one could possibly keep in a flat. Explain why it’s perfect.", "Name the pet and act out what happens when it hears the doorbell."),
  date("Make a cosy forecast", "Describe the first ten minutes of your perfect rainy evening together.", "Plan the next ten. Pick one detail you could try tonight."),
  date("Open a souvenir shop", "Sell your partner an ordinary object as a priceless souvenir from today.", "Haggle using only compliments, then offer a souvenir of your own."),
  date("Trade childhood snacks", "Describe a snack you loved as a kid like a fancy tasting menu.", "Add a childhood favourite of your own. Name the resulting combo meal."),
  date("Cast a heist crew", "Name the most trivial thing worth stealing and give your partner a code name.", "Name your partner and sketch the getaway plan in the air."),
  date("Design matching outfits", "Pick a very specific occasion and describe the matching outfits you’d wear.", "Add the one accessory that makes it work. Walk the seated runway together."),
  date("Visit your future selves", "Pretend you’re both 90. Recall the tiny thing from today you still laugh about.", "Fill in the part of the story your partner always forgets to mention."),
  date("Start a miniature parade", "Choose a wildly specific reason to celebrate. Demonstrate the parade wave.", "Design the grand finale float. Both do the wave as it passes."),
  date("Swap good news headlines", "Report one nice thing from your week as breaking news.", "Interview the eyewitness, then break some good news of your own."),
  date("Order breakfast in space", "Place a room service order for your first morning on the moon.", "Explain how the breakfast arrives in low gravity. Demonstrate taking a bite."),
  date("Trade five-second ads", "Give a five-second sales pitch for your least impressive talent.", "Sell a talent of your own in five seconds. Bundle the two as a holiday special."),
  date("Plan a pocket tradition", "Invent one ten-second ritual to do when you meet or call.", "Suggest an equally short goodbye. Try both, back to back."),
]
