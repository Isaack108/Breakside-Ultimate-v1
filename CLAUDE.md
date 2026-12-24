# Breakside

Ultimate frisbee training app: one HTML page and plain ES modules, with no build step. The only library is Firebase, copied into `vendor/firebase/`.

## Layout

`breakside.html` has the markup and styles and loads `js/app.js`. Imports only go down this list:

1. `js/app.js` starts the app. Nothing imports it.
2. `js/ui/` draws the screens and handles taps. `js/strava.js` sits here too, until it is removed.
3. `js/engine/` plans, scores and scales training.
4. `js/storage/` holds all state (`state.js`), saving, sync and backup. It reaches the screen only through `host.js`.
5. `js/data.js` (exercise bank, fixed tables) and `js/util.js` (dates, escaping).

## Commands

Serve locally, then open <http://localhost:8080/breakside.html>:

```bash
python3 -m http.server 8080
```

It has to be served: modules don't load from a file opened directly. Cloud sync is off on localhost, so development never touches real data.

Syntax-check every module (no output means it passed):

```bash
for f in js/*.js js/*/*.js; do node --input-type=module --check - < "$f" || echo "in $f"; done
```

Run the tests (Node 22, nothing to install):

```bash
npm test
```

Test sync and the security rules against the Firebase emulators (needs `npm install` and Java 25):

```bash
npm run test:firebase
```

To use sync by hand, run `npx firebase emulators:start --project demo-breakside`, serve the app and open <http://localhost:8080/breakside.html?emulators=1>.

`npm test` records what the planner does today, bugs included, and checks the import rule above. It doesn't draw the screens, so a missing import in a click handler passes: open the app and try what you changed. Test names starting with `LOOKS WRONG` are probable bugs: fixing one means updating its test.

Merging to `main` runs both sets of tests and deploys to <https://breakside-ultimate-v1.firebaseapp.com> (`.github/workflows/deploy.yml`). `tools/build-site.mjs` first copies the files listed in `sw.js` to `dist/` and stamps the release name; the app itself still has no build step.

To test offline, run `node tools/build-site.mjs`, serve `dist/` and open <http://localhost:8080/breakside.html?sw=1>. Without `?sw=1`, localhost never uses the offline copy.

## Ground rules

- **Offline-first.** Every feature must work with no signal and without an account. Never make the screen wait for Firebase.
- **Players never paste Firebase config.** The app gets it from `/__/firebase/init.json`, which Firebase Hosting serves. Don't add a config box, and don't put keys in the code.
- **`firestore.rules` is published by hand.** Merging doesn't publish it: say so in any pull request that changes it. Paste it in the Firebase console (Firestore → Rules → Publish) or run `npx firebase-tools@16.0.1 deploy --only firestore:rules`.
- **Never save a past day's score before the player's history has loaded.** Check `historyMode()` in `js/storage/sync.js` before saving anything the app works out by itself.
- **Data saved by a new version must still open in the previous version.** Signed-in devices update at different times. Test this whenever stored data changes.

## Gotchas

- **Dates are local `YYYY-MM-DD` strings.** Never use `toISOString()` to make one: it converts to UTC and can shift the day.
- **Only the player's own answers change a day.** Watch numbers are charted; no rule may read them.
- **Exercise IDs and list order are data.** They drive saved ticks, swaps and rotation, so renaming, reordering or inserting changes what users see and what their history means.
- **Viewing a week can write to it.** Opening a week can freeze past days' results, so a scoring change rewrites history. Test scoring changes on a throwaway browser profile.
- **A low or sore-spot check-in is applied on top of the week, not planned into it.** Plans are built and stored at full size (`d.planned`, `d.fullRows`), and `applyCheckIn` hides work from there. Trimming inside the planner would make the lost work owed again later in the week.
- **Save only through `storageAPI`** (or the save functions in `state.js`). Signed in, writing to `localStorage` directly is undone by the next update from Firestore.
- **A new storage key goes in the `other` cloud document** unless you add it to the lists in `js/storage/cloud-docs.js`. Add it there if it holds history, so devices merge it entry by entry.
- **Sign-in must work from both addresses**, `.firebaseapp.com` and `.web.app`. `authDomainFor` uses the page's own; Safari blocks sign-in when they differ.
- **Don't edit `vendor/`.** `tools/vendor-firebase.mjs` makes it from the `firebase` version in `package.json`.
- **Shared state is reassigned only where it is declared.** Other modules read `todayStr` or `events` directly but change them through a setter (`setToday`, `setEvents`).
- **A new file in `js/` needs a `modulepreload` line** in `breakside.html` **and a line in `FILES`** in `sw.js`, and top-level names must be unique across all modules. The tests check all three.
- **A file that isn't in `FILES` is not published.** That goes for icons and fonts too.
- **Nothing the app needs to start may come from another site.** It would fail offline, or hold up the page on a weak signal.
- **Every exercise needs a `LIMIT_TAGS` entry**, or injury limits won't remove it. Leave one out only on purpose, for work that is safe under every limit (mobility, easy bike).

## Decisions

Read [docs/decisions.md](docs/decisions.md) before touching hosting, sync, storage, backup or Strava. In short:

- Raspberry Pi is retired. Hosting is Firebase Hosting on the free Spark plan, at `breakside-ultimate-v1.firebaseapp.com` and `breakside-ultimate-v1.web.app`.
- It must work offline as an installed PWA, so `sw.js` caches the page and every file in `js/` as one versioned set.
- Firestore is the source of truth for signed-in players, with its offline cache on. `localStorage` is the copy the screen reads.
- Strava support and its proxy are being removed: don't extend them.
- Old data doesn't need to be kept or migrated. This doesn't override the ground rule that new data must open in the previous version.

## Where things are written down

- [docs/vision.md](docs/vision.md): v1.0 scope and release criteria.
- [docs/roadmap.md](docs/roadmap.md): the phases that lead to v1.0, and which are done. Update it when a phase starts or finishes.
- [docs/training-principles.md](docs/training-principles.md): why each training rule exists and how sure we are of it. Update it whenever a rule or number changes.
- [README.md](README.md): user guide. Keep it matching the app.
