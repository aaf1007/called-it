# Snoodle design system

[Open the interactive guide](index.html) · [Play the approved prototype](References/Approved/Snoodle.html) · [Browse the screen references](References/Approved) · [Read the design lessons](Guide/inspiration.json)

[Pairing and private archives](Proposals/Spare-key.md) · [Five feature designs and first build plan](Proposals/README.md)

**A shared apartment with one small thing to do together.** Show the pair first. Offer a question, a note and a short game. Make the next step obvious, then let the partners enjoy each other’s answers.

The seven approved screens and the two-person prototype are the visual baseline. The guide is a working component example. Both use sample data. They run offline, without sending a message, creating a real room or changing the installed app.

<p>
  <img src="References/Approved/Home.png" width="30%" alt="Home with the pair in their apartment and a daily question">
  <img src="References/Approved/Pick.png" width="30%" alt="A private choice between four destinations">
  <img src="References/Approved/Reveal.png" width="30%" alt="Both choices revealed with a reward">
</p>

## What stays consistent

- **Home** combines a full-width apartment with a clean white sheet. Feature one moment based on what the player likes and what still needs a response. Show two alternatives. A partner’s name and a verb explain why an activity is ready.
- **Journey** maps the same activities to stops on a single trail. Completing a moment in either place updates both views. Use a ring for the current stop, a check for a completed one and a lock plus a reason for the chest.
- **Play** goes straight to a shared activity. During a turn, put one question, one character and one decision on screen. Keep the exit and step count visible. Bring both characters back for the reveal.
- **Notes** uses illustrated folders with labels and counts. Keep the note itself inside. Show who wrote it, who it is for and what happens when the recipient taps the heart.
- **Closet** shows the selected partner, a large preview and a three-column collection. Distinguish “Owned”, “Wearing” and the price in words or numerals. Trying something on should be reversible.
- **Streak** celebrates participation. Show the week, the shared balance and one next action. Avoid guilt when one person is away.

The prototype awards five shared hearts per completed moment. The first advances the streak and the third unlocks a chest. The first chest gives both partners a Daisy. Treat amounts, timing and prices as examples while designing each feature.

## Visual rules

| Element | Default | Use |
| --- | --- | --- |
| Wordmark | Fredoka 35, weight 656, tracking −1.15 | Lowercase **snoodle**, warm orange, clear space on the cream wall |
| Title | Fredoka 28, weight 630 | One clear destination or question |
| Prompt | Nunito 22.5, weight 920 | Prefer two short lines. Allow growth with larger text |
| Body and labels | Nunito 17 / 14.5, weights 800 / 750 | Plain sentences, concrete names, sentence case |
| Primary action | Nunito 16, weight 955, tracking 0.78 | One short uppercase verb phrase per decision |
| Composition | 390 × 844 baseline, 20 side insets | 320-high Home scene, sheet starts at 292, corner radius 30 |
| Featured card | 16 inset, 23 radius, 2 border, 3 lower edge | One illustration, one prompt and one full-width action |
| Activity row | 77 minimum height, 21 radius, 50 tile, 37 icon | Name, status and chevron or check |
| Action | 50 minimum height, 46 in cards, 15 radius | Solid 5-unit lower edge. Press down 4 over 100 ms |
| Choice | Two columns, 135 minimum height, 22 radius | Image plus label. Mark selection with a check and a border |
| Progress | 11 high, 4 gap | Count shared moments separately from steps in a private turn |

Measurements are points on iOS and CSS pixels at the default web text size. The reference PNGs include a decorative six-point device frame. Omit that frame in the app. Honor safe areas, allow content to scroll above navigation and grow controls with text. At large sizes, reduce decorative art before truncating names or actions. Use a minimum 44 × 44 interaction area.

### Color means something

| Activity | Icon | Surface | Action | Strong action | Example |
| --- | --- | --- | --- | --- | --- |
| Question | Speech bubbles | #E2F4FF | #149FF3 | #08679D | Mia answered · Answer |
| Note | Envelope | #FFF1D6 | #FF9042 | #A3440E | A note from Mia · Read note |
| Game | Gamepad | #EEE9FF | #8F70F6 | #6642BE | Mia made a pick · Play now |
| Done | Star | #E0F8E9 | #28BA79 | #10734B | All 3 complete · Open your chest |

Use ink for readable content. Reserve pink hearts for shared affection and the orange flame for streaks. Keep color paired with a label or symbol. Use the paired surface, edge, action, lower edge and caption values in [tokens.json](tokens.json).

**Contrast decision.** White labels on the original fills measure 2.25–3.61 to 1. The original set stays available for visual comparisons. Prefer the strong actions and captions for production small text. The strong pairings meet our 4.5 to 1 target in the automated checks. The guide’s High contrast switch changes the specimens, leaving the archived images untouched. The web and SwiftUI components respond to increased system contrast.

### Characters and motion

Draw the cream dog with floppy brown ears, the ginger cat with triangular ears and a striped forehead. Keep the broad cheeks, simple dark eyes, warm blush and shared pink heart readable at icon size. Use solid color shapes, restrained highlights and one lower shadow. Keep expression changes legible without motion.

Use the pair at home, one character while choosing, and the happy pose on a reveal. Keep the pose and heart visible above the sheet. Leave the upper corners of scenes calm for navigation and balances. Use one focal gesture at a time. The prototype demonstrates a small idle bob over 2.4 seconds, a 360 ms heart pulse and a 370 ms entrance on reveal. With reduced motion, keep the final pose, text, checks and progress visible without moving them.

[Art](Art) contains 43 individual SVGs. Use the files as images so scene identifiers stay local. [artwork.mjs](artwork.mjs) holds the editable vector paths. The public guide pairs [nine design lessons](Guide/inspiration.json) with Snoodle artwork. The original reference photos stay in the local-only `References/Inspiration/` folder. Keep them out of the app bundle and public marketing materials.

## Interaction states

| State | What both people need |
| --- | --- |
| Ready | A clear verb and a reason to take a turn. A different activity remains available. |
| Selected | Keep the selection visible and editable. Enable Next only after a choice. Clear selection when switching from own pick to prediction. |
| Waiting | “Waiting for Mia” and “See my turn”. Never disclose an answer or prediction before both people finish. |
| Revealed | Name each person and their choice. Celebrate participating even when the guesses differ. Credit the shared reward once. |
| Disconnected | Keep private content covered on the affected phone. Explain what was saved and provide a way to return. |
| Complete | Confirm what changed and where to find it. A repeated tap cannot spend or earn the same reward twice. |

The guide demonstrates the common path with a simulated partner. Open the prototype to compare both people’s views, choose which activity comes first, change outfits and advance a day. Waiting, reconnect and persistence still need real two-device checks during app implementation.

## Use the kit

**Web.** Load [tokens.css](Web/tokens.css) before [components.css](Web/components.css). Keep the Fonts directory next to the stylesheets. Scope components with `.sn`. Add `.sn-contrast` to force the stronger palette. See [guide.js](Guide/guide.js) for working markup and state changes.

```html
<section class="sn sn-contrast">
  <div class="sn-card" data-kind="question">
    <div class="sn-card-head">
      <div>
        <p class="sn-caption">Mia answered</p>
        <h2 class="sn-prompt">Where should we sneak off to?</h2>
      </div>
      <img src="Art/question.svg" alt="">
    </div>
    <button type="button" class="sn-button">Answer</button>
  </div>
</section>
```

**SwiftUI.** The local [SnoodleUI package](Package.swift) targets iOS 17 and macOS 14. It includes the variable fonts, color and type values, button style, progress indicator and activity card. It is independent of the current Xcode project. Pass artwork from the consuming app’s asset catalog. SwiftUI uses native font line metrics. The exact reference line-height ratios are exposed on each style.

```swift
import SnoodleUI
import SwiftUI

struct DailyQuestion: View {
    let openQuestion: () -> Void

    var body: some View {
        VStack(spacing: Snoodle.Space.regular) {
            SnoodleProgress(completed: 1, label: "Today’s mix")
            SnoodleActivityCard(
                .question, caption: "Mia answered",
                title: "Where should we sneak off to?", button: "Answer",
                perform: openQuestion
            ) {
                Image("question").resizable().scaledToFit()
            }
        }
    }
}
```

Both font formats are Latin variable faces. Check glyph coverage and fallback fonts when adding languages. License texts for [Fredoka](Web/Fonts/fredoka-LICENSE.txt), [Nunito](Web/Fonts/nunito-LICENSE.txt) and the [prototype’s Lucide utility icons](References/Lucide-LICENSE.txt) are included.

## Keep the system aligned

Run these commands in this directory. Opening the guide itself requires no installation or server.

```sh
node build.mjs
node build.mjs --check
node build.mjs --standalone --out=../../Exports/Snoodle
node check.mjs ../../Exports/Snoodle/Snoodle-Design-System.html
node Proposals/check-unlink.cjs
swift test --scratch-path ../../.build/snoodle-ui
```

Edit [tokens.json](tokens.json), [artwork.mjs](artwork.mjs), the guide’s source files or [components.css](Web/components.css). The build writes the web and Swift tokens, SVGs and guide data. The reference checksums stay fixed. The optional browser checks use Playwright with Chromium and WebKit from the workspace’s Together dependencies or a local installation. The Swift package has no third-party code dependencies.

When approving a new screen, save the reference separately, document its states and check it beside Home, Pick and Reveal. Keep the original baseline intact. If the local reference folder is present, the standalone HTML embeds its photos for private comparison. Build from a clean checkout for a shareable guide.
