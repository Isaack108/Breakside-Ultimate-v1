# Phase 3, part 1: a day keeps its workout

[Roadmap](../roadmap.md#phase-3-day-controls), Phase 3. This part fixes four of its nine [known issues](../decisions.md#phase-3-day-controls). They share one cause: marking a day off, unlocking it or changing what it is throws away the day's stored workout, or leaves the wrong part of it behind. The new controls in part 3 rest on this, so it comes first. The buttons stay as they are.

## What changes for the player

1. **Marking a day off and back on brings back the same workout.** Before, a started, locked or finished day was rebuilt from today's rules, so its exercises could change while its ticks stayed. The exception: if its sprints, lifts or conditioning have since been done, started or locked on another day, and both would be more than the week asks for, or a day next to it has since got sprints or a lift, the day is planned again. A missed day doesn't count. Work already ticked always comes back.
2. **A low check-in after marking a day off counts the same as before it.** Only the work the check-in would have left may move to another day. Before, all of it moved, so a player who felt ill, marked the day off and then checked in could get those sprints a day or two later.
3. **Unlocking never erases a workout you have started or finished.** It only releases a day that is still ahead with nothing ticked or logged.
4. **A locked day that is marked off, swapped, or becomes a practice is no longer locked,** so it doesn't keep a full lift. A day off can't be locked. Before, a locked day set to a High game kept all four lifts on top of the game. Marked off and back on, it is locked again as it was.

## The rules it touches

No amount or exercise changes. The exception in point 1 keeps a second full speed day from coming back next to one just done. Point 2 follows the owner's preference that nothing a low check-in removes may return elsewhere, and [Readiness](../training-principles.md#readiness). It makes the order of the two taps stop mattering. Point 4 follows the rule that a hard practice or game is the day's session.

No research section applies: these are about how days are stored (tier C).

## How it works

- **`daystatus2:{date}` gains `kept`,** the workout the day had when it was marked off, `keptWeek`, what its week had left to place then, `beside`, the sprints and lifts on the days either side, and `locked`. Turning the day back on at the same level moves a started, locked or finished workout back to `plan:{date}`. A day with nothing stored is planned again, as now; its `kept` is only for a late check-in. Choosing another level, or changing the day's swap, drops all four. If the day also has a stored plan, such as from another device, that one wins. A past day's plan that was only worked out for the screen (`preview`) is never kept. The plan can't stay in `plan:` while the day is off: many rules read a neighbour's or an earlier day's plan and would count work nobody did.
- **A check-in on a day that is off is worked out as if the day were on, with the workout in `kept`.** `logCheckIn` plans the week that way in memory, in one step with nothing saved or scored, and writes what the check-in takes out to `removed`, and `speedPart` and `repeats` as for any low day. Planning the day afresh instead would take work from days it never belonged to.
- **Marking a finished day off uses the same calculation,** because its own check-in is settled and a later one would be missed.
- **Unlocking looks for ticks and logged sets,** and at whether the day is over. The stored reason stays `locked`, because the deload rules go by it.
- **A lock without a stored plan means nothing.** The planner used to fall back on the lock's saved counts, which is what put lifts on a game day. Only locks from before plans were stored rely on those counts, and old data doesn't need to be kept.

## Saved data

- **The previous version opens it.** It ignores `kept`, and drops it when it changes the day. Turning such a day back on there rebuilds it, as it always did.
- **`lockedDayPrescriptions` is still written,** because the previous version reads it.
- **Signed in,** `daystatus2:` entries already sync one by one, so nothing changes in the cloud layout or in `firestore.rules`.
- **`privacy.html`** already says that workouts are saved. Nothing new about the player is.

## Tests

| Test | Change |
|---|---|
| `check-in.test.js`: a low check-in after the day is marked off | No longer `LOOKS WRONG`: the same week in either order |
| `scoring.test.js`: marking a finished day off and back on | No longer `LOOKS WRONG`: same exercises, same score |
| `scoring.test.js`: unlocking a day that was trained | No longer `LOOKS WRONG`: same as a day never locked |
| `week.test.js`: a locked day marked off, or made a game day | No longer `LOOKS WRONG`: no lift on either |
| `check-in.test.js`: a locked low day marked off | Now the same as a day that wasn't locked. A full locked day marked off frees its lifts for the rest of the week; before, they counted as done |
| New | A started or locked day marked off and on; one whose work was done elsewhere, or beside it; the *None* button on a day off; a workout another device ticked; a changed level or swap; editing or raising a check-in on a day off; a check-in days later; a missed day checked in low and marked off; a `preview` plan is not kept; both orders of check-in and day off agree on every day of three kinds of week |

**Plans that should change:** only weeks with a locked day that was then marked off, swapped or changed, and weeks where a day was marked off before a low check-in. Every other week is compared before and after.

## Left for later parts

- Limits on a started day (part 2). That includes one set while a started day is marked off: it applies when the day comes back, but the finished day would show the original exercises.
- Choosing a level by mistake and then None, or swapping a day and clearing it, still rebuilds the day (part 3).
- A low check-in after swapping a day still moves the full original work (part 5).
- The buttons, the level names, and practice or game (part 3).

## Review of this plan

A fresh reviewer tried 128 schedules and found five things that affect players, and four to fix. All are fixed above or in the code.

| Finding | Now |
|---|---|
| A restored day could add a second full speed session, even on consecutive days | Planned again if its work is now on another day |
| A late check-in could remove work the day never had | It goes by the workout the day had |
| A past plan worked out only for the screen could be saved | Never kept |
| *Reset games*, presets and swaps lost or kept the wrong workout | Carried at the same level, dropped with a swap |
| Marking a locked day as started could halve a week or lose its plan | The stored reason stays as it is |
| `speedPart` and `repeats` were missed, and a sync could have seen the day as on | Both written, in one step |
| It didn't say what happens to the lock, or which plan wins | Stated |
| A mistaken tap still erases a finished workout | Listed for part 3 |

## Review of the change

A second fresh reviewer found three things to fix, and all are fixed:

| Finding | Now |
|---|---|
| A day turned back on could sit next to a lift done since: two lifts in a row, or full sprints the day after one | Planned again |
| *None* in the level buttons turned a day off back on without its workout | It does the same as ✕ |
| A workout ticked on another device while the day was off was erased | It stays |

**Checked afterwards:** 267 random weeks with games, tournaments and all stages, each with a locked day marked off, other days trained, and the day turned back on. None put a new lift or sprints next to a day already trained. 80 random two-week histories without a lock gave the same plans and scores as the previous version.
