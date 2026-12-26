# Testing the Called It pilot

Use two people and one iPhone. Start with a fresh install, then repeat with a game saved halfway through. Use made-up names and disposable pictures for test runs. Keep personal photos, pilot exports and purchase receipts out of the repository.

## What ran on 26 December 2026

The iPhone 17 simulator ran iOS 26.5. The [preview build](../QA/project.yml) has its own bundle identifier and an explicitly simulated checkout. These runs used disposable names, a drawing and synthetic movies. No purchases, posts or pilot reports were sent to other people.

| Walkthrough | Observed result |
| --- | --- |
| Quick Show | Six turns ended at 2–2. A second round with both doubles and six correct guesses ended [4–4](../Screenshots/Pilot/15-perfect.png). Pausing cleared both unconfirmed picks and the unspent double. Cancelling after one approval cleared it. Two approvals opened the system share sheet. Cancelling there also required two fresh taps. Player B answered first on rematch. The [approval screen](../Screenshots/Pilot/16-share-handoff.png) used nicknames. The card left them out. |
| Snack Run | Relaunch during the second turn restarted it with both choices hidden. The [double control](../Screenshots/Pilot/19-double.png) changed once per tap and exposed one named toggle. A match earned two and a miss earned zero. Both doubles stayed spent. Skipping after the first mission vote went to question four without revealing it. The game finished 2–1 and the missed double on turn three took priority over a miss on turn one. |
| Style Swap | A skipped double stayed available. Reopening the second reveal preserved 2–1 without exposing picks. The timer survived a relaunch, expired without a penalty and led to a joint badge. The [final score](../Screenshots/Pilot/07-shared-win.png) matched the PRD example, 3–3. |
| Preview checkout | Cancel, interruption, pending approval, decline, retry, approval through Restore Purchases and simulated refund all kept the free games available. The three-date pack and Anniversary unlocked separately. |
| Settings | One approval and Cancel left measurement off. Two approvals enabled local recording. Cancelling the file export kept the data on the device. Turning measurement off erased the test record. |
| Prediction | The sealed choice survived relaunch. Backgrounding after the first opening approval reset both approvals. The players confirmed again, saw their prediction once and returned home. |
| Anniversary | The [purchase preview](../Screenshots/Pilot/12-anniversary.png) explained the one-sitting limit. Locking the editor or leaving the app returned to a hidden answer on resume. Reopening the editor preserved the draft. The picker handled cancellation and a single selected drawing. The handoff and guess hid the answer and image until the shared reveal. The one-card date finished and cleared. |
| Manual recap | A 17-second clip prompted a trim. The picker accepted a shorter replacement without repeating the filming decision. Only the full silent preview brought both export approval buttons into view. Two approvals opened the system share sheet. Cancelling returned to the game result. Relaunch after the filming decision showed a return link and required both players to confirm again. An interruption after one export approval removed the preview and reset export consent. |
| Accessible controls | The simulator audit flagged an unnamed memory question and a short answer field. After the fix the fields exposed “Question” and “Your answer” and measured 56 and 49 points high at the default text size. The editor and preview passed the repeat audit. This check does not assess spoken focus order or colour contrast. |
| Largest Dynamic Type size | Both free dates, the pack list, First Date Remix sample, price and Restore Purchases remained reachable. |

The regular CalledIt target also ran without a StoreKit catalog on the simulator. Order for Me still showed its sample, mission and no-spend instructions. The offer reported that the store was unavailable, with options to retry or restore. Quick Show then reached the first reveal and awarded the guesser one point. This exercised an unavailable store. A full airplane-mode test on a physical phone remains open.

### Automated checks on 26 December

All 171 package tests passed from a clean source archive. The hosted iOS suite passed 30 tests and skipped four, with no failures. Xcode counted the four camera rotations as one parameterized test. The unsigned iPhone Release build passed with Swift warnings treated as errors. All five decks in the app matched their JSON sources.

The hosted iOS tests render all five cards at 1080 × 1920. Changing a deck’s display title, questions and private picks leaves the card pixels unchanged for the same episode and score. A [synthetic trim](../AppTests/Fixtures/Trimmed.mov) has 24 hidden frames ahead of the visible 48. The test checks the file's stored frame count, each visible frame, sound tracks, title and location. Four more movies check the 15-second limit and camera rotation. An overlong clip checks that the picker reports the need to trim. Regenerate them with [the fixture script](../QA/make-recap-fixture.sh) and FFmpeg.

### Checks still needed

- The command-line test run reported `SKInternalErrorDomain Code=3` when configuring the local store. Three StoreKit tests skipped. Rerun [LocalStoreTests](../AppTests/LocalStoreTests.swift) with a working local StoreKit session. Verify the Canadian prices, approval, relaunch and refund. Repeat on a signed sandbox device with network changes and a fresh install.
- The simulator did not report complete file protection for a control file. Rerun the locked-file test on a passcode-protected iPhone. Check task-switcher snapshots with the keyboard, a sheet and a photo picker open. Verify VoiceOver handoffs, Reduce Motion and large text through a whole game on the oldest supported iOS version.
- Try real camera formats, an iCloud-only selection and a share extension that opens another app. Use disposable media and a private destination. Confirm the export contains only what both people reviewed, and delete the original from Photos when either person declines.
- The [privacy manifest](../App/PrivacyInfo.xcprivacy) declares the local timestamp read that prevents opening a replaced prediction. The reason is C617.1 in [Apple’s file timestamp guidance](https://developer.apple.com/documentation/bundleresources/app-privacy-configuration/nsprivacyaccessedapitypes/nsprivacyaccessedapitype). Review the archive’s privacy report and store disclosures before distribution.

## What each build should demonstrate

| Moment | Pass condition |
| --- | --- |
| Choose a date | Quick Show and Snack Run start offline. A saved game survives browsing the other dates. The pack preview shows one actual prompt, the mission and a no-spend way to play each date. |
| Pass the phone | A player can lock, skip or background the app without exposing a pick, vote or photo. Reopening a turn cannot score it again. |
| Decide a mission | All four missions can earn a joint badge or be skipped. Neither outcome changes the quiz score. |
| See the result | Replay, sharing and the three-date offer are reachable after a free result. An unscored game has no shareable score. |
| Share a score | Check the 1080 × 1920 preview. Only the date title, score, artwork and challenge leave the app. Cancel before each approval, then cancel inside the share sheet. Each new attempt needs both approvals. |
| Buy once | Choose the three-date pack in the local store. Check the three dates unlock together. The anniversary edition stays separate. Repeat with the products reversed. |
| Interrupt checkout | Cancel, defer approval and interrupt a payment. Free play stays available. Approving later grants access once. Declining or failing verification grants none. |
| Recover access | Test Restore Purchases from settings and the offer. Reopen offline after verification. Reconnect after a refund and check new starts and saved paid games. |
| Take part in the pilot | Decline measurement and play. Then opt in, play, preview the anonymous export and erase it. A rematch today and a completed date tomorrow must be distinguishable. |
| Make an anniversary date | Let one partner choose individual photos, write answers and preview the date. Test changing a photo, cancelling and finishing without giving access to the library. |
| Plan a return | Try the sealed prediction. Either player can decline. Confirm together on the next date. Compare it with a manually edited recap only after separate permissions. |

## How to run a consented study

For an uncoached walkthrough, let the couple start on Home. If they agree to contribute measurements, have both players opt in through Settings **before** the first measured game. A game that was already underway stays out of the report. A person may decline, play every date they own and stop recording at any time.

Export the report manually with permission. Treat each random pilot ID as one device, use its latest export and keep simulator, sandbox and rehearsal data separate from live sales. Reinstalling or opting out and back in can create a new ID. Keep reports private. A scorecard share-sheet opening only indicates intent. Ask about sending separately.

For the seven-day return question, wait for a completed game on a later day or a fully observed window. For the recap-versus-prediction comparison, offer each pair one ending and record its group separately with consent. The app does not export which prediction they chose, what they filmed, or a history of their relationship.

## Release decisions

- Keep the working name and store identifiers in development until the public name, App Store products and disclosures are settled.
- Use local transactions for functional checks. Only verified, non-refunded sales in production count toward the payment hypothesis.
- Do a full VoiceOver and Dynamic Type pass on a physical iPhone, including a private handoff and the system sheets.
- Observe five couples in each free mode without coaching. Resolve any disclosure of private answers before expanding recruitment. Use the [original thresholds](PRD.md#proposed-thresholds-for-the-first-cohort) only after the observation windows have elapsed.
