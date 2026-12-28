# Testing Called It on one phone or two

## Try it as a couple

Start with **Date night → The Five-Minute Show**. Match excuses or invent a way out, give a one-word clue, then grab something that brings back the opening joke. Look for a new star in **Our Place → Keepsakes** when you finish with a team star. For a game without questions, try **Together → Skyward Tails** and tap the course name to choose **Bloom Path**.

- **Share one phone** works offline. Each person has an arcade pad. For private questions, pass only when the cover says whose turn it is. On a keyboard, the dog uses A/W/D and S to help. The cat uses the arrow keys and Space to help.
- **Use our own phones** lets the host use the iPhone app and the guest use a browser. No second app, login or purchase is required. The host must have access to the Classic being played.
- **To play in two browsers**, [run the Wi-Fi launcher on a Mac](../Together/server/README.md#try-two-phones-with-a-mac). Phone A scans the Mac code and chooses a game. Phone B scans the separate invite on phone A. Keep the Mac awake. Press Return in Terminal when you finish.
- **Playing apart** needs a [trusted HTTPS room server](../Together/server/README.md) and the address in **Settings → Two phones → Long-distance play**. For games involving clues or props, use an existing voice or video call.

## Check pairing and recovery

Use two phones and a trusted Wi-Fi network. Nearby play uses unencrypted local traffic. Avoid public Wi-Fi. Use made-up nicknames throughout testing. Leave invite links, codes, private picks, personal photos and videos out of reports.

1. On the host, open **Our Place → Use our own phones → Create invite**. Allow local network access if asked. Check that the entire QR code is visible. Read the link on the guest using its camera or browser.
2. Tap **Join game**. Close the guest tab before the host accepts. The QR should return. Rescan and compare the four characters on both screens. Until the host taps **Let them in**, the guest should see no game, nickname or saved home.
3. Confirm the two seats. Turn on moonlight from the guest, then try tapping Hug together. Both phones should show the same lighting and one hug. Try a third browser. It should be refused.
4. Refresh the original guest tab and tap **Join game**. The same room, costumes and pet should return without a host tap. Approved guests keep their seat while the host stays connected. A fresh tab may require a new invitation. The optional online server allows a disconnected host five minutes to return.
5. Choose **Leave game → Pick another game** on the host and start **Silly Five**. Both pick the same answers to score a point. Lock just one pick on the next card. The other phone should see no answer. Temporarily switch apps on one phone and confirm the active player can continue. On return, uncover the private screen.
6. Have the guest leave the room. On the host tap **Invite again**, create a new link for the same person, compare codes and approve. The previous link should fail. Verify that the same question and score survive. Repeat, this time choosing **Continue on one phone**. Private handoffs should resume behind a cover.
7. Try **Exhibit A**. On the guest’s secret brief, switch apps and return while the host does nothing. The same brief should reappear after **Resume game**. Then pause on the guest’s phone, lock the host’s phone and resume on the guest’s phone. The host’s brief should stay covered until they tap. In **Date Draft**, spend a few tokens on each phone and turn off Wi-Fi on the guest. On the host, choose **Invite again → Back**. Reconnect in the original tab. Both ballots should be intact. The host can keep adding tokens while waiting.
8. Switch to an arcade game and lock either screen. Both players should pause. Check that releasing the screen lock does not count as a jump or a hop. Use **Resume game**. Try **Pause and hide** on the guest and interrupt their connection. After reconnecting, the host resuming should leave the guest’s own pause in place until they resume too.
9. Try **Movie Night** with two external screens. Both press **I’m ready**. Start the other players at **GO**. Check reactions, pause, a ten-second adjustment and a new countdown. Switch away on the host while the guest chooses **Leave game → Keep playing**. Elapsed TV time should still be correct on return. A deliberate clock pause holds the time. For a replacement invitation pause the external screens, match the saved time and start a fresh countdown.
10. Use a short, non-personal video available on both phones. Select a copy on each. Test playback, sound, pause, seeking and leaving. The iPhone host should present Files. Each phone plays its own copy. Rejoin after a tab reload and select the lost copy again. A file over six hours or in an unsupported format should display an error.

If a guest cannot connect, check the local network permission, VPN and router client isolation. Keep both screens awake during a game. Battery-saving settings and some browsers can still lock the screen. Returning to the original guest tab will usually reconnect. Closing the host ends the live session.

## Game checks

| Game | Try this | Expected result |
| --- | --- | --- |
| Our Place | Adopt and name a bunny, care for it in turns, match outfits, move a sofa and reopen the app. | The host retains the room. Taking turns earns double hearts. The new player hats unlock at 6 and 18 hearts. |
| Our Place → Keepsakes | Tap a locked keepsake to propose its game. Decline once, then accept. Try again while the other player names a pet. | Only the recipient can accept. A pending name stays intact. Both phones enter the same game. The prize stays locked until you earn it. |
| Pet → Tricks | Have one person choose Hop and the other choose Twirl. Try a longer routine as the bunny grows. | Two hearts meet around the displayed keepsake. A fully grown bunny copies both moves in reverse. On two phones, try **Bunny helps** while waiting. Mid-routine fallback preserves the next cue. |
| Skyward Tails | Change the course from either screen. Jump from a flower and pull up a dangling partner. Try switching courses mid-run. | Kite Trail has 11 hearts, Bloom Path 13 and Cloud Ride 12. Mid-run restarts ask for confirmation. A fresh visit rotates to the next course. Both players board the balloon to earn it. |
| Picnic Crossing | Hop from the two directions, rescue a bubbled partner and finish all four streets. | A player who arrives first can send a shield. Both must arrive to earn the basket. |
| Glow Patrol | Try a move out of turn, use Hint, undo and solve a garden. | Only the current firefly moves. Finishing earns the lantern and advances the host’s saved garden. |
| Silly Five | Complete all five cards. | Only committed pairs are revealed. Finishing earns the heart. |
| Movie Night | Cancel the countdown and restart it. | Popcorn unlocks when watching starts. The video stays on its own device. |
| The Five-Minute Show | Finish all three acts without skipping. | The first joke returns in the prop hunt and finale. Finish any Date night game with a star to earn the framed star. |
| Bad Alibi | Deliberately mismatch and improvise a rescue. | The line references both excuses. |
| You Know the One | Wager a word, guess and swap roles. | The clue giver judges the guess and the stars follow the wager. |
| Exhibit A and Snack Run Undercover | Find an object or snack for each secret brief. | Only your instruction appears before the guesses. Skipping is free. |
| Split Shift | Try a wrong order, retry, and finish all six tickets. | Each station has different information. Jobs swap after the third ticket. |
| Date Draft | Spend five tokens each on different ideas, redeal, then bid on a shared idea. | The result shows only mutual picks. |
| Five Classics | Skip after a double, finish six questions, vote in the longer dates and rematch. | Skipping restores the double. Later games prefer unseen questions. Only the active prompt is sent to the guest. |

For the original pilot, media consent and purchase tests, use the [pilot checklist](Pilot-testing.md).

## Reproduce the automated checks

The [build guide](../README.md#run-on-a-mac) lists prerequisites. From the project root run the following.

```sh
swift test --jobs 3
cd Together
npm ci
npm run lint
npm test
npx playwright install webkit chromium
npm run test:browser
npm run test:relay
```

Run the CalledIt scheme with **⌘U** for the hosted iOS tests. Those include rendering the packaged guest page in WebKit, opening a synthetic movie and verifying its playback copy is removed. The standalone relay check starts a local HTTPS server with a temporary certificate and checks the packaged files outside the source tree.

The browser suite starts isolated loopback rooms and uses mobile layouts. Optional live checks skip unless a host is ready. Each uses a fresh invite from the iPhone app and one browser engine at a time. Run from Together and use the default player names.

- For **Our Place**, set `CALLED_IT_NEARBY` to the private link in your local environment for one run. Run `npm run test:browser -- nearby.spec.ts --grep "nearby guest" --project webkit`. The first scan leaves before approval. Compare the next code with the test output and approve it on the host. The guest should resume automatically after reloading.
- For **Silly Five**, set `CALLED_IT_NEARBY_SILLY` to the new link. Run `npm run test:browser -- nearby.spec.ts --grep "live quiz partner" --project chromium`. Match the code. Choose the first option for your answer and prediction, lock and continue. On the next card vote for Player A. Both players should have two points. The guest locks card three and leaves. Tap **Continue on one phone**. The handoff explains that both players make fresh picks for this card. Choose the first options for Player A and again for Player B, then reveal together to reach a 3–3 tie.
- To check a **silent guest**, use an Our Place invitation with a locked balloon, basket or lantern. Set `CALLED_IT_NEARBY_CHALLENGE` and run `npm run test:browser -- nearby.spec.ts --grep "live keepsake partners" --project webkit`. Approve the matching guest and accept their game. On the iPhone choose **Leave game → Pick another game → Date Draft**. Add two tokens to the first idea. The test withholds browser heartbeats from the iPhone and delays the replacement connection for eight seconds. Add a third token when the host shows the reconnect notice. After reconnection, finish voting for the same idea. Expect the same result on both phones and **Your partner left** on the host after the guest exits.

To switch engines, replace the project name and use a fresh invitation. Clear the variables after testing. Keep invitations, pairing codes, screenshots of the QR and local test logs out of source control.

Browser engines and a simulator cannot establish camera scanning, physical multi-touch, Wi-Fi behavior on every router or actual purchases. Retest those on hardware before distribution. For a couple playtest, record time to the first reveal, voluntary replays, confusing handoffs and whether either player saw an answer early. Ask which moment they would retell. The [research notes](Couples-game-research.md) explain the pilot goals.
