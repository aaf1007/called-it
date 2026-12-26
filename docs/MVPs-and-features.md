# Called It MVPs and features

The first MVP is playable. Two people can finish either free date offline on one iPhone. The next decision is whether couples can get to the first reveal in 90 seconds and finish without help. We can answer that before building checkout.

This guide tracks the 26 December 2026 build against the [original product requirements](PRD.md). Called It is a working title.

## What each MVP tests

| Stage | Status | Question to answer |
| --- | --- | --- |
| MVP 1 · Playable prototype | Built | Can a couple start, pass the phone and finish on their own? |
| MVP 2 · Commercial pilot | Planned | Will a couple return on another day or pay CA$3.99 for three more dates? |
| MVP 3 · Anniversary edition | Proposed test | Will one partner pay CA$9.99 to make a date feel personal? |
| MVP 4 · Return play | Proposed test | Which gives couples a reason to play again, a recap or a prediction for next time? |

## MVP 1 · The shared phone game

Both games are free. Quick Show appears first. Each illustrated cover starts its own setup in one tap.

| Date | Time and place | What players do |
| --- | --- | --- |
| Quick Show | About 5 minutes, anywhere | Answer six questions drawn from 24 prompts about food, habits, outings and small surprises. |
| Snack Run | About 15 minutes, at home or in a grocery store | Play three questions, try or skip a snack hunt, then play three more. The deck has 12 prompts. No purchase or photo is required. |

### How a round works

Sam picks sour candy in private and passes the phone. Alex predicts buttery popcorn and uses a double. They look together and reveal both choices. Alex scores zero and spends the double. Sam earns nothing for answering.

<p>
  <img src="../Screenshots/Illustrated/04-private-answer.png" width="30%" alt="Sam privately chooses sour candy">
  <img src="../Screenshots/Illustrated/06-prediction.png" width="30%" alt="Alex predicts popcorn and uses a double">
  <img src="../Screenshots/Illustrated/08-missed-double.png" width="30%" alt="The missed double earns Alex zero points">
</p>

### Implemented features

| PRD | Feature | Behaviour in this build |
| --- | --- | --- |
| G1–G2 | Setup | Use Player A and Player B or enter nicknames. Practise the handoff without signing in or granting permissions. |
| G3–G4 | Private turns | Choose from four options and lock in. Pass the covered phone. The guesser taps “I’m ready” and locks a prediction. Both picks stay hidden until the shared reveal. Roles alternate. |
| G5 | Scoring | Only the guesser earns points. A match earns one, or two with a double. Each player gets one double and can score up to four points. A miss earns zero. Each reveal scores once. |
| G6 | Skip | Skip before the reveal to discard both picks, refund the double and draw a new question for the same roles. If replacements run out, restart or finish unscored. |
| G7 | Results | Highest score wins. A tie is a shared win. Show the first missed double, otherwise the first miss, or a perfect round. Rematches swap the starting player. |
| M1–M2 | Snack hunt | Agree on a meeting spot. Each partner finds a snack for the other. One keeps the phone. The optional five-minute timer prompts a reunion with no penalty. |
| M3 | Private votes | Show both items, vote separately and reveal together. Two hits earn the Snack stars badge. The quiz score stays unchanged. Skipping goes to question four. |

**Privacy and recovery.** The lock hides the game during a handoff. Going to the background covers the screen. Closing mid-turn clears private picks and nicknames. Resume restarts the turn from the last committed score. Unfinished games expire after 24 hours or clear on reset or replacement.

**Accessibility.** Text identifies a match or miss. Controls have accessibility labels, content scales with Dynamic Type and Reduce Motion suppresses the reveal animation. Players see a warning about spoken answers.

**Checks so far.** Both modes ran in the iPhone simulator. The [engine tests](../Tests/DateGameTests/GameTests.swift) cover the 3–3 tie, four-point limit, repeat reveals, skips, timer recovery and voting. Physical-device testing, a full VoiceOver playthrough and observation with couples remain open.

## MVP 2 · Commercial pilot

Keep free play and rematches available. After a free result, offer the following three complete dates for a single proposed price of **CA$3.99**. None are available in the current app.

| Paid date | Mission | No-spend option |
| --- | --- | --- |
| Order for Me | Predict what each partner would order and compare choices. | Browse a menu together and stop before ordering. |
| Style Swap | Put together an outfit and reveal a detail behind each choice. | Use clothes already at home. |
| First Date Remix | Reconstruct a favourite date and choose one detail to bring back. | Tell the story from memory and plan the next date. |

Each date needs 12 original prompts, a mission, a no-spend version and a custom result card. Preview one sample prompt and the mission before purchase.

- **S1 · Private scorecard.** Render a 1080 × 1920 card locally with the title, score and a challenge. Omit names, questions and answers by default. Both players confirm separately before the share sheet opens. Either can cancel.
- **P1 · Offer.** Keep replay and sharing beside the offer. Show the localized store price. Keep ads and payment prompts out of gameplay.
- **P2 · Purchase.** Verify a restorable StoreKit 2 non-consumable before unlocking all three dates on the purchasing device. Keep verified access offline and refresh online. Test pending, cancelled, interrupted, retried, restored and refunded purchases.
- **Measurement.** With consent, record start, first reveal, mission outcome, finish, replay, share sheet opening, offer view and verified purchase. Use anonymous pilot IDs, episode IDs and elapsed times. Exclude names, choices and media.

Before selling, choose a distinct public name, complete store disclosures and test cancelled sharing, offline access and restoration on a real phone.

## How to decide what comes next

First, observe 10 couples without coaching. Have five start with each free date. Note hesitation, laughter and rematches. Ask what they would otherwise have done that evening. Fix any hidden-answer leak before expanding the pilot.

Then recruit 50 couples who start a game. Compare a reaction clip, a Snack Run reveal and a memory challenge over equal posting windows with tracked links. Label concept previews and compare completed games per landing-page visitor.

### Proposed pilot targets

These are proposed minimums for the first cohort. No cohort results have been collected in this build.

| Measure | Target | Counting rule |
| --- | --- | --- |
| First reveal | 40 of 50 starts | Reach the first reveal within 90 seconds. |
| Completion | 35 of 50 starts | Finish all six scored questions. |
| Return play | 25% of completing pairs | Finish again on a different day within seven days. Allow the full window. |
| Sharing intent | 15% of completing pairs | Open the share sheet. Ask separately whether the card was sent. |
| Payment | 5 of 50 eligible devices shown the offer | Count verified, non-refunded real sales. Continue until 50 distinct devices see the offer. Exclude sandbox purchases. |

A device is an imperfect proxy for a couple. Track return play separately from sharing. If completion is low, simplify the handoff. If sharing is high and sales are low, test the paid themes before investing in video.

## MVP 3 · Anniversary edition

Test an optional **CA$9.99** personalized date. One partner selects individual photos, writes answers and previews the episode. Keep the rest of the photo library private. Test demand before investing in automatic question generation.

## MVP 4 · Return play

**S2 · Video experiment.** Compare a manually edited, opt-in 15-second recap with a prediction that both players confirm on their next date. For video, both approve capture and separately approve export after preview. Delete discarded footage, keep a free basic export and preserve gameplay if either player declines.

Shared accounts, remote play, seasons and monthly recaps depend on evidence that couples want a shared history. Consider subscriptions only if repeat purchases emerge.
