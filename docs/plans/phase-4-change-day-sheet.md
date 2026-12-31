# Phase 4, PR 15: Change-day sheet

[Build order](../roadmap.md#phase-4-build-order), PR 15. **Sign-off:** auto-merge stays off and the owner looks first.

## Brief

- **Job:** "Today can't go as planned. What now?" The one next action is to tap what is different. There is no main button: the answer changes the day and closes the sheet.
- **Match:** the approved [*Change today*](../design/approved/sheet-change-today.png) for the frame, [the status card](../design/approved/today-status.png) for its rows, and [the check-in](../design/approved/sheet-check-in-pain.png) for answers and follow-up questions. Screen map: [Change-day sheet](../specs/screen-map.md#change-day-sheet).
- **Owner feedback:** point 2: swaps, the kind of day and limits are in this one sheet, and none has a control of its own on Today. Points 23 (few taps, saves by itself, *Undo*), 16 (one kind of button), 4 (what to do is in sight) and 1 (what opens and changes moves) apply too.
- **Real content:** a Strength day with everything on offer; a Speed day with no gym row; a practice with nothing to swap; a tournament day, which can't be changed here; a day off; a finished day from Plan; the longest name, "Injury prevention" aside, at 320 px.
- **States to screenshot:** closed; each row open; a day without a gym, with the choice picked; a practice with *How hard?*; a tournament; a day off; time away with its second question; a later day and a past day from Plan; Today with *Undo* showing. 390 and 320 px, both themes.
- **Parts used:** the sheet, `.row.tap`, `.choices.stack`, `.tick`, `.sheet-foot`. New: a choice with a second line, because what each one does has to be read before the tap; two icons, a place and a clock turned back.
- **Motion and haptics:** a row opens in place and the sheet grows with it; the row that was open closes. After an answer the sheet drops and the day changes in view. With reduce-motion on, all of it at once. No new buzz: only *Mark all done* finishes anything.
- **Must not change:** plans, saved data and its shape, which choices a day offers, the advice after pain or illness, *Mark all done* and its celebration.
- **Done when:** the checks under [Tests](#tests) pass.

## What changes for the player

*Change today* opened a list of buttons, and each closed it and opened a dialog of its own in the old look. Now everything is in one sheet that asks "What's different today?"

| Row | Beside it | Opens to |
|---|---|---|
| **No gym or no field** (or the one that applies) | What is set, such as "Dumbbells only" | *Dumbbells only*, *No equipment*, *Lift another day*, *No field*, each with what it does |
| **Something hurts** | "2 limits" when set | *Just today*, which opens the check-in, or *Until it is better*, which opens the limits. It is on every day, also one that is off, a tournament or over: only *Just today* is for today alone |
| **Been away, ill or hurt** | "Easing back" while it is | *What kept you away?*, and *How long?* when the app can't tell. Today only, not while the history loads, and not while Today is asking the same |
| **Kind of day** | "Training", "Practice, Medium", "Tournament" | *Training*, *Practice*, *Game*, *Day off*. A practice or game also shows *How hard?*, with a line on each level |
| **Something else instead** | The work it was swapped for | The kinds of work that fit, by their real names and icons |
| **Keep this workout** | A tick box | Nothing: one tap keeps it or lets it go |

*Mark all done* stays in sight at the bottom, for a day done without the app.

1. **One answer closes the sheet,** saves, and the day changes in view. A message says what is set and offers *Undo* for 8 seconds, as the check-in does.
2. **Practice and Game are saved at once, at the usual level,** and the sheet stays to ask *How hard?*. Closing it there loses nothing. *Undo*, offered once it closes, goes back to the day before both answers.
3. **A choice that is set has a teal outline.** Tapping a set gym, field or swap choice again undoes it, as now. Tapping the kind of day it already is does nothing, as now.
4. **Rows show only when they apply.** A past day has only *Something hurts* and its kind. A tournament day says where to change it. What the old dialogs explained is said in the row it is about: what a started day keeps, why a practice's work isn't swapped, what *Day off* does near a tournament, and what *Keep* means.
5. **In Plan's week, one button instead of two:** the ⇄ button is gone, and the one with the kind of day opens this sheet. It also says what is set, such as "Training, dumbbells only", which only the outline of ⇄ did before.
6. **On Today, the question *What kept you away?* looks like the one in the sheet.** It still comes up by itself after days with nothing ticked. *Change what kept you away* opens the sheet at that row. After an answer the card with the advice is brought into view, from Plan too: someone ill or hurt mustn't miss it. "I was injured" with no limits set then opens the limits, as now.
7. **The row on Today says what is set,** such as "Dumbbells only", instead of "Swapped".

## Choices to record

- **Rows open in place,** instead of a second sheet on top. The player sees every answer they could give, and Back closes everything in one go.
- **"Just today" keeps the way to the check-in.** The screen map says only "limits". Until now this went to the check-in on the day itself, and a sore spot that lasts a day shouldn't need limits that someone has to remember to clear. Neither path changes what the plan does or what a player is told.
- **The limits editor stays as it is** until *You* is rebuilt (PR 21). It is a page of its own with a *Save*.
- **The controls inside Plan's setup panel and month stay** until PRs 16 and 17, because they set a whole week or month, not one day.
- **How *Undo* works.** It puts back only what the answer changed. A kind of day, a swap, *No field* and *Lift another day* go back in one change, through the planner. *Dumbbells only*, *No equipment* and letting a kept workout go bring back the workout as it was stored, because planning it again could make its lifts heavier or a different workout. Time away gets back only the answers that changed. It closes the limits that an answer opened, unless something is marked there.
- **Once anything is ticked or the day is changed again, *Undo* changes nothing and says so.** The workout that was started is the one that counts.
- **No gym and no field are two answers.** The sheet closes after the first. Staying open would make one tap mean two things.

## Build

- `js/ui/change-day.js`: the sheet, its rows, answers and *Undo*. It refreshes with each redraw behind it, from Today or Plan, and closes at midnight or when its day is no longer on screen.
- `js/ui/substitute.js`: only what a day can do without or swap. `js/ui/day-state.js`: loses its dialog. `js/ui/time-away.js`: one set of questions for the card and the sheet.
- `js/engine/week.js`: `isDayBegun`, the part of `dayBegun` that doesn't wait, and `putBack`, for *Undo*. No rule changes.
- The two old dialogs and their styles go from `breakside.html`, and the counts in `tests/design.test.js` go down.
- No new file, saved data, setting or address: nothing for `privacy.html` or `firestore.rules`.

**Research sections:** none. No training rule, dose or plan changes.

## Tests

**Expected to change:**

| Test | Why |
|---|---|
| `today.test.js`: every control the old Today had | The controls are rows now |
| `week.test.js`: the day control | Its *Keep* box in the sheet is a row; the month keeps the old one |
| `design.test.js` | Lower counts |
| `tools/check-screens.mjs`, `tools/check-motion.mjs` | The old dialogs are gone |

**New, `tests/change-day.test.js`:** which rows each kind of day has, today, later and past; each answer saves what the old dialog saved; *Undo* after every answer leaves the same plan and saved data as before, on a fresh, begun, checked-in, kept, swapped, off and past day, and with gear and *No field* together; a tick before *Undo*; one tap on *Practice* keeps a day that is then closed; what the row on Today says.

**In a browser:** every way out, focus afterwards, a double tap on an answer, a tap while a row opens, *Undo*, Plan, and reduce-motion.

**No plan or score changes** are expected, so the plan comparisons aren't run.

## Docs

README, the in-app guide, `docs/decisions.md`, the screen map, the roadmap, `docs/training-principles.md` (the ⇄ sign), `docs/design/system.html` and `CLAUDE.md`.

## Left for later

Plan's week, month and day pages (PRs 16 and 17), and the limits editor (PR 21).

## Plan review

A fresh reviewer found 13 points. All were right, and 12 changed the plan: how *Undo* restores (four of them), tapping the kind of day that is already set, the advice after illness or injury, the limits it opens, which days keep *Something hurts*, *Undo* after *How hard?*, the mark of a swap in Plan, the old explanations, the history still loading, and the days the tests cover. The last, that no gym and no field take two visits, is a choice above.

## Design critic

It asked for two changes, and both are in: after *Practice* the sheet says that it is saved and leaves out *Mark all done*, which looked like the way to confirm; and *Lift another day* says what it does. Also taken over: one shape for all stacked answers, the pillar icons in their own column, and shorter words. Not changed: at 320 px the list can end on a line between two rows, because where it is cut depends on the phone.

## Change review

A fresh reviewer tried the finished sheet in a browser. All six points are fixed:

- An older *Undo* message could take back a newer *Practice* or *Keep this workout*. A new change now removes it, and *Undo* refuses once the day is no longer as the answer left it.
- "I was ill" was lost when the sheet closed before *How long were you away?* Now Today goes on asking.
- On a finished day, *Change what kept you away* opened the whole sheet. Now it has only that question.
- *Undo* could say "Undone." about a day that wasn't loaded any more.
- Closing the sheet in the same moment as tapping *Practice* offered no *Undo*.
- The guide said too much about *Undo*.
