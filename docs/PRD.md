# Called It — Product requirements

*Draft v0.1   /   26 December 2026   /   Consumer iOS pilot*

**Product promise.** Turn a date into a game show about the two people playing it. Each partner predicts the other’s choices, sees the reveal and gets a story worth retelling.

## Who it serves

Start with couples aged 18–30 spending time together in person. One person wants to suggest something fun without planning a whole evening. The other should be able to play immediately, without an account, a second install or a commitment to daily questions.

## The experience in one example

Sam and Alex open “Snack Run” at a grocery store. Sam secretly chooses a favourite movie snack. Alex predicts popcorn and confidently doubles down. Sam chose sour candy. The score flips, and they each have five minutes to find a snack the other would actually pick.

Back together, they reveal their picks. The app turns the result into a scorecard. They can keep it private, share it, play again or preview another date.

## What the pilot must establish

**Play.** Can two people reach a funny reveal in under 90 seconds and finish a game without help?

**Return.** Does a challenge away from the screen make another date feel worth planning? Measure return play separately from sharing.

**Pay.** Will one partner pay CA$3.99 for three more complete date experiences after trying one free?

## Scope decisions

Proposed defaults are one shared iPhone, offline gameplay, a free starter date and a one-time paid pack. These are reversible pilot choices. The first build excludes accounts, remote pairing, camera access, generated questions, subscriptions and public profiles.

Called It is a working title. An existing party game has a similar name and prediction mechanic. Choose a distinct public name before launch.

## The first playable date

### Entry and setup

**G1 · Home.** Show “Play now” first. Offer Quick Show (about five minutes) and Snack Run (about fifteen minutes). Show duration, location, any spending and the free alternative before starting. Default to Quick Show.

**G2 · Players.** Use Player A and Player B or optional nicknames. Explain the handoff with a practice screen. No sign-in, notifications, tracking prompt or camera permission blocks play.

### Rules for both modes

**G3 · Lock in.** Play six scored questions. A answers first on odd turns, B on even turns. The answerer chooses one of four options privately, confirms, then passes the phone behind a neutral cover screen.

**G4 · Predict.** The guesser taps “I’m ready,” picks from the same four options and locks in. Each player may use one double per game before locking a guess. No countdown is required.

**G5 · Reveal.** Both players look together. Show the prediction, actual choice and score change. A match earns the guesser one point, or two with a double. A miss earns zero and spends any double used. Never award points to the answerer. Highest total wins. A tie is a shared win.

**G6 · Skip.** Either player may pass before the reveal without explanation. Discard both entries, refund any double and draw a replacement for the same roles. If replacements run out, offer a fresh game or an unscored finish.

### Worked scoring check

A predicts correctly twice, once with a double, and misses once. B makes three correct ordinary guesses. The final result is 3–3. Neither player can exceed four points. Reopening a reveal must never award points twice.

### Results and replay

**G7 · Finish.** Show the score, biggest upset and a rematch button. Use the first missed double as the upset, otherwise the first missed guess. A perfect game gets a perfect-round message. Swap starting roles on replay. No result implies relationship quality.

## A date that leaves the screen

### Free pilot content

**Quick Show.** Ship 24 edited prompts across food, everyday habits, outings and small surprises. Example — “I get one unexpected hour off. Where am I going?” Options are a café, the gym, home or a bookstore.

**Snack Run.** Ship 12 themed prompts and one physical mission. Play three questions, complete or skip the mission, then play three more. Examples include a movie snack, a road-trip drink and a comfort food.

### Mission sequence

**M1 · Brief.** Each partner finds an item they think the other would choose. Both read the instructions before separating. Agree on a meeting spot. A photo or purchase is never required. At home, use items already in the kitchen.

**M2 · Pause.** One person keeps the phone. The screen shows the instructions and an optional five-minute timer. Expiry prompts a reunion and never deducts points. The game survives a background interruption.

**M3 · Reveal.** Reunite, show the items and privately decide whether each pick was a hit. Reveal both votes together. Award a shared badge for two hits. The mission never changes the quiz winner. A skip leads directly to question four.

### Paid pack preview

**Order for Me.** Predict each other’s choices from a menu, then compare the orders before buying anything.

**Style Swap.** Build an outfit for each other from clothes already at home. Reveal the personal detail behind each choice.

**First Date Remix.** Reconstruct a favourite date from memory. Each person picks one detail to bring back next time.

Each paid episode needs 12 original prompts, a mission, a no-spend version and a custom result card. Show one sample prompt and the mission premise before purchase.

### Editorial rules

Use plausible, distinct options. Avoid humiliation, financial pressure, required disclosures and tests of loyalty. Review each deck with couples at different relationship stages. Never repeat a prompt within a game.

## Sharing, purchases and implementation

### Private by default

**S1 · Scorecard.** Generate a 1080 × 1920 image locally. Show the episode title, score and a short challenge to another couple. Exclude names, questions and answers by default. Two separate confirmation taps unlock the system share sheet. Either player may cancel. Never post automatically.

**S2 · Future video.** Test a manually edited, opt-in 15-second recap before building recording. Both players approve capture and separately approve export after preview. Declining keeps gameplay intact. Delete discarded footage. Keep a free basic export if video ships.

### Checkout

**P1 · Offer.** After a free result, keep replay and sharing visible alongside “Get three more dates — CA$3.99.” No ads or mid-game paywalls. Use the localized store price in production. A purchase unlocks all three games for both players on the purchasing device.

**P2 · Entitlements.** Use a restorable, non-consumable purchase. Unlock only after verification. Pending or cancelled purchases leave free play available. Retry must not charge twice. Provide Restore Purchases in settings and on the offer. Honour cached verified access offline and refresh when online.

### Proposed build

Use SwiftUI, bundled versioned JSON decks, a deterministic game engine and StoreKit 2. Keep payment and rendering code outside the scoring engine. No backend is needed for the first offline game.

**Session state.** Store the episode, shuffled prompt IDs, turn, roles, scores, doubles, mission status and phase. Accept one committed reveal per turn. Keep unrevealed choices in memory only. Clear choices after scoring.

**Recovery.** Cover the screen on backgrounding. If the app closes mid-turn, restart that turn from the last committed score. Persist only the minimum needed to resume. Clear unfinished game data after 24 hours, on reset or when a new game replaces it.

**Accessibility.** Support VoiceOver, Dynamic Type and reduced motion. Label correct and missed answers with text. Warn that spoken answers may be audible and offer a private handoff pause.

## Validation and release decisions

### Stage 1 · Observe 10 couples

Have five couples start with each free mode. Offer no instructions beyond the UI. Record where they hesitate, when they laugh and whether they choose a rematch. Ask what they would have done instead tonight. Fix any hidden-answer leak before expanding the pilot.

### Stage 2 · Test demand

Recruit 50 couples who start a game. Compare a reaction clip, a Snack Run reveal and a memory challenge using equal posting windows and tracked links. Label concept previews clearly. Compare completed games per landing-page visitor by creative. Never use views alone to select the winner.

### Proposed thresholds for the first cohort

**Activation.** At least 40 of 50 starts reach the first reveal in 90 seconds. At least 35 of 50 complete all six questions.

**Replay.** At least 25% of completing pairs finish another game on a different day within seven days. Allow the full observation window.

**Sharing.** At least 15% of completing pairs open the share sheet. This measures intent only. Ask separately whether they sent the card.

**Payment.** Seek five verified, non-refunded purchases per 50 distinct eligible devices shown the offer. Continue recruitment to reach 50 exposures. Sandbox purchases test checkout only. Use real sales to evaluate demand.

### Measurement and next action

With consent, record start, first reveal, mission completed or skipped, finish, replay, share sheet opened, offer viewed and purchase verified. Use anonymous pilot IDs, episode IDs and elapsed times. Exclude names, choices and media. A device is an imperfect proxy for a couple.

If completion is low, simplify handoffs. If sharing is high but sales are low, test the paid episode themes before building video. If repeat purchases emerge, evaluate a CA$6.99 monthly or CA$39.99 annual plan. At CA$3.99, 251 pack sales yield CA$1,001.49 gross before fees and costs.

These small-sample targets guide the next experiment. They are hypotheses, not forecasts or industry benchmarks.

## Build order and competitive context

### Delivery sequence

1. **Playable prototype.** Implement G1–G7 and M1–M3 with local decks. Test the two free modes on one real phone. Verify alternate starting roles, hidden answers, skips, ties, interruption recovery and idempotent scoring.
2. **Commercial pilot.** Add S1, P1–P2, the three complete paid dates and optional measurement. Test offline free play, interrupted purchases, restoration, refund handling and cancelled shares. Resolve the public name and complete store disclosures before selling.
3. **Test a personalized episode.** Offer an optional CA$9.99 anniversary edition. Let one partner manually select photos, add answers and preview the episode. Test demand before investing in automatic question generation. Never require access to an entire photo library.
4. **Decide what earns repeat play.** Compare a video recap with a future prediction that both people confirm on their next date. Only add shared accounts, remote play, seasons or a monthly recap if repeated use warrants storing relationship history.

### Why the paid unit is a date

The closest games already offer predictions, reaction clips and custom questions. The commercial hypothesis is that one person will buy a ready-to-run evening with almost no preparation. Test that promise against a free quiz and a DIY challenge.

### Selected research links

- WYR? — private reaction reels, double dates and custom packs
- DuoReveal — two-player predictions and free daily play
- Lovify — topic selection, guessing and scoring
- Called It! Party Game — existing name and adjacent mechanic
- Bustle — the shopping challenge as a social video format
- PartnerPresents — a personalized quiz sold as a gift

These examples establish competing offers and creative formats. They do not establish demand for this product.
