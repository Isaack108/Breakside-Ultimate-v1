# Phase 4, PR 23: setup

[Build order](../roadmap.md#phase-4-build-order), PR 23. **Sign-off.** The questions a new player answers before the first workout, and the few that a player already using the app still has to. No training rule changes, so no research section applies.

## Brief

- **Job:** What does Breakside need to know to plan for me? One question a screen. The next action is to tap an answer.
- **Match:** `docs/design/approved/you-goal.png` for a question, the header of `player-lift.png` for the path, `plan-week.png` for the week at the end. [Screen map, Setup](../specs/screen-map.md#setup).
- **Real content:** two practices and a Sunday game, Regular, full gym, a season from March to May, Garmin. The longest: a 30-letter name, all seven days chosen. The emptiest: every question skipped, on a day that ends up a rest day.
- **States to screenshot:** welcome (plain, offline or not available, checking an account, signed in with nothing in it), age, not for under 18s (new, and with data), name (empty, filled), goal, equipment, your week (none, three days, all seven), season (empty, a problem), watch, ready (training day, rest day, with limits). For someone who already trains: the first question, goal.
- **Parts used:** the player's path header, `.title-m`, `.page-lead`, `.choices`, `.field`, `.pair`, `.stops.week`, `.dock`, `remark`. New: only the welcome page's layout, because nothing else opens the app.
- **Motion and haptics:** the question slides out as the next one slides in, and back the other way. The header stays put, and the disc flies on to the next stop: it says how far along you are. A chosen day opens its questions under the seven. Taps buzz like everywhere else. Reduce-motion: each screen is just there.
- **Must not change:** what someone who already trains has saved, the questions asked before a goal or equipment change, when such a change starts, past scores, exercise ids and order, Today and every other screen.
- **Done when:** the tests below, `check:screens` in both themes, `check:motion`, the sync tests and the built app pass; the whole path takes under 3 minutes; and data saved by this version opens in the one before it.

**The owner's feedback, point 6:** "'When is your season?' is a one-line prompt. Setup asks it properly." Setup asks it on a screen of its own, with its two dates and *Not sure*. Today's line stays only for later: when a season is over, or 8 weeks after *Not sure*.

## What changes for the player

### New to the app

| Screen | What it asks | Moves on with | If skipped |
|---|---|---|---|
| **Welcome** | Nothing: "Train for ultimate, planned around your games." | *Get started*. Quieter: *I already have an account* and *Restore from file* | |
| **Age** | Are you 18 or older? | A tap | Can't be. *No* explains, and stops. Nothing is saved |
| **Name** | What should we call you? | *Continue*. The button says *Skip* while the box is empty | No name |
| **Goal** | How much do you want to train? | A tap | *Not sure* gives Regular, and says so |
| **Equipment** | What can you train with? | A tap | Can't be |
| **Your week** | Which days do you play? Then practice or game, and how hard | *Continue*, or *No fixed days* while none is chosen | No games or practices |
| **Season** | When is your season? First and last day | *Continue* | *Not sure*: the plan goes by events, and Today asks again in 8 weeks, as now |
| **Watch** | Do you train with a watch? | A tap | *No watch* is an answer, so there is nothing to skip |
| **Ready** | "Your week is set": the next seven days | *See today*, or *See your first session* on a day without training | |

*Something hurts right now?* is under the button on *Ready*, and opens the injury limits. The week is drawn again once they are saved.

- **Every answer is kept at once.** Closing the app and opening it again comes back to the same question, and Back still goes to the one before.
- **Going back shows the answer given,** and a new one replaces it.
- **Your week fills today and the next 8 weeks** after this one. The screen says so, and that any day can change in Plan. A longer stretch would fill weeks nobody has thought about.
- **The days shown at the end start with today,** not Monday: on a Friday most of this week is over.
- **The path counts the seven questions.** Welcome and Ready aren't questions.

### Already training with the app

They are asked once, the next time they open it, and only what is missing:

- **18 or older,** always, and **name,** always.
- **Goal** if they never chose one. Theirs is shown as chosen, and tapping it changes nothing.
- **Equipment** if they never said. The same.
- **Your week** if they never set a game, a practice or an event.
- **Season** if Today would ask now.
- **Watch** if it isn't set.

There is no Welcome and no Ready. The first question says "Breakside now asks a few things once. Your training and your history stay as they are." Another goal or another equipment still asks first, with the same words and the same starting day, because it changes a plan in use. A season shows what it does first, as it does now.

**Who counts as already training:** someone with a tick, a check-in, a logged lift, a test, an activity, an event, a scored day, or a game or practice in Plan before the age was answered here. Settings alone don't count, and nor do games from a setup that was left halfway, on this device or another.

**If they answer *No* to 18:** the app stops for them as well. So that nobody is locked out of their own data, that page then also has *Download backup* and *Delete this device's data*. With an account, it has the whole account card from *You* instead of the second: sign out, delete the account, finish deleting it. That goes for a new player who has just signed in too. Nobody under 18 is invited to sign in.

### In *You*

*Name* is the first row of *About you*. Its first letter is in the circle at the top right, before the one from a Google account. Emptying the box removes it.

## Rules

- **Nothing is scored before setup is done,** in the scoring itself and not only when the app opens, because opening a week scores it too. A new player who stops halfway and comes back on Thursday has missed nothing. Leaving *Ready* sets the day training counts from: `foundationStart`, `plansSince` and the key `progressionStart`. Someone already training is scored as always, and their dates never move.
- **Practices never decide a new player's season.** `seasonsSince` is the Monday before, so the weeks go by the dates they gave, from the first one on.
- **What was tried and taken back leaves no trace** for a new player: one goal from this Monday with no steps to climb, no time "without a gym", and no season that held this week. Otherwise a wrong tap the day before would cost them weeks of building up.
- **The dates move only when `historyMode()` is `save`,** like everything the app works out by itself. Until then the device remembers the day, and days before it aren't scored. An account that turns out to have training from before that day keeps its own dates.
- **Setup is done only when the player leaves it,** and never without the answer about 18.
- **Linking an account halfway starts the questions again,** because its settings have replaced the answers.
- **Setup never starts while the app is open.** Restoring an old backup or linking an old account asks the next time it opens.
- **An account can end it.** When data arrives from an account that has been through setup, setup closes. When the account has training but no setup, it goes on as for someone already training. An empty account changes nothing.
- **Setup never waits for the network.** *Get started* works while an account is being checked.
- **No Plan, You or Progress until it is done.** The bar and the header are hidden. Opened from the history or a link, those pages lead back to setup.

## Saved data

| Setting | What | Where |
|---|---|---|
| `settings.adult` | `true`, once confirmed | `settings2`, an entry of its own in the cloud |
| `settings.name` | The name, up to 30 letters | The same |
| `settings.setupDone` | The day setup was finished | The same |
| `_setup` | Which questions this device asks, where it is, the week as tapped, the season added | This device only. Emptied when setup is done |
| `_newFrom` | The day setup was done, until the server has confirmed there is no training | The same |

The version before ignores all five and keeps the first three when it saves. A player it has shown nothing to changes nothing: every other answer is saved as the settings already save it. `firestore.rules` doesn't change. `privacy.html` names the name, the age answer and the day, and gets a new date.

## How

| File | Change |
|---|---|
| `js/engine/setup.js` (new) | Who is asked what (`alreadyTrains`, `stepsFor`), the first day (`tidyAnswers`, `finishSetup`, `settleStart`), the name and the age |
| `js/storage/state.js`, `js/engine/scoring.js`, `goals.js`, `season.js` | `scoresFrom`: the first day that may be scored. A goal picked in setup counts this week even while an account loads. `seasonMissing`, which doesn't wait for an account |
| `js/storage/sync.js`, `account.js` | Games and practices alone no longer make a first sign-in ask which copy to keep. One message that named a button on *You* |
| `js/ui/setup.js` (new) | The screens, where the player is, what is kept between openings |
| `js/ui/panels.js` | Setup lies where the tabs do until it is done. Each question is an entry in the history: `openStep`, and `clearPlace` |
| `js/app.js` | Starts setup before anything is drawn or scored, skips scoring for a new player, and looks again when data arrives |
| `js/ui/edit-week.js` | `fillWeeks`, from what *Repeat this week* does |
| `js/ui/day-state.js`, `week.js`, `training-goal.js`, `equipment.js`, `season.js`, `watch-names.js` | What they draw and ask becomes usable from setup. Their own pages stay as they are |
| `js/ui/you.js`, `sync-card.js` | The *Name* page, and its letter in the circle |
| `breakside.html`, `css/system.css`, `sw.js` | The screen, its few styles, the two files |
| `privacy.html`, README, guide, CLAUDE.md, roadmap, decisions, screen map | What is above |

## Tests

**New, `tests/setup.test.js`:** who is asked what, for new players and nine kinds of existing ones; each answer and each skip saves what it should and nothing else; *No* saves nothing; the week reaches exactly the days it says, skips days before today, and a second answer replaces the first; a wrong goal, equipment or season taken back leaves no trace; nothing is scored halfway, and the dates move on *Ready* but never for someone who trains or while history loads; closing and opening at every question; data arriving from an account; names with markup, spaces and 30 letters.

**New, sync:** signing in from Welcome on an empty phone ends setup when the account has been through it, and asks only what is missing when it hasn't. Signing in after *Your week* doesn't ask which copy to keep. An empty account changes nothing, and gets the answers at the end.

**By hand:** data from a finished setup opened in the version before, trained in, and opened again here.

**Changed:** the tools that open the app (`tests/load-app.js`, the screen, motion and sync checks) start with setup done, because each of them would land in it. `tabs`, `you`, `privacy`, `design` and `finish` list the new page, row, settings and styles.

**Expected unchanged:** every planning, scoring and season test. If one changes, something is wrong.

## Left for later

- **When the 8 weeks run out, nothing says so.** The plan then has no games. It goes in the roadmap as an open question, because *Repeat this week* has had the same gap since PR 16.
- Today's welcome line and the loading screen are PR 24. The theme choice is PR 25.

## The plan's review

A fresh reviewer checked the first version. It confirmed what the version before keeps, that filling weeks the way *Repeat this week* does is safe, and the scope. What it found, and what changed above:

| | Found | Now |
|---|---|---|
| Must | Opening a week scores its past days, so skipping the scoring when the app opens wasn't enough | The scoring itself refuses days before the first one |
| Must | Finishing while an account still loads would have lost the first day, and scored the days before it later | The device remembers the day until the server has answered |
| Must | Games tapped in setup counted as training on this device, so signing in would have asked which copy to keep, and could have replaced years of history | They don't count by themselves |
| Must | *No* to 18 could leave someone with an account and no way to sign out or delete it | That page has the account card |
| Should | Which keys go when a wrong answer is taken back wasn't said | They are in `tidyAnswers`, with a test against a setup without the wrong answers |
| Should | A setup left halfway on one device looked like someone already training on a second | Games count only if the age wasn't answered |
| Should | The season question never shows while an account loads | It has a check of its own, and the questions to come are worked out again when data arrives |
| Should | Setup marked done on reaching *Ready*; linking an account halfway; done without the age | Done on leaving, starts again, never |
| Should | Someone who trains but never set a game wasn't asked when they play | They are |
| Should | *Not sure* on the goal would have changed the goal of someone who has one | It isn't shown to them |
| Should | The backup reminder could open over setup; practices could have made a first week in-season | Neither |


## The change's review

A fresh reviewer checked the finished change and ran it. Two things affected players, both signed in on a device that was behind the server:

- **Games from another device could be cleared** by *No fixed days*, or by going back to *Your week*. Setup now clears only what it filled in itself, and drops the question when games arrive while it is open.
- **Opening a setup left at *Ready* saved over the account's goal and equipment.** Nothing is put right now until the server has confirmed that the account is empty.

Also fixed: *No* after a *Yes* takes the answer and the name back, Welcome has *Restore from file*, filling the week stops if data from an account comes in between, and someone with only a schedule entered before there was a setup is still asked which copy to keep.

**Worth knowing:** a new player who starts with two practices and a game in their first week, before a season, now gets an off-season week. Before, the practices made it in-season.

The design critic saw full-page pictures, so it missed that the buttons stay at the bottom of the screen. From its list: a smaller title on Welcome, *Not sure?* at the bottom, and the week now says that a light practice is called a pickup day.

## The owner's sign-off

Approved on 2027-01-01, after one fix. On an iPhone the two season dates overlapped and ran off the screen, as they did in *Season*, events and activities. Safari adds a date box's padding to its full width when the box keeps the built-in style, so `.input[type="date"]` no longer has it. Chromium doesn't do this, so `npm run check:screens` now imitates it on every screen with a date box.
