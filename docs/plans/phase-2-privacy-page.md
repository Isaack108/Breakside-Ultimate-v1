# Phase 2, part 3: privacy page

[Roadmap](../roadmap.md#phase-2-strava-removal-privacy-and-account-deletion), Phase 2. [vision.md](../vision.md#player-data) asks for a plain-language privacy page that matches what the app stores and sends.

## What changes for the player

1. **A privacy page at `/privacy.html`,** in plain English: what the app saves, where, who can see it, how long it is kept, and how to download or delete it. It opens with no signal, and has a link back to the app.
2. **Links to it** in Athlete → Data, Backup & Sync, beside signing in, and at the end of the Guide.

Nothing else changes: no training rule, saved data or `firestore.rules`.

## What the page has to say

Checked in the code, and against [Google's page on Firebase](https://firebase.google.com/support/privacy) (updated 2026-12-18).

| Fact | Where it comes from |
|---|---|
| Without an account, training data stays in the browser | `js/storage/local.js`, `queueChange` |
| With one, the same data is copied to Firestore | `js/storage/cloud-docs.js` |
| It includes health information: pain, illness, sore spots, injury limits, body weight, and any watch numbers and notes | `js/storage/state.js` |
| Google gives the app the player's name, email address, photo link and an ID when they sign in | Firebase Authentication |
| Opening the app contacts Google even without an account: Firebase Hosting serves it, and on some browsers Google's sign-in script loads early | `connect` in `js/storage/sync.js` |
| Google keeps IP addresses: a few months for Hosting, a few weeks for sign-in | Google's page |
| Sign-in data is handled in the US only | Google's page |
| Deleted data leaves all of Google's systems within 180 days | Google's page for Authentication, and [Google Cloud's data terms](https://cloud.google.com/terms/data-processing-addendum), section 6.1, for Firestore |
| The app drops scores, lift logs and old plans after 400 days, and keeps 250 activities | `RETAIN_DAYS` and `loadActivities` in `js/storage/state.js` |
| Google Firebase stores the data. Apart from that, only the owner can see it, in the Firebase console. Other players can't | `firestore.rules`, and the owner |
| After an account is deleted, an empty record with a random ID stays | [Account deletion](phase-2-account-deletion.md) |
| No ads, no analytics, no tracking, nothing sold | No such code. The Firebase settings file is only used to connect |

## Choices

- **A separate file, with no script,** so it has its own address to link to and opens even if the app doesn't. It joins the offline copy.
- **It carries a date,** changed whenever the text changes.
- **It says the app is for adults (18+),** as vision.md does. The 18+ question itself is Phase 4's.
- **Contact:** an email address the owner chose, 2026-12-26. The owner also approved what the page says for them: who can see the data and when they look, that nothing is sold or shared for marketing, and that the app is free, for adults and run by one person.

## Tests

In `npm test`:

- the page is published, opens offline, and has no script and nothing from another site
- both links lead to it, and it links back
- **it stays true:** the published app contacts no address the page doesn't cover, and a new kind of saved key fails a test until the page has been checked against it

**Expected to change:** none. `tests/offline.test.js` checks the file list by itself; only its copy of the project needs the new file.

## Left for later

- **The Google sign-in screen** can link to the page. That is set in the owner's Google Cloud console, and is optional.
- **A lawyer hasn't read it.** Worth doing before the app is sold.

## Review of this plan

A fresh reviewer checked every sentence of the draft page. Three weren't true, and all are corrected:

| The draft said | In fact |
|---|---|
| Data stays on the device until the player deletes it | The browser can clear it, and the app drops old records |
| The player can change or remove anything they entered | Test results and older activities have no delete button |
| Google "gives" the app the name and email | Firebase keeps them, and the owner can see them |

It also found gaps in what Google receives and in the list of saved data, and that the planned tests would have missed a new field inside saved settings. The tests now list the fields.

## Review of the change

A second fresh reviewer found the page, links and offline opening working, and one sentence that could be read as Google using training data to improve its services. It uses technical records for that, and the page now says so. The reviewer also changed the code on a copy to see what the tests miss. They now catch other ways of saving, a script added to the page, and new fields in check-ins, events, tests and limits. Fields nested deeper can still slip through.

**The Firebase tests once hung on GitHub** for 13 minutes in the test that uses Google's real sign-in window, until GitHub cancelled the run. It passed before that, and 217 tries here with a stand-in for Google's script didn't hang, so the cause isn't known. The steps that could wait forever now have a time limit and name themselves when they fail.
