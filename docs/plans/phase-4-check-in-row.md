# Phase 4, PR 9: the check-in row

[Build order](../roadmap.md#phase-4-build-order), PR 9. **Sign-off:** the owner merges it.

## Brief

- **Job:** "How are you today, and what does that change?" Two taps, then the workout below is the right size. The one next action on the screen stays the main button.
- **Match:** the check-in in [direction A](../design/today/a-flight-path.html) (the question, *Skip*, five words) in the place it has on the approved [Today](../design/approved/today-speed.png), and the approved [folded line](../design/approved/today-lighter.png). Screen map: [Today, point 5](../specs/screen-map.md#today).
- **Answers the owner's feedback:**
  - **2, the top is cluttered.** The form had two rows of numbered answers, a watch section, a notes box, two buttons and a preview. Now there is one question at a time, and it goes once answered.
  - **1, it feels static.** The workout changes in view with the last tap. See motion below.
- **Real content:** "Good, barely sore" on a day that stays whole; "Low, sore" with a sore leg, which takes out sprints and adds a long note; "Very sore" on a 320 px phone; a day with all four questions.
- **States to screenshot:** the first question, soreness, one spot, pain or illness, folded on a full, Lighter, Easy and sore-leg day, skipped, changing an answer, watch numbers added, the sheet, a past day. 390 and 320 px, both themes.
- **Parts used:** `.panel`, `.choices`, `.choice`, `.link`, `.button`, `.caution`, the sheet. New: five answers side by side, which have to stay 44 px wide on a 320 px phone; and a quiet link, because *Skip* must not look like the thing to do.
- **Motion and haptics:** the next question slides into the same place. On the last answer the box folds to its line, exercises that go close up, changed doses and a changed day name slide in, and the minutes run to their new number, when the words around them stay the same. With reduce-motion on, all of it changes at once. No buzz: haptics are for ticks, sets and completions.
- **Must not change:** what each answer does, plans, doses, saved fields, the words of any warning, and when the injury limits open.
- **Done when:** the checks under [Tests](#tests) pass, and a check-in takes two taps from opening the app.

## The row

| State | What it shows |
|---|---|
| **Not answered,** on a day with something to do | The first question, open, with *Skip* |
| **Not answered,** on a rest day, a day off, a recovery day, while resting, when the day is finished, or while *What kept you away?* is open | The closed line *How do you feel?*. These days ask for nothing, or something else is asked first |
| **Half answered** | The next question, with "Awful so far. Not saved yet." under its answers, which stay where the last ones were |
| **Skipped** | The same closed line. A tap opens the question |
| **Answered** | One line, "✓ Low, barely sore", with "in one spot", "pain" or "ill" when they were said, and *Add watch numbers* beside it. A tap on the line asks again, with the old answers marked |
| **A past day** | *Log a check-in*, or its answers. It opens in the same place |
| **A day to come** | "Check-in opens on the day.", as now |

- **The questions,** one at a time in the same place: how you feel, how sore you are, then *All over, or one spot?* and *Is it pain or illness?* only when they apply, as today.
- **The last answer saves it.** There is no *Save*. Half an answer is still never saved or guessed.
- ***Skip* is on the first question only.** After that it is *Back*, to correct a tap. So a player who has just said "Awful" isn't offered the full session as the quick way out. *Back* leads to *Skip*, and the main button works all along.
- **When it was opened by hand** the first question has *Cancel* instead. When changing answers it has *Clear check-in* under them too, and every question is asked again.
- **The second tap of a double tap does nothing:** one in the same spot within 0.35 seconds. The answers are in the same places, and after the last one the workout moves up under the finger. A tap anywhere else counts at once.
- **Half a check-in is dropped when the day changes.** Its last answer would save it to yesterday. It is also dropped when that day's check-in is saved or cleared in Plan.
- **Skipping is remembered on this device for the day,** like resting on an Easy day, and isn't synced. The dot on the Today tab goes too: it would be nagging.
- **It doesn't close by itself when work starts,** because everything under the player's finger would jump.

## Words, not numbers

The answers are words only, as in the mockup: rule 3 of the screen map is plain words, no codes. So the reason under a changed day says the same words: "You said: low, barely sore." instead of "You rated how you feel 2 of 5 and how sore you are 4 of 5 (5 is best)." What the day loses is said word for word as before. The guide and README explain the levels with the words too. Saved answers stay 1 to 5, and the charts in Progress keep that scale until PR 20.

The sheet in Plan, for logging another day, keeps all its questions on one page and gets the same words. PR 16 replaces that screen.

## Watch numbers and notes

*Add watch numbers* opens a sheet with the five optional numbers and the notes, and one line saying they never change the plan. The names stay general until PR 10. The link says *Edit watch numbers* once there are some, and *Edit note* when there is only a note.

- **Saving there changes only what was changed there,** and the last answer changes only the answers. The check-in is read again at that moment, so nothing from another device is undone. Both save through `logCheckIn`, which keeps the record of a speed day that was cut short. It doesn't open the injury limits a second time.
- **A tap beside the sheet asks before it drops what was typed.** *Cancel* doesn't.

## What moves, and what stays

- **The reason the plan changed stays right under the line,** in full-strength text, with the advice for pain and illness first, as approved in PR 8. The advice shows on a past day too.
- **The injury limits still open** after one sore spot or pain today, if none are set.
- ***Something hurts*** in *Change today* opens the first question and says which answers lead to where it hurts.
- **A weight typed but not saved** stays while the questions are answered, because they redraw only their own box. The last answer redraws the day and drops it, as *Save check-in* did. It isn't logged: a check-in doesn't mean that the lift was done.
- **An answer that isn't saved** still asks before another day, a new version or the privacy page takes it away, and one sore spot still keeps the finish plain.
- **A past day whose check-in is changed later** still says that it keeps the plan it had.
- **A day eased after time away** says so once. With a check-in on it, the same words showed twice.
- **For a screen reader,** focus goes to each new question and then to the line, and what the day became is read out, from the day itself and not from the answers.

## How it is built

- `js/ui/check-in-row.js`, new: the row and its taps, out of `today.js`. It gets its lines in `sw.js` and `breakside.html`.
- `js/ui/readiness.js`: the questions, which one comes next, and the sheet, shared with Plan.
- `js/engine/readiness.js`: the words of the ten answers, for the reason.
- `js/ui/motion.js`: says when a dose changed. `css/system.css`: the five answers and the quiet link.
- `breakside.html`: the old five-answer styles go.

## Research

No training rule changes, so no research section applies.

## Tests

- **`tests/today.test.js`:** the row through every combination of answers; it saves only once all that apply are given, and what it saves equals what the old form saved; *Skip* only on the first question, saves nothing, and is gone the next day; which kinds of day open it by themselves; changing an answer brings back what the first took out; watch numbers never change the answers; the settled note on a past day; a day eased after time away; what another device saved meanwhile.
- **`tests/midnight.test.js`:** half a check-in is dropped at midnight.
- **Expected to change:** `readiness.test.js` and `sore-spot.test.js`, where they expect numbers in the reason and the form; `today.test.js`, where it lists `day-save` as a control; `design.test.js`, lower counts. Any other change is a bug until explained.
- **The previous version opens a check-in saved by this one:** the fields are the same.
- **`check:screens` and `check:motion`:** the states above; two taps to a changed day; a double tap; *Back*; *Skip* and a reload; a typed weight that survives the questions; a tap on a tick while the box folds.

**Docs:** README, the guide, roadmap, decisions, screen map, `docs/design/system.html`.
