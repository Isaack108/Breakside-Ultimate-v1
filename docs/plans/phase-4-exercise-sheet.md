# Phase 4, PR 11: exercise sheet

[Build order](../roadmap.md#phase-4-build-order), PR 11. **Sign-off:** auto-merge stays off and the owner looks first.

## Brief

- **Job:** "How do I do this one, and what if I can't?" The first thing in the sheet is how to do it. It has no main button: the next action is to go and do it, so closing is the easy move.
- **Match:** the approved [watch numbers sheet](../design/approved/sheet-watch-numbers.png) for the sheet, and [a started day](../design/approved/today-started.png) and [an open group](../design/approved/today-group-open.png) for what is left on Today. Screen map: [Exercise sheet](../specs/screen-map.md#exercise-sheet) and [rule 2](../specs/screen-map.md#rules-for-every-screen).
- **Owner feedback:** no point names this pull request. Point 1 (static) applies to every screen: the sheet follows the finger, and a swap plays inside it.
- **Real content:** a lift with several swaps; a landing drill with one; the longest name and dose at 320 px; arm care, with nothing to swap; a Lighter day, where doses are smaller; a sprint with a stop note.
- **States to screenshot:** a lift, a swapped lift, a landing drill, a sprint with its safety note, nothing to swap, a ticked exercise, a past day from Plan; Today with a lift open and with a group open. 390 and 320 px, both themes.
- **Parts used:** the sheet, `.title-m`, `.number`, `.heading`, `.row.tap`, `.button`, `.link`, `.round`, `caution()`, `pillarName()`. New: a sheet's head, body and grab bar, because the only ones so far are the old `hp-modal` styles.
- **Motion and haptics:** the sheet rises and drops as others do, and a downward swipe drags it. A swap slides the new name in and closes the picked row. With reduce-motion on, each change is at once; the sheet still follows a finger, which is the player's own movement. No buzz: nothing here is a tick, a set or a completion.
- **Must not change:** plans, which swaps are allowed, saved data, exercise IDs and order, safety notes on Today, the undo after skipping, and the main button's walk through the parts.
- **Done when:** the checks under [Tests](#tests) pass.

## What changes for the player

1. **One sheet for an exercise.** From the top: name and dose, any safety note, how to do it, **Swap it for**, what it is for with order notes, and **This hurts**.
2. **It opens from:**
   - a drill's name in a group on Today
   - *How to do it*, the last row inside an open part on Today. Below it: "Swap it, or skip it if it hurts"
   - an exercise's name or its swap button in Plan's week
3. **Swaps are a list,** each with the dose the player would get today. A tap swaps at once. The sheet stays open on the new exercise, so its how-to is right there. It says "Instead of Goblet squat", with ***Back to planned*** beside it.
4. **On an exercise already ticked** the list is called *Did something else?*, because a swap there records what was done. That is how it works today, with no words saying so.
5. **This hurts** has *Skip it from now on*, with the same undo message, and *Set limits*, which closes the sheet and opens the limits. Both stay in sight at the bottom while the rest scrolls. A finished day has neither, as now.
6. **It closes** with a swipe down, a tap outside, Escape, ✕ or the phone's Back. Over a tab, Back used to skip sheets and leave the app. Focus returns to what opened it.
7. **Today gets shorter.** An open part keeps what is used during the work: the weight log and the rest timer. How-to, what it is for, swaps, *This hurts* and *More limits* move to the sheet. The weight log and timer stay until PR 13 gives them a home.

**Safety text stays where it is,** in sight on Today and in Plan. The sheet repeats it, how hard a lift should be included.

## Decisions to record

- **The week in Plan opens the same sheet.** Otherwise the drop-down and its code would live on until PR 16. Its pencil for logging weight stays.
- **The library keeps its fold-out how-to until PR 22,** which rewrites it. It has no day, so no swaps or doses to offer.
- **A drill's rest timer is in the sheet,** because a drill no longer opens in place. Starting it closes the sheet, so the timer can be seen. An open part has its own, so the sheet leaves it out there.
- **The dose in the list is after the check-in, limits and lighter weeks.** The drop-down showed the full dose, and the player then got a smaller one.
- **The planned exercise isn't in the list while a swap is on.** *Back to planned* is the only way back, so the slot rotates again instead of being pinned.
- **While a swap is on** means that the row shows the player's own saved swap. One that no longer fits the day doesn't count.
- ***Back to planned* shows only if the planned exercise would come back.** A limit or a check-in since the swap can rule it out.
- **Swaps the day would ignore are left out,** and so are ones it would then drop: see [Tests](#tests).
- **A tap in the first half second after the list changes does nothing,** so another device's change can't move a swap under a finger.
- **A weight typed but not saved goes with a swap or a skip.** It was for the other exercise.
- **The hints shrink to the two that explain a gap:** hard work next to a hard day, and hard throwing. If nothing fits, one line says so.

## How it is built

- **`js/ui/sheet.js`:** opens and closes any sheet: ways out, focus and the swipe. Later sheets (PR 15) use it. Old sheets keep their own code until their pull requests.
- **`js/ui/exercise-sheet.js`:** what the sheet holds, `swapChoices` (the drop-down's filters, moved whole, and the doses from the planner's own `doseDay`), and its taps. A redraw of Today or the week, such as from another device, refreshes an open sheet, or closes it if its exercise or its day is gone, such as at midnight.
- **`js/ui/panels.js`:** a sheet opened this way has one entry in the browser's history. Forward doesn't reopen it, and a reload drops the entry.
- **`js/ui/limits.js`:** the limits have their own entry in the history, because the sheet opens them.
- **`js/engine/check-in.js` and `week.js`:** `takesNoSwap`, for rows that hold one exercise whatever is swapped in, and `doseDay`, the planner's dosing given a name.
- **`js/ui/motion.js`:** the drag. It starts only when the sheet's content is scrolled to its top, so scrolling still works.
- `openSwapSlotKey` and the fold under a drill and a week row go, with their styles.

No saved data, planner rule or training number changes, so no research section applies. Nothing for `privacy.html` or `firestore.rules`. Both new files go in `FILES` and get a `modulepreload` line. The README, the guide and the limits screen say where *This hurts* is now.

## Tests

- **New, `tests/exercise-sheet.test.js`:** over many days and check-ins, every exercise's sheet has its name, dose, how-to, safety and order notes; the dose in the list is the one the player gets after tapping it; *Back to planned* shows only on a swap and clears it; a ticked exercise's swap records what was done; past days have no *This hurts*; nothing to swap says so.
- **Changed, same rule read from a new place:** the tests that read `<option>` from the drop-down now ask `swapChoices`: barbells, check-in, equipment, flying, landing, lifting, limits, practice, sore-spot, speed, swaps and throwing. No swap that works may change. To prove it, compare plans and lists before and after over many schedules. Gone from the lists: the exercise already shown, the planned one while a swap is on, harder throws on a row of easy throwing the check-in put in, calf raises on an Easy day, and any swap on the first sprints back after time away.
- **Changed, `today.test.js`:** every exercise has one way to its sheet, instead of its own drop-down and skip button on the page.
- **`design.test.js`:** the count of old spacing styles goes down.
- **`npm run check:screens`,** both themes, with the states above.
- **`npm run check:motion`:** swipe down closes, a short one springs back, and one that starts in scrolled content scrolls; Back, Escape and a tap outside close it, with nothing left in the history; focus returns; a swap in the sheet changes Today; a weight typed but not saved survives opening and closing it.
