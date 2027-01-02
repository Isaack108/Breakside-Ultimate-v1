# Phase 5, PR 3: timer alert trial

**Never merged.** It exists to put a test page on a preview link. The owner said yes to it on 2027-01-02. The trial itself is described in [timer-alerts.md](../research/timer-alerts.md#the-trial).

## What changes for the player

Nothing. The live app, its data and billing stay as they are, and the preview has sync off.

## What is built

| File | What it does |
|---|---|
| `alert-trial.html` | One page: turn alerts on, copy this phone's code, see what came and how late, copy the results. Also the silent sound file with a beep at the end (row 8) |
| `alert-trial-sw.js` | Shows each alert, and writes down when it came. Separate from `sw.js`, and only for this page |
| `alert-trial-manifest.json` | Lets an iPhone put the page on the Home Screen, which alerts need there. Named *Alert trial*, so that it isn't mistaken for the app |
| `tools/alert-trial-send.mjs` | Sends one round of alerts, from Claude's session, to Apple or Google |
| `sw.js`, `tests/offline.test.js` | The three files go in `FILES`, or the preview wouldn't have them |

## How it works

1. The owner opens the page on the phone and turns alerts on. The page makes a key pair for this phone and this page only.
2. *Copy code* copies the phone's push address and that key. The owner pastes it in the chat.
3. The owner says which row is next and locks the phone. Claude sends 10 alerts, 15 to 30 seconds apart at random, so that they can't be guessed.
4. The page shows how many reached the phone and how late each was. *Copy results* is pasted back.
5. **Every row needs three numbers:** how many the service took (the sender's log), how many reached the phone (the page), and how many the owner saw, heard or felt. An alert can reach the phone without being shown, and a test where nothing came isn't on the page at all. Alerts that the service refused are reported apart from those the phone lost.
6. **After row 1, a short run with 3 alerts, 2 to 4 minutes apart.** Closer together they keep the phone awake, which real rests don't.

## Choices

- **Claude's session sends, not a job on GitHub.** The plan had a job and two secrets that the owner would have to add. This needs neither, and keeps the codes out of a public repository. It needs Apple's push address allowed in the session's network.
- **The phone makes the key,** so the trial survives a session that ends between two tests. The code can only send alerts to this page on this phone. *Turn alerts off* makes it useless.
- **How late** is the time the alert reached the phone minus the time it was sent, corrected for the phone's clock with the server's. Each side takes eight readings, so it is right to about 0.2 seconds. On a slow signal it is less exact.
- **An alert lives 60 seconds.** One that comes later than that is no use at the end of a rest, and counts as not come.
- **Sent as urgent,** as real ones would be.

## How it is published

A **draft** pull request with the label `sign-off`, which makes the preview, and auto-merge off. Merging it would put the page on the live site. The preview's own comment links to the start of the site, which opens Breakside: **the owner needs the link that ends in `/alert-trial.html`.**

## Checks

- A test in a real browser: the page, an alert delivered to its service worker, the count, the results, and the sound file's beep at the right moment.
- The sender's encryption, opened again with the phone's key.
- The full `npm test`. Only `tests/offline.test.js` changes, by its list of files.
- **Only real phones can show the rest.** That is the trial.

## Afterwards

The pull request is closed, which takes the page down. The results go in `docs/research/timer-alerts.md` in a pull request of their own, which also corrects what it says about the GitHub job and the two secrets, and the owner decides about alerts (task G).
