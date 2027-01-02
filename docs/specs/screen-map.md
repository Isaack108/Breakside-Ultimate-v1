# Screen map for v1.0

Every screen in the redesigned app, what is on it and how you move between them. Built from the owner's answers on 2026-12-27 ([owner preferences](../owner-preferences.md#phase-4)). The order it gets built in is in the [roadmap](../roadmap.md#phase-4-build-order).

Training rules don't change here. This page moves and redraws what the planner already decides.

## Owner feedback to address

Given on 2026-12-27, when the owner approved the design system's **colors, type and icons**. The layouts of the old screens were not approved. A pull request named here has to show in its sign-off how it answers the point.

| # | What the owner said | Where it is written in | Pull request |
|---|---|---|---|
| 1 | **"It still feels static."** Motion should make the app feel alive, not just add small touches | [Motion and haptics](#motion-and-haptics) | 4, then every screen |
| 2 | **The top of Today is cluttered:** a sync pill, a browser note, the big day name, Prev and Next, Back to today and a date box, then a plan card with a swap button, a dropdown, the pillar list and a limits link. **The top should show only the day and one obvious next action.** Move day navigation to Plan or a swipe, shrink sync status to a small icon, and move swaps, the kind-of-day control and limits into the change-day sheet | [Today](#today), [Change-day sheet](#change-day-sheet) | 5, 7, 15 and 16 |
| 3 | **Use the pillars' real names everywhere,** such as Speed instead of Red | [Names](#names) | 5 |

Given on 2026-12-30, about Today in PR 13's preview. PR 13 answers 4 to 8. PRs 16, 17 and 23 have to show in their sign-off how they answer theirs.

| # | What the owner said | Pull request |
|---|---|---|
| 4 | **Explanations go behind a tap; instructions stay visible.** "Lighter day" is one line with an info button, and so is "Practice today: throw and walk through only" | 13, then every screen |
| 5 | **The injury card is one line,** "Working around an injury · 5 limits", with *Edit*, and a tap shows the list. Once on Today, not on every screen | 13 |
| 6 | **"When is your season?" is a one-line prompt.** Setup asks it properly | 13, and 23 for setup |
| 7 | **"Workout kept" wasn't clear,** so it is gone from Today. Watch numbers are in the check-in sheet, not in the top row | 13 |
| 8 | **The warning triangle is only for real safety instructions,** so it keeps its meaning | 13, then every screen |
| 9 | **Plan has the same compact injury line,** and a small icon marks the days it affects | 16 and 17 |
| 10 | **Hide pillars with nothing planned,** such as 0/0 | 16 and 17 |
| 11 | **The season paragraph in Plan is one line,** with the details on tap | 16 and 17 |
| 12 | **Fewer chips on each day card** | 16 and 17 |
| 13 | **"Go to today" must never cover content** | 16 and 17 |

Given on 2026-12-30, after trying PR 13 on an iPhone:

| # | What the owner said | Pull request |
|---|---|---|
| 14 | **Every row of exercises has the same structure:** the title, one smaller line below it at the same left edge, and one rule for titles | 13, then every list |
| 15 | **Sets are in a fixed column on the right,** right-aligned, with every number the same size and its unit always in the same place. Long names wrap in their own column | 13, then every list |
| 16 | **One main button per screen, which changes with the state** (start, resume, finish). Everything else is less prominent, and the same size and style | 13, then every screen |
| 17 | **The end of a rest must be unmistakable while the app is open:** sound where possible, a clear change on screen, and vibration where the phone has it | 13 |
| 18 | **Alerts on a locked phone** come with the timer alerts, with their cost said first | [Phase 5](../roadmap.md#timer-alerts-on-a-locked-phone) |
| 19 | **90 seconds of rest for Nordics, 60 for Copenhagens** | 13 |

Given on 2026-12-30, after the second look at PR 13:

| # | What the owner said | Pull request |
|---|---|---|
| 20 | **What is going on with you is one thing,** not a pill, a line and a card. Preferred: one card with uniform rows, like a grouped settings list. For comparison: one summary line that opens one sheet with all of it. Replaces the layout in point 5 | 13 |
| 21 | **The one they pick goes everywhere status rows appear,** including Plan. Replaces the layout in point 9: the small icon that marks affected days stays | 13, 16 and 17 |

Given on 2026-12-30, after the third look at PR 13:

| # | What the owner said | Pull request |
|---|---|---|
| 22 | **They picked the card,** for every screen with status rows | 13, 16 and 17 |
| 23 | **A check-in takes three taps:** the row opens the sheet, and it saves by itself once both answers and any follow-up are in. *Undo*, and no *Save* | 13 |
| 24 | **The rest sound must leave the player's music playing.** That matters more than hearing it on silent, if an iPhone can't do both. It can't | 13 |
| 25 | **Starting a rest makes no sound, and the end mixes with music.** It lowers the music briefly if possible, which an iPhone can't. A setting, *Rest alert*, offers "Mix with my music", the default, or "Always play, even on silent (stops music)". **Point 30 changes the default** | 13 |
| 26 | **The day's level stands beside its length,** as in "About 55 min · Lighter day", and a tap opens the reasons. It follows the check-in and the limits. The card has no "Today" row | 13 |
| 27 | **"Change today" is the card's last row** | 13 |
| 28 | **The check-in sheet has "Injured or hurting? Set limits",** which opens the full editor. The Injury row stays when limits are set | 13 |
| 29 | **Tomorrow shows what kind of day it is at a glance:** its pillar icons, its length and the main one or two things, in the style of Today. **Point 31 takes the things out** | 13 |

Given on 2026-12-31, after the fifth look at PR 13:

| # | What the owner said | Pull request |
|---|---|---|
| 30 | **The rest sound first has to play, also on silent,** the way it did when they heard it. Mixing with music is a setting on top of that, not instead of it. *Test rest sound* plays the alert the way it is set | 13 |
| 31 | **Tomorrow names no exercises.** It keeps the kind of day, the pillar icons and the length | 13 |
| 32 | **The grey line on Today has to be clear at a glance,** or go | 13, then every screen |

Given on 2026-12-31, after hearing the beep on an iPhone, on silent and not, in Safari and as the installed app:

| # | What the owner said | Pull request |
|---|---|---|
| 33 | **The beep should let the player's music come back,** or else there is a setting without a beep and with a clear alert on the screen. An iPhone can't be told to start the music again, so the setting is there | 13 |
| 34 | **The music stops at most about 0.2 seconds before the beep,** not a second | 13 |
| 35 | **Once the workout is done, the check-in and *Change today* go,** and a small way to say that something hurts stays. Problems often show up later, and should still shape tomorrow | 13 |
| 36 | **Finishing the workout gets a celebration across the whole Today screen,** on top of each exercise's own. It fits the app's look: the disc lands, full teal, giant numbers. Short, never blocks a tap, and still with reduce-motion | [14](#finish) |
| 37 | **Every beep pauses the music, also *Mix with my music*.** So that setting is gone, and *No beep* is the one for training with music | 13 |
| 38 | **The beep is louder.** They hoped it would then play over the music, but [no web page's sound does](../decisions.md) on an iPhone | 13 |

Given on 2026-12-31, about PR 14's preview:

| # | What the owner said | Pull request |
|---|---|---|
| 39 | **Confetti after the disc's flight** | 14 |

Given on 2026-12-31, about PR 16's preview:

| # | What the owner said | Pull request |
|---|---|---|
| 40 | **The confetti and the disc don't come any more** after finishing a workout | 16 |
| 41 | **A game that is marked as played has to be easy to take back** | 16 |
| 42 | **After setting an injury and removing every one, the animation still has to play** | 16 |

Given on 2027-01-01, when they approved the loading screen and the welcome line:

| # | What the owner said | Pull request |
|---|---|---|
| 43 | **The grey line under the day's length says only where:** field, gym or both. It said too many things | 24, then every screen |

Given on 2027-01-02, when they approved PR 26:

| # | What the owner said | Pull request |
|---|---|---|
| 44 | **Setup starts with the account:** a button to make one, which saves the training to the cloud, and below it one to save on this device | [27](#setup) |
| 45 | **The very top of *You* warns** that data is only saved on this device, and that an account saves it online | [27](#you) |
| 46 | **The number of weeks on plan catches fire,** in the app's colors, when a streak goes on for 2 weeks, and so on | [27](#streak-and-training-score) |

**No control leaves Today before its new home works.** PR 7 put the old controls behind the one *Change today* line, and PR 15 replaced them with the change-day sheet. PR 16 built the day pages, and PR 17 the month and the event page.

## Rules for every screen

1. **One obvious next action.** Each screen has one main button. Everything else is quieter.
2. **Details open on tap.** Benefits, order notes and "why" text live in the exercise sheet. **What to do stays visible, and why is a tap away,** behind an info button. **Safety text never hides:** a stop sign, a "lighter for your limit" note or a "first one after a break" note is always visible where you do the work. The triangle is only for a safety instruction.
3. **Plain words.** No units, codes or color names, on any screen or in the guide. See [Names](#names).
4. **A few text sizes and one spacing scale,** set once in the design system.
5. **Pillar colors are small accents,** such as a dot or a line, never whole panels.
6. **Motion makes the app feel alive,** and it is short and never blocks a tap. See [Motion and haptics](#motion-and-haptics).
7. **How the player or a day is doing goes in one card of rows,** the status card. Every row is the same height, at least 44 points, with an icon in the same place on the left, a label, a short value and an arrow on the right. A tap opens its sheet. A row shows only when it applies. Safety instructions stay outside the card, in sight. The owner picked this over one summary line.
8. **Everything works offline and signed out.**

## Map

```mermaid
flowchart TD
  L[Loading] --> Q{Set up?}
  Q -- no --> S[Setup: 8 short steps] --> T
  Q -- yes --> T[TODAY]
  T -- Start or Resume --> P[Session player]
  P -- last exercise done --> F[Finish]
  F -- week completed --> K[Streak celebration]
  F --> T
  K --> T
  T -- tap a part --> X[Exercise sheet]
  P -- How to or Swap --> X
  T -- Change today --> C[Change-day sheet]
  T --- PL[PLAN: week or month]
  PL -- tap a day --> D[Day page]
  D -- Change this day --> C
  T --- PR[PROGRESS]
  T -- avatar --> Y[You]
```

- **Bottom bar:** Today, Plan, Progress. It is hidden in setup, the player and the celebration.
- **Your avatar,** at the top right of all three tabs, opens *You*.
- **Sheets** slide up over the screen and close with a swipe down, a tap outside, Escape or the phone's Back.
- **Pages** slide in from the right and have a Back button.

## Loading

- The mark and wordmark on near-black, with one flight path drawn across. On white if the player picked [the light theme](../decisions.md#dark-until-the-player-picks-light-on-each-phone-by-itself).
- It is part of the page itself, so it shows at once, offline too.
- It goes as soon as Today is ready. **There is no minimum time and it never waits for the network.** On a fast phone it may only flash past, so it fades out rather than cutting.
- If the app can't load, this screen says so, with a *Reload* button. If it stops with an error, the existing message takes its place.

[Built in PR 24](../decisions.md#a-loading-screen-that-never-holds-up-the-day-and-a-greeting-that-stays-out-of-the-way).

## Setup

One question per screen, large tap targets, and a progress line drawn as a flight path. Tapping an answer moves on by itself. Back always works, and closing the app keeps the answers so far. The whole path has to fit [3 minutes](../vision.md#fast-first-workout). [Built in PR 23](../decisions.md#setup-asks-one-question-a-screen-and-counts-from-the-day-it-is-done).

| # | Screen | What it asks | If skipped |
|---|---|---|---|
| 1 | **Welcome** | "Train for ultimate, planned around your games." For players 18 and older. *Create an account*, or *Save on this device only*, and small: *I already have an account*, *Restore from file* and what is saved. Once signed in, *Get started* | |
| 2 | **Age** | "Are you 18 or older?" *Yes* or *No* | Can't be skipped. *No* explains kindly that the training is made for adults, and stops. Nothing is saved |
| 3 | **Name** | "What should we call you?" First name or nickname | The app greets without a name |
| 4 | **Goal** | "How much do you want to train?" Competitive, Regular or Light, each with one line on what a week holds | Regular |
| 5 | **Equipment** | Full gym, dumbbells only or no gym | Can't be skipped: one tap, and a wrong guess gives a useless plan |
| 6 | **Your week** | Tap the days you have practice or a game, then how hard each one is | No practices or games |
| 7 | **Season** | Start and end dates, or *Not sure* | Not sure: the plan goes by events, as now |
| 8 | **Watch** | Garmin, WHOOP, Oura, other or none | None |

**Ready** follows: "Your week is set", the week as seven days, and one button, *See today*. Below it, a quieter *Something hurts right now?* opens limits first, so an injured player doesn't start on a full plan.

- **The seven days start today,** with the next ones after it.
- **On a rest day** the button becomes *See your first session* and opens the next training day.
- **People already using the app** are asked only what is missing.
- **The name and the age answer are new saved data,** so they go on the privacy page.

## Today

**The top shows only the day and one obvious next action** ([owner feedback](#owner-feedback-to-address)). So the order below replaces the one in the [direction A mockup](../design/today/a-flight-path.html), which has the welcome line and the check-in above the day. The look still comes from the mockup.

Top to bottom on a training day:

1. **Header:** the mark and your avatar, with sync as a small icon beside it. Tapping the icon opens the sync page in *You*, which says in words where your data is saved. If sync fails, the icon changes shape as well as color.
2. **The day:** its name ("Speed day"), then its length and level ("About 55 min · Lighter day"), with the reasons for the level on a tap, and where.
3. **The main button.** See below.
4. **Welcome line:** one sentence, personal and true, such as "Evening, Sam. Fresh legs, good night to sprint." It is written from the day's plan, never random, and never jokes about pain, illness or injury. [On a day that something has changed it is only the greeting](../decisions.md#a-loading-screen-that-never-holds-up-the-day-and-a-greeting-that-stays-out-of-the-way), and it goes once the day is done.
5. **The status card** ([rule 7](#rules-for-every-screen)): "How do you feel?", then the check-in, what else took work out, "Injury · 2 limits", and always last "Change today". The first opens the check-in sheet. It saves and closes with the last answer, a message offers *Undo*, and the workout changes in view: work that goes slides out. Without a check-in it is the full session.
   - Soreness of 3 or lower asks "All over, or one spot?" An answer of 1 asks about pain or illness. Both come below the first two, in the same sheet.
   - The check-in sheet has the answers, what the day becomes, watch numbers with [that watch's names](../roadmap.md#watch-aware-check-in), a note, *Injured or hurting? Set limits* and *Clear check-in*. Opened again, it stays open and saves each change. With no watch there is only the note.
6. **The parts,** in order, one line each. See [Grouped parts](#grouped-parts).
7. **Change today,** the last row of the status card, opens the [change-day sheet](#change-day-sheet), which holds swaps, the kind of day, limits and time away. None of them has its own control on Today.
8. **Tomorrow:** a small, quiet card with the kind of day, its pillar icons and its length. Your weeks on plan are the last thing on the page.

**Not on Today:** Prev and Next, Back to today, a date box, the browser note, and a list of pillars. Other days are in Plan. Swiping to the next day is allowed as an extra, never as the only way.

**The main button** stays in reach as you scroll: *Start workout*, then *Resume workout*, then none once the day is done. It opens the [player](#session-player) and never ticks anything itself. It goes when nothing is left, and while the player has stopped because something hurts.

**One notice at a time.** Season dates due, a good day to test, ready for barbells, another easy week, and an update being ready share one slot under the status card. The most important shows, the rest wait. **Safety messages are not notices:** low check-ins that suggest seeing a clinician, and limits in force, always show.

### Other kinds of day

| Day | What Today shows | Main button |
|---|---|---|
| **Practice** | *Before practice* (the warm-up), *Practice*, *After practice* (Nordics and Copenhagens), and *Optional recovery*, folded | *Start warm-up*, later *Start after-practice work* |
| **Game** | *Before the game*, *Game*, any work *After the game*, and *Optional recovery* | *Start warm-up*, later *Start after-game work* |
| **Tournament** | The event, day 1 of 2, the first-game warm-up and the shorter one for later games | *Start warm-up* |
| **Rest day** | "Rest is part of your plan" and what is next | None. *Optional recovery* is a quiet link |
| **Day off** | "Day off", with *Undo* | None |
| **Easy or Lighter day** | The smaller session, and one line, "Lighter day", whose info button says what was taken out and why | *Start*. On an Easy day, *Rest today* is offered equally. None for a player who is ill or hurt |
| **Just before a tournament** | "Resting up", "No lifts or hard work" in a note, how many days are left, and a short session | *Start warm-up* |
| **Just after one** | "Rest is part of your plan", what you are recovering from, and what is next | None |
| **All done** | What you did, and tomorrow | None |

A day that is two of these at once takes the first that fits ([plan](../plans/phase-4-today-other-days.md#each-kind-of-day)).

### Grouped parts

The planner still makes one row per exercise, with the same IDs, order and ticks. Only the drawing groups them, by the rule in `js/engine/parts.js` ([decision](../decisions.md#a-day-is-drawn-in-parts-and-its-rows-stay-as-they-were)).

| Part | Holds | On Today | In the player |
|---|---|---|---|
| Its own name, with *After practice* under it before a practice day's lift | Field or gym warm-up | One line, minutes | One page, one tap |
| **Landings** | The 3–5 landing drills | One line: "4 drills" | One page listing every drill and its dose, one tap for all |
| **Before practice / before the game** | Jog, mobility, balance, landings, cuts and build-ups | One line, minutes | One page as a checklist, one tap for all. Parts the team already does can be ticked one by one |
| **After practice**, or **Hamstrings and groin** on other days | Nordics and Copenhagens | One line, shown as part of the plan | One page each: they have sets |
| **Mobility** | Joint mobility on an Easy day, or a training day with a sore spot. It comes first, as the warm-up, when only easy work is left. Part of Recovery on other days | One line | One page, one tap |
| **Ankles**, **Arm care**, **Optional recovery** | Their exercises | One line | One page, one tap |
| **Sprints, cuts, lifts, throws, conditioning** | Each on its own | One line each | One page each |

- **On a tournament day** the first part is *Before your first game*.
- **A group's tick is shown as full only when every drill in it is ticked.** A half-done group shows how many.
- **Skipping or swapping one drill in a group** works from its line in the group page. Limits that remove one drill leave the rest.
- **Prevention parts look exactly as important as the rest:** same size, same order, never labelled optional or extra. Only Recovery is optional.

## Session player

Full screen, one exercise at a time. Big type, readable at arm's length.

1. **Top:** close (✕), and the session as a flight path with the disc where you are. Tapping it opens the full list, to jump, skip or go back.
2. **The exercise:** name, big numbers ("6 × 10 m"), and one short cue.
3. **Safety line,** always visible when there is one: "Stop at any grab or tightness."
4. **For lifts:** target weight and effort in plain words ("Leave 3 or 4 reps in the tank"), last time's numbers, and set markers.
5. **How to** and **Swap,** quiet buttons that open the exercise sheet.
6. **The main button.**

| Kind | Button | What a tap does |
|---|---|---|
| Lifts, sprints and jumps with full rests, Nordics and Copenhagens | *Set done* | Fills one set and starts the rest timer. The last set finishes the exercise |
| Warm-ups, landings, throws, cutting drills, ankles, arm care, conditioning | *Done* | Finishes the whole thing |

- **Rest:** the screen becomes the timer, a disc that drains, with what's next under it. *Skip rest* isn't teal, because there is nothing to do but rest. When it ends the disc is full and says *Go* until the next set is done. It counts from the clock, so it is right after the phone sleeps. On any other screen it is a bar, above Today's main button.
- **After a lift's last set:** the lift is ticked, then weight, reps and effort, filled in from last time. *Save* or *Skip*. One entry per lift, as now.
- **A range,** such as 4–6 sprints, can stop from its low end: then the main button is *Finish exercise*, and *Set 5 done* is a small one.
- **For sets done without the phone,** the whole workout has a button that marks this exercise done.
- **Undo:** after every *Done* until you move on, and any time from the full list. After the last one it is a message on Today.
- **Work that has to be pain-free** asks "Did anything hurt?" after *Done*, before it is ticked ([decision](../decisions.md#the-player-does-the-workout-one-page-at-a-time-and-todays-button-only-opens-it)).
- **Leaving is safe.** ✕ keeps everything, and Today offers *Resume*. Sets done so far stay on this device. An exercise is saved as done only when its last set is.
- **The screen stays on** where the phone allows it (iPhones from iOS 18.4, and Android).
- **Something hurts?** One tap from every page: skip this one today, make it easier with a limit, or stop for today. Stopping for pain is never shown as failing, and there is no celebration after it.

**Practice days:** after the warm-up the player ends with "Have a good practice", and Today offers the after-practice work.

## Finish

Built in PR 14 as the top of Today, not as a page of its own ([why](../decisions.md#a-finished-day-is-the-top-of-today-and-a-practice-ends-with-how-hard-it-was)). On a practice, game or pickup day, answering *How hard was that?* also says that it was played.

- "Speed day done", what you did in big numbers, and *How hard was that?* on a 1–10 scale, skippable. This is today's session effort.
- **The celebration fills the whole Today screen** ([point 36](#owner-feedback-to-address)), in the look of [direction B](../design/today/b-jersey.html): full teal, the disc flying its path and landing, and the number done as large as it goes. It then settles into the teal block that is there now. Under a second, every tap goes through it, and with reduce-motion on it is a still picture. It is on top of each exercise's own tick. Then [confetti](#owner-feedback-to-address) comes out of the disc (point 39).
- **When this session completes the week,** the [streak celebration](#streak-and-training-score) follows.
- **After a session cut short by pain or illness** there is no celebration, only a calm summary and *Set a limit*.

## Exercise sheet

Opens from Today, the player, a day page and the library, where it has no swaps.

- Name, dose, and the how-to steps first. The name and dose stay in sight
- **Swap:** a list of real choices with the dose you would get today, not a drop-down. *Back to planned* undoes it
- What it is for, in one line
- Order and progress notes: "Flying sprints come after 4 trained weeks"
- **This hurts:** skip it from now on, or open limits. It stays in sight at the bottom while the rest scrolls
- The rest timer, for a drill in a group, which has no other place for it

## Change-day sheet

Built in PR 15 ([why](../decisions.md#everything-that-changes-a-day-is-one-sheet)). One sheet replaces the swap button, the kind-of-day menu, and the links for limits and time away. It asks "What's different today?" Each row opens in place, and one answer saves, closes the sheet and can be undone.

- **No gym** or **No field:** the workout changes to fit
- **Something hurts:** the check-in for just today, or limits until it is better
- **Been away, ill or hurt:** the time-away questions
- **Kind of day:** Training, Practice, Game or Day off, and how hard
- **Something else instead:** another kind of work
- **Keep this workout:** one tap
- **Mark all done,** for a day done without the app. Today only

It opens for any day from Plan, showing only what applies to that day.

## Plan

**First read [the owner's points 9 to 13](#owner-feedback-to-address).**

Replaces Week and Calendar. A switch at the top changes between **Week** and **Month**, and the screen remembers which.

- **Week:** seven days, each with its name, minutes and state. Tap one for its **day page**: the same parts as Today, *Change this day* and *Next / previous day*. The main button is *Edit games and practices*. Above the days: how the week is, the exercises done for each pillar, today's safety advice, and the status card. [Built in PR 16](../decisions.md#plans-week-is-a-list-of-days-and-each-day-has-its-page).
- **Month:** a calendar with games, practices and events marked, how finished days went, and the events that are coming up. *Add event* is the main button. Tap a day for its day page, and an event for its own: name, dates, how much it matters, and what the plan does around it. [Built in PR 17](../decisions.md#plans-month-is-a-calendar-to-read-and-each-event-has-its-page).
- **Why this week looks like this:** one plain sentence, such as "Lighter week: half the sets." The full explanation opens on tap.
- *Copy last week*, presets and *Clear games* are in the edit screen. *Clear this week's ticks* moves behind a menu with a confirmation.

## Progress

Simple trends. Numbers count up when the screen opens.

1. **Weeks on plan,** and this week filling in day by day
2. **Training score,** 0–100, and its line over the last 12 weeks
3. **Lifts:** the estimated best for each main lift over time
4. **Tests:** 10 m sprint, broad jump and the landing check, with *Test now*
5. **Your stage:** Foundation, Build or Advanced, and what the next one needs
6. **Check-ins:** the last four weeks, with watch numbers for players who log them
7. **History:** the last four weeks, a row a day, and *Add an activity*

Each but the first opens its own page, and a page without data says what fills it. [Built in PR 20](../decisions.md#progress-is-one-list-and-each-row-opens-its-page).

### Streak and training score

**The streak counts weeks on plan.**

- **A week is on plan** when you did at least 75% of the work it still expected, or missed no more than one training day and did at least one. Both numbers are our judgment.
- **Expected work leaves out** rest days, days off, tournaments with their taper and recovery days, the easy weeks after a season, Easy days, anything a check-in or a limit removed, and days the player was ill, hurt or away once the app knows. The full rules are in [training principles](../training-principles.md#streak-and-training-score).
- **A week with nothing expected,** such as when you are ill, away or at a tournament, holds the streak. It neither grows nor breaks.
- **This week** fills in as you go. A rest day fills in at the end of the day like any other.
- **It never pushes.** No "don't lose your streak", no countdown, no warning, no notice. When a streak ends, the app just shows the new count.
- **It asks before it breaks.** After days with nothing ticked that would end it, it is *On hold*, not 0, until the player says what kept them away.
- **Extra work earns nothing.**
- **The number burns from 2 weeks in a row,** in teal, and higher at 4, 6, 8 and 10. It never goes out for a day that was ill or hurt. [Built in PR 27](../decisions.md#an-account-from-the-start-and-a-streak-that-burns).

**The training score** is the share of expected work you did over the last 4 weeks. Weeks and days that expected nothing don't use them up. It counts the same work a trained week does (lifts, speed and Prevention), so it moves with your stage. It appears after your first full week. Both wait for your history to load, like every other score.

**When a week completes on plan,** a full screen shows the new number in jersey-style type, with the mark and one warm line. It comes after the day's own finish, shows once, and any tap ends it. A day that ends plainly, such as in pain, has none.

## You

Behind the avatar. One list, each row with its current setting. A row opens its page, and *Injuries and limits* opens its sheet. [Built in PR 21](../decisions.md#you-one-page-one-setting-and-the-limits-open-at-once), with *Name* in PR 23 and [*Theme* in PR 25](../decisions.md#dark-until-the-player-picks-light-on-each-phone-by-itself):

**At the very top,** without an account: *Saved on this device only*, what that means, and *Create an account*. It can't be dismissed, and goes by itself. [Built in PR 27](../decisions.md#an-account-from-the-start-and-a-streak-that-burns).

| Group | Rows |
|---|---|
| **Training** | Goal, equipment, season, rest day, limits, lifting steps, point length |
| **About you** | Name, watch, bodyweight and height |
| **App** | Theme (dark, light or same as phone), sounds, haptics |
| **Account and data** | Account and sync (sign in, sync, delete account), backup (download, restore), privacy |
| **Learn** | Exercise library, how Breakside works |

**Exercise library:** a search, and a row for each pillar that opens in place to its exercises. Each one opens [its sheet](#exercise-sheet). **How Breakside works:** a list of topics, each with its own page. [Built in PR 22](../decisions.md#the-library-opens-in-place-and-the-guide-is-a-list-of-topics).

Stage overrides and *Return to Foundation* move to the stage page in Progress, behind a confirmation, as now.

## Every screen

- **Text follows the phone's own size,** up to twice the usual. Where there is too little room, what stood side by side goes one under the other. [Built in PR 26](../decisions.md#text-follows-the-phones-size-and-nothing-is-left-of-the-old-design).
- **A question is a sheet** with its answers as buttons, never a browser box. A swipe, a tap outside, Escape and Back change nothing. A question that needs an answer stays.

## Motion and haptics

**The app should feel alive, not like a page with small effects added** ([owner feedback](#owner-feedback-to-address)). Everything that changes on screen moves from where it was to where it goes, and every tap gets an answer at once. PR 4 has to show this on today's screens, in every row below that they already have, not only on a sample page.

| Moment | What moves |
|---|---|
| Changing tab, day, week or month | The mark slides to the tab, with a quick fade. Pages slide the way you are going, sheets rise |
| Starting a session | The day's title grows into the player |
| Ticking | The mark springs, a line draws through, the next one takes focus |
| Work added, removed or swapped | The list closes up or opens smoothly |
| Rest timer | The disc drains |
| Finishing a day, a new week on plan | The disc flies its path, with bold color and type |
| Progress | Numbers count up, lines draw, and the flame of a streak shoots up once |

- **Most motion takes 150–300 ms.** Only the celebrations are longer, and a tap ends them.
- **A tap during motion always counts.** So the real parts move, not a picture of them: [how it is built](../roadmap.md#motion).
- **No celebration after pain, illness or a sore spot,** while easing back, or on the day a limit is set: one plain line.
- **Reduce-motion on:** no movement anywhere. Screens change at once, numbers show their final value, and the timer still shows its time.
- **Haptics** on ticks, sets and completions where the phone can: [what works where](../roadmap.md#haptics).

## Names

**The names on the right are the only ones a player sees,** in every screen, message and the guide ([owner feedback](#owner-feedback-to-address)). PR 5 changes them everywhere at once, so that two sets of names never show together. The code and saved data keep the names on the left.

| In the code | On screen |
|---|---|
| Red | Speed |
| Orange | Strength |
| Skill | Throwing and skills |
| Blue | Conditioning |
| Prevention | Injury prevention, or the part's own name |
| Recovery | Recovery |
| Units, RPE, CNS, e1RM, deload, taper | "Exercises", "how hard", nothing, "estimated best", "lighter week", "resting up for *event*" |

## Where today's features go

| Now | v1.0 |
|---|---|
| Today | Today, the player, Finish |
| This Week | Plan: week and its edit screen |
| Calendar | Plan: month |
| Athlete: goal, equipment, season, rest day, limits, lifting steps, data and sync | You |
| Athlete: stage, tests, lift log, adherence, check-ins, activity log | Progress |
| Exercises | You: exercise library, and every exercise sheet |
| Guide | You: how Breakside works |
| Date picker and Prev / Next on Today | Plan and its day pages |

## Open questions

- **When the weeks setup filled run out.** It fills 8, and nothing says when they are over ([roadmap](../roadmap.md#first-run-setup)).
- **Logging each set's weight.** The app keeps one entry per lift. That stays for v1.0.
