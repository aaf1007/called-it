# Called It MVPs and features

Two people can play on one iPhone. The build includes five dates, a personal anniversary game and two ways to finish the night. The first question for the pilot is still whether a couple can reach the first reveal in 90 seconds without help.

This guide follows the [26 December 2026 product requirements](PRD.md). Called It is a working title.

## What each MVP tests

| Stage | Status | Question to answer |
| --- | --- | --- |
| MVP 1 · Playable prototype | Built | Can a couple start, pass the phone and finish on their own? |
| MVP 2 · Commercial pilot | Test build | How many pairs return on another day? How many buy the CA$3.99 pack? |
| MVP 3 · Anniversary edition | Test build | Will one partner pay CA$9.99 to make a date feel personal? |
| MVP 4 · Return play | Test build | Which gives couples a reason to play again, a recap or a prediction for next time? |

## MVP 1 · The shared phone game

Quick Show appears first. Tap either illustrated cover to set up a free game.

| Date | Time and place | What players do |
| --- | --- | --- |
| Quick Show | About 5 minutes, anywhere | Answer six questions drawn from 24 prompts about food, habits, outings and small surprises. |
| Snack Run | About 15 minutes, at home or in a grocery store | Play three questions, try or skip a snack hunt, then play three more. The deck has 12 prompts. No purchase or photo is required. |

### How a round works

Player B chooses a peanut butter cup in private and passes the phone. Player A predicts the same sweet and doubles the guess. They look together and reveal both choices. Player A earns two points. The double is spent even if the guess misses.

<p>
  <img src="../Screenshots/Pilot/17-answer.png" width="30%" alt="Player B privately chooses a peanut butter cup">
  <img src="../Screenshots/Pilot/19-double.png" width="30%" alt="Player A predicts a peanut butter cup and doubles the guess">
  <img src="../Screenshots/Pilot/20-reveal.png" width="30%" alt="Both choices match and Player A earns two points">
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

**Privacy and recovery.** The lock and app switcher clear unconfirmed picks and hide the game. Closing mid-turn clears private picks and nicknames. Resume restarts that turn from the last committed score. An unfinished game expires after 24 hours or when players reset or replace it.

**Accessibility.** Text identifies a match or miss. Controls have accessibility labels, content scales with Dynamic Type and Reduce Motion suppresses the reveal animation. Players see a warning about spoken answers.

**Checks so far.** Both modes ran in the iPhone simulator. The [engine tests](../Tests/DateGameTests/GameTests.swift) cover the 3–3 tie, four-point limit, repeat reveals, skips, timer recovery and voting. Physical-device testing, a full VoiceOver playthrough and observation with couples remain open.

## MVP 2 · Commercial pilot

Tap **More dates** on Home or the pack offer after a free result. The pilot pack includes three dates for one purchase, priced at **CA$3.99** in the Canadian test catalog. The offer uses the localized store price.

| Paid date | Mission | No-spend option |
| --- | --- | --- |
| Order for Me | Predict what each partner would order and compare choices. | Browse a menu together and stop before ordering. |
| Style Swap | Put together an outfit and reveal a detail behind each choice. | Use clothes already at home. |
| First Date Remix | Reconstruct a favourite date and choose one detail to bring back. | Tell the story from memory and plan the next date. |

Each date has 12 original prompts, a mission after question three, a no-spend option and an illustrated result card. Tap any date to preview a sample question and the mission before checkout.

<p>
  <img src="../Screenshots/Pilot/02-three-dates.png" width="30%" alt="Three dates available as one pack">
  <img src="../Screenshots/Pilot/03-style-swap.png" width="30%" alt="Style Swap with sample question, mission and no-spend alternative">
  <img src="../Screenshots/Pilot/05-mission.png" width="30%" alt="Outfit swap instructions before the pair splits up">
</p>

### Sharing, access and consent

- **S1 · Private scorecard.** Each card is a local 1080 × 1920 image with the episode, totals and a challenge. Names, questions and answers stay off the card. Both players approve the preview separately. Either can cancel. A fresh attempt needs two new approvals.
- **P1 · Offer.** Rematch and Share card stay available alongside the offer after a free result. No ads or purchases interrupt a game.
- **P2 · Purchase.** A verified StoreKit 2 non-consumable unlocks the pack on this phone. The app checks ownership before starting, resuming or replaying a pack date. Restore Purchases is available in Settings and on the offer. Pending and cancelled orders leave free play available.
- **Measurement.** The default is off. In Settings, both players can approve local counts of starts, first reveals, missions completed or skipped, finishes, replays, share sheet openings, eligible offers and verified purchases. Reports use a random ID, episode IDs, relative days and elapsed times. Either player can turn it off and erase the data.

<p>
  <img src="../Screenshots/Pilot/06-badge.png" width="30%" alt="Two hits earn the Dream stylists badge">
  <img src="../Screenshots/Pilot/07-shared-win.png" width="30%" alt="Style Swap ends in a three-all tie">
  <img src="../Screenshots/Pilot/08-style-card.png" width="30%" alt="A private scorecard with two approvals">
</p>

Before selling, choose a distinct public name, configure the store and complete disclosures. Follow the [pilot test guide](Pilot-testing.md) on a physical phone. Simulated purchases validate the interface only.

## MVP 3 · Anniversary edition

Anniversary is separate from the pack. The Canadian test price is **CA$9.99** for a one-time unlock. From the dates list, choose **Anniversary** to see an example before buying.

1. One person writes one to six questions and answers. They can add a photo to each using the system picker. The rest of the library stays private.
2. The maker previews the cards and edits anything that gives the answer away. Passing the phone ends editing. Cards without answers stay out.
3. Their partner guesses aloud, then opens the answer and any photo. Either player can skip a card. Clearing the date, closing the app or reaching 24 hours discards the draft.

<p>
  <img src="../Screenshots/Pilot/12-anniversary.png" width="30%" alt="Anniversary edition preview">
  <img src="../Screenshots/Pilot/13-memory-editor.png" width="30%" alt="A question and private answer in the editor">
  <img src="../Screenshots/Pilot/14-memory-reveal.png" width="30%" alt="The shared reveal with a sample illustration">
</p>

## MVP 4 · Return play

After the final score, choose a prediction, a recap or neither. Both experiments are free. Compare how often couples come back after each activity in a separate, opt-in study.

**A prediction for next time.** Choose one of three questions and a prediction. Both players approve saving a single choice on this phone. Open it from Home on the next date with two fresh approvals. Opening removes the saved choice. Either person can discard it unopened.

**S2 · A 15-second recap.** Both players agree before filming outside the app. Edit in Photos, then select one clip up to 15 seconds long. Watch the silent preview all the way through. Two more approvals open the system share sheet. The app never records or posts a clip on its own.

**What gets deleted.** The 15-minute preview window starts when a clip loads. Discarding clears the app’s copy. An approved share keeps its file until the sheet closes. If either player declines, delete the original in Photos too. If the app closes while filming, Home offers a way back for 24 hours. Only an expiry time is saved. Both people must confirm again.

<p>
  <img src="../Screenshots/Pilot/09-prediction.png" width="30%" alt="Choose what might happen next time">
  <img src="../Screenshots/Pilot/10-sealed.png" width="30%" alt="A prediction is sealed on this phone">
  <img src="../Screenshots/Pilot/11-recap.png" width="30%" alt="Both people can decide whether to make a recap">
</p>

Shared accounts, remote play, seasons and monthly recaps depend on evidence that couples want a shared history. Consider subscriptions only if repeat purchases emerge.

## How to decide what comes next

First, observe 10 couples without coaching. Have five start with each free date. Note hesitation, laughter and rematches. Ask what they would otherwise have done that evening. Fix any hidden-answer leak before expanding the pilot.

Then recruit 50 couples who start a game. Compare a reaction clip, a Snack Run reveal and a memory challenge over equal posting windows with tracked links. Label concept previews and compare completed games per landing-page visitor.

### Proposed pilot targets

These are minimum targets for the first cohort. We have no results from couples yet.

| Measure | Target | Counting rule |
| --- | --- | --- |
| First reveal | 40 of 50 starts | Reach the first reveal within 90 seconds. |
| Completion | 35 of 50 starts | Finish all six scored questions. |
| Return play | 25% of completing pairs | Finish again on a different day within seven days. Allow the full window. |
| Sharing intent | 15% of completing pairs | Open the share sheet. Ask separately whether the card was sent. |
| Payment | 5 of 50 eligible devices shown the offer | Count verified, non-refunded real sales. Continue until 50 distinct devices see the offer. Exclude sandbox purchases. |

A device is an imperfect proxy for a couple. Track return play separately from sharing. If completion is low, simplify the handoff. If sharing is high and sales are low, test the paid themes before investing in video.
