# Phase 4, PR 18: streak and score rules

[Build order](../roadmap.md#phase-4-build-order), PR 18. The rules for the streak and the training score, with tests ([screen map](../specs/screen-map.md#streak-and-training-score), [decision](../decisions.md#the-streak-counts-weeks-and-the-score-covers-four)). No sign-off: nothing on screen changes. PR 19 draws the streak, and PR 20 the score.

## What changes for the player

Nothing yet, but one thing is remembered from now on: the days they skipped something, stopped or set a limit because it hurt. It was forgotten at midnight and never left the phone.

**Must not change:** plans, doses, trained weeks, stages, a day's saved score, and anything on screen.

**Research:** no training rule changes, so no section applies. Every number is our judgment (tier C). The owner approved the 75%, the one missed day and the four weeks.

## The rules

They are in [training principles](../training-principles.md#streak-and-training-score), and in the code in `js/engine/streak.js`. That file works everything out from the scores already saved, so a late tick, a late answer or another device's history corrects it. Nothing about the streak or the score is saved.

Two things differ from a trained week on purpose:

- **A practice in a taper or recovery owes nothing here.** A trained week still wants its warm-up. The vision says that resting around a tournament never breaks a streak, and what is ticked there earns nothing either.
- **Two different days of work aren't needed.** A Light week may have few.

## Data

One new key for each day something was skipped or stopped because it hurt, or a limit was set or made stricter: `hurt:<date>`. It goes in the `other` cloud document.

- **Why a key each:** in the check-in record, a skip on a device with no signal could undo an ill or pain check-in from another one. In a list, two devices could lose a day. In a day's score, devices on different versions would overwrite each other without end.
- **Nothing in the plan reads it,** and it doesn't count as a check-in.
- **Taking back the only skip at once** removes it, but only on the device that said it, and not if a limit was set that day. A limit taken off again the same day removes it in the same way.
- **The previous version** ignores it and leaves it alone.
- **`privacy.html`** lists it with the health information.

## Files

| File | Change |
|---|---|
| `js/engine/streak.js` | New: the rules |
| `js/engine/week.js` | What a day's rows count as moves into a function, `dayCounts`, so this week's live days are counted the same way as saved ones. No change in behavior |
| `js/engine/scoring.js` | Exports what the rules share. `onRecord` can count days still to come |
| `js/storage/state.js` | Loads and saves the hurt days |
| `js/ui/day-end.js`, `js/ui/limits.js`, `js/app.js` | A skip, a stop or a new limit saves the day, and starting loads them |
| `sw.js`, `breakside.html` | The new file |
| `privacy.html`, docs, README | Say what is saved, and the rules |

## Tests

**New,** `tests/streak.test.js`: the two ways a week is on plan and their edges, days that expect nothing, illness, limits, Easy days, tournaments (also added late or deleted), Light and Competitive, time away with each answer, skips and stops, this week, first weeks, history still loading, the score passing over weeks and days, two devices, and random histories: telling the app about being ill, hurt, away or off never makes a week's result worse.

**Two devices:** the same history gives the same streak on both, a skip on one counts on the other, and neither version's saves break the other.

**Checked by hand:** the previous version opens the new data and leaves it alone.

**Expected to change:** `privacy.test.js` (the new key and the page's words), `player.test.js` (a skip now saves the day), and `modules.test.js` with the test loader, because no screen imports the new file until PR 19. No plan, score or trained-week test.

## What the plan review changed

- **The hurt day has its own key.** The first plan put it in the check-in record.
- **One small tick no longer ends the cover of an illness.** A hurt player who did a little would have been worse off than one who did nothing.
- **A day with a skip or a stop is left out if less than half was done,** and otherwise expects only what was done.
- **A week with one missed day and nothing done is held if the rest of it was excused.**
- **A Prevention exercise on a day with no lifts, speed or practice** isn't a missed training day.
- **A lift logged by hand** counts as a day done.

## What the review of the change found

- **Pain after a finished workout** covered none of the days after it. All the ways of saying that something hurts now work the same, and setting a limit is one of them.
- **One tick before the answer** still ended the cover. It now goes back to the last training day that was done.
- **One tick beside a logged pickup** made the day a missed one.
- **A week cut short by illness** pushed a whole good week out of the score.
- **A mis-tap on one phone** could remove what another device had saved.

## Left for later

- **PR 19, the celebration:** this week can be complete before a practice is played, if only its warm-up was expected, so it should also wait for `dayEnd`. This week can also stop being complete, for example when a practice is added on Sunday, so it must not show twice.
- **PR 19, asking sooner:** someone who is ill for a week and never opens the app, while a repeating practice schedule goes on, sees the streak at 0 until they answer "What kept you away?". The app doesn't ask that until 14 days. Answering brings the streak back.
- **PR 26, two devices:** if both say on the same day that something hurts, undoing it on the first one removes the day for both.
- **PR 26:** scores are kept for 400 days, so a streak stops at about 57 weeks. The app's history starts in December 2026, so nobody can reach that before January 2028. The latest 20 or so answers about time away are kept, so a player who is away more often could lose the cover of an old one. Only the latest 250 activities are kept too, and an old day that was partly done beside one could become a missed day.
