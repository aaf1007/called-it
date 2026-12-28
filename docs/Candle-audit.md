# Candle and Called It

**Product audit · 27 December 2026** · [Try the proposed daily round](Candle-comparison.html) · [Store evidence and review sample](Candle-store-evidence.md)

**Give a couple a reason to open Called It when only one of them is free.** Keep the illustrated arcade for the nights they have together. In between, let each person take a turn, leave a surprise and pick up a joke from yesterday.

Candle makes a particular promise easy to understand. A partner can leave something for you while you’re away. Called It’s strongest material happens when you’re both playing. The opportunity is to make a quick exchange during the day lead naturally to a game or date later.

## What I could verify

- **Instagram.** The public [@trycandle.app profile](https://www.instagram.com/trycandle.app/) showed a smiling flame, approximately 31K followers and 154 posts. Its bio addresses couples and friends, promises closeness in minutes and cites a million users. That last figure is the brand’s claim. I could read the profile, but Instagram did not serve the full grid. I inspected three Instagram examples published by cofounder Alex Ruber, including creator content. They are not a sample of the main account’s top posts.
- **App.** I inspected the six Canadian [App Store screenshots and version history](https://apps.apple.com/ca/app/candle-couples-relationship/id6743355635), [Apple’s version record](https://itunes.apple.com/lookup?id=6743355635&country=ca), [Google Play](https://play.google.com/store/apps/details?id=com.encore.candleapp&hl=en&gl=US), Candle’s product screens and two recorded flows. Apple returned version 2.0.5, released 24 December. The recordings are older. I could not install the store build on the available iPhone simulators or test a paired Candle account. Screen order, exact paywall exposure and current performance remain unverified.
- **Our build.** I checked the [iPhone screen](../Screenshots/Together/iphone.png), app source, game rules and previous simulator playtests. I replayed the first Silly Five reveal in the exported game in WebKit and Chromium and ran a fresh bunny progression check. See the [playtest guide](Together-testing.md) to repeat the checks. No sessions with real couples were observed.
- **Feedback.** The [33 distinct store reviews](Candle-store-evidence.md#recent-store-reviews) predate 2.0.5. They identify problems worth testing. They do not measure how common those problems are or establish which app retains more couples.

## How Candle gets from a post to a habit

| Evidence | What the couple sees | What I’d borrow |
| --- | --- | --- |
| [April 8 · creator grid](https://x.com/alex_ruber/status/2041712815103222264) · [image](https://pbs.twimg.com/media/HFWe-75W4AA63vi.jpg?name=medium) | Variations on a partner suddenly asking for a muted call. The founder describes cutting from the reaction to a drawing on the home screen. | Start with a recognisable moment. Let the viewer anticipate the reveal. |
| [April 9 · missed message](https://x.com/alex_ruber/status/2042379352915005854) · [image](https://pbs.twimg.com/media/HFf6_n9bQAEshP9.jpg?name=medium) | Someone wakes up late. Their partner’s drawing is waiting. They can answer in the same medium. | Make the partner’s action visible before the viewer needs an explanation of the feature. |
| [May 3 · after the call](https://x.com/alex_ruber/status/2051087356392804670) · [image](https://pbs.twimg.com/media/HHbrro0XAAAwkOT.jpg?name=medium) | A creator shows the feeling of closing a laptop after a long call. The founder describes a doodle still waiting on the phone. A visible comment asks where to get the widget. | Show something that survives closing the app. The ending should explain why either partner will come back. |

[The original launch film](https://www.youtube.com/watch?v=9PHArmvw4qw&t=6s) shows the same pattern inside the product. Between about 0:06 and 0:38 a photo prompt brings up an old date, a reply starts a conversation, and a new plan follows. [An independent 2025 recording](https://www.youtube.com/watch?v=D4IoQ1-BqVI&t=78s) also shows a subscription offer and an unpaired state. Treat it as historical evidence. Candle has since changed its navigation and onboarding.

**Our first reel to test.** Show two partners trying to leave a party. One phone says the dog needs them. The other says they have an early flight. Cut to the game asking “Your dog’s a pilot?” and their reactions. End on tomorrow’s challenge to pack for the dog’s first flight. The first reveal [already works](../Together/src/show/episodes.ts). Label the next-day ending as a concept until it ships. A second cut could show a near fall, the partner’s rescue in Skyward Tails and the balloon appearing back in the room.

## What the screens tell us

Open [Candle’s Connect screen](https://cdn.trycandle.app/screens/new_app_demo_1.png), [memory calendar](https://cdn.trycandle.app/screens/new_app_demo_2.png) and [widgets](https://cdn.trycandle.app/screens/new_app_demo_3.png) next to [our home](../Screenshots/Together/iphone.png), [room](../Screenshots/Together/our-place.png) and [reveal](../Screenshots/Together/silly-five.png).

Candle uses a dark background to frame personal content. A drawing and a countdown to Japan appear above its arcade. On the calendar, photos become the dates themselves. Our paper backgrounds and expressive characters make the activities easy to distinguish, but the most prominent illustration looks the same for every couple. The decorated room, chosen outfits and bunny are inside the game. **Keep the art direction. Let the couple change what they see first.**

| Moment | Candle | Called It today | Recommended change |
| --- | --- | --- | --- |
| First visit | Both partners install and [pair by code](https://www.trycandle.app/). Full functionality requires pairing. | One phone works offline. Nearby guests can join in a browser without an account. | Let two people reach a joke before asking them to link permanently. |
| One partner is busy | Answer a daily card independently. Catch up when both have answered. [The latest release](https://apps.apple.com/ca/app/candle-couples-relationship/id6743355635) adds scheduling across time zones. | A guest can reconnect while the host remains. The [room server](../Together/server/relay.mjs) holds a temporary session in memory. | Save one pending turn per linked pair. Either person can close the app. |
| A few seconds apart | [Thumb Kiss](https://www.trycandle.app/blog/thumb-kiss-realtime) responds to both touches. A [canvas](https://www.trycandle.app/best/drawing-apps-for-couples) can be extended later. | A live hug, sulk, dance or bunny duet needs the shared room. | Let one partner leave half a drawing. The other finishes it and the room displays the result. |
| Both have time | [Candle’s arcade](https://www.trycandle.app/compare/candle-vs-paired) includes drawing, word, board and puzzle games. | Three tethered climbing routes, rescues, 12 firefly gardens, divided diner roles and improvised excuses. | Lead with the cooperative moments where the partner changes the outcome. Keep a direct route to every game. |
| After a round | Photos, replies, memories, monthly recap cards and a yearly summary. [Release notes](https://apps.apple.com/us/app/candle-couples-relationship/id6743355635) | Six [keepsakes](../Together/src/room/keepsakes.ts), a host-saved home and local Classic scorecards. A Show punchline returns within that episode. | Offer to save the line both enjoyed. Use it in a later game. Keep private answers out of the archive. |
| Next date | Weekly ideas, mutual swipes, a bucket list and countdowns. [Product guide](https://www.trycandle.app/) | [Date Draft](../Together/src/show/cards.ts) has 30 ideas, private budgets and an immediate two-part activity. | Give a mutual match **Do it now** and **Save for Friday**. Bring back the saved plan when both open the app. |
| Progress | Ember, outfits, Sparks, streaks and weekly quests. | Characters, room decor, a three-stage bunny, six prizes and challenges launched from the wall. | Show the next shared project in the room. Keep the bunny happy when a couple takes a break. |
| Paying | [One plan covers two](https://www.trycandle.app/compare/candle-free-vs-premium). Apple Canada lists CA$14.99 monthly and several yearly prices. | 13 free activities including the Show and its individual acts. The five Classics include two free dates. [Pilot pricing](../README.md#run-on-a-mac) is CA$3.99 for the other three and CA$9.99 for Anniversary. | Keep pairing, answering and revisiting earned memories free. Test a themed date pack with one purchaser before adding a subscription. |

### Three checks that changed the recommendation

1. **A short quiz still asks for a lot of taps.** From the visible Silly Five tile, the first shared-phone reveal took 13 taps across both players. Choose the game and mode, then each person makes five taps to uncover, answer, advance, predict and lock. One final tap reveals. The two-phone path also took 13 total, with four taps per person after five setup taps, plus opening the invite. Both paths passed in both engines at 390 × 765. Default names, no optional edits, no OS permission prompts. The two people can act concurrently. This is an action count, not a timing comparison with Candle. [Shared test](../Together/e2e/silly.spec.ts) · [Pairing](../Together/e2e/fixture.ts) · [Two-phone test](../Together/e2e/together.spec.ts)
2. **The bunny can finish growing in one sitting.** In the [room rules](../Together/src/room/state.ts), two alternating players feeding a new bunny got 1, 3, 5, 7 and eventually 19 hearts on action ten. Bloom starts at 18. Keep care generous. Add things to create over multiple visits, such as a framed doodle or a costume earned through a cooperative rescue.
3. **There’s already a useful content engine.** I counted 16 [Bad Alibi scenes](../Together/src/show/episodes.ts) with 96 distinct punchlines, and 18 prediction prompts plus 12 votes in [Silly Five](../Together/src/nights/cards.ts). The [Show](../Together/src/show/session.ts) reuses a line in a later act. The [save list](../Together/src/main.ts) stores room, garden and route progress. Reuse the joke across days with permission. Track prompt IDs separately to avoid dealing repeats.

## What to build first

**Home should answer “Did they leave me something?”** Try three destinations. **Today** shows a waiting turn, a new reveal or a single suggested round, in that order. **Play** keeps the existing collections with clear time and device labels. **Our Place** holds the room, recent memories and saved dates. An unpaired person can still start on one phone immediately.

| What changes on Today | Main action | If they only have a minute |
| --- | --- | --- |
| Neither person has played | “Pick our excuse” | Alex seals one answer and leaves. |
| Sam opens the app hours later | “Alex picked an excuse” | Sam picks independently. The punchline appears immediately. |
| Alex comes back | “See how our stories lined up” | Alex gets the same reveal. Either person can suggest saving the joke. |
| Both agreed to save it | “Pack for Captain Biscuit” | A new challenge uses their joke. If they passed, deal something fresh. |
| They have more time | “Play the full show” | Carry the joke into the next acts without replaying the opener. |

Keep the waiting state useful. Let the first player leave a doodle or start a live game. Suppress duplicate nudges and let either person quietly skip a card. A missed day should never cost the couple a keepsake.

1. **Test one round locally.** Put a short Bad Alibi on Today. Allow either person to pass. Have the two players choose separately, then reveal the written comeback. If both agree, hang the joke in Our Place and deal a related prop challenge next time. Try a softer alternative from Silly Five about the everyday text that means “I miss you.” [Interactive example](Candle-comparison.html)
2. **Make separate phones independent.** Add optional, persistent pairing behind a hosted service. The current [address setting](../App/Together/ConnectionSettings.swift) is empty and the [home save](../App/Together/TogetherStorage.swift) belongs to one device. Hosting the current relay alone would still lose the game when the host leaves. Give each person a recoverable identity, a mutually approved link and a private pending turn. The service should release a result only after both commit. Test closing both apps, returning a day later in either order, duplicate submissions, skipping, revoking access and changing partners. Preserve nearby guest play.
3. **Bring the game outside the app.** Test a consensual shared doodle or a tiny envelope widget before photos, location or a full chat system. Keep notifications generic. Require both players to opt in to shared memories. Let either remove a memory or disconnect. Explain what happens to saved content before unlinking. [Candle’s terms](https://www.trycandle.app/terms#partner-accounts) make this a consequential choice.
4. **Expand what earns a second visit.** Turn a saved joke into a prop hunt, a finished drawing into room art, or a mutual Date Draft choice into a scheduled date. Each outcome should give the other person a new part to play.

### What to leave out of the first test

Candle’s [November feedback request](https://www.reddit.com/r/candleapp/comments/1y5k0ka/new_update_feedback_thread/) and [community discussion](https://www.reddit.com/r/candleapp/comments/1xx3uus/i_find_the_new_ui_messyunorganized/) show some couples liked the pet but struggled to find the activity they came for. Later updates revised navigation. Keep games accessible even if the bunny has never been adopted. Defer paid streak repairs, an in-app currency, precise distance tracking and a full social inbox.

### How we’ll know if it’s better

Use the [existing pilot](PRD.md#proposed-thresholds-for-the-first-cohort) as the baseline. Its original audience is couples together in person. A daily experience for people apart is a new hypothesis.

- **First ten couples.** Alternate which version they see first, current library or Today. Include couples who spend weekdays apart. Observe time to the first reveal, hesitations, unprompted laughter and whether they start another activity. Ask each person the next day which moment they remember.
- **Next 50 simultaneous starts.** Keep the target of 40 first reveals within 90 seconds. Separately check whether 25% of completing pairs finish another game on a different day within seven days. Those are targets, not existing results.
- **Different schedules.** Measure how many first moves receive a partner response within 24 hours and how many pairs complete a second exchange on another day. Track how often a saved joke becomes a game or a date. Do not count one partner opening a notification as a completed exchange.
- **Instagram.** Compare a rescue clip and an alibi clip with equivalent distribution. Follow each through to a two-person reveal and a second day of play. Use staged answers and consenting participants. Never collect personal choices or photos for attribution.
