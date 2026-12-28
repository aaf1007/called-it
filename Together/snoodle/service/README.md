# Snoodle apartment service

Two signed-in partners share one apartment across app launches. A single Node process owns a SQLite database and returns a separate view to each person. The iPhone app contains the interface and artwork. Use this service for permanent pairing, mail, keepsakes, widgets and games across networks. [Play nearby](../../../docs/Snoodle-testing.md#host-a-game-on-iphone) and the Mac playtest work independently.

## Develop on a Mac

Install Node 24.2 or later. From the repository root, run the following.

```sh
cd Together
npm ci
npm run setup:snoodle
npm run start:sandbox
```

The sandbox binds to `127.0.0.1:8787`. Use the Debug iPhone simulator build with the default settings, or open `http://127.0.0.1:8787/app` in two separate browser profiles. Use two different `@example.test` addresses. Passcodes appear on the test screen and no email goes out. Create an apartment, prepare a spare key and open the invitation in the other profile. The second person can also paste it into the app.

Stop the sandbox with Control-C. Its accounts and apartment survive in `Together/data/local-testing.sqlite` by default. Point `SNOODLE_DATA` at a new directory for an isolated test. Keep the sandbox on loopback. For disposable guests, use the [two-phone playtest](../../../docs/Snoodle-testing.md#play-on-two-phones-with-a-mac) instead.

## Configure a paired build

Choose one public hostname. For example, an app built with `SNOODLE_DOMAIN=play.example.org` should talk to a service with `SNOODLE_ORIGIN=https://play.example.org`. Replace the example with your own domain. The three app build settings for this configuration are

```text
SNOODLE_DOMAIN=play.example.org
SNOODLE_CAPABILITIES=Configuration/Online.entitlements
SNOODLE_REQUIRE_ONLINE=YES
```

Use the same app group in the app and its embedded extension. The default is `group.$(SNOODLE_BUNDLE).snoodle`. Configure signing for the app ID, widget extension, app group, associated domains and the sign-in capability in the selected entitlements. The [build check](../../../QA/configure-snoodle.mjs) validates the host and entitlements and writes the build's privacy manifest. It does not configure a signing team or provision a server.

Set service environment variables outside the checkout. The production command from `Together/` is `npm run start:snoodle`.

| Setting | Value |
| --- | --- |
| `SNOODLE_ORIGIN` | Public HTTPS origin with no trailing slash or path |
| `SNOODLE_APP_ID` | Signed app's full application identifier, including its prefix, for the association file |
| `SNOODLE_INSTALL` | Optional App Store or TestFlight HTTPS URL for people who open a link before installation |
| `SNOODLE_PORT` | Local port, default 8787 |
| `SNOODLE_DATA` | Private, persistent, writable directory for `snoodle.sqlite` and its journal files |

Enable at least one sign-in method. Email and Apple are separate identities. To return to the same apartment, use the same method and account.

* For email, supply `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD` and `SMTP_FROM`. Port 465 uses implicit TLS. Set `SMTP_PORT` for a different port with STARTTLS.
* For Apple, set `APPLE_BUNDLE_ID` to the app's bundle ID. Supply `APPLE_TEAM_ID`, `APPLE_KEY_ID` and `APPLE_PRIVATE_KEY_FILE` together. The last value points to the provider key on the server. Deletion asks for fresh authorization and revokes the grant. Live sign-in and revocation still need a provisioned device check.

Terminate HTTPS at a local reverse proxy. Forward to the process on `127.0.0.1`, preserve the public Host header and set `X-Forwarded-For` to the actual client IP at the trusted edge. The loopback service uses the last forwarded address for entry limits. Keep request bodies, authorization headers and invitation URLs out of logs. Serve the following endpoints without redirects or caching.

| Path | Check |
| --- | --- |
| `GET /.well-known/apple-app-site-association` | The app ID matches the signed build and the path matches `/invite` |
| `GET /invite` | Installation help appears without disclosing a name or note. The key is in the link fragment |
| `POST /v1/info` | A JSON request with an empty object returns the expected origin and enabled providers, with sandbox off |
| `POST /v1/*` | Forward JSON and authorization headers unchanged. The service checks the requesting account and seat |

## Verify a paired release

The Mac demo creates test identities. The default iPhone Release build supports local and nearby play. Neither checks that a real pair can sign in to the hosted service.

1. Use a signed build with `SNOODLE_REQUIRE_ONLINE=YES` on two iPhones. Check the service origin and enabled providers at `/v1/info`. Confirm that `sandbox` is false.
2. Sign in with two different test accounts on separate networks. For email, check delivery to both inboxes and that a used code cannot be replayed. For Apple, use the system sign-in sheet. Repeat for each enabled provider.
3. Create an apartment, leave a sealed welcome note and choose approval for the spare key. Open the link on the partner’s phone. Check that both phones show matching stickers before approval and that the note stays sealed until opened.
4. Open the note, send a heart and play a round. Quit both apps and reopen them. Sign out and back in using the same sign-in method on each phone. Check that the same apartment, note, heart and progress return.
5. In a staging environment, restart the service using the same data directory and repeat the return check. Use disposable accounts to verify unlinking, account deletion, widget clearing and Apple revocation when enabled.

## Data boundaries

* The service can read stored content. Protect the host, database and backups accordingly. The interface hides private answers, pending choices and sealed mail from the other player's view.
* Instant keys last 24 hours, approval keys seven days and recovery keys 30 minutes. A signed-in phone renews its 90-day session with use. Signing out other phones also ends their widget access.
* On unlink, each account retains its own work and the current versions of memories both partners chose to keep. A draft saved only on a phone is lost on sign-out. A partner-assisted return keeps the furnishings, pet and balance, starts new inboxes and date plans, and leaves the original archives with their original accounts.
* Account deletion requires fresh proof using the current sign-in method. Plan how backups expire and how to restore without reintroducing a deleted account. Test deletion, revocation, recovery and unlink with disposable accounts before inviting couples.

See [the test guide](../../../docs/Snoodle-testing.md) for the two-person checks. The older [date-night relay](../../server/README.md) hosts temporary games and has no access to this database.
