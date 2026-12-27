# Roadmap

The phases that lead to v1.0. [vision.md](vision.md) says what v1.0 must do; this page says in what order it gets built. Update the status when a phase starts or finishes.

| Phase | What it covers | Status |
|---|---|---|
| 0 | Foundation and hosting | Done |
| 1 | Logic research and the change-plan build order | Done |
| 2 | Removing Strava support, privacy page and account deletion | Done |
| 3 | Day controls | Done |
| 4 | Ground-up UI redesign, first-run setup, watch-aware check-in, streaks and training score, and progress view | Not started |
| 5 | Timer alerts and release | Not started |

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

1. Screen map
2. Design system
3. Rebuild, one screen at a time

Everything below is a must-have for v1.0.

### First-run setup

Not built yet (checked 2026-12-24): a new player lands straight on Today. Setup asks for:

- confirmation that the player is 18 or older
- their training goal: "How much do you want to train?" Competitive, Regular or Light, each with one line on what a week holds ([why](decisions.md#players-choose-a-training-goal)). It can be changed in settings. [PR 26](research/change-plan.md#training-goals) built the plans and the setting, so setup only has to ask, and to give Regular to a new player who skips the question.
- their schedule of games and practices
- season dates ([why](decisions.md#the-player-gives-season-dates-in-first-run-setup)). The plan uses them already, and a card on Today asks for them until setup exists. Setup can reuse `js/ui/season.js`.
- their watch
- their equipment: full gym, dumbbells only or no gym. Phase 3 built the plans and the setting, so setup only has to ask.

It works offline and without an account, and ends on the first workout. The whole path must fit the 3-minute limit in [vision.md](vision.md#fast-first-workout).

### Watch-aware check-in

The player picks Garmin, WHOOP, Oura, other or none in setup, and can change it in settings.

| Watch | Name of the 0–100 score field |
|---|---|
| Garmin | Body Battery |
| WHOOP | Recovery |
| Oura | Readiness |
| Other | A general name, such as "Watch score" |
| None | No watch fields, only the two-tap check-in |

The other optional fields (sleep, overnight HRV, resting heart rate and stress) use the brand's names too. Check them against each brand's app when building. Watch numbers still [never change the plan](decisions.md#a-watch-score-is-charted-but-never-changes-the-plan).

### New look and feel

This is a new design, not a reskin.

- **Loading screen:** short and branded. It goes as soon as today's workout is ready, with no minimum time, and never waits for the network.
- **Welcome message:** personal to the player, but works without an account.
- **Day view:** clean, with today's workout first. The landing block and the practice warm-up each show as one grouped item (why: [landing](decisions.md#foundation-gets-landing-drills-instead-of-reactive-jumps), [warm-up](decisions.md#practices-and-games-start-with-a-warm-up-and-nordics-follow-practice)).
- **Animations:** small ones when something is tapped, opened or scrolled, or when a streak grows. They never hold up a tap. With the phone's reduce-motion setting on, movement is removed and nothing is lost.

### Streaks and training score

They reward following the plan, not training more, so they never push a player to train through pain or illness.

| What happens | Streak and score |
|---|---|
| The day's planned work is done | Counts as following the plan |
| Rest day | Counts as following the plan |
| Easy day, even with nothing ticked | Counts as following the plan |
| Work removed by a check-in or an injury limit | Counts as following the plan: only the work left is expected |
| Day marked off, such as for illness | Never breaks the streak or lowers the score |
| Extra work, or training on a rest day | Earns nothing |

- **They are judged against the player's [training goal](research/change-plan.md#training-goals).** Following a Light plan in full earns as much as following a Competitive one.
- **They change nothing in the plan.**
- **Resting around a tournament never breaks a streak.** Taper and recovery days [no longer count as missed](decisions.md#a-trained-week-counts-lifts-speed-and-prevention); read them with `scoreOn`, not from the saved score.
- **Past days wait for the player's history to load,** like every other score.

### Progress view

Simple trends for lifts, test results and consistency.

### Haptics

Not in v1.0, because a phone web app can't do them reliably. Checked 2026-12-24:

| Phone | What works |
|---|---|
| **iPhone** | Safari has never supported the web's vibration feature ([support data](https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json)). A workaround using a hidden switch reportedly stopped working from code in iOS 26.5, and now needs a direct tap on a real switch ([developer report](https://github.com/flarum/framework/issues/4694)). |
| **Android, Chrome and Samsung Internet** | Supported once the player has tapped the page. Silent mode or Do Not Disturb may block it ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate)). |
| **Android, Firefox** | Turned off since version 79, though the browser still reports success. |

The rest timer already vibrates where the phone allows it, as well as beeping. That stays.

## Phase 5: timer alerts and release

1. Timer alerts
2. Clinician review of the injury and illness advice, of the check-in's sore-spot rule, of what the groin limit covers, of whether a sore shoulder needs a limit of its own, and of when low check-ins suggest seeing a clinician ([why](research/change-plan.md#still-open))
3. Audit the app against [vision.md](vision.md)
4. Use it for a real week
5. Link the [privacy page](../privacy.html) from Google's sign-in screen, in the owner's Google Cloud console
6. Tag v1.0
