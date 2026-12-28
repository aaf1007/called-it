# Called It · A game show for two

*Product research and proposed playtest · 26 December 2026*

**Start with one free five-minute show.** Keep the illustrated hosts and the satisfaction of calling a partner’s pick. Give the couple three different things to do together. Let a ridiculous answer from the opener come back in the finale. Offer **Share one phone** and **Use our own phones** for the same show.

This review records the original pilot and the proposed games before implementation. The [current game guide](../README.md#play-together) covers what is playable now, including nearby pairing without an internet service. The [pilot guide](MVPs-and-features.md#how-to-decide-what-comes-next) has no results from couples yet.

## Try the first episode tonight

### 1. Bad Alibi · 45 seconds

You’re twelve minutes into a party. You’d both rather be eating fries in the car. The host catches you separately at the door. **What’s our excuse?**

Each person secretly picks the excuse they think the other will choose. Try it now by hiding one, two or three fingers, then showing them together. **1** The dog needs us. **2** Early flight. **3** The oven’s on.

| Your picks | The host asks | Your move |
| --- | --- | --- |
| Dog + flight | “Your dog’s a pilot?” | One names the airline. The other gives the welcome announcement. |
| Dog + oven | “You let him cook again?” | Name the chef’s signature dish. |
| Flight + oven | “You’re taking a lasagna through security?” | Give the officer your best one-line explanation. |
| Both dog | “Then whose dog is on my lap?” | Give this dog a fake name on three. |
| Both flight | “Where are you flying?” | Say the destination together on three. |
| Both oven | “What’s baking?” | Say the dish together on three. |

Matching earns a star. On a split, the pair can rescue the star by improvising a cover story. Always allow a skip. Three options need just six written outcomes when order doesn’t matter.

### 2. You Know the One · 90 seconds

One person thinks of a moment the other would recognise. The guesser chooses how bold to go. **One word earns three stars, three words earn two, five words earn one.** Give the clue, then take one guess. Get it right to bank the stars. Miss and the clue giver tells the story. Swap roles once.

> “Wet. Fries. Seagull.”
>
> “The pier where you tried to fight a bird for my lunch!”

The clue giver accepts the memory in the couple’s own words. New couple? Use something you can both see or something that happened today. Clues can be spoken, signed or shown in writing.

### 3. Exhibit A · Two minutes

Each player gets a secret instruction. Find something within reach, show it and have the other person guess which of three instructions you got. Each correct read earns the pair a star. Then explain the choice. Point, mime or describe an object over a call. No purchase, camera access or leaving your seat required.

For a dry run, pick a brief secretly from your row before looking for the object. Your partner can read all three possibilities.

| Player | 1 | 2 | 3 |
| --- | --- | --- | --- |
| Sam | How Alex flirts | What we always forget to pack | The one thing we’d fight over on holiday |
| Alex | Sam’s morning energy | Us trying to leave on time | Our ideal Sunday |

**Example.** Sam holds up a charger. Alex chooses between *how I flirt*, *what we always forget to pack* and *the one thing we’d fight over on holiday*. Sam reveals “How you flirt. My phone was at 8% and you gave me the long cable.”

**The callback.** After the dog and flight mix-up, replace one row with three airport briefs. *Find something you’d pack for our dog’s first day as a pilot*, *something I always lose at the airport* or *something you’d smuggle into first class*. Hold up a pair of sunglasses and see which story your partner believes. Tie all three options to the joke so the theme can’t give away the answer. Keep the scene ID in memory only. A skipped opener gets a standalone brief.

Finish with the night’s punchline and **Play another scene** or **Swap roles**. Stars belong to the team and never become a compatibility rating. Keep the current competitive game available as **Classic**.

## Where the current game drags

- **Six handoffs in five minutes.** [Quick Show](../App/PlayScreen.swift#L81-L122) takes seven taps per question on the basic path. Pick, lock, ready, guess, lock, reveal, next. That’s 42 taps after setup, before optional doubles. The [handoff and reveal buttons](../App/PlayScreen.swift#L185-L246) protect privacy and give a shared moment. Separate phones let both players choose at once.
- **The themes change faster than the rules.** All [72 standard prompts](../Sources/DateGame/Decks) have four choices. The [deck rules](../Sources/DateGame/Deck.swift#L41-L51) require it. The [engine](../Sources/DateGame/Game.swift#L155-L226) scores a wrong guess as zero and moves on. The four longer dates add one mission after turn three. The [Snack Run hunt](../Sources/DateGame/Decks/snack.json) is the seed of a whole game.
- **Rematches recycle material immediately.** The [rematch action](../App/Pilot.swift#L132-L139) swaps the starter and [reshuffles the full deck](../Sources/DateGame/Game.swift#L127-L134). Assuming independent uniform shuffles, six questions and no skips, the odds of at least one repeat are **86.2%** for Quick Show and **99.9%** for any 12-card date. Expect 1.5 and 3 repeats respectively. These are estimates from the rules. For a deck of N cards, the chance of a repeat is `1 − C(N−6,6) / C(N,6)`.

**A fix worth making now.** Deal unseen prompts first through rematches. Keep a queue of prompt IDs per deck for the current sitting. Reshuffle only when exhausted and leave the last six out of the next draw when possible. No answers or relationship history needed.

## What the research changes

**Keep the guessing.** [Angie’s own usage report](https://getangie.com/blog/most-played-games) ranks partner prediction first among its games with 32,000+ rooms, ahead of drawing and arcade at 11,000+ each. Its quiz hides both choices until lock-in and includes open answers. These are the publisher’s room counts for a long-distance product. They don’t establish retention, unique couples or what will win here.

**Make the two-phone option easy.** The closest comparison, [Oddly in Sync](https://playatyours.com/couples-quiz/), already offers free pass-and-play or a private browser room. Both partners answer and predict. Scales and rankings give near misses credit. [Paid nights](https://playatyours.com/multiplayer/oddly-in-sync/) add doubles and fresh prompts. [CoupleMoment](https://couplemoment.com/couple-games-online/) lets a guest join two live games from a browser link. A second phone alone would leave us close to what already exists.

**Let the reveal change the next activity.** [Fog of Love’s rules](https://media.floodgate.games/rule-books/Fog-of-Love-Rule-Book.pdf#page=9) give different consequences to different pairs of private choices. [Couplescade](https://couplescade.com/invitation) puts two players in an interactive story with minigames. [Tick Tock](https://www.ticktockthegame.com/top) gives partners different information that they have to talk through. The bet for Called It is that a joke from a minute ago will make a hunt feel like it belongs to this particular couple.

**Preserve the real-world date.** [The Adventure Challenge](https://www.theadventurechallenge.com/products/couples-edition-book) shows cost and time before revealing an activity. Show time, setting and effort up front. Surprise people with the assignment and keep skipping free. [Aron and colleagues](https://pubmed.ncbi.nlm.nih.gov/10707334/) found a short-term benefit in couples’ reported relationship quality after a novel, exciting shared task versus a mundane one. That’s a reason to test shared action. The study didn’t measure mobile game retention.

## How one or two phones should work

Choose a show first. Put the device choice on the [existing setup screen](../App/Lobby.swift#L24-L70). Keep nicknames optional. Start with the free show in both modes.

| | Share one phone | Use our own phones |
| --- | --- | --- |
| Start | Keep the current offline default. | Host shows a QR code or sends an invite link. Guest opens a small browser page on iPhone or Android. Host approves the second player. No second install or account. |
| Pick | Hide each choice behind the existing handoff screen. | Both choose at once. Show only “Locked in” or “Still choosing” until both commit. Reveal together without a second round of confirmations. |
| Play away from the screen | Read private briefs in turn, then put the phone down. | Show each player just their own brief. Both can leave to hunt at once. If apart, use an existing call and a room-friendly task. |
| Recover | Resume from the [last committed score](../Sources/DateGame/Game.swift#L136-L152). | Pause on disconnect. Rejoin the same seat and resolve each round once. If private state is lost, replay that round. In person, offer to continue on the host phone from the last score and close the room. |

**The tradeoff.** The browser option needs internet, a small web client and a temporary room service. That changes the [offline pilot’s privacy model](../README.md#privacy). Tell players what leaves each device before joining. Keep unpublished choices in room memory only, send each phone only what it may see, and clear entries on skip or resolution. Never log answers, names or invite links. Close rooms on exit or expiry. Keep photos, recordings, personal decks and saved predictions out of this pilot. Either player can pass without explanation.

A regular HTTPS invitation works for a guest page. [Apple universal links](https://developer.apple.com/documentation/xcode/allowing-apps-and-websites-to-link-to-your-content) can also route an invite to an installed app. A [WebSocket room](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) can coordinate the two seats and score, with [native support on iOS](https://developer.apple.com/documentation/foundation/urlsessionwebsockettask). Start with a single shared round and test a reconnect before porting all five dates. Keep the browser guest free. If paid shows follow, test whether one host purchase should cover the room.

## What to test next

1. **Is the game fun?** Use the [pilot’s 10 couples](MVPs-and-features.md#how-to-decide-what-comes-next). Give all ten both games on one phone. Five start with Classic and five with the new episode. Note unprompted banter and skips. Then offer Classic, a fresh episode or stopping. Record what they pick before asking each person which moment they’d tell a friend about.
2. **Does a second phone help?** Try a fresh, comparable scene on each setup, alternating which setup comes first across pairs. Include iPhone–Android pairs and a separate remote check over a call. Time from tapping Play, including joining, to the first reveal. Test a late join, skip after one lock and browser refresh before and after scoring.
3. **Make a decision.** Proposed early signals are at least 8 of 10 reaching a two-phone reveal within 90 seconds, 6 of 10 voluntarily choosing another new scene and zero early reveals or duplicated scores. Treat ten couples as a way to catch issues. Check actual seven-day return in the [larger pilot](PRD.md#proposed-thresholds-for-the-first-cohort). No couples have validated the new episode yet.

### Other shows worth a playtest

| Concept | What to do | Why wait |
| --- | --- | --- |
| **Snack Run Undercover** | Secretly hunt for “my social battery in snack form” or “us trying to leave on time”. Guess the assignment behind each other’s find. Use the kitchen or a shop. | Easy second outing if Exhibit A works. |
| **Split Shift** | Run a pretend late-night diner. One screen has customers’ cryptic requests, the other has a menu with weird rules. Talk three orders through, then swap jobs. | Strongest reason for two live screens. Needs tested puzzles and a readable one-phone alternative. |
| **Date Draft** | Each privately spends five pretend tokens on tiny date ideas. Reveal only options both backed. Play the top idea now, with a fresh hand if there’s no overlap. | Try it as an ending for couples who want help deciding what to do next. |

## Other couples games

Mechanics come from first-party listings and help pages. Reasons to replay are hypotheses.

| Game and source | How partners join | What happens in play | Reason to replay |
| --- | --- | --- | --- |
| [KnowUsBetter](https://apps.apple.com/us/app/knowusbetter-couple-quiz-game/id6754946265) | Take private turns on one phone or join live by room code on two. No sign-up. | *Know Me Well?* asks players to predict their partner’s answers. *Draw It!* asks one to draw a secret word and the other to pick it from four options. | Switch from guessing preferences to drawing or trivia. |
| [CoupleDeck](https://clearstackapps.com/apps/coupledeck) | Pass one phone. For two phones, both install the app. A Pro player sends the round as a code through chat. The other sends the result back the same way. | One answers five cards privately. The other guesses all five before scoring. A guess within one step on a 1–5 scale counts. On one phone the writer can accept a close written guess. | Finish a deck without repeats or build a shared daily streak. |
| [Couples Quiz by DH3](https://apps.apple.com/us/app/couples-quiz-relationship-game/id1493005035) | Share one device. | One answers ten questions before passing. The other guesses all ten, then sees the match count. | Beat a previous score or try another of 24 quizzes. |
| [Lovify](https://apps.apple.com/us/app/lovify-fun-couples-games/id1645893544) | Both install the app. One hosts and sends a room code. | Spin for a topic. Answer about yourself in round one, guess your partner’s answers in round two, then compare scores. | Try a new topic on the next game’s spin. |
| [Duo Missions](https://play.google.com/store/apps/details?id=com.appburst.duomissions) | Send a link or six-character code. The link opens the Android app or an iPhone browser. No account. | Either partner pins a real errand or outing on a map and offers one to three hearts. The other can decline or complete it. | Invent another outing and earn hearts to level up. |
| [Paired](https://support.paired.com/en/articles/18545148-how-do-i-pair-with-my-partner) | Pair two profiles with a link or six-character code, even after the first question. | [Answer to unlock](https://apps.apple.com/us/app/paired-couples-relationship/id1469609343) your partner’s reply. The [Discuss tab](https://support.paired.com/en/articles/18545153-how-do-i-keep-track-of-my-partner-s-activity) shows whose turn it is and when to chat. | Come back to the conversation once both have replied. |
| [SumOne](https://sumone.co/faq-en/) | Link two accounts. The help page documents a Couple Code for reconnecting. | A new daily question waits until both answer the last one. Replies help [EggMon grow](https://apps.apple.com/us/app/sumone-for-relationships/id1469506430). | See what hatches and spend collected pebbles decorating its room together. |

### What individual players said

These are anecdotes from the versions people reviewed. They suggest things to test.

- [Vampirexbunnie on KnowUsBetter](https://apps.apple.com/us/app/knowusbetter-couple-quiz-game/id6754946265) liked the variety of trivia and answer formats and planned to play again on date nights.
- [Kehnziee on Couples Quiz](https://apps.apple.com/us/app/couples-quiz-relationship-game/id1493005035) wanted to share quizzes while apart in 2022. [HaydenRK on Lovify](https://apps.apple.com/us/app/lovify-fun-couples-games/id1645893544) played side by side and long distance, liked the variety and wanted to choose the topic or spin again.
- [Evajan_bieber on Paired](https://apps.apple.com/us/app/paired-couples-relationship/id1469609343?see-all=reviews) liked how hiding answers prevented one partner from influencing the other (2022).
- [Kirbyloverpoyo on SumOne](https://apps.apple.com/us/app/sumone-for-relationships/id1469506430?see-all=reviews) reported nearly 500 days of use, enjoyed decorating and still noticed repeated questions (2024).
- In [UK Lovify reviews](https://apps.apple.com/gb/app/lovify-couple-games-quiz/id1645893544?see-all=reviews&platform=iphone), one player reported waiting after their partner had finished. Another felt the options missed plausible answers. A [US reviewer](https://apps.apple.com/us/app/lovify-couple-games-quiz/id1645893544?platform=ipad&see-all=reviews) described confusion when the wording shifted between partners. Use identical prompt text, label each person’s role and make reconnection visible.
