# Decisions

What has been decided and what is known to be broken. Newest entries go at the top of each section. If a decision changes, mark the old entry as replaced rather than deleting it.

## Decisions

All recorded 2026-12-22. "Today" describes the code on that date.

### The app's address is breakside-ultimate-v1.firebaseapp.com

Firebase serves the same site at `.firebaseapp.com` and `.web.app`. Players should be given only the first.

- **Why:** Google sign-in is set up for that address by default. On an iPhone, signing in from the other one needs a different `authDomain` and an extra redirect address in Google's settings.
- **Hard to change later:** training data is saved per address, so a move strands it unless it is synced or carried over with a backup.

### A release is named after its contents, when it is deployed

`tools/build-site.mjs` copies the files listed in `sw.js` to `dist/` and writes their hashes and a release name into the published `sw.js`.

- **Why:** nobody has to remember to change a version number, and the browser refuses a file from another release. Only listed files are published.
- **Updates wait for the player:** a new version is used after they tap the message or close the app, never in the middle of a workout.

### The code is split into ES modules, with no build step

The script in `breakside.html` moved to `js/`: training engine, storage and sync, and UI. `CLAUDE.md` has the layout and the import rule, and `tests/modules.test.js` checks it. It was a move only: no behavior changed, and the known issues below are all still there.

- **Given up:** opening `breakside.html` by double-clicking, and pasting it into a Claude artifact as one file. Browsers only load modules from a web address.
- **For the service worker:** `sw.js` must cache the page and every file in `js/` as one versioned set. With a file missing the app does not start offline, and files from two versions can break each other.
- **Today:** the code for running inside a Claude artifact (`hasClaudeStorage`) is still there but can no longer be reached.

### The Raspberry Pi is retired

The app is no longer served from a Pi, and the Pi, Tailscale and nginx instructions are gone from the README.

- **Today:** done. Nothing in the app mentions the Pi any more.

### Hosting is Firebase Hosting on the free Spark plan

- **Today:** set up in the repository, for the project `breakside-ultimate-v1`. Merging to `main` deploys.

### The app must work offline as an installed PWA

- **Today:** built and live.
- **Checked on a real iPhone, 2026-12-22:** in airplane mode the installed app opened from its icon, and a ticked exercise was still there after closing and reopening it.
- **Still to check for [vision.md](vision.md):** a full workout offline and an update arriving on the iPhone, and everything on an Android phone. Updates have only been checked in Chrome.

### Firestore is the source of truth, with an offline cache

The app must still work with no signal and, per [vision.md](vision.md), without an account.

- **Today:** the reverse. `localStorage` is the main copy and Firestore is an optional mirror, where the last save of each item wins. Firestore's own offline cache is not turned on.

### The Strava proxy and Strava support will be removed

Logging an activity by hand is not part of Strava support.

- **Today:** both are still in the code.

### Old data doesn't need to be kept or migrated

v1.0 is a clean start (see [vision.md](vision.md), "Out of scope"). Storage keys and formats can change without a migration.

## Known issues found by the tests

Recorded 2026-12-22 while writing the characterization tests. Each has a test in `tests/` whose name starts with `LOOKS WRONG` and that records the behavior as it is today. They are fixed together in the phase shown, not one at a time. When one is fixed, update its test and remove it from this list.

| Fixed in | Covers | Issues |
|---|---|---|
| Phase 1 (logic audit) | Rules and scoring | 11 |
| Phase 3 (day controls) | Locks and the state of a day | 6 |
| Firebase step | Sync | 1 |

### Phase 1: logic audit

**Readiness and volume**

- **[Phase 1] A low check-in on speed day adds a second speed session.** Once the day is ticked or over, the units the check-in removed count as still owed, so they are planned on a later day. At Body Battery 10, the next day gets five speed exercises. (`readiness.test.js`)
- **[Phase 1] A 67% day still shows all five speed exercises.** The app says "one block less of speed", but 3 units give the same exercises as 5. Only the sets come down. (`readiness.test.js`)
- **[Phase 1] A deload week has the same speed session as a normal week.** The banner says "Red −30%", but 4 units give the same five exercises as 5, and the sets are not trimmed. (`week.test.js`)
- **[Phase 1] Recent missed sessions shrink weeks far ahead.** The 14-day trim applies to every week you open, including one three months away. (`week.test.js`)
- **[Phase 1] A tournament week overstates trimmed skill work.** Taper-day throwing is added after the leftover is counted, so the banner can say 3 units were trimmed when 1 was. (`week.test.js`)

**Scoring and the strength wave**

- **[Phase 1] Taper and recovery days count as missed sessions.** Only the tournament days themselves are exempt. One tournament can add three missed days and trim the next week. (`scoring.test.js`)
- **[Phase 1] A tournament added after the weekend leaves its days marked missed.** Entering the same day as a game does correct it. (`scoring.test.js`)
- **[Phase 1] Weeks the app was not opened count as trained.** Only the last 13 days can be scored, and the wave treats a week with no scores as done. Five weeks away lands on the deload week. (`progression.test.js`)
- **[Phase 1] Lifts logged as an outside activity count as 0% done.** The day is not marked missed, but it still pauses the wave and lowers adherence. (`progression.test.js`)

**Exercise choice**

- **[Phase 1] Some exercises survive every injury limit.** With all areas skipped, the plan still has Bike Sprint Intervals (`b5`) and Copenhagen Planks (`g2`), which have no `LIMIT_TAGS` entry. Single-Leg Calf Raise (`g14`) and Gym Warm-Up (`g16`) have none either and need a decision. (`limits.test.js`)
- **[Phase 1] In New Zealand the clock change disrupts the conditioning rotation.** The week number is rounded from milliseconds, and a local Monday rounds the other way in summer time. One step repeats in September and one is skipped in April; only September has a test. (`midnight.test.js`)

### Phase 3: day controls

- **[Phase 3] Unlocking a day you locked and then trained can erase the workout.** The stored plan is dropped, so if the schedule has changed since, a fully ticked day can become a rest day with no score. (`scoring.test.js`)
- **[Phase 3] A locked day keeps its full lift after it is marked off or becomes a game day.** (`week.test.js`)
- **[Phase 3] Marking a finished day off and back on rebuilds it from today's rules.** Its exercises can change while its ticks stay. (`scoring.test.js`)
- **[Phase 3] Skipping an exercise you already ticked credits a different one.** Tick Trap Bar Deadlift, say it hurts, and Front Squat shows as done. (`limits.test.js`)
- **[Phase 3] Undoing a limit does not restore a day you have started.** Exercises that were swapped or dropped stay that way. (`limits.test.js`)
- **[Phase 3] Skipping an exercise you swapped in can drop its slot.** On a day you have started, the original exercise does not come back. (`limits.test.js`)

### Firebase step

- **[Firebase step] A device unused for two weeks queues "missed" days to upload before it syncs.** See [Startup scores past days before sync connects](#startup-scores-past-days-before-sync-connects). (`scoring.test.js`)

## Known issues for the Firebase step

Checked in a browser on 2026-12-22. The restore issue was reproduced in full. For the startup issue, the unwanted uploads were seen joining the queue; the overwrite itself follows from the sync code and was not tested against a real Firebase project. The stuck label was reproduced with a stand-in for Firebase, not a real project.

### Startup scores past days before sync connects

This can overwrite cloud history.

- **What happens:** on opening, the app scores and freezes up to 13 past days from local data, and only then connects to sync. On a device already linked to an account, those writes join the upload queue.
- **Why it matters:** a queued local change beats the cloud's version. A device unused for two weeks can mark those days as missed and upload that over the real results. All compliance scores are one stored item, so the whole history is replaced, not just those days.
- **Release check it blocks:** "A stale device cannot overwrite newer training history in the cloud" in [vision.md](vision.md).

### Restore from file adds the `husky_` prefix a second time

- **What happens:** *Restore from file* adds `husky_` to every key in the file. Backups made with the README's old browser-console method already have it, so they are saved as `husky_husky_…`, which the app never reads. The app says "Backup restored", but the data has gone from view.
- **When it doesn't happen:** files from *Download backup* have no prefix and restore correctly.
- **Release check it blocks:** "Every backup format v1.0 or its README offers restores correctly, or is refused without changing any data" in [vision.md](vision.md).

### The sync label can stay on "Syncing…" after reconnecting

- **What happens:** if a signed-in device goes offline and comes back with nothing to upload, the label at the top stays on "Syncing…". It clears at the next upload, or when a change arrives from another device.
- **Cause:** reconnecting sets the label to "Syncing…" and calls `syncFlush` in `js/storage/sync.js`, which returns early when nothing is queued and never sets it back to "Synced".
- **Why it matters:** no data is affected, but the player can't tell that everything is already saved.
