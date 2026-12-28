# Snoodle

Build a little apartment together. Leave a note under a cushion, answer the daily question and see how well you know each other. When you both finish the day's three moments, open a shared chest. Take care of Clover, collect outfits and hang a drawing on the fridge.

<p>
  <img src="Screenshots/Snoodle/home.png" width="30%" alt="The shared apartment and today's three activities">
  <img src="Screenshots/Snoodle/play.png" width="30%" alt="Bunny Rescue, Doodle Together and Date Match in Play">
  <img src="Screenshots/Snoodle/result.png" width="30%" alt="A Word Bloom result with the word both partners found crossed out">
</p>

### Start playing

* **Two phones, no install.** On a Mac with Node 24.2 or newer, open **Play on two phones.command**, confirm the temporary demo, then scan one code per person. Use a trusted Wi-Fi network and made-up details. The connection is unencrypted.
* **One Mac.** Open **Play Snoodle.command**, paste the printed address in a private window and choose **Try Mia & Sam**. To build both launchers from source, run `cd Together && npm ci && npm run setup:snoodle && npm run package:playtest`. They appear in `Together/dist/Snoodle`.
* **On iPhone.** Choose **Share one phone** for covered turns or **Play nearby** for a temporary game with a browser guest. The app keeps a shared-phone apartment locally. It can be lost if the app is removed. Closing a nearby room ends that session.
* **For a persistent apartment on two phones**, use a configured online build. Sign in separately, create a spare key and invite your partner. The server stores your shared progress and each account's private records. Widget previews leave sealed notes and drawings in the app.

Open **Play → All 13 games → Word Bloom** for a head-to-head round. Trace or tap adjacent letters. Every valid word saves as you go. You can keep tracing to find longer ones. After 90 seconds, matching words cancel and the longest unique word can earn a bonus.

[Playtest and setup](docs/Snoodle-testing.md) · [Apartment service](Together/snoodle/service/README.md) · [iPhone screenshots](Screenshots/Snoodle) · [Design system](Design/Snoodle/README.md)

## Called It · the original library

Choose **Original date-night games** on the welcome screen or **Play → Date-night games** from the apartment. The library below has its own saves and invitations.

Two players, one phone or two. Climb to a balloon on a springy rope, talk your way out of a bad alibi, or adopt a bunny and decorate a place together. **Together** and **Date night** have 13 free activities. **Classics** keeps the original five guessing dates.

<p>
  <img src="Screenshots/Together/our-place.png" width="30%" alt="Two characters hugging by the fireplace in Our Place">
  <img src="Screenshots/Together/skyward-tails.png" width="30%" alt="Two sets of jump controls below floating islands in Skyward Tails">
  <img src="Screenshots/Together/glow-patrol.png" width="30%" alt="Two fireflies planning their path across a moonlit pond in Glow Patrol">
</p>

[Game research](docs/Couples-game-research.md) · [Two-phone test guide](docs/Together-testing.md) · [Room server](Together/server/README.md) · [Current screenshots](Screenshots/Together) · [Original pilot](docs/Pilot-testing.md) · [Snoodle design system](Design/Snoodle/README.md)

## Play together

Choose a game and tap **Share one phone** to play offline. Secret turns have a cover screen. The arcade gives each person their own controls on the same screen.

For **Use our own phones**, put both phones on the same trusted Wi-Fi. The host plays as Player A. With the iPhone app, the host can start a game directly. To try the 13 free activities in **two phone browsers** without installing the app, [start the Wi-Fi launcher on a Mac](Together/server/README.md#try-two-phones-with-a-mac). Player A scans the Mac code to reach the game library.

1. The host chooses a game, selects **Use our own phones** and taps **Create invite**. Allow local network access if asked.
2. Player B scans the QR code or opens the invitation link in a browser, then taps **Join game**. No account or second install is required.
3. Compare the four characters on both screens. The host taps **Let them in** when they match. Keep both screens open during play. If you’re using two browsers, leave the host tab open and consider a longer Auto-Lock setting on each phone.
4. Use the back arrow and **Pick another game** to stay connected. A guest can return in the original tab as long as the host keeps the room open and connected. If the tab is gone, the host can tap **Invite again** to bring the same partner back into the round, or **Continue on one phone**. Switching to one phone during a private Silly Five or Classic turn keeps the score and asks both people to make fresh picks for that card.

While the guest reconnects, the host can still see a secret brief, finish a ballot or pause a TV clock. The arcade and local video playback wait for both phones. **Invite again** keeps the original seat open until you tap **Create invite**. If the online host loses connection, the room server allows five minutes for the host to return. Closing the host app can end a game.

Nearby invitations use unencrypted HTTP and WebSockets on your local network. Use a network where you trust the other devices. Guest networks that block device-to-device traffic can prevent pairing. For different networks, add your own [HTTPS room server](Together/server/README.md) in **Settings → Two phones → Long-distance play**. The app ships with that field empty.

### Together

| Game | What you do |
| --- | --- |
| Our Place | Move around, hug, sulk, dance, dress alike, rearrange the room and raise a bunny. Take turns caring for it to earn double hearts and unlock hats. Open **Pet → Tricks** to teach it a duet. |
| Skyward Tails | Time your jumps on a springy rope, pull a falling partner to safety, collect hearts and board the balloon together. New visits rotate between Kite Trail, Bloom Path and Cloud Ride. Tap the course name to choose. |
| Picnic Crossing | Start on opposite sidewalks. Race through four streets, rescue a partner and meet on each picnic blanket. |
| Silly Five | Pick your own answer and predict theirs. Alternate ridiculous scenarios with votes and use the reveal to start a conversation. |
| Glow Patrol | Take turns moving two fireflies across 12 gardens. Buds open, leaves close and the two of you must meet. |
| Movie Night | Select your own copy of the same video on each phone to sync playback. Or use the countdown and clock to cue separate TVs. Each person controls their own external player. |

**Our Place → Pet → Tricks** starts with two moves. Each player picks a hop, twirl or kiss. As your bunny grows, copy each other’s moves in reverse. On two phones, **Bunny helps** can fill in on a partner’s turn. On one phone, the game cues the next player automatically.

**Our Place → Keepsakes** has six decorations to earn across games. Tap a locked one to suggest its game. On separate phones your partner can accept or stay in the room. The first keepsake you earn goes on the wall automatically. Either player can choose another one. The host can reset the room, pet and collection in Room options.

### Date night

**The Five-Minute Show** starts with **Bad Alibi**. Pick an excuse in secret and try to explain any mismatch. In **You Know the One**, use one, three or five words to prompt a shared memory. In **Exhibit A**, find a prop based on a secret brief. The opening joke comes back in the finale. There are 16 opening scenes and 96 possible outcomes. Play at your own pace, skip freely or start any act on its own. If you’re apart, start a call to trade clues and show your finds.

Three more games work as standalone dates. **Snack Run Undercover** turns the kitchen into a scavenger hunt. **Split Shift** gives you two halves of a diner order and swaps your jobs halfway through six tickets. **Date Draft** lets you each spend five tokens in secret. Only ideas you both backed appear at the reveal.

### Classics

| Date | Time | What happens |
| --- | --- | --- |
| Quick Show | 5 min | Play anywhere. Guess each other’s picks from 24 questions about everyday life. |
| Snack Run | 15 min | At home or in a shop, find a snack for each other. Nothing to buy. |
| Order for Me | 20 min | Use a real or imaginary menu and compare orders before spending anything. |
| Style Swap | 25 min | Put together two outfits from clothes at home. Explain what inspired each choice. |
| First Date Remix | 20 min | Rebuild a favourite date from memory and pick a detail to bring back. |

A correct guess earns one point. Double one guess each for a chance at two. A miss earns zero. Skipping before the reveal returns the double and draws a new question for the same players. A tie is a shared win. The four dates with a mission pause after question three. Both players vote in private and can earn a shared badge without changing the score.

The last three dates form a single pack. Tap any date to see a question and the mission for free. **Anniversary** is a separate experiment where one person writes up to six memory cards and can choose individual photos.

All five dates support two phones. The host needs access to a paid date. Only the current question goes to the guest. Rematches favour unseen questions. The offline, one-phone Classic flow also offers scorecards, sealed predictions and a silent 15-second recap with an externally edited clip. Anniversary stays on a single phone.

## Run on a Mac

Install Node.js 24.2 or newer and the locked dependencies once from the repository root.

```sh
(cd Together && npm ci)
```

Open [CalledIt.xcodeproj](CalledIt.xcodeproj) in Xcode with a Swift 6 toolchain. Select **CalledIt** and an iPhone running iOS 17 or newer. Press **⌘R**. For a physical phone, choose your development team under Signing & Capabilities. The build bundles the game client and illustrations into the app. No server runs during an iPhone build.

For a browser-only trial of the 13 free activities, run `cd Together && npm run package:relay`. Open `dist/Together.html` directly for offline play on one screen. For two phones, open **Play on Wi-Fi.command** inside `dist/CalledItRelay`. For two windows on this Mac, run `npm start` from Together and open http://127.0.0.1:7480/.

The scheme uses [a local StoreKit catalog](AppTests/Pilot.storekit) for development. The Canadian pilot prices are CA$3.99 for the pack and CA$9.99 for Anniversary. The app reads prices and verified entitlements from StoreKit. The products and working name still need release setup.

### Try checkout without a store account

For a simulator with no working local StoreKit session, generate the separate [preview project](QA/project.yml) using XcodeGen.

```sh
(cd QA && xcodegen generate)
open QA/PilotPreview.xcodeproj
```

Run **PilotPreview** on an iPhone simulator. This Debug-only app uses its own bundle ID and a visibly simulated checkout. Try Approve, Ask later, Interrupt or Cancel, then use Restore Purchases to resolve a pending request or refund the test purchases. The production target excludes the preview client. Test purchases never count toward demand.

### Verify changes

Run the standalone Swift and game tests from the repository root. Playwright needs Chromium and WebKit. The optional standalone server test uses OpenSSL to make a short-lived test certificate.

```sh
swift test --jobs 2
cd Together
npm run lint
npm test
npx playwright install chromium webkit
npm run test:browser
npm run test:relay
```

For hosted app tests, select **CalledIt** and press **⌘U** in Xcode. The suite includes real image rendering and a synthetic [trimmed movie](AppTests/Fixtures/Trimmed.mov) with hidden frames, sound and dummy location metadata. See the [test guide](docs/Pilot-testing.md) for the checks that need a real iPhone, a working StoreKit test session or two players.

Each CalledIt app build checks the [five embedded decks](QA/verify-decks.sh) against their bundled JSON sources. A missing or stale copy fails the build. The main Xcode project is checked in. Regenerate it with `xcodegen generate` after changing [project.yml](project.yml) or adding app and test files. The Swift package loads its own resources.

## Privacy

- The one-phone Classic checkpoint lasts up to 24 hours. Private choices, votes and player nicknames stay out of it. Closing mid-turn restarts that turn at the last committed score.
- The host saves the shared room, outfits, pet nickname and care progress, earned decorations, next garden and next climbing route. The guest can see and change the room while visiting. The room file stays on the host iPhone and is excluded from backups. Deleting the app or changing phones can lose it. Browser hosts use local storage.
- A live game sends player nicknames, controls, game state and locked choices to the host. The guest receives a view for their seat. A person with access to the host device, the local network in nearby mode, or the online relay can potentially read private choices. Share links only with your intended partner. The app has no public matchmaking.
- Movie Night uses the local file picker and plays each copy on its own phone. The iPhone host imports a temporary copy from Files under a random name. Changing or leaving the video removes the copy. The app clears leftover copies at the next launch after an interruption. Only duration, timing, reactions and controls travel between devices. No videos, filenames, streaming credentials or private Anniversary cards travel through the room.
- Scorecards omit names and answers. Both players approve a preview before the system share sheet opens. Nothing posts automatically.
- Memory cards stay in memory. Resuming a paused draft hides the answers. A sealed prediction keeps one predefined choice on the phone until it’s opened or discarded.
- The app has no camera or microphone capture. If the app closes while the couple films, Home can show a return link for up to 24 hours. The link stores only its expiry and grants no approvals. Both players approve filming before leaving the app, then watch the silent preview and approve sharing separately. The app deletes its copies. The original in Photos stays under the owner’s control.
- Optional pilot data starts off. Both players can opt in through Settings. A random ID links local events. Either player can erase the record. Exporting a report is a separate, manual action. There is no analytics server.

## Project layout

| Location | Contents |
| --- | --- |
| [App](App) | SwiftUI screens, privacy cover, local scorecard renderer and media preview |
| [Together](Together) | Shared game rules, illustrations, browser client, relay and cross-browser tests |
| [NearbyRoom](Sources/DateGame/Nearby) | The iPhone’s temporary Wi-Fi guest page and WebSocket connection |
| [Sources/DateGame](Sources/DateGame) | Game rules, recovery, commerce, consent and experiment state |
| [Decks](Sources/DateGame/Decks) | Five versioned JSON decks with 72 prompts |
| [Tests](Tests/DateGameTests) and [AppTests](AppTests) | Package tests and hosted iOS integration tests |
| [QA](QA) | Simulator checkout preview and a script to regenerate the synthetic video fixtures |
| [Artwork](Artwork) | Swift drawing sources for the hosts, covers, badges and app icon |

The app uses the checked-in artwork. Redraw it on macOS after changing the illustration sources.

```sh
mkdir -p .build
swiftc -O -whole-module-optimization Artwork/*.swift -o .build/print
.build/print
```
