# Phase 4, PR 6: grouped parts

[Build order](../roadmap.md#phase-4-build-order), PR 6. The rule that turns a day's exercises into the parts Today and the player will show ([screen map](../specs/screen-map.md#grouped-parts)). No sign-off: nothing on screen changes.

## What changes for the player

Nothing yet. PR 7 draws the parts.

**Must not change:** plans, doses, order, exercise IDs, ticks, scores, saved data, and anything on screen.

## The rule

A new file, `js/engine/parts.js`, with one function: `partsOf(d, rows)`. It takes the rows a day shows, after any check-in, limit or swap, and returns its parts in order.

| Rows | Part |
|---|---|
| `warm_up` | **Warm-up**, or **Warm-up after practice** when a practice day has a lift |
| `landing` on a training day | **Landings** |
| `session_warm_up`, and `landing` on a day with a practice or game | **Before practice**, **Before the game**, or **Before your first game** on a tournament day |
| `posterior_chain_prehab` (Nordics and Copenhagens) after a practice | **After practice** (**After the game** if the player changed it to one) |
| The same on any other day | **Hamstrings and groin** |
| `ankle_calf` | **Ankles** |
| `arm_care` | **Arm care** |
| Everything in Recovery | **Recovery**, the only optional part |
| Sprints, jumps, cuts, lifts, throws, conditioning | Each its own part, with the exercise's name |

- **Only neighbors join,** so reading the parts in order always gives the day's rows in the same order. If other work comes between two of a kind, they stay two parts. That takes work ticked before a low check-in, such as calf raises ticked before an Easy day adds balance at its end.
- **A row belongs by its slot's category,** not by the exercise in it, so a swap or an easier stand-in stays in its part.
- **On an Easy day, joint mobility is a part of its own, Mobility,** and on a training day with a sore spot too. `applyCheckIn` puts it first, as the day's warm-up, and the rest of Recovery comes last. Once ticked it goes back to its old place, so the rule goes by the check-in and not by where the row is.

Each part has:

| Field | What it is |
|---|---|
| `key` | For PR 7's `data-part`, and never twice in a day. A group's is a fixed word, with `-2` for a second piece. A single exercise's is its slot, so a tick or a swap keeps it, and an easier stand-in, which has a slot of its own, gets a new one |
| `name` | From the table |
| `rows` | The day's own rows, not copies |
| `done`, `total` | A part is ticked in full only when they are equal |
| `minutes` | From `estMinutes`, as the day's total is. Each is rounded, so they can add up to a minute or two more or less than the day |
| `optional` | True only for Recovery work |

**Not a field:** whether the player shows one page or several. That is the player's job (PRs 12 and 13).

## How it is built

- `annotateRows` in `js/engine/week.js` already counts a day's ticks for Today and the week. It returns the `parts` as well, so nothing else has to call the rule. Nothing reads them until PR 7.
- `js/engine/practice.js` works out whether a "game" is a tournament's or one the player set. That line becomes a function both files use.
- The new file goes in `FILES` in `sw.js` and in the preload list.

## Choices

- **"Hamstrings and groin" on days without a practice.** The screen map only names *After practice*, but Nordics also follow lifts. The words are the category's own.
- **Landings on a practice day are always in *Before practice*,** even if limits took out every other part of that warm-up. Otherwise they would look like work for any time.
- **A Light practice is a pickup,** as the planner already treats it: it has *Warm-up* and *Hamstrings and groin*, not *Before* and *After practice*.
- **Mobility stays optional,** like all of Recovery, even when it opens an Easy day. Nothing on an Easy day should push.
- **A practice day's lift keeps its own warm-up part,** and its name says it is after practice. The lift comes before *After practice* in the day's order, so with a plain *Warm-up* it would look like something to do before practice. Added after the second review.

## Research and safety

No training rule changes, so no research section applies. Prevention parts are never optional, and a test says so.

## Tests

- **New `tests/parts.test.js`:**
  - Over many weeks (each stage and phase, no practice to four hard days, a tournament, full, Lighter, Easy and sore-spot check-ins, limits, no gym, each goal): the parts hold exactly the day's rows in order, each group holds only its own kind, and appears once unless something was ticked before a low check-in, every sprint, lift, throw and conditioning exercise is alone, only Recovery is optional, keys are unique, and the rows aren't changed.
  - Written-out examples: a speed day, a practice with landings, a practice with a lift, a game, a tournament, an Easy day, an Easy practice day before and after ticking its mobility, and a rest day.
  - A half-ticked group counts its ticks and isn't full. A limit or swap on one drill leaves the rest and the key alone. A finished day has the parts it had on the day.
- **Expected to change:** the one test in `tests/prevention.test.js` that compares all of what `annotateRows` returns. It will compare the two counts.
- Any other changed test is a bug until explained.

## Left for later

- **PR 7:** ticking mobility on an Easy day moves it down the list, as it does today. Either let it glide there or keep it first.
- **PR 7:** don't show the parts' minutes and the day's as an exact sum.
- **PR 8:** draw *Practice* straight after *Before practice*, and everything below it as after-practice work, the lift included.
- **PR 8:** an Easy practice day's *Before practice* is only balance, while the advice is to walk through or stay home. The two have to fit together.
- **PR 8:** what the main button offers on an Easy day, where the first part is optional, and the words for a Light practice.

**Docs:** roadmap, decisions, and the part names in the screen map. The README and guide don't change, because the app doesn't.
