# Play Snoodle

The shortest path to a shared game is **Play on two phones.command**. For the whole experience on one Mac, including invitations and account recovery, choose **Play Snoodle.command**.

| What you have | Where to start | What stays |
| --- | --- | --- |
| One iPhone | Share one phone | A shared apartment on this device. Use covered handoffs for private turns |
| One iPhone running Snoodle and another phone with a browser | Play nearby | A temporary room for the 13 daily games. Closing it clears its progress |
| Two phones with browsers and a Mac | Play on two phones.command | A temporary demo apartment for Mia and Sam |
| One Mac | Play Snoodle.command | Two browsers inside one page, each with its own test identity |
| Two iPhones running an online build | Create an apartment and I have a spare key | A persistent apartment and individual archives on the configured service |

## Play on two phones with a Mac

1. Keep the two launchers and **Support** folder together. Install Node.js 24.2 or newer on the Mac. Neither phone needs Node or an app install.
2. Connect all three devices to the same trusted private Wi-Fi. This test uses unencrypted HTTP. Only use fictional names, notes and drawings. People with network access could see or alter the traffic.
3. Open **Play on two phones.command**. Read the warning in Terminal and type **yes** to start. A local page opens on the Mac with two QR codes. If the page does not open, use the address printed in Terminal on that Mac.
4. Scan **Mia** on one phone and **Sam** on the other. Check that the demo numbers match. Tap **Join as Mia** and **Join as Sam**. The two phones should now see the same apartment.
5. Keep the Mac awake with the lid open and leave both phone tabs open. A lost Join response can be retried in the same tab. If you both scanned Mia, open Sam’s code on the second phone.
6. Press Return in the launcher window to stop and erase the demo. It stops automatically after two hours. Close both browser tabs to discard local session data. A new launch creates a different apartment.

If the phones cannot reach the Mac, check whether the Mac firewall allows incoming connections for this process. Guest Wi-Fi may isolate devices. A VPN or active Ethernet connection can put the Mac on a different network. Compare the demo number on both phones with the one in Terminal before starting another session.

## Try both seats on one Mac

Open **Play Snoodle.command**. Paste the printed loopback address into a private window on the same Mac. Choose **Try Mia & Sam** to start with a hidden note. The sample has its own apartment. **My phones** returns to your separate test profiles.

To test onboarding, use the two addresses printed above the phones. In A, create an apartment, choose a sofa and hide a note. Choose **Ask me first**. Sign in with the on-screen code, finish the invitation and tap **Prepare invite**. Use the control above the phones to open the invitation in B. Sign in as B and request entry. A must approve before B can enter. No real email is sent.

Press Return in Terminal when done. This erases the in-memory database. Close the private window to clear the browser profiles.

## Host a game on iPhone

Choose **Play nearby** from the welcome screen or Play. Enter a nickname and choose **Create nearby room**. Keep the host app open and allow local network access if prompted. The second phone scans the QR code or opens the copied link in a browser, enters its own nickname and taps **Join room**. Compare both codes before tapping **Let them in**.

Both people can choose a game and invite the other to it. The iPhone runs the room, including both players’ game state. Keep both phones awake and use a trusted network and partner. The guest connection uses unencrypted HTTP and WebSockets. Neither phone signs in. Timed games keep counting down during interruptions. Hearts and stamps last until the room closes.

If a connection drops, keep the host app open and use **Try again** in the guest tab. After a refresh, choose **Rejoin room** in that tab.

If the guest closed the tab, wait for the host to show **Invite again**. **Keep waiting** leaves the old link active. **Create new code** replaces it and keeps the game in progress. Have the same partner scan the new QR code and compare the new codes before approving. The returning player can see that seat’s private turns and drafts. Start a new room to play with someone else.

**Original date-night games** opens the earlier library, with its own one-phone and two-phone setup. Its [test guide](Together-testing.md) and [optional relay](../Together/server/README.md) are separate.

## A two-person walkthrough

* **Home.** Save a private answer, prediction and quick game pick. A half-filled segment means you did your part. Pass the phone or wait for the other player. Only after both finish should the answers appear. Send a hug and confirm the shared balance stays the same.
* **Notes.** Make a hidden welcome note. Try a wrong spot before finding it. Reading alone leaves the sender's view unchanged. Send a heart back or exchange notes to complete the note moment. Each completed moment earns five shared hearts. Open the first chest for Daisy and try it on both partners in Closet.
* **Journey.** Follow the next stop, then change the preferred activity on Home. Each partner can choose a different order. Leave a reveal unseen or a chest unopened through the apartment's midnight. Both should remain accessible the next day.
* **Word Bloom.** Use separate phones or the two Mac seats. Choose **Play → All 13 games → Word Bloom**. Both tap ready within 30 seconds. The countdown leads to the same 90-second board. Tap or swipe across touching letters, including diagonals. A tile can appear once per path. Valid words of at least three letters save immediately, including valid shorter words on the way to a longer one.
* **Scoring.** Find a word on both screens and a different one on just one. Only your own words should appear before scoring. Shared words cancel. Each unique word scores its length. The sole player with the longest unique word earns five extra points. For example, [this round](../Screenshots/Snoodle/result.png) scores SPIRES and SPIRE against RED. Both found SIP. The final score is 16–3. Late delivery has a 1.5-second allowance for moves made before time ran out.
* **Doodle Together.** Start privately, pass the drawing and add a second color. For live drawing, accept the invitation on the other screen first. Undo should affect your own ink. Frame the result, start a fresh sheet and verify the other artist can still see the finished drawing.
* **Date Match.** Vote separately, open a mutual match and propose a future time. Counter on the other phone, then accept. Each partner gets a different private mission. It stays available for 12 hours after the start. Repeat the idea later and check the original souvenir remains.
* **Apartment.** Preview a decoration and cancel. Preview it on both screens and buy it together. Check for one charge. Teach Clover to Hop and finish the high five from the other person's Home. Complete four different games for Clover’s weekly crown.
* **Private records.** With disposable accounts, keep one memory on both phones and another on only one. Review the list before unlinking. Each archive should retain only that person’s own creations and the mutual choice. Account deletion is permanent. Use separate disposable accounts for that check.

## Build from source

Use a Mac with Xcode and a Swift 6 toolchain. The deployment target is iOS 17. From the extracted source root, prepare the Node dependencies and build the two launchers.

```sh
cd Together
npm ci
npm run setup:snoodle
npm run package:playtest
open dist/Snoodle
```

For iOS, open `CalledIt.xcodeproj` in the source root and choose the **CalledIt** scheme. The built app is named Snoodle. The Debug simulator uses the [local sandbox](../Together/snoodle/service/README.md#develop-on-a-mac) for accounts. Run `npm run start:sandbox` in `Together` when testing that mode. Local play and nearby games do not need that process. A signed online build needs a domain and provisioning. The default Release configuration omits the account service.

To install the separate simulator build, unzip it on the Mac and drag **CalledIt.app** onto a compatible running iPhone Simulator. It uses a test bundle identifier. The simulator build cannot be installed on a physical iPhone.

## Repeat the checks

Run these from the source root after installing dependencies. For native app and widget tests, also run **Product → Test** with the CalledIt scheme in Xcode.

```sh
swift test
node --test QA/configure-snoodle.test.mjs
cd Together
npm run lint
npm test
npx playwright install chromium webkit
npm run test:browser:snoodle
npm run test:playtest
npm run test:browser
npm run test:relay
```

The browser tests use isolated local profiles and test services. The Wi-Fi smoke tests use loopback and decoded QR images. Before distribution, repeat the camera scan and reconnect on two devices, test the router and Mac firewall, lock and unlock both phones, verify widget refresh, and check provider sign-in, deletion, app links and recovery on a provisioned build.

### Test a simulator room with a WebKit guest

Open **Play nearby** on the iPhone Simulator, create a room and save a screenshot of the QR code in a private temporary folder. From `Together`, use the path of the screenshot for `SNOODLE_HOST_QR`.

```sh
SNOODLE_HOST_QR=/path/to/first.png node --test snoodle/nearby/device.test.mjs
```

Compare the code printed in Terminal with the one on the simulator. Approve the matching guest and follow the prompts for Word Bloom. The test saves a word, reloads the guest and checks the score. Close the room for both players to finish.

For lost-tab recovery, create a new room and replace the first screenshot. Use an unused path for the second screenshot.

```sh
SNOODLE_HOST_QR=/path/to/first.png SNOODLE_REISSUED_QR=/path/to/second.png \
  node --test snoodle/nearby/device.test.mjs
```

Approve the guest after comparing codes and open Plot Twist on the host. The guest writes a private draft, reloads and closes its tab. Choose **Invite again** and **Create new code**, then save the new QR screenshot at the second path. Compare codes again before approving. The replacement tab must recover the draft and seal it. Close the room for both players, then delete the two screenshots and any transcript containing a code. Each run exercises one scenario and skips the other.
