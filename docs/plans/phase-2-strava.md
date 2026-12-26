# Phase 2, part 1: remove Strava

[Roadmap](../roadmap.md#phase-2-strava-removal-privacy-and-account-deletion), Phase 2. The owner decided to [remove the Strava proxy and Strava support](../decisions.md#the-strava-proxy-and-strava-support-will-be-removed). Logging an activity by hand stays.

Phase 2 is three pull requests, one focus each:

1. Remove Strava (this one).
2. Account deletion.
3. The privacy page, last, so that it describes what the app really stores and sends.

## What changes for the player

1. **The Athlete tab's card is now "Activity Log",** with only the form for logging by hand and the recent list. The token, client ID and proxy fields and their three buttons go.
2. **Nothing is sent to Strava or a proxy any more,** including the once-a-day sync when the app opens.
3. **Saved Strava keys are deleted** from the device and, when signed in, from the cloud. They still give access to the player's Strava account, so they shouldn't stay in saved data, in Firestore or in new backups. Deleting them here doesn't end that access: [revoking it at Strava](#left-for-the-owner-optional) does.
4. **Activities that came from Strava stay.** They mark days as trained, so removing them would change past weeks. They look like ones logged by hand.
5. **Two columns go from Today's activity table** (kcal and Effort), and *Src* from the Athlete tab's list. Only Strava ever filled them, so a past day with a Strava activity no longer shows those numbers. They stay in saved data, and no score uses them.
6. **The guide and README** no longer mention Strava, apart from why watch data is typed in by hand.

No training rule changes, so no research section applies.

## Saved data

- **`settings2` loses its six `strava…` entries.** They are dropped when settings load. They are saved as gone at once only if one holds a value, and otherwise with the next change to a setting.
- **Why only then:** a device on the previous version writes them back empty with every setting it saves. Deleting empty ones at once would make the two devices take turns writing.
- **Before the history has loaded this is safe.** `settings2` is saved entry by entry, so only those entries go, and no score is worked out from them.
- **The previous version opens the new data.** It fills in missing settings with its own empty defaults.
- **An activity logged by hand still has `source: 'manual'`,** which the previous version shows.
- **Copies kept on the device are cleaned too:** the ones from before a sign-in or a restore, which the player can download, and the text of settings that couldn't be read. Only the Strava values go.
- **Backup files already downloaded can't be changed.** Restoring one deletes its keys again.
- **A device on the previous version, with a proxy set up, can save a new token once** if it syncs before it hears of the deletion. That also removes the proxy's address, so it can't repeat, and the next device to open on the new version deletes the token.

## Files

- **Deleted:** `js/strava.js`, `strava-proxy-worker.js`
- **Changed:** `js/app.js`, `js/storage/state.js`, `js/ui/athlete.js`, `js/ui/today.js`, `js/ui/how-it-works.js`, `js/ui/sync-card.js`, `breakside.html`, `sw.js`, `tools/build-site.mjs` (a comment)
- **Docs:** CLAUDE.md, README, decisions, roadmap, training principles

`docs/vision.md` still says the connection "will be removed". Changing it needs the owner, and it isn't wrong.

## Tests

- **New:** saved Strava keys are removed and everything else in settings is kept; empty ones cause no save; a restored backup loses its keys, and so do the copies kept on the device; signed in, only those entries are queued for the cloud; no published file contacts Strava.
- **Expected to change:** none. Plans and scores are the same.

## Left for the owner, optional

If Strava was ever connected, end its access in Strava's settings under **My Apps → Revoke Access**. The Strava API app and the Cloudflare proxy can then be deleted. The app needs none of them.

## Review of this plan

A fresh reviewer found nothing that affects players, and four things to fix. All are fixed above.

| Finding | Now |
|---|---|
| Copies kept on the device could still hold a token, and be downloaded | They are cleaned when the app opens |
| Deleting a saved token doesn't end access at Strava | Stated, with how to end it |
| Past days lose two numbers, with no reason given | Stated |
| The entries were miscounted | Six |

## Review of the change

A second fresh reviewer found nothing that affects players. Two small things are fixed: a kept copy with unreadable settings could have held on to a token, and an old comment mentioned syncing. The previous version was tested opening data saved by this one: its settings, week, scores and activities were the same.
