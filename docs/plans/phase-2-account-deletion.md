# Phase 2, part 2: account deletion

[Roadmap](../roadmap.md#phase-2-strava-removal-privacy-and-account-deletion), Phase 2. [vision.md](../vision.md#player-data) asks for account deletion that also removes the cloud copy.

## What changes for the player

1. **Athlete → Data, Backup & Sync has a "Delete account" button** while signed in. The question it asks:
   - says what goes and that it can't be undone, and suggests a backup
   - says to open Breakside on other devices first, so they sync and update
   - lets the player keep this device's data or delete that too
2. **Google asks them to sign in again.** Firebase refuses to delete an account without a recent sign-in. A different Google account, or a closed window, deletes nothing.
3. **The cloud data is deleted first, then the account.** The app then reloads and says what happened.
4. **It only starts once this device has the newest history from the server,** so none is lost with the cloud copy. With no signal it says so.
5. **If it is interrupted,** the app says what has been deleted so far. The player can finish, or keep the account, which uploads this device's data again. If another device has started the account again since, it asks which copy to use.
6. **Their other devices stop syncing and keep their own copy.** One that is open says why. One that was closed finds itself signed out, and the card then offers "Use without an account" beside signing in.
7. **Without an account, the same card has "Delete this device's data",** so every player can remove everything.

No training rule changes, so no research section applies.

## How it works

**Why this is hard.** A linked device that finds an empty cloud copy fills it again from its own data, and a device's sign-in stays valid for up to an hour after its account is deleted. A signed-in device that isn't linked also links itself and uploads. Without care, the data comes back where nobody can reach it.

**A record on the device,** `husky__deleting`, says which account is being deleted, whether this device's data goes too, and the step reached. From the `data` step on, no tab uploads, downloads or links until the deletion is finished or cancelled.

| Step | What happens | If the app closes here |
|---|---|---|
| `signIn` | The player signs in again, on a second Firebase app, so the main sign-in is never at risk. Only the same account counts | Nothing has changed. After 15 minutes the record is ignored |
| `data` | Queued saves finish, then one transaction deletes every document and leaves an empty marker, `users/{uid}/data/deleted` holding `{ e: {} }`. The server's list is read again to check | It asks the server: with the marker it goes on, without it nothing was deleted and syncing resumes |
| `account` | The account is deleted | The card offers "Finish deleting" or "Keep my account" |
| `cleanup` | The app reloads. Before anything else it unlinks this device and clears Firestore's cache and the saved sign-in, and the training data if chosen | It does this at the next opening |

- **A transaction, not a batch,** because Firestore saves a batch made with no signal and sends it later, after the player was told it failed.
- **After an error it reads from the server before saying what happened.** If that fails too, it says it couldn't confirm, and keeps the record.
- **A lost reply** to deleting the account shows up as an expired sign-in on the next try, which counts as done.
- **Other tabs** on the same device reload when the record reaches `cleanup`.

**Another linked device that sees the marker** never applies that snapshot, so its own data is safe. Once the server confirms it and nothing of its own is on the way, it deletes anything it had just uploaded, signs out, and unlinks.

**Signing in to an account that still has the marker** asks first: finish deleting, or start again with this account.

**Choosing the wrong Google account** could create an empty Breakside account for it. If it did, that one is deleted at once. The player's own address is suggested to Google.

## What stays

- **The marker:** an empty record under a random ID. No other player can read it. The owner can see it in the Firebase console. The privacy page will say so.
- **Backup files the player downloaded,** and data on their other devices until they delete it there.

## Known limits

- **A device on the previous version** doesn't know the marker. Online within an hour of the deletion, it can upload its data again. With unsent changes it can also lose older data on that device, which is why the question says to open the other devices first. This ends once they have updated.
- **An account started again after a failed deletion** is a normal account. A device that was closed the whole time takes its data, which may be less than that device had.
- **A small gap:** a device could upload after the last check and close before it sees the marker. Only a check in `firestore.rules` would close it, which needs the owner to publish it and adds a read to every save. Recorded in `docs/decisions.md`.
- **A real iPhone** needs trying in Phase 5's checks, because Google opens in the same window there.

## Saved data and rules

`firestore.rules` doesn't change: players may already delete their own documents, and the marker fits the rule for training data. No training data changes shape.

## Files

`js/storage/account.js` (new), `js/storage/sync.js`, `js/storage/local.js`, `js/ui/sync-card.js`, `js/app.js`, `breakside.html` and `sw.js` for the new file. Docs: README, the in-app guide, decisions, roadmap.

## Tests

**Against the emulators:**

- deleting removes every document and the account, and keeps or removes this device's data, Firestore's cache included
- closing the app after each step, and losing signal as the data is deleted, never brings the cloud copy back and never misreports
- a second tab, a second open device, a second closed device, and one with unsent changes
- the wrong Google account, a closed window, no signal and full storage delete nothing, and syncing goes on
- Google's popup, and the redirect used by the installed iPhone app, cancelled and finished
- signing up again with the same Google account starts empty

**In `npm test`:** deleting this device's data leaves nothing of the player's.

**Expected to change:** none.

## Review of this plan

A fresh reviewer tried the first design against the emulators and found six problems that affect players. All are fixed above, apart from the previous version's, which can't be changed.

| Finding | Now |
|---|---|
| Closing the app part-way brought the cloud copy back | The record, which blocks syncing in every tab |
| With no signal, "nothing was deleted" could be followed by a deletion | A transaction, and a check with the server |
| Signing in again by redirect failed on every linked device | A second Firebase app |
| A device that was closed was left waiting, and signing in uploaded everything | "Use without an account" |
| A device on the previous version could lose its own history | The question warns first, and this version never applies the marker's snapshot |
| The copy kept could be incomplete | It starts only once the newest history is here |
| Two claims about privacy and unlocked phones weren't true | Corrected |

## Review of the change

A second fresh reviewer reproduced five more problems that affect players. All are fixed, and each has a test, except the wording.

| Finding | Now |
|---|---|
| "Keep my account" could upload everything to an account that had already gone | It asks Google's server whether the account exists first |
| "Keep my account" could overwrite newer training from another device | It asks which copy to use |
| A second tab with the question open could undo the block on syncing | One tab at a time, from before the question |
| With storage full, the record couldn't be saved and the deletion ran without it | It stops, and nothing is deleted |
| Other devices said the account was deleted when only its data was | They say the cloud data was deleted |

- **Also fixed:** the button could stop working after leaving for Google and coming back, a device that had been asleep could count as up to date, and two checks weren't repeated without a new connection.
- **The previous version** opened data saved by this one, and an account with the marker beside real data, and lost nothing.
- **Google's own script** can't be loaded where this was built. The two tests that need it passed there with a stand-in, and run with the real one on GitHub.

**Found after it went live,** by a test that sometimes failed on GitHub: with a second tab open, whichever tab cleared up first got the message that the account was deleted. Now the tab that did it always shows it.

A fresh reviewer then found three mistakes in the first version of that fix, all with two tabs open or storage full, and none of them ever live. Each has a test. Every deletion now has a random ID, so a tab knows which one it started after. Its time wasn't enough: two tabs can share one.
