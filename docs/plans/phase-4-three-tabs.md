# Phase 4, PR 5: three tabs

[Build order](../roadmap.md#phase-4-build-order), PR 5. **Sign-off:** the owner merges it.

## Brief

- **Job:** "Where do I go?" Three places to train from, and everything else behind the avatar. The next action on each old screen stays what it was.
- **Match:** the header and bottom bar of [direction A](../design/today/shots/a-flight-path-full.png), and its plain rows (*Change today*, *Tomorrow*) for the list in *You*. Screen map: [Map](../specs/screen-map.md#map), [You](../specs/screen-map.md#you), [Names](../specs/screen-map.md#names), [where features go](../specs/screen-map.md#where-todays-features-go).
- **Answers the owner's feedback:**
  - **2, the top of Today is cluttered:** the sync pill becomes a small icon, and the browser note and the date pill go. The day's title already has the date, and tapping it now opens the date picker, so the date box goes too. The rest of the top is PR 7's, because no control may leave before its new home works.
  - **3, real names everywhere:** the whole [Names table](../specs/screen-map.md#names), in every screen, message, how-to and the guide.
- **Real content:** a signed-out new player, a player signed in as a long email address, "Throwing and skills" in a chip at 320 px, "Northeast Regional Championships" while resting up for it, limits set, a phone that vibrates and one that doesn't.
- **States to screenshot:** Today, Plan (week and month), Progress, *You*, each page behind it, and the sync icon in each of its four shapes. 390 and 320 px, dark and light.
- **Parts used:** `.choices` for Week and Month, `.row` for *You*, titles, notes and buttons from the design system. New: the bottom bar and its tab, the avatar, the round icon button, and a row you can tap. Today's versions of the first two are old `hp-` parts.
- **Motion and haptics:** the mark slides to the tab with a quick fade, as now. A page slides in from the right, and Back slides it out the same way, so the player feels where they are. Numbers on Progress still run up. No new buzz. With reduce-motion on, screens change at once.
- **Must not change:** plans, scores, saved data and its names, exercise IDs and order, and what any safety note tells a player to do.
- **Done when:** the checks under [Tests](#tests) pass, and every control on today's six tabs is reachable.

## Where everything goes

| Now | New place |
|---|---|
| Today | **Today** |
| This Week, Calendar | **Plan,** with a *Week* and *Month* switch at the top. The phone remembers which |
| Athlete: lift log, tests, stage, check-ins, missed sessions, activity log | **Progress,** in the screen map's order |
| Athlete: goal, equipment, season, rest day, limits, lifting steps, average point length | **You,** *Training* |
| Athlete: bodyweight and height | **You,** *About you* |
| Athlete: vibration on taps | **You,** *App*. Only on phones that can do it, as now |
| Athlete: data, backup and sync. The privacy page | **You,** *Account and data* |
| Exercises, Guide | **You,** *Learn* |

- ***You* is a list, each row with its current setting,** and each opens a page with today's card on it. PR 21 redesigns what is on those pages. Name, watch, theme and sounds have no row until something is behind them (PRs 10, 21, 23 and 25).
- **The avatar** shows the first letter of the Google account's name, or a person when signed out. The player's own name comes with setup (PR 23).
- **The bar stays on every page,** and a tap on any tab goes there. A page's Back goes to where the player was, at the same height.
- **The phone's Back closes a page** instead of leaving the app. With a sheet open over a page, Back closes the sheet first, as its Cancel does. A question that needs an answer stays. Over a tab, sheets keep the way they close now, until their own pull requests.
- **After a reload,** or on coming back from the privacy page, the open page opens again, so Back never does nothing.
- **Shortcuts keep working:** *Add season dates* on Today opens the season page, and the sync icon and the backup reminder open the sync page. Back from each goes to where it was tapped.
- **The dot on the Today tab** for a check-in not yet done stays until PR 9.

## Sync as an icon

| Shape | When |
|---|---|
| Cloud with a check | Synced |
| Cloud with an arrow | Connecting, uploading, or offline with an account: it will upload |
| Cloud crossed out | Saved on this device only: no account, with signal or without, or an address with no sync |
| Triangle, in the alert color | A sync error, an account being deleted, or signed out by itself: something to do |

In a sandboxed frame, where the app can't sync or save files, there is no icon, as now. Its words are read out, and a tap opens *Sync and backup*, which says where the data is saved. What the browser note said moves there.

## Names

The planner keeps its labels, because the code reads them (`RPE 7-8`), and the screens turn them into words:

| Before | After |
|---|---|
| `RPE 6-7 (stop with 3-4 reps left)` | Stop with 3-4 reps left. RPE counts reps left from 10, so nothing changes |
| `RPE 8-9 … · today: RPE 7 max` | "Today: stop with at least 3 reps left". **When a check-in, a limit or easing back lowers the effort, only the lower one shows,** in the row and in the day's list. The list left it out until now after a low check-in |
| RPE where no reps are counted: carries and medicine-ball throws | "About 7-8 out of 10 for effort", and "no more than 7 out of 10" when lowered |
| RPE on a lift-and-jump pair | The reps left, "on the lift" |
| The RPE box when logging a set, 5–10 in halves | "How hard", the same numbers, with what they mean: 10 is nothing left, 8 is two reps left |
| Session effort, "RPE 1-10" | "1 easy, 10 all out" |
| Deload week | "Lighter week" |
| Other weeks that were called lighter: around an event, the barbell wave's first week, a week full of games | "Smaller week", "a light week for lifts", "do less this week" |
| Taper (3d to Regionals) | "Resting up for Regionals, 3 days to go" |
| Taper Days Before, on the event form | "Days to rest up before it" |
| "Orange 6 · Red 4 units", game-load points | The number of **exercises** planned, by pillar |
| "3 units trimmed", "2 units lower" | "Some work was left out", "this week is smaller". A unit isn't an exercise, so no number is honest |
| CNS, COD, RSA in exercise names and notes | Nothing, "changes of direction", "repeat sprints" |
| "Athlete tab", "This Week", "Data & Sync" | Where it is now: "Progress", "Plan", "*You*, under Sync and backup" |

"Lighter day" (a check-in) and "lighter week" are close. The guide says how they differ.

## How it is built

- `js/ui/panels.js` knows the tab, the pages open on top of it and where each was scrolled. `js/ui/you.js` and `js/ui/progress.js` replace `js/ui/athlete.js`, in `sw.js` and the preload list too.
- `js/ui/effort.js` turns the planner's effort labels into words, in one place.
- The browser's history holds one entry per open page, with no address change. A tap on a tab takes them out again.
- `js/ui/motion.js` gets one more move, a whole page turning, from the same code that turns a day.
- *Week* or *Month* is remembered with `metaSet`, on that device only. The previous version ignores it. `privacy.html` says it, and its directions change to the new places.

## Not in this pull request

- Rearranging Today, the week, the month or any card, beyond names and places
- Streak, score, day pages, the change-day sheet, name, watch and theme
- Rewriting the guide (PR 22): only its names and places change

## Tests

No plan, score or synced data changes, so no research section applies.

- **New `tests/names.test.js`:** no old name, and no place that is gone, in any text the app can show, from the files and from drawn days (off-season wave, lighter week, resting up, in-season, Easy and Lighter, limits). The effort words for every label, and that a cap never says more than the RPE did.
- **New `tests/tabs.test.js`:** three tabs, every old card has exactly one new home, and the sync icon has a shape and words for every state, each shortcut opens its page, and the lower effort is the only one shown on a Lighter day.
- **`npm run check:screens`:** the new screens, and it now fails on an old name in any drawn screen.
- **`npm run check:motion`:** the tour goes through the new places. New: a tap on a tab while a page slides, Back twice, and the phone's Back, over a page, a sheet and after a reload.
- **`tests/firebase/app.emulator.mjs`:** reads the icon's words, which stay the same, and opens the new sync page.

**Tests expected to change, for names only:** check-in, limits, lifting, in-season, prevention, taper, time-away, build, equipment, swaps, privacy (page date) and design (counts go down). Their numbers stay. Tests that say an old word is *not* there get the new word, or they would pass without checking anything. Any other change is a bug until explained.

**Docs:** README, the guide, decisions, roadmap, screen map, training principles where they quote the screen, CLAUDE.md.
