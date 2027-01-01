# Phase 4, PR 21: You

[Build order](../roadmap.md#phase-4-build-order), PR 21. **Sign-off.** Redraws the pages behind the list in *You*. The list itself was approved in PR 10, and the exercise library and the guide are PR 22. No training rule changes, so no research section applies.

## Brief

- **Job:** What is this set to, and how do I change it? One page, one setting. A tap on a choice is the next action, and only the pages that do something have a main button: *Add season*, *Start barbell lifts*, *Sign in with Google*, *Download backup*, *Save limits*.
- **Match:** `docs/design/approved/you-sound.png` for a page, `you-list.png` for the list, `progress-stage.png` for the two pages with a path, and `limits-later.png` for the limits. [Screen map, You](../specs/screen-map.md#you).
- **Real content:** Competitive with a full gym, one season from March to October, two limits. The longest: a goal that changes next Monday, two seasons each moved by an event, a phase set by hand, four limits with a skipped exercise and every area's list, a long email address. The emptiest: a new player.
- **States to screenshot:** goal (each, changing, moving up), equipment (gym, none), season (none, one, two, set by hand, easy weeks), rest day, lifting steps (first lifts, agreed and waiting, learning, on barbells, no gym), point length, body, vibration, account (this device only, signed out, synced, offline, error, deleting), backup (never, with a pre-sync copy), limits (none, set, from the check-in). At 390 and 320 px, both themes.
- **Parts used:** `.page-lead` with its info button, `.choices`, `.field`, `.row`, `.list`, the path's stops, `remark`, `caution`, `openSheet`'s look for the limits. New: nothing but the smaller segments of the limits, which move from the old styles to the system.
- **Motion and haptics:** the chosen answer moves to the new one at once, and what follows from it opens or closes (`watch`). A season that is added or removed opens or closes its row. Reduce-motion: all of it is just there.
- **Must not change:** saved data, every rule about when a change starts, the words of every safety note, the ids that the check-in and the workout use to open the limits, and the questions before something that can't simply be taken back.
- **Done when:** the tests below, `check:screens` in both themes and `check:motion` pass, and every part of the old pages is in the table below.

**The owner's feedback** names no point for this pull request, but the ones for every screen apply: what to do shows and why is a tap away (4), one structure for rows (14, 15), one main button at most (16), no grey line that isn't clear (32).

## What changes for the player

| Page | Now | New |
|---|---|---|
| **Training goal** | Three grey paragraphs and a dropdown | The three goals, each with what a week holds, and a tap chooses. When a change starts, or what the next step up waits for, is a line under them. Light's "no hucks or pulls, so build those up at practice" stays in sight, and so does what every goal keeps, because that is injury prevention |
| **Equipment** | The same | The same as the goal |
| **Season** | One card with everything in it | This week's phase, large, with why. **The year ahead** along the flight path: each phase to come and the day it starts. A phase starts on a Monday, but a season is shown with its own dates, as an event moves them, and smaller weeks around an event are never called a season. Your seasons, a row each, with a way to remove it. *Add season* with its two dates. Easy weeks: add one or take one back, with the warning beside the button when another would run into the next season. *Set it yourself* at the bottom |
| **Rest day** | A paragraph and a dropdown | Eight choices, *Auto* and the seven days |
| **Injuries and limits** | A page whose only button opens the editor | The row opens the editor at once. It is redrawn: what to do in one line, one row per area with its three levels, and a line above *Save limits* that counts what is left out and what is lighter as you tap. The names are a tap away. What *Easier* and *Skip* do, what each area covers, *Clear all* and how to skip one exercise stay. Opened after a workout, the advice about pain and a knock to the head comes first and stays in sight |
| **Lifting steps** | A paragraph | The steps along the path: first lifts with how many of the 8 sessions are done, learning the barbell lifts, the 4-week wave. One says where you are. The condition, 8 sessions with clean reps, is in sight, and the count stops at 8 |
| **Point length, Bodyweight and height** | Grey cards | One line and the steppers |
| **Vibration** | A grey card | The same as *Rest alert* |
| **Sync and backup** | One card with account, backup and deletion | Two pages. **Account and sync:** whether you are synced, and one main button at most: *Sign in with Google*, or *Finish deleting* when that was interrupted. Deleting is at the bottom, with *Back up first* beside it. It isn't offered while a deletion is under way, or to someone signed out of an account that still has their data. **Backup:** when the last one was, *Download backup*, and *Restore from file*. It says that the account has a copy only while everything is synced |

**One question style.** The barbell question still used the browser's own pop-up. It gets the app's. The questions before changing goal, equipment or season stay, with the same words: they say what happens and when.

**Not here,** and recorded in the roadmap: *Name* comes with setup (PR 23), *Theme* with both themes (PR 25), the library and guide are PR 22.

## Where the old parts go

| Old | New |
|---|---|
| "How much training each week holds. It never changes which exercises you are ready for" | Goal: in sight. "Every goal keeps your warm-ups, landings, Nordics and Copenhagens": in sight, as it is what prevents injuries |
| What each goal has in-season, and when Light and Regular add or drop conditioning | Info button, in full, and the question before a change |
| "Plans and swaps use only what you have. Landings, Nordics, Copenhagens and throwing stay" and the sprints | Equipment: info button. The first sentence in sight |
| "You can still build muscle…" without a gym | In sight under the choices when it applies |
| How seasons work (8 weeks, two easy weeks, events within 3 weeks) | Info button, and shown by the path |
| A season moved by an event | In its row |
| What the phase means and its numbers next to a normal week | Info button, as plain text: that sheet takes no icons. Post-season has no numbers, because its days come from a list of their own |
| "Auto uses your dates and events…" | Beside the choices |
| What a rest day is, and that games come first | In sight: games come first. The rest: info button |
| The list of limits, and since when | The editor itself: what hurts and since when are at its top |
| Names of everything left out and lighter | Behind a tap, under the counts |
| "No lifting is planned while this is set" | In sight |
| Sentences about barbells waiting, no gym, a limit or a break | Lifting steps, in sight, same words |
| What syncing does, privacy link | Account: one line in sight, with the link; the rest behind the info button |
| Every status sentence and recovery button | Account, same words |
| "The file holds your training history and check-ins, so keep it private" | Backup: in sight |

## How

| File | Change |
|---|---|
| `js/ui/you.js` | The pages' table gets `backup`, and `limits` opens the editor in place of a page. The rest day, point length and body pages |
| `js/ui/why.js` | `leadHtml` moves here from `progress-pages.js`, for both |
| `js/ui/training-goal.js`, `equipment.js`, `lifting.js`, `haptics.js` | Redrawn |
| `js/ui/season.js` | Redrawn. `seasonsAhead` reads `seasonNow` for each Monday of the next 52 weeks and joins the weeks of one phase. It reads only, so it can't hold a week or note one |
| `js/ui/limits.js` | The editor's look. What it saves and how it is opened don't change |
| `js/ui/sync-card.js` | Split into the two pages |
| `js/app.js`, `js/storage/account.js`, `local.js` | The backup reminder and two messages name the new pages |
| `breakside.html`, `css/system.css` | The old styles go |
| `privacy.html`, README, guide, screen map | New names and places. The privacy page's facts don't change |

**Saved data:** nothing new.

## Tests

- **New, `tests/you.test.js`:** each goal and kind of equipment is a choice, and Light's throwing line and the no-gym line are in sight. The year ahead for no season, one, two close together, by hand, in easy weeks; and drawing it writes nothing. The rest day's choices save the same values as before. Every status of the account page has at most one main button. Backup isn't on the account page and deleting isn't on the backup page.
- **In `tests/you.test.js` too:** the advice about pain in the limits opened after a workout, the line that no lifting or speed work is planned, the easy-week warning, and when deleting isn't offered.
- **Changed:** `tabs` (ids of dropdowns that are gone, limits without a page, backup's own page), `design` (fewer old styles), `privacy` (the page's words name *Account and sync* and *Backup*), and the Firebase test, which opens *Backup* to restore a file. `tools/check-motion.mjs` opens the limits from the list, and has checks for the new pages.
- **Ids that stay,** because other code and tests use them: `hp-limits-*`, `hp-lim-effect`, `hp-sync-*`, `hp-delete-*`, `hp-export`, `hp-import-*`, `hp-stash-dl`, `data-open-limits`, `data-area`, `data-lv`.
- **Expected not to change:** every planner, scoring, season, goal and equipment engine test.
- No plan changes, so no before-and-after plans.

## Judgment calls

- **The limits row skips its page.** The page only repeated the value and had a button. The editor already shows what is set.
- **Sync and backup become two pages.** They answer different questions, and together they had up to seven buttons. The header's icon leads to *Account and sync*, and the reminder to back up leads to *Backup*.
- **The path for the season is computed, not saved,** so it always says what the plan will do. It goes one year ahead. Far weeks can still change when events are added, and it follows.
- **Two approved things change:** the *You* list gets *Backup* as a row and *Account and sync* in place of *Sync and backup*, and the limits sheet loses its old look. The sign-off says so.
- **The names open from the count too,** and an area at *Full* has a grey ring, so that the limited ones stand out. Both from the design critic.
- ***Add season* is the main button only until there is a season ahead.** After that the page is for looking, and a second season is rare.
- **Season rows have no weekday** ("Feb 16 – May 10, 2026"): the weekday said nothing and broke the line on small phones.

## The plan's review

A fresh reviewer read this plan before the build and found ten things. All are in it now: the advice about pain in sight, the warning beside *Add an easy week*, real season dates on the path, what *Easier* and *Skip* mean, the barbell condition in sight, the account page's states, no numbers for post-season, the tests and tools that were missing, and what each goal keeps in sight.
