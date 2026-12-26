# Phase 3, part 3: changing a day never loses or moves work

[Roadmap](../roadmap.md#phase-3-day-controls), Phase 3. The review of the day-states plan split it in two. This part makes changing a day's level or work safe. The new control, part 4, rests on it.

## What changes for the player

1. **A wrong tap no longer costs a workout.** Choosing the wrong level and then the right one brings back a started, locked or finished day as it was. So does swapping a day's work and clearing the swap. Before, the day was planned again.
2. **What a low check-in took out stays out when the day's level changes.** Before, a player who checked in Easy and then set a practice got the lost lift on a later day. Marking the day off already kept it out.

## The rules it touches

- **Point 1** uses part 1's rule: not if the day's sprints, lifts or conditioning have since gone to another day, or a day next to it has since got sprints or a lift. Work already ticked always comes back.
- **Point 2** is the owner's rule that nothing a low check-in removes may return elsewhere, with the same exception for an Easy day's only lift. No amount changes. No research section applies (tier C).

## How it works

- **`daystatus2:{date}` gains `was`,** one workout for each state the day has been in: its level, or its swap. Each has what part 1 stores for a day off: the plan, what its week had left, the days beside it, and its lock. It is a new field because the previous version reads `kept` as belonging to the day's level now, and would put a full lift on a game day.
- **Only a workout the player used goes in:** one with its own ticks or logged sets, a locked one, or a past day's. One stored by the app after the wrong tap doesn't replace anything. Ticks from another state don't count as its own.
- **Coming back to a state** takes its workout out of `was`, and checks it with the week worked out as if the day were already back in that state. Otherwise a game's smaller week would refuse a workout that fits.
- **Going through Day off keeps `was`.**
- **A changed day remembers the workout it had when the low check-in applied** (`lowOn`). What that check-in takes out of it is `removed`, which the planner now counts for any changed day, less what the check-in takes out of the day as it is now. Every later change and check-in is worked out from that one workout, so the route taken makes no difference. Coming back to it drops both, because the workout is whole again and the check-in applies on top.
- **Two quick taps wait for each other,** so the second never saves over the first.

## Saved data

The previous version ignores `was` and `lowOn` and drops them if it changes the day, which is today's behaviour. `firestore.rules` doesn't change.

## Tests

| Test | Change |
|---|---|
| New | Wrong level and back, and swap and clear, on a started, locked and finished day; through two wrong levels; through Day off; a finished day redrawn in between; two quick taps; two days of locked conditioning; a low check-in and then another level, in each season phase; several changes and check-ins against the direct way |
| `week.test.js`: a level tapped and a workout next to a lift done since | The first now also checks that going back returns the workout; the second also covers a swap |
| Tests that swap a day | They use `changeDay`, as the buttons now do. Nothing they check changed |

**Plans that should change:** weeks where a day's level is changed after a low check-in, or changed and changed back. All others are compared before and after.

## What the review of the change found

An independent review, all three after a low check-in and several changes to the day:

- Saving the check-in again on a day off brought back a lift it had removed.
- What was removed was remembered from an earlier round trip, after the check-in or the week had changed.
- A level tapped on the way to another could make the check-in take out extra lifts.

They shared a cause: what was removed was added up step by step. `lowOn` above replaced that. Checked with 390 random routes to the same day: with only that day changed, every one ended with the same week.

The previous version was run on data saved by this one. It opens it, and a day off that was started before it became a game has no lift when turned back on.
