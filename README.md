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

One iPhone, two players, six guesses. Pick an answer in secret, pass the phone and find out whether your partner called it. Quick Show and Snack Run work offline without an account.

<p>
  <img src="Screenshots/Pilot/01-home.png" width="30%" alt="The Quick Show and Snack Run game covers">
  <img src="Screenshots/Pilot/18-pass.png" width="30%" alt="The handoff asks Player A to take the phone without showing Player B’s choice">
  <img src="Screenshots/Pilot/04-scorecard.png" width="30%" alt="A tied scorecard waiting for Player A and Player B to approve sharing">
</p>

[Product requirements](docs/PRD.md) · [MVPs and features](docs/MVPs-and-features.md) · [Word guide](docs/Called-It-MVPs-and-Features.docx?raw=true) · [Pilot test guide](docs/Pilot-testing.md) · [Screenshots](Screenshots/Pilot)

## Pick a date

| Date | Time | What happens |
| --- | --- | --- |
| Quick Show | 5 min | Play anywhere. Guess each other’s picks from 24 questions about everyday life. |
| Snack Run | 15 min | At home or in a shop, find a snack for each other. Nothing to buy. |
| Order for Me | 20 min | Use a real or imaginary menu and compare orders before spending anything. |
| Style Swap | 25 min | Put together two outfits from clothes at home. Explain what inspired each choice. |
| First Date Remix | 20 min | Rebuild a favourite date from memory and pick a detail to bring back. |

A correct guess earns one point. Double one guess each for a chance at two. A miss earns zero. Skipping before the reveal returns the double and draws a new question for the same players. A tie is a shared win. The four dates with a mission pause after question three. Both players vote in private and can earn a shared badge without changing the score.

The last three dates form a single pack. Tap any date to see a question and the mission for free. **Anniversary** is a separate experiment where one person writes up to six memory cards and can choose individual photos.

After a game, play again, preview a scorecard, seal one prediction for the next date or try a silent 15-second recap with an externally edited clip. Each of these is optional.

## Run on a Mac

Open [CalledIt.xcodeproj](CalledIt.xcodeproj) in Xcode with a Swift 6 toolchain. Select **CalledIt** and an iPhone running iOS 17 or newer. Press **⌘R**. For a physical phone, choose your development team under Signing & Capabilities.

The scheme uses [a local StoreKit catalog](AppTests/Pilot.storekit) for development. The Canadian pilot prices are CA$3.99 for the pack and CA$9.99 for Anniversary. The app reads prices and verified entitlements from StoreKit. The products and working name still need release setup.

### Try checkout without a store account

For a simulator with no working local StoreKit session, generate the separate [preview project](QA/project.yml) using XcodeGen.

```sh
(cd QA && xcodegen generate)
open QA/PilotPreview.xcodeproj
```

Run **PilotPreview** on an iPhone simulator. This Debug-only app uses its own bundle ID and a visibly simulated checkout. Try Approve, Ask later, Interrupt or Cancel, then use Restore Purchases to resolve a pending request or refund the test purchases. The production target excludes the preview client. Test purchases never count toward demand.

### Verify changes

Run the standalone Swift tests from the repository root.

```sh
swift test --jobs 2
```

For hosted app tests, select **CalledIt** and press **⌘U** in Xcode. The suite includes real image rendering and a synthetic [trimmed movie](AppTests/Fixtures/Trimmed.mov) with hidden frames, sound and dummy location metadata. See the [test guide](docs/Pilot-testing.md) for the checks that need a real iPhone, a working StoreKit test session or two players.

Each CalledIt app build checks the [five embedded decks](QA/verify-decks.sh) against their bundled JSON sources. A missing or stale copy fails the build. The main Xcode project is checked in. Regenerate it with `xcodegen generate` after changing [project.yml](project.yml) or adding app and test files. The Swift package loads its own resources.

## Privacy

- The game saves the minimum needed to resume for up to 24 hours. Private choices, votes and nicknames stay out of the checkpoint. Closing mid-turn restarts that turn at the last committed score.
- Scorecards omit names and answers. Both players approve a preview before the system share sheet opens. Nothing posts automatically.
- Memory cards stay in memory. Resuming a paused draft hides the answers. A sealed prediction keeps one predefined choice on the phone until it’s opened or discarded.
- The app has no camera or microphone capture. If the app closes while the couple films, Home can show a return link for up to 24 hours. The link stores only its expiry and grants no approvals. Both players approve filming before leaving the app, then watch the silent preview and approve sharing separately. The app deletes its copies. The original in Photos stays under the owner’s control.
- Optional pilot data starts off. Both players can opt in through Settings. A random ID links local events. Either player can erase the record. Exporting a report is a separate, manual action. There is no analytics server.

## Project layout

| Location | Contents |
| --- | --- |
| [App](App) | SwiftUI screens, privacy cover, local scorecard renderer and media preview |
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
