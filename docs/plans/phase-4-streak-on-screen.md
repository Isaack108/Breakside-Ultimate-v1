# Phase 4, PR 19: streak on screen

[Build order](../roadmap.md#phase-4-build-order), PR 19. **Sign-off.** Draws the streak whose rules PR 18 built ([training principles](../training-principles.md#streak-and-training-score)). The training score and the trends are PR 20.

## Brief

- **Job:** How many weeks in a row am I on plan, and what has this week got so far? It asks for nothing, except for what kept the player away.
- **Match:** `docs/design/today/shots/b-jersey-full.png` for the count and `docs/design/approved/finish.png` for the full teal screen. [Today, item 8](../specs/screen-map.md#today) and [the streak](../specs/screen-map.md#streak-and-training-score).
- **Real content:** 6 weeks on a Wednesday; 104 weeks; 0 weeks in a first week begun on a Thursday; a week with every kind of day.
- **States to screenshot:** typical, longest, first week, week on plan, on hold while Today asks, on hold with the question in the panel and its answers open, ill today, the celebration, signed out is the same. At 390 px, the tightest at 320 px, both themes.
- **Parts used:** `.day-end` curves and disc, `.finish`, the month's dotted path, the tick's spring, `whyLine`'s sheet, `.choices`. New: the week's seven circles (`.week-dots`), because Plan's week is a list of rows and the month's days are buttons, and the streak screen (`.finish.streak`).
- **Motion and haptics:** the count runs up, and today's circle fills with the tick's spring when its work is done. The celebration follows the day's own. With reduce-motion the count and circles just change, and the celebration is a still picture. It buzzes once, with the day's.
- **Must not change:** scores, plans and doses before an answer, safety wording, where urgent advice stands, and the finish of an ordinary day.
- **Done when:** the tests below, `check:screens` in both themes and `check:motion` pass, and nobody in `streak.test.js`'s histories sees a lower count before being asked.

## What the owner settled

1. **Celebrate only once the day is really over, and never twice for the same week.**
2. **Never show a streak as broken before the player could explain.** After a week or more with nothing ticked, ask *What kept you away?* first. Until they answer, the streak is **on hold**, not 0.

## What changes for the player

**On Today,** the last thing on the page, also once the day is finished: a large number, *weeks on plan*, an info button, and this week's seven days joined by the flight path. Done, played, free and excused days that are over are filled. Missed days and days to come are both plain open circles: nothing is crossed out or colored as bad. Today has a ring until its work is done. Only today's page on the Today tab and its page in Plan show it, and nothing shows until the history has loaded.

The info button says what counts: three-quarters of the week's work, or at most one missed training day. Rest days, Easy days, days off, tournaments, and days ill, hurt or away never count against it. Extra work adds nothing. If you were ill, hurt or away, say so in *Change today*.

**Someone ill or hurt today** also reads, in sight: *Days you are ill or hurt never count against this.* No push to train.

**The celebration.** When the tap that finishes the day also puts the week on plan, the teal screen stays after the day's own finish and shows the logo, the count, *weeks on plan* and one line. It stands for 4 seconds, or until a tap or a key, which does nothing else. Then the page is there, with the confetti. A day finished plainly (ill, hurt, easing back) has none, and neither has a week that gets on plan without a tap, such as after a late answer: the count just grows.

**On hold.** The panel says *On hold* in place of the number, hides the week, and says why, when:

| When | Where the question is |
|---|---|
| Today's card is asking | On that card. The panel's button goes to it |
| 3 days or more in a row had nothing ticked, and the count would be higher if the player said why | In the panel, naming the day they came back |

It stays on hold until they answer, also after they tick something, however long that takes. Any answer ends it, and every answer leaves those days out of the streak, as the rules already say. With several such gaps it asks about one at a time, the latest first, and only about those that matter. Days missed here and there still end a streak.

**The card asks after a week.** Today it waits 14 days when the calendar has practices, because it assumed they were played. Now 7 days with nothing ticked, no activity and no answer to *How hard was that?* is enough. Rest around a tournament and after a season doesn't count toward them. In the 14 days after an answer, or a check-in of ill or hurt, only the rules of today apply. **Until there is an answer, nothing in the plan changes.** After one, the existing rules for 5 to 13 days apply: a Lighter first day, and for illness an Easy and a Lighter one.

## How

- **An answer in the panel is saved under the day the player came back,** in `settings.timeAway`, which the streak and the previous version already read. *Injured* is also saved under today, and so is *ill* in the first 14 days back, so that the plan is eased from today, with the same advice and limits as from *Change today*. *Undo* takes both back.
- ***I kept training* in the panel never ends a return or a wait under way.** It is then saved as *not both every week*, which changes nothing in the plan.
- **After 7 to 13 days with practices, the length is saved with the answer,** so that the previous version eases the same day.
- **The week celebrated is saved as its Monday** in `settings.weekCelebrated`, so that another device doesn't celebrate it again. The plan never reads it. The previous version keeps and ignores it. A practice added later in a celebrated week doesn't take the week back off the count: only what was missed once it is over can.
- **Nothing else about the streak is saved.**

| File | Change |
|---|---|
| `js/engine/time-away.js` | Counts days with nothing at all logged and asks at 7; lists the stretches with nothing ticked |
| `js/engine/streak.js` | `streakHold`: whether and why the streak is on hold |
| `js/ui/weeks-on-plan.js` | New: the panel, its question and the streak screen's markup |
| `js/ui/today.js`, `js/ui/day-end.js` | Place the panel; pass the streak screen to the finish |
| `js/ui/time-away.js` | Saves an answer for a day that is past. The card says that the answer keeps the weeks, not that ticking stops the question |
| `js/ui/motion.js` | `fillScreen` can go on to a second screen |
| `css/system.css` | The panel, the circles, the streak screen |
| `brand/mark-on-teal.svg` in `sw.js`, `modulepreload` | New files to publish |
| Docs, README, guide, `privacy.html` | What it is, when the app asks, and the one new setting |

## Tests

**New:** the hold in each row of the table, and its end by each answer; no hold for someone it can't help; a late answer eases from today and never ends a return; several gaps; the 7-day question with practices on the calendar; no plan change before an answer; the celebration only for the finishing tap, never while on hold, never twice, not on a plain end; the panel's words and circles for each state; random histories: no count falls by three days or more of nothing before the player was asked.

**Expected to change:** `time-away.test.js` where unticked practices put the question off for 14 days; `modules.test.js` and the loader, since a screen now imports `streak.js`; `privacy.test.js` (one setting); `check-screens` and `check-motion` get the new states. No plan, score or trained-week test.

**Research:** no section applies. Seven days is the owner's; three days is our judgment.

## What the plan review changed

- **A late *ill* or *injured* also counts from today.** Saved only under the day they came back, it would have eased nothing once they had trained.
- **A late *I kept training* can't wipe a return.**
- **On hold has no time limit, and every gap that matters is asked about.** The first plan stopped after four weeks and knew only the last gap.
- **One bike ride doesn't split a gap,** and a hold doesn't turn into a lower count with the first tick back.
- **The length is saved after 7 to 13 days,** so that both versions agree.
- **The question isn't asked every week** of someone who plays but rarely ticks.
- **A celebrated week stays on the count** when something is added to it.

## What the change review changed

- **The question can't come back for ever.** Two gaps could cover the same lost days, and answering the wrong one changed nothing.
- **A practice whose effort was answered, or a lift logged elsewhere, in the middle of a gap** no longer splits what an answer covers. Before, the count fell to 0 without a question.
- **An answer about an older gap never replaces what today's answer does,** such as a two-week return. Being both ill and injured is saved on two days.
- **The streak is worked out once for each drawing of Today.** With 400 days of history on a slow phone that takes about 35 ms. It took up to 2.5 seconds.
- **The celebration doesn't cover another tab** that was opened through the day's finish, and a key that is held down doesn't keep it up.
- ***Answer* moves the keyboard to the question on Today's card,** and nobody is promised a count they don't have.

**Put to the owner, who approved it:** *I was injured*, said about a gap long ago, holds hard work back from today until the accelerations are ticked pain-free, even if the player has sprinted since. That is the careful choice.

## What the design critic changed

The panel is the last thing on a finished day too, not between *Tomorrow* and the ticked list. *On hold* stands under *Weeks on plan* and keeps its info button. The sentence names the day the player came back. The celebration's line is *Well played this week.*, because a week on plan can have missed work. The circles reach the edges of the page.
