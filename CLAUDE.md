# Breakside

Ultimate frisbee training app: one HTML file, no build step, no dependencies.

## Commands

Serve locally, then open <http://localhost:8080/breakside.html>:

```bash
python3 -m http.server 8080
```

Syntax-check the script inside the HTML (no output means it passed):

```bash
sed -n '/^<script>$/,/^<\/script>$/p' breakside.html | sed '1d;$d' | node --check -
```

Run the tests (Node 22, nothing to install):

```bash
npm test
```

They record what the planner does today, bugs included. Test names starting with `LOOKS WRONG` are probable bugs: fixing one means updating its test.

There is no deploy command yet; Firebase Hosting is chosen but not set up.

## Ground rules

- **Offline-first.** Every feature must work with no signal. Sync is a bonus, never a requirement.

## Gotchas

- **Dates are local `YYYY-MM-DD` strings.** Never use `toISOString()` to make one: it converts to UTC and can shift the day.
- **Exercise IDs and list order are data.** They drive saved ticks, swaps and rotation, so renaming, reordering or inserting changes what users see and what their history means.
- **Viewing a week can write to it.** Opening a week can freeze past days' results, so a scoring change rewrites history. Test scoring changes on a throwaway browser profile.
- **Every exercise needs a `LIMIT_TAGS` entry**, or injury limits won't remove it. Leave one out only on purpose, for work that is safe under every limit (mobility, easy bike).

## Decisions

Read [docs/decisions.md](docs/decisions.md) before touching hosting, sync, storage, backup or Strava. In short:

- Raspberry Pi is retired. Hosting is Firebase Hosting on the free Spark plan.
- It must work offline as an installed PWA.
- Firestore is the source of truth, with an offline cache.
- Strava support and its proxy are being removed: don't extend them.
- Old data doesn't need to be kept or migrated.

## Where things are written down

- [docs/vision.md](docs/vision.md): v1.0 scope and release criteria.
- [docs/training-principles.md](docs/training-principles.md): why each training rule exists and how sure we are of it. Update it whenever a rule or number changes.
- [README.md](README.md): user guide. Keep it matching the app.
