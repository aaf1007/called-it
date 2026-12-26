# Called It

A two-player guessing game for a date. Pick an answer in secret, pass the iPhone and see whether your partner called it. Both free dates work offline on one phone.

<p>
  <img src="Screenshots/Illustrated/01-home.png" width="30%" alt="Two illustrated covers for Quick Show and Snack Run">
  <img src="Screenshots/Illustrated/05-handoff.png" width="30%" alt="The handoff asks Alex to take the phone without showing Sam’s choice">
  <img src="Screenshots/Illustrated/10-snack-hunt.png" width="30%" alt="A shared snack hunt with three steps and a no-spend option">
</p>

[Product requirements](docs/PRD.md) · [MVPs and features](docs/MVPs-and-features.md) · [Download the Word guide](docs/Called-It-MVPs-and-Features.docx?raw=true) · [Full screenshot sequence](Screenshots/Illustrated)

## Play the prototype

- **Quick Show** takes about five minutes anywhere. Take turns guessing across six questions drawn from 24 prompts.
- **Snack Run** takes about fifteen minutes at home or in a store. After three questions, find a snack for each other or skip ahead. Two hits earn a shared badge. Finish with three more questions.

Only the guesser scores. A match earns one point. You can each double one guess for two points. A miss earns zero. Skip before revealing to keep your double and draw another question. A tie is a shared win.

## Run locally

1. On a Mac with Xcode and a Swift 6 toolchain, open [CalledIt.xcodeproj](CalledIt.xcodeproj).
2. Select the **CalledIt** scheme and an iPhone simulator running iOS 17 or later.
3. Press **⌘R**. For a physical iPhone, select your development team under Signing & Capabilities.

The Xcode project is checked in. After changing [project.yml](project.yml), regenerate it with `xcodegen generate`.

Run the game-engine tests from the repository root.

```sh
swift test
```

## Project layout

| Location | Contents |
| --- | --- |
| [App](App) | SwiftUI screens, shared-phone handoffs, local recovery and the asset catalog |
| [Sources/DateGame](Sources/DateGame) | Deterministic game rules, scoring and resumable state |
| [Decks](Sources/DateGame/Decks) | Bundled, versioned Quick Show and Snack Run content |
| [Tests](Tests/DateGameTests) | Scoring, skips, private state, mission and recovery tests |
| [Artwork](Artwork) | Original Swift drawing sources for the hosts, covers, badges and app icon |

The app uses the checked-in art. To redraw it on macOS after editing the illustration sources, run the following commands from the repository root.

```sh
mkdir -p .build
swiftc -O -whole-module-optimization Artwork/*.swift -o .build/print
.build/print
```

## Privacy and pilot status

The app saves enough state to resume an unfinished game for up to 24 hours. Private choices, votes and nicknames stay in memory. Closing during a private turn restarts that turn from the last committed score.

The prototype has no accounts, backend, analytics, camera access, sharing or checkout. Simulator checks are complete for both free modes. Physical-device and couples testing are still ahead. Called It is a working title.
