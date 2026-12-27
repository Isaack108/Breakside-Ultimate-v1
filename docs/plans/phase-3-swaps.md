# Phase 3, part 6: swaps for today

[Roadmap](../roadmap.md#phase-3-day-controls), Phase 3, the last part. The ⇄ button asks **what's in the way** instead of which pillar to swap in.

## What changes for the player

⇄ opens a dialog with the choices that fit the day. One tap applies a choice, the day says what was changed, and the dialog can undo it. No gym and No field can both be set.

1. **No gym:** *Dumbbells only*, *No equipment* or *Lift another day*. The first two keep today's lifts, in the versions [part 5](phase-3-equipment.md) gives a player without a gym. A bike becomes a run. No work moves to another day. *Lift another day* plans the week again with no lift on this day.
2. **No field:** the week is planned again with no sprints, cuts, hard jumps, games or disc work on this day. The day gets what still fits: a lift, an easy run or ride, or rest. Landing drills stay, because they are prevention and need a few metres.
3. **Something hurts:** today, this opens the check-in, which offers the injury limits after a sore spot or pain. On a later day it opens the limits.
4. **Something else:** the list of pillars, as it is now.

**Once a day is started,** what is ticked stays. No field takes off the field work that is left, and it isn't owed: sprints half done today must not come back whole tomorrow. *Lift another day* and *Something else* aren't offered then.

Two fixes the dialog rests on:

5. **A swapped-in lift is one of the week's lifts.** Now, swapping conditioning for a lift adds a third, so a week can have lifts on Wednesday, Thursday and Friday.
6. **A low check-in after a swap doesn't owe the original work.** Now, swapping out Monday's sprints and then checking in Easy still puts full sprints on Tuesday. The owner's rule is that nothing a low check-in removes returns, including through swaps. Checking in first already works.

## The rules it touches

- **Placing the week:** all its rules apply to what No field and Lift another day move: hard days, spacing, tournaments.
- **Report §9** for lifts without a gym (part 5), and **§2** for tempo under 70% as easy work.
- **Pain** goes through the check-in and limits. No new rules for pain.
- **Ours (tier C):** what needs a field, and counting a swapped-in lift.

## How it works

- **The day's status gains `noField`, `noLifts` and `gear`** (`dumbbells` or `none`).
- **`noField` and `noLifts` are part of what kind of day it is,** like its level. So `changeDay` already brings a kept or finished workout back, and settles what a low check-in took out. Changing the level drops them. `gear` stays whatever the day becomes.
- **The planner** puts no speed, disc work, repeat sprints, hard jumps, build-ups or sharpening sprints on a `noField` day, and no lift on a `noLifts` one.
- **`onDay(date, fn)`** in `equipment.js` names the day being built, because `exerciseBlocked` is asked from about 30 places that don't know it. It wraps the rows and the swap menus, which are all synchronous.
- **Tempo runs replace games and repeat sprints** on such a day, never all-out bike work.
- **On a no-gym day** lifts are dosed as first lifts: no RPE 8–9 and no barbell notes. The day keeps the gym version as `whole`, so undoing brings it back.
- **A low check-in after a swap** uses `lowOn`, which marking a day off already uses. No new field.

## Accepted

- **No gym can change which exercise a later day gets in Advanced,** because a kind of work that is left out doesn't use up its turn. Units and days stay the same.
- **A practice set after a day was planned, then a low check-in,** still leaves the day's sprints owed. The practice moved them, not the check-in.
- **Swapped-in conditioning and disc work still don't count toward the week's.** That is the written rule.

## Saved data

`daystatus2:` gains the three fields. The previous version ignores them: it plans the day as a normal one, and ticking a started no-gym day there brings barbell lifts back. Nothing is lost. `privacy.html` names them.

## Left for later

How the dialog looks (Phase 4).

## Tests

New `tests/swaps.test.js`:

- No gym in every stage and phase: nothing needs the gym, no other day's units change, no barbell notes, ticks stay, undo restores the same lifts even after a tick.
- No field on every day of many weeks: nothing on it needs a field, no hard work beyond what the week had, two such days in a row, a started day owes nothing, undo.
- Lift another day; both at once; limits, low check-ins and a day off on top.
- Swapped-in lifts: never more lifts than the week without the swap.
- Easy after a swap leaves the same work owed as Easy before it.
- The previous version opens the data.

**Plans that should change:** only weeks with a swapped day, and only their lifts.
