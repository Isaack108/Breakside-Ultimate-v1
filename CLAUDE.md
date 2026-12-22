# Breakside

Ultimate frisbee training app: one HTML page and plain ES modules, no build step, no dependencies.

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

It has to be served: modules don't load from a file opened directly.

Syntax-check every module (no output means it passed):

```bash
for f in js/*.js js/*/*.js; do node --input-type=module --check - < "$f" || echo "in $f"; done
```

Run the tests (Node 22, nothing to install):

```bash
npm test
```

They record what the planner does today, bugs included, and check the import rule above. They don't draw the screens, so a missing import in a click handler passes: open the app and try what you changed. Test names starting with `LOOKS WRONG` are probable bugs: fixing one means updating its test.

Merging to `main` runs the tests and deploys to <https://breakside-ultimate-v1.firebaseapp.com> (`.github/workflows/deploy.yml`). `tools/build-site.mjs` first copies the files listed in `sw.js` to `dist/` and stamps the release name; the app itself still has no build step.

To test offline, run `node tools/build-site.mjs`, serve `dist/` and open <http://localhost:8080/breakside.html?sw=1>. Without `?sw=1`, localhost never uses the offline copy.

## Ground rules

- **Offline-first.** Every feature must work with no signal. Sync is a bonus, never a requirement.

## Gotchas

- **Dates are local `YYYY-MM-DD` strings.** Never use `toISOString()` to make one: it converts to UTC and can shift the day.
- **Exercise IDs and list order are data.** They drive saved ticks, swaps and rotation, so renaming, reordering or inserting changes what users see and what their history means.
- **Viewing a week can write to it.** Opening a week can freeze past days' results, so a scoring change rewrites history. Test scoring changes on a throwaway browser profile.
- **Shared state is reassigned only where it is declared.** Other modules read `todayStr` or `events` directly but change them through a setter (`setToday`, `setEvents`).
- **A new file in `js/` needs a `modulepreload` line** in `breakside.html` **and a line in `FILES`** in `sw.js`, and top-level names must be unique across all modules. The tests check all three.
- **A file that isn't in `FILES` is not published.** That goes for icons and fonts too.
- **Nothing the app needs to start may come from another site.** It would fail offline, or hold up the page on a weak signal.
- **Every exercise needs a `LIMIT_TAGS` entry**, or injury limits won't remove it. Leave one out only on purpose, for work that is safe under every limit (mobility, easy bike).

## Decisions

Read [docs/decisions.md](docs/decisions.md) before touching hosting, sync, storage, backup or Strava. In short:

- Raspberry Pi is retired. Hosting is Firebase Hosting on the free Spark plan, and the address is `breakside-ultimate-v1.firebaseapp.com`.
- It must work offline as an installed PWA, so `sw.js` caches the page and every file in `js/` as one versioned set.
- Firestore is the source of truth, with an offline cache.
- Strava support and its proxy are being removed: don't extend them.
- Old data doesn't need to be kept or migrated.

## Where things are written down

- [docs/vision.md](docs/vision.md): v1.0 scope and release criteria.
- [docs/training-principles.md](docs/training-principles.md): why each training rule exists and how sure we are of it. Update it whenever a rule or number changes.
- [README.md](README.md): user guide. Keep it matching the app.
