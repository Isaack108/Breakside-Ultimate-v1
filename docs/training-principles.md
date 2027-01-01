# Training principles

Why each training rule in Breakside exists, what its current value is, and how much evidence stands behind it.

This was converted from a peer-review dossier dated 23 September 2026, written by the AI assistant that built version 2. Every rule and number was checked against `breakside.html` on 22 December 2026. Values here are the code's. The reasoning and confidence tiers are the dossier's. [The last section](#what-no-longer-matches-the-dossier) lists what changed.

## Confidence tiers

| Tier | Meaning |
|---|---|
| **A** | The *principle* is established practice, though the specific value still needed choosing |
| **B** | Reasoned and consistent with common practice, but unvalidated in this context |
| **C** | Chosen because it looked plausible. No evidential basis |
| **None** | The rule was added or changed after the dossier, so nobody has rated it |

**The structure is largely tier A, and almost every magnitude is tier C.** The tiers are the dossier author's own assessment and are open to review. The dossier recorded no review of this programming by a qualified professional.

## Scope and safety

Breakside plans and logs training. It is not a medical device or a substitute for coaching.

Its injury-mitigation features (game buffers, the Foundation gate, the landing check) are heuristics that encode conventional caution. They remove some obvious ways to get hurt. They have not been validated against injury outcomes and guarantee nothing. The design leans conservative because players train largely unsupervised.

## The six pillars

| Pillar | Quality |
|---|---|
| Orange | Strength and power. A lighter dose in Foundation and Build, the 4-week wave in Advanced |
| Skill | Throwing, cutting footwork, contested disc, disc-in-hand conditioning |
| Blue | Small-sided games, tempo, bike work, aerobic base. [Repeat sprints](#repeat-sprints) before the season from Build on |
| Red | Acceleration, deceleration, change of direction, and relaxed flying 10s after a few weeks. Harder jumps, faster flying sprints, full-speed cuts and 180° turns in [Build](#the-build-stage). All-out sprints and depth jumps in Advanced only |
| Prevention | Warm-ups, landing drills, Nordics and Copenhagens, ankle and calf work |
| Recovery | Mobility, foam rolling, light core work, breathing |

- **Skill is its own pillar** because it does the most to make someone a better *ultimate player*, not just a more athletic one.
- **Prevention is separate from Recovery** because it is the best-supported work in the [research report](research/field-sports-training.md) (section 7 [A]). As one pillar called "Recovery / Mobility", it looked optional. It has no units: the week places it by the rules below.
- **Core stability is in Recovery.** The report has no evidence that light Pallof holds or bird dogs prevent injuries.
- **Blue is capped at two categories a session** (tier A), because repeat sprints, aerobic tempo and game-specific work train competing systems and interfere when stacked.
- **Skill is treated as low-cost**, so it can share days with other work. This is a judgement; see [question 4](#open-questions).

## Units: the weakest abstraction

Volume is counted in units. A unit is a slot, not a set, rep, minute or load, and it does not convert evenly into exercises:

| Units on a day | Orange | Red | Skill |
|---|---|---|---|
| 1 | 1 | 1 | 1 |
| 2 | 3 | 3 | 3 |
| 3 or more | 6 (all categories) | 3 (all categories) | 3 (its cap) |

Counts are for the Foundation tier with no injury limits. Blue ignores this table: each session follows a season template of one or two drills.

So a weekly Orange target of 6 means two full sessions. Sets and reps come from the exercise bank, or from [the lifting steps](#the-lifting-steps), and do not change with units. **The system cannot measure how much work was done**: it cannot tell a heavy squat session from a light one.

## Weekly targets

Games already supply some qualities, so training for those recedes as games increase (tier A). The numbers are tier C.

| Pillar | Base units | Responds to |
|---|---|---|
| Red | 5 / 4 / 3 | 0, 1, or 2+ days that week at High or above |
| Blue | 6 / 4 / 2 / 1 | Game-load points: under 4, 4–6, 7–9, 10+. Points are the sum of each day's level, Chill 1 to Max 5 |
| Orange | 6 | Nothing |
| Skill | 4 | Nothing |

Tournament windows count too: event days as 5, recovery days as 4, the last 3 taper days as 3. A week with earlier taper days has targets of its own ([Tapers](#tapers)).

Three multipliers are then applied together: season phase, missed sessions and recovery week. The season's can't raise Red above 5 or Blue above 6, the most a week holds, so the other two always cut into real work. **Their interaction was never modelled.** Floors stop a collapse: Orange 2, the others 1. In-season, a week with most days off and 4+ missed sessions together take Orange from 6 to about 2, a third of base. In a [deload](#deloads) only the season phase applies.

## Training goals

The player chooses how much a week holds. The goal never changes which exercises they are ready for. The report has no trial of plans for different goals, so the differences are ours (tier C). [PR 26](plans/pr-26.md) has the details.

| Each week | Light | Regular | Competitive |
|---|---|---|---|
| Lifts | 2, the second a short one; 1 in-season | 2; 1 in-season | The full plan |
| Speed | 1 day | 1 day | 1, sometimes split |
| Conditioning | None with a Medium-or-harder day; otherwise 1 easy session or small-sided games | 1; none with two of those days | Up to 2 |
| Disc work | About 10 minutes of easy throwing | 1 block | 2–3 blocks |
| Hard throwing | None | 1 day at most | 1 day at most |

- **Every goal keeps the prevention core:** practice warm-ups, Nordics, Copenhagens and landings (tier A, [sections 3 and 7](research/field-sports-training.md)). Landings are on at least two days, one of them a day of its own if nothing else is planned. A week with three or more league games can have one, when its free days are next to each other.
- **Sessions go, effort doesn't.** What stays keeps its exercises, sets and effort.
- **The goal is a limit applied last, not a multiplier,** so it never stacks with missed sessions, tapers or low check-ins to take the last lift or speed session.
- **Two lifts a week outside the season for every goal,** because the report gives beginners 2–3 ([section 4](research/field-sports-training.md)). Light's second has three lifts instead of four: a squat, a hinge, and a push or a pull (tier C). It never takes the place of the speed day. One a week in-season holds strength (tier A for 12 weeks).
- **Resting from a practice adds nothing.** A practice on a day marked off still counts when deciding on conditioning.
- **A day with nothing planned is a rest day,** so there is nothing to miss. It counts toward [time away](#coming-back) only once a week has passed with nothing done, and it doesn't replace the rest day the player chose.
- **Taper days** keep their short throwing. Light's is easy throwing.

**Moving up** starts on a Monday, one step a week at most: a full second lift, then Regular's conditioning and disc block, then full lifting and disc work, then Competitive. A step waits in a taper, tournament or deload week, in easy weeks after a season, while the player is ill, hurt or easing back, when at least half of the last 14 days were Lighter or Easy, and after a week that wasn't trained. An injury limit holds a step back for its first four weeks, so that a permanent one doesn't stop it for good (tier C). Moving down happens at once.

**After Light, hard throwing starts at its short dose again,** however long the player has trained (tier C, from [section 6](research/field-sports-training.md)'s advice to build up).

## Placing the week

**Conditioning is on two days a week at most** (tier C), counting any already started or locked but not one it was swapped into. Before, a unit that didn't fit could get a third day once the first was done.

The rest day, the speed day and the lifting days are chosen together by scoring every combination. Conditioning and skill then fill the easier days, then landing drills, and Nordics and ankle work go in last.

**Rest and minimums**

- One rest day a week, unless nothing is free. A day marked off counts.
- At least two lifts a week, or one in-season, and one speed session, where a permitted day exists.

**Speed**

- All on one day a week (tier B). Some Advanced weeks have [two short days](#two-short-speed-days) instead.
- Never on a Medium-or-harder game or practice day, the day before one, the day after a tournament window, or the first day back after two or more days off. Sprinting on fatigued hamstrings is the classic strain setup.
- The day after an ordinary hard day, accelerations and the small landing dose only, and only when no clearer day is free. See [Next to a hard day](#next-to-a-hard-day).
- On a pickup day, no more than 2 units, done before playing (tier C).

<a id="next-to-a-hard-day"></a>**Next to a hard day**

A hard day is a Medium-or-harder game or practice, or any day in a tournament's last 3 taper days, event or recovery window. These rules cover that day itself, the day before and the day after, in both tiers.

- **No layouts, jump catches, hard cutting or sprinting drills.** An easier drill takes the place: mirror shuffles, one-hand catches or the marking ladder. Throwing stays.
- **Advanced's lift-and-jump pairs become the plain lift.**
- **Why:** the report says no plyometrics when tired or after practice ([section 3](research/field-sports-training.md) [B]) and 48 hours between intensive sprint sessions (section 2 [A/B]). Counting a practice as one, the day-before rule for jumps and cuts, and layouts, which the report doesn't mention, are caution (tier C).
- **Accelerations: 6, or 4 if the legs feel heavy** (tier C). A player who skips them under an injury limit gets no speed that day, because only stops and cuts would be left.
- **Landing drills stay,** as prevention. The speed day after a hard day has the 25-contact dose instead of 40 or 50.
- **A day already started or locked is checked again.** If a hard day appears next to it, what isn't ticked and no longer fits goes. Before a hard day that includes accelerations, and the week's speed then moves to a clearer day if there is one. Its landings drop to the small dose. A finished day keeps what it had.
- **With three hard days a week there may be no hard drills at all.** Practices supply the hard cutting and jumping.

**What a Foundation speed day holds**

- **Accelerations, stops and planned cuts.** Stops and 45° or 90° cuts are at moderate speed, where the [research report](research/field-sports-training.md) starts beginners (section 2).
- **No all-out sprints.** Sprinting flat out in week 1 is a hamstring risk, and the report adds flying sprints only after 4–6 weeks. Relaxed flying 10s come then (below).
- **Skipping *Top-speed sprinting* removes the accelerations and falling starts too,** the sprints inside skill drills (cut-timing reads, ladder exits, throw-and-chase), and in Advanced the sled sprints and the depth jumps that end in a sprint. Easier trims them. A player with a pulled hamstring expects that limit to cover every sprint. Stops and cuts stay unless *Short sprints & cutting* is skipped.
- **The field warm-up slows down with that limit, in both tiers.** While *Top-speed sprinting* is skipped, its build-up runs to 80–90% become easy runs under 70%, so it still warms the player up without fast running.
- **No 5-10-5s.** The report brings in 135–180° turns after the first 8–12 weeks.
- **Six accelerations, growing with trained weeks:** 10 m in weeks 1–2, 15 m in week 3, 20 m from week 4. Falling starts stay at 10 m. The distance is the same at every stage, so moving up never changes a finished day.
- **Rest** is 90–120 seconds after accelerations and about 4 minutes after top-speed sprints, in both tiers. The player starts it after each set.

**Relaxed flying 10s (Foundation)**

A 20 m run-in, 10 m fast but relaxed, and about 4 minutes between runs: the report's version for untrained runners ([section 2](research/field-sports-training.md) [A/B]). Some near-top-speed running goes with fewer hamstring injuries, though the studies only observed players [A]. They count as max-speed sprints for every rule here. The conditions are ours (tier C).

- **They start after 4 trained weeks and 4 acceleration sessions.** A week can count with little sprinting in it, so weeks alone aren't enough.
- **Two at first, one more for every two sessions done in the last six weeks, four at most.** The report's range is 2–4. Seven or eight a week above 90% weakened hamstrings in one study, so practices have room on top.
- **Only on fresh legs.** Not the day after a Medium-or-harder session or another speed day, because the report leaves 48 hours between hard sprint sessions [A/B]. Not on a pickup day, or in a week with a single unit of speed. The accelerations stay.
- **Accelerations come back first after time away,** on top of [easing back](#coming-back). They need one session in the last two weeks and two in the last four, and one since the last five quiet days in a row, or since a check-in with pain, illness or a sore spot in the leg, or since a limit on sprints was cleared. (Undoing a limit the day it was set doesn't count.) Trained weeks never go down, so without this someone could sprint near top speed on the first day back.
- **They never start within five days before a tournament.** The change plan says a week for new work, but with practices twice a week and a tournament every second weekend, every speed day is six days before one.
- **A day already started or locked is checked again.** Unticked ones go if a hard game is added next to it. They are never added to such a day, and never grow on it.
- **Any limit that touches sprinting takes them out,** including *Deadlifts & hamstrings* and skipping one acceleration by name. They are never replaced by another exercise.
- **With three hard sessions a week, no speed day is fresh enough.** Those players keep accelerations, and practices supply the fast running.

**Strength**

- Never the day before or after a tournament or tryout day.
- Around ordinary games it is avoided, not banned. The day before costs most, the day after a High or Max game costs less, and the day after a Medium game costs nothing. A lift on the game day itself, after the game, is the last resort and limited to 2 units.
- Sharing a day with speed is penalized. When it happens, sprints go first and each is limited to 2 units.

**Conditioning**

- Never the day before a Medium-or-harder session, on a pickup day, or on a day with both speed and a lift.
- The day after a hard session it is easy aerobic work or tempo only.
- **Tempo runs are easy, under 70% of top speed.** The report says to avoid 70–95% (section 2 [A/B]).
- **Every stage has the same conditioning,** apart from [repeat sprints](#repeat-sprints) and, in Advanced, point-length repeats. In pre-season it is small-sided games and the bike. In-season it is tempo or the bike, since practices already supply the games.
- **No shuttles in any stage.** Three shuttle ladders have about 28–42 turns of 180° done tired. The report wants few and fresh ones (section 2 [syn]), and 5-10-5s supply 4–12.
- **Nobody to play small-sided games with?** After 4 trained weeks its sheet offers a swap to 2 sets of 5 x 20 m, straight and relaxed. The planner never picks it by itself.
- **No bike today?** Every bike session can be swapped for a run that needs no equipment and isn't already on that day, unless running is skipped as an injury limit. A player who never has one gets a tempo run in the plan: see [Equipment](#equipment).

**Size and spill-over**

- No more than 7 weighted units are planned onto a day, with Skill counting half. The first day back after two or more days off is limited to 4.
- Buffers read the real adjacent date, including across week boundaries.
- Work that doesn't fit is trimmed and reported in the week view, not forced in.
- In the Advanced tier, conditioning avoids lift and speed days, and skill avoids speed days, whenever another day has room.

**Landing (Foundation)**

Landing practice is among the best-supported ways to protect the knee ([research report](research/field-sports-training.md), section 3 [A]). It replaces the depth jumps, reactive bounds and single-leg bounds a new player used to get, which the report keeps for strong, experienced players [B].

- **The block:** snap-down, two-foot jump and stick, one-leg landing, then small hops or low box jumps, at 70–80% effort on grass or turf. The one-leg landing alternates between a forward hop and a short sideways skater hop, because a cut loads the knee sideways.
- **When:** right after the warm-up, before sprints, while fresh. At practice, after balance and before the cuts.
- **Which days:** the speed day, then field days between Tuesday and Saturday, practices first and days without a lift next. Never on back-to-back days, a rest day or a game day, or in a tournament window. Extra days are never a pickup or a lift-only day. The exception is a week with league games that would otherwise have one landing day: then any open day will do, a lift day later and the Monday or Sunday last. It never uses both, so two weeks with the same schedule don't put landings on Sunday and then Monday.
- **Squeezed sessions keep it.** It is not part of the speed units, and it doesn't count toward the exercise limit below, because counting it pushed Nordics out of busy weeks.
- **A Lighter check-in** trims its sets like the rest of the day, but leaves the drills in. An Easy one, or one sore spot in the hip, leg or foot, takes them out.

| Trained weeks | Foot contacts on the speed day, unless it follows a hard day | On other days | Days a week |
|---|---|---|---|
| 1–2 | 28 | 28 | 2 |
| 3–4 | 40 | 25 | 2 |
| 5 onward | 50 | 25 | Up to 3 |

- **[Trained weeks](#trained-weeks)** are counted up to the Monday of the week in question. The dose never changes partway through a week, and a started, locked or finished day keeps the one it had.
- **Skill work isn't counted.** Jumping for the disc and layouts add landings on top.
- **Advanced does two of the four drills,** jump and stick and the one-leg landing, 26 contacts on two or three days a week. The report's evidence is for landing practice that carries on through the season [A]; the dose is ours (tier C). [Build](#the-build-stage) does the same two before its jumps, and Foundation's small block on its other landing day.

**Practice and game warm-ups**

Structured warm-ups and Nordics are the best-proven protection in the [research report](research/field-sports-training.md) (section 7 [A]), so practices and games have them too.

- **Before practice, about 10–12 minutes without landings, one tick for each part:** 3 minutes of jogging and skipping, mobility, single-leg balance, landing drills on a landing day, planned cuts, then 3 build-ups of 30–40 m at 80, 85 and 90%. A team with its own warm-up jogs first, or adds the balance and landings after the team's running.
- **The short version:** jogging, mobility, cuts and build-ups. Game days get it, with 4–5 minutes and two build-ups again before each later game. So does a practice inside a taper or recovery window. A league game is one session, so it has no later-game notes.
- **What counts as what:** a calendar event is a game, and so is a day the player sets as *Game*, which is always Medium or harder. Any other Medium-or-harder day is a practice.
- **A league game changes only the prevention work.** Sprints, lifts, conditioning and the day's score are the same as for a practice at that level.
- **Low check-ins:** Lighter keeps the whole warm-up. Easy keeps only balance. One sore spot keeps the jog, mobility and balance.
- **A lift after practice** still opens with the gym warm-up. A pickup or light practice always opens with the field warm-up.

**Nordics and ankle work**

- Nordic curls and Copenhagen planks are defaults (tier A): twice a week. In-season, once in a week with two or more Medium-or-harder practices, games or tournament days.
- **After practice first, then on lift days.** After, not before, because Nordics just before training leave the hamstrings weaker during it.
- At least two days before the next practice or game, two days apart, and never within two days before a tournament. Never on the rest day, a game day, a recovery day, or a Lighter, Easy or sore-spot day. This is because of the soreness they cause.
- **If no day in the week qualifies,** one short set of 3–4 follows the last practice, or the last league game if no practice will do, unless a tournament is within two days.
- **Sets build up:** 1 at first, 2 after one or two weeks that had the exercise, then 3. Nordics and Copenhagens are counted separately, over the last 8 weeks.
- Ankle and calf work is twice a week in every phase, but not on a game day, where its balance reach would bring back what the game warm-up leaves out.

### Two short speed days

Advanced only, off-season and in-season. The week's one speed day is shared between two, at least 48 hours apart. Two sprint sessions a week gave small gains in elite players (section 2 [A]), but by adding sprints. Splitting the same work is the change plan's idea (coach, tier C), and the rules below are ours (tier C) except the spacing.

| First day | Second day |
|---|---|
| 3 accelerations | 3 accelerations |
| The jump drill, and stops | Cuts or 5-10-5s |
| Half the top-speed sprints | The other half, and the odd one |

- **The week's exercises and sprints stay the same.** In one study 7–8 runs a week above 90% weakened hamstrings, and nobody counts the ones at practice, so none are added.
- **Which weeks:** two lift days or none, because an Easy day's only lift needs a day to move to; at most one Medium-or-harder day and two days of playing, with no tournament window, deload or recovery week. A Medium-or-harder day usually leaves no clear pair of days, so most weeks with two have none. Not in pre-season, when repeat sprints need the same clear days.
- **Which players:** those who have sprinted lately, with no limit on sprints, not easing back, and without two speed days in a row cut short.
- **Which days:** 48 hours apart and clear of hard days on both sides [A/B]. Neither is a lift day, the day after one, a pickup day, the first day back, Sunday, or in the five days before a tournament. There is no lift on Sunday either, because next week's speed day is often Monday.
- **Nothing else pays for it.** The rest day and lifts are chosen again with both days, but the week keeps one speed day (or only the half already done) if a second would lose a lift day, conditioning or disc work, bring lifts closer to hard days or each other, or put more conditioning on speed or lift days.
- **After a sore spot in the leg, pain or illness, a half still to come has accelerations only.**
- **If the week stops qualifying once one half is done,** the other goes and nothing replaces it.

### Throwing and arm care

Shoulder and elbow injuries in ultimate mostly come on gradually: 93% did in one elite sample ([section 6](research/field-sports-training.md) [A], thin). No safe amount of throwing is known, so the report's advice is general (tier C): build up gradually after a layoff, break up long hard sessions, and cut volume when a shoulder or elbow gets worse. The numbers below are ours or the [change plan](research/change-plan.md#9-arm-care-and-hard-throwing)'s.

**Hard throwing** is the two distance ladders, pulls and, in Advanced, huck reads.

- **One day a week,** Monday to Sunday, at least 4 days from the last one. Other skill days have break-mark or off-hand throws. It prefers a day away from pickups, practices and games, where players throw hard anyway.
- **None near a tournament:** not in its week, any day of the taper, or fewer than 4 days either side. The tournament is that week's hard throwing.
- **A missed one isn't moved,** and neither is one a check-in took out.
- **The card says** to swap it for break-mark throws after a practice with a lot of hucking. The app can't see that.

| Trained weeks | Ladders | Pulls | Huck reads | Off-hand, each shape | Break-mark, each side |
|---|---|---|---|---|---|
| 0–3 | 4 x 6, 10 to 25 yd | None | None | 3 x 5 | 3 x 5 |
| 4–7 | 5 x 6, 15 to 35 yd | 6–8 | 10 | 3 x 10 | 3 x 8 |
| 8 onward | 5 x 6, 20 to 45 yd backhand, 15 to 40 yd forehand | 12–15 | 20 | 3 x 15 | 4 x 10 |

- **After two weeks or more away,** the first row applies until hard work returns, then the second for about a week. A taper never goes past the second.
- **After an arm problem, hard throwing waits for one ticked day of easy throwing.** The second row returns after 3 throwing days and the third after 5. This follows "I was injured", a pain check-in unless the pain is in the hip, leg or foot, and easing or clearing a *Throwing*, *Pushing* or *Pulling & grip* limit. After one sore spot above the hip, one easy day brings everything back. For a check-in it must be a later day.
- **Every throwing and arm-care card says** "Stop if your shoulder or elbow hurts."

**Arm care** is band external rotation, prone Y/T raises and a towel squeeze: 2 sets each, about 6 minutes, twice a week and two days apart. The exercises and the frequency are from section 6 [C], which calls them reasonable but unproven.

- **After practice, never before,** and last on other days, so a tired shoulder never comes before throwing. It prefers short days, and stays off the day before more throwing when another day will do.
- **It is placed last,** so it never moves other work. A day may go two or three exercises over the usual limit for it.
- **It doesn't count toward a [trained week](#trained-weeks),** because it is unproven.

## Injury limits

The report leaves training around an injury to clinicians, so all of this is our judgement (tier C). **A clinician should review the groin limit before v1.0.**

- **Every exercise belongs to the areas it uses,** lightly or hard. Skip removes both. Easier removes what loads the area hard and trims the rest to about two-thirds. The only exercises in no area are safe under every limit: mobility, bird dogs, breathing, balance, easy bike, and the gym warm-up without whatever hurts.
- **Groin & inner thigh, loaded hard:** Copenhagen planks, sideways bounds, and hard cuts and turns, which include small-sided games.
- **Groin & inner thigh, used lightly:** gentler cuts, shuffles and sideways hops, every all-out sprint, point-length repeats, and layouts. Repeat sprints count as loaded hard, because on Easier two sets would have stayed two.
- **There is no shoulder area,** so *Pushing* and *Pulling & grip* also take out hard throwing and arm care, on Easier as well as Skip for hard throwing. *Pushing* leaves the grip exercise. On Easier, arm care stays. Saying that one hard throw hurts takes out all of them.
- **"This hurts" covers what would hurt the same way:** one top-speed sprint takes out all of them, a landing drill takes out every hard jump, full-speed cuts take out 5-10-5s, and any acceleration or top-speed sprint takes out both. On the lifting steps, a first lift takes out the harder ones of its kind, and a barbell lift every barbell lift of its kind. The same holds for everyone in Advanced, and one of its lift-and-jump pairs counts as a barbell lift and takes out the other pairs. When that leaves Advanced with none of a kind, the first lifts of that kind take its place, at 3x8 and RPE 8 at most.
- **On a day already started, limits change only what isn't ticked.** A ticked exercise stays as the one that was done. Undoing a limit brings the day's exercises back, except where the stand-in is already done, and except work from a Build step the limit has put on hold.
- **What a groin Skip keeps:** tempo and easy running, moderate-speed stops, bike work, lifts, throwing, and two-foot and forward landings.
- **The field warm-up under a groin Skip** is straight ahead only, with easy runs under 70% instead of build-ups.
- **All-out bike and rower work uses *Squats & lunges* lightly.** With that skipped, conditioning is running or easy aerobic work.
- **Layouts load *Jumping & landing* hard, and calf raises use it lightly.**

## Readiness

Two answers set the day, each from 1 to 5 with 5 best: how you feel (awful, low, okay, good, great), and how sore you are (very sore, sore, a bit, barely, not sore). Players see only the words. How players say they feel tracks training load better than a watch's score, which rests on an unpublished formula ([research report](research/field-sports-training.md), section 8). The cut-offs are a coach's judgement (tier C).

| Answers | The day |
|---|---|
| Both 3 or more | Full |
| Either is 2 | Lighter |
| Either is 1, or both are 2 | Easy |

- **No check-in means a full session.** No data must not be treated as bad data. An early version silently cut every unlogged day to 67%.
- **Nothing from a watch changes the plan.** Its score, sleep, overnight HRV, resting heart rate and stress are optional and only charted. The report reads heart-rate measures as trends over days, not single mornings.
- **An answer of 1 asks "Is it pain or illness?"** and shows when to stop and see a clinician. It doesn't change the plan further.

A low check-in takes out the most intense work first, because that is what carries the injury risk. The levels and amounts are a coach's judgement (tier C).

| | Lighter (67%) | Easy (40%) |
|---|---|---|
| **Speed and jumps** | Accelerations only, about two-thirds of the sets, plus the landing drills | None, landing drills included |
| **Lifts** | About two-thirds of the sets, never below 2; RPE 7 at most. Advanced's lift-and-jump pairs become a plain squat or hinge | None |
| **Conditioning and skill** | About two-thirds of the sets, minutes or throws. Hard cuts, jumps and layouts give way to easier work of the same kind; hard throwing gives way to easy throwing, and small-sided games to tempo or easy aerobic work | Easy throwing only |
| **Nordics and Copenhagens** | None | None |
| **Arm care** | Stays | None |
| **Practice warm-up** | All of it, with landing sets trimmed | Balance only |
| **Offered instead** | – | Mobility, balance, easy throwing |
| **Practice or game** | "Warm up fully, tell your captain, sit out about a third, no layouts" | "Throw and walk through only, or stay home" |

**One sore spot stops every sprint, jump and cut that day.** Soreness of 3 or lower asks "All over, or one spot?", because a tight hamstring often feels like only a 3. The change plan's coach proposed the question. What the day loses is our judgement (tier C). **A clinician should review it before v1.0.**

- **Hip, leg or foot:** nothing that sprints, jumps, lands or cuts, however easy. That includes calf raises, and Nordics and Copenhagens go too. The field warm-up becomes easy running with nothing sideways. A practice warm-up keeps only the jog, mobility and balance.
- **What stays:** lifts, throwing, easy running and bike work, at the size the two answers give. Hard conditioning and skill work give way to easier work of the same kind. If no training is left, the day offers mobility, balance and easy throwing.
- **At a practice or game:** "tell your captain, and throw and walk through only. No sprinting, jumping or cutting on a sore spot."
- **Back or upper body:** only easy throwing and no arm care, with throw-and-chase out too, because it could be the throwing arm. Upper-body lifts stay. At a practice or game: no hucks or pulls. Hard throwing then waits for one easy throwing day.
- **Either spot, or pain, opens the injury limits** after today's check-in is saved, unless some are already set. The sore-spot rule lasts one day; limits last until they are cleared.
- **Every sprint card says** "Stop at any grab or tightness. Don't test it."

These hold for low days and sore-spot days alike:

- **Removed work is never owed.** The week is planned and stored at full size and the check-in is applied on top, so what it takes out counts as used. The check-in also writes down which speed day it cut short, so a change to another day doesn't bring that speed back in full.
- **One exception: the week's only lift.** If an Easy day takes it out, it moves to a later open day. That day can't hold speed or a lift, be the rest day or a Lighter or Easy day, come right before a hard day or within two days before a tournament, or be the day after one. It is cut to 2 units if the day also has conditioning or more than one unit of skill. With no such day, it is dropped.
- **Marking a low day off, swapping it or changing its level moves only what the check-in left.** The rest stays gone, unless the check-in is raised. The check-in can come before or after the day is marked off, swapped or left without a field. For a new level it has to come first.
- **Checking in after starting still counts.** Ticked work always stays, and raising the check-in brings the rest back.
- **A finished day doesn't change** if its check-in is edited later.

**Someone who is always a bit sore must still sprint sometimes.** Here a trim means Lighter or Easy.

- **Two speed days in a row trimmed or lost to a sore spot:** the next full training day gets 3 build-up runs to 85–90%, once. They replace the build-ups in the warm-up. Never on a rest or game day, in a tournament window, on the first day back or the day before or after a hard one. A full speed day starts the count again, and it looks back three weeks. Each of [two short speed days](#two-short-speed-days) counts as half.
- **At least 7 of the 14 days before Monday trimmed:** conditioning is halved that week. Counting on Monday means it never changes midweek.
- **Three Mondays running:** the app also suggests seeing a clinician. A clinician should check that wording before v1.0.

## Coming back

The app asks "What kept you away?" after five empty days, or a week when some of them were left free by a [training goal](#training-goals), and eases the player back by how long they were away. Only the gradual build-up is from the report: "Build throwing volume gradually after layoffs, as with running" ([section 6](research/field-sports-training.md) [C]). The shares and lengths come from the coach in the [change plan](research/change-plan.md#5-coming-back-after-time-away), and the rest is ours. All of it is tier C.

| Empty days | What the player does |
|---|---|
| 5–13 | One Lighter day |
| 14–27 | Two weeks, at 50% and 70% of the sets |
| 28 or more | Four weeks, at 50, 70, 80 and 90% |
| 56 or more | The same. Build's jumps and Advanced's reactive jumps also wait for a clean landing check, three weeks or more after coming back. Advanced's includes the box drills |

**In a return of two or four weeks**

- **Hard work waits:** hard cuts and turns, reactive jumps, layouts and hard intervals until the fourth week of four, or until a two-week return is over. Maximal sprints and [Build's jumps](#the-build-stage) wait until any return is over, and faster flying sprints turn relaxed until then.
- **Accelerations stay,** at 10 m and then 15 m. Relaxed flying 10s can return in the second week of two or the third of four, in both tiers. Until then warm-ups end in easy runs.
- **Landing drills go back to their first dose,** and Advanced gets them too. Nordics and Copenhagens go back to one set and gain one a week.
- **Lifts stop at the low end of the week's effort,** at RPE 7 at most for two weeks and 8 after that.
- **Shares are rounded to whole sets.** Three sets become two at both 50% and 70%, and two become one only at 50%. The lighter weights matter more there.
- **A week counts only with training on two days,** one of them ticked or logged. Otherwise it repeats, so waiting it out never ends it.
- **A second gap never shortens a return.**

**Illness, pain and injury**

- **After illness,** the next training day is Easy and the one after is Lighter, whether it came from the question or a check-in.
- **After an injury, a pain check-in or clearing a limit on the legs,** there are no jumps, landings, hard cuts or all-out sprints until one acceleration session is done. This never expires. Accelerations ticked before the answer or the cleared limit don't count.
- **A week whose practices leave no room for speed work gets three 10 m accelerations** after a warm-up, or the wait could never end. While limits rule accelerations out, hard work keeps waiting and the card says why.
- **Skipping the question never counts as healthy.** The player is eased by the time away.

**What counts as time away**

- **Anything ticked, an activity or a logged set ends a gap.** An unticked practice keeps one from reaching two weeks, but can't end a longer one, because a repeating schedule goes on while its player is ill. After 7 days with only unticked practices, the app asks but changes nothing by itself. The answer then eases as after any gap of 5–13 days. In the 14 days after an answer, or a check-in of ill or hurt, it waits for 14 days instead. Saying how hard a practice was counts as having been there.
- **An answer can be corrected later.** Saying rest, travel or life replaces an earlier answer. Illness and injury only add to one, so neither is lost by a wrong tap.
- **A past day nobody started stays as it was eased,** unless it sits in a gap nobody has explained. Those keep the full day, for players who tick late.
- **Taper, recovery and [post-season](#post-season-weeks) days don't start a gap,** because rest is the plan then.
- **A short gap leaves a practice or game alone.** Otherwise players with one league night a week would be told to sit out every week.

## The lifting steps

Foundation and Build have four lifts a session: a squat, a hinge, a push and a pull. That is the [research report](research/field-sports-training.md)'s weekly template (section 4 [syn]). Its novice dose is 2–3 sets of 6–12, stopping 1–3 reps short of failure, with more weight once every set reaches the top of the range.

| Step | Lifts | Sets and reps | RPE |
|---|---|---|---|
| First 4 lifting sessions | First lifts | 2x8 | 6–7 |
| After that | First lifts | 3x6-10 | 7–8 |
| First 4 weeks with barbells | Barbell lifts | 3x8 | 6–7 |
| After those | Barbell lifts | 3x6 on barbell squats and hinges and the trap bar, 3x8 on the rest | 6–7, 7–8, 8–9, 6–7 over the wave; 7–8 every week [in-season](#lifting-in-season) |

- **Why effort rises:** novices need progressively heavier loading to build strength. 3–4 reps left the whole time would under-load them.
- **RPE 8–9 waits for 8 barbell weeks and a finished wave.** Players who have chosen a training goal also need 12 barbell sessions, because weeks with one lift would reach it on 8 (tier C). The first wave is RPE 8 at most, as [change 14](research/change-plan.md#14-beginner-lifting) says. If tournaments pause that wave, it still has to be finished.
- **Never to failure.** The first loaded lift of each session says so, and how to pick the weight.
- **Two sessions alternate within a week, except on barbells in-season, and one lift a week is always the first.** The same squat, hinge, push and pull every week keep it familiar. It has no split squat or lunge, which section 4's template lists; one is in the swap menu.
- **Short days** in a week with two lifts have a squat, a hinge, and a push on one and a pull on the other. A week's only lift keeps all four.
- **The player chooses barbells,** after 8 sessions and when every rep was clean. Only they can judge that. They start on a Monday with no tournament that week or in the 7 days after, and not under a leg limit or while easing back. All of that is checked again until the first barbell session is ticked. If any of it clears partway through a week, barbells still wait for the next Monday.
- **A barbell week** has a day with at least half its lifts ticked and a barbell squat or hinge among them. Goblet squats don't count, whether a limit or the player swapped them in.
- **Bodyweight lifts have more reps instead of weight:** 6–12, then 8–15, with an easier and a harder version on the card. Section 9 progresses no-gym work by harder versions, a backpack or reps; the numbers are ours.
- **A session counts** on a finished day with at least half its lifts ticked. Sessions are counted up to the Monday of the week in question, so a step never changes partway through a week.
- **The wave still runs underneath,** but changes effort only after the first 4 barbell weeks.
- **Advanced's lifts come after the steps** for anyone who unlocks it from now on: 8 barbell weeks and a finished wave. Earlier ones keep their lifts. A player who trained in Advanced and goes back a stage keeps barbells.
- **Finished and started days keep the step they were built in.** There are two exceptions. Going back to the first lifts replaces the lifts still unticked. A day locked for a heavier week than the wave has reached gets that week's easier effort.

### Lifting in-season

For Build and Advanced alike, and for Foundation players who chose barbells ([change 12](research/change-plan.md#12-in-season-lifting), option A). The first lifts keep the beginner dose.

| Rule | Tier |
|---|---|
| At least one heavy session a week. One a week held strength and 40 m sprint for 12 in-season weeks; one every two weeks didn't | A (§4), one small study |
| 3x6 on the front squat and the hinge. The report has 2–3 sets of 3–6 on 2–3 main lifts, at familiar loads | §4 [syn] |
| RPE 7–8 every week, and the same lifts every week | C, coach |
| A second, short lift only in a week with no tournament day and none of the 3 days before one | C, coach; what counts as a tournament week is ours |
| Four lifts instead of 2–3, and 3x8 on the press and pull-ups | C, ours |
| RPE 6–7 in Advanced's first week with these lifts. When its own come back, RPE 6–7 in the first week and 7–8 at most in the second. The lift-and-jump pairs count their own two weeks, because a return after a season holds them back | C, ours |

- **Advanced drops its lift-and-jump pairs in-season.** They add 12–30 jumps a session, when the report wants fewer jumps (section 3 [B/C]). Core lifts and carries go with them.
- **The hinge is the barbell Romanian deadlift,** or the trap bar for players in Advanced since before the steps, who never had the barbell one.
- **What was ticked decides which lifts are new,** not the phase, because adding or deleting an event changes the phase a past week seems to have had.
- **A player who never ticks the season's lifts** stays at RPE 6–7, the lighter side.
- **A main event's taper keeps the lifts of the week before it,** even if the season starts partway through.
- **The wave still counts underneath,** but its week 4 is a normal week. In-season has [deloads of its own](#deloads).
- **A player with a tournament every weekend can go without a lift** when practices take the days its taper and recovery leave. This isn't new.

## The 4-week strength wave

The RPE column is for Advanced, and for barbell lifts after their first 4 weeks. Before that, [the lifting steps](#the-lifting-steps) set effort.

| Week | RPE | Sets |
|---|---|---|
| 1 | 6–7 | Full |
| 2 | 7–8 | Full |
| 3 | 8–9 | Full |
| 4 ([deload](#deloads)) | 6–7 | About half |

- **The wave pauses** in a week with any [taper](#tapers), event or recovery day, and in a finished week where under half the lift exercises were ticked or nothing is on record. A day whose lifts were logged by hand counts as done. Otherwise the strength cycle and the competition calendar drift apart, and a player reaches a tournament in what the app thinks is week 3.
- **The wave restarts at week 1** after 14 days in a row with no training, after two full Monday-to-Sunday weeks with no lifting, or after two post-season weeks. The numbers are ours (tier C). The report says to build up gradually after a layoff (section 6 [C], about throwing and running) but has nothing on a break from lifting. Its closest finding is that lifting every second week lost strength over a season, where weekly lifting kept it (section 4 [A]).
- **Training** is anything ticked, a Medium-or-harder game or practice, a tournament, a logged set or a logged activity. **Lifting** is a ticked lift, a logged set, or an activity logged on a lift day with nothing ticked.
- **A restart keeps the same lifts,** because familiar ones cause less soreness. On the first lifts it changes only when week 4 falls.
- **The same lifts stay for a whole wave**, so week 1 and week 3 can be compared. The lifting steps keep theirs throughout.

## Deloads

[Change 15](research/change-plan.md#15-deloads), option A. The report calls the evidence mostly coach experience (section 5).

| Rule | Tier |
|---|---|
| Every fourth week off-season and pre-season, once a player is on the wave. The report has every 4–6 weeks | B (§5) |
| About half the sets of lifts, sprints and jumps, and every exercise kept. The report has 40–50% fewer sets and about half the sprints and jumps | §5 [syn] |
| RPE 6–7 in the wave's week 4, and RPE 7–8 in-season. The report keeps loads moderate to heavy | §5 [syn] |
| None in a player's first 8 trained weeks. The report says beginners rarely need one in 8–12 weeks | §5 [syn]; 8 is ours |
| In-season, one after six full weeks in a row. Many coaches plan none, because tournaments do the job | C, coach |
| None in the first 4 barbell weeks, or within three weeks of another deload, of easing back, of a main event and its taper, or of post-season weeks | C, ours |
| Conditioning halved too, and jumps, cuts and conditioning in skill work | C, ours |
| Prevention, landings and throwing in full | C, ours |

- **An odd number of sets** rounds up for squats, hinges, single-leg lifts and lift-and-jump pairs, and down for everything else. Three sets become 2 and 1, so a barbell session goes from 12 sets to 6.
- **Flying sprints** are halved, to at least one. The runs that check for pain after an injury, sharpening sprints and build-up runs keep their few.
- **A full week** has training on at least 3 days, something logged, and no tournament, taper, recovery, easing-back or post-season day. Unticked practices alone don't count, because a repeating schedule goes on while its player is away. Any other week starts the six again. Weeks to come count as full.
- **Players on the first lifts get them too** after 8 trained weeks, or someone who never wants barbells would never have one.
- **A tournament takes its place in-season.** So does a main event's taper at any time, if it starts that week or the next.
- **A sick day or two doesn't put one off,** because the rest of that week is trained in full.
- **Never two cuts.** The bigger of a deload, a taper, easing back and a low check-in counts, and missed sessions or days off don't shrink a deload further.
- **A deload stays one until Sunday,** and each is written down. Adding an event can change the phase of this week and of past ones.

## Season phase

| Phase | Orange | Red | Blue | Skill | Tier |
|---|---|---|---|---|---|
| Off-season | ×1.2 | ×1.0 | ×1.0 | ×1.25 | C |
| Pre-season | ×1.0 | ×1.15, to 5 units at most | ×1.15, to 6 at most | ×1.0 | C |
| In-season | ×0.67 | ×0.85 | ×0.85 | ×1.0 | B for direction, C for size |

In-season cuts strength *volume* and holds intensity, on the standard maintenance rationale that games are the load (tier A). See [lifting in-season](#lifting-in-season). Whether that suits a novice still making fast early gains is [question 8](#open-questions).

### Which phase a week is in

The player gives the dates of their seasons, and events on the calendar refine them. Practices and league games never decide it. The first row that fits wins:

| The week | Phase | Tier |
|---|---|---|
| Touches a season | In-season | C (§1) |
| Is between two seasons with under four weeks between them, or between a season and a tournament that close | Post-season in the first full week, then in-season | C, coach's number |
| Is one of the two full weeks after a season, or of up to two more the player adds | [Post-season](#post-season-weeks) | C (Recommendations: 2–4 weeks) |
| Has an event outside every season, the 3 days before it or its taper or recovery days, or is the week after it | In-season amounts | C, ours |
| Starts in the 8 weeks before a season | Pre-season | C (§1: 6–8 weeks) |
| Is before a season | Off-season | C |
| Has no season ahead | From events: in-season with one in the next 28 days or that started in the last 10, pre-season at 29–70 days, else off-season | C |

- **An event within 21 days of a season's first or last day moves that edge.** The distance is always from the player's own dates.
- **New dates can make the current week post-season or in-season, but nothing harder.** Any other change starts on Monday, so extra lifts never appear halfway through a week. The same goes for switching back to Auto. A light lifting week that turns in-season through new dates or a phase set by hand keeps its RPE 6–7.
- **Weeks up to the one in which this version first opened** keep the old rule, where three Medium-or-harder days in a week, or five in three weeks, meant in-season. For a new player that is the week before setup was done, so their season goes by the dates they gave from the first week on.
- **A phase set by hand wins,** starts at once, and stays until the player changes it. In a post-season week it waits for Monday.

### Tapers

The report's best evidence for a taper is about two weeks with 41–60% less volume at the same intensity and frequency ([section 1](research/field-sports-training.md) [A], borrowed from other sports). For beginners it suggests 5–7 days and nothing extra in the last week. The rest comes from the coach in the [change plan](research/change-plan.md#11-the-taper) (tier C).

| | Main event | Other events |
|---|---|---|
| Length | 7 days in Foundation (5–7), 10 in Build and Advanced (5–14) | 3 days (0–3) |
| More than 3 days out | Half the sets of lifts and sprints at the same weight. No lifts under 5 days out. No conditioning. One short, easy throwing block a day | Normal training |
| 3 days out, or 2 | Three accelerations of up to 20 m; half the flying sprints for those who have them | Three accelerations |
| The other last days | Easy throwing and recovery work | Same |

- **Half is of the sets, never of a half.** A return, a check-in or a limit can cut more; the lowest share holds. Whole sets are rounded, so 3 become 2. **Measured** over 16 schedules, lifts and sprints fall 28–71%, typically about half, and more once conditioning is counted.
- **No lift in the 48 hours before any event** (section 4). One on a started or locked day comes off too, unless it is ticked.
- **The last lift goes 5–7 days out** when a day is free for it.
- **The sharpening sprints** never fall on a practice or pickup, the day before one, a day off, next to a speed day, or within 2 days of another event. They need sprints in recent weeks. A sore spot or an Easy day removes them, and marking that day off doesn't bring them back.
- **In a main event's last week they are the only speed session.** If the calendar has no day for them, the usual speed day stays at half size. Someone who can't have them, such as after a sore leg, gets no speed that week.
- **Practice is the conditioning.** A main taper with no practice has one session of 6 × 20 m relaxed runs, 5 or 6 days out, for a player with 4 trained weeks.
- **Nothing new starts in a main taper:** exercises, Build steps, flying sprints, barbells, Nordic sets, fitness tests and stages wait. The wave pauses. A week that is mostly taper takes the place of the wave's easy week, and the wave then moves on, so there isn't a second one after the event.
- **Landings, Nordics, balance work and arm care stay** more than 3 days out, because they are familiar and protect.
- **Two main events a season, 35 days apart.** More would leave too little normal training: with a tournament every second weekend, 10-day tapers would leave none. Two devices can each add one offline, so the card warns when there are too many.
- **Early taper days owe their work** like any training day. The last 3 owe nothing.

### Post-season weeks

The report gives serious competitors 2–4 weeks of recovery after a season ([Recommendations](research/field-sports-training.md)). What the weeks hold comes from the coach in the [change plan](research/change-plan.md#18-post-season), and the amounts are ours. All of it is tier C, for every stage.

| Each week | Amount |
|---|---|
| Lifting | One session of four lifts, 2 sets of 6–8 at RPE 6 |
| Easy aerobic work | Two sessions of 20–27 minutes; one after two weeks of low check-ins, or when practices and games already fill the week |
| Nordics and Copenhagens | Once, one short set |
| Ankle work and arm care | Twice |
| Sprints, jumps, landings, throwing drills, hard conditioning | None. Practice warm-ups end in easy runs |

- **The report wants Nordics, Copenhagens and landings twice a week all year.** These weeks do less, so that a sore player really recovers.
- **Then the player eases back in,** by the rules in [Coming back](#coming-back): one week at 50% after one easy week, two weeks after two or three, and four after four. It comes even if every session was done, because none had a sprint or a jump. Saying *I kept training* doesn't cancel it.
- **They owe nothing.** An empty day isn't missed or time away, and the week isn't counted as trained or untrained. But empty days on both sides of them add up with them.
- **They pause the strength wave,** and two or more restart it at week 1. Barbells don't start in them, and an earned stage waits until the return is over.
- **A tournament added inside one is played as normal,** with a full warm-up. The rest of the week stays easy.
- **An event outside every season ends the weeks a player has added,** because the days around it are light anyway.
- **Known limit:** a gap between seasons with no full Monday-to-Sunday week has no easy days.

## The Build stage

Build sits between Foundation and Advanced. The report brings in harder jumps after about 6–8 weeks of clean landings ([section 3](research/field-sports-training.md) [B/C]): "continuous low hurdle hops; single-leg hops with a stick; lateral bounds with a quick reverse; approach jumps". Faster sprints and sharper turns come from [section 2](research/field-sports-training.md). The order and most numbers are the coach's or ours (tier C).

| Trained weeks finished in Build | New work |
|---|---|
| 0 | Two-foot jumps: low hurdle hops, or two-step approach jumps |
| 1 | One-leg jumps: hop over a line and stick it, or a short side bound and back |
| 2, with two flying sessions in the last six weeks | Fast flying 10s: three, then four after two sessions. Then 3 of 20 m after four sessions |
| 3 | 90° cuts at full speed, in place of the moderate ones |
| 4 | 5-10-5s, 2–3 a session, so 4–6 turns of 180° |
| 5, in pre-season only | [Repeat sprints](#repeat-sprints), once a week when a day is clear |

**Steps**

- **At most one kind is new in any week,** once those before it have been done, so jumps, sprints and turns never all get harder together. One that injury limits rule out is passed over, but the next still waits for the weeks in the table, so a limit never brings harder work forward. Nothing new joins in a week when a leg limit changed. Limits that rule out full-speed cuts rule out the turns too, and those that rule out an acceleration or flying sprint rule out both.
- **Work not done for six weeks is new again.** After a long break the steps start over, one a week.
- **Nothing new starts in the five days before a tournament,** as with the first flying 10s. Work already started carries on.
- **The landing check comes first,** and four landing sessions, which only the override gets here without.
- **Fast flying sprints follow every rule the relaxed ones do.**

**Jumps**

| Foot contacts in a session, landing drills included | Off-season and pre-season | In-season |
|---|---|---|
| Until one-leg jumps open, or after four weeks without jumps | 35 | 35 |
| After that | 64 | 50 |
| With jumps in four of the last six weeks | 74 | 50 |

- **A deload halves the jumps,** not the landing drills.
- **Below the report's 80–100 for beginners** [B], because practices add jumps nobody counts. A two-foot landing counts as one.
- **Two days a week at most, 48 hours apart,** across weeks too [B]. They are the speed day and one field day without a lift, on open days clear of a hard day on either side. With two jump days there is no third landing day.
- **After two landing drills and before the sprints, while fresh.** The report says no jumps when tired or as conditioning, and 10 or fewer in a set [B].
- **A Lighter, Easy or sore-spot day takes them out,** and so does a hard day next to them, or any *Jumping & landing* limit. They aren't owed later. Nor are jumps already ticked planned again if their day is changed or marked off.
- **If one jump or landing drill hurts,** all of them go, because it is the same landing. Landing drills that don't hurt stay.
- **No layouts, box-outs or jump catches on a jump day,** because nobody counts those landings.
- **They wait until easing back from time away is over,** and after illness, pain or injury until hard work returns.
- **They count in the day's score, but not toward a trained week,** so the previous version scores a day the same.

**The rest of the week is Foundation's:** lifting, other conditioning, throwing and how days are placed.

## Repeat sprints

2 sets of 6 x 20 m, with 30 seconds between sprints and 3 minutes between sets, on one conditioning day a week before the season, in Build and Advanced. The report has 2–3 sets of 6 x 20–25 m with at least 30 seconds of rest for serious competitors in pre-season (section 2 [syn]). Sprints of 15–25 m and rests of 30 seconds or more hold speed best within a session [A], and 20 seconds or less adds fatigue. Giving them to Build is the coach's choice (tier C).

- **3 sets after three sessions in the last six weeks,** and 2 again after a break (tier C).
- **48 hours from speed days and hard days** [A/B], on both sides and across weeks. **When no day is clear, speed day wins** and they are skipped (coach, tier C). With practice on Tuesday and Thursday that is every week. Practice already has repeated sprints.
- **On an open day of their own,** with no lift, jumps or layouts, so Build usually has one jump day that week instead of two. A day after no lift is preferred, but most weeks have none, so they often follow one. Nordics keep off the day before. Never on Sunday, because next week's speed day is often Monday.
- **Only when sprinting is recent,** and not while easing back, near a tournament, in a week when low check-ins have halved conditioning, or after two speed days in a row were cut short. The first ones wait if a tournament is five days away or less.
- **A Lighter, Easy or sore-spot day takes them out,** and so does any limit on sprinting, running conditioning, cutting, hamstrings or the groin. They aren't owed later, even if another day is then changed.
- **A deload halves them:** 1 set.
- **Advanced's point-length repeats** follow the same 48-hour, limit and check-in rules in-season, because they hold sprints and hard cuts. The report doesn't cover them. On other days the bike takes their place.

## The gates to Build and Advanced

General preparation comes before specific preparation, and advanced reactive work needs a base of training and clean landings (tier A). Until Build, the plan has no fast flying sprints, 5-10-5s, full-speed cuts or jumps harder than landing drills. The gate to Advanced withholds all-out sprints, point-length repeats, depth jumps, reactive and single-leg bounds, maximal broad and lateral jumps, jump-timing reps, contrast complexes, resisted and overspeed sprints, and live layout defence. **All of these** are required:

| Requirement | Build | Advanced | Tier |
|---|---|---|---|
| Time: [trained weeks](#trained-weeks), each with an acceleration and a landing session | 8 | 16, at least 8 of them in Build | C: 8 is the top of the report's 6–8 weeks, and 16 is our number |
| Finished lifting sessions, for every [training goal](#training-goals) | 12 | 24 | C: three-quarters of what 8 and 16 weeks of two lifts hold |
| Landing practice: sessions | 12 | 12 | C |
| Build's jumps: days with one-leg jumps in the last six weeks | None | 4 | C |
| Landing check: three clean landings in a row on each drill | Five drills | Those and two low box drills | A for landing practice and feedback, C for the exact check |

No lift, jump distance or run unlocks anything. The report calls the 1.5× bodyweight rule coach lore ([section 3](research/field-sports-training.md)).

**The landing check**

- **Five drills:** snap-down, broad jump, one-leg hop, sideways bound and three-step stop, on each leg for the one-leg drills. Clean is quiet, knees over the toes and held for 3 seconds.
- **Someone else judges, or slow-motion video does,** filmed from the front and the side. Feedback from others lowers knee-injury risk (section 3). Judging your own video is allowed, so that a player with no partner isn't stuck, but it is the weak point.
- **Two box drills,** no higher than 30 cm onto two feet and 15 cm onto one, because the five drills don't resemble a depth jump. They are drops, which beginners shouldn't do, so they open only after 16 weeks, the sessions, the jumps and five clean drills.
- **8 of the 16 weeks are in Build.** A player whose landings are first checked at week 15 would otherwise have one week between small hops and depth jumps. Weeks in Advanced count as Build weeks.
- **Four jump days, because weeks can pass without a jump.** With three hard sessions a week, or with no landing check, Build plans none, and depth jumps would be the first jumps the player did. A player with no clear day has to skip about four practices in six weeks to get there.
- **A stage starts the next day,** so a result never replaces the workout under way.

**A check that isn't clean** changes the plan at every stage:

- For two weeks and two landing sessions, landings are two-foot only. They stay at the smallest dose, twice a week, until a check is clean. Advanced gets this landing block too.
- Reactive jumps, Build's jumps, broad jumps, bounds, box-outs, jump catches and layouts wait for a clean check. They return the day after it, so a pass never adds work to the day it was logged on.
- Nobody loses their stage.

**Other rules**

- **The override goes to Build, never to Advanced.** It skips the weeks, the lifts and the 12 landing sessions, not the check. A player whom the old override put in Advanced without meeting this gate moves to Build and is told so.
- **Going back** to Build or Foundation holds until a new clean check. Trained weeks still count. Harder work leaves days already started or locked too, unless it is ticked.
- **Advanced blocks replace Foundation blocks; they don't add to them.** The exceptions are top speed and reactive jumps, which Foundation no longer has. Reactive jumps are the first thing a squeezed Advanced speed day drops. Replacing is how contrast work is normally programmed, and adding them made a speed session far too large.

## Fitness tests

A 10 m sprint and a standing broad jump, best of three with full rest ([section 10](research/field-sports-training.md)). They show progress and unlock nothing.

- **When:** first after 4 trained weeks with sprints and landings (at once in Advanced), then when the season phase changes and at least 8 weeks have passed, or after 16 weeks. The report suggests three or four times a year at changes of season.
- **On a speed day at full size,** in place of its sprints, jumps and landing drills. The landing check comes first, and the broad jump opens only if it is clean.
- **Closed, with the reason shown:** on a Lighter, Easy or sore-spot day, while easing back, with a limit on the legs or a leg exercise skipped, on or next to a hard day, from 7 days before a tournament until recovery from it ends, and for two weeks after an unclean check.
- **Small changes are noise.** The app says so for anything under about 5%.
- **The best lift ÷ bodyweight** is shown from the log, for the trend only.

## Trained weeks

Doses that grow, and the gate above, count trained weeks. The report calls compliance the main factor in whether prevention work protects anyone ([section 7](research/field-sports-training.md)), so Prevention counts and is never free. It doesn't say what share of a week makes it trained: every number here is tier C.

A week counts when it is over and:

- **at least 75% of its lifts, speed and Prevention exercises were ticked.** Throwing, arm care, conditioning and Recovery don't matter either way.
- **at least half of each of the three it had was ticked.** Prevention is most of the exercises, so 75% alone would let a player skip every sprint or every lift.
- **six of its seven days are on record.** Tournament days count as on record. Without this, a week begun on a Friday counted from two days.
- **that work was ticked on at least two days, with a lift or speed exercise among it.** Otherwise a week of tournaments, illness or one good Monday could count. A tournament week with one training day doesn't: a tournament gives no landing or Nordic practice.

**Each use has its own count,** so that a knee limit holds back jumps and not throwing:

| What grows | Weeks counted |
|---|---|
| Throwing, solo runs, the start of flying 10s | Trained weeks |
| Acceleration distance | Trained weeks with an acceleration session |
| Landing dose and days | Trained weeks with a landing session |
| The gates and the first tests | Trained weeks with both |
| Nordic sets, and Copenhagen sets | How many of the last 8 weeks had that exercise ticked, and never more than the trained weeks allow |

- **A week with no sprints planned still counts as having them** if it had a tournament or four practices or games. So does one whose sprints fell to an Easy or sore-spot day, if the week before had a session. Landings are excused the same way after a tournament or a low day.
- **Weeks in Advanced don't need landing drills,** because it had none before PR 16.

**What isn't owed**

- Work a check-in or injury limit took out, and everything on a day marked off, as before.
- Anything on a taper or recovery day, unless there is a practice, and anything on the tournament's own days. What is ticked still counts.
- Prevention on an Easy day counts neither way.
- The lifts of a day logged by hand as a lift. No other activity excuses anything: a logged walk must not excuse a skipped sprint day.

**A practice** scores as played without a tick, but its warm-up, landings and Nordics count toward the week, and only when ticked. The card says to tick the parts a team's own warm-up covers.

**Sessions** are counted too: days with at least half the accelerations ticked, and days with at least half the landing drills. A landing session also needs its one-leg landing, unless an unclean check has taken those out: two-foot landings alone don't prepare anyone for harder jumps. Build-up runs aren't accelerations. Progress shows both, under *Your stage*.

**Weeks from before this rule** (PR 10) keep the old one, 80% of everything planned.

## Streak and training score

They show the player how well they follow their own plan. **No rule of the plan reads them,** and every number is tier C. The owner approved counting weeks and the score's four weeks ([decision](decisions.md#the-streak-counts-weeks-and-the-score-covers-four)). `js/engine/streak.js` works them out from the days' scores. Today shows the streak, and Progress shows both.

**What a day expects** is the lifts, speed and Prevention that a [trained week](#trained-weeks) counts, without arm care. Nothing is expected on:

- rest days, and days with only throwing, conditioning or Recovery
- days off, and Easy days
- taper, tournament and recovery days, even with a practice. What is ticked there earns nothing.
- the easy weeks after a season
- days with another activity logged and less than half of the work done. From half on, only what was done is expected. A logged lift excuses only the lifts.

Work that a check-in, a limit or a smaller training goal took out isn't expected either.

**Days the player was ill, hurt or away** are left out if less than half was done. Otherwise they expect only what was done.

| What the player told the app | Days left out |
|---|---|
| Any answer to "What kept you away?" | Those before it, back to the last training day that was done, and at least the length they gave |
| That they were ill, injured or resting | Also that day and on, until a training day is done |
| A check-in with pain or illness, a new or stricter limit, or a skip or a stop because it hurt | The same days before it, that day whatever was done, and on until a training day is done |

**How a day went.** It is done with at least half of what it expected, a lift logged by hand, or a practice or game whose effort was answered. A practice nobody ticked is neither done nor missed, because the app can't see whether it was played. Only days with lifts, speed, a practice or a game can be missed training days.

**How a week went:**

| Result | When | Streak |
|---|---|---|
| On plan | At least 75% of what it expected was done, or no more than one training day was missed and at least one was done | Grows by one |
| Held | It expected nothing, or has fewer than six days on record. Also with nothing done, if no training day was missed, or one was and another day was left out or was a practice nobody ticked | Stays |
| Missed | Anything else | Starts again from 0 |

**This week** counts as soon as it is on plan and nothing it expects is left. It never ends a streak before it is over. Once it was celebrated, work added to it doesn't take it off the count.

**On hold.** The streak shows *On hold* instead of a number while Today asks "What kept you away?". It also does when three days or more in a row had nothing ticked and an answer about them would bring weeks back. It then asks by itself, about one such gap at a time, until there is an answer. Rest around a tournament and after a season doesn't count toward the three days. An answer is saved under the day the player came back. *Injured*, and *ill* in the first 14 days back, are also saved under today, so the plan eases from today.

**The training score** is what was done ÷ what was expected over the last four finished weeks, from 0 to 100. Weeks that expected nothing and days that were left out don't use the four weeks up, or being ill would push good weeks out and lower it. It looks further back for the missing days, and the oldest week can count in part. It appears after the first week that expected something and has six days on record. A new week comes in on Mondays, and a late tick or answer can change it on any day.

**Telling the app about being ill, hurt or away never makes a week's result worse,** and neither does marking off a day with nothing ticked. But half a workout or more says that the player is back, so it ends the days that are left out.

## Missed sessions

A past day with prescribed work, nothing ticked and no day-off mark is recorded as missed. Without this the planner would assume perfect compliance forever. A missed day:

- counts as half a day off toward a recovery week
- trims the volume of its own week and the two after it: ×0.93 at 2–3 missed, ×0.85 at 4+. None drops out of the count midweek, so the rest of a week never grows because of an old one
- changes less than it sounds. In whole units, 2–3 usually take off nothing and 4+ take one unit off most kinds. That means fewer lifts and throwing drills. Speed and conditioning keep the same exercises unless practices or games fill the week
- leaves its lifts, speed and Prevention undone for the [trained week](#trained-weeks)

Exceptions:

- A logged activity that day makes it *logged externally*, because evidence the session happened outweighs an unticked box.
- Tournament days are never scored, since recording the hardest training of the block as missed inverts the signal.
- The last 3 [taper](#tapers) days and recovery days with nothing ticked aren't missed. Doing less then is the point ([section 1](research/field-sports-training.md)). This holds when the tournament is added afterwards, and after an old one is deleted.
- Medium-or-harder games and practices count as played, inside a taper or recovery window too.
- An Easy day with nothing ticked isn't scored, because resting when you feel that bad isn't a missed session.
- Only the last 13 days can be scored.
- Signed in, a day's score is saved only after the player's history has loaded and the server has confirmed it is current. Until then it is worked out for the screen only. This stops a device unused for weeks from recording missed days over real training.

**Recovery weeks.** The ratio is (days off beyond two + half of missed days) ÷ 7.

| Ratio | Orange | Red | Blue | Skill |
|---|---|---|---|---|
| Over 0.4 | ×0.85 | ×0.75 | ×0.75 | ×0.9 |
| Over 0.6 | ×0.7 | ×0.5 | ×0.5 | ×0.75 |

## Equipment

The player has a full gym, dumbbells only or no gym. Exercises they can't do leave plans and swaps the way a limit takes them out.

- **Every lifting session keeps a squat, a hinge, a push and a pull,** from the [first lifts](#the-lifting-steps). The report's no-gym circuit has one exercise per pattern (§9 [A, borrowed]).

  | | First session | Second session |
  |---|---|---|
  | Dumbbells only | Goblet squat, dumbbell RDL, push-up, dumbbell row | Split squat, dumbbell RDL, dumbbell overhead press, dumbbell row |
  | No gym | Goblet squat with a backpack, single-leg glute bridge, push-up, backpack row | Split squat, single-leg glute bridge, push-up, backpack row |

- **Sets stop 2–3 reps short of failure.** Light loads build muscle and some strength that way. Heavy loads build more maximum strength (§9 [A, borrowed]), and the setting says so.
- **Advanced loses its sled and band-assisted sprints, depth jumps and lift-and-jump pairs.** All-out and flying sprints stay.
- **Prevention stays.** Nordics, Copenhagens, landings and warm-ups need no gym (§9). Small hops replace the low box jump, with as many contacts. Arm care uses its no-band exercise.
- **Conditioning:** a tempo run replaces the bike, or small-sided games on a day that already has tempo. With running skipped as well, there is none.
- **Barbells stop.** Back within a week, nothing changes. After one to four weeks they return on a Monday, light for a week and not heavy the week after, and never in a week with a tournament or taper. After four weeks or more they start again with four easy weeks, and Advanced's own lifts wait for the [steps](#the-lifting-steps) (tier C).

## Substitutions

What a player can say about one day, under *Change today*, or *Change this day* on a day's page in Plan (tier C unless marked):

- **No gym:** the day keeps its lifts, in the versions a player [without a gym](#equipment) gets (§9 [A, borrowed]). No work moves to another day. They are dosed as first lifts, so never RPE 8–9.
- **Lift another day:** the week is planned again without a lift on this day.
- **No field:** the week is planned again without sprints, hard cuts, hard jumps, repeat sprints, games or disc work on this day. What moves goes only where [Placing the week](#placing-the-week) allows it. Landing drills stay. Tempo replaces games and repeat sprints, and stays easy because it is under 70% (§2).
- **Once anything but the warm-up is ticked,** no field only takes work off, and none of it is owed.
- **Something hurts** goes to the check-in or the injury limits.

Swapping a day's main work for another kind plans the original work elsewhere in the week where it fits. A lift swapped in is one of the week's lifts, and the others are placed around it. It is offered only while the week has one left to place and none is done, started or kept the day before or after. A day started or over can't be swapped.

## Every number, by confidence

| Parameter | Current value | Tier |
|---|---|---|
| Buffer around hard games | See [Placing the week](#placing-the-week) | A for the principle; current form unrated |
| Blue categories per session | 2 at most | A |
| Training goals: sessions a week, and a step up a week at most | See [Training goals](#training-goals) | C |
| Finished lifts before Build, and before Advanced | 12, 24 | C |
| Time without a gym before barbells start again, and before their first week back is light | 4 weeks; 1 week | C |
| Barbell sessions before RPE 8–9 and Advanced's own lifts, once a goal is chosen | 12, over at least 8 weeks | C |
| Nordic and Copenhagen as defaults | Yes | A |
| Warm-up before every practice and game | Yes | A for the warm-up, C for the exact parts and doses |
| Nordic and Copenhagen sets, by weeks that had them | 1, 2, 2, then 3 | C |
| Rest between Nordic and Copenhagen sets | Nordics 90 s, Copenhagens 60 s. The owner's numbers, 2026-12-30. The report gives none; both need more than the 30 s of other prevention work | C |
| Speed on one day a week | Yes, or the same work over two short days in some Advanced weeks | B; C for the split |
| Landing drills before sprints, never on back-to-back days | Yes | A for landing practice, B for the spacing |
| Depth jumps and long bounds kept out of Foundation and Build | Yes | B |
| All-out sprints, 180° turns and repeat sprints kept out of Foundation | Yes | B |
| Repeat sprints: distance and rests | 6 x 20 m; 30 s; 3 min between sets | A for distance and rest, C for the rest between sets |
| Repeat sprints: sets, and days a week | 2, then 3 after three sessions; 1 | C |
| Repeat sprints: distance from speed days and hard days | 48 hours, or none | A/B for the spacing, C for skipping |
| Shuttles | None | C |
| Relaxed flying 10s: distance, rest and number | 20 m run-in and 10 m; 4 min; 2 to 4 | B |
| What stays off the days next to a hard day | See [Next to a hard day](#next-to-a-hard-day) | B for jumps, B/C for sprints, C for layouts |
| When they start, grow and pause | 4 trained weeks and 4 sessions; see [Placing the week](#placing-the-week) | C |
| Tempo runs | Under 70% | B |
| Rest after accelerations and top-speed sprints | 90–120 s; about 4 min | B |
| Acceleration distance by trained week | 10, 10, 15, then 20 m | C |
| Solo runs: when they unlock, and their dose | 4 trained weeks; 2 sets of 5 x 20 m | C |
| Foundation conditioning: the bike in-season | Yes | C |
| Landing contacts, days a week, and the trained weeks for each step | See [Placing the week](#placing-the-week) | C |
| Speed and strength kept apart | Preferred, not absolute | B for the original hard rule; current form unrated |
| Gates: time and landing practice | 8 trained weeks with both sessions for Build; 16, 8 of them in Build, for Advanced; 12 landing sessions | C |
| What Build adds | See [The Build stage](#the-build-stage) | B/C for the kinds of work, C for the order and weeks |
| Build's jumps: contacts and days | 35, 64, 74, 50; two days, 48 hours apart | C for contacts, B for the spacing |
| Fast flying sprints | 3–4 of 10 m, then of 20 m; 4–5 min, then 5 | B for the range, C for when |
| 180° turns in Build | 4–6 a session | C |
| Landing drills in Advanced | 26 contacts, 2–3 days | A for keeping them, C for the dose |
| Hard throwing: days a week, days between, and the build-up | 1; 4; see [Throwing and arm care](#throwing-and-arm-care) | C |
| Throwing after an arm problem | 1, 3 and 5 throwing days for each step | C |
| Arm care | Twice a week, 2 sets each | C |
| Trained week | 75% of lifts, speed and Prevention, half of each, two days, six days on record | C |
| Strength wave restart | 14 days with no training, or 2 full weeks with no lifting | C |
| Landing check | Five drills, three clean in a row, 3 s; box drills at 30 and 15 cm | C |
| Retest after an unclean check | Two weeks | C |
| Fitness tests | From 4 trained weeks, then at a change of season (8 weeks or more) or after 16 weeks | B for the timing, C for the weeks |
| In-season multipliers | Orange ×0.67, Red ×0.85, Blue ×0.85 | B direction, C size |
| Taper: the size of the cut, and the same weight | About half the sets | A, borrowed |
| Taper: lengths, last lift, sharpening sprints, 6 × 20 m, two main events 35 days apart | See [Tapers](#tapers) | C |
| No lift before an event | 48 hours | C |
| Deloads: how often | Week 4 of 4, or after six full weeks in-season | B outside the season, C in-season |
| Deloads: the size, who gets one and the spacing | See [Deloads](#deloads) | C |
| Off-season multipliers | Orange ×1.2, Skill ×1.25 | C |
| Pre-season multipliers | Red ×1.15, Blue ×1.15; no more than 5 and 6 units | C |
| Base weekly targets | Orange 6, Red 5, Blue 6, Skill 4 | C |
| Check-in cut-offs | Either answer 2; either 1 or both 2 | C |
| One sore spot: when it is asked, and what it takes out | Soreness 3 or lower; see [Readiness](#readiness) | C |
| What a Lighter and an Easy day take out | See [Readiness](#readiness) | C |
| Build-ups after lost speed days | 3 runs to 85–90%, after 2 in a row | C |
| Conditioning halved for frequent low check-ins | 7 of 14 days; a clinician suggested at 3 weeks | C |
| Missed-session trim | 2 → ×0.93; 4+ → ×0.85, over the week and the two before it | C |
| Missed session toward recovery week | 0.5 | C |
| Recovery-week thresholds | 0.4 and 0.6 | C |
| Daily ceiling | 7 weighted units | C |
| Skill load weight | 0.5 | C |
| The lifting steps: sets, reps, effort, 4 and 8 sessions, 4 and 8 barbell weeks | See [The lifting steps](#the-lifting-steps) | C |
| Barbells: days clear of a tournament after the first week, and before asking again | 7 and 14 | C |
| Exercise choice, and sets and reps in Advanced | See the exercise bank | Provenance unknown for those inherited from version 1; not evaluated |
| Streak and training score | 75% of the week, or one missed training day; half a day's work; four weeks | C |

These have no tier because they came after the dossier or were not rated in it:

| Parameter | Current value |
|---|---|
| Weekly rest day | 1 |
| Minimum lifts | 2 off- and pre-season, 1 in-season |
| Placement penalties | `PLACE_PENALTY` in the code |
| Session caps | Orange 5, Red 5, Blue 3 units |
| Squeezed-session caps | 2 units; 1 of speed the day after a hard day |
| First day back | 4 weighted units; 3 of speed or strength |
| Days off treated as ordinary rest | 2 a week |
| Recovery-week multipliers | See [Missed sessions](#missed-sessions) |
| Nordic/Copenhagen frequency | 2 a week; 1 in an in-season week with 2 or more practices, games or tournament days |
| Ankle and calf frequency | 2 a week |
| Exercises a day before Nordics or ankle work are refused | 10, or 8 on a pickup day; arm care may go 2 or 3 over |
| Readiness RPE cap | 7 at 67%. Lifts already ticked on an Easy day show 6 |
| Easing back | See [Coming back](#coming-back) |
| Post-season | 2 Orange and 2 Blue units a week, at 67% of the sets and minutes; a return of 1, 2 or 4 weeks after 1, 2–3 or 4 of them |
| Wave pause threshold | Under half of lift exercises ticked, or nothing on record |
| Season from dates | 56 days of pre-season; events within 21 days move an edge; under 28 days between seasons leaves one easy week; 2 easy weeks after a season, and 2 more on request; at most 300 days long |
| Season from events alone | 28 and 70 days |
| Asking for season dates | Again 56 days after *Not sure*, and when the last season is over |
| "Easier" injury limit | About two-thirds of sets or minutes, RPE 7 |
| What each injury limit covers | `LIMIT_TAGS` in the code; see [Injury limits](#injury-limits) |

## Known limitations

- **No cumulative load.** The app cannot tell a hard month from an easy one.
- **Volume is a slot count.** Logged sets are recorded and charted but never change the plan.
- **Multipliers compound** without a model of how they interact.
- **Rounding.** Small whole units make some multipliers do nothing. Pre-season ×1.15 counts only in weeks with games or practices, and the ×0.93 for missed sessions rarely changes a week.
- **A small cut can cost more in a crowded week.** With two practices and 4 missed sessions, speed drops from 5 units to 2, because a smaller target makes sharing a day with a lift the better fit.
- **Everything is self-reported**, and the gate rewards optimism.
- **No outcome evidence.** The dossier recorded that no athlete had trained on the app.

## Open questions

The dossier's questions for a qualified reviewer, in its order of importance and with its numbering. Wording is updated where the app has changed.

- **1. Deload shape.** Deloads now halve the sets and keep every exercise. Is six full in-season weeks the right trigger, and should conditioning be halved too?
- **2. Units.** Is a slot count defensible, or should volume be sets × load × RPE, or session-RPE minutes? This is the most expensive change possible, so a coach should say it is necessary first.
- **5. Readiness lever.** Low readiness now cuts sets and RPE, and takes the hardest exercises out. Is that the right balance, and which error is worse for a poorly recovered player?
- **4. Is skill work cheap?** Hard throwing now has a cap of one day a week, and layouts are kept away from hard days. Are the cap and the throwing build-up the right size?
- **3. Speed frequency.** Do two shorter exposures of the same work beat one concentrated session? Advanced now has them when there is room, but no study here tests that.
- **8. Maintenance for a novice.** Does two-thirds volume hold for someone still in their most productive stretch? Is a worst case of a third of base volume a problem?
- **6. Gate standards.** Are 16 trained weeks, 12 landing sessions and this landing check the right bars? Is judging your own video good enough?
- **10. Cumulative load.** Should the app track something like acute-to-chronic workload ratio? It was left out because it needs a real load measure and its validity is contested.
- **7. Recovery work and compliance.** A free day holding only recovery work can still be scored as missed. Useful signal or noise?
- **9. Trim or crowd?** Work that doesn't fit is trimmed, though minimum lifts and speed are now protected. Is that the right trade in a dense month?

## What no longer matches the dossier

### Rules that changed

| Topic | Dossier | Current code |
|---|---|---|
| Speed near hard games | Never the day before or after | Accelerations only the day after an ordinary game, when no clearer day is free |
| Strength near hard games | Never the day before or after | Avoided by penalty; banned only next to tournament or tryout days |
| Speed and strength together | Never share a day | Can share when days are scarce, 2 units each |
| Blue base target | 6 / 4 / 2 | 6 / 4 / 2 / 1 |
| Blue sessions | Built from units | Season templates of one or two drills |
| Skill session | Every category at 3 units | Three categories at most, rotating |
| Work that doesn't fit | Always dropped | Trimmed, but minimum lifts and speed are protected |
| Low readiness | Removes exercises, RPE unchanged | Cuts sets and caps RPE. At 67% and below, takes out the hardest work first; at 40%, leaves only easy work |
| Readiness signal | Body Battery first, then sleep and soreness | How you feel and how sore you are; watch numbers are only charted |
| 85% band | Did nothing to a 3-unit session | Gone: a day is Full, Lighter or Easy |
| Wave pause | Also paused in weeks with many days off | Days off never pause it; a week of mostly unticked lifts does. Time away restarts it |
| Gate time | 10 weeks | 16 weeks, each with sprints and landings |
| Gate tests | 1.5× bodyweight, 1.2× height, landing check, 300-yard shuttle | A landing check only |
| Recovery-week ratio | All days off counted | The first two each week don't |
| Season phase | Next event only | The player's season dates, refined by events |
| Retest interval | 4–6 weeks | Changes of season, or 16 weeks |
| Missed-session window | 6 days | 13 days, because ticks are now saved by date, not weekday |
| Game days | Only tournament days exempt from scoring | Medium-or-harder games also count as played |
| Deload shape | One full session plus a one-exercise day | The normal week with about half the sets |
| Nordics and ankle work | Default recovery work | Scheduled weekly, with its own placement rules |
| Advanced tier | Conditioning and skill get their own days | A preference, and skill can still share a lift day |

### Added since

A weekly rest day, minimum lifts, warm-ups on every training day, acceleration work, landing drills in Foundation, no all-out sprints or 180° turns in Foundation, relaxed flying 10s, lighter lifting in Foundation, beginner lifts and the step up to barbells, warm-ups before practices and games, Nordics after practice, easier replacements and build-ups after low check-ins, ankle and calf work, arm care, one hard throwing day a week, a throwing build-up, Prevention as its own pillar, injury limits, no sprints, jumps or cuts on one sore spot, frozen past days, easing back after time away, easy weeks after a season, and lifts held for a whole wave.

### Claims about the app that are out of date

- **Name and size.** Husky Pipeline is now Breakside. The file is about 5,800 lines, not 3,000, with six tabs, not five.
- **Storage.** "No account, nothing transmitted" and "backup is a manual console snippet" are no longer true: there is optional cloud sync (signed in, the cloud holds the history) and a backup download.
- **Audience.** The dossier describes one college-entry athlete. [vision.md](vision.md) targets adult club and college players.
- **Testing.** The dossier's browser checks were of the September version and do not vouch for this one.
- **Named constants.** The dossier says every tier C number is one. Several, including the base targets and readiness bands, are written inside functions.

### Where the code and the plan disagree

- **Strava.** [Strava support is gone](decisions.md#the-strava-proxy-and-strava-support-will-be-removed). An activity logged by hand has the same effect.
