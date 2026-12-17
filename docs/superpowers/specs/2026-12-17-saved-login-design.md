# Saved login (native Android) - design

Fork: Kellphy/jitsi-meet, branch `saved-login`, based on tag `mobile-app-26.5.0`.

## Intent

Personal build of the Jitsi Meet Android app for servers that require a username/password sign-in.
The owner signs in once; after that, Join connects automatically and the sign-in popup never appears again.
The saved login can be forgotten from Settings.

## Goals

- After the first successful sign-in on a server, save `user@domain` + password for that server.
- On later joins to that server, sign in automatically with the saved login instead of showing the popup.
  Covers both server cases:
  - connection-level auth (the XMPP domain requires a password: `CONNECTION_FAILED` / `PASSWORD_REQUIRED`);
  - conference-level auth (secure domain / "waiting for host": `CONFERENCE_FAILED` / `AUTHENTICATION_REQUIRED`,
    which normally shows the WaitForOwner dialog then the LoginDialog).
- Settings gets a "Saved login" section showing the saved server + username, with a "Forget saved login" button
  (confirmation alert).
- `android:allowBackup="false"` so the saved login never leaves the phone through Android backup.

## Non-goals

- No change to web behaviour.
- No room (lock) passwords.
- No upstream contribution.
- No token/JWT flows (when token auth is enabled or a JWT is present, existing behaviour is kept).

## Anti-goals

- No new npm or Gradle dependency.
- Never send a saved login to a different server.
- Never loop: a saved login that fails is tried once, then deleted, and the normal popup is shown.

## Constraints

- Storage: the existing persisted Redux storage (PersistenceRegistry -> AsyncStorage, app-private, unencrypted).
  Accepted by the owner together with `allowBackup="false"`.
- Built as an arm64-v8a, LIBRE_BUILD (no Google services) release APK, signed by the owner with
  `<path-to-your-keystore>.jks` in their own terminal (the password is never available to the build agent).

## Approaches considered

1. **Source change in a fork (chosen).** Small, readable, re-appliable to later release tags.
2. Patch the published APK's JS bundle and manifest. Rejected: brittle, minified, manual for every release.
3. Android autofill hints only (password manager fills the popup). Rejected by owner: the popup would still appear.

## Design

- New feature folder `react/features/saved-login/`:
  - `reducer.ts`: persisted subtree `features/saved-login` = `{ logins: { [serverKey]: { jid, password } } }`,
    actions to save / forget one server / forget all.
  - `functions.ts`: `getServerKey(state)` (host of `features/base/connection` `locationURL`),
    `getSavedLogin(state)`.
  - Unit tests (Vitest) for the reducer, persistence filter and selectors.
- Capture: `LoginDialog._onLogin` records the submitted `{ jid, password }` as a pending login (not persisted).
- Save: on `CONNECTION_ESTABLISHED` (connection path) or `UPGRADE_ROLE_FINISHED` with no error and
  `progress === 1` (conference path), move the pending login into the saved logins for the current server.
- Auto-use (native only, guarded so web is unchanged):
  - connection path: on the first `PASSWORD_REQUIRED` (no `error.credentials`), if a saved login exists for the
    server and it was not already tried, dispatch `connect(jid, password)` instead of opening the popup;
  - conference path: on `AUTHENTICATION_REQUIRED`, dispatch `authenticateAndUpgradeRole(jid, password, conference)`
    instead of waiting for the owner.
  - Failure of an auto attempt (`PASSWORD_REQUIRED` with credentials equal to the saved ones, or
    `UPGRADE_ROLE_FINISHED` with an error): forget that server's saved login and open the normal popup.
- Settings: `SavedLoginSection` in the native SettingsView (between Advanced and Links), new `settingsView.*`
  translation keys in `lang/main.json`.
- Manifests: `allowBackup="false"` in `android/app` and `android/sdk`.

## Left to the builder

Exact hook placement inside the authentication middleware, the "already tried" flag lifetime
(reset on `SET_ROOM` / `CANCEL_LOGIN` / success), and section styling (reuse existing FormSection / Button).
