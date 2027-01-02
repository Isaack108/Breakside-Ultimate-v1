# Breakside

Ultimate frisbee training app: one HTML page (plus `privacy.html`, which has no script) and plain ES modules, with no build step. The only library is Firebase, copied into `vendor/firebase/`, and the icons are in `vendor/tabler/`.

## Layout

`breakside.html` has the markup and loads `js/app.js`. `css/tokens.css` has every color, size and space, and `css/system.css` the parts built from them. `breakside.html` has none of its own. Imports only go down this list:

1. `js/app.js` starts the app. Nothing imports it.
2. `js/ui/` draws the screens and handles taps.
3. `js/engine/` plans, scores and scales training.
4. `js/storage/` holds all state (`state.js`), saving, sync and backup. It reaches the screen only through `host.js`.
5. `js/data.js` (exercise bank, fixed tables) and `js/util.js` (dates, escaping).

`js/ui/icons.js` also imports the icon drawings in `vendor/tabler/`.

## Commands

Serve locally, then open <http://localhost:8080/breakside.html>:

```bash
python3 -m http.server 8080
```

It has to be served: modules don't load from a file opened directly. Cloud sync works only at the two live addresses, so localhost and previews never touch real data.

Syntax-check every module (no output means it passed):

```bash
for f in js/*.js js/*/*.js; do node --input-type=module --check - < "$f" || echo "in $f"; done
```

Run the tests (Node 22, nothing to install):

```bash
npm test
```

Check for missing imports (needs `npm install`; no errors listed means it passed):

```bash
npm run lint
```

Check the screens for contrast, labels, tap sizes and words cut off, and save pictures of them in `screens/` (needs `npm install`, and `npx playwright install chromium` outside cloud sessions; about 30 seconds):

```bash
npm run check:screens
```

Add a word from a screen's name to check only those (`-- today`), `-- --light` for the light theme, `-- --large-text` for text twice as large (`-- --large-text=135` for another size), `-- --small` for 320 by 568 px, `-- --sight` for color-blindness pictures, or `-- --part=1/3` for a third of the screens.

Tap through the app while things move, with and without reduce-motion, and record both in `screens/` (same needs; about a minute):

```bash
npm run check:motion
```

Add a word from a check's name to run only those, with no recordings (`-- sheet`).

Make the PNG icons again after replacing an SVG in `brand/` (needs `npm install`, and `npx playwright install chromium` outside cloud sessions):

```bash
npm run icons
```

Test sync and the security rules against the Firebase emulators (needs `npm install` and Java 25):

```bash
npm run test:firebase
```

To use sync by hand, run `npx firebase emulators:start --project demo-breakside`, serve the app and open <http://localhost:8080/breakside.html?emulators=1>.

`npm test` records what the planner does today, bugs included, and checks the import rule above. It doesn't draw the screens, so open the app and try what you changed. Test names starting with `LOOKS WRONG` are probable bugs: fixing one means updating its test.

`npm run lint` fails when a file in `js/`, or `sw.js`, uses a name it doesn't declare, import or get from the browser, and gives the file and the name. It catches a missing import in a click handler, which `npm test` can't. It is ESLint with that one rule. The browser names the app may use are listed in `eslint.config.mjs`: add a new one there.

Every pull request runs both sets of tests and the missing-import check (`.github/workflows/test.yml`). Merging to `main` runs them again and deploys to <https://breakside-ultimate-v1.firebaseapp.com> (`.github/workflows/deploy.yml`). `tools/build-site.mjs` first copies the files listed in `sw.js` to `dist/` and stamps the release name; the app itself still has no build step.

To test offline, run `node tools/build-site.mjs`, serve `dist/` and open <http://localhost:8080/breakside.html?sw=1>. Without `?sw=1`, localhost never uses the offline copy.

## Build routine

Follow this for every pull request in a build order, without waiting for the owner except where it says so. The current one is [Phase 5's](docs/roadmap.md#phase-5-build-order). Phase [1's](docs/research/change-plan.md#build-order) and [4's](docs/roadmap.md#phase-4-build-order) are done.

1. **Plan.** Read `docs/decisions.md`, `docs/owner-preferences.md` and the build order. For screens also read `docs/specs/screen-map.md`, and for training changes `docs/research/change-plan.md`. Write the plan to `docs/plans/` (`phase-5-<name>.md` in Phase 5): what changes for the player, the research sections that apply, and which tests and plans you expect to change.
2. **Review the plan.** Start a fresh subagent and have it check the plan against `docs/REVIEW.md`. Revise the plan.
3. **Decide minor choices yourself** from `docs/owner-preferences.md`, and record them in `docs/decisions.md`. Stop and ask the owner only when a choice changes what a player is told to do for safety, changes `docs/vision.md`, or needs the owner's accounts or money.
4. **Build test-first,** and check only what the change can affect (see [What to run](#what-to-run)).
5. **Review the change.** Have a fresh subagent check the finished change against `docs/REVIEW.md`, and fix anything that affects players. Update the docs that need it: decisions, change plan, roadmap, training principles, README and the in-app guide.
6. **Open the pull request** after one full `npm test`, with a table of changed tests and why, and any judgment calls. Then turn on auto-merge, unless [it is one the owner merges](#what-to-run). Watch it until it merges, fix failing checks, and confirm that the deploy worked.

### Screens

A pull request that changes what players see also follows the [`screen-pr` skill](.claude/skills/screen-pr/SKILL.md) ([why](docs/research/ui-craft.md)):

- **Brief first.** The plan opens with the skill's brief, including the image to match and the states to screenshot.
- **Compare with that image.** Screenshot, list the differences, fix them. At most three rounds.
- **Scripts check what can be measured:** `npm run check:screens` for contrast, labels and tap sizes.
- **The `design-critic` subagent runs once** on each **Sign-off** pull request, after the scripts pass. It judges looks; the reviewer still judges safety, data and scope.
- **Approved screenshots go in `docs/design/approved/`,** for the next screen to match.
- **Start each pull request in a new session.** The plan file carries what it needs.

### What to run

GitHub runs the full app tests, the missing-import check and the Firebase tests on every pull request, and nothing merges until all pass. In the session:

| Check | When |
|---|---|
| The test files related to the change: `npm test tests/<name>.test.js` | While building |
| The full `npm test` | Once, before opening the pull request |
| `npm run lint` | Whenever a file in `js/` or `sw.js` changes |
| `npm run test:firebase`, installing Java 25 if it's missing | Only when the change touches sync or saved data |
| Random player histories, and plans compared before and after over many schedules | Only when the planner or scoring changes |
| Smoke check: run `node tools/build-site.mjs`, serve `dist/`, open every tab at phone size and confirm there are no console errors | Always, except when only `.md` files change |
| `npm run check:screens`, in both themes, and once with `-- --large-text` | Only when what's on screen changes |
| `npm run check:motion` | Only when something moves, buzzes or redraws differently |
| Full click-through of the changed screens at phone size | Only when what's on screen changes |

**Keep both reviewer passes,** on the plan and on the finished change. They find the most.

**Keep the reviewer lean.** Skip it when a pull request changes only `.md` files. Give it the plan, the diff and the names of the research sections that apply, not the whole report.

**Auto-merge** goes on for every pull request, build order or not, unless it:

- changes `firestore.rules`
- needs a step from the owner in a console or in settings
- has an open safety question, including a reviewer finding that affects players and isn't fixed
- is marked **Sign-off** in the [Phase 5 build order](docs/roadmap.md#phase-5-build-order): add the label `sign-off`, which publishes a preview, post the [sign-off pack](docs/roadmap.md#sign-off) and wait for the owner's yes

Leave those for the owner, and say why in the pull request.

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
- **Don't edit `vendor/`.** `tools/vendor-firebase.mjs` makes `vendor/firebase/` from the version in `package.json`, and `tools/vendor-icons.mjs` makes `vendor/tabler/`: add an icon's name there and run it.
- **Every color, text size, corner and duration goes in `css/tokens.css`,** for both themes. Pillar colors are drawn only by `js/ui/icons.js`, which adds the icon and name. `tests/design.test.js` checks both.
- **The theme is decided only by the script in the head of `breakside.html`,** before anything is drawn. `js/ui/theme.js` saves the choice, on this phone only, and calls `window.showTheme`. Nothing else may ask for `prefers-color-scheme`. A logo goes in the page twice, `on-dark` and `on-light`, and `privacy.html#light` is the privacy page in light. What lies above the strip under an iPhone's clock (`body::before` in `css/tokens.css`) has to be readable there itself.
- **Only `js/ui/motion.js` animates.** Call `watch(el)` before a redraw and run what it returns after it, or use `fold`, `glideTo` and `arrive`. Rows and cards need a `data-part` key, or they jump. `fillScreen` is only for the tap that finishes today: it lies over a page that is already done, and anything that saves an answer under it checks `tappedThrough`. `tests/motion.test.js` fails on any other animation, timer length or smooth scroll.
- **`js/ui/panels.js` knows where the player is.** Open a page with `openPage` and a tab with `showTab`: it draws them, keeps the scroll height and keeps the browser's history in step. A new setting gets a line in `YOU_PAGES` in `js/ui/you.js`. One that opens a sheet, like the limits, has `opens` there and no page. Open a day with `openPage('date', dateStr)` and go from one to the next with `turnTo`. `renderDay` draws it in `#panel-date`, and today's tab in `#panel-day`: only one has its parts at a time, so ids stay unique (Plan's week, under it, has its own), and `dayPanel()` says which.
- **Plan's week shows no exercises.** `js/ui/week-words.js` says how the week and each day is, `js/ui/week.js` draws it, and `js/ui/edit-week.js` fills it in. What a rule says about an exercise goes in the parts list or the exercise's sheet. What it says about the week is a reason in `weekLevel`, with what to do in `does`, which never hides. What must not be missed for safety today is also in `adviceToday`.
- **Plan's month is `js/ui/month.js`,** and an event's page `js/ui/events.js`. The month never calls `loadWeekData` for a past week, because that can score it. An event page's id is in `id`, never in `on`, which is a date everywhere. `openAnswers` says what can still change once an event has begun: anything new there must not change a day that is over. The draft holds what is typed, and `eventFrom` writes only the fields that were touched.
- **Progress is one list, and each row opens a page** in `PROGRESS_PAGES` in `js/ui/progress-pages.js`. They show what was saved: nothing there may score, plan or call `loadWeekData` for a past week. `js/ui/chart.js` draws the only kind of chart. A page that loads checks that it is still the open one before it draws. The tests' form keeps only what was touched, and saves a landing that wasn't clean even while the tests are closed.
- **The pages in *You* are choices that save with a tap.** What prevents injuries stays in sight there, and only the rest goes behind `leadHtml`'s info button. The year ahead (`seasonsAhead` in `js/ui/season.js`) asks `seasonNow` about weeks to come, so nothing it calls may save. `paintOnlyHere` in `js/ui/sync-card.js` draws the notice at the top of the list: nobody with an account may read there that they are signed out before Firebase has said so. `accountBody` and `backupText` in `js/ui/sync-card.js` take the state they draw, and only *Synced* means that the cloud has everything.
- **Setup is `js/ui/setup.js`,** and who is asked what is in `js/engine/setup.js`. It lies where the tabs do until `settings.setupDone` is set, and never starts while the app is open. Each question is a page named `setup` with its own `id`. The end of Welcome is `startWaysHtml`, by how far an account is, and always has a way to start that needs no signal. Until setup is done, `scoresFrom` keeps every past day from being scored. A new setting that the plan needs from the start gets a question there, and a line in `stepsFor` for people who already train. Tests and tools open the app with setup done: pass `setup: true` to see it.
- **The loading screen is in `breakside.html`,** and `liftLoading` in `js/ui/motion.js` takes it away. Nothing may wait for it or hold it up, and any new way of failing to start has to remove `#loading` or say so on it, or it covers the message.
- **The welcome line is `js/ui/welcome.js`.** A sentence shows only on a day that nothing has changed: a new rule that makes a day smaller, or works around pain, goes in `isAsPlanned` or `isWell` there. Each sentence has to stay true until the day is done, because the line must not go with a tick.
- **The guide is `GUIDE_PAGES` in `js/ui/how-it-works.js`,** one page per topic, named `guide-…`. A rule that changes is put right there too, in the topic it belongs to and nowhere else: `tests/guide.test.js` holds the facts about safety. The library is `js/ui/bank.js`: `libraryStates` says why the plan leaves an exercise out, and its sheet is `librarySheetHtml`, drawn in Today's `#exercise-sheet`.
- **The player asks "Did anything hurt?" before it ticks work that brings harder work back.** `liftsALimit` in `js/ui/day-words.js` lists it: a new rule that waits for a tick goes there.
- **The player's pages come from `js/ui/player-pages.js`,** their sets from `js/ui/player-sets.js`, and `js/ui/player.js` draws them. A rest it starts in `js/ui/rest-timer.js` is for one exercise, and `checkRest` ends it when that is no longer asked for. What was skipped or stopped because it hurts is in `js/ui/day-end.js`: anything new that asks for work goes through `workLeft` or `asksForWork` there. `dayEnd` there says how a day ends, and on a practice or game day the effort answer (`js/ui/day-effort.js`) is what says it was played. An answer must never take a warm-up away: `untickedWarmUp` asks about it instead. Only `keepAwake` in `js/ui/awake.js` keeps the screen on.
- **New sheets open with `openSheet` in `js/ui/sheet.js`,** which handles every way out: swipe, tap outside, Escape, Back and `data-way-out`. An exercise's is `js/ui/exercise-sheet.js`, and its swaps come from `swapChoices`. What lies under a sheet gets `inert` on each `.screen` itself, never on `.wrap`: after that, Chrome sometimes took no taps on a screen that slid in later.
- **A row with one exercise has its name, and one with several their group's.** `partsOf` in `js/engine/parts.js` names them, and numbers go in the `--dose` column with their unit under them (`doseHtml`). Each screen has one main button, whose words say its state; the rest are plain `.button`s in `.acts`.
- **The rest sound is `js/ui/rest-sound.js`.** It plays a sound file, because Web Audio alone stayed mute on the owner's iPhone: don't make Web Audio the first way again. No sound from a web page leaves the music playing there: files, Web Audio, both of Safari's mixing settings and speech were all tried. So *No beep* asks for no sound at all. A tap has to unlock it: call `primeSound()` in any tap that starts or goes on with a rest, before anything that waits. The file runs muted from two seconds before the end. Unmute it only just before the beep, because that is what stops the player's music, and an iPhone can't be told to start it again. Only a real iPhone shows whether it is heard, with *Test rest sound* in *You*.
- **A question is `choose` in `js/ui/sheet.js`,** never the browser's `confirm`. Give the answer that changes nothing `out: true`: it is what a swipe, a tap outside, Escape and Back answer. Without one the question stays. The second tap of a double tap answers nothing. After it, check that what it was about is still open. The check-in and the limits decide for themselves when they close, and use `raise` and `lower`.
- **Text can be twice as large.** Sizes are in rem. Big ones are capped by the screen's width in `css/tokens.css`. The head's second script sets `data-text="large"` where things need to go one under the other: those styles are in the "large text" part of `css/system.css`.
- **Players never read the code's names,** such as Orange, RPE, deload or unit. `tests/names.test.js` fails on them; the list is in `tests/old-names.mjs`. `js/ui/effort.js` turns the planner's RPE into words.
- **What to do shows, and why is a tap away.** `whyLine` in `js/ui/why.js` draws the line and its info button. The triangle (`caution`) is only for a safety instruction, which never hides; other notes use `remark`. `tests/design.test.js` checks who has it.
- **How the player or a day is doing is a row in `js/ui/status-card.js`,** which opens a sheet. A row shows only when it applies, and *Change today* is always last. Anything new that a player can say about one day is a row in its sheet, `js/ui/change-day.js`, for Today and Plan alike: every answer there needs an *Undo* that `dayAsItIs` and `undoDay` cover. Once `isDayOver` (`js/ui/day-end.js`), the check-in and *Change today* go from the Today tab, but not from today's page in Plan, and the way to set limits stays. How much of the plan the day is stands beside its length, from `js/ui/day-level.js`. Safety instructions stay outside the card. The check-in's sheet (`js/ui/readiness.js`) saves by itself: there is no *Save*, and `saveSheet` waits for every answer.
- **The streak and the training score are worked out in `js/engine/streak.js`,** each time, from the days' scores. Save nothing about them except which week was celebrated (`settings.weekCelebrated`), and let no rule of the plan read them. Show a count only after `streakHold`: it is on hold, never 0, until the player says what kept them away. `js/ui/weeks-on-plan.js` draws it, with a flame round the number from two weeks (`fireSize`), which never goes out for a day that was ill or hurt. What a day expects and how this week's days count come from `scoring.js` and `dayCounts` in `week.js`. A day something was skipped or stopped because it hurt, or a limit was set, is a key of its own, `hurt:<date>` (`saveHurt` in `state.js`).
- **A buzz goes through `js/ui/haptics.js`:** `buzz()` for Android and `feelTap(button)` for iPhones, after each redraw. Never rely on it: many phones have none.
- **Shared state is reassigned only where it is declared.** Other modules read `todayStr` or `events` directly but change them through a setter (`setToday`, `setEvents`).
- **A new file in `js/` needs a `modulepreload` line** in the `<template>` of `breakside.html` **and a line in `FILES`** in `sw.js`, and top-level names must be unique across all modules. The tests check all three.
- **A file that isn't in `FILES` is not published.** That goes for logos, icons and fonts too.
- **Logos come only from `brand/`,** by file name. Never draw one in the code. `brand/README.md` says what each file is for.
- **Nothing the app needs to start may come from another site.** It would fail offline, or hold up the page on a weak signal.
- **New saved data, or a new address the app contacts, has to be on `privacy.html`.** `tests/privacy.test.js` catches new keys, addresses, settings, and check-in, event, test, activity and limit fields, but not every nested one.
- **Every exercise needs a `LIMIT_TAGS` entry**, or injury limits won't remove it. Leave one out only on purpose, for work that is safe under every limit (mobility, easy bike).

## Decisions

Read [docs/decisions.md](docs/decisions.md) before touching hosting, sync, storage or backup. In short:

- Raspberry Pi is retired. Hosting is Firebase Hosting on the free Spark plan, at `breakside-ultimate-v1.firebaseapp.com` and `breakside-ultimate-v1.web.app`.
- It must work offline as an installed PWA, so `sw.js` caches the page and every file in `js/` as one versioned set.
- Firestore is the source of truth for signed-in players, with its offline cache on. `localStorage` is the copy the screen reads.
- Strava support is gone. Activities are logged by hand.
- Old data doesn't need to be kept or migrated. This doesn't override the ground rule that new data must open in the previous version.

## Where things are written down

- [docs/vision.md](docs/vision.md): v1.0 scope and release criteria.
- [docs/owner-preferences.md](docs/owner-preferences.md): what the owner wants, for deciding as they would. Change it only when they say so.
- [docs/specs/screen-map.md](docs/specs/screen-map.md): every v1.0 screen and how they connect. `docs/design/` has the mockups and logo concepts, which the app never publishes.
- [docs/brand-brief.md](docs/brand-brief.md): the logo, colors, type and motif, written for a designer.
- [docs/REVIEW.md](docs/REVIEW.md): what the reviewer subagent checks.
- [docs/research/ui-craft.md](docs/research/ui-craft.md): how to get polished screens out of Claude Code, and the pillar colors' contrast and color-blindness numbers.
- [docs/clinician-review.md](docs/clinician-review.md): every piece of injury and illness wording, and the questions for a clinician. Change the quote there when you change the words in the app.
- [docs/release-audit.md](docs/release-audit.md): the checklist for v1.0.
- [docs/research/timer-alerts.md](docs/research/timer-alerts.md): ways to alert a locked phone, what they cost, and the trial.
- [docs/google-sign-in-privacy-link.md](docs/google-sign-in-privacy-link.md): the owner's steps in Google's settings.
- `docs/plans/`: the plan for each build-order pull request, from PR 10 on, and for each part of Phase 2.
- [docs/roadmap.md](docs/roadmap.md): the phases that lead to v1.0, and which are done. Update it when a phase starts or finishes.
- [docs/training-principles.md](docs/training-principles.md): why each training rule exists and how sure we are of it. Update it whenever a rule or number changes.
- [README.md](README.md): user guide. Keep it matching the app.
