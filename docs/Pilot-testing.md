# Testing the Called It pilot

Use two people and one iPhone. Start with a fresh install, then repeat with a game saved halfway through. Use made-up names and disposable pictures for test runs. Keep personal photos, pilot exports and purchase receipts out of the repository.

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

## Release decisions

- Keep the working name and store identifiers in development until the public name, App Store products and disclosures are settled.
- Use local transactions for functional checks. Only verified, non-refunded sales in production count toward the payment hypothesis.
- Do a full VoiceOver and Dynamic Type pass on a physical iPhone, including a private handoff and the system sheets.
- Observe five couples in each free mode without coaching. Resolve any disclosure of private answers before expanding recruitment. Use the [original thresholds](PRD.md#proposed-thresholds-for-the-first-cohort) only after the observation windows have elapsed.
