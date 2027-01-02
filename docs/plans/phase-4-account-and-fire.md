# Phase 4, PR 27: account from the start, and the streak on fire

[Build order](../roadmap.md#phase-4-build-order), PR 27. **Sign-off.** The owner asked for it on 2027-01-02, after approving PR 26:

> i want a create an account to save data to cloud and a button below it that says save locally at the start, then when you click on "you" at the very top have a warning that says data is only saved locally make an account to save online or somthing. Also add a decoration feature to the weeks on plan that makes the number catch on fire (with the app colors of course) when you go for more 2 weeks and so on

## Brief

- **Job:** *Welcome* asks where the training is saved, and then starts. *You* says at its top that it is saved on this device only. The count of weeks burns, and burns higher the longer the streak.
- **Match:** `setup-welcome.png`, `you-list.png`, `progress.png`, `today-weeks.png` and `finish-week.png` in `docs/design/approved/`. [Setup](../specs/screen-map.md#setup), [You](../specs/screen-map.md#you), [the streak](../specs/screen-map.md#streak-and-training-score).
- **Real content:** nobody signed in; an account being checked; signed in with nothing in it; no signal. Streaks of 0, 1, 2, 6, 12 and 104 weeks, on hold, and ill today.
- **States to screenshot:** Welcome in each account state; *You* without an account, signed out of one, and signed in; each size of flame on Today, in Progress and in the celebration. At 390 px, at 320 px, at 200% text and in both themes.
- **Parts used:** the dock, `.button` and `icon('cloud-off')`. New: the notice at the top of *You* (`.only-here`), which stands on the page without a box, over a line; and the flames (`.flames`), two curves in `css/system.css`'s own colors.
- **Motion and haptics:** the flames shoot up once when Progress is opened and in the celebration, after the number has landed. They stand still otherwise, as everything does: nothing in the app repeats. With reduce-motion they are a picture. No buzz of their own.
- **Must not change:** how weeks are counted, plans, scores, saved data, who is asked what in setup, safety wording, and that everything works without an account and without a signal.
- **Done when:** the tests below, `check:screens` in both themes, at 200% and on a small phone, `check:motion` and the Firebase tests pass.

## What changes for the player

**Welcome.** The line under the title now starts with *For players 18 and older.* Above the buttons: *An account, made with Google, saves your training in the cloud. You can also make one later, in You.* Then:

1. ***Create an account*,** the main button, opens Google's sign-in.
2. ***Save on this device only*** goes on to the first question, as *Get started* did.
3. Small, as now: *I already have an account*, which does the same as the first, because Google's sign-in is one and the same, *Restore from file*, and a link to the privacy page.

Once signed in, or while that is being checked, the two buttons make way for *Get started*, and a line says which it is. Nothing waits for the network: with no signal the first button says that signing in needs a connection, and the second works. If the signal goes while the account is being looked at, it says that nothing is saved there yet, with *Try again*. Today it says *Checking your account…* until the app is closed.

**It is still one screen,** so setup has as many screens and taps as before for someone who saves on the device. An account adds Google's own screens and one tap: *Get started* comes after it, which shows that it worked.

**Under 18.** The owner wants the account at the start, and age is the question after Welcome. So the screen says who it is for before it offers an account, and the page after *No* still lets someone who has just made one delete it. The sign-off says so.

**The top of *You*.** Until there is an account on this device: *Saved on this device only. If you lose this device or clear your browser, you lose what isn't in a backup. Make an account, or sign in to yours, to save it online too.* with *Create an account*, which opens Google's sign-in. It can't be dismissed, as the owner asked for a warning, and goes by itself once signed in. Someone signed out of their account by itself reads *You are signed out. What you log now is saved on this device only.* and gets *Sign in again*, which opens *Account and sync*, where the other ways out are.

It has the crossed-out cloud, not the triangle: that is only for safety instructions. The cloud at the top of the tabs stays quiet.

**The fire.** From 2 weeks in a row the number stands in a flame, teal around a dark teal heart. Every 2 weeks it burns higher: at 4, 6, 8 and 10, which is the highest. It is the same on Today, in Progress and in the celebration, where a dark flame rises on the teal.

- **0 and 1 have none,** and neither has a streak on hold, which shows no number. Nothing goes out, smolders or turns grey: nothing in the app tells anyone off.
- **Being ill or hurt doesn't put it out.** That would be a reason to hide those days from the check-in. It just doesn't shoot up in Progress then.
- **It says nothing that the number doesn't,** so screen readers skip it. The info button and the guide say when it starts and that it grows.

## Judgment calls

- **"When you go for more 2 weeks and so on" became every 2 weeks, from the second.** At 2 weeks it is small. If the owner meant the third, it is one number (`FIRE`). The sign-off asks.
- **Signing in is one tap from *You*,** without the account page in between. That page, with what is saved and who can see it, is a row below. Welcome links to the same page.

## How

- `js/ui/setup.js`: `accountLineHtml` becomes `startWaysHtml`, the whole lower part of Welcome, in `#setup-account`. `paintSetupAccount` redraws it only when it says something else, so a repaint can't take a button from under a finger, and keeps the focus.
- `js/ui/sync-card.js`: `onlyHereHtml` and `paintOnlyHere`, called by `paintSyncState` and by *You*. It asks `syncLinked()` and `Sync.user`, not `syncState()`, or it would flicker while Firebase starts. *Signed out* shows only once Firebase has answered.
- `js/storage/sync.js`: signing in without a signal says so also when Firebase has started, in place of its raw error.
- Going on from Welcome remembers that an empty account is linked, or its first change from another device would start the questions again.
- `js/ui/weeks-on-plan.js`: `fireSize(count)`, 0 to 5, and the drawing. The size is a class, and the height a variable in em, so the flame follows the number.
- Nothing is saved and no address is new, so `privacy.html` doesn't change.

## Tests

| Test | What it checks |
|---|---|
| `tests/setup.test.js` | Welcome in each account state has the right buttons and one main one; *Save on this device only* goes to the age question; a tap on *Create an account* with no cloud says so and stays |
| `tests/you.test.js` | The notice shows without an account and when signed out of one, and not when signed in, deleting or sandboxed |
| `tests/streak-hold.test.js` | The flame's size at 0, 1, 2, 3, 4, 9, 10 and 104, the same when ill, none on hold, and in the celebration |
| `tests/firebase/app.emulator.mjs` | The button on Welcome makes an account, also when the app was opened again in between, and the answers reach the cloud. A sign-in that loses its signal can be tried again |

I expect no plan, score or stored value to change. Pictures in `docs/design/approved/` of Welcome, *You* and the streak are replaced once the owner approves.

**What can't be tried in a preview:** Google's sign-in works only at the two live addresses. The preview shows the buttons, and a tap says that sync isn't available there. The Firebase tests press the real button, with Google's window replaced. Google's own page on an iPhone, and the way back into the installed app, only the owner can try once it is live.

**Docs that change:** the screen map, decisions, roadmap, README, the guide's topics on weeks and on data, and CLAUDE.md. People who already train never see Welcome: they meet the choice at the top of *You*.

## What the reviews found

**The plan's reviewer:** players with an account would have read that they are signed out while Firebase starts; a first sign-in that lost its signal left Welcome on *Checking your account…*; a double tap could skip the choice; the words in *You* weren't true for someone with a backup. All changed before building.

**The design critic:** the notice in *You* lost its box, the five flames are further apart in height, the disc keeps a rim where it lies over a flame, and Welcome says less.

**The change's reviewer:**

| Found | Now |
|---|---|
| While Firebase was loading, *Create an account* showed nothing, and Google's page could open later over another question | It says *Connecting…*, and is dropped once the player has gone on |
| Wi-Fi that leads nowhere gave a raw error and *Sync error* | It says to check the connection |
| On a phone on its side the celebrated number nearly vanished | The words stand beside it, and the logo is left out |
| The notice in *You* jumped away, also before it was known to have worked | It says *Checking your account…*, folds away, and the keyboard's place is kept |
| *Get started* during the check could start the questions again later | It can't |
| "Being ill or hurt never puts it out" wasn't the whole truth | "once the app knows" |
