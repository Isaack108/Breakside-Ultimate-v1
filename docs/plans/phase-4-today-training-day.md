# Phase 4, PR 7: Today on a training day

[Build order](../roadmap.md#phase-4-build-order), PR 7. **Sign-off:** the owner merges it.

## Brief

- **Job:** "What do I do today, and what's next?" The one next action is the main button: *Start warm-up*, then the next part, until the day is done.
- **Match:** [direction A](../design/today/shots/a-flight-path-full.png). Screen map: [Today](../specs/screen-map.md#today) for the order, [Grouped parts](../specs/screen-map.md#grouped-parts) for the lines.
- **Answers the owner's feedback:**
  - **2, the top is cluttered.** The top is the day's name, one line about it and the main button. Prev, Next, the date, the pillar list, the swap button, the kind-of-day menu and the two links are gone from it. The table below says where each went.
  - **1, it feels static.** See motion below.
- **Real content:** a speed day (6 parts, 10 exercises), a lift day with "Dumbbell Romanian Deadlift", Advanced's "Heavy Squat to Broad Jump Contrast", "Conditioning day" as a title at 320 px, a player with limits, a sore spot and a season question waiting, a day with one part, a day with two main pillars ("Speed and strength"), and the first day back from an injury.
- **States to screenshot:** new player, speed day, lift day, conditioning day, one part open, one group open, half-done group, resuming, Lighter, limits, back from an injury, an easy week after a season, all done, *Change today* open, check-in open, another day. 390 and 320 px, both themes.
- **Parts used:** titles, `.number`, `.button.main`, `.row`, `.panel`, notes, the tick and its teal ring. New: the flight path with its disc, a part's line and its round tick, and the bar that holds the main button. Nothing existing draws a sequence.
- **Motion and haptics:** ticking a part springs the check, draws a line through the name, turns the path to the next part solid teal and runs the ring there. Parts open and close in place, and the main button brings the next one into view. Haptics as now on ticks, and on the main button when it ticks. With reduce-motion on, all of it changes at once.
- **Must not change:** plans, doses, order, ticks, scores, saved data, and the words of any safety note.
- **Done when:** the checks under [Tests](#tests) pass, every control on the old Today still works, and every safety note shows without a tap.

## From top to bottom

| | What it shows |
|---|---|
| **The day** | "Speed day", then "**About 52 min** on the field. Practice is tomorrow." The disc and its path start here. On another day, its weekday and date and *Back to today* come first |
| **Check-in** | One line, "How do you feel?", that opens today's form in place. Details [below](#the-check-in) |
| **What kind of day** | Only when there is something to say, with today's words: *Missed*, *Played*, *Logged externally*, *Activity synced*, *Resting up*, *Lighter week*, *Easing back*, *Workout kept*, "low volume, still max effort" |
| **Safety notes** | Limits in force, low check-ins, what the check-in took out and the advice for pain or illness, what a hard practice or a tournament took out. On another day, the notes about easing back. Always shown, never folded |
| **Cards that change today's work** | *What kept you away?*, which is also *Easing back* and *Landing check*, the easy weeks after a season, and *Good day to test* |
| **The parts** | One line each on the path: a round tick with the pillar's icon, the name, one detail and the dose in big numbers |
| **The end of the day** | The teal block, or the plain "Day done." after pain or illness, as now. Its redesign is PR 8's |
| ***Mark all done*** and session effort | Quiet. Effort shows once something is ticked, on past training days, around a practice or game, and whenever a value is saved |
| **Logged that day** | One line per activity, only when there is one |
| **Change today** | One line that opens the old controls: swaps, the kind of day, limits, and time away |
| **Tomorrow** | "Rest day" |
| **Cards that can wait** | Barbells and season dates |
| **The main button** | Stays in reach above the tabs |

**Where the rest went**

| Was on Today | Now |
|---|---|
| Prev, Next, the date and its picker | Plan. *Open this day* there still opens any day here, with *Back to today*, and so does a tap on the Today tab |
| The pillar list and the count | The parts and the day's name say it |
| "No field", "No gym" and the day's other notes | Under the day's name, in the same words |
| Benefits, order notes ("Do first") and what a dose was trimmed from | Inside a part, on tap |
| "No activity logged on this day" | Gone. Activities still show when there are some |

## A part's line

- **Tap the round tick:** the whole part is done, or not. A group with some drills ticked says "2 of 4", and the tick fills it.
- **Tap the rest of the line:** it opens in place. One exercise shows its notes, how-to, rest timer, weight log, swaps and *This hurts*, with the same words as now. A group lists its drills, each with its own tick, dose and all of those controls. PR 11 replaces what is inside.
- **Unticking a finished group clears all its drills,** so a message offers to undo it.
- **A weight changed but not saved is saved when the part is ticked,** from the button or the tick. Now it is lost.
- **The dose is the exercise's own,** split for size: "6x10m, 90-120s rest" becomes **6×10** m, and "90–120 s rest" under the name. A test checks that no part of any dose is lost.
- **Safety notes stay outside the fold,** in full-strength text: *Lighter for your limit*, the easy warm-up for a sore spot or a limit, *Stop at any grab*, *Stop if your shoulder or elbow hurts*, and how many reps to leave. In a closed group each note starts with its drill's name. An exercise's order note shows there too, unless every sentence in it is on a short list of ones about order or progress only. So a note nobody thought of shows, not hides.

## The main button

Only on today, on a training day. It works through the parts until the session player exists (PR 12):

1. *Start warm-up* brings the first part into view, open.
2. Then it says *Mark warm-up done*, or *Mark all sets of Goblet Squat done* for a lift. That ticks the part, closes it and opens the next one.
3. Coming back later, or after opening something else, it says *Resume: landings*.

- **It never ticks work that lifts a safety limit.** After an injury or a long break, ticking accelerations brings back jumps, hard cuts and all-out sprints, and after a sore arm easy throws bring back hard ones. Their notes say to leave them unticked if anything hurts. The button opens them with their note, then says *Next: landings* and ticks nothing. The player ticks them, as now.
- **It never offers Recovery,** which is optional. It goes when nothing else is left.
- **None on Easy, practice, game, rest and other days.** What they offer is PR 8's. Their parts can be ticked as now. Lighter days are training days, so they have it.
- **It can't act on a part nobody saw.** A tap in the first half second after its words change does nothing. The open part is remembered with its date, so nothing is open the next morning.
- **While the rest timer runs, it takes the button's place.** *Stop* brings the button back.

## The check-in

The form and its fields don't change (PR 9). Its card becomes one line.

| State | The line | Opens to |
|---|---|---|
| Not logged, today | "How do you feel?" | The form |
| Logged | "Good, barely sore" | The answers, the note and watch numbers, *Edit* and *Clear log* |
| Being changed | Stays open, with *Unsaved changes* | The form. A redraw never folds or clears it |
| A past day without one | "Log a check-in" | The form |
| A day to come | "Check-in opens on the day." | Nothing |

What it changed in the plan is a safety note, so it stays outside the line. *Something hurts* in the swap dialog still opens the form.

## Other days until PR 8

They get the same frame, with the words they have now, and no main button. *Practice* as a part, the tournament's name, and the single notice slot come with PR 8. The welcome line is PR 24's and *weeks on plan* PR 19's.

## How it is built

- `js/ui/today.js` draws the screen. New: `js/ui/parts-list.js` (the lines, what opens, their taps) and `js/ui/day-words.js` (the day's name and line, a dose split in two, which notes show, what the main button says). Both get their lines in `sw.js` and `breakside.html`.
- `js/ui/workout-rows.js` keeps drawing the week. What Today shares with it (an exercise's dose for the day, the how-to and log panels and their taps) becomes functions both call. Its output doesn't change.
- *Been away, ill or hurt?* is in *Change today*, near the bottom, and its question opens at the top, so the page goes there.
- After midnight with an unsaved check-in, Today stays on the old day, as now, with *Back to today*.
- Old styles used only by Today go, and the counts in `tests/design.test.js` go down.

## Research

No training rule changes, so no research section applies. [Owner preferences](../owner-preferences.md#safety-first): prevention parts have the same size and place as the rest.

## Tests

- **New `tests/today.test.js`,** over many weeks (stages, phases, goals, check-ins, limits, no gym, practices, a tournament): every exercise can be ticked once and is in one part; every safety note is outside the fold; no dose loses anything; the day's name; the button's words, no button where it shouldn't be, and never one that ticks gated work; every old control is on the page; no old names.
- **`check:screens` and `check:motion`:** the states above, the button through a whole session, a double tap on it, and a tap while a part closes. Both use the old Today's ids, so they change.
- **`tests/firebase/app.emulator.mjs`:** ticks parts instead of rows. Its ids change and nothing else.
- **Expected to change:** `design.test.js` (which file holds a note, and lower counts), `motion.test.js` only if the ring moves file. The tests that read `exerciseRowsHtml` must pass untouched. Any other change is a bug until explained.

**Docs:** README, the guide, roadmap, decisions, screen map, `docs/design/system.html`.

## Plan review

A fresh reviewer checked this against `docs/REVIEW.md`. It found that the main button could clear a safety gate or tick the wrong part, that drills in a group lost controls, that a typed weight could vanish, and that the notes about easing back had no place. All 14 findings are in the plan above. It also asked whether the owner should decide how a player gets past gated work. The button never ticks it, so what the player is told stays the same, and there is nothing to decide.

## Change review

A fresh reviewer found four things that reach players, all fixed and tested: the button could tick the pain gate during a return of two weeks or more; it could tick easy throws after a sore arm near a tournament or on the Light goal; a double tap on the rest timer's *Stop* reached the button under it; and *Open this day* dropped check-in answers without asking. It also found docs that still described the old rows.

Left for PR 11, which replaces what is inside a part: a weight that was typed is still lost if the player opens another part instead of saving or ticking.

## Design critic

It judged the look "nearly" the target. Fixed: the stop rules are bold and come before longer notes; only the name of a Lighter day is bold, not the whole note; a lift's button says "all sets"; the season card moved to the end; spacing between parts is even; the path stops short of words and buttons; and the warm-up no longer repeats its name.

Left as it is: *How do you feel?* stays a gray button, because it is the one answer that changes the day. "At least 3 reps left" for the day and "at least 4" on a lift are both true, and both are today's words.
