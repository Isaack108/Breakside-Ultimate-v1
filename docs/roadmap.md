# Roadmap

The phases that lead to v1.0. [vision.md](vision.md) says what v1.0 must do; this page says in what order it gets built. Update the status when a phase starts or finishes.

| Phase | What it covers | Status |
|---|---|---|
| 0 | Foundation and hosting | Done |
| 1 | Logic research and the change-plan build order | Done |
| 2 | Removing Strava support, privacy page and account deletion | Done |
| 3 | Day controls | Done |
| 4 | Ground-up UI redesign, first-run setup, watch-aware check-in, streaks and training score, and progress view | Done |
| 5 | Timer alerts and release | Started. The [build order](#phase-5-build-order) is written, and nothing in it is built |

## Phase 0: foundation and hosting

Done. The decisions behind it are in [decisions.md](decisions.md).

## Phase 1: logic research and the build order

The [research report](research/field-sports-training.md) and [engine audit](research/engine-audit.md) are done. So are PRs 1 to 26 of the [build order](research/change-plan.md#build-order), which fixed all the Phase 1 known issues and added [training goals](research/change-plan.md#training-goals).

## Phase 2: Strava removal, privacy and account deletion

Three pull requests, in this order:

1. **Remove Strava sync and its proxy** ([decision](decisions.md#the-strava-proxy-and-strava-support-will-be-removed)). Logging an activity by hand stays. Done.
2. **Account deletion** that also deletes the player's cloud data ([decision](decisions.md#deleting-an-account-deletes-the-cloud-data-first)). Done.
3. **Privacy page** in plain language, matching what the app stores and sends ([decision](decisions.md#the-privacy-page-is-checked-against-the-code)). It came last so that it describes the finished app. Done.

The privacy page and account deletion are here so they are done well before Phase 5's audit.

Automatic watch connections are not part of this phase. They come after v1.0.

## Phase 3: day controls

- **Day states** replace the lock and the X (day off) buttons.
- **Swaps** for location, equipment and injury.

Six pull requests, in this order. The fixes come first, because the new controls rest on them:

1. **A day keeps its workout** when it is marked off and back on, locked or unlocked, and a low check-in counts the same before or after marking the day off ([plan](plans/phase-3-days-keep-their-workout.md)).
2. **Limits on a started day:** skipping, undoing and swapped-in exercises ([plan](plans/phase-3-limits-on-a-started-day.md)).
3. **Changing a day** and changing it back never loses its workout or brings back what a low check-in took out ([plan](plans/phase-3-changing-a-day.md)).
4. **Day states:** one control that says what kind of day it is (training, practice, game or off), with clearer level names ([plan](plans/phase-3-day-states.md)).
5. **Plans by equipment:** full gym, dumbbells only or no gym ([plan](plans/phase-3-equipment.md)).
6. **Swaps for today:** no gym, no field, or something hurts ([plan](plans/phase-3-swaps.md)).

Between them they fix the [Phase 3 known issues](decisions.md#phase-3-day-controls).

## Phase 4: ground-up UI redesign

The [screen map](specs/screen-map.md) says what every screen holds. The owner chose the look on 2026-12-27: [direction A](design/today/a-flight-path.html) (near-black, with the disc's flight path running through the day's parts), and the full-teal color and giant numerals of [direction B](design/today/b-jersey.html) for finishing a day and growing the streak.

Everything below is a must-have for v1.0.

### Phase 4 build order

One screen or feature per pull request, in this order, following the [build routine](../CLAUDE.md#build-routine). Plans go in `docs/plans/phase-4-<name>.md`.

**Sign-off** means the owner looks before it merges: auto-merge stays off, and the pull request has the [sign-off pack](#sign-off). The rest merge by themselves once the checks pass.

| # | Pull request | What it does | Sign-off |
|---|---|---|---|
| 1 | **Preview links** | Done ([plan](plans/phase-4-preview-links.md)). Each sign-off pull request gets its own web address, so motion and touch can be tried on a real phone. Sync stays off there, so a preview never touches real data | Owner merges: it uses the deploy key |
| 2 | **Brand files** | Done ([plan](plans/phase-4-brand-files.md)). Every logo and icon in one `brand/` folder, named by use. The app reads them from there, so a designer's final files can replace them with no code change. The B3 mark and wordmark from the [brand brief](brand-brief.md) until then: app icon, header and theme color | **Yes** |
| 3 | **Design system** | Done ([plan](plans/phase-4-design-system.md)). Color, type, spacing, buttons, sheets and one icon set, with light-theme slots from the start. A sample page for review. Today's screens have the new colors and type, and the owner approved those and the icons, not the old layouts. [Done when](#design-system-done-when) | **Yes** |
| 4 | **Motion and haptics** | Done ([plan](plans/phase-4-motion-and-haptics.md)). The shared tools every later screen uses: transitions, springs, list changes, reduce-motion, and haptics. **Today's screens have to feel alive with it, not just get small touches** ([feedback 1](specs/screen-map.md#owner-feedback-to-address)). [Details](#motion) | **Yes,** and a test on a real iPhone and Android phone |
| 5 | **Three tabs** | Done ([plan](plans/phase-4-three-tabs.md)). Today, Plan and Progress, the avatar and *You*. The old screens move into their new homes. Two things change on them: the pillars get their real names everywhere, guide included, and sync becomes a small icon ([feedback 2 and 3](specs/screen-map.md#owner-feedback-to-address)) | **Yes** |
| 6 | **Grouped parts** | Done ([plan](plans/phase-4-grouped-parts.md)). The rule that turns a day's exercises into parts, with tests over many schedules. IDs, order and ticks don't change. Nothing visible yet | |
| 7 | **Today: training day** | Done ([plan](plans/phase-4-today-training-day.md)). The new Today in direction A, with the grouped parts. **The top shows only the day and one obvious next action** ([feedback 2](specs/screen-map.md#owner-feedback-to-address)) | **Yes** |
| 8 | **Today: every other day** | Done ([plan](plans/phase-4-today-other-days.md)). Practice, game, tournament, rest, off, Easy, Lighter and all done, and the single notice slot | **Yes** |
| 9 | **Check-in row** | Done ([plan](plans/phase-4-check-in-row.md)). The two answers in place on Today, and the workout changing in view. PR 13 moves them into a sheet that saves by itself | **Yes** |
| 10 | **Watch names** | Done ([plan](plans/phase-4-watch-names.md)). The watch setting, and its names on the optional fields | |
| 11 | **Exercise sheet** | Done ([plan](plans/phase-4-exercise-sheet.md)). How-to, swaps as a list, and *This hurts* | **Yes** |
| 12 | **Session player** | Done ([plan](plans/phase-4-session-player.md)). One exercise at a time, group pages, resume, undo, *Something hurts?*, screen kept on | **Yes** |
| 13 | **Player: sets and rest** | Done ([plan](plans/phase-4-player-sets-and-rest.md)). Set by set for lifts and full-rest sprints, the draining rest timer, and logging weight | **Yes** |
| 14 | **Finish** | Done ([plan](plans/phase-4-finish.md)). The summary, session effort and the day's celebration with confetti, [across the whole Today screen](specs/screen-map.md#finish) | **Yes** |
| 15 | **Change-day sheet** | Done ([plan](plans/phase-4-change-day-sheet.md)). One sheet for no gym, no field, something hurts, time away and the kind of day. The old controls for them go | **Yes** |
| 16 | **Plan: week and day pages** | Done ([plan](plans/phase-4-week-and-day-pages.md)). Replaces This Week. Day navigation lives here. Answers [the owner's points 9 to 13](specs/screen-map.md#owner-feedback-to-address) | **Yes** |
| 17 | **Plan: month and events** | Done ([plan](plans/phase-4-month-and-events.md)). Replaces the Calendar. Answers [the owner's points 9 to 13](specs/screen-map.md#owner-feedback-to-address) | **Yes** |
| 18 | **Streak and score rules** | Done ([plan](plans/phase-4-streak-and-score-rules.md)). The rules alone, with tests: illness, limits, Easy days, tournaments, Light plans, time away, and two devices | |
| 19 | **Streak and score on screen** | Done ([plan](plans/phase-4-streak-on-screen.md)). The count on Today, the week filling in, the streak celebration, and *On hold* until the player says what kept them away. The score came in PR 20 | **Yes** |
| 20 | **Progress** | Done ([plan](plans/phase-4-progress.md)). Weeks on plan and the training score, then lifts, tests, stage, check-ins and history, each with its own page and one kind of chart | **Yes** |
| 21 | **You** | Done ([plan](plans/phase-4-you.md)). Settings, account and data in the new design. *Name* came in PR 23, and *Theme* in PR 25 | **Yes** |
| 22 | **Library and guide** | Done ([plan](plans/phase-4-library-and-guide.md)). The exercise library with the same sheet as on Today, and *How Breakside works* as a list of topics | |
| 23 | **Setup** | Done ([plan](plans/phase-4-setup.md)). The eight steps, *Name* in *You*, and what a player already using the app is asked. Asks for the season properly: Today's line is only for when a season is over | **Yes** |
| 24 | **Loading and welcome** | Done ([plan](plans/phase-4-loading-and-welcome.md)). The loading screen, which covers the page only until Today is drawn, and the welcome line | **Yes** |
| 25 | **Light theme** | Done ([plan](plans/phase-4-light-theme.md)). Dark, light, or same as the phone, with its row in *You*. The theme is known before the first thing is drawn, loading screen included, and every logo has its version for light backgrounds | **Yes** |
| 26 | **Cleanup and polish** | Done ([plan](plans/phase-4-cleanup.md)). Old styles, fonts and screens removed. Screen readers, text at 200%, small phones, start-up time, and setup timed against 3 minutes | **Yes,** a full walk-through |
| 27 | **Account from the start, and the streak on fire** | Done ([plan](plans/phase-4-account-and-fire.md)). Asked for by the owner on 2027-01-02. Setup first asks whether to make an account or to save on this device only, *You* says so at the top while nothing is in the cloud, and the weeks on plan catch fire from the second week | **Yes** |

**Why this order:** the tools come before the screens. Today and the player come next, because doing today's workout is the one thing that must never break. Setup is late because it leads into finished screens.

**The live app will look half new for a while,** because every merge publishes. The colors and type arrive first (PR 3) so that old and new screens look related.

#### Sign-off

A sign-off pull request stays open until the owner says yes in the pull request or the session. It contains:

- screenshots at 390 px of every state that changed, beside the old screen and the image it had to match
- a short recording of anything that moves, and one with reduce-motion on
- the preview link, which a bot posts once the pull request has the label `sign-off`
- a list of any choices made along the way

The checks, both reviewer passes and the [design critic](research/ui-craft.md#2-subagents) still run first, so the owner only judges how it looks and feels.

#### Design system: done when

PR 3 is finished when all of these pass, on dark and with the light theme's colors:

- **Text passes WCAG AA:** 4.5:1, or 3:1 for large text (24 px, or 18.66 px bold). This is checked for every pair of text and background colors the system allows, including text on buttons and dimmed text.
- **Icons and shapes that carry meaning reach 3:1** against what is behind them.
- **Every pillar color comes with an icon or a label,** everywhere it appears. A color never stands alone.
- **A color-blindness simulation was looked at** for red-, green- and blue-blind sight and in gray, on the sample page and on Today. Each pillar can be told apart in every one. **Check Prevention's yellow next to Orange first,** then Skill next to Blue, which [measured even closer](research/ui-craft.md#5-pillar-colors-today).
- **The new shades of the pillar colors are chosen from those checks.** Red, Skill and Blue are too dark for small text today.
- **`npm run check:screens` exists.** It opens the main screens at 390 and 320 px, saves screenshots, and fails on accessibility errors, console errors, sideways scroll, or tap areas under 44 px.
- **A test fails when a new screen uses its own color, text size or spacing** instead of the system's.
- **One icon set is in the app,** with its license ([Tabler](research/ui-craft.md#3-libraries), plus our own disc).

The simulation pictures go in the sign-off pack.

#### Motion

Built in PR 4 ([plan](plans/phase-4-motion-and-haptics.md), [decision](decisions.md#the-real-parts-move-and-one-switch-stops-them-all)). Later screens use it and add no other way to animate:

- **`js/ui/motion.js` moves the real parts,** with the browser's Web Animations and CSS. No library, and no [View Transitions](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API): those cover the page with a picture and block taps while they run.
- **Works from** iOS 13.4 and Chrome 84. Springs use the `linear()` curve, from iOS 17.2 and Chrome 113, and a plain curve before that. Sheets change with no animation before iOS 17.5 and Chrome 117.
- **One switch turns all of it off** with the phone's reduce-motion setting. A test checks that no screen animates around it.
- **`npm run check:motion`** taps through the app while things move, checks that no tap is lost and that nothing moves with reduce-motion on, and records both.

### First-run setup

[Built in PR 23](decisions.md#setup-asks-one-question-a-screen-and-counts-from-the-day-it-is-done). The [screen map](specs/screen-map.md#setup) has every step. `js/ui/setup.js` asks, and `js/engine/setup.js` decides who is asked what and from which day training counts.

**Still open:** *Your week* fills 8 weeks, and nothing says when they run out. The plan then has no games. *Repeat this week* in Plan has the same gap. [Phase 5's PR 2](#phase-5-build-order) closes it.

It works offline and without an account, and ends on the first workout. The whole path must fit the 3-minute limit in [vision.md](vision.md#fast-first-workout).

### Watch-aware check-in

Built in PR 10, and the question in setup in PR 23. The player picks Garmin, WHOOP, Oura, other or none in setup, and can change it in settings.

| Watch | Name of the 0–100 score field |
|---|---|
| Garmin | Body Battery |
| WHOOP | Recovery |
| Oura | Readiness |
| Other | A general name, such as "Watch score" |
| None | No watch fields, only the answers |

The other optional fields (sleep, overnight HRV, resting heart rate and stress) use the brand's names too, and WHOOP and Oura have no stress field ([decision](decisions.md#watch-numbers-have-the-names-in-the-players-own-app)). Watch numbers still [never change the plan](decisions.md#a-watch-score-is-charted-but-never-changes-the-plan).

### New look and feel

This is a new design, not a reskin.

- **Loading screen:** short and branded. It goes as soon as today's workout is ready, with no minimum time, and never waits for the network.
- **Welcome message:** personal to the player, but works without an account.
- **Day view:** clean, with today's workout first. The landing block and the practice warm-up each show as one grouped item (why: [landing](decisions.md#foundation-gets-landing-drills-instead-of-reactive-jumps), [warm-up](decisions.md#practices-and-games-start-with-a-warm-up-and-nordics-follow-practice)).
- **Animations:** the app should [feel alive](specs/screen-map.md#motion-and-haptics), with motion whenever something is tapped, opened or changed, or when a streak grows. It never holds up a tap. With the phone's reduce-motion setting on, movement is removed and nothing is lost.

### Streaks and training score

They reward following the plan, not training more, so they never push a player to train through pain or illness. **The streak counts weeks on plan, and the score covers the last 4 weeks** ([decision](decisions.md#the-streak-counts-weeks-and-the-score-covers-four)). The exact rules are in [training principles](training-principles.md#streak-and-training-score).

| What happens | Streak and score |
|---|---|
| The day's planned work is done | Counts as following the plan |
| Rest day | Counts as following the plan |
| Easy day, even with nothing ticked | Counts as following the plan |
| Work removed by a check-in or an injury limit | Counts as following the plan: only the work left is expected |
| Day marked off, such as for illness | Never breaks the streak or lowers the score |
| Days ill, hurt or away, once the player says so | Never break the streak, and don't pull the score down: it looks further back instead |
| Skipping something or stopping because it hurt | Counts as following the plan: only what was done that day is expected |
| Extra work, or training on a rest day | Earns nothing |

- **They are judged against the player's [training goal](research/change-plan.md#training-goals).** Following a Light plan in full earns as much as following a Competitive one.
- **They change nothing in the plan.**
- **Resting around a tournament never breaks a streak.** Taper and recovery days [no longer count as missed](decisions.md#a-trained-week-counts-lifts-speed-and-prevention); read them with `scoreOn`, not from the saved score.
- **Past days wait for the player's history to load,** like every other score.

**Two gaps, for after v1.0.** Both change saved data, and neither touches the plan:

- **Two devices both say on the same day that something hurts.** *Undo* on one takes it back on both, and the day then counts as missed in the streak.
- **Scores are kept for 400 days,** so a streak stops growing at 57 weeks. That can't happen before January 2028.

### Progress view

Simple trends for lifts, test results and consistency.

### Haptics

**Used on ticks, sets and completions wherever the phone can do them** (owner, 2026-12-27). Nothing may depend on them: what you see always says the same thing. The table was checked 2026-12-27, from documents and code only. The owner approved PR 4 with these in it.

| Phone | What a home-screen web app can do |
|---|---|
| **iPhone** | **One fixed tick, only at the moment of a real tap.** Safari has no vibration feature ([support data](https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json)). But its on/off switch ticks when touched, and an invisible one laid over a button passes that on. |
| | **Not possible:** patterns, strength, or a buzz without a tap, such as when the rest timer ends. Triggering the switch from code reportedly stopped working in iOS 26.5 ([developer report](https://github.com/flarum/framework/issues/4694)). |
| | **Not promised by Apple.** Its release notes for Safari 26.5, 27 and 27.3 don't mention web haptics, though parts of the last two could only be read in summary. An update could end it. |
| **Android: Chrome, Samsung Internet** | Short ticks and patterns, after the player has tapped the page once, and only while the app is on screen. Silent mode or Do Not Disturb may block them ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate)). |
| **Android: Firefox** | Nothing. It has been turned off since version 79, though the browser still reports success. |

- **The iPhone method** is used by [ios-haptics](https://www.npmjs.com/package/ios-haptics) (MIT, updated December 2026). It is short enough to write ourselves. It must stay hidden from screen readers and not break keyboard use or scrolling.
- **Test on an iPhone after any change to them:** the app opened from its home-screen icon, on the latest iOS, on a tick, *Save set* and *Mark all done*, and whether a swipe that starts on a tick box still scrolls. *Set done* and *Finish* come later. If a swipe is ever blocked or ticks a box, the switch comes off the tick boxes. If iOS stops the tick, iPhones get none and nothing else changes.
- **You can turn haptics off** on the Athlete tab, on phones that have them. The choice stays on that phone.
- The rest timer already vibrates on Android as well as beeping. That stays.

## Phase 5: timer alerts and release

The last phase before v1.0. Most of what is left can't be built: it needs real phones, a clinician, a new player and a week of training. So this plan has two lists, and the owner's is the one that sets the pace.

- [What Claude builds](#phase-5-build-order)
- [What only the owner can do](#what-only-the-owner-can-do)
- [The order of it all](#the-order-of-it-all)

### Phase 5 build order

One focus per pull request, following the [build routine](../CLAUDE.md#build-routine). Plans go in `docs/plans/phase-5-<name>.md`. **Sign-off** means what it did in [Phase 4](#sign-off): the owner looks before it merges.

| # | Pull request | What it does | Waits for | Sign-off |
|---|---|---|---|---|
| 1 | **Release checks as tests** | One test that plans many weeks with every mix of schedule, equipment, injury limits, stage, goal, season and low check-in, and checks the five [*Safe plans*](vision.md#safe-plans) rules in each. A fixed list of Foundation's approved exercises. A test that [the clinician review](clinician-review.md) still quotes the app's words. Anything it finds is fixed in a pull request of its own | Nothing | |
| 2 | **When your weeks run out** | Setup and *Repeat this week* fill 8 weeks of practices and games. After that the plan thinks there are none, and can put sprints the day before a real game. The app says so in time, and one tap fills the next weeks | Nothing | **Yes** |
| 3 | **Timer alert trial** | A test page and real alerts on two locked phones, [as described here](research/timer-alerts.md#the-trial). It costs nothing and is never merged | The owner's yes | **Owner tries it** |
| 4 | **Alerts: the server** | Only if the trial passes and the owner says yes. The small server that waits and sends, with a check of how late it is | PR 3, and a Cloudflare account | Owner merges: it needs a key |
| 5 | **Alerts: the app** | The setting, the permission, showing and cancelling alerts, the privacy page and the guide | PR 4 | **Yes** |
| 6 | **The clinician's changes** | Every "must change" from [the review](clinician-review.md), in the app, the guide and the README. If a rule changes and not only its words, that gets a pull request of its own | The clinician | **Yes.** The owner also sends the new words back to the clinician |
| 7 | **What the phones, the tester and the week find** | One pull request for each problem | The owner's tests | If it changes what's on screen |
| 8 | **Release audit and v1.0** | [The checklist](release-audit.md), filled in and ticked in [vision.md](vision.md#release-criteria). How many players the free plan carries. Then the tag `v1.0` | Everything above | **Owner merges** |
| Any time | **Google's ownership line** | One line on the page that proves to Google that the site is the owner's | [Part 2 of the steps](google-sign-in-privacy-link.md#part-2-ask-google-to-show-them) | |

**Why this order:** PR 1 can find unsafe plans, which is worth knowing before anyone else looks. PR 2 closes the one known gap that can lead to an unsafe week. The trial comes early because it decides whether 4 and 5 exist at all.

**PRs 3 to 5 don't hold up v1.0.** Timer alerts aren't a must-have in [vision.md](vision.md). If the trial fails, or the owner says no, v1.0 ships without them.

**Not in Phase 5:** the [two streak gaps](#streaks-and-training-score), watch connections, and everything [out of scope](vision.md#out-of-scope-for-v10).

### What only the owner can do

| | Task | What it needs | Your time | When |
|---|---|---|---|---|
| A | **Say yes or no to the alert trial** | [Two pages to read](research/timer-alerts.md#recommendation) | 10 minutes | Now |
| B | **Find a clinician** and send them [the review](clinician-review.md) | A physical therapist, or similar, who treats athletes. About an hour of theirs, which may cost money | 30 minutes, then waiting | **Now.** It is the longest wait, and v1.0 can't ship without it |
| C | **Link the privacy page in Google's settings** | [The steps](google-sign-in-privacy-link.md), on a computer | 10 minutes, then 2 to 3 business days for Google | Any time |
| D | **Find an Android phone** to borrow twice | A real one, for the trial and the phone test | A message | Now |
| E | **Ask three people who have never seen the app** | Adults who play, each with their own phone. One does the test, two are spare | A few messages | Ask now, test later. Don't show them anything |
| F | **Try the alerts** on both phones | PR 3, 30 minutes, a gym | 30 minutes | When PR 3 is ready |
| G | **Decide on alerts:** Cloudflare, Blaze or none | The trial's results | 5 minutes | After F |
| H | **Use it for [a real week](#a-real-week)** | Your own training | A minute a day more than usual | After PR 2 |
| I | **Test both phones** | [Parts 3 and 4 of the audit](release-audit.md#3-real-phones) | An hour for each phone | After PR 6, and PR 5 if there is one |
| J | **Run the three-minute test** | [Part 5 of the audit](release-audit.md#5-three-minutes-never-seen-it) | 15 minutes | The same |
| K | **Copy the live security rules** to Claude | The Firebase console | 5 minutes | During PR 8 |
| L | **Say that it is v1.0** | The finished checklist | 10 minutes | Last |

**Nothing here turns on billing.** The only things that might cost money are the clinician's time and, if Google refuses the free address, a web address of your own. Both are your choice.

#### A real week

Seven days in a row, Monday to Sunday, in a week with at least one practice or game. Use the live app as any player would.

1. **The day before:** download a backup, and check that Plan has your real practices and games.
2. **Every day:** check in, do what it says, and tick it off in the player, not afterwards.
3. **At least once:** train with no signal, use *Change today*, mark something that hurts (truly or not, and undo it), swap an exercise, and open the app on a second device.
4. **Write down right away,** in one line, with a screenshot: anything that was wrong, annoying or hard to find, or that you wanted to do and couldn't. Don't judge whether it matters.
5. **On Sunday,** send Claude the list, and answer three questions: Did it ever tell you something you thought was unsafe? Did you lose anything? Would you use it next week?

**It passes if** nothing unsafe and nothing lost is left open. Small annoyances are sorted into before or after v1.0 together. If PR 6 or 7 changes how days are planned after that week, train with it for three more days.

### The order of it all

| Step | Claude | Owner |
|---|---|---|
| **1. Now** | PR 1, then PR 2 | A, B, C, D, E |
| **2. While the clinician reads** | PR 3, then 4 and 5 if they go ahead | F, G, H |
| **3. Once the clinician has answered** | PR 6, and fixes from the week (PR 7) | Sign-offs |
| **4. Nothing on screen changes any more** | Fixes only (PR 7) | I, J |
| **5. Release** | PR 8 | K, L |

Steps 4 and 5 test the version that will be released. So the first-time tester and the phone tests come after the last change to what players see: each tester is new only once.

### A rest beep over music

**Unresolved, and not needed for v1.0.** The owner wants to hear the beep without losing their music, and left it for a later session on 2026-12-31. On their iPhone every beep from the app pauses the music, and the music doesn't start again. Until then *No beep* is the choice for training with music.

- **Tried on that phone, and none worked:** a sound file, Web Audio, both with Safari's `ambient` and `transient` settings, and a spoken "Go". The beeps all paused the music, and the voice wasn't heard. Loudness makes no difference.
- **Not explained:** Safari's code says that `ambient` and `transient` mix with music. The results also don't say which music app and iOS version it was, or whether silent mode was on. Ask for those first.
- **Try again after an iOS update.** The test page is `sound-test.html` in commit `11222f5`: publish it in a preview, never in the live app.
- **Not tried:** a push notification, which has its own sound and also works on a locked phone. [The alert trial](research/timer-alerts.md#the-trial) tries it with music playing. Nor a wrapper app from the App Store, which may lower the music and bring it back.
- **What is known** is in [decisions](decisions.md) and in the comments of `js/ui/rest-sound.js`.

### Timer alerts on a locked phone

Looked into on 2027-01-02: [what each way needs, costs and can promise](research/timer-alerts.md). A web page can't set an alarm on the phone, so a server has to send a push notification when the rest ends.

- **Recommended:** a free trial on two phones first. If it passes, a small server on Cloudflare's free plan. Firebase stays on Spark.
- **Expected cost:** $0 a month, for the owner alone and for 300 players.
- **Not recommended:** Firebase's own way. It should cost $0 too, but it needs the Blaze plan with a card on file, has no hard stop, and its timer can be minutes late.
- **The owner decides** after the trial. Nothing is built and no billing changes before that.
