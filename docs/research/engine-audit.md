# Training engine audit

This compares the training engine with [the research report](field-sports-training.md), [training-principles.md](../training-principles.md) and [vision.md](../vision.md). It covers the code as of 22 December 2026 (commit `96768cd`). Nothing in the app has changed; everything here is a proposal.

## Summary

**The week's structure holds up. The biggest problems are what beginners are given, and how little injury-prevention work survives a real season.**

Of the 139 rules and numbers checked, the report supports 45, contradicts 44 and doesn't address 50. Most of the unaddressed ones are planner numbers (penalties, caps, multipliers) that no study would cover. Only 14 of the 44 contradictions rest even partly on peer-reviewed research, nearly all from other sports. The rest are consensus, coach opinion or the report's own synthesis.

The five changes that matter most:

1. **Put a proper prevention warm-up on practice days.** Practice days have no warm-up today, and Nordics disappear in tournament weeks.
2. **Take reactive jumps out of Foundation.** A brand-new player can get depth jumps on day one, and every full speed session includes depth jumps, reactive bounds or single-leg bounds.
3. **Make a bad check-in reduce sprinting.** Today it can add a second speed session the next day.
4. **Build beginners up to top speed.** Today they sprint all-out in week 1.
5. **Bring players back gently.** After four weeks away the plan resumes at the heaviest week of the strength cycle.

Five choices need the owner: see [Decisions needed](#decisions-needed).

## How to read this

**Report sections** are cited as §1 to §10, the numbered parts of its "Details". "Findings" and "Recs" are its Key Findings and Recommendations.

**The two sets of letters mean different things.**

| | A | B | C |
|---|---|---|---|
| **Report**, in brackets: [A] | Peer-reviewed research, usually from another sport | Governing body or consensus | Coach opinion |
| **Ours**, "tier A" | The principle is established practice | Reasoned, not validated here | Chosen because it looked plausible |

So our tier A can rest on the report's [C], and the reverse. **[syn]** marks advice the report calls its own synthesis or inference.

**Verdicts:**

- **Supports:** the report recommends this, or its range includes our value.
- **Contradicts:** the report recommends something else, or advises against it.
- **Not addressed:** the report says nothing that settles it. This is not a mark against the rule.

**"Measured"** means I ran the real planner through the test harness and read what it prescribed. [How it was measured](#how-it-was-measured) has the setups.

I took the report as given and did not check its citations.

## Proposed changes, ranked

Injury risk comes first, then performance, then bookkeeping. Within the first group, the order weighs how strong the evidence is, how many players are affected and how often. That weighing is my judgement. **[Phase 1]** marks a known issue from [decisions.md](../decisions.md#known-issues-found-by-the-tests); all 11 are placed here, and all are now fixed.

### Injury risk

#### 1. Put the prevention warm-up on practice days, all year

- **Now:** Medium-or-harder practice days normally show only optional recovery work, with no warm-up. Nordics and Copenhagens are banned on those days and the day before. With practices on Tuesday and Thursday and a tournament every second weekend, every tournament week had no Nordics, landing drills or sprints. The Field Warm-Up says it "rehearses landing and cutting", but its instructions include neither.
- **Report:** this is its strongest evidence. FIFA 11+ cut injuries 39%, and Nordic programmes halved hamstring injuries (§7 [A]). They work only when done consistently and in-season, and belong in the practice warm-up (§7, Recs). ACL programmes averaged about 2.5 sessions a week; preseason-only ones failed (§3 [A]).
- **Change:**
  - Write a 15–20 minute warm-up: running, balance, landing, planned cuts, and a small dose of Nordics and Copenhagens.
  - Show it on practice days, at least twice a week.
  - Build Nordics up over the first weeks. Leave them out within two days of a tournament.
  - Keep the separate prehab block for weeks without two practices.

#### 2. Take reactive jumps out of Foundation

- **Now:** a full speed day includes one of Depth Jumps, Drop Catch / Reactive Bound or Single-Leg Bound, in rotation. When speed is squeezed to 2 units, the reactive jump stays and the landing drill is dropped.
- **Report:** depth jumps and maximal single-leg bounds are on its leave-out list for beginners (§3 [B]). It doesn't name reactive bounds; I've included them as the same kind of work. Landing drills come first (§3 [A]).
- **Our jumping is low in volume but high in intensity, the reverse of the advice:** 15–48 foot contacts once a week, against 40–80 easy ones twice a week.
- **Change:**
  - Move all three to Advanced, keeping the drop catch on its own as a landing drill.
  - Add snap-downs, one-leg landings, low box jumps and small hops (see [Exercises to add](#exercises-to-add)).
  - Schedule landing work twice a week, before sprints, and never drop it first.
- [vision.md](../vision.md) already moves depth jumps. This extends that to the other two.

#### 3. Make a bad check-in reduce sprinting and jumping

- **[Phase 1] A low check-in adds a second speed session.** At Body Battery 10, the next day gets five speed exercises.
- **[Phase 1] A 67% day still shows all five speed exercises.** Only the sets come down.
- **Also:** the 40% "touch" day keeps max-velocity sprints and depth jumps, and drops the landing drill.
- **Report:** cut sprint, jump and heavy-lift volume that day (§8 [C]). Leave 48 hours between hard sprint sessions (§2 [A/B]).
- **Change:** units removed by a check-in are gone, not owed. Remove top speed and reactive jumps first, and keep the warm-up and landing drills.

#### 4. Build beginners up to top speed

- **Now:** every full speed day has all-out sprints from week 1, either 4–6 max-velocity runs or 4 flying 30s. The rest timer gives flying 30s 2 minutes, and acceleration sprints 45 seconds.
- **Report:** beginners start with 10–20 m accelerations and 90–120 s rest. After 4–6 weeks they add 2–4 *relaxed* flying 10s (§2 [syn]). Untrained runners need about 4 minutes between flying sprints (§2 [A/B]).
- **Change:** no top-speed block for the first 4–6 trained weeks, then flying 10s. Keep flying 30s for Advanced. Correct the rest times.

#### 5. Bring players back gently after time away

- **[Phase 1] Weeks the app was not opened count as trained.** Measured: after 4 or 8 weeks away, the player returns to RPE 8–9 lifts. Every return, from 1 to 9 weeks, opened with a full speed day.
- **Report:** build up gradually after a layoff (§6 [C], written about throwing "as with running"). It gives no numbers for lifting.
- **Change:** an unscored week never advances the wave. After two or more weeks away, restart at week 1 and rebuild sprints as in change 4. The two-week cut-off is my suggestion.

#### 6. Let how the player feels outrank the watch

- **Now:** Body Battery decides, and soreness is ignored when it is logged. A Body Battery of 80 with soreness 10/10 gives a full session.
- **Report:** self-reports track training load better than common objective measures (§8 [A]). Watch scores are unpublished formulas with almost no validation (§8 [A]). When they disagree, trust the player (§8, Recs).
- **Change:** see [The check-in](#the-check-in).

#### 7. Slow the progression to sharp turns

- **Now:** Foundation includes 5-10-5s, shuttle ladders, 300-yard shuttles and 10-20-30s, all with repeated 180° turns, mostly when tired. Deceleration sprints start "close to full speed".
- **Report:** beginners start with planned 45° and 90° cuts from moderate speed; 135–180° turns come later (§2 [syn]). There is no agreed dose, and cutting was the top injury mechanism in one ultimate survey (§2, §7 [A]).
- **Change:** move 180° drills out of the first 8–12 weeks. Start stops and cuts at moderate speed.

#### 8. Close the gaps in injury limits

- **[Phase 1] Some exercises survive every limit.** No area covers the groin, so a player with a groin strain has to find Copenhagen Planks and skip them by name.
- **Also:** Layout Practice stays in when *Jumping & landing* is skipped, because only *Catching & layouts* removes it.
- **Report:** silent on training around an injury; it leaves this to clinical care (Caveats).
- **Change**, on judgement rather than research:

| Exercise | Proposed tag |
|---|---|
| Copenhagen Plank (`g2`) | A new "Groin & inner thigh" area, loaded hard |
| Bike Sprint Intervals (`b5`) | Squats & lunges, used lightly |
| Single-Leg Calf Raise (`g14`) | Jumping & landing, used lightly |
| Gym Warm-Up (`g16`) | None: safe, once its text says to skip ramp-up sets that hurt |
| Layouts (`s10`, `s18`) | Add Jumping & landing |

#### 9. Add arm care and treat hard throwing as load

- **Now:** the bank has no shoulder-rotation, shoulder-blade or forearm work. Pulls and distance ladders are placed like light skill work, and some weeks have three such sessions. All six tapers I checked included at least one.
- **Report:** in elite players, shoulders (31%) and elbows (20%) were the most affected sites, and 93% of injuries were gradual (§6 [A], ultimate). Arm-care work twice a week is sensible but unproven, and no safe throwing volume is known (§6 [C]).
- **Change:** add band external rotation, prone Y/T raises and grip work twice a week. Limit max-distance throwing to one session a week, none during a taper, and build it up after a break. The limit of one is my suggestion.

#### 10. Keep sprints, jumps and layouts clear of hard days

- **Now:** skill work can go anywhere. In 64 schedules over 3 off-season weeks, 168 weeks had a Medium-or-harder day. In 36 of them, layouts landed the day before one; in 66, some layout, jump or hard-footwork drill did.
- **Now, for speed:** about 1 in 5 schedules put a short speed session the day after a game or hard practice. It can also share a pickup day, with no advice to do the jumps first.
- **Report:** no jumping when tired or after practice (§3 [B]), and 48 hours between hard sprint sessions (§2 [A/B]). It never mentions layouts, so that part is caution, not evidence.
- **Change:**
  - Throwing can still go anywhere. Give layouts, jumps and hard cutting the same day-before buffer as sprints.
  - The day after a hard day, allow accelerations only: no top speed or reactive jumps.
  - On pickup days, say to do the speed work first.

### Performance

#### 11. Make the taper a reduction, not a stop

- **Now:** a taper removes all lifting, sprinting and conditioning. The default is 3 days. Set to 14, it gives two weeks with no lifts and no sprints.
- **Report:** cut volume 41–60%, front-loaded, and keep intensity and frequency (§1 [A]). Serious players taper 10–14 days, with a short heavy lift 5–7 days out; beginners 5–7 days (§1 [syn]).
- **Change:** default to 7 days in Foundation and 10–14 in Advanced. Shrink sessions instead of removing them, and keep a few fast sprints. No lifting in the last 48 hours: with a taper of 0 or 1 days, lifts still land two days out.
- **Order matters:** make tapers longer only after sessions shrink properly. A longer taper under today's rules makes things worse.

#### 12. Keep in-season lifts heavy

- **Now:** any week with a taper, event or recovery day pauses the wave. A tournament every second weekend, with at least one recovery day, stopped it for all 12 weeks tested. A player who starts at week 1 stays at RPE 6–7, "light, learn form", all season.
- **Report:** one *heavy* session a week held strength and sprint speed for 12 weeks (§4 [A], 14 players). Use 2–3 sets of 3–6 at familiar heavy loads (§4 [syn]).
- **Change:** in-season, drop the wave. Use a steady RPE 7–8 or so, 2–3 sets, on 2–3 main lifts. The RPE is my reading; the report says only heavy, familiar and not to failure. Aim for a second short lift where it fits.

#### 13. Don't treat two practices a week as in-season

- **Now:** two Medium practices a week put Auto in-season all year: one lift a week and two-thirds strength volume.
- **Report:** off-season means 2–3 lifts a week (§4 [syn]). It treats 2–3 weekly practices as normal for amateurs (§4).
- **Change:** let events decide the season, or ask for season dates in first-run setup. Count games, not practices.

#### 14. Give beginners a beginner's lifting session

- **Now:** six lifts of mostly 3–4 sets, plus a warm-up and two prehab exercises. Main lifts are 4x5, reaching RPE 8–9 by week 3.
- **Report:** 4–6 exercises *including* Nordics and Copenhagens, 2–3 sets of 6–12, stopping 1–3 reps short of failure (§4 [syn]).
- **Change:** separate Foundation sets and reps. Keep today's 4x5 for Advanced. Make sure each week has a hip hinge: one wave in twelve has none.

#### 15. Make deloads real, and skip them for new lifters

- **[Phase 1] A deload week has the same speed session as a normal week.**
- **Report:** halve sprint and jump volume, cut gym sets 40–50%, and keep every movement (§5 [syn], from [B]). Beginners rarely need one in their first 8–12 weeks (§5 [syn]).
- **Change:** cut sets, not exercises. Today a deload drops pushing, core and carries but leaves sets alone. Start planned deloads after about 8 weeks, and drop them in-season (§5 [C]).

#### 16. Lengthen repeat-sprint rests

- **Now:** 10 × 20 m with 20 s rest, for everyone.
- **Report:** rests of 20 s or less add fatigue; 30 s or more holds speed better (§2 [A]). Use 2–3 sets of 6 × 20–25 m before the season. Beginners get this from practice and small games (§2 [syn]).
- **Change:** move to that format in pre-season. In Foundation, use small-sided games. Keep hard repeat sprints 48 hours from speed day: in two of three pre-season weeks tested, about 1 in 10 schedules put them next to each other.

#### 17. Give Advanced players a second speed day

- **Now:** one speed day a week, with 4–6 near-top-speed runs. Sprints at practice aren't counted.
- **Report:** two sprint sessions a week improved speed slightly in elite players (§2 [A]). It suggests 10–15 near-maximal sprints a week *including practice* (§2 [A], observational).
- **Change:** allow two shorter speed days, 48 hours apart, when the week has few hard practices. Start at the low end: the report also cites a study where 7–8 a week weakened hamstrings.

#### 18. Add a post-season recovery phase

- **Now:** about two weeks after the last tournament, Auto jumps to off-season, the highest strength target.
- **Report:** 2–4 weeks of recovery first (§1 [C], Recs).
- **Change:** add a short, light phase after the last event of a season.

#### 19. Give Advanced players strength blocks and a third lift

- **Now:** one repeating wave, and never more than two lifts a week.
- **Report:** 3 sessions a week off-season, in 4-week blocks from strength to power (§4 [syn]). Block order is coach practice, untested in ultimate (§1 [C]).
- **Change:** low priority. Consider it after everything above.

#### 20. Rework the tests and the gate

See [Fitness tests](#fitness-tests).

### Bookkeeping

These don't change training directly, but they feed the rules above.

| # | Issue | Change |
|---|---|---|
| 21 | **[Phase 1]** Taper and recovery days count as missed | Don't score them. Resting then is the plan (§1, §5) |
| 21 | **[Phase 1]** A tournament added after the weekend leaves its days marked missed | Clear those days' scores when the event is added |
| 21 | **[Phase 1]** Lifts logged as an outside activity count as 0% done | Leave that day out of adherence. Let an activity marked as a lift advance the wave |
| 22 | **[Phase 1]** Recent missed sessions shrink weeks far ahead | Apply the trim to this week and next only |
| 22 | Off-season Orange ×1.2 and pre-season Red ×1.15 change nothing | Remove them, or make them change sets. Pre-season also reports one speed unit as "trimmed" every normal week |
| 23 | **[Phase 1]** A tournament week overstates trimmed skill work | Count what is left over after adding taper throwing |
| 23 | **[Phase 1]** In New Zealand the clock change disrupts the conditioning rotation | Count weeks in calendar days, not milliseconds |

## Foundation exercises

The report's beginner tier (§3) covers jumping and landing only. Below, sprints use its beginner column (§2), and lifts its novice template (§4). "Silent" means the report gives no reason to keep or remove an exercise.

### Speed, jumps and cutting

| Exercise | Verdict | Why |
|---|---|---|
| Acceleration Sprints 6x15m (`r15`) | **Keep, change rest** | 6–8 × 10–20 m, but with 90–120 s rest, not a walk back (§2) |
| Falling Starts to 10m (`r16`) | **Keep** | Same block (§2) |
| Max Velocity Sprints (`r1`) | **Remove at first** | Only relaxed flying 10s, after 4–6 weeks (§2) |
| Flying 30s (`r2`) | **Remove** | 30 m fly zones are the elite version (§2) |
| Depth Jumps (`r3`) | **Remove** | On the leave-out list (§3 [B]) |
| Drop Catch / Reactive Bound (`r4`) | **Split** | The drop catch is a snap-down: keep. The rebound isn't beginner work (§3) |
| Single-Leg Bound (`r5`) | **Remove** | Repeated maximal single-leg bounds are on the leave-out list (§3 [B]) |
| Broad Jump to Stick (`r6`) | **Keep, easier** | Jump-and-stick is in the tier. New drills are done at 70–80%, not "as far as you can" (§3 [B]) |
| Lateral Bound to Stick (`r8`) | **Keep, shorter** | In the tier at "short distance", not maximal (§3) |
| Deceleration Sprints (`r7`) | **Keep, slower** | "Sprint-and-stop in 3 steps" is listed, with cuts from moderate speed (§2) |
| Cutting Drill vs. Cone (`r10`) | **Keep, slower** | Planned 45° and 90° cuts from moderate speed (§2) |
| 5-10-5 Pro Agility (`r9`) | **Remove at first** | 180° turns come later (§2) |

### Exercises to add

- **Landing:** snap-downs, then one-leg jump-and-stick with a 2–3 s hold
- **Low box jumps:** 15–30 cm, stepping down
- **Small hops:** pogos, line hops, skipping
- **Relaxed flying 10s:** after 4–6 weeks
- **Arm care:** band external rotation, prone Y/T raises

Aim for 40–80 contacts, twice a week, when fresh and on grass (§3 [B]). Start near 40: the rehab protocol the report cites opens at 25–50 a session.

After 6–8 weeks of clean landings, add low hurdle hops, one-leg hops with a stick and approach jumps (§3 [B/C]). **The app has no step between Foundation and Advanced, so this middle stage needs a home.**

### Lifts

| Exercise | Verdict | Why |
|---|---|---|
| Trap Bar Deadlift, Front Squat, Back Squat (`o1`–`o3`) | **Keep the pattern, change the dose** | Squat and hinge are core patterns, at 2–3 × 6–12, not 4x5 (§4) |
| Bulgarian Split Squat (`o4`) | **Keep, fewer sets** | Listed; 4 sets is above 2–3 (§4) |
| Single-Leg RDL, Step-Up, Walking Lunge (`o5`–`o7`) | **Keep** | Doses already fit (§4) |
| Pull-Ups / Rows, Incline Bench (`o8`, `o10`) | **Keep, fewer sets** | Push and pull are listed; both are at 4 sets (§4) |
| Single-Arm Row, Landmine Press (`o9`, `o11`) | **Keep** | Doses already fit (§4) |
| Pallof, Chop, Med-Ball Throw, both Carries (`o12`–`o16`) | **Silent** | Not in the novice template. Cutting them first is the simplest way to reach 4–6 exercises |

The vision asks for "lighter lift variations". The report names movement patterns, not beginner versions, so choosing goblet squats, for example, is a coaching decision. The bank also has no two-leg RDL, which the report does list.

### Conditioning, skill and prehab

| Exercise | Verdict | Why |
|---|---|---|
| Small-Sided Games (`b7`) | **Keep, use more** | Its preferred conditioning (§2 [A] ultimate, §9) |
| Tempo Runs at 70% (`b3`) | **Keep, slightly slower** | Easy means *under* 70%; 70–95% is the zone to avoid (§2) |
| RSA Sets, 10-20-30s (`b1`, `b8`) | **Remove** | Beginners get repeat sprints from practice and games (§2) |
| Shuttle Ladders, 300-Yard Repeats (`b2`, `b9`) | **Remove at first** | Repeated 180° turns while tired (§2). §9 does list shuttle intervals, ranked below small-sided games |
| Zone 2 work, Bike Sprints, Tabata (`b4`, `b10`, `b5`, `b6`) | **Silent** | |
| Sky / Jump-Timing Reps (`s11`) | **Later** | Approach jumps come after 6–8 weeks (§3 [B/C]) |
| Fake-and-Go (`s7`) | **Keep, slower** | Treat as a planned cut (§2) |
| Layout Practice (`s10`) | **Silent** | Layouts aren't mentioned. Its kneel-first progression is sensible |
| Backhand and Forehand Ladders, Pulls (`s1`, `s2`, `s5`) | **Keep, with a limit** | Build up gradually and break up long, hard sessions (§6 [C]) |
| Other throwing, footwork and catching (`s3`, `s4`, `s6`, `s8`, `s9`, `s12`–`s15`) | **Silent** | Off-hand throws are at least 135 a session, so they need the same gradual build-up |
| Nordic Curl, Copenhagen Plank (`g1`, `g2`) | **Keep, build up** | Doses fit (§7, §9). Start with less |
| Balance Reach (`g13`) | **Keep** | Balance is part of FIFA 11+ (§7) |
| Field Warm-Up (`g15`) | **Keep, rewrite** | See [change 1](#1-put-the-prevention-warm-up-on-practice-days-all-year) |
| Calf raises, mobility, foam rolling, breathing, core, Gym Warm-Up (`g3`–`g12`, `g14`, `g16`) | **Silent** | Low risk, but the report offers no benefit evidence either |

## Every rule and parameter

"Tier" is ours, from training-principles.md; "–" means unrated. Numbers in the last column point to the [proposed changes](#proposed-changes-ranked).

### Weekly targets and units

| Rule | Tier | Verdict | Report | Change |
|---|---|---|---|---|
| Volume counted in slots | – | Not addressed | It counts contacts, sprint exposures, sets and RPE × minutes (§2, §3, §8). Slots can't express any of these | |
| Session effort (RPE) is logged but unused | – | Contradicts | Pair the check-in with RPE × minutes to track load (§8) | 6 |
| Orange: 3 or more units give six exercises | – | Contradicts | Beginners 4–6, including Nordics and Copenhagens (§4 [syn]) | 14 |
| Red: 2 units keep the reactive jump and drop landing | – | Contradicts | Landing comes first (§3 [A]) | 2 |
| Skill: three categories and three days at most, rotating | – | Not addressed | | |
| Red base 5 / 4 / 3, falling with hard days | C | Supports | Count practice sprints toward the week (§2, Recs). Sizes not addressed | |
| Blue base 6 / 4 / 2 / 1, falling with game load | C | Supports | Practice and small games do much of the conditioning (§2 [A]). Sizes not addressed | |
| Orange base 6, giving two lifts | C | Supports | 2–3 a week off-season (§4 [syn]) | |
| Never more than two lifts, even in Advanced | – | Contradicts | Serious players: 3 off-season (§4, Recs) | 19 |
| Skill base 4 | C | Not addressed | | |
| Event, recovery and taper days count as load 5 / 4 / 3 | – | Not addressed | | |
| Skill counts half toward daily load | C | Not addressed | No throwing-load measure exists (§6) | |
| All throwing treated as low-cost | – | Contradicts | Arm injuries are mostly overuse; build and break up hard throwing (§6 [A], [C]) | 9 |
| Multipliers compound; floors Orange 2, others 1 | – | Not addressed | | |

### Placing the week

| Rule | Tier | Verdict | Report | Change |
|---|---|---|---|---|
| One rest day a week | – | Not addressed | | |
| At least two lifts, off- and pre-season | – | Supports | 2–3 (§4 [syn]) | |
| At least one lift in-season | – | Supports | One a week held strength; every other week did not (§4 [A]). Two is better (§4 [syn]) | 12 |
| At least one speed session | – | Supports | 1–2 a week (§2 [syn]) | |
| All speed on one day: Foundation | B | Supports | 1–2 a week (§2 [syn]) | |
| All speed on one day: Advanced | B | Contradicts | Two a week, or 10–15 exposures (§2 [A]) | 17 |
| No speed on or the day before a hard day | A | Supports | 48 hours between intensive sprint sessions (§2 [A/B]), counting a game as one | |
| No speed the day after a tournament window | A | Supports | Same | |
| Speed allowed the day after an ordinary game | – | Contradicts | Same: that is about 24 hours | 10 |
| No speed the first day back after days off | – | Supports | Build up after layoffs (§6 [C]) | 5 |
| Speed work, jumps included, allowed on pickup days | – | Contradicts | No jumps after practice or when tired (§3 [B]) | 10 |
| No lift the day before a tournament | A | Supports | Avoid the last 48 hours (§4 [syn]) | |
| Lift allowed two days before, if the taper is 0–1 days | – | Contradicts | Same | 11 |
| Lifts avoided around ordinary games | A | Supports | Soccer keeps the main lift well clear of matches (§4) | |
| Lift after a game or practice, as a last resort | – | Not addressed | | |
| Sprints before lifts on a shared day | – | Supports | Sprint fully rested (§2 [A/B]) | |
| No conditioning before a hard day, on pickup days, or with speed and a lift | – | Not addressed | | |
| Only easy conditioning the day after a hard day | – | Supports | Go very fast or easy; 48 hours between hard sessions (§2 [A/B]) | |
| Hard repeat sprints can sit next to speed day | – | Contradicts | 48 hours apart (§2 [A/B]) | 16 |
| Daily ceiling of 7 units; 4 on the first day back | C | Not addressed | | |
| Session caps: Orange 5, Red 5, Blue 3; squeezed 2; first day back 3 | – | Not addressed | | |
| Buffers cross week boundaries | – | Not addressed | | |
| Work that doesn't fit is trimmed | – | Not addressed | | |
| Placement penalties (`PLACE_PENALTY`) | – | Not addressed | | |
| Advanced: conditioning and skill kept off speed and lift days | – | Not addressed | | |
| Speed order: acceleration, top speed, jumps, landing, cutting | – | Contradicts | Jumps go at the start, when fresh (§3 [B]) | 2 |
| Rest timer: 45 s after accelerations, 2 min after flying sprints | – | Contradicts | 90–120 s, and about 4 min for untrained runners (§2 [syn], [A/B]) | 4 |
| Rest timer: 3 min after main lifts, 90 s after others | – | Not addressed | | |
| Day order: Red, Skill, Orange, Blue, Green | – | Supports | Speed and jumps when fresh (§2, §3) | |
| Swapped-out work moves to another day | – | Not addressed | | |

### Conditioning

| Rule | Tier | Verdict | Report | Change |
|---|---|---|---|---|
| At most two kinds a session | A | Not addressed | | |
| Small-sided games, off- and pre-season | – | Supports | §2 [A], §9 | |
| Repeat sprints and shuttles in pre-season | – | Supports | Conditioning block 6–8 weeks out (§1 [C], Recs) | |
| 10 × 20 m with 20 s rest | – | Contradicts | 30 s or more (§2 [A]) | 16 |
| Repeat sprints in-season | – | Not addressed | | |
| Off-season aerobic base | – | Not addressed | | |
| Advanced intervals built from point length | – | Not addressed | | |

### Prehab and warm-up

| Rule | Tier | Verdict | Report | Change |
|---|---|---|---|---|
| Nordics and Copenhagens by default | A | Supports | Halved hamstring injuries; 41% fewer groin problems (§7 [A]) | |
| Twice a week off- and pre-season | – | Supports | §7, Recs | |
| Once a week in-season | – | Supports | Nordics 1–2 a week (§7). Low end: Recs put them in at least two warm-ups | 1 |
| Doses: 3x3-5 and 3x20-30s | – | Supports | 2–3 × 3–6; 2–3 × 15–30 s (§7, §9) | |
| Full dose from week 1 | – | Contradicts | Build up first (§7). The how-to does say to start with fewer | 1 |
| Never on or the day before a hard day | – | Contradicts | They belong in the practice warm-up (§7, Recs) | 1 |
| Not within two days of a tournament | – | Supports | Drop anything that causes soreness (§1 [syn]) | |
| Skipped in some weeks as a result | – | Contradicts | Only works if consistent (§7 [A]) | 1 |
| Skipped when readiness is 67% or less | – | Not addressed | | |
| Ankle balance work twice a week | – | Supports | Balance is part of FIFA 11+ (§7 [A]) | |
| Calf raises twice a week | – | Not addressed | | |
| Prehab days at least two days apart | – | Not addressed | | |
| Limit of 10 exercises a day, 8 with pickup | – | Not addressed | | |
| Warm-up on every training day | – | Supports | §7 [A] | |
| No warm-up on practice days | – | Contradicts | "As the practice warm-up" (§7 [A]) | 1 |
| Field Warm-Up: 10–12 minutes, no landing, balance or strength | – | Contradicts | 15–20 minutes, with all three (§7, Recs) | 1 |
| Landing drills once a week, on speed day | – | Contradicts | About 2.5 sessions a week (§3 [A]) | 1, 2 |

### Readiness

| Rule | Tier | Verdict | Report | Change |
|---|---|---|---|---|
| No check-in means a full session | – | Not addressed | | |
| Body Battery is the main signal | B | Contradicts | Composite scores aren't validated; self-report wins (§8 [A]) | 6 |
| Body Battery bands 65 / 45 / 30 | C | Contradicts | Don't follow composite scores (§8, Recs) | 6 |
| Fallback uses sleep and soreness | C | Supports | Both are in the five-item check-in (§8 [A/B]) | |
| Fallback formula and its cut-offs | C | Not addressed | | |
| Fixed cut-offs, the same for everyone | – | Contradicts | Compare with the player's own baseline (§8 [C]) | 6 |
| One bad morning trims that day | – | Supports | An item at 1–2 is a trigger (§8 [C]). It also says to act on patterns | |
| Trim the session, don't skip it | – | Supports | §8 [C] | |
| Low readiness also caps RPE (7, then 6) | – | Not addressed | It names volume only | |
| How much 85%, 67% and 40% remove | – | Not addressed | | |
| 40% keeps top speed and jumps, drops landing | – | Contradicts | Cut sprint and jump volume (§8 [C]); landing first (§3) | 3 |
| Removed units return on a later day | – | Contradicts | Cut volume (§8); 48 hours between sprint days (§2) | 3 |
| "Off today" caps at 67% | – | Supports | Self-report leads (§8 [A]). Size not addressed | |
| Under 6 hours of sleep caps at 85% | – | Not addressed | It scores sleep quality, not hours | |
| Resting HR 5+ above baseline caps at 85% | – | Supports | Same number (§8 [C]), but over several days, not one | 6 |
| Baseline: 4-week median, 5 mornings | – | Not addressed | It suggests a 7-day trend against the player's normal | |
| Stress and recovery time are notes only | – | Supports | Other device scores shouldn't lead (§8) | |

### Strength wave and deload

| Rule | Tier | Verdict | Report | Change |
|---|---|---|---|---|
| Three building weeks, RPE 6–7 to 8–9 | – | Supports | Progressive, 1–3 reps short of failure (§4 [syn]). Week 1 is a little lighter | |
| 4x5 main lifts: Foundation | – | Contradicts | 2–3 × 6–12 (§4 [syn]) | 14 |
| 4x5 main lifts: Advanced | – | Supports | Strength block 3–5 × 3–6 (§4 [syn]) | |
| Deload every fourth week | A | Supports | Every 4–6 or 4–8 weeks (§5 [B]) | |
| Deload in a new lifter's first weeks | – | Contradicts | Rarely needed for 8–12 weeks (§5 [syn]) | 15 |
| Orange ×0.6 | C | Supports | 40–50% fewer sets (§5 [syn]) | |
| The Orange cut drops exercises, not sets | – | Contradicts | Cut sets and keep all patterns (§5 [syn]) | 15 |
| Red ×0.7, which changes nothing | C | Contradicts | About half (§5 [syn]) | 15 |
| Blue ×0.85, Skill ×1.0 | C | Not addressed | | |
| Deload at RPE 6–7 | – | Supports | Keep loads moderate to heavy (§5 [syn]) | |
| Planned deloads in-season | – | Contradicts | Many coaches drop them (§5 [C]) | 15 |
| Wave pauses around events, holding RPE 6–7 | – | Contradicts | Keep lifts heavy in-season (§4 [A]) | 12 |
| Pause when under half the lifts were ticked | – | Not addressed | | |
| Same lifts for a whole wave | – | Not addressed | | |
| No strength or power blocks in Advanced | – | Contradicts | 4-week blocks (§1 [C], §4 [syn]) | 19 |
| No ramp after weeks away | – | Contradicts | Build up gradually (§6 [C]) | 5 |

### Season and tournaments

| Rule | Tier | Verdict | Report | Change |
|---|---|---|---|---|
| Pre-season 4–10 weeks before an event | – | Supports | A 6–8 week block (§1 [C]); ours is six | |
| In-season from 4 weeks before an event | – | Not addressed | | |
| 3 hard days a week, or 5 in three weeks, means in-season | – | Contradicts | 2–3 practices a week is normal, and off-season still means 2–3 lifts (§4) | 13 |
| Off-season Orange ×1.2 | C | Supports | Most lifting belongs here (§1, §4). Measured: no effect | 22 |
| Off-season Skill ×1.25 | C | Not addressed | | |
| Pre-season Red and Blue ×1.15 | C | Supports | Speed, then conditioning, before the season (§1 [C]). Measured: Red has no effect | 22 |
| In-season Orange ×0.67 | B/C | Supports | Fewer, shorter sessions (§4 [A], [syn]) | |
| In-season Red and Blue ×0.85 | B/C | Not addressed | Only jumps have a number: 40–60 contacts (§3 [B/C]) | |
| No post-season recovery | – | Contradicts | 2–4 weeks (§1 [C], Recs) | 18 |
| Taper before events | – | Supports | §1 [A] | |
| Default taper of 3 days (2 in the preset) | – | Contradicts | 10–14 days, or 5–7 for beginners (§1 [A], [syn]) | 11 |
| Taper removes all lifts, sprints and conditioning | – | Contradicts | Cut 41–60%, keep intensity (§1 [A]) | 11 |
| Throwing stays in the taper | – | Supports | Keep practice frequency (§1 [syn]). Hard throwing is a separate problem | 9 |
| Default 2 recovery days | – | Not addressed | | |

### The gate to Advanced

| Rule | Tier | Verdict | Report | Change |
|---|---|---|---|---|
| 10 trained weeks | B | Supports | Past 6–8 weeks of clean landings and inside its 8–12 week beginner phase (§2, §3) | |
| 80% adherence | B | Not addressed | | |
| 1.5× bodyweight | B | Contradicts | "Coach lore, not evidence-based" (§3) | 20 |
| Broad jump 1.2× height | B | Not addressed | | |
| Landing check: quiet, knees over toes, 3 s stick | A/C | Supports | Matches its landing cues (§3 [A], [B]) | |
| The player judges it alone | C | Contradicts | Feedback from others lowered ACL risk (§3 [A]) | 20 |
| 300-yard shuttle, 68 s default, 75 s at most | C | Not addressed | | |
| Foundation includes depth jumps, reactive bounds and single-leg bounds | – | Contradicts | Depth jumps and maximal single-leg bounds are on the leave-out list (§3 [B]). Adding reactive bounds is my reading | 2 |
| Foundation has all-out top speed from week 1 | – | Contradicts | Relaxed flying 10s after 4–6 weeks (§2 [syn]) | 4 |
| Foundation has 180° turns, and stops from near full speed | – | Contradicts | 45–90° cuts from moderate speed first (§2 [syn]) | 7 |
| Advanced keeps depth jumps behind the gate | – | Supports | For strong, experienced players (§3 [B]) | 2 |
| Sleds, overspeed, contrast work and live layouts gated | – | Not addressed | | |
| One step from Foundation to Advanced | – | Contradicts | A middle stage at 6–8 weeks (§3 [B/C]) | 20 |
| Advanced blocks replace Foundation ones | – | Not addressed | | |
| Estimated 1RM formula, adjusted for RPE | – | Not addressed | | |
| Automatic unlock and manual override | – | Not addressed | | |
| Retest at 5 weeks, overdue after 6 | B | Contradicts | 3–4 times a year (§10, Recs) | 20 |

### Missed sessions and limits

| Rule | Tier | Verdict | Report | Change |
|---|---|---|---|---|
| Missed-session trim ×0.93 / ×0.85 | C | Not addressed | | 22 |
| Missed day counts as half a day off | C | Not addressed | | |
| Recovery-week thresholds and multipliers; two free days off | C | Not addressed | | |
| Taper and recovery days scored as missed | – | Contradicts | Doing less then is the point (§1, §5) | 21 |
| Hard practices count as played | – | Supports | Practice is most of the load (§1, §2) | |
| 13-day window; outside activities; tournament days unscored | – | Not addressed | | |
| Injury limits: "Easier" is two-thirds, RPE 7 | – | Not addressed | Left to clinical care (Caveats) | 8 |

## The five colors

The report doesn't group training by color. It groups it by quality, each with its own dose, and our colors blur some of those doses.

| Color | Report's grouping | Fit |
|---|---|---|
| **Orange** (strength and power) | Strength (§4), then power as a later block (§1) | Good |
| **Blue** (conditioning) | Repeat sprints, small games, tempo (§2, §9) | Good |
| **Red** (speed, jumps, stopping, cutting) | Sprints (§2), jumps and landing (§3), and cutting (§2) are separate | **Poor.** One weekly session can't deliver sprints 1–2 times, jumps twice and landing 2–3 times |
| **Green** (recovery, mobility, prehab, warm-ups) | Prevention (§7) is its best-supported topic; mobility and recovery work aren't covered | **Poor.** It puts the strongest evidence under "Recovery / Mobility", the part players skip |
| **Skill** (throwing, footwork, layouts, disc conditioning) | Throwing workload (§6) is separate from cutting (§2) and conditioning | **Mixed.** Right to stand alone, but it hides arm load and hard cutting |

**Recommendation: keep the five colors on screen, but plan by dose underneath.**

- Give landing, prevention and hard throwing their own weekly counts, whatever color they show as.
- Rename Green, or split it into Prevention and Recovery. Prevention should never look optional.
- Keep Skill separate. The report can't confirm that it "does the most" for a player, but nothing contradicts it.

## The check-in

The vision plans two taps (how you feel, how sore you are) and an optional 0–100 watch score.

| Planned | Report (§8) | Assessment |
|---|---|---|
| Two taps | Five items rated 1–5: fatigue, sleep quality, soreness, stress, mood | **Good direction, thinner evidence.** Self-report is the right basis [A], but the report describes no two-item version |
| "How you feel" | Closest to fatigue | **Use a 1–5 scale, 5 best.** Today's three buttons are too coarse, and "Okay" does nothing |
| "How sore" | An exact match | **Use the same 1–5 scale.** Today it runs 1–10, the other way round |
| Optional watch score | Not validated; self-report wins | **Show it, don't act on it** |
| Skipping gives the full workout | Not addressed | Keep it: the daily workout can't depend on a check-in |

**Recommendation:**

1. **Two taps, both 1–5 with 5 best.** Offer sleep, stress and mood as three optional taps.
2. **Trim when either answer is 1 or 2, or is clearly below the player's own normal.** The report's trigger of 3 or more points below usual is for all five items and is itself unvalidated. A two-item threshold would be our own number.
3. **Record and chart the watch score, but never let it change the plan.** This also settles the vision's open question about different watches: with no cut-offs, a WHOOP 50 and a Garmin 50 don't need to match.
4. **If a watch signal is used later, use the 7-day trend in overnight HRV or resting heart rate.** Those are measured reasonably well, unlike the composite scores (§8 [A]).
5. **Use session effort.** The app already asks for it. Effort × minutes would give a real load number.

**A trap when building this:** without a watch score, the current formula needs hours of sleep. If two taps don't ask for sleep, it silently assumes 7 hours. Soreness of 5/10 then trims every such day to 85%.

## Fitness tests

| Report's battery (§10) | Ours | Assessment |
|---|---|---|
| Yo-Yo IR1 | 300-yard shuttle | **Replace.** Yo-Yo tracked sprint and high-speed running in ultimate matches. The report has nothing on the 300-yard shuttle |
| 10 m and 30 m sprint | None | **Missing**, though speed is a whole pillar. Phone-video timing is acceptable |
| 505 turn, both sides | None | **Missing.** Advanced only |
| Countermovement jump | Standing broad jump ÷ height | **Different test.** The report calls the countermovement jump the most reliable. A broad jump needs only a tape, so keep it as the no-equipment option |
| Strength, optional: 3–5RM, max Nordics | Estimated 1RM ÷ bodyweight | **Similar test, wrong use.** Track the trend; don't use it to predict injury |
| No landing test | Landing check | **Keep.** It fits §3, but have a partner judge it, or review slow-motion video |

**The bigger mismatch is purpose.** The report uses tests to set training priorities. We use them to unlock harder work, and all four must pass.

**Recommendation:**

- **Beginners:** Yo-Yo, 10 m sprint and a jump. No strength test.
- **Advanced:** add 30 m and the 505.
- **When:** at each change of season, 3–4 times a year.
- **Small changes are noise.** Ignore any smaller than the test's normal variation (about 5% for the Yo-Yo).
- **Gate:** base it on trained weeks plus clean landings. Add a middle stage at 6–8 weeks. Keep some strength requirement before depth jumps, since the report reserves them for "strong and experienced" players, but it gives no number.

The Yo-Yo needs timed beeps and a marked 20 m. The app could make the beeps offline, but this is new work.

## Against the vision

| Vision item | Audit result |
|---|---|
| Foundation is safe for beginners; Foundation holds only approved exercises | **Not met.** Changes 2, 4, 7 and 14. The approved list is [above](#foundation-exercises) |
| No max sprints on or the day before a Medium-or-harder day | **Met** in all 256 schedules the tests cover |
| Advanced exercises never appear in Foundation | **Met by tag, not in spirit:** depth jumps aren't tagged Advanced |
| "Tapers before tournaments" | **Partly.** It stops training rather than tapering (change 11) |
| Simple check-in, optional watch score | **Two taps are fine; the score should not drive the plan** |
| Plans for no gym | **Gaps.** §9 supports it, but the bank has no push-ups, hip thrusts or side planks |

## Our open questions

What the report says about the questions in training-principles.md:

| Question | Answer |
|---|---|
| 1. Should deloads cut sets? | **Yes**, and keep every movement (§5 [syn]) |
| 2. Are units defensible? | **Not addressed directly.** It counts work in ways units can't. Weekly counts for landing, sprints and hard throws would do most of the job without a rewrite |
| 3. Would two speed days beat one? | **For Advanced, probably. For beginners, one is fine** (§2) |
| 4. Is skill work cheap? | **Not hard throwing** (§6). Layouts aren't covered |
| 5. Readiness: sets or RPE? | **Volume first** (§8). It doesn't mention RPE |
| 6. Are the gate standards right? | **Time and landing, yes. 1.5× bodyweight, no** (§3). The jump and shuttle aren't covered |
| 7. Can recovery days be "missed"? | **They shouldn't be around tournaments** (§1, §5) |
| 8. Is two-thirds volume enough for a novice? | **One heavy session is the minimum** (§4 [A], professionals). Intensity matters more, and ours falls (change 12) |
| 9. Trim or crowd? | **Not addressed** |
| 10. Track cumulative load? | **RPE × minutes is standard practice** (§8). It names no ratio to act on |

## Where the report needs care

- **Nearly everything is borrowed.** No training or prevention trial in ultimate was found (Caveats).
- **Beginner sprint effort conflicts with itself.** It prescribes 90–95%, inside the 70–95% zone it says to avoid (§2).
- **Top-speed volume conflicts with itself.** It aims for 10–15 near-maximal sprints a week, but cites a study where 7–8 weakened hamstrings (§2).
- **Check-in timing conflicts with itself.** Act on several days' pattern, but also on a single low item that day (§8 [C]).
- **Jump volume varies.** Its beginner tier is 40–80 contacts a session; the protocol it cites starts at 25–50 (§3).
- **Beginner doses are mostly synthesis.** Most numbers for new players are the report's own reading, not trial results.
- **Women's evidence is stronger for landing work.** The report's best ACL evidence comes from women's teams (§3, Caveats), so the case for changes 1 and 2 is strongest there.

## Decisions needed

1. **Does the watch score stop driving the plan?** I recommend yes. It changes vision.md and our tier B rating.
2. **What replaces 1.5× bodyweight?** I recommend trained weeks and clean landings, with strength shown as advice.
3. **Do we adopt the Yo-Yo test?** It is the best-supported test, but asks more of a player than a shuttle run.
4. **Does Green split into Prevention and Recovery?** I recommend yes, or at least a new name.
5. **How do we define the season?** I recommend asking for season dates over guessing from practices.

## How it was measured

I ran the app's own modules through `tests/load-app.js`, starting Monday 2 March 2026. The scripts were temporary and are not in the repository.

- **Normal weeks:** 10 empty weeks in Foundation, 6 in Advanced, 6 in forced pre-season, and 52 for exercise rotation.
- **Season patterns:** practices on Tuesday and Thursday (Medium), alone, with a Sunday game (High), and with tournaments every one, two or three weeks. Tapers of 3, 7 and 14 days before one event.
- **Schedules:** 256 combinations of games on four days, for three weeks in each season phase. 64 combinations on three days for the day-before checks.
- **Time away:** 1 to 9 weeks.
- **Foot contacts:** counted from each exercise's listed sets and reps, both legs. Sprints, cuts and skill jumps are not included.

These describe the schedules tested, not every possible one. Results also depend on dates, because exercises rotate by calendar week.
