# Phase 4, PR 16: Week and day pages

[Build order](../roadmap.md#phase-4-build-order), PR 16. **Sign-off:** auto-merge stays off and the owner looks first.

## Brief

- **Job:** the week answers "What is my week, and why?" The one next action is *Edit games and practices*. A day page answers "What is that day?"
- **Match:** the parts list of [Today](../design/approved/today-limits.png) for the week's days, and [another day](../design/approved/today-another-day.png) for the day page. Screen map: [Plan](../specs/screen-map.md#plan).
- **Real content:** a week with a practice, a game and a rest day; a week with a two-day tournament, its taper and recovery; a week after the season; a finished week with done, partly done, missed and played days; the longest names, "Speed and strength" and "Wednesday 25", at 320 px.
- **States to screenshot:** this week, next week, last week, limits, ill today, a lighter week, a tournament week, the reasons sheet, the menu and its confirmation, the edit page, a later day, a past day, today's page, and the month as it was. 390 and 320 px, both themes.
- **Parts used:** `.day-title`, `daySizeHtml`, the status card, `.stops`, the number column, `.dock`, the reasons sheet, `.choices`, *Undo*. New: a pager (two arrows and what is open), a tally of pillars, and the "dots" icon for the menu.
- **Motion and haptics:** another week or day slides the way it goes. A day page slides in from the right and Back slides it out. After a change, titles and numbers change in place, as on Today. All at once with reduce-motion on. No new buzz.
- **Must not change:** plans, scores, saved data, safety wording, when a check-in opens, ticking a past day late, today's advice for someone ill or hurt being in sight in Plan.
- **Done when:** the checks under [Tests](#tests) pass.

### The owner's points

| Point | Answer |
|---|---|
| **9.** The same compact injury line, and a small icon on the days it affects | The status card, with its *Injury* row, is on the week. A bandage is beside the name of every day the limits count for |
| **10.** Hide pillars with nothing planned | The tally has only pillars with work in that week |
| **11.** The season paragraph is one line | "Full week" and one short sentence. The info button opens the season, the reasons and the rest days |
| **12.** Fewer chips on each day | None. A day has its date, its name, one short state at most, and its minutes |
| **13.** *Go to today* must never cover content | The floating button is gone. The whole week is a short list, so today is in sight. From another week, a *This week* link is beside the dates |
| **2, 14, 15, 16, 20–22** | Day navigation is only here. Every row has the same structure, with numbers in one column. One main button. The status card is the same as Today's |

## What changes for the player

**Week**

1. Two arrows and the dates at the top, then the name in Today's big type: *This week*, *Next week*, *Last week*, *In 3 weeks*, *3 weeks ago*.
2. One line says how the week is, one sentence says why, and the info button has everything the old paragraph and banners said.
3. Seven days along the flight path, in the look of Today's parts. The circle has the day's main pillar, or its practice, game, rest or day off, and a check once it is done. Minutes are in the number column, or "3 of 8 done" once something is ticked. A practice or game day has "+25 min", because the session comes on top.
4. What to do about the week, such as "Add nothing", stays in sight under the reason.
5. A tap on a day opens its page. The exercise lists inside the week are gone, and so are the check-in and kind-of-day buttons on each day: both are in the day page's card.
6. Safety stays in sight above the days: advice for someone ill, hurt or who stopped, also from time away; a practice's cautions; what has to wait; the advice after several low weeks. For someone ill or hurt, today has no minutes and the next day with work says "Only if you are better", in the week and on its page. A practice on an Easy day has no intensity or minutes.
7. *Edit games and practices* is the main button. The dots open a menu with *Clear this week's ticks*, which says what goes before it does it.

**Day page**

1. The same page as Today, for any day: its date, arrows to the day before and after, and Back. Today's own page also has its main button.
2. The Today tab is always today. Its date line and *Back to today* are gone.
3. Back goes to the week the open day is in.
4. The *Injury* row is on later days too, because the limits count there.

**Edit games and practices** (a page)

1. Each day has *Training*, *Practice*, *Game* and *Day off*, then how hard, saved with each tap.
2. *Copy last week* is new. The presets say what they set, such as *Practice Tuesday, game Sunday*. *Next 4 weeks* and *Next 8 weeks* stay.
3. *Clear them all*, the presets and *Copy last week* offer *Undo* for the whole week, all of it or nothing, instead of a question before. They skip days that are over and a workout that has begun.

**Month** stays as it is until PR 17. *Open this day* opens the day page. Its kind-of-day buttons look a little different, because they share the edit page's (`day-state.js`).

**One state for each day,** the first that applies: only if you are better, stopped, the result of a past day, done, then what a check-in made of it. A game or practice has its intensity before that. The week's card has *Conditioning* and *Injury* only, and *Injury* not in a week that is over.

## Choices to record

- **A bandage is on every day from today on that has work, while limits are set.** The plan is made around the limits, so what they took out can't be counted per day. It means the same as "Within your limits" on the day's page.
- **Today opens as a page from the week, not as the tab.** A tap on any of the seven days does the same, and Back returns to the week.
- **A page opened for today goes on being today's after midnight** and after a reload. One opened for any other day stays that day.
- **Today's page in Plan keeps its check-in and *Change today* once the workout is done.** The Today tab drops both, and the old week was where to put something right.
- **The tally stays,** as the one sign of progress. The ring and "0 of 59 exercises" are gone.
- **Swiping between days is left out.** From the edge it is the phone's Back.
- **Copy last week** writes only from today on, keeps days off and tournaments, and asks *Add* or *Replace* only when this week already has other games.

## Build

- `js/ui/week.js`: the week. `js/ui/week-words.js` (new): the week's name, line and reasons, and a day's row in words. `js/ui/edit-week.js` (new): the edit page and the menu.
- `js/ui/today.js`: draws today on the tab and any day on the page. `js/ui/panels.js`: the pages `date` and `edit-week`, which remember their date, also in the browser's history.
- `js/ui/workout-rows.js`: the old list, its chips, note and summary go, because nothing shows them. Tests that read them read today's list and sheets instead.
- `js/ui/day-state.js`: its controls use the design system's `.choices`, in the month too. `view.js` loses what only the old week used.
- `breakside.html`: the old week's markup and styles go. Lower counts in `tests/design.test.js`.
- `tools/vendor-icons.mjs`: one icon.
- No saved data, setting or address changes: nothing for `privacy.html` or `firestore.rules`. Which page is open is kept in the browser's history, as now.

**Research sections:** none. No training rule, dose or plan changes.

## Plan review

A fresh subagent found 18 things. All that affect players are in the text above:

- **Safety:** a practice's cautions, advice from time away and after *Stop for today*, "Only if you are better" on the day's page too, and instructions out of the info button.
- **Data:** presets, *Clear* and *Copy last week* skip days that are over or begun, *Undo* is for the whole week, and clearing ticks says that swaps go and that a past result can change.
- **Pages:** today's page moves on at midnight, paging replaces the page in the history, and only one screen holds the day's parts, so no id is there twice.
- **Scope and docs:** the month's buttons, the week's card rows, and old Plan words in the guide and in Progress.
- **For the owner to see:** the bandage doesn't single out days, because the plan is made around the limits. It is in the sign-off pack.

## Tests

**Expected to change:** every test that reads the old list (`exerciseRowsHtml`, `dayChipsHtml`, `dayNoteText`, `daySummaryText`), `today.test.js` and `midnight.test.js` (the Today tab is always today), `player-sets.test.js` (the week no longer draws exercises), `tabs.test.js`, `design.test.js`, and the Plan entries in both `tools/check-*.mjs`. A rule the old list was the only one to show must be shown by the new screens: any that isn't is a finding, not a test to drop.

**New, `tests/plan-week.test.js`:** the week's line and reasons for each kind of week, and that none of the old banners' facts is lost; a row for each kind of day, past, today and later; no row for a pillar without work; the bandage only from today on; advice for someone ill or hurt; *Copy last week*, presets and *Clear*, each with *Undo*; clearing ticks.

**In a browser:** paging over a week's end, Back, Forward and reload on a day page, the player opened from today's page, midnight with a page open, focus, reduce-motion.

**No plan or score changes** are expected, so the plan comparisons aren't run.

## Design critic

Ran once, on six pictures. "Matches the target: nearly." What came of it:

| Finding | Result |
|---|---|
| **Must fix:** someone ill reads about missed sessions before the advice | The advice is right under the title, and "Tick it late" hides |
| **Must fix:** today says "Easy day" while the advice says no training | Today is "Rest first" with the rest icon |
| **Must fix:** instructions show in weeks they don't apply to | "Shorten practice" needs a practice ahead, and "Tick it late" a day missed that week. Otherwise it is with the reasons |
| The tally reads like a code | It has the words "Exercises done". The pillar names stay for screen readers only, because with them it takes three lines |
| Today is hard to find | Its name is larger |
| A solid path past days nobody trained on | Only past days that were done, played, off or planned rest are solid |
| Ragged buttons, with *Clear them all* among them | Equal widths, with *Clear them all* apart as a link |
| *Edit games and practices* is the first thing seen | **Not changed.** The screen map makes it the main button, and each screen has one, in teal |

## Change review

A fresh reviewer found eleven things and no lost data. All are fixed, each with a test unless it says otherwise.

| Finding | Result |
|---|---|
| Someone back from time away reads "Full week. Nothing is left out." | "Easing back in", with the share of the sets, that hard work waits, and to tick what they do. A week with a low check-in doesn't say it either |
| *Clear them all* could turn a game that was played into a workout, when only its warm-up or effort was logged. Repeating a week could change today | Both count as begun, and repeating starts tomorrow |
| "Only if you are better" and "Stopped" were cut off in a tournament of several days, and missing in the next week for someone ill on a Sunday | They come before the event's name, and next week looks at today |
| "This week is like that already" when a day was only skipped | "Days that are over or begun stay as they are" |
| Closing a reasons sheet in Plan lost the keyboard's place | The week's rows have ids of their own. Checked in the browser |
| Ill and hurt at once showed only one list of advice | Both, each line once |
| The guide still said *Open this day* | "Tap a day in *Plan*" (no test) |
| At midnight on a Sunday an open edit page moved to the next week | An open page keeps its week |
| Tests for notes in the list also accepted them in a sheet | `app.list` in `tests/load-app.js` is only the list. All of them pass with it |
| A tournament added here wasn't in the month's list until a reload | It is redrawn (no test) |
| `turnTo` failed with no page open | It does nothing |

## After the owner's first look

The owner liked the rest and named two things (points 40 and 41 in the [screen map](../specs/screen-map.md#owner-feedback-to-address)).

- **No celebration.** It came on training days in every way to finish. It never came on a practice or game day that said how hard it was with its warm-up unticked: the game had its check, and the day stayed open. Now that day asks "Did you warm up?", and one tap finishes it. The warm-up is still never taken away by the answer.
- **Nor after setting limits and clearing them all the same day** (point 42), which is what the owner had done. The app kept the date a limit was raised, so the day stayed plain. Now it counts only while a limit is left.
- **A played game was hard to take back.** Only *Clear* inside the closed question did it, and *Change today* had gone. Now the circle and the number take it back, and *Change today* stays until the day is done.

## Docs

README, the in-app guide, `docs/decisions.md`, the screen map, the roadmap and `CLAUDE.md`.

## Left for later

The month and events (PR 17), the limits editor (PR 21), swiping between days.
