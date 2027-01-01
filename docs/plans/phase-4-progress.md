# Phase 4, PR 20: Progress

[Build order](../roadmap.md#phase-4-build-order), PR 20. **Sign-off.** Redraws the Progress tab and puts the [training score](../training-principles.md#streak-and-training-score) on screen for the first time. No training rule changes, so no research section applies.

## Brief

- **Job:** Is my training working? It is for reading, so it has no main button. Each line opens its own page.
- **Match:** `docs/design/approved/today-weeks.png` for the count and the days, `you-list.png` for the rows, and `plan-month.png` for the page as a whole. [Screen map, Progress](../specs/screen-map.md#progress).
- **Real content:** six weeks on plan with a score of 88, four lifts logged for weeks, two rounds of tests, Foundation with 5 of 8 weeks. The longest: 104 weeks, a score of 100, "Barbell Romanian Deadlift", Build with every step. The emptiest: a new player.
- **States to screenshot:** new player, typical, longest, on hold, ill today, one week of history. Each page: typical and empty. Tests closed, due today, and results to correct. Stage in Foundation, Build and Advanced. At 390 and 320 px, both themes.
- **Parts used:** the streak from `weeks-on-plan.js`, `.row.tap`, `.number`, the path's stops, `.choices`, the info button's sheet, `openSheet`. New: **one chart** (`js/ui/chart.js`), because the check-ins' old one is the only one there is. Its line is the disc's flight: teal, with the disc at its end.
- **Motion and haptics:** numbers count up and lines draw when the tab or a page opens (`arrive`). Touching a chart moves the number to that day. An activity that is added or deleted opens or closes its row. Reduce-motion: all of it is just there.
- **Must not change:** saved data, scores, the gates to Build and Advanced, when the tests are closed and the words that say so, what counts as a clean landing.
- **Done when:** the tests below, `check:screens` in both themes and `check:motion` pass, and every part of the old tab is in the table below.

**The owner's feedback** names no point for this pull request, but the ones for every screen apply: what to do shows and why is a tap away (4), one structure for rows (14, 15), one main button at most (16), no grey line that isn't clear (32).

## What changes for the player

**The tab,** from the top:

1. **Weeks on plan,** larger than on Today, with this week filling in. *Answer*, when it is on hold, goes to the question on Today, so there is one place for it.
2. **Training score:** the number out of 100, and its line over the last 12 weeks.
3. **Lifts, Tests, Your stage, Check-ins, History:** a row each, with what it is about, a small line for the trend, and the number that matters most.

**The pages:**

| Page | What it holds |
|---|---|
| **Training score** | The line, and the last 12 weeks, each with how much was done: "On plan", "Not on plan", "Kept your count" for a held week, and "Didn't count" only for one that expected nothing. In sight: days ill, hurt or away never lower it, once the app knows. The info button says what counts |
| **Lifts** | For each lift, the estimated best over time, and the set it came from. The best squat or trap-bar lift next to bodyweight |
| **Tests** | The 10 m sprint and broad jump over time, the last landing check, and when to test. *Test now* is the main button on a good day for what is due, until that day's speed work is begun or something hurts. In sight beside it: after the warm-up, while fresh, and in place of that day's sprints, jumps and landing drills. When the tests are closed it says why, and there is no button, except to correct what was logged today |
| **The tests themselves** | The same questions and rules as the old sheet, as a page. What was typed stays while the app is open, until it is saved or the day ends, and the app says so if midnight drops it |
| **Your stage** | The three stages along the flight path, and under the next one what it needs and how far that is. What Build has added. The override and the ways back are at the bottom, each with its question, as now |
| **Check-ins** | The same charts, with the words the player tapped ("Good", "A bit") instead of 4/5. The table stays |
| **History** | The last four weeks, a row a day with its activities under it, and a tap opens the day. A day left out for illness says "Doesn't count". Older activities are listed below. *Add an activity* is the main button. Its sheet asks for Ultimate, Lift, Run or another name, so that a lift is called one, and takes no day to come. Deleting one offers *Undo* |

**While the streak is on hold, so is the score.** The days that might be excused lower both. The owner's rule is that nobody sees a broken streak before they could explain.

**No notice, no warning, no target.** A score that falls is drawn like one that rises, and a missed week is not crossed out or colored.

## Where the old parts go

| Old | New |
|---|---|
| Lifts table and its text | Lifts. "Week 3 should be heavier" is behind its info button |
| Tests card, results table | Tests |
| Squat ÷ bodyweight | Lifts |
| Your stage, its boxes, bar, steps and text | Your stage. What a trained week is: behind its info button |
| Accelerations done, and what flying sprints wait for | Your stage |
| Check-in charts | Check-ins |
| Missed sessions: last 14 days done, in % | Replaced by the training score |
| Missed sessions: how many, and why weeks are smaller | Plan's week says it already. Also behind History's info button |
| The last ten days, scored | History |
| Activity log | History, and the sheet to add one, which says what a lift does to the lifting weeks |
| "At the start of a speed day, in place of that day's sprints, jumps and landing drills" | In sight on Tests and on the form, as the card on Today has it |
| Earlier landing checks, "under about 5% is noise" | Tests: the list of results, and its info button |
| Advanced "since" a date | Your stage |
| Tracking since | The end of History |

## How

| File | Change |
|---|---|
| `js/engine/streak.js` | `scoreWeeks`: the last 12 finished weeks with their result, share and score, read once. `trainingScore` uses the same sum |
| `js/engine/scoring.js` | `adherenceInWindow` goes: nothing else used it |
| `js/ui/chart.js` | New: one chart, its touch, and the small line for a row |
| `js/ui/progress.js` | The tab |
| `js/ui/progress-pages.js` | New: the pages, in one table like `YOU_PAGES` |
| `js/ui/activities.js` | New: the sheet for an activity, and deleting one |
| `js/ui/check-in-chart.js`, `js/ui/tests.js` | Redrawn from the system's parts |
| `js/ui/panels.js` | The new pages, in `#panel-progress-page`. They wait until they are drawn before they get the keyboard and move, and draw nothing once another page is open. A day opened from History leaves Plan where it was |
| `js/app.js` | Progress is drawn again once the history has loaded, if it was drawn before that |
| `js/ui/weeks-on-plan.js` | The panel can be drawn in Progress, never with its question open; *Answer* there leads to Today |
| `js/ui/why.js` | The keyboard goes back to the button in the same screen, now that two screens can have the same one |
| `breakside.html`, `css/system.css` | The old styles go, the new parts come |
| Docs, README, guide, `privacy.html` if it names a place | New names and places |

**Saved data:** nothing new. An activity is saved as before, with the same fields.

**Opening a past day from History** is the same as opening it in Plan. The tab now loads this week, as Today does.

## Tests

**New:** the score's line agrees with `trainingScore` on each Monday, over random histories; nothing while history loads or on hold; the best of a day, and lifts without a weight; a chart with one point, equal points and gaps; each page empty and full without `undefined` or `NaN`; the words on the check-ins; *Test now* only when `testsClosed` allows it, and the main button only on a test day; the tests are closed, and not the main thing to do, for someone something hurts or who has begun the speed work; the tests' draft, when the day closes them, when another device changes the result, and over midnight; a week that expected nothing and a held one have different words; every page with Back, Forward and a reload; each old part in one new home; an activity saved with the old fields, and *Undo* giving it back.

**Expected to change:** `tabs.test.js` (the homes), `trained-weeks.test.js` (two checks of `adherenceInWindow`), `sore-spot.test.js` and `watch-names.test.js` (the charts' markup), `design.test.js` (old spaces go down), `fitness-tests.test.js` and `scoring.test.js` (the file lists they read). No plan, score or gate test.

## Left for later

- **PR 21:** bodyweight is set in *You*.
- **PR 26:** data older than 400 days is dropped, so a lift's line covers 13 months.

## What the plan review changed

Ten findings, all taken:

1. ***Test now* asked someone to sprint who had just stopped because it hurt,** or who had done the day's sprints. So did the card on Today. Both now wait, with the reason.
2. **The form read "closed" and the saved result only when it opened.** It now reads both each time it is drawn and when it saves, and writes only the answers that were touched. A landing marked *Not clean* is always taken, because that is what takes harder jumps out.
3. **The old card's safety lines had no home.** They are in sight on Tests and on the form.
4. **Pages that load** could land on top of another page, lose the keyboard, or stay empty after the history had loaded.
5. **"Didn't count" was wrong for a held week,** which does count toward the score.
6. **An activity with an old or mistyped date** would have been saved and never seen again.
7. **The streak's question** could have been open in two places.
8. **A day opened from History** would have moved Plan to its week.
9. **The pages' names** have to be known to Back, Forward and a reload.
10. **Four small things** had no home. They are in the table now.

## What the finished change's reviews changed

**The reviewer** found six things that reach players, all fixed and tested:

1. A second device could erase a landing that wasn't clean. Its answer now stays unless the player has seen it and corrects it.
2. Once something hurt, a landing that wasn't clean couldn't be logged. It is now the one thing the form takes then.
3. Right after logging a landing that wasn't clean, Tests offered another go.
4. *Test now* stayed after the day's sprints when nothing was due.
5. Half a landing check that couldn't be finished any more held up a correction.
6. Without a bodyweight, Lifts said "Infinity×".

It also found the keyboard lost on Tests, and a week that counted but said "Didn't count". A tournament day now has its name in History, and an activity dated ahead can still be deleted.

**The design critic** said nearly. Changed: the tab says that a lift's number is an estimate, the bodyweight line can't be read as the weight lifted, the score's line has its dates, and a lift's best has the date of the latest one. **Not changed:** lifts still have no unit, because the app never asked for one. The instructions on Tests stay above the results.
