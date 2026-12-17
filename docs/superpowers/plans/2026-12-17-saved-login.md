# Saved Login (native Android) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After one successful username/password sign-in on a server, the Android app saves the login and signs in automatically on later joins; the login can be forgotten in Settings.

**Architecture:** A new `react/features/saved-login` feature holds a persisted map of logins per server host plus non-persisted runtime state (pending login, auto-login flag). The authentication middleware asks a platform hook (`authentication/autoLogin.native.ts`, web stub returns false) whether to auto-login before it opens the LoginDialog or the WaitForOwnerDialog. A saved-login middleware commits/forgets logins on success/failure actions.

**Tech Stack:** React Native 0.85, Redux registries (ReducerRegistry, MiddlewareRegistry, PersistenceRegistry), TypeScript, Vitest, Gradle 8.14 / AGP 8.6 / NDK 27.1.12297006 / JDK 17.

**Spec:** `docs/superpowers/specs/2026-12-17-saved-login-design.md`

## Global Constraints

- No new npm or Gradle dependency.
- Web behaviour unchanged: web resolves `autoLogin.web.ts` (always false); saved-login reducer/middleware are imported only from `app/*.native.ts`.
- A saved login is only used for the server host it was saved for (`locationURL.host`, lower-cased).
- A failed saved login is tried once, then forgotten, and the normal LoginDialog opens.
- No auto-login when a JWT is present (`state['features/base/jwt'].jwt`).
- Only `logins` is persisted; `pending` and `autoLoginServer` never reach storage.
- `android:allowBackup="false"` in `android/app/src/main/AndroidManifest.xml` and `android/sdk/src/main/AndroidManifest.xml`.
- Commits: Conventional Commits with mandatory scope (e.g. `feat(saved-login): ...`). `npm run lint:ci` and `npm run tsc:ci` must pass with 0 warnings.
- Release APK: `LIBRE_BUILD=true`, `arm64-v8a` only, unsigned; the owner signs it with `B:\ZETC\TXT\Secrets\Qudo-Android-SignKey\qudo-jitsi-meet.jks` (alias `qudo`) in their own terminal.

## Review Focus

- Password changed on the server: auto attempt fails once -> saved login forgotten -> LoginDialog shown (no loop). Pinned by `getAutoLoginDecision` 'give-up' test (Task 2) and the UPGRADE_ROLE_FINISHED error branch (Task 3).
- Joining a different server: no saved login is sent. Pinned by `getSavedLogin` host-mismatch test (Task 2).
- Conference path repeats AUTHENTICATION_REQUIRED every 5 s while waiting: must not start a second attempt. Pinned by the 'wait' decision test (Task 2).
- JWT/token joins: never auto-login. Pinned by the jwt 'none' test (Task 2).
- Persistence leak: pending password / runtime flag must not be stored. Pinned by the PersistenceRegistry filter test (Task 1).

---

### Task 1: saved-login state (action types, actions, reducer, persistence)

**Files:**
- Create: `react/features/saved-login/actionTypes.ts`, `react/features/saved-login/actions.ts`, `react/features/saved-login/reducer.ts`
- Modify: `react/features/app/reducers.native.ts` (add `import '../saved-login/reducer';`), `react/features/app/types.ts` (add `'features/saved-login': ISavedLoginState;` + import)
- Test: `react/features/saved-login/reducer.test.ts`

**Interfaces:**
- Produces (reducer.ts):
  - `type AutoLoginMode = 'connection' | 'conference'`
  - `interface ISavedLogin { jid: string; password: string; }`
  - `interface IPendingLogin extends ISavedLogin { mode: AutoLoginMode; }`
  - `interface ISavedLoginState { autoLoginServer?: string; logins: { [serverKey: string]: ISavedLogin; }; pending?: IPendingLogin; }`
  - `const DEFAULT_STATE: ISavedLoginState = { logins: {} }`
  - Store name `'features/saved-login'`; `PersistenceRegistry.register('features/saved-login', { logins: true }, DEFAULT_STATE)`
- Produces (actionTypes.ts): `SET_PENDING_LOGIN`, `CLEAR_PENDING_LOGIN`, `SAVE_LOGIN`, `FORGET_SAVED_LOGIN`, `SET_AUTO_LOGIN_SERVER` (string constants equal to their names)
- Produces (actions.ts):
  - `setPendingLogin(pending: IPendingLogin)`, `clearPendingLogin()`
  - `saveLogin(serverKey: string, login: ISavedLogin)` (also clears `pending`)
  - `forgetSavedLogin(serverKey: string)`
  - `setAutoLoginServer(serverKey?: string)`

- [ ] **Step 1: Write the failing test** `reducer.test.ts` (`// @vitest-environment happy-dom`, pattern of `base/known-domains/reducer.test.ts`, reducer from `ReducerRegistry._elements['features/saved-login']`):
  - `is registered` -> defined.
  - `returns default state` -> `{ logins: {} }`.
  - `saveLogin stores per server and clears pending`: state `{ logins: {}, pending: { jid: 'a@x', password: 'p', mode: 'connection' } }` + `saveLogin('meet.example.com', { jid: 'a@x', password: 'p' })` -> `{ logins: { 'meet.example.com': { jid: 'a@x', password: 'p' } } }` with `pending` undefined.
  - `forgetSavedLogin removes only that server`: two servers in, one removed.
  - `setAutoLoginServer sets and clears`.
  - `handles null persisted logins`: `reducer({ logins: null } as any, saveLogin('h', ...))` keeps working.
  - `persists only logins`: `PersistenceRegistry._getFilteredState({ 'features/saved-login': { logins: { h: { jid: 'a', password: 'p' } }, pending: { jid: 'b', password: 'q', mode: 'connection' }, autoLoginServer: 'h' } })['features/saved-login']` equals `{ logins: { h: { jid: 'a', password: 'p' } } }`.
- [ ] **Step 2: Run** `npx vitest run react/features/saved-login/reducer.test.ts` -> FAIL (module not found).
- [ ] **Step 3: Implement** actionTypes, actions, reducer (`ReducerRegistry.register<ISavedLoginState>`; treat non-object `logins` as `{}`); register imports in `app/reducers.native.ts` and the state type in `app/types.ts`.
- [ ] **Step 4: Run** the same test -> PASS.
- [ ] **Step 5: Commit** `feat(saved-login): add persisted saved-login state`

### Task 2: selectors and auto-login decision

**Files:**
- Create: `react/features/saved-login/functions.ts`
- Test: `react/features/saved-login/functions.test.ts`

**Interfaces:**
- Consumes: Task 1 types.
- Produces:
  - `getServerKey(state: IReduxState): string | undefined` -> `state['features/base/connection'].locationURL?.host.toLowerCase()`
  - `getSavedLogin(state: IReduxState): ISavedLogin | undefined` -> login for `getServerKey(state)`
  - `type AutoLoginDecision = 'none' | 'attempt' | 'wait' | 'give-up'`
  - `getAutoLoginDecision(state: IReduxState, mode: AutoLoginMode): AutoLoginDecision`:
    - `'none'` if a JWT is present, no server key, or no saved login;
    - `autoLoginServer === serverKey`: `'give-up'` for `connection`, `'wait'` for `conference`;
    - otherwise `'attempt'`.
- Keep this file free of `react-native` imports (Vitest resolves `.web.*`/plain files only).

- [ ] **Step 1: Write the failing tests** using minimal state objects cast to `IReduxState` (`locationURL: new URL('https://Meet.Example.com/room')`):
  - `getServerKey` -> `'meet.example.com'`; undefined when `locationURL` missing.
  - `getSavedLogin` returns the saved login for `meet.example.com`; returns undefined when only `other.example.com` is saved.
  - decision `'none'` with jwt `'x'`; `'none'` with no saved login; `'attempt'` (both modes) when saved and `autoLoginServer` undefined; `'give-up'` for connection and `'wait'` for conference when `autoLoginServer === 'meet.example.com'`; `'attempt'` when `autoLoginServer` is a different host.
- [ ] **Step 2: Run** `npx vitest run react/features/saved-login/functions.test.ts` -> FAIL.
- [ ] **Step 3: Implement** `functions.ts`.
- [ ] **Step 4: Run** -> PASS.
- [ ] **Step 5: Commit** `feat(saved-login): add saved-login selectors and auto-login decision`

### Task 3: wire auto-login into sign-in (native only)

**Files:**
- Create: `react/features/authentication/autoLogin.native.ts`, `react/features/authentication/autoLogin.web.ts`, `react/features/saved-login/middleware.ts`
- Modify: `react/features/authentication/middleware.any.ts`, `react/features/authentication/components/native/LoginDialog.tsx`, `react/features/app/middlewares.native.ts` (add `import '../saved-login/middleware';`)

**Interfaces:**
- Consumes: Tasks 1-2.
- Produces (both autoLogin files, same signatures):
  - `tryAutoLogin(store: IStore, mode: AutoLoginMode, conference?: IJitsiConference): boolean` - native: switch on `getAutoLoginDecision`:
    - `'attempt'`: `setAutoLoginServer(key)`, then `connect(jid, password)` (from `base/connection/actions.native`) for connection, or `authenticateAndUpgradeRole(jid, password, conference)` for conference; return true;
    - `'wait'`: return true;
    - `'give-up'`: `forgetSavedLogin(key)`, `setAutoLoginServer(undefined)`, return false;
    - `'none'`: return false.
    - web: return false.
  - `isAutoLoginInProgress(state: IReduxState): boolean` - native: `Boolean(state['features/saved-login']?.autoLoginServer)`; web: false.

- [ ] **Step 1: middleware.any.ts hooks** (import `{ isAutoLoginInProgress, tryAutoLogin } from './autoLogin'`):
  - `_handleLogin`: replace `dispatch(openLoginDialog())` in the `!isTokenAuthEnabled(state)` branch with `tryAutoLogin(store, 'connection') || dispatch(openLoginDialog())`; change the signature from `_handleLogin({ dispatch, getState }: IStore)` to `_handleLogin(store: IStore)` and destructure inside, so the whole store can be passed on.
  - `CONFERENCE_FAILED` AUTHENTICATION_REQUIRED + recoverable: before `waitForOwner()`, call `tryAutoLogin(store, 'conference', action.conference)` (keep dispatching `waitForOwner()` - its 5 s `checkIfCanJoin` loop is what joins).
  - `WAIT_FOR_OWNER`: open WaitForOwnerDialog only if `!isDialogOpen(store, LoginDialog) && !isAutoLoginInProgress(store.getState())`.
- [ ] **Step 2: LoginDialog._onLogin**: before dispatching, `dispatch(setPendingLogin({ jid, password, mode: conference ? 'conference' : 'connection' }))`.
- [ ] **Step 3: saved-login/middleware.ts** (`MiddlewareRegistry.register`, act after `next(action)`):
  - `CONNECTION_ESTABLISHED`: if `pending?.mode === 'connection'` and a server key -> `saveLogin(key, { jid, password })`; clear `autoLoginServer`.
  - `UPGRADE_ROLE_FINISHED` `!error && progress === 1`: if `pending?.mode === 'conference'` -> `saveLogin`; if `autoLoginServer` -> `checkIfCanJoin()` (from `base/conference/actions`) for an immediate join.
  - `UPGRADE_ROLE_FINISHED` with `error`: `clearPendingLogin()`; if `autoLoginServer` -> `forgetSavedLogin(key)`, `setAutoLoginServer(undefined)`, `openLoginDialog()`.
  - `CONNECTION_FAILED` with `error.credentials` (a typed login was rejected): `clearPendingLogin()`.
  - `CANCEL_LOGIN`: `clearPendingLogin()`.
  - `SET_ROOM`, `CONFERENCE_JOINED`: `setAutoLoginServer(undefined)`.
- [ ] **Step 4: Verify** `npm run tsc:ci` -> 0 errors; `npm run lint:ci` -> 0 warnings; `npm run test:unit` -> all pass (web resolves `autoLogin.web.ts`).
- [ ] **Step 5: Commit** `feat(saved-login): sign in automatically with the saved login`

### Task 4: Settings section, translations, no backups

**Files:**
- Create: `react/features/settings/components/native/SavedLoginSection.tsx`
- Modify: `react/features/settings/components/native/SettingsView.tsx` (Divider + `<SavedLoginSection />` between `AdvancedSection` and `LinksSection`), `lang/main.json` (`settingsView`), both `AndroidManifest.xml` files.

**Interfaces:**
- Consumes: `forgetSavedLogin(serverKey)` (Task 1), `state['features/saved-login'].logins`.

- [ ] **Step 1: Translations** in `settingsView`, alphabetical (run `npm run lang-sort` after):
  - `"forgetSavedLogin": "Forget saved login"`
  - `"forgetSavedLoginConfirm": "Forget the saved login for {{server}}? You will be asked to sign in on the next join."`
  - `"savedLogin": "Saved login"`
  - `"savedLoginNone": "No saved login. Sign in once on a server to save it."`
- [ ] **Step 2: SavedLoginSection**: `FormSection label = 'settingsView.savedLogin'`; for each `[server, { jid }]` a row with text `server` and `jid` (never the password) and a `Button` `type = BUTTON_TYPES.DESTRUCTIVE`, `labelKey = 'settingsView.forgetSavedLogin'`, which shows `Alert.alert(t('settingsView.alertTitle'), t('settingsView.forgetSavedLoginConfirm', { server }), [ OK -> dispatch(forgetSavedLogin(server)), Cancel ])` (same pattern as `AdvancedSection`); empty state shows `settingsView.savedLoginNone`.
- [ ] **Step 3: Manifests**: `android:allowBackup="true"` -> `"false"` in `android/app/src/main/AndroidManifest.xml` and `android/sdk/src/main/AndroidManifest.xml`.
- [ ] **Step 4: Verify** `npm run lint:lang`, `npm run tsc:ci`, `npm run lint:ci` -> clean.
- [ ] **Step 5: Commit** `feat(settings): add saved login section` and `fix(android): disable app data backup`

### Task 5: Android toolchain (owner approves each install)

- [ ] **Step 1:** `winget install EclipseAdoptium.Temurin.17.JDK` (build requires JDK 17); verify `& "<jdk17>\bin\java" -version` -> `17.`.
- [ ] **Step 2:** Download Android command-line tools for Windows from developer.android.com; check SHA-256 against the value on that page; unpack to `C:\Android\Sdk\cmdline-tools\latest`.
- [ ] **Step 3:** `sdkmanager "platform-tools" "platforms;android-36" "build-tools;35.0.0" "ndk;27.1.12297006" "cmake;<version from android/sdk/build.gradle or AGP default>"`; accept licences.
- [ ] **Step 4:** Record the new tools in `SETUP-NOTES.md` section 2 (snapshot before/after).

### Task 6: build, sign, verify, push

- [ ] **Step 1:** `npm ci` (Node 24 / npm 11 already installed).
- [ ] **Step 2:** `android/app/build.gradle` abiFilters -> `'arm64-v8a'` only; commit `build(android): build arm64-v8a only`.
- [ ] **Step 3:** In `android/`: `$env:JAVA_HOME=<jdk17>; $env:ANDROID_HOME='C:\Android\Sdk'; $env:LIBRE_BUILD='true'; .\gradlew assembleRelease` -> `android/app/build/outputs/apk/release/app-release-unsigned.apk`.
- [ ] **Step 4:** `zipalign -p -f 4 app-release-unsigned.apk jitsi-meet-26.5.0-savedlogin-aligned.apk`.
- [ ] **Step 5 (owner, own terminal):** `apksigner sign --ks "B:\ZETC\TXT\Secrets\Qudo-Android-SignKey\qudo-jitsi-meet.jks" --ks-key-alias qudo --out jitsi-meet-26.5.0-savedlogin.apk jitsi-meet-26.5.0-savedlogin-aligned.apk`.
- [ ] **Step 6:** `apksigner verify --print-certs -v` -> "Verifies", signer `CN=Qudo`; REA `inspect_apk_signature` + `inspect_android_package` confirm package/version, arm64 libs, `allowBackup="false"`.
- [ ] **Step 7:** `git push -u origin saved-login` (to Kellphy/jitsi-meet).
- [ ] **Step 8 (owner, phone):** uninstall the Play version, install the APK, sign in once on the server, close app, join again -> no popup; Settings -> Saved login -> Forget -> next join asks again.
