# Phase 3, part 4: day states

[Roadmap](../roadmap.md#phase-3-day-controls), Phase 3. One control says what kind of day it is: **Training, Practice, Game or Day off.** It replaces the lock and ✕ buttons and the row of level buttons, and fixes the last two Phase 3 known issues. Part 3 made changing a day safe.

## What changes for the player

1. **One control for the day,** the same on Today, This Week and the Calendar. *Training* reads "Training (planned for you)", because the planned day may be a rest day.
   - *Practice* asks how hard: Chill, Light, Medium, High or Max. A new one starts at Medium. Pickup is a Chill or Light practice.
   - *Game* asks Medium, High or Max, and a new one starts at High.
   - Each state remembers its level, so a High practice changed to *Game* and back is still High.
2. **A league game gets the game warm-up:** running, mobility, planned cuts and build-ups, with no balance and no landing drills. Work that goes with a game says so: "After the game, before you lift", "After the game, not before".
3. **Level names that fit both.** They describe the effort:

   | | Now | Was |
   |---|---|---|
   | Chill | Easy jog or social pickup | Chill Pickup (easy jog / social) |
   | Light | Easy, almost no sprinting | Light Practice / Easy Scrimmage |
   | Medium | A normal practice or game, with some sprinting | Medium Competitive Game |
   | High | Hard for most of it | High-Intensity Competitive Game |
   | Max | About 3 hours, several games, or conditioning added | Max: 3hr Practice + Conditioning |

4. **The lock becomes *Keep this workout*,** a switch in the same control.

## The rules it touches

- **What each level does stays the same,** for practices and games alike: which days sprints, lifts and hard drills stay clear of, conditioning, and how the day scores.
- **The game warm-up** is change 1 of the [change plan](../research/change-plan.md#1-prevention-warm-up-on-practice-days). Report §7 supports structured warm-ups but not this detail (tier C).
- **Nordics and Copenhagens go on another day first,** because of the soreness they cause. If no other day will do, the week keeps one short set after its last game, as it has today. No player ends up with none because they play games.
- **Landing drills go on another day.** A Foundation week must keep the two days that the [training principles](../training-principles.md) promise wherever a safe day exists. Measured before and after over many schedules, and any drop is written down.
- **The ankle block stays off game days,** or its balance reach would come back there.
- The starting levels are our judgment (tier C). They lean harder, because a day set too easy lets sprints land next to it.

## How it works

- **`daystatus2:{date}` gains `kind: 'game'`.** A level without it is a practice, as now. `sessionOn` returns `'game'` for an event or a game. Part 3's `kindOf` includes it, so each has its own workout.
- **`changeDay` carries `kind`,** and so do copying a week, the presets and *Clear games*. Copying compares kinds as well as levels. *Standard Week* has a practice on Tuesday and a game on Sunday.
- **Everything that asks whether a practice was played asks about games too:** the score (`week.js`), time away (`time-away.js`), the taper notes (`workout-rows.js`, `check-in.js`). A tournament day is told apart by its event.
- **`js/ui/day-state.js` draws and wires the control** on all three screens. In This Week's setup and the Calendar it is in place. On Today and in the week list, a button with the current state opens it.
- **In a taper or recovery window** all four states can be set. *Day off* stays, because a sick player needs it: it also takes out the taper's short sprints. **On an event's own days** only *Keep this workout* shows, and only if the day is already kept, so it can be released.
- **The Calendar** offers *Keep this workout* after loading that day's week.

## Saved data

- **The previous version opens it.** It ignores `kind` and shows a practice. A finished or started day keeps the warm-up stored with it. If it changes the day, the kind is lost and the day is a practice.
- **Scores must not differ between versions,** or two devices would overwrite each other: a game scores as a practice does.
- **Games already entered as a level stay practices.** The guide and the pull request say so.
- `firestore.rules` doesn't change. `privacy.html` is checked for the new field.

## Left for part 6

Swapping a day's work (⇄) keeps its own button until then.

## Tests

| Test | Change |
|---|---|
| `practice.test.js`: a regular league game | No longer `LOOKS WRONG`: the game warm-up |
| Tests that read level names | The new names |
| New | Sprints, lifts and conditioning are the same whether a day is a game or a practice; Nordics and landings over all schedules of up to four games; notes on a game day; no ankle block on one; each state's level remembered; copying a week and presets; a game in a taper; an event added on a kept day; the score of a game; the previous version |

**Plans that should change:** weeks where the player picks *Game* or *Standard Week*. Weeks set by level alone are compared before and after.

## What the review of the change found

- **Landing drills bounced between weeks.** The first version could use both Sunday and Monday. The next week's Monday then lost its drills, sometimes on the speed day. It now uses one of them at most, and only when no other day will do. The Light and Regular goals could also be left with one landing day after two games, and no longer are.
- **The control:** a quick second tap was ignored, an open dialog kept showing the old state after another device changed the day, the Calendar didn't show that a day was kept until its week had been opened, and focus could get lost on closing. All fixed.
- **A tournament day lost its "first game" wording** once its event was deleted. Fixed.
