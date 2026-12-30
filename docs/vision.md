# Breakside v1.0: product vision

## Vision

Breakside tells club and college ultimate players what training to do today, planned around their games and practices. Anyone can open a link, answer a few questions and start their first workout, with no coach, watch or technical setup.

## Who it's for

Adult (18+) club and college players who find Breakside on their own and set it up unaided. v1.0 serves three kinds of player:

| Player | What they need | How v1.0 helps |
|---|---|---|
| **Busy, no coach** | To know what to do on which day | Plans the week around games and practices |
| **New to training** | A safe start and clear instructions | Starts in a Foundation tier made safe for beginners, with a how-to for every exercise |
| **Serious competitor** | To arrive fresh for big events and see progress | Tapers before tournaments, advanced tier, progress view |

No one group has priority. When features compete, choose the one that most improves the daily action below.

## The one daily action

**Do today's workout.** The player opens Today, sees what to do in order, and ticks it off. On a rest or game day, Today says so instead.

This must work offline, without an account, and without a check-in. If the rest of the app failed, this would still have to work.

## Must-have features

### Already in the app; must keep working

- Weekly planner built around games, practices and tournaments
- Today view with ordered exercises, how-tos, swaps and a rest timer
- Calendar, injury limits, and the Foundation and Advanced tiers

### New or changed for v1.0

1. **Hosted and installable.** One public web address that installs to the home screen and works offline.
2. **First-run setup.** Confirms the player is 18 or older, asks for training goal, schedule, season dates, watch and equipment, and ends on their first workout.
3. **Plans by equipment.** The player picks full gym, dumbbells only or no gym. Plans and swaps use only exercises they can do.
4. **Beginner-safe Foundation tier.** Foundation must be safe for someone new to training.
   - Depth jumps move to the Advanced tier, and Foundation uses lighter lift variations.
   - Phase 1's research and audit will decide the exact exercises.
5. **Watch-aware check-in.** Three taps: open it from its row on Today, then how you feel and how sore you are. It saves by itself once both answers, and any follow-up question, are in. There is an *Undo* and no *Save* button, and the day changes in view.
   - The player picks their watch in first-run setup and can change it in settings: Garmin, WHOOP, Oura, other or none.
   - The optional watch fields use that brand's names. With no watch, there are no watch fields.
   - Soreness of 3 or lower asks one more thing: all over, or one spot? An answer of 1 asks about pain or illness.
   - One optional field takes the watch's own 0–100 score: Body Battery for Garmin, Recovery for WHOOP or Readiness for Oura. Sleep, overnight HRV, resting heart rate and stress are optional too. The app charts them, but they never change the plan.
   - Skipping the check-in gives the full workout.
   - The score field accepts one from any source, so automatic connections can be added later without reworking it.
6. **Optional account and safe sync.** The whole app works without an account. Signing in keeps data the same across devices, with no Firebase setup by the player.
7. **Progress view.** Simple trends for lifts, test results and consistency.
8. **Player data basics.** A plain-language privacy page, data export, and account deletion that also removes the cloud copy.
9. **Redesigned interface.** A new design, not a reskin.
   - A short branded loading screen that never delays today's workout
   - A session player that shows one exercise at a time
   - A personal welcome message, and a clean day view
   - Streaks and a training score
   - Small animations when something is tapped, opened or scrolled, or when a streak grows. They respect the phone's reduce-motion setting.
   - Haptics on ticks and completions where the phone supports them. iPhone web apps can do very little ([details](roadmap.md#haptics)).
   - A redesigned logo and wordmark, kept in one folder so they can be replaced later
10. **Streaks and a training score that reward following the plan.** Rest days, Easy days and work skipped for injury count as following it. Neither may ever push a player to train through pain or illness.
11. **Training goals.** The player chooses how much they want to train. The goal is separate from the Foundation, Build and Advanced stages.
    - **Competitive:** today's full plan.
    - **Regular:** fewer extra sessions a week, for players who want to improve without the full load.
    - **Light:** a beginner-friendly, low-time plan for players who mainly want to stay healthy and play.
    - **The goal changes how much training is planned, never which exercises a player is ready for.** Everyone still starts in Foundation, and stages are earned the same way.
    - **Every goal keeps the prevention core** (practice warm-ups, Nordics, Copenhagens and landing work), and at least one strength session and one speed session a week. Safety rules, such as those for tournaments, injuries and low check-ins, can still remove them.
    - **Trained weeks, streaks and the training score are judged against the chosen plan.** A player following a Light plan is never treated as missing work.
    - First-run setup asks for the goal, and settings can change it.
    - The proposed amounts and open questions are in the [change plan](research/change-plan.md#training-goals).

## Hosting and cost

v1.0 runs on Firebase's free Spark plan, under the owner's account. If a free limit is reached, sync may pause, but today's workout must still work.

## Out of scope for v1.0

- **Automatic watch connections.** First in line after v1.0, starting with the watch the owner wears.
- **Coach and team features:** shared schedules, rosters, dashboards, or seeing teammates' training
- **Native iPhone and Android apps**
- **Payments:** subscriptions, paid tiers or ads. v1.0 is free.
- **Strava sync.** The existing connection and its proxy will be removed.
- **Session length limits**
- **Players under 18**
- **Carrying over data from the current version.** v1.0 is a clean start.

## Release criteria

v1.0 is finished when every must-have works and every check below passes. There is no release date, and nothing is cut to save time. A player trial is not required.

### No lost data

- [ ] Automated tests pass for backup, restore, two-device sync, and a device coming back after weeks unused.
- [ ] A stale device cannot overwrite newer training history in the cloud.
- [ ] Every backup format v1.0 or its README offers restores correctly, or is refused without changing any data.

### Safe plans

Automated tests across many schedules, equipment choices and injury limits confirm that:

- [ ] No max-speed sprints are planned on the day of, or the day before, a Medium-or-harder game or practice.
- [ ] Every week has at least one rest day, unless games or practices fill all seven days.
- [ ] Skipped areas and unavailable equipment never appear in a plan or its swap options.
- [ ] Advanced exercises, including depth jumps, never appear while the player is in the Foundation tier.
- [ ] Foundation contains only exercises that Phase 1's research and audit approved for someone new to training.

### Works on real phones

On one real iPhone and one real Android phone:

- [ ] The app installs from the public address with its own icon.
- [ ] A full workout can be opened, ticked off and kept with no connection.
- [ ] An update arrives without losing data.

### Fast first workout

- [ ] Someone who has never seen Breakside gets from opening the link to their first workout in under 3 minutes, without a guide or help.

### Player data

- [ ] The privacy page is live and matches what the app stores and sends.
- [ ] Export works, and deleting an account removes its cloud data.

## Open questions

- **Which watch connects first?** Garmin access is believed to need partner approval, so confirm that before promising it.
- **Are there enough exercises for players with no gym?** Some strength categories may need new ones.
- **How many players do the Spark plan's limits support?** Check current limits for hosting, storage and daily sync before launch.
