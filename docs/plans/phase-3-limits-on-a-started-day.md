# Phase 3, part 2: limits on a started day

[Roadmap](../roadmap.md#phase-3-day-controls), Phase 3. This part fixes three known issues about injury limits on a day that is started or locked, and the gaps the plan review found next to them. They share two causes: a tick only recorded a place in the day, not the exercise done there, and a limit overwrote the day's stored workout.

## What changes for the player

1. **An exercise you ticked stays as it is when you then say it hurts.** Before, another exercise took its place and showed as done. It is skipped from then on, and everything not ticked still changes at once. The same goes for an easier exercise ticked on a Lighter, Easy or sore-spot day.
2. **Undoing a limit brings back the exercises it took out of a started or locked day.** Before, they stayed swapped or dropped, even after a mis-tap. A stand-in you have already ticked or logged a set for stays.
3. **Taking a tick back** brings in the stand-in if a limit now rules the exercise out. Ticking that one counts for that one.
4. **Saying that an exercise you swapped in hurts brings back the original,** if that one is allowed. Otherwise you get a stand-in. Before, on a started day the slot could go empty.
5. **A finished day shows what you really had.** Before, a swap that a limit had overruled came back once the day was over.
6. **A limit set or undone while a started day is marked off** is in that day when it comes back.
7. **A logged weight never moves to another exercise.**

**Not restored:** a day that was started, or locked, while the limit was already on. It was planned around the limit, and a started day keeps its plan. The days still ahead change.

## The rules it touches

No amount changes and no new exercise is offered. A limit still takes out everything it covers that isn't done. Point 1 matches what a low check-in does ("anything ticked stays"). See [Injury limits](../training-principles.md#injury-limits). No research section applies (tier C).

**Harder work must not come back by undoing a limit:**

- A limit on the legs closes Build's newest step for that week. Work from a closed step stays out when the limit is undone.
- Going back a stage, or to the first lifts, drops the day's original workout, as it does now. Taking the tick off a harder exercise afterwards brings in only work of the new stage. Before, it could bring in one of Advanced's lift-and-jump pairs.
- A day stored in Advanced leaves out all of Build's work whose step is closed, 20 m flying sprints and jumps included. Before, only 5-10-5s, full-speed cuts and repeat sprints were.
- If the limit itself moved the player to the first lifts, the lifts stay the first ones and the rest of the day comes back.

## How it works

- **`plan:{date}` gains `did`,** the exercise each tick was for, by slot. Every tick goes through `saveTicks`: the checkbox and *All done*. A ticked row always shows that exercise, and the counts of jumps, hard throws and barbell weeks read it too. A tick from an older version has none, and works as before.
- **It also gains `whole`,** the day's rows from before any limit, only while a limit has changed them. `rows` still holds what the day shows, so the previous version and finished days work as now. After a limit changes, each live stored day is worked out again from `whole`. It goes when the day is over or when nothing differs.
- **A stand-in in a slot of its own remembers the slot it stands in for** (`from`), so the two lists can be matched.
- **A stored row notes a saved swap the day didn't use** (`not`), so a finished day doesn't show it. Picking that swap again clears the note.
- **A slot's logged set belongs to its exercise.** One for another exercise in the same slot is kept under a key of its own in `overload` (`slot=exercise`).
- **A plan that doesn't change isn't written again.**

## Saved data

- **The previous version opens it.** It ignores the new fields. If it changes a limit itself it stores the day anew without `whole`, which is today's behaviour. A swap made there on an exercise ticked in the new version isn't seen by the new version, until both devices have updated.
- `privacy.html` already covers workouts, ticks and logged sets. `firestore.rules` doesn't change.

## Tests

| Test | Change |
|---|---|
| `limits.test.js`: tick an exercise, say it hurts | No longer `LOOKS WRONG`: the row ticked stays |
| `limits.test.js`: undoing a limit on a started day | No longer `LOOKS WRONG`: the same as a day not started, for a locked day too, and once it is over |
| `limits.test.js`: skipping an exercise you swapped in | No longer `LOOKS WRONG`: the original comes back, or a stand-in if it is ruled out too |
| `barbells.test.js`: a squat limit after a barbell session is ticked | The barbell squat stays the one done. A goblet squat used to take its tick |
| New | An easier exercise ticked on a low day; two limits, one undone, with a stand-in ticked; a day marked off meanwhile; a closed Build step; every lift skipped; a logged set; going back a stage with a limit on, or with a harder exercise ticked; one day turned back on while another waits for a limit to be undone; *Auto* on an easier exercise |

**Checked by random histories:** ticks, unticks, swaps, limits, undos, locks and low check-ins mixed on one day. A tick never changes exercise or vanishes, nothing ruled out is left unticked, a day doesn't change when it is over, and undoing everything gives the day back.

**Plans that should change:** only days that are started or locked when a limit is set or lifted. All others are compared before and after.
