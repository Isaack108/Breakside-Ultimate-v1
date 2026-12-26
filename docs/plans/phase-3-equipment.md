# Phase 3, part 5: plans by equipment

[Roadmap](../roadmap.md#phase-3-day-controls), Phase 3; must-have 3 of the [vision](../vision.md). The player says what they have, **full gym, dumbbells only or no gym**, and plans and swaps use only what they can do. First-run setup asks in Phase 4. This part builds the plans and a setting. A reviewer checked the first draft, and [what changed](#what-the-review-changed) is at the end.

## What changes for the player

1. **An Equipment card on the Athlete tab:** Full gym, Dumbbells only or No gym. Everyone starts on Full gym, which changes nothing.
2. **Every lifting session keeps a squat, a hinge, a push and a pull,** from the first lifts the app already has.

   | | First session | Second session |
   |---|---|---|
   | Dumbbells only | Goblet squat, dumbbell RDL, push-up, dumbbell row | Split squat, dumbbell RDL, dumbbell overhead press, dumbbell row |
   | No gym | Goblet squat with a backpack, single-leg glute bridge, push-up, backpack row | Split squat, single-leg glute bridge, push-up, backpack row |

3. **No machines, bikes, sleds, jump boxes, bands, foam rollers or massage balls** without a full gym. Where the bike would come up there is a tempo run, or small-sided games on a day that already has tempo. Arm care uses its no-band exercise.
4. **It applies from today,** also to what isn't ticked on a started or kept day. Finished days don't change. Changing back the same day undoes it.
5. **Barbells need a full gym.** Back in one, they return on a Monday:
   - **Back within a week:** as if nothing happened.
   - **Under four weeks away:** a light week, then no heavy week the week after. Not in a week with a tournament or taper.
   - **Four weeks or more:** the start of barbells again, with four easy weeks. They also wait for tournaments, limits and easing back, as they do the first time.
6. **The Exercise Bank says what needs a gym or dumbbells.**
7. **A bug fixed on the way:** with running and bike work both skipped, swapping a day to conditioning could stop the week from loading. Conditioning is no longer offered when nothing is left of it.

## The rules it touches

- **Report §9** [A, borrowed]: light loads build muscle and some strength when sets stop 1–3 reps short of failure. Its no-gym circuit has one exercise per pattern: split squat, hip thrust, push-ups, backpack row. Maximum strength gains are smaller, and the card says so.
- **Dose:** the first lifts' own (2 sets, then 3 with 2–3 reps left). How-tos give harder versions: a loaded backpack, a raised back foot, a slower way down.
- **Prevention needs no equipment** (§9): Nordics, Copenhagens, landings and warm-ups stay. How-tos that name a bench or band give something from home too. The low box jump becomes the other drill in its slot, small hops, with the same number of contacts.
- **Ours (tier C):** four weeks as the line for starting barbells again, and the light week after a shorter break.
- **Cones, a disc, open space and a partner** count as things every player has.

## How it works

- **`js/engine/equipment.js`** lists what needs a gym or dumbbells, and has `lacksEquipment(ex)`. `exerciseBlocked` asks it as well as the limits, so every place that respects a limit respects equipment. The limits editor and the bank use `limitBlocks`, which is the limits alone.
- **`catsFor` puts stand-ins** where equipment takes out a whole kind: tempo for the bike, the no-band exercise for the band. It gives Advanced's lift slots first lifts, as limits do.
- **`stepEarned` gives the first lifts** in weeks without a gym. A started or kept barbell day keeps its step and changes row by row, as with a limit, so changing back restores it.
- **Restarting barbells is worked out, not written:** `barbellsAgreed` returns the Monday of the return after four weeks away, and every existing rule counts from there.

## Saved data

- **`settings2` gains one entry, `equipment`:** `{ has, since, gone, back, before, was }`. `since` is the day of the last change, `gone` and `back` the time without a gym, `before` the one before that, and `was` the entry before, for changing back the same day. It is one entry so that two devices can't mix two changes. No entry means a full gym.
- **The previous version ignores it** and plans gym lifts on days not started. Everything saved with a day is an exercise it knows.
- `privacy.html` lists it.

## Left for later

- Setup asks for equipment (Phase 4). "No gym today" (part 6).
- Barbells at home, or a bike without a gym: v1.0 has three choices.
- Harder dumbbell lifts, such as Bulgarian split squats, without the barbell steps.

## Tests

New `tests/equipment.test.js`:

- Every exercise is listed on purpose, and how-tos don't ask for what a player lacks.
- For each equipment choice, across stages, phases, goals and limits: no plan or swap needs what the player lacks; lifting days have all four movements; sprints, Nordics and warm-ups match a full gym.
- Started, kept and finished days; changing back the same day; an Advanced day with one lift ticked.
- Barbells: a break within a week, a short one, a long one, two in a row, a return in a tournament week, during the four easy weeks, and Advanced from before the steps.
- The barbell question isn't asked. Running skipped, with a swap to conditioning.

**Plans that should change:** none with a full gym. Compared before and after.

## What the review changed

- Two new backpack lifts were dropped: the lifts in the app already cover each movement, without new steps, doses or saved exercises.
- Barbells after a long break now go through all the first-time rules, not only four easy weeks.
- The bike and the band have named replacements, on new and stored days.
- The saved setting is one entry, and a same-day change can be undone.

The review of the finished change found more, all fixed: barbells came back during a taper at the old weights, a second short loss of the gym cancelled the light week, the toast and the card gave different dates, a change after travelling west could be lost, and a kept heavy day asked for RPE 8–9 with a backpack.
