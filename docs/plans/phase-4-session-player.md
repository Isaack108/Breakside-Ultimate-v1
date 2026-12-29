# Phase 4, PR 12: session player

[Build order](../roadmap.md#phase-4-build-order), PR 12. **Sign-off:** auto-merge stays off and the owner looks first.

## Brief

- **Job:** "What do I do now?" One exercise fills the screen. The one next action is *Done*.
- **Match:** no picture of the player exists. The closest are [a started day](../design/approved/today-started.png), for the big title, the path and the main button, and [a lift's sheet](../design/approved/sheet-exercise-lift.png), for name, dose, notes and rows in a sheet. Screen map: [Session player](../specs/screen-map.md#session-player) and [Grouped parts](../specs/screen-map.md#grouped-parts).
- **Owner feedback:** no point names this pull request. Point 1 (static) applies to every screen: the title grows out of Today, pages slide, and the disc flies along the path at each *Done*.
- **Real content:** Goblet Squat, 2×8, with its notes; Falling Starts with a stop note; a four-drill landing group; the longest name and dose, on an Advanced day at 320 px; a day with one page; a nine-drill warm-up before practice.
- **States to screenshot:** the warm-up, a lift, a sprint with its safety line, a group half ticked, work that has to be pain-free and its question, the whole session, *Something hurts?* for one exercise and for the longest group, after a *Done* with *Undo*, the rest timer running, "Have a good practice", a tournament's warm-up done, an after-practice exercise, and Today after stopping. 390 and 320 px, both themes.
- **Parts used:** `.title-l`, `.title-m`, `.number`, `.button.main`, `.link`, `.round`, `.dock`, `.stops`, `.drill`, `.steps`, `.row.tap`, the sheet, `caution()`, `pillarName()`. New: the header's path, because Today's runs down the page and this one has to fit in a line; and a page's layout.
- **Motion and haptics:** on *Start*, the day's title grows into the first exercise. *Done* gives the tick buzz, the disc moves on along the path, and the next page slides in from the right. Going back slides the other way. With reduce-motion on, each change is at once.
- **Must not change:** plans, scores, exercise IDs and order, how ticks are saved, any safety wording, which exercises have to be pain-free before harder work returns, and Today's lines, which still open and tick in place.
- **Done when:** the checks under [Tests](#tests) pass.

## What changes for the player

1. **Today's main button opens the player.** *Start warm-up*, *Resume: Goblet Squat* or *Start after-practice work*. It no longer ticks anything. *Rest today*, *Mark all done* and the lines on Today stay.
2. **One page for each exercise.** From the top: its pillar and name, the dose as the biggest thing on the screen, any safety note, and one short cue: the first sentence of its how-to. A warm-up shows its steps instead, because they are the work. Then *How to* and *Swap*, which open the exercise sheet, and the rest timer. A lift has its target effort, last time's numbers and the weight log.
3. **Groups are one page,** with a tick for each drill and a tap on its name for its sheet: the warm-up, landings, *Before practice*, mobility, ankles, arm care and optional recovery. Nordics and Copenhagens have a page each, because they have sets.
4. ***Done* ticks the page** and brings the next one the day asks for (`workLeft`, as on Today). So it never leads into optional recovery, or into a throwing drill on a practice day. For work done in sets, that is lifts, Nordics and Copenhagens, it says *All sets done*. After the last one the player closes, and Today shows its finished day as now.
5. ***Undo*** stays under the button until the player moves on. After the last *Done* it is a message on Today for six seconds. In the whole session, each done part has its own *Undo*.
6. **The header** has ✕, the path with the disc where you are, and "2 of 6". Tapping the path opens the whole session, to jump ahead, skip or go back. Before a practice or game it lists only what comes before it.
7. **Leaving is safe.** ✕ and the phone's Back go to Today, which says *Resume*. A weight that was typed and not saved is still there, on Today and in the player, and is saved by *Done* as before. A reload opens the player again.
8. ***Something hurts?*** is on every exercise's page, also while the rest timer runs. It has three answers:
   - *Skip Goblet Squat today*. It stays unticked, and neither the player nor Today's button asks for it again today. *Undo* brings it back. In a group there is one line for each drill.
   - *Make it easier*, which opens the injury limits.
   - *Stop for today*, which goes back to Today.

   *Stop for today* and the advice about pain that the check-in gives stay in sight at the bottom, however many drills are above them. Skipping one from now on stays in the exercise's sheet.
9. **After stopping,** Today says "You stopped for today. What you did is saved." with that advice, *Set limits* and *Carry on*. It has no main button and no *Mark all done*. Finishing the day after that is never celebrated.
10. **Work that has to be pain-free asks first.** On accelerations after an injury or a long break, and easy throws after a sore arm, *Done* opens a question, "Did anything hurt?" *No, nothing hurt* ticks them. *Yes, something hurt* leaves them unticked, skips them for today and opens *Something hurts?* The note beside them stays.
11. **On a practice or game day** the player ends after the warm-up with "Have a good practice", or game, and what waits on Today for afterwards. At a tournament it shows the short warm-up for later games. The work after it opens only from its own button, with "After practice, not before" above it until it has begun.
12. **The screen stays on** while an exercise is showing, where the phone allows it. Not on "Have a good practice", so a phone in a bag goes to sleep.

## Decisions to record

- **The player opens as a page,** like the ones behind You, so the phone's Back, a reload and midnight already work. It is only for today. At midnight it closes, and a page left open yesterday isn't opened again.
- **Where you are isn't saved.** Ticks and skips are, so *Resume* finds the first exercise that is still asked for.
- ***Undo* has no timer in the player.** The screen map says a few seconds. Staying until the next step is easier for a tired player and for a screen reader.
- **A tap in the first half second after the button changes does nothing,** as on Today, so a double tap can't finish a page nobody saw.
- **Skipping in the player is for today,** because that is what "skip this one" means in the middle of a workout. Skipping for good would also change the plan, and could put another exercise in its place on the spot.
- **A weight being typed is a draft until *Done* or *Save set*.** Saving it on the way out would log a lift that may not have been done, and a logged lift stays on the day when a limit would take it out.
- **After the last page the player goes back to what was jumped past,** except work that has to be pain-free: leaving that is an answer.
- **The question about pain comes after the tap on *Done*,** in a sheet with two equal answers. A teal *Done* would be tapped out of habit. The rule itself doesn't change, but this replaces "the button never ticks it", so **the sign-off asks the owner about it by name.**
- **Stopping and skipping are remembered on this device for the day,** like *Rest today*. They change no plan and no score. A second device still says *Resume* and can celebrate. A limit or a check-in reaches both, and *Set limits* is offered right after stopping.
- **Sprints say *Done*.** PR 13 brings *Set done* for them.
- **The rest timer sits above the button in the player** instead of taking its place, so *Something hurts?* is never covered.

## How it is built

- `js/ui/player-pages.js`: which pages a day has, the next one, and the words. No drawing.
- `js/ui/player.js`: draws the player and its sheet, and handles taps. `js/ui/awake.js`: keeps the screen on for whoever asks. The rest timer moves to it, so that a timer that ends doesn't let go of the player's.
- `js/ui/panels.js`: a page called `player`, with its day, so that it isn't opened again on another one.
- `js/ui/parts-list.js`, `js/ui/day-words.js`: the main button only opens. Its walk through the parts goes.
- `js/ui/day-end.js`: a day that was stopped asks for no work, a skipped exercise isn't asked for, and both have a plain finish.
- `js/ui/workout-rows.js`: the draft of a weight.
- All three new files go in `FILES` in `sw.js` and get a `modulepreload` line.
- `js/ui/motion.js`: `growInto`, for the title. The path's disc rides on the end of a `data-bar`, which already moves.

## Tests

- **New: `tests/player.test.js`.** Every exercise of every kind of day is on exactly one page, over many schedules, with Today's order. *Done* ticks its page and nothing else, and *Undo* takes back only what it ticked. The player never ticks gated work without the answer. (*Mark all done* on Today still does, as decided in PR 7.) A page whose exercise is swapped or taken out behind it never has its replacement ticked. What was skipped or hurt isn't asked for again, there or on Today. The warm-up of a practice never leads into the work after it. Stopping removes the button and the celebration, also after *Carry on*. Every note Today shows beside an exercise is on its page. The player closes at midnight, and as soon as the day asks for no work, such as after an ill check-in on another device. A tournament's warm-up ends with its later games. The screen lock is held for the timer and the player separately.
- **Changed: `tests/today.test.js`.** The main button opens and never ticks, so the tests of its walk through the parts go or move to the player's.
- **Changed: `tests/privacy.test.js` and `privacy.html`,** for the stop and the skips kept on this device.
- **Changed: `tests/design.test.js`** only if a count can go down.
- **Changed: `tools/check-screens.mjs` and `tools/check-motion.mjs`:** the player's states, its moves in the tour, a whole day tapped through, double taps, Back, a reload, and a tap while a page slides.
- **No plan or score may change.** Ticks are saved by the same function, so the previous version opens them. `npm run test:firebase` runs because the emulator test ticks a day.

## Docs

Decisions (with *Today's main button never marks work that has to be pain-free first* marked as replaced in part), screen map (Today's button, *Undo*, the player), roadmap, README, the in-app guide, the design system page and `CLAUDE.md`.

## After the reviews

The design critic asked for four things, all done: the weight boxes before the rest timer, a button that says how many drills it marks, an *Undo* that names what it undoes, and the work after a practice as a list with doses. The how-to line is now quieter than the safety notes, a group's size is a small line, and the advice after stopping is right under "You stopped for today".

The change review found eight problems, all fixed with a test: a reload during practice opened the work after it, a group's circle on Today ticked a skipped drill, a typed weight could be logged with another exercise's tick, cancelling the limits left the player open on a day that had ended, the list after a practice had throws the day doesn't ask for, a removed practice still got its goodbye, *Undo* kept the logged weight, and undoing one skip cleared the whole group.

## Not in this pull request

- *Set done*, set markers, and rest and weight between sets: PR 13.
- The summary, session effort after training, and the calm end of a session cut short: PR 14.
- *No gym*, *no field* and time away: PR 15.
- The how-to in the guide gets the player's facts here. Its rewrite is PR 22.

Research sections that apply: none. No training rule changes.
