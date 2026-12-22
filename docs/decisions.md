# Decisions

What has been decided and what is known to be broken. Newest entries go at the top of each section. If a decision changes, mark the old entry as replaced rather than deleting it.

## Decisions

All recorded 2026-12-22. "Today" describes the code on that date.

### The Raspberry Pi is retired

The app is no longer served from a Pi, and the Pi, Tailscale and nginx instructions are gone from the README.

- **Today:** the in-app *How It Works* tab and some code comments still mention the Pi.

### Hosting is Firebase Hosting on the free Spark plan

- **Today:** not set up. The repository has no Firebase config files.

### The app must work offline as an installed PWA

- **Today:** not met from this repository. The page registers `sw.js` and links to `icons/`, but neither is in the repository, so there is no offline copy and no app icon.

### Firestore is the source of truth, with an offline cache

The app must still work with no signal and, per [vision.md](vision.md), without an account.

- **Today:** the reverse. `localStorage` is the main copy and Firestore is an optional mirror, where the last save of each item wins. Firestore's own offline cache is not turned on.

### The Strava proxy and Strava support will be removed

This goes further than [vision.md](vision.md), which only says to hide the Strava connection. Logging an activity by hand is not part of Strava support.

- **Today:** both are still in the code.

### Old data doesn't need to be kept or migrated

v1.0 is a clean start (see [vision.md](vision.md), "Out of scope"). Storage keys and formats can change without a migration.

## Known issues for the Firebase step

Checked in a browser on 2026-12-22. The restore issue was reproduced in full. For the startup issue, the unwanted uploads were seen joining the queue; the overwrite itself follows from the sync code and was not tested against a real Firebase project.

### Startup scores past days before sync connects

This can overwrite cloud history.

- **What happens:** on opening, the app scores and freezes up to 13 past days from local data, and only then connects to sync. On a device already linked to an account, those writes join the upload queue.
- **Why it matters:** a queued local change beats the cloud's version. A device unused for two weeks can mark those days as missed and upload that over the real results. All compliance scores are one stored item, so the whole history is replaced, not just those days.
- **Release check it blocks:** "A stale device cannot overwrite newer training history in the cloud" in [vision.md](vision.md).

### Restore from file adds the `husky_` prefix a second time

- **What happens:** *Restore from file* adds `husky_` to every key in the file. Backups made with the README's old browser-console method already have it, so they are saved as `husky_husky_…`, which the app never reads. The app says "Backup restored", but the data has gone from view.
- **When it doesn't happen:** files from *Download backup* have no prefix and restore correctly.
- **Release check it blocks:** "Every backup format v1.0 or its README offers restores correctly, or is refused without changing any data" in [vision.md](vision.md).
