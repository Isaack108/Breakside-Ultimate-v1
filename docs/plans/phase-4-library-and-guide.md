# Phase 4, PR 22: Library and guide

[Build order](../roadmap.md#phase-4-build-order), PR 22. Not a sign-off. Redraws the two pages under *Learn* in *You*. No training rule changes, so no research section applies. What the guide says about training was checked against [training principles](../training-principles.md).

## Brief

- **Job:** the library answers "How do I do this exercise, and what is it for?" The guide answers "Why does the app do that, and where do I change it?" The next action in both is to tap a row.
- **Match:** `docs/design/approved/progress-lifts.png` for rows that open in place, `you-list.png` for the guide's list, and `sheet-exercise-lift.png` for an exercise's sheet. [Screen map, Exercise sheet](../specs/screen-map.md#exercise-sheet) and [You](../specs/screen-map.md#you).
- **Real content:** about 125 exercises. The longest names and doses: "Lacrosse Ball Trigger Point (calves/glutes)", "Single-Leg Calf Raise (straight + bent knee)", "4x(3 depth jumps + 20m sprint)". The emptiest: a search that finds nothing.
- **States to screenshot:** library closed, one pillar open, with limits, without a gym, a search, a search with no result; the sheet of a plain exercise, a skipped one, one that limits leave out, one from a later stage; the guide's list and every topic. At 390 and 320 px, both themes.
- **Parts used:** `.row.tap`, the opening row of *Lifts*, the dose column, `.input`, `.sheet`, `remark`, `caution`, `.acts`. New: `.guide`, the spacing of a page that is read.
- **Motion and haptics:** a pillar opens and closes in place, the sheet rises, topics slide like every page. Search results are just there, because they change with every letter. Reduce-motion: all of it is just there.
- **Must not change:** exercise ids, order, names and doses, saved data, every safety sentence, and what *Skip it from now on* does.
- **Done when:** the tests below, `check:screens` in both themes and `check:motion` pass, and every part of the old guide is in the table below.

**The owner's feedback** that applies to every screen: what to do shows and why is a tap away (4), one structure for rows of exercises (14, 15), no more than one main button (16; these pages have none), and the triangle only for safety (8).

## What changes for the player

**Library.** It was 9,500 px of tables with six filter buttons on top. Now it is a search box and six rows, one per pillar, with how many exercises each has. A tap opens one in place, with its kinds as small headings. Each exercise is one row: its name, its usual amount on the right, and under the name only what stands in the way today, such as "Left out by your limits", "Needs a gym" or "Comes with Build". A tap opens **the same sheet as on Today**: how to do it, what it is for, and *This hurts* at the bottom.

- **Safety lines that were missing show:** "Stop at any grab or tightness" for sprints, and "Stop if your shoulder or elbow hurts" for throws, as on Today.
- **A skipped exercise has *Bring it back* there.** The sheet on Today still says only that it is skipped.
- **The page says that the amounts are the usual ones,** because the day decides, and a check-in, a limit or easing back makes it less.
- **What an exercise is for is in plain words.** About 50 of these lines were in coach's terms, such as "Supramaximal stride rate" or "Anti-lateral-flexion core strength". The same lines show in every exercise's sheet. None promises more than before, and a few promise less: "speeds recovery" and "ACL-protective" go, because the report doesn't support them for that exercise.

**How Breakside works.** It was one page of 19,700 px and 24 cards. Now it is a list of 19 topics in five groups, each with a line that says what is in it, and each opens its own page. A page starts with what to do, has short paragraphs under headings, and ends with a button to the setting it is about, where there is one.

## Where the old parts go

| Old card | New topic |
|---|---|
| Finding Your Way | *Finding your way*, *Doing a workout*, *Your data and account* |
| The Six Pillars | *The six kinds of training*; the warm-up before a practice to *Practices and games* |
| How the Week Is Built, The Order of a Session, Across Weeks | *How your week is built*; the regular schedule to *Practices and games* |
| Check-In | *The check-in* |
| Weeks on Plan, Missed Sessions | *Weeks on plan and training score* |
| Coming Back After Time Away | The same |
| Getting Stronger | *Lifting* |
| Season Phase | *Your season* |
| Training Goal, Equipment | The same |
| Foundation, Build and Advanced | The same |
| Landing Check & Tests | *Landing check and tests* |
| When a Day Is Different, the end of Kinds of Day | *Changing a day* |
| Kinds of Day, How Hard a Practice or Game Is | *Practices and games* |
| Tryouts & Tournaments | *Tournaments and tryouts* |
| Wearables, Motion and vibration | *Watch, vibration and motion* |
| Rest timer | *Doing a workout* |
| Injuries & Limits | The same |
| Install It as an App, Privacy, cloud sync | *Your data and account* |
| "Every button is big enough for a thumb" | Goes: it told the player nothing |

Every number and every rule about safety stays. What goes is repetition, and descriptions of what the screen already shows.

## How

| File | Change |
|---|---|
| `js/ui/bank.js` | Redrawn. It draws when its page is open, like every other page, so the six places that redrew it in the background no longer do |
| `js/ui/how-it-works.js` | `GUIDE_PAGES`: a title, a line and the words for each topic |
| `js/ui/panels.js` | The topics are pages, with names that start with `guide-`. The library and the guide draw in `drawPlace` |
| `js/ui/workout-rows.js` | `howHtml` goes: the sheet has the steps |
| `js/ui/exercise-sheet.js`, `js/ui/parts-list.js` | Share the amount and the lines on when to stop. The library builds its own sheet from them in the same `#exercise-sheet`, because the one on Today needs a day, its rows and a slot |
| `tools/check-screens.mjs`, `tools/check-motion.mjs` | The states above, and the library and the guide by tap, key, Back and reload |
| `js/data.js` | The lines that say what an exercise is for, and the names of kinds and pillars that only the library shows |
| `css/system.css`, `breakside.html` | `.lift` becomes `.opens`, for both lists. The old styles of both pages go |

**Saved data:** nothing new. Ids, order, names and doses in `js/data.js` stay, which a before-and-after comparison checks.

## Tests

- **New, `tests/library.test.js`:** every exercise shows once, but not the shuttles, which no stage plans; each reason an exercise is out has its words, in the row and in the sheet; the steps in the sheet are those of `howToSteps`; safety lines; *Skip it from now on*, *Bring it back* or neither; the search finds names and uses; no coach's terms in what an exercise is for.
- **New, `tests/guide.test.js`:** every topic is in the list once and has a page, every button leads to a page that exists, and the facts that must not get lost are there: when to see a clinician, pain-free first, never to failure, what a sore spot takes out, when the tests are closed, no lifting 48 hours before an event, what *Skip it from now on* also removes, and the numbers that are constants in the code.
- **Changed:** `limits` (reads the how-to from the library's sheet), `tabs` (the search box's id, and the guide's list), `design` (fewer old styles, and the guide no longer names the triangle), `tools/check-screens.mjs` and `tools/check-motion.mjs`.
- **Expected not to change:** every planner, scoring and limit test. No plan changes, so no before-and-after plans.

## Judgment calls

- **Pillars open in place, topics are pages.** A pillar is a list to look through, next to the others. A topic is read from top to bottom, and Back then closes it.
- **One sheet for an exercise everywhere.** The library's has no swaps, because there is no day to swap it on.
- **The filters go.** Six rows that open do the same with one tap, and the search looks through all of them.
- **No search in the guide.** The line under each topic says what is in it.

**Not here:** the exercise names, some of which are in gym shorthand ("RDL", "CARs", "iso"). They are in players' histories and videos use them. PR 26 can look at them.

## The plan's review

The reviewer found nothing for the owner. What changed because of it:

- **Eight statements in the old guide were wrong** and would have been copied. They are corrected: conditioning the day after a hard practice, practices in the rest before and after an event, which days before a tournament are excused, what shares a day in Advanced, that lift-and-jump pairs are strength work, what limits on pushing and pulling take out of arm care, where a skipped exercise comes back, and that a Lighter day leaves out Nordics and Copenhagens.
- **The *Lighter* mark stays,** in the row and the sheet, because the amount isn't trimmed for limits. So does the barbell step, as *Comes with barbells*.
- **Shuttles stay out.** The counts and the test leave them out on purpose.
- **An open sheet closes when what it says changes,** after a sync or at midnight.
- **A redraw keeps the search, its focus and the open pillars.** They also stay after leaving the page, until the app is closed.
- **Buttons at the end of a topic respect a setting's `when`.** *Lifting steps* and *Vibration* aren't there for everyone.
- **The warm-up's sheet says that some days have an easier version,** because without a day it can't know about a sore spot.
- **The line for Nordics still says that it is the best-proven exercise,** in plain words.

## The change's review

Nothing for the owner. What was fixed:

- **Three effects of a limit say again that they are only on *Skip*:** easy runs in the warm-up, the bike in place of running, and nothing sideways.
- **More that the old guide had wrong or vague is right:** any limit on the legs holds barbells back, which limits take out repeat sprints, and that a sore upper body leaves the rest of the day as it is.
- **Two rules that were lost are back:** when flying sprints are left out, and that a missed day counts as half a day off.
- **The library says when work of the player's own stage hasn't joined yet:** *Not in your plan now* in Build, *Comes in a few weeks* for pulls and flying sprints, and *Comes after barbells* for an Advanced player still on the lifting steps.
- **Dumbbell lifts that the plan has only with a gym no longer say that they need one.** They say that the plan has them only then.
- **The search finds "core", "abs" and "flick" again.**
