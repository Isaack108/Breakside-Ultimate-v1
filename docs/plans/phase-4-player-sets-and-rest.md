# Phase 4, PR 13: sets and rest in the player

[Build order](../roadmap.md#phase-4-build-order), PR 13. **Sign-off:** auto-merge stays off and the owner looks first.

## Brief

- **Job:** "Which set am I on, and when is the next one?" The one next action is *Set done*. While resting it is to rest.
- **Match:** [a lift in the player](../design/approved/player-lift.png) for the exercise and the weight log. No picture of the big timer exists: the disc comes from [the rest bar](../design/approved/rest-timer-resting.png). Screen map: [Session player](../specs/screen-map.md#session-player).
- **Owner feedback:** no point names this pull request. Point 1 (static) applies: the mark of the set just done grows into the disc, the disc drains, and the marks fill.
- **Real content:** Goblet Squat, 2×8; Falling Starts, 6×10 m, with its stop note; one set of Nordics; an Advanced contrast lift, "4×(3 squat @85% + 3 jumps)"; Max Velocity Sprints, 4–6 sets with 4 minutes of rest; accelerations that have to be pain-free.
- **States to screenshot:** before the first set, resting on a lift and on a sprint, the second set, the last set of a range, the weight log empty and filled in from last time, a lift done and looked back at, one set only, the longest name and dose, the bar when another exercise is on screen, and Today with a lift half done. 390 and 320 px, both themes.
- **Parts used:** `.title-m`, `.number`, `.button`, `.link`, `.dock`, `caution()`, `pillarName()`, the number boxes. New: the set marks and the big disc, because nothing shows sets or time yet.
- **Motion and haptics:** *Set done* buzzes, its mark fills, and the disc grows out of it. The disc drains without a break. When the rest ends it closes and the next set is there. With reduce-motion on, each change is at once, and the disc and the time go down once a second.
- **Must not change:** plans, scores, exercise IDs and order, what a tick or a logged weight looks like in saved data, safety wording, and which work asks "Did anything hurt?".
- **Done when:** the checks under [Tests](#tests) pass.

## What changes for the player

1. **Lifts, sprints and jumps with full rests, Nordics and Copenhagens go set by set.** Under the dose is "Set 2 of 6" and a mark for each set. *Set done* fills one and starts the rest. The last one finishes the exercise. Everything else keeps its one *Done*: warm-ups, landings, throws, cutting drills, build-up runs, ankles, arm care and conditioning.
2. **While resting the screen is the timer:** the exercise's name, a big disc that drains with the time in it, and under it the next set and how much it is. Safety notes, target effort and last time's weight stay in sight. *Skip rest* and *+30 s* look the same, because the thing to do is rest. When the time is up it beeps, Android phones buzz, and the next set is on the screen with no tap.
3. **It counts from the clock,** so it is right after the phone sleeps, after closing the player and after a reload. On any other screen the bar shows it, as now.
4. **After a lift's last set** the lift is ticked, and the page asks "What did you lift?": weight, reps and how hard, filled in from last time. *Save* or *Skip*. There is still one entry per lift. The boxes are gone from the page before that, so the page of a lift is only the lift. Push-ups and glute bridges don't ask, because they have no weight, unless one was logged before. A lift that is done has *Log weight*, or *Change weight*.
5. ***All sets done*** is a quiet link beside *How to*, for someone who left the phone in the bag. On a range, such as 4–6 sprints, it is also how to stop at 4, 5 or 6: after the fourth, the page says "Set 5 of 6, only if you are still fresh", with *Finish at 4* and *Set done* the same size.
6. ***Undo set 2*** takes back the last tap. After the last set it unticks the lift too, and takes back the weight.
7. **Sets are kept on this device for the day,** by exercise, so ✕, a reload or a look at another exercise loses nothing. Today and the whole workout say "1 of 3 sets done", and the main button says *Resume*.
8. **A rest ends when its exercise is no longer asked for:** skipped, stopped, ticked on Today, swapped, taken out by a limit or an Easy day, or left over from yesterday. No beep calls the player back to work that has gone.
9. **Today keeps its main button while a rest runs,** with the timer above it. Until now the timer hid the button, so closing the player during a rest left no way back to it but *Stop*.

## Decisions to record

- **Which work goes set by set is read from the dose:** the pillar is Strength or Speed, or it is a Nordic or Copenhagen, and the dose starts with a number of sets ("6x10m"). Cuts are given in reps, and build-up runs have a walk-back rest, so both keep *Done*. Deceleration Sprints go set by set, because their how-to says to recover fully between runs.
- **A set of a one-sided exercise is both sides.**
- ***Skip rest* isn't teal.** A big teal *Skip rest* would push players through the rest that sprints and lifts need. On this one screen there is nothing to do.
- *Changed by [the owner's second look](#the-owners-second-look): Copenhagens rest 60.* **Nordics and Copenhagens rest 90 seconds, not 30** (our judgment, tier C: the report gives no number). Until now the timer only offered 30 seconds and the player started it. Now it starts by itself, so its length is advice, and hard slow lowering needs more. The *Start* buttons on Today and in the sheets offer 1:30 too. The other rests don't change.
- **The last set ticks the exercise before the weight is asked,** so closing the app there loses only the weight.
- **"Did anything hurt?" comes after the last set** of work that has to be pain-free, as before. The set counts whatever the answer is. Closed without an answer, the button says *All sets done* and asks again. *Something hurts?* is there after every set and during the rest.
- **When a check-in or a limit cuts the sets** below what is done, the button says *All sets done* and finishes the exercise. Nothing asks for more.
- **A swap starts at set 1,** and going back finds the sets that were done.
- **The first set settles the day, as a tick does,** so a change of schedule in the middle of a workout can't rewrite it. It scores nothing and doesn't reach another device.
- **The player's tick replaces the count,** so unticking the lift starts at set 1. A tick on Today keeps the count. *Undo* in the player goes back to the set before the last.
- **A tap in the half second after the page changes by itself does nothing,** so a finger on *Skip rest* when the rest ends can't count the next set.
- **A lift that is half done has *Log weight* as well,** for someone who stops there.
- **What was typed in the log is lost by a reload,** as on Today. The lift stays ticked.
- **If the sets had different weights, save the heaviest.** The page says so.

## How it is built

- `js/ui/player-sets.js` (new, so also in `FILES` and `modulepreload`): which work has sets, how many are done (`metaSet('setsToday')`), and the marks, the rest and the weight log as HTML.
- `js/ui/rest-timer.js`: a rest knows which exercise it is for, is kept on the device while it runs, paints the big disc as well as the bar, and hands its end to the player when that is showing it.
- `js/ui/player.js`: an exercise's page has three views: the work, the rest and the log. `js/ui/player-pages.js`: `doneLabel` takes the sets.
- `js/ui/workout-rows.js`: saving the number boxes from a button outside them.
- `js/ui/parts-list.js` and `js/ui/day-words.js`: "1 of 3 sets done" and *Resume*.

## What the design critic changed

*All sets done* is quiet and on its own line. The page of the weight says "2 of 2 sets done" with its marks full, so the last tap is seen to count, and its three boxes are one below another. While resting, how much the next set is stands out more, the links beside *How to* are quiet, and *Finish at 4* is one of them. Left as they are:

- **Max Velocity Sprints name no distance,** because their dose has none.
- **The rest bar on Today keeps the exercise's name.** A rest started by hand can be for another exercise than the one on the button.

## What the change review found

A rest went on after a check-in with pain on Today, because only the player looked at the day again. Now Today and Plan do too, and so does the timer itself right before it beeps. Also fixed: *Undo* named one thing and undid another, *Resume* and a reload left the lift in progress, a skipped range still asked for sets, a finished range said six of six, *Undo* after unticking crashed, and the sound didn't come back after a reload.

## What the owner asked to change

On 2026-12-30, after the first preview: [points 4 to 13](../specs/screen-map.md#owner-feedback-to-address). This pull request answers 4 to 8, all on Today, and writes down 9 to 13 for Plan. The choices within them are in [decisions](../decisions.md#instructions-stay-in-sight-and-explanations-are-a-tap-away).

- `js/ui/why.js` (new): a line with an info button, and its sheet.
- `practiceNotes` in `js/engine/check-in.js` splits the practice advice into what always shows, what helps, and why. Plan still shows the first two as one text.
- `returnNotes` in `js/engine/time-away.js` splits into how far along easing back is and what has to wait. Only the second has the triangle.
- No plan, score or saved field changes.

## The owner's second look

On 2026-12-30, after trying it on an iPhone: [points 14 to 19](../specs/screen-map.md#owner-feedback-to-address). The choices are in [decisions](../decisions.md#one-kind-of-row-one-main-button-and-a-rest-that-ends-out-loud).

- **Job:** Today and the workout read as one list and one next action, and nobody misses the end of a rest.
- **Match:** the approved Today, with the rows, numbers and buttons the owner described.
- **Real content:** "Dumbbell Romanian Deadlift", "Single-Leg Balance Reach", 3×20–30, 10×100, and a group half done, at 390 and 320 px.
- **States to screenshot:** each kind of day, a group open, an exercise open, *Change today* open, the rest, *Go*, *Rested*, *Finish exercise*, *Finish workout*, the bar when it is over, and the sound page.
- **Motion and haptics:** one flash and a long vibration at the end of a rest. With reduce-motion, no flash: the teal disc and *Go* say it.
- **Must not change:** plans, scores, what syncs, safety wording, and that pain-free work asks before it is ticked, also from the whole workout.
- **How:** `js/ui/rest-sound.js` (new) has the sound and its page in *You*. `viewOf` in `js/ui/player.js` has a fourth view, *go*. `flash` is in `js/ui/motion.js`. `splitDose` gives every number a unit. `.line-open` in `css/system.css` is a grid with a `--dose` column.
- **The design critic** had the bar's *Go* stand alone, the drills of a group start at the same edge as the rest, "reps a side" and "of 4 done" under the numbers, and *+30 s* beside *How to*. Left as they are: *Set 5 done* stays small, because the owner asked for one main button, and the instructions under a row stay in sight.
- **The change review** found that a limit set during a rest still called the player to the set it had taken out. Now it ends the rest. Also fixed: *Go* left out how to do the set, the bar said *Go* after enough sprints, a sound turned on during a rest stayed silent, and a skipped rest could say *Go*. `npm run check:motion` found that marking all sets from the whole workout did nothing.
- **Can't be tested here:** the sound on a silent iPhone, and whether music starts again after it.

## The owner's third look

On 2026-12-30: the check-in pill, the day line and the injury card look like three kinds of control and take up a lot of space ([points 20 and 21](../specs/screen-map.md#owner-feedback-to-address)). The choices are in [decisions](../decisions.md#what-is-going-on-with-you-is-one-card).

- **Job:** one card answers "what's going on with me today?" It stays quieter than the main button.
- **Match:** a grouped settings list, in our own parts: `.panel`, and the `.row.tap` that *You* uses (name, value, chevron), with an icon in a fixed column on the left.
- **Rows, and only those that apply:** the check-in ("How do you feel?", then "Check-in · Low, sore spot"), the day ("Today · Lighter day"), whatever else changed it (less conditioning after low weeks, nothing hard for speed, easier throwing), and "Injury · 2 limits" on Today's own day. Each opens its sheet: the check-in, the reasons, the limits editor.
- **For comparison:** one summary line that opens one sheet with all three sections. It was built in a copy, for the pictures. The owner picked the card.
- **Stays outside the card, in full:** the practice instruction, medical advice, "see a clinician", what has to wait while easing back, and throwing that waits for a day without pain. When an ill or hurt player should rest, that comes above the card.
- **The check-in moves into its sheet.** Answering in place goes, with *Back*, *Skip* and "not saved yet": the sheet has *Save*, says what the day becomes before it saves, and holds the watch numbers and note. Every way out with new answers asks first, also the phone's Back, or an "I'm ill" could be lost. *Cancel* on a day without a check-in takes the dot off the tab, as *Skip* did. *Something hurts* opens the sheet. This costs two more taps a day, which the owner has to hear.
- **At midnight** an open check-in sheet for the day that is over closes, so a morning's answers can't be saved to yesterday. *Save* does the same in the minute before the app notices. One opened in Plan for an earlier day stays.
- **Real content:** "Awful, sore spot", "Around your sore spot", all rows at once, at 390 and 320 px, in both themes.
- **States to screenshot:** before a check-in, after one, Easy with limits, a sore spot, a practice with a sore arm, ill, a past day, a day after low weeks, and the end of a day.
- **Motion:** a new row opens in place and a changed value slides in. With reduce-motion, neither.
- **Must not change:** plans, scores, what is saved and synced, safety wording, and that pain or one sore spot offers the injury limits after saving.
- **Done when:** every row is at least 44 points tall and the same height, nothing is cut off at 320 px, and each row opens its sheet and gives the keyboard back.
- **Tests expected to change:** the check-in row, midnight, and the injury line in `tests/today.test.js` and `tests/midnight.test.js`, and the check-in steps in `tools/check-screens.mjs` and `tools/check-motion.mjs`. No plan or score test may change.
- **What the plan review found:** the phone's Back left the app from an open check-in, *Cancel* dropped answers without asking, *Save* just after midnight went to the old day, and the limits editor didn't give the keyboard back. All are in the points above.
- **What the change review found:** a double tap on *Save* closed the injury limits that open after pain or a sore spot, a row called less work before a tournament "Speed", advice after time away with an illness came below the card, and the keyboard lost its place if Today was redrawn under a sheet. All are fixed.
- **What the design critic changed:** the first row has a value before a check-in ("Check in"), "Easy day" under "Practice day" became "Only easy work", the practice's intensity hides when the player should rest or only throw, and the notes around the card line up with its columns. It would pick the card. Left as they are: values are one size smaller under 360 px, because they wrapped at full size; "Conditioning · Less this week" keeps its own row, because it isn't today's check-in that decides it; and labels stay heavier than values, as in *You*.
- **Pictures:** before, the card and the line side by side, before a check-in, on a full card, and what each opens.

## The owner's fourth look

On 2026-12-30 ([points 22 to 24](../specs/screen-map.md#owner-feedback-to-address)): the card, a check-in in three taps, and a rest sound that leaves music playing.

- **Check-in:** the last answer saves and closes the sheet, and a message offers *Undo*. A second look at a saved one stays open and saves each change. An unfinished one still asks before it closes, and still isn't saved after midnight.
- **Sound:** mixed with music unless the player chooses otherwise. An iPhone on silent then mutes it. What Safari allows is in [decisions](../decisions.md#one-kind-of-row-one-main-button-and-a-rest-that-ends-out-loud). A saved choice of *always*, which only the preview had, counts as no choice.
- **Must not change:** plans, scores, what syncs, and that nobody who says that they are ill or hurt loses it to a stray tap.
- **What the change review found,** all fixed: *Plan* didn't say when not to train after an "I'm ill", the guide still said that the beep plays on silent, the limits weren't offered when an earlier answer had already asked for them, a half-typed note could save the answers again after *Undo* or after midnight, and *Undo* could close limits that were being marked.
- **Tests:** `tests/today.test.js` (saving and undoing), `tests/player-sets.test.js` (the sound), `tools/check-motion.mjs` and `tools/check-screens.mjs` (the sheet without *Save*).

## The owner's fifth look

On 2026-12-30 ([points 25 to 29](../specs/screen-map.md#owner-feedback-to-address)): a start beep that stopped the music, and five changes on Today.

- **Job:** Today says how big the day is and why, in one line, and everything that changes it is in one card. The next action is still *Start workout*.
- **Match:** Today as it was, and `docs/design/today/a-flight-path.html`. The preview uses its icons, names and numbers.
- **Real content:** "Within your limits", "Around your sore spot", "Conditioning day" and "Small-Sided Games (3v3)", at 390 and 320 px, in both themes.
- **States to screenshot:** before a check-in, Lighter, Easy with limits, limits only, a sore spot, a practice, ill, rest, finished, a past day, the *Change today* sheet, and the limits over the check-in.
- **Motion:** a changed level slides in, as a changed row does. The new sheet moves like the others.
- **Must not change:** plans, scores, what is saved and synced, safety wording, the 12 body areas with *Easier* and *Skip*, and that pain or one sore spot offers the limits.
- **Done when:** nothing plays when a rest starts, whatever is chosen. The level is at least 44 points tall and works with a keyboard. Every area and choice can be set from the check-in, and its first answer is still there after.
- **Sound:** what went wrong and what an iPhone allows are in [decisions](../decisions.md#one-kind-of-row-one-main-button-and-a-rest-that-ends-out-loud). A choice of *Always play* made in the earlier preview counts as no choice, so that nobody's music stops by surprise.
- **Found while building:** the limits opened behind the check-in, where they couldn't be tapped.
- **What the design critic changed:** the preview had Today's path and big numbers, and read as more of today's work. Now it is smaller and quieter, "Tomorrow" is brighter, and the day's own pillar is the big icon. The length and level fit on one line at 320 px. The limits button is apart from the answers and drawn as an outline. In *Change today*, only the limits row mentions hurting. Left as it is: the length is as bright as the level, because the owner asked for both.
- **What the change review found,** all fixed: the preview offered sprints to someone in pain today, a double tap on *Mark all done* saved an effort nobody gave, "Full day" showed near a tournament and after low weeks, coming back from another app could leave a rest silent, a beep the phone held back could play in the next rest, two beeps close together cut each other off, a reload left the phone's Back a step behind, and the limits could open twice.
- **Tests:** `tests/player-sets.test.js` (nothing sounds at the start), `tests/today.test.js` (the level, the card, the preview), and `tools/check-motion.mjs` (all 12 areas from the check-in).

## The owner's sixth look

On 2026-12-31 ([points 30 to 32](../specs/screen-map.md#owner-feedback-to-address)): no rest sound at all, exercises in Tomorrow, and grey text that wasn't clear.

- **Job:** a rest that is heard on the owner's iPhone, on silent too, and a way to check it there in seconds.
- **Match:** the first version's sound (6a074fa), and Today as it is.
- **States to screenshot:** *Rest alert* before and after a test, Tomorrow for a training day, a practice and a rest day, and the grey line on each kind of day.
- **Must not change:** starting a rest makes no sound, plans, scores, what is synced, and safety wording. "See below when it is safe to train again" only points to the advice.
- **Done when:** the file is what plays by default, the tap that starts a rest unlocks it, a recording of the page has three beeps at the end of a rest and nothing at its start, and no exercise is named in Tomorrow.
- **Sound:** what we know and don't is in [decisions](../decisions.md#one-kind-of-row-one-main-button-and-a-rest-that-ends-out-loud).
- **What the change review found,** fixed: Tomorrow left out a tournament's name, "You need a gym" was wrong on days that dumbbells cover, a phone that refused the sound once was moved to the second way unasked, and a file the phone held back could play in the next set. Also found: on a stopped day the grey line was drawn over the one above it.
- **Tests:** `tests/player-sets.test.js` (what a rest asks of the phone), `tests/today.test.js` (Tomorrow and the lines), and a recording of the page through *Set done* and through the test.

## The owner's seventh look

On 2026-12-31 ([points 33 to 36](../specs/screen-map.md#owner-feedback-to-address)): the beep plays in every case, the music stops a second before it and doesn't come back, and a finished day still asks how you feel.

- **Job:** a rest that ends without costing the player their music, and a finished day that asks for nothing but what could still hurt.
- **Match:** *Rest alert* and the finished day as they are. The whole-screen *Go* uses the full teal and giant type of `docs/design/today/b-jersey.html`.
- **States to screenshot:** *Rest alert* with each choice, *Go* over the whole screen, and a finished day: plain, with limits, sore, Easy, and after a practice.
- **Must not change:** starting a rest makes no sound, the version that was heard stays as way 2, plans, scores, what is synced, and safety wording.
- **Done when:** a recording has the sound on at most 0.2 seconds before the first beep, and nothing at the start of a rest. A limit set after the workout changes tomorrow and nothing that was done today.
- **Not here:** the celebration across the whole screen is PR 14's, *Finish*. Its brief is in the [screen map](../specs/screen-map.md#finish).

**The change review found, and it is fixed:** a sound test during a rest, or a rest started while the last beep still played, left the next rest without a beep. After the workout nothing on Today led to the advice about pain and head knocks. Nordics done before a practice was added made the day look over before the practice, and a pickup day never looked over.

**Left as it is:** a check-in that takes out the last thing still to do also ends the day, so its row goes. *Undo* shows for 8 seconds, and *Plan* has the check-in after that. Someone who feels ill after the workout also checks in from *Plan*.

**After that look,** every setting still paused the owner's music. *Mix with my music* is gone, because it doesn't do that on a real iPhone, and *Rest alert* has a beep or no beep. *No beep* asks the phone for no sound at all, which a test and a recording check, and the owner's music kept playing with it. The beep is louder and higher. A test page in the preview then tried six more ways to sound over music, and none did, so it is gone again.

## Tests

- **New: `tests/player-sets.test.js`.** Over many schedules, all stages and check-ins: every lift, sprint, jump, Nordic and Copenhagen has as many sets as its dose says, and nothing else has any. *Set done* ticks nothing until the last. Undo takes back one set, the last set with its tick, and the weight. The counts survive a reload, a swap and back, and end at midnight. Fewer sets after a check-in never ask for more. A range can stop from its low end. Pain-free work still asks before it ticks. The rest: its length, its end while the phone slept, a reload, *+30 s*, *Skip rest*, another page, and skipping or stopping. The log saves one entry, *Skip* saves none, and a typed draft is still there.
- **Changed: `tests/player.test.js`:** *All sets done* becomes *Set done*, so its helper that presses the button goes on until the exercise is done, and the draft test saves from the log.
- **Changed: `tests/privacy.test.js` and `privacy.html`:** sets and a running rest are kept on the phone.
- **Changed: `tools/check-screens.mjs` and `tools/check-motion.mjs`:** the new states, a double tap on *Set done* and on *Skip rest*, a rest that ends while a finger is on the screen, closing during a rest, and *Save*, *Skip* and *Back* on the weight.
- **No plan or score may change.** Ticks and weights are saved by the same functions, so the previous version opens them. The first set saves the day's plan with the same function as a tick, so nothing new syncs.

## Docs

Decisions, training principles (rest after Nordics), screen map, roadmap, README, the in-app guide, the design system page and `CLAUDE.md`.

## Not in this pull request

- The summary and the day's celebration: PR 14.
- A weight for each set: not in v1.0 ([open questions](../specs/screen-map.md#open-questions)).
- An alert when the phone is locked: Phase 5. After a reload the rest ends without a sound until the player taps something, because browsers only allow sound after a tap.
- The old rest buttons on Today, in the sheets and on conditioning pages stay.

Research sections that apply: [section 2](../research/field-sports-training.md) for the sprint rests, which are in the doses already. No dose changes.
