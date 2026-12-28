# Phase 4, PR 8: Today on every other day

[Build order](../roadmap.md#phase-4-build-order), PR 8. **Sign-off:** the owner merges it.

## Brief

- **Job:** "What is today, and does it ask anything of me?" On a practice, game or tournament the next action is the main button: *Start warm-up*, later *Start after-practice work*. On a rest day, a day off or a finished day the answer is "nothing", and there is no button.
- **Match:** the approved [Today](../design/approved/today-speed.png) for the frame, and [a finished day](../design/approved/finished-day-done.png) for the teal block. Screen map: [Other kinds of day](../specs/screen-map.md#other-kinds-of-day) and the [single notice slot](../specs/screen-map.md#today).
- **Answers the owner's feedback:**
  - **2, the top is cluttered.** The paragraph under the day's name goes where the path now shows what it said. The four cards that ask something share one closed line.
  - **1, it feels static.** See motion below.
- **Real content:** a practice day with nine warm-up drills, Nordics and a lift after it; "Northeast Regional Championships", day 1 of 2; a rest day before another rest day; an Easy day for tiredness, and one for illness.
- **States to screenshot:** practice, practice with the warm-up done, practice with a lift, game, tournament, the days before and after one, pickup, rest, off, Easy, Easy and resting, Easy when ill, Lighter, all done, all done with a sore spot, each notice closed and one open. 390 and 320 px, both themes.
- **Parts used:** the day's head, flight path, stops, round ticks, `.panel`, `.row.tap`, `.choice`, the dock and the teal block. New: a stop that can't be ticked (the practice, or the next session), a quiet line for optional work, the notice line, and two equal buttons in the dock. Nothing existing says "this is on the path but not yours to tick".
- **Motion and haptics:** the ring runs from the warm-up to *Practice* when the warm-up is done, and on to the after-practice work. *Rest today* closes the parts and the path runs to the next session instead. The last tick brings the page up to the teal block and the disc flies once it is in view. Notices open and close in place. With reduce-motion on, all of it changes at once.
- **Must not change:** plans, doses, order, ticks, scores, synced data, Plan's screens, and the words of any warning.
- **Done when:** the checks under [Tests](#tests) pass, and every safety note still shows without a tap.

## Each kind of day

| Day | Title and line | On the path | Main button |
|---|---|---|---|
| **Practice** | "Practice day". "**About 23 min before practice** and 4 after." | *Before practice*, **Practice** (how hard, no tick), *After practice* and any lift | *Start warm-up*, then *Start after-practice work* |
| **Game** | "Game day". "**About 11 min before the game.**" | *Before the game*, **Game**, and *After the game* if there is any | *Start warm-up*, then *Start after-game work* |
| **Tournament** | "Tournament", or the event's own type. "**Northeast Regional Championships.** Day 1 of 2." | *Before your first game*, **Later games** (the shorter warm-up, no tick), only while there is a warm-up | *Start warm-up* |
| **Before one** (last 3 days) | "Resting up". "**2 days to** *event*. About 22 min, with no lifts or hard work, so you arrive fresh." | Its parts | As on a training day |
| **After one,** or a day with only optional recovery | "Recovery day". "**This counts.** You are recovering from *event*." | The next session | None |
| **Pickup** | "Pickup day", minutes, and the note about doing sprints before you play | Its parts | As on a training day |
| **Rest** | "Rest day". "**This counts.**" | The next session: its name, day and minutes | None |
| **Off** | "Day off". "**Nothing is planned.**" and *Undo* | The next session | None |
| **Easy** | "Easy day". "**About 20 min of easy work, or rest.** Both count." | Its parts | *Start mobility* and *Rest today*, the same size and color, and no ring on either |
| **Easy, ill or hurt** | "Easy day". "**Rest comes first.** Read the notes below." | Its parts | None, and no *Mark all done* |
| **Lighter** | As a training day. The note under the check-in already says what was taken out and why, and stays word for word | Its parts | As on a training day |
| **All done** | The day's name, then the teal block or "Day done.", the check-in and its notes, session effort and tomorrow. What was done is under it | Its parts, all ticked, without their notes | None |

- **A day that is two kinds at once** takes the first that fits: event, day off, practice or game, the days around a tournament, rest, Easy, pickup, training. A practice near a tournament keeps its warm-up, its stop and the line saying which tournament. An Easy check-in just before a tournament gives the Easy day's line and buttons.
- **Work that isn't optional is always on the path,** whatever the day is called.
- **Notes the path can't show stay in sight:** a lighter week, a long taper, no field, no gym, no lift, a lift added after practice, sprints before a pickup.
- **The chips stay,** except one that repeats the day's name or line.
- **Optional recovery** is one quiet line after the path, on every kind of day. It is never on the path, never offered by the button, and closed until tapped.
- **The next session** is looked for up to 7 days ahead. If there is none, the row is left out.
- **An event of the type "Other"** is an "Event day".
- **A practice or game on an Easy day, or with a sore leg,** leaves out how hard it is, because the advice there is to throw and walk through only.
- **A day off near a tournament** says "Day off" too, with "The work here is optional". The planner still lists it, and has no button.
- **Another day,** opened from Plan, gets the same names, lines and stops, with no button and no next session. A past practice's stop is checked when it counted as played.

## The main button

It keeps [its rules](../decisions.md#todays-main-button-never-marks-work-that-has-to-be-pain-free-first): it never ticks gated work, ignores a tap in the half second after its words change, and never offers Recovery. New:

- **On a practice day it stops at the practice.** Marking the warm-up done opens nothing. The ring moves to *Practice* and the button says *Start after-practice work*, which opens the next part and ticks nothing. "After practice, not before" is right above it.
- **Once a Nordic, Copenhagen or lift is ticked, it leaves the warm-up alone,** because the practice is over. Ankles and arm care can be done in the morning, so they don't count.
- **It doesn't offer throwing drills on a practice day.** In the last days before a tournament one is still planned, but the advice there is not to add to practice.
- **Where mobility opens the day,** Easy or around a sore spot, the button starts with it, until other work is ticked. It used to be skipped as optional. *Rest today* is beside it until something is ticked or opened.
- **No button on an Easy day for a player who is ill or hurt,** whether they said so in the check-in, saved or not, or under *What kept you away?* The advice there may be not to train at all, not even the easy work. Nor on an Easy practice, game or pickup day, where the advice is to throw and walk through only, or stay home.

## Rest today

- The parts close, the line says "**Resting today.** This counts.", and the path runs to the next session. *Show the easy work* brings them back.
- **It changes nothing in the plan or the score.** An Easy day with nothing ticked already isn't scored.
- It is remembered on this device for the day, like Week or Month in Plan, and isn't synced. A tick, from anywhere, ends it, and so does a check-in that brings the full or Lighter session back.
- There is no *Mark all done* while resting.

## All done

- **Done means everything but optional recovery.** Today, a training day with Recovery left never counted as finished, though the button had gone.
- The block moves from under the list to the top, so a finished day answers at once when it is opened again. After the last tick the page glides up to it.
- **The block counts what was ticked,** not the recovery work left.
- **Mobility that opens the day** isn't needed to finish, unless it is all there is.
- **Practice, game and pickup days still get neither block nor line** until *Finish* (PR 14), as [decided](../decisions.md#the-real-parts-move-and-one-switch-stops-them-all). The days just before a tournament get them: all their work is in the app.
- *Mark all done* goes once the day is finished, even if optional recovery is left.

## One notice at a time

One closed line under the check-in and the safety notes, or after the end of a finished day. A tap opens it. Order, most pressing first:

1. *Do you need another easy week?* It decides next week
2. *Good day to test.* It is only for today
3. *A new version is ready.* One tap loads it. This replaces the message that vanished after 20 seconds. Not loading it is safe: it still takes over when the app is closed
4. *When is your season?*
5. *Ready for barbells?*

**It is filled by itself,** so a new version arriving never redraws the day and loses a weight being typed. All five questions are worked out on every draw, because `app.js` redraws Today when one of them was missing. Loading the new version saves typed weights, and asks first about check-in answers that aren't saved.

**These are not notices and always show:** limits in force, low check-ins, what a check-in took out, pain and illness advice, *What kept you away?*, *Easing back*, *Landing check*, and what an easy week after a season asks for.

## How it is built

- `js/ui/day-words.js`: names, lines, and one function that says which part is next, which both the ring and the button use.
- `js/ui/parts-list.js`: the stops that can't be ticked, optional recovery, and the two equal buttons.
- `js/ui/notices.js`, new: the slot. It gets its lines in `sw.js` and `breakside.html`. The four cards keep their own files and lose their old boxes.
- `js/ui/day-end.js`: when a day is done. `js/ui/motion.js`: the flight waits until its block is on screen.
- Plan keeps `dayNoteText`, its chips and its list order. Its finished day follows the same rule for Recovery.

## Research

No training rule changes, so no research section applies. What each day holds, and in what order, stays the planner's.

## Tests

- **`tests/today.test.js`:** the names and lines of every kind of day; the button through a whole practice day, a game, a tournament, an Easy day; no button when ill, resting, off or at rest; the practice sits between the warm-up and the after-practice work over many weeks; optional recovery is never next; only one notice, in order, and none of the safety notes in it; days that are two kinds at once; *Undo* brings a practice back; every sentence about the day is either on screen or on a list of the ones the path replaced; every note the week shows is still in sight.
- **Expected to change:** `parts.test.js` (*Recovery* is *Optional recovery*); `motion.test.js` (done without Recovery); `today.test.js` where it said there is no button on these days, and where a note only repeated its part's name; `design.test.js` lower counts. Any other change is a bug until explained.
- **`check:screens` and `check:motion`:** the states above, *Rest today* and back, a practice day through the button, a double tap at the practice, a notice opening. The finished-day checks follow the block to the top.

**Docs:** README, the guide, roadmap, decisions, screen map, privacy page if needed, `docs/design/system.html`.
