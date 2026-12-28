export type Trio = readonly [string, string, string]

export interface Comeback {
  line: string
  dare: string
  briefs: Trio
}

interface Episode {
  premise: string
  excuses: Trio
  matches: readonly [Comeback, Comeback, Comeback]
  // The three unordered splits are 0 + 1, 0 + 2 and 1 + 2.
  splits: readonly [Comeback, Comeback, Comeback]
}

function joke(line: string, dare: string, ...briefs: Trio): Comeback {
  return { line, dare, briefs }
}

export function comeback(episode: Episode, a: number, b: number): Comeback {
  if (a === b) return episode.matches[a]
  return episode.splits[a + b - 1]
}

export const episodes: readonly Episode[] = [
  {
    premise: "Twelve minutes into a party, you’d both rather eat fries in the car. The host catches you at the door.",
    excuses: ["The dog needs us", "Early flight", "The oven’s on"],
    matches: [
      joke("Then whose dog is on my lap?", "Give this dog a fake name together on three.",
        "A disguise for the impostor dog", "Proof that this is our dog", "A bribe to keep the dog quiet"),
      joke("Where are you flying?", "Say the destination together on three.",
        "What we’d pack for a mystery flight", "Our in-flight entertainment", "What we’d buy at duty free"),
      joke("What’s baking?", "Name the dish together on three.",
        "Our baking show’s secret ingredient", "The prize for our star baker", "Why we’re banned from the bake sale"),
    ],
    splits: [
      joke("Your dog’s a pilot?", "One of you names the airline. The other gives the welcome announcement.",
        "What we’d pack for our dog’s first day as a pilot", "Something I always lose at the airport", "What we’d smuggle into first class"),
      joke("You let him cook again?", "Name the dog’s signature dish and give it a terrible review.",
        "The dog chef’s favourite utensil", "What the dog put in the soup", "Why the dog lost a Michelin star"),
      joke("You’re taking a lasagna through security?", "Give the officer your best one-line explanation.",
        "Our lasagna’s carry-on bag", "What set off the airport scanner", "How we’d eat lasagna in turbulence"),
    ],
  },
  {
    premise: "You’re an hour late to brunch. Everyone at the table saw you waving from across the street.",
    excuses: ["Walked into a parade", "Rescued a turtle", "Got married"],
    matches: [
      joke("Why weren’t you on the float?", "On three, do your best royal waves.",
        "Our parade float’s centrepiece", "What the marching band forgot", "Our emergency confetti supply"),
      joke("Did you let the turtle drive?", "Give its getaway car a name on three.",
        "The turtle’s driving licence", "What the turtle keeps in the glovebox", "A speed bump for turtles"),
      joke("And we’re catering?", "Make a toast to the happy couple with whatever’s handy.",
        "Our wedding cake topper", "What we threw instead of a bouquet", "Our entire wedding budget"),
    ],
    splits: [
      joke("You rescued the grand marshal?", "Introduce the turtle and its proudest civic achievement.",
        "Our turtle mayor’s sash", "What got the turtle elected", "A parade gift for the turtle"),
      joke("You eloped on a float?", "One hums the wedding march. The other gives a traffic report.",
        "What held the wedding float together", "What the crowd threw at the newlyweds", "Our getaway float’s steering wheel"),
      joke("The turtle officiated?", "Say one wedding vow at the speed of a very old turtle.",
        "The turtle’s wedding speech", "Our ring bearer’s tiny shell", "Our gift to the turtle officiant"),
    ],
  },
  {
    premise: "The downstairs neighbour heard a huge thump at 2 a.m. You both answer the door in matching socks.",
    excuses: ["Dance rehearsal", "Assembling a shelf", "Haunted apartment"],
    matches: [
      joke("So where are the jazz hands?", "On three, strike your final pose.",
        "Our dance floor’s biggest hazard", "The star of our music video", "Our emergency disco ball"),
      joke("That was step one?", "Together, name the part you’ll have left over.",
        "An essential shelf-building tool", "The part missing from the box", "What we’ll display on our one good shelf"),
      joke("Does the ghost pay rent?", "On three, say what it pays in.",
        "What we’d charge a ghost for rent", "What the ghost keeps borrowing", "The ghost’s favourite hiding place"),
    ],
    splits: [
      joke("Is the shelf in the chorus line?", "Demonstrate the only move a bookshelf can do.",
        "The shelf’s tap shoes", "A dance partner for the shelf", "What fell off during the big finish"),
      joke("A séance with choreography?", "Teach the neighbour a two-step for summoning ghosts.",
        "The ghost’s dance partner", "Our haunted dance floor", "What scared the DJ away"),
      joke("The ghost wants storage?", "Describe the one thing our ghost absolutely cannot throw out.",
        "A ghost’s most prized possession", "A ghost-proof shelf bracket", "A housewarming gift from the ghost"),
    ],
  },
  {
    premise: "You’ve just run onto the pitch at halftime. A very patient security guard wants to know why.",
    excuses: ["Lost our seats", "We’re the mascots", "Pizza delivery"],
    matches: [
      joke("You’re sitting in goal?", "On three, point to your very expensive seats.",
        "A VIP seat in the goal", "What we brought for halftime", "The souvenir we found under our seats"),
      joke("Did the costumes shrink?", "Do your team’s victory dance in perfect silence.",
        "Our mascot’s missing tail", "What powers our mascot", "The mascot we’d cheer against"),
      joke("Who ordered forty slices?", "Name the guilty player together on three.",
        "Our best pizza topping", "What the goalie paid us with", "A pizza cutter for the whole team"),
    ],
    splits: [
      joke("You’re the first mascots to sit in the cheap seats.", "Start a chant for the world’s least athletic mascot.",
        "Our bargain mascot costume", "What the mascot signed for a fan", "What got the mascot moved to row Z"),
      joke("Row twelve ordered extra midfield?", "Give directions from the dugout to the hungriest fan.",
        "A map to the pizza customer", "A tip for the delivery team", "How we kept the pizza warm in the stands"),
      joke("Is the pizza wearing the costume?", "One pitches a pizza mascot. The other supplies its catchphrase.",
        "Our pizza mascot’s lucky charm", "What makes the pizza mascot sweat", "The pizza mascot’s arch rival"),
    ],
  },
  {
    premise: "You’re at a silent retreat. Somehow, both your names have just come over the loudspeaker.",
    excuses: ["Won the raffle", "Teaching karaoke", "A bee emergency"],
    matches: [
      joke("You won a year of silence!", "Mime accepting your prize together.",
        "First prize at the silent retreat", "The winning ticket", "What we’d trade our prize for"),
      joke("Silent karaoke?", "Mime hitting the highest note of your lives.",
        "Our silent karaoke microphone", "What we wore for the encore", "A gift from our one fan"),
      joke("Did the bee ask for you by name?", "Make your best concerned bee faces on three.",
        "The bee’s emergency contact", "What we’d use to guide a bee outside", "What the bee was after all along"),
    ],
    splits: [
      joke("You won a duet with the manager?", "Announce the duet and mime its dramatic ending.",
        "The prize for best duet", "What the manager sings into", "Our duet’s album cover"),
      joke("Was the prize a live bee?", "Explain why second prize was two bees.",
        "A home for the prize bee", "What we fed the raffle bees", "What we wish we’d won instead of bees"),
      joke("The bee wants the mic back.", "Give the bee a stage name and introduce its comeback tour.",
        "The bee’s first instrument", "A bee-sized stadium", "What the bee demands backstage"),
    ],
  },
  {
    premise: "It’s family photo day. You’ve arrived soaking wet, carrying a single perfectly dry sock.",
    excuses: ["Fell in a fountain", "Testing umbrellas", "Mermaid audition"],
    matches: [
      joke("Did you at least make a wish?", "Both say what you wished for on three.",
        "Something worth throwing in a fountain", "How we’d fish out our coins", "A souvenir from our accidental swim"),
      joke("I take it that’s a fail.", "Pitch a new use for a completely useless umbrella.",
        "Our prototype umbrella", "What fits under a tiny umbrella", "What we used to patch the leak"),
      joke("Did you get the part?", "Give the camera your best underwater smiles.",
        "Our mermaid headshots", "What we wore as a tail", "Our mermaid talent show prop"),
    ],
    splits: [
      joke("An umbrella for a fountain?", "Give a weather forecast for the bottom of the fountain.",
        "Our fountain weather station", "Rain gear for the statue", "How we’d measure the splash"),
      joke("Is the fountain your dressing room?", "Explain the mermaid’s one outrageous dressing room demand.",
        "Something on the mermaid’s vanity", "The mermaid’s fountain key", "What the mermaid would steal from the fountain"),
      joke("An umbrella under the sea?", "Sell a mermaid something else she clearly doesn’t need.",
        "A mermaid’s raincoat", "An umbrella for a nervous fish", "What a mermaid carries on a rainy day"),
    ],
  },
  {
    premise: "The librarian found both of you whispering to a houseplant in the returns aisle.",
    excuses: ["Book club", "Job interview", "Birthday surprise"],
    matches: [
      joke("Is the fern a big reader?", "Name the fern’s favourite book together on three.",
        "The fern’s bookmark", "A snack at plant book club", "What we’d read to a sad fern"),
      joke("When can the plant start?", "Give the fern a job title on three.",
        "The fern’s desk accessory", "Our plant’s first pay cheque", "What the fern wears to work"),
      joke("How old is it in plant years?", "Guess the fern’s age together on three.",
        "A plant-friendly birthday cake", "The fern’s dream present", "A party hat for a cactus"),
    ],
    splits: [
      joke("The club is hiring a branch manager?", "Give one good reference for this extremely leafy candidate.",
        "A plant’s résumé", "What the new branch manager would ban", "The branch manager’s company car"),
      joke("Did the fern skip to the end of its presents?", "Write a one-line spoiler for the fern’s birthday.",
        "A book the fern wants for its birthday", "The fern’s party invitation", "A gift from the book club"),
      joke("The fern’s applying to be a party clown?", "Give the plant a clown name and a signature trick.",
        "The fern’s clown nose", "The plant clown’s best trick", "What we’d pay a clown in plant money"),
    ],
  },
  {
    premise: "A hotel concierge has found you both in the lift in bathrobes. It’s your fifth trip to the roof.",
    excuses: ["Looking for the pool", "UFO sighting", "Room service"],
    matches: [
      joke("The bathtub wasn’t big enough?", "On three, show your synchronised swimming finale.",
        "A pool float for two", "The hotel’s smallest swimming pool", "What we’d use to reserve a lounger"),
      joke("Did they validate parking?", "Give the aliens a warm welcome in their own language.",
        "An alien’s parking pass", "Proof the aliens stayed here", "An irresistible UFO beacon"),
      joke("You work here now?", "On three, name the hotel’s most overpriced dish.",
        "A five-star breakfast tray", "The minibar’s priciest item", "What we’d find under a silver lid"),
    ],
    splits: [
      joke("The flying saucer needs a lifeguard?", "Teach a visitor from space how to do a cannonball.",
        "A flotation device for aliens", "An alien’s poolside snack", "The flying saucer’s diving board"),
      joke("Soup in the deep end?", "Describe the hotel’s very first swim-up breakfast.",
        "A waterproof breakfast tray", "What we’d order at a swim-up café", "What fell in the soup at the pool"),
      joke("Who ordered breakfast for Mars?", "Read back the order and explain the delivery fee.",
        "A Martian’s continental breakfast", "Our interplanetary delivery vehicle", "The tip an alien left on the tray"),
    ],
  },
  {
    premise: "A museum guard reads the note you’ve taped to the T. rex. “See you at six. Come hungry.”",
    excuses: ["Family dinner", "Dental check-up", "Time travel"],
    matches: [
      joke("Which side of the family?", "On three, show the guard the family resemblance.",
        "Our dinosaur family portrait", "A bib for Uncle Rex", "What we hide when the relatives visit"),
      joke("You’re doing all those teeth tonight?", "On three, show how wide you need the patient to open.",
        "A dinosaur’s toothbrush", "What got stuck between those teeth", "A treat for a very brave dinosaur"),
      joke("Six o’clock in what year?", "Both say the year you set the dial to on three.",
        "Our time machine’s ignition key", "A souvenir from the future", "What we packed for the trip back"),
    ],
    splits: [
      joke("You floss Uncle Rex at the table?", "One asks about his day. Rex tries to answer while flossing.",
        "Floss fit for Uncle Rex", "What Rex can eat after a filling", "The tooth he left on his napkin"),
      joke("Your family’s coming back for seconds?", "Introduce a prehistoric relative. Your partner warns us what to hide.",
        "A place card for a prehistoric guest", "What our ancestors brought for dessert", "A leftover worth going back in time for"),
      joke("The next free appointment was in the past?", "One explains a million-year wait. The other does the hold music.",
        "A magazine from the prehistoric waiting room", "A very overdue dentist’s bill", "What the first dentist used as a drill"),
    ],
  },
  {
    premise: "You’re both in evening wear. The bus driver asks why you’ve gone round the same route seven times.",
    excuses: ["First date", "Undercover spies", "We’re tour guides"],
    matches: [
      joke("Neither of you wants to say goodnight?", "On three, give each other your best excuse to stay one more stop.",
        "A first date gift from the bus stop", "What we shared in the back seat", "A souvenir of our seventh lap"),
      joke("Then why do your badges say SPY?", "On three, pretend to get a message in your secret earpiece.",
        "Our least convincing disguise", "A gadget hidden in our bus pass", "What we’re guarding with our lives"),
      joke("What’s so special about this roundabout?", "Point out a local landmark. Both make the noise it’s famous for.",
        "The star attraction on our bus tour", "A souvenir from the roundabout", "Our guide’s trusty microphone"),
    ],
    splits: [
      joke("So which one of you is the target?", "Ask for a second date in code. Your partner decodes it for the driver.",
        "An earpiece for a blind date", "Where we hid the secret love note", "Our signal that the date is going well"),
      joke("There’s a guided tour of your first date?", "Show us where you first locked eyes. Let your partner correct you.",
        "A ticket to our first date tour", "What made us both look up", "The best seller in our date’s gift shop"),
      joke("Should I forget everything I’ve just seen?", "One points out spy headquarters. The other explains why it sells cupcakes.",
        "A map with one stop missing", "A spy camera from the gift shop", "What’s hidden inside the cupcakes"),
    ],
  },
  {
    premise: "Every fish in the aquarium follows you from window to window. The keeper pulls you both aside.",
    excuses: ["We owe them money", "Swimming lessons", "They’re our fans"],
    matches: [
      joke("You borrowed money from a loan shark?", "On three, name the one thing you spent it all on.",
        "What we pawned to pay the shark", "A wallet for wet money", "The shark’s final warning"),
      joke("Who’s teaching whom?", "Show each other the one stroke you learnt from a goldfish.",
        "Our goldfish coach’s whistle", "A swimming cap for a shark", "What we won for swimming in circles"),
      joke("Why are they all booing?", "Do your big finish again. Watch their mouths closely.",
        "What we sign for our fish fans", "A front row seat in the tank", "What the fish threw onstage"),
    ],
    splits: [
      joke("You’re paying for lessons in breadcrumbs?", "One teaches the backstroke. The other translates into bubbles.",
        "Our coach’s first payment", "A waterproof tip jar", "The one stroke worth a whole loaf"),
      joke("The whole tank wants a refund?", "One apologises for the cancelled gig. The other plays an angry clam.",
        "A soggy concert ticket", "What broke halfway through our solo", "A peace offering for the clam"),
      joke("They paid to see you dive?", "Do a high dive with two fingers. Your partner scores the splash.",
        "The high board at our fish show", "A judge’s scorecard", "What the front row wears for the splash"),
    ],
  },
  {
    premise: "The cashier asks why you’ve just given a single potato a standing ovation at the checkout.",
    excuses: ["It won the race", "It’s our new mayor", "That’s our kid"],
    matches: [
      joke("By a nose or an eye?", "On three, show the potato crossing the finish line in slow motion.",
        "Our potato’s lucky running shoe", "What it trained on all winter", "The trophy for fastest vegetable"),
      joke("What did it promise the onions?", "Both announce the mayor’s first law on three.",
        "The potato mayor’s chain of office", "A campaign gift for the onions", "What the mayor banned from town"),
      joke("They grow up so fast, don’t they?", "Show us how small your little spud was when you first met.",
        "Our potato’s first toy", "A lunchbox for the little spud", "What our potato’s saving up for"),
    ],
    splits: [
      joke("It ran for office on foot?", "One gives a victory speech. The other supplies the heavy breathing.",
        "The mayor’s running mate", "What got the mayor up the last hill", "A ballot box at the finish line"),
      joke("Are you the parents who chased the referee?", "One disputes the result. The other shows the replay with two fingers.",
        "Our little champion’s medal", "Evidence the carrot cheated", "What we waved from the sidelines"),
      joke("Does the mayor still have a bedtime?", "One calls a council meeting. The other tries to tuck the mayor in.",
        "The mayor’s night light", "What the mayor hugs to sleep", "A council document worth staying up for"),
    ],
  },
  {
    premise: "The laundrette owner finds you both in sunglasses, watching one red sock go round and round.",
    excuses: ["Astronaut training", "Speed dating", "Hunting for treasure"],
    matches: [
      joke("Is that the entire crew?", "Count down from three and salute as the sock takes off.",
        "Our astronaut’s space helmet", "Mission control’s big red button", "What the sock brought back from orbit"),
      joke("Still looking for a match?", "Give the singles in the next machine your best wink.",
        "A corsage for a lonely sock", "The sock’s ideal partner", "What the sock brings on a first date"),
      joke("So that’s what’s rattling around in there.", "On three, say what you found in the lint trap.",
        "The map to the treasure", "What we dug out of the lint trap", "Our share of the laundrette loot"),
    ],
    splits: [
      joke("How long is a long-distance relationship in space?", "One reads a love note from orbit. The other adds the radio static.",
        "A valentine from space", "An antenna for long-distance calls", "What the sock misses most about Earth"),
      joke("You’re mining the moon for spare change?", "One spots a huge coin. The other plants a flag on it in low gravity.",
        "Our lunar metal detector", "A flag for the first coin on the moon", "What we bought with our moon money"),
      joke("Did you put ‘pirate’ on your dating profile?", "Try a pirate chat-up line. Your date asks about the benefits.",
        "A pirate’s best date outfit", "Where we hid the gold on our date", "What a pirate gives instead of flowers"),
    ],
  },
  {
    premise: "Your neighbour calls the lift. The doors open on the two of you, a table for two and a chandelier.",
    excuses: ["Tiny restaurant", "We’ve moved in", "Magic act"],
    matches: [
      joke("Does the price go up with every floor?", "On three, say which floor serves dessert.",
        "Our restaurant’s dinner gong", "The house special on floor seven", "What we use to catch falling crumbs"),
      joke("Lovely flat. Does it come with a lift?", "Give a grand tour of your new home using only your eyebrows.",
        "A welcome mat for our lift", "Our foldaway bathtub", "What we use to keep the doors shut"),
      joke("Can you make it stop on my floor?", "Both mime pressing a button from a very long way away.",
        "A magician’s remote control", "What vanished between floors", "What fell out of the magician’s sleeve"),
    ],
    splits: [
      joke("You live right above your restaurant?", "One orders breakfast in bed. The other delivers it one floor early.",
        "A breakfast tray for the lift", "What fell off on the way up", "The view from our penthouse café"),
      joke("Is that where my waiter went?", "One makes the bill disappear. The other still wants a tip.",
        "Our waiter’s magic wand", "Where the missing bill went", "A tip for the invisible waiter"),
      joke("You got a whole flat up your sleeve?", "One pulls a fridge out of a sleeve. The other checks what’s inside.",
        "Our collapsible fridge", "What a magician keeps chilled", "The handle on our secret door"),
    ],
  },
  {
    premise: "It’s sunny all along the beach except under your tiny rain cloud. The lifeguard wants a word.",
    excuses: ["It’s our pet", "Shooting a film", "Outdoor shower"],
    matches: [
      joke("Is it house-trained?", "On three, call your cloud by its pet name.",
        "A lead for a pet cloud", "Our cloud’s favourite chew toy", "What we use to mop up accidents"),
      joke("How many takes does it need to cry?", "Act out the last three seconds of a tearful goodbye in the rain.",
        "Our rain machine", "What the hero left behind", "A towel for the leading actor"),
      joke("Where’s the hot tap?", "Both do the little dance you do when the water goes cold.",
        "A beach shower curtain", "What we sing into in the shower", "How we get sand out of our ears"),
    ],
    splits: [
      joke("Your cloud does its own stunts?", "One directs a daring rescue. The other provides the thunder.",
        "Our stunt cloud’s safety net", "What the cloud saved from the sea", "How we made the thunder backstage"),
      joke("How do you give a rain cloud a bath?", "One shampoos the cloud. The other shows how it shakes itself dry.",
        "A bath toy for the cloud", "The cloud’s fluffiest towel", "What we hide behind when it shakes"),
      joke("All this for a shampoo ad?", "One promises amazing results. The other does a slow-motion hair toss.",
        "Our miracle shampoo", "The wind machine for the hair toss", "What our hair looked like before"),
    ],
  },
  {
    premise: "A park ranger finds you at the mouth of a cave. You’re both waiting for the echo to say yes.",
    excuses: ["We proposed", "Ordering a pizza", "Band auditions"],
    matches: [
      joke("Did you get down on one knee each?", "On three, show us the size of the rock you offered.",
        "An engagement ring for an echo", "Where we hid the ring", "A wedding venue with great acoustics"),
      joke("How many times did it read the order back?", "Take turns saying a topping, each a little quieter than the last.",
        "What we ordered on our cave pizza", "How the driver found our cave", "What we tipped the echo"),
      joke("You need another backing singer?", "One makes a tiny noise. The other echoes it as a stadium anthem.",
        "Our cave band’s first instrument", "What the echo wore to audition", "A ticket to our sold-out cave"),
    ],
    splits: [
      joke("You put the ring in the crust?", "One bites down on the ring. The other tries to stay romantic.",
        "The pizza box we proposed with", "What we used to fish out the ring", "Our first engagement present from the chef"),
      joke("You booked the wedding band before you asked?", "One announces the happy couple. The other plays every instrument.",
        "Our wedding band’s loudest instrument", "What we threw to the drummer", "How we got the band to stop"),
      joke("You’re paying the band in slices?", "One calls out a pizza order. The other echoes it like a rock star.",
        "The band’s favourite topping", "A guitar pick made of crust", "What the drummer took instead of a slice"),
    ],
  },
]
