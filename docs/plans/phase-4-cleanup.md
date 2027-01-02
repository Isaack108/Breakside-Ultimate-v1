# Phase 4, PR 26: cleanup and polish

[Build order](../roadmap.md#phase-4-build-order), PR 26, the last one of Phase 4. **Sign-off,** with a full walk-through. What is left of the old design goes, and every screen works with a screen reader, with text at 200% and on a small phone. No training rule changes, so no research section applies.

## Brief

- **Job:** the app is one design from end to end, for every player. No screen gets a new question or a new action.
- **Match:** each screen's own approved picture in `docs/design/approved/`. At the usual text size nothing may look different, except the old parts below, which match `sheet-change-today.png` (sheets) and `plan-week-reasons.png` (text in a sheet).
- **Real content:** a speed day with limits, the longest names and numbers, a new player, and a day whose away card asks.
- **States to screenshot:** the three old sheets (check-in, limits, a question), the away card asking and easing back, an easy week after a season, the rest bar, a message, the page that says the app stopped. Then every screen at 200% text, and at 320 by 568 px.
- **Parts used:** `.sheet`, `.panel`, `.acts`, `.details`, `.tag`, all of them there already. New: nothing to look at.
- **Motion and haptics:** the same as now. The three old sheets close with a swipe like the others.
- **Must not change:** saved data, exercise IDs and order, doses, safety wording, which answer a question's buttons give, and when the check-in saves.
- **Done when:** nothing is left in the page's own style sheet and no name starts with `hp-`; the checks below pass in both themes, at 200% and on the small phone; and the measurements are in this plan.

**The owner's feedback.** Points 1 to 43 stay answered: this changes how things are built, not what they say. Point 16, one main button: a question's buttons now look like those everywhere else.

## What changes for the player

1. **The last old pieces get the design of the rest:** the check-in, the limits and every question ("Delete this event?") as sheets that close with a swipe, a tap outside, Escape or the phone's Back. A question closed that way gets the answer that changes nothing. Two have none and stay until they are answered: which of two copies to keep, and what to do about an account that was being deleted.
2. **Leaving a half-done check-in and clearing one ask in the app's own sheet,** not in the browser's grey box. *Keep going* and *Keep it* are the main buttons, and what every way out does.
3. **The away card and the easy-week card on Today** lose the old card's look: the same panel, text sizes and buttons as the rest.
4. **The limits say "Your limits were not saved" when the phone's Back closes them,** as they already did for a swipe and Escape.
5. **Text can be twice as large** and nothing is cut off, covered or out of reach. Big titles and numbers grow until they fill the width. Rows with columns put them under each other.
6. **On an iPhone the app follows the phone's own text size** (Settings, Display & Brightness, Text Size). Until now it ignored it. At the usual size nothing changes. Smaller than usual stays at the usual size, and it stops at 200%. Chrome on Android follows its phone too, from version 146 on.
7. **The first visit on a weak signal shows the loading screen after about 1 second instead of 3.5.** Today is ready 0.1 s later than before.
8. **Screen readers:** see below.
9. **Exercise names without gym shorthand:** eleven names, such as *Single-Leg Romanian Deadlift* for "Single-Leg RDL".

| Now | New |
|---|---|
| Single-Leg RDL | Single-Leg Romanian Deadlift |
| Single-Arm DB Row | Single-Arm Dumbbell Row |
| Incline DB Bench Press | Incline Dumbbell Bench Press |
| Resisted Sled Sprints (10% BW) | Light Sled Sprints (10% of your weight) |
| Suicide Sprints (10-20-30m) | Line Sprints (10-20-30m) |
| Easy Bike or Swim (Z2), 30-40 min Z2 | Easy Bike or Swim, 30-40 min easy. *Long Aerobic Run/Bike* has the same dose |
| Point-Length Shuttle Sim | Point-Length Shuttles |
| Back-to-Back Point Sim (no sub) | Two Points in a Row (no sub) |
| Ankle CARs + Banded Mob | Ankle Circles and Band Stretch |
| World Greatest Stretch | World's Greatest Stretch |
| Pallof Press (iso hold) | Pallof Press (hold) |

Only the words: IDs are what is saved. The how-tos and the limits' hints that used the old words change too, and the library's search still finds the old ones ("RDL", "DB", "Z2").

## How

### Old styles, names and sheets

- **Everything left in `breakside.html`'s `<style>` moves to `css/system.css`** under plain names, or goes where a part for it exists already. The page's `<style>` is gone, and so is its exception in `tests/design.test.js`.
- **No name starts with `hp-` any more,** in the page, `js/`, `css/`, tests or tools. `#husky-root` becomes `#app`. The `husky_` in front of saved keys is data and stays.
- **The three old sheets are `.sheet`s.** `js/ui/sheet.js` gets the part they share with the others: what is under the top sheet can't be reached, the title has focus, Escape is a way out. Each keeps its own rules about saving and leaving. It is a real stack: limits can lie over a half-done check-in, and a question over either.
- **Questions are last in the page,** because sync can ask one while another sheet is open. Today it would open underneath. A second question waits for the first, and after the answer the app looks again whether the sheet it was about is still open.
- **Dead code goes:** four unused functions in `workout-rows.js`, `tierLabel`, styles nothing uses.

### Screen readers

| Now | New |
|---|---|
| A question opens, and the reader stays on the button behind it | It goes to the question's title, and back afterwards |
| Everything behind the check-in, the limits and a question can still be reached | It can't |
| Titles of the check-in and of questions aren't headings | They are |
| No main part of the page, and a day's header counts as a second page header | One `<main>` around the screens |
| A message with *Undo* goes after 8 seconds, also while the reader is on it | It waits while it has focus |

Checked with the browser's accessibility tree on each main screen, and by `axe` on all of them. **Not checked with VoiceOver or TalkBack themselves:** that needs a phone, and is in the walk-through.

### Large text

- **Titles and numbers stop at a share of the screen's width** (`min(…, …vw)` in `css/tokens.css`). At the usual size no limit is reached at 320 px or wider.
- **Icons grow with the text** beside them: their size is in rem.
- **`data-text="large"`** on the page once it is less than 20 letters' widths across: from about 120% at 390 px and from any larger size at 320. A script in the head sets it. Only the layouts that need it look at it: rows with columns stack, and five answers in a row become two columns.
- **iPhone:** that script reads the size of `-apple-system-body`, which follows the phone's setting, and sets the page's text size from it. 17 px is the usual. It measures a piece of text that it takes away again, and looks once more when the app comes back. A Mac knows the font too, at 13 px, and under the usual size nothing changes.
- **Android:** `<meta name="text-scale" content="scale">` makes Chrome 146 and later size rem by the phone's text setting. Older ones keep their own zoom for text. The browser's own setting works through rem everywhere.
- **Not tried on a phone,** neither of the two. It is in the walk-through.

### Start-up

Measured with a local copy of the live site (HTTP/2, compressed), the processor slowed four times, the median of three:

| | Loading screen | Today ready |
|---|---|---|
| First visit, slow 4G (1.4 Mbps, 150 ms) | 3.4 s | 4.0 s |
| First visit, 4G (9 Mbps, 170 ms) | 1.4 s | 1.4 s |
| From the offline copy, and with no signal | 0.3 s | 0.45 s |

The head asks for a hundred script files before the styles have arrived, and they share the line. The list moves into a `<template>` in the body, which the browser doesn't read ahead, and a one-line script puts it in the head once the styles are there. Tried: 0.9 s and 4.1 s on slow 4G, 0.5 s and 1.5 s on 4G. The finished version: 0.9 s and 4.2 s on slow 4G, and from the offline copy 0.15 s and 0.45 s.

**Not done:** joining or shrinking the files. It would need a build step, which the [decisions](../decisions.md#the-code-is-split-into-es-modules-with-no-build-step) rule out, and the offline copy makes it matter only once.

### Setup against 3 minutes

A script went through setup as a new player with two practices and a game a week, a season and a watch, and counted:

| | Screens | Taps | Words on them | Time, reading every word |
|---|---|---|---|---|
| Without an injury | 9 | 19 | 424 | 2 min 50 s |
| With one limit set at the end | 9, and the limits | 22 | 621 | 3 min 55 s |

The time is an estimate: 200 words a minute, 1.5 seconds a tap, 6 seconds a date. Most people skim, and both dates can be skipped. Someone who stops to read all twelve areas of the limits goes over, and that page is worth reading. **Only a real new player can settle it:** the walk-through asks for one.

## Files

| File | Change |
|---|---|
| `breakside.html` | The `<style>` goes. The three sheets, `<main>`, the text size in the head's script, the list of files in a template |
| `css/tokens.css`, `css/system.css` | The limits on large text, the moved styles, `data-text="large"` |
| `js/ui/sheet.js`, `dom.js`, `readiness.js`, `limits.js`, `panels.js` | The old sheets' ways in and out |
| `js/ui/player.js` | It asks the sheets, not three old names, whether the player is saying something |
| `js/ui/time-away.js`, `season.js`, `steppers.js`, `workout-rows.js`, `app.js` and others | Names and parts |
| `js/data.js`, `js/engine/limits.js`, `js/ui/bank.js` | The names above, the how-tos and hints with the old words, and the search |
| `tools/check-screens.mjs` | `--large-text`, `--large-text=135`, `--small` and `--part=1/3`. More at once |
| `tools/check-motion.mjs` | The ways out of a question, and what is behind a sheet |
| Docs | README, CLAUDE.md, the guide's page about the phone, decisions, roadmap, screen map, `screen-pr`, `docs/design/system.html` |

## Tests

**New:** the head's script sets the text size (usual, larger, smaller, above 200%, not an iPhone); no raw style in the page and no old name anywhere; each of the three sheets keeps what is behind it out of reach and gives the keyboard back; a question closes as *Cancel* by Escape and Back, and one without a way out doesn't; the message waits while it has focus; the list of files is complete and comes after the styles.

**Changed, and why:**

| Test | Why |
|---|---|
| `design` | No page styles and no raw spaces left to count |
| `modules`, `loading`, `theme`, `offline` | The list of files is in a template, and the page has one more script |
| Tests, tools and the Firebase tests that look for an old name | Only the name |
| `readiness`, `check-in` | The dose "30-40 min easy" was "30-40 min Z2" |
| `library` | The search also finds the old words |

**Expected unchanged:** every planning, scoring, season and sync result. If one changes, something is wrong.

## Recorded for later, not built

| What | Why not here | Goes to |
|---|---|---|
| Two devices both say that something hurts on the same day, and *Undo* on the first removes both | It changes saved data. The day then counts as missed in the streak, and nothing else | Roadmap, after v1.0 |
| Scores are kept for 400 days, so a streak stops at 57 weeks | It can't happen before January 2028, and it changes what is stored | Roadmap, after v1.0 |
| Nothing says when the 8 weeks from setup run out | A new message on Today is a feature | Roadmap, [open question](../roadmap.md#first-run-setup) |

## What the reviews and checks found

| Found by | What | Now |
|---|---|---|
| Change reviewer | A double tap on *Clear check-in* also answered its question, and the check-in was gone | The second tap is ignored |
| Change reviewer | Sheets lay at the bottom edge on wide screens, and the logo shrank: a search and replace had broken two rules | Put back, with a test for such rules |
| Change reviewer | A sheet that opens while a question is up took the question's taps | It goes under the question |
| `check:motion`, once in several runs | After a sheet had closed, a page that slid in sometimes took no taps until another one opened. Chrome kept it switched off, because only the box around the screens had been switched off and on | Each screen is switched off itself. 0 of 975 slides under load, after 16 of 641 |
| Design critic | At 200%, icons spilled over their rings, *Add dates* broke in two, and the flight path showed as loose dots | Fixed |
| Design critic | Grey instead of teal for *Save limits*, an X instead of *Cancel*, larger text on the "Easing back" card, fewer buttons kept in sight on the limits | Left: they are as in the approved pictures |
