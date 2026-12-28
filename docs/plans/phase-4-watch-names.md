# Phase 4, PR 10: watch names

[Build order](../roadmap.md#phase-4-build-order), PR 10. Not a sign-off pull request: it merges by itself once the checks pass.

## Brief

- **Job:** "Which number do I type here?" The boxes for watch numbers use the words the player sees in their own watch's app. The one next action on the sheet stays *Save*.
- **Match:** the approved [watch numbers sheet](../design/approved/sheet-watch-numbers.png), and the [*You* list](../design/approved/you-list.png) and [page top](../design/approved/you-page-top.png). Screen map: [Today, point 5](../specs/screen-map.md#today), [You](../specs/screen-map.md#you), and [watch-aware check-in](../roadmap.md#watch-aware-check-in).
- **Owner feedback:** none of the three points names this pull request.
- **Real content:** Garmin with all five numbers; WHOOP, whose *Heart rate variability* is the longest name; a player with no watch and a note; a player who hasn't said.
- **States to screenshot:** the sheet for Garmin, WHOOP, no watch and not said; the *Watch* page; the *You* list; the folded line on Today; the sheet in Plan; Progress. 390 and 320 px, both themes.
- **Parts used:** `.choices.stack`, `.choice`, `.field`, the sheet, a `YOU_PAGES` row. Nothing new.
- **Motion and haptics:** picking a watch redraws the page with `watch`, as other settings do. No buzz: it isn't a tick, a set or a completion.
- **Must not change:** plans, doses, what the answers do, the names of saved check-in fields, and any number already saved.
- **Done when:** the checks under [Tests](#tests) pass.

## What changes for the player

1. **A *Watch* page in *You*,** under *About you*: Garmin, WHOOP, Oura, Other or No watch. One tap saves it. Under the choices, one line says which boxes the check-in will have. Until it is set, the list says *Not set*.
2. **The boxes use that watch's names.** A box with no name of its own there keeps the general one:

   | Saved as | General name | Garmin | WHOOP | Oura |
   |---|---|---|---|---|
   | `watchScore` | Watch score | Body Battery | Recovery | Readiness |
   | `sleep` | Sleep last night | | Hours of sleep | Total sleep |
   | `hrv` | Overnight HRV | | Heart rate variability | Average HRV |
   | `restingHr` | Resting heart rate | | | |
   | `avgStress` | Average stress | | no box | no box |

   The score keeps a line under it. For Garmin: "Your number when you woke up. It changes all day." For WHOOP and Oura it isn't needed. The general one says any watch's own score.
3. **WHOOP and Oura have no stress box.** The box takes 0 to 100. WHOOP scores stress from 0 to 3, and Oura shows time spent stressed, so neither has a number that fits.
4. **With no watch there are no watch boxes.** The link on Today says *Add note*, the sheet is *Notes*, and the sheet in Plan has only the questions and the note. The line about charts goes with the boxes.
5. **The link and the sheets name the brand:** *Add Garmin numbers*, *Garmin numbers and notes*, and *Garmin numbers (optional)* in Plan. It stays *watch numbers* for Other and not set. Oura is a ring, so "watch" would be wrong there. *Clear check-in* and the line under the charts are worded to fit any of them.
6. **Not set keeps all five boxes** and general names. The first one is now *Watch score* instead of *Readiness score*, as in the roadmap and on the chart. One line in the sheet says where to set the watch. Setup (PR 23) will ask.
7. **Progress uses the brand's names** as chart titles, and its own short ones otherwise. The table keeps its short heads.
8. **The *n/a* buttons all look the same.** They lost their background once a number was filled in. The owner asked for this on 2026-12-28. The dash in the box says that nothing is logged. It also applies to session effort and the activity log, which share the button.

**Names checked on 2026-12-28** against each brand's own pages: Garmin [HRV Status](https://www.garmin.com/en-US/garmin-technology/health-science/hrv-status/) and [stress](https://support.garmin.com/en-US/?faq=WT9BmhjacO4ZpxbCc0EKn9); WHOOP [Recovery](https://support.whoop.com/hc/en-us/articles/360019453654-How-is-Recovery-Calculated-) and [Stress Monitor](https://support.whoop.com/APP_FEATURES__COACHING/Understanding_Your_WHOOP_Features/Get_to_Know_the_Stress_Monitor); Oura [Readiness](https://support.ouraring.com/hc/en-us/articles/360025589793-Readiness-Score), [contributors](https://support.ouraring.com/hc/en-us/articles/360057791533-Readiness-Contributors), [reports](https://support.ouraring.com/hc/en-us/articles/360046061373-Oura-Reports) and [Daytime Stress](https://support.ouraring.com/hc/en-us/articles/21205822135315-Daytime-Stress). They were read as search summaries, not in the apps, so the owner should compare them with the watch they wear. Garmin's label for sleep time wasn't found, so it keeps the general name.

## Changing watch

- **A number is never hidden.** A day that has one shows its box, whatever the watch is now, so it can be corrected or cleared. A box the watch doesn't have, such as stress with WHOOP or any box with no watch, then has its general name, and the link says *Edit watch numbers*.
- **A number doesn't get another brand's name.** After a change, the new names start today, or tomorrow if today has numbers already. Days before that keep the general names, and a chart with days from both says *Watch score*.
- **The first choice names every day so far.** This is a guess (our judgment): the numbers most likely came from that watch.
- **A change taken back the same day** was a mis-tap, and the names go back to how they were. If a number was typed in between, today and the days before get the general names instead.

## Saved data

- **One new entry in `settings2`:** `watch: { is, from, on, was }`. `is` is `garmin`, `whoop`, `oura`, `other` or `none`; `from` is the first day its names apply, or null for all; `on` is the day it was chosen; `was` is `is` and `from` before that day, for a change taken back. It is one entry so that two devices can't mix two choices.
- **Check-ins don't change.** The previous version ignores the entry, keeps it when it saves, and shows its general names. An entry it can't read counts as not set.
- `privacy.html` lists it.

## Files

- **New `js/ui/watch-names.js`:** the table, which watch a day has, and the *Watch* page. In `FILES` and `modulepreload`.
- `js/ui/readiness.js`, `check-in-row.js`, `check-in-chart.js`: take their names from it. `js/ui/you.js`: the row.
- `js/ui/steppers.js` and `breakside.html`: the *n/a* button.

## Research

No training rule changes, so no research section applies. Watch numbers still never change the plan.

## Tests

- **New `tests/watch-names.test.js`:** the boxes and names for each watch, not set, and an entry that can't be read; no stress box for WHOOP and Oura; no boxes with no watch; a saved number always has its box; names before and after a change, on the sheet and the chart; a change on a day that has numbers; a change taken back the same day; saved numbers with no watch, and stress with WHOOP; the plan is the same for every watch.
- **Expected to change:** `tabs.test.js` (a new page), `privacy.test.js` (a new setting, and the page's words). Any other change is a bug until explained.
- **By hand:** a build of `main` opens and saves settings written by this version.
- **`check:screens`** with the states above; the *n/a* buttons side by side, filled and empty. **`check:motion`**, with picking a watch.

**Docs:** README, the guide, privacy page, roadmap, decisions, screen map.

## Left for later

- Setup asks for the watch (PR 23), and has to save `none` when the question is skipped: not set shows all five boxes.
- The *You* pages get their new design in PR 21, and the charts in PR 20.

## What the review changed

- A change on a day that already has numbers names them from tomorrow, and a change taken back the same day restores the old names.
- Boxes a watch doesn't have get the general name when a number is saved in them.
- Garmin keeps *Average stress* and the "when you woke up" line: both also have a live value that isn't the one to type.
- Charts keep their short titles, and every other place that said "watch" is listed.
- **From the review of the finished change:** a tap on the watch already chosen does nothing, where it could move its names to tomorrow. A number typed between a change and taking it back no longer gets the wrong brand's name.
