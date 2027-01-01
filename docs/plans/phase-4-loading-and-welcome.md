# Phase 4, PR 24: loading and welcome

[Build order](../roadmap.md#phase-4-build-order), PR 24. **Sign-off.** A branded screen while the app starts, and one personal sentence on Today. No training rule changes, so no research section applies.

## Brief

- **Job:** the loading screen says "this is Breakside, and it is coming". The welcome line says "this day was planned for you". Neither has an action: Today's main button stays the only one.
- **Match:** the loading screen on [the owner's chosen brand board](../design/brand/round-2/shots/b3.png) (the middle phone), with the sizes in the [brand brief](../brand-brief.md#where-the-logo-appears). For Today, `docs/design/approved/today-speed.png`. Screen map: [Loading](../specs/screen-map.md#loading), and point 4 of [Today](../specs/screen-map.md#today).
- **Real content:** "Evening, Sam. Take your full rest, so every sprint is fast." The longest: a 30-letter name with the longest sentence, at 320 px. The emptiest: no name and nothing to add, "Evening."
- **States to screenshot:** loading, could not load, stopped with an error; Today before and after a check-in, Lighter, practice, game, tournament, rest, off, easing back, with limits, ill, the first day, no name, the longest name.
- **Parts used:** the files in `brand/`, `.part`, the slide of words that change. New: the loading screen itself, and one color for its band, because the board's is darker than any there is.
- **Motion and haptics:** the band draws from left to right once. When Today is ready the mark flies to its place in the header and the rest fades. After a check-in the sentence slides over to its new one. Reduce-motion: the screen is there, then it is gone. No haptics, because nothing is tapped.
- **Must not change:** how soon Today can be used, the order of starting up, saved data, scores, every safety line and its place, and the messages when the app can't start.
- **Done when:** the tests below, `check:screens` in both themes, `check:motion` and the built app pass; a tap counts from the moment Today is drawn; and every way of failing to start ends on a message.

**The owner's feedback.** Point 2, the top shows only the day and one next action: the sentence comes under the day's own lines, without a box, icon or button. Point 32, a grey line has to be clear at a glance: it is in full-strength text, and when there is nothing true to add it is only the greeting. Point 1, the app felt static: the mark moves from where it was to where it goes.

## Loading

- **It is in `breakside.html` itself,** before the app's own markup, and needs only the page, the two style sheets and two files from `brand/`. `wordmark.svg` is published for the first time, so it goes in `FILES`.
- **It covers what used to show meanwhile:** a header and tabs that did nothing yet.
- **It goes when the screen the player lands on is drawn:** Today, setup, or the page that was open before a reload, also when drawing that page fails. No minimum time, and nothing new is waited for. Sync starts as it does now.
- **Taps go through it from the moment it starts to go.** The mark takes 250 ms to get to the header and the rest fades in 150.
- **The mark flies to the mark on the page:** the one in the header, the left end of the full logo on wide screens, or the one on setup's Welcome. Where there is none, on an open page, in the player and in setup's questions, it fades with the rest.
- **If the app stops with an error,** it goes at once and today's message shows. **If the app can't load,** it stays and says so itself, with today's words and a *Reload* button. New: a file that loads but can't run, and a browser too old for the app, also get a message. Until now they left an empty page, and with this screen it would look like loading for ever. This listens only until the app has started, so a later error never says "could not load".
- **After 10 seconds without the app,** a line under the wordmark says "Still loading. Your signal may be weak." It changes nothing else.
- **A screen reader** hears "Loading Breakside", and nothing of the pictures.

## The welcome line

Only on the Today tab, for today, under the day's length and above the status card. A greeting by the clock and the name, then at most one sentence. Worked out each time it is drawn, from the plan and the player's own answers, never at random. Nothing new is saved.

**The greeting** is *Morning* from 5:00, *Afternoon* from 12:00 and *Evening* from 17:00, and *Hi* after midnight. It follows the clock while the app stays open. Without a name it is "Evening."

**When there is no line at all.** Once the day is done, and for someone who stopped or should rest first: their advice leads. It stays while the day is under way, because taking it away with the first tick would move the list under the finger. So each sentence has to hold all day.

**When it is only the greeting.** A sentence shows only on a day that nothing has changed. The rule lists what is allowed, not what isn't, so a kind of day nobody thought of gets only the greeting. So it is alone with: a sore spot, pain, illness, injury limits, something skipped because it hurt today or yesterday, easing back in any form, the question about days away, weeks of low check-ins (from the first), a deload or taper ("Nothing extra, even if you feel fresh"), a practice or game in the days around an event, hard throws or sprints waiting after sore days, a day the plan made lighter by itself, and a day off.

**The sentence,** first match first:

| Today | After the greeting |
|---|---|
| The day setup was finished by a new player, with training | "Welcome, Sam. Your plan starts today." |
| Lighter or Easy because of how the player feels, every question answered, a training day | "Doing a bit less is part of the plan." |
| Tournament or tryout | "This is what you train for." Another kind of event: only the greeting |
| Game, practice | "This is what you train for." "Today you train with your team." |
| Pickup | "Playing is training too." |
| The days just before a tournament | "Not long now." |
| Rest or recovery day | "Rest up for tomorrow's practice." Or Saturday's game, tournament, tryout, pickup or training. Only the greeting when nothing comes within a week, or that day is changed too |
| Feels good or great, and hardly sore | "Fresh legs, good day to sprint." Or jump, lift or run, by what the day has |
| Sprints or jumps, and lifts | "The fast work comes before the lifts." |
| Sprints | "Take your full rest, so every sprint is fast." |
| Jumps without sprints | "Take your full rest, so every jump is sharp." |
| Lifts | "Clean reps count more than heavy ones." |
| Conditioning | "Today is for the long points." |
| Throwing or skills | "Bring a disc." |
| Only injury prevention | "This is the work that helps keep you playing." |

- **The sentence goes by the exercises on the day, not its name:** a day with jumps and no sprints is also called a Speed day.
- **"Fresh legs" is only ever the player's own answer,** never a guess or a watch number.
- **It never pushes:** nothing about streaks, missed days or doing more.

## How

| File | Change |
|---|---|
| `breakside.html` | The loading screen, and the message for a file that can't run |
| `css/tokens.css`, `css/system.css` | The band's color in both themes, the loading screen, the line |
| `js/ui/motion.js` | `liftLoading`: the way out |
| `js/app.js` | Calls it once the first screen is drawn, or on an error. With the minute check that looks for midnight, puts the greeting right: only its words, never a redraw, which would clear a weight being typed |
| `js/ui/panels.js` | `startPlace` says when a page that is opened again has been drawn |
| `js/ui/welcome.js` (new) | The greeting, the sentence and the line |
| `js/ui/today.js` | Places it |
| `sw.js` | `brand/wordmark.svg` and `js/ui/welcome.js` |
| Docs | Decisions, roadmap, screen map, README, `brand/README.md`, CLAUDE.md, the approved pictures |

## Tests

**New, `tests/welcome.test.js`:** every row of the table on a real planned day, with each type of event, a day with jumps only and one with bike work only; that ill, hurt, stopped and finished days have no line, and that no tick before the last changes it; that only the greeting shows with any limit, sore spot, pain yesterday, easing back, low weeks (one, two and three), deload or taper; the hours; names with markup, 30 letters and none; that only today has one.

**New, `tests/loading.test.js`:** the screen is in the page before the app's markup and uses only files from `brand/` that are published; nothing on the way to it going waits for sync or a timer; every failure takes it away or says so on it, a page opened again that can't be drawn among them.

**New in the browser checks:** pictures of loading and of both failures. In `check:motion`: it is there before the app runs and gone after, a tap on Today during its way out counts, the mark ends where the header's is, and with reduce-motion nothing moves.

**Changed:** `load-app.js` may need one more stand-in, and `offline` and `modules` cover the new files by themselves.

**Expected unchanged:** every planning, scoring, season, setup and sync test. If one changes, something is wrong.

## Left for later

- **The light theme (PR 25):** the loading screen has to know the theme before the app runs, and needs `mark-on-light.svg` and `wordmark-on-light.svg`.
- **Start-up time (PR 26)** is measured there. This one only must not add to it.

## The plan's review

A fresh subagent checked this plan against [REVIEW.md](../REVIEW.md). What changed:

| Finding | Now |
|---|---|
| Nine kinds of day could get a cheerful sentence that was untrue or at odds with the advice: deload, early taper, low weeks one and two, pain yesterday, easing back in its milder forms, an awful day before a practice, a started or played day | Turned around: a sentence shows only on a day nothing has changed. Once the day was under way there was to be no line, but the motion check then lost a quick second tick, so now no sentence can be overtaken by the day |
| A "Speed day" can have only jumps, and conditioning can be a bike | The sentence goes by the exercises |
| The next day's name was wrong for camps and pickup | By its own kind, and only what the table lists |
| The loading screen could still stand for ever: a reopened page that fails, an old browser, a request that hangs, an animation that can't run | All four handled, as above |
| A new device of a long-time player could say "Your plan starts today" | It needs the plan's own start date and setup's, both today |
| The minute check could clear a weight being typed | It changes only the greeting's words |
| A page opened again has no logo to fly to, and wide screens have another one | The mark fades, or flies to the left end of the full logo |

## Compared with the image to match

| Difference | Now |
|---|---|
| The logo came last of 101 files, so a fast first visit never showed it | The browser is told to fetch it first |
| Everything else on the board (sizes, gap, the mark's place, the band) | The same, with the band stretched to the phone's own height |

**The `design-critic`** found nothing it had to have fixed, and five things it would. All are done:

| Finding | Now |
|---|---|
| The sentence cut the flight path into loose dots | It is narrower, so the path runs past it |
| It pushed a safety line down to the button | The empty end of the path is shorter when it shows |
| It ran together with the facts above it | More space above |
| *Reload* was small, and in a corner | The main button, under the thumb |
| The failed page looked half drawn | The loading screen itself has the message |

**The quick second tick was lost at first.** The line went with the first tick, and the list moved up under the finger. `check:motion` found it. The line now stays until the day is done.

**A double tap on an answer moved the keyboard to another row.** The second tap already opened nothing, but the line had moved the rows, so a different one was under the finger. `ignoreNextTap` in `js/ui/dom.js` now ignores its press as well as its click.

## The change's review

A second fresh subagent checked the finished change. All five findings are fixed, each with a test:

| Finding | Now |
|---|---|
| A practice two days before a tournament said "Practice is what counts today" over "Ask your captain to shorten practice" | Only the greeting around an event |
| The same words made the warm-up and the Nordics look optional | "Today you train with your team." |
| The day after a sore arm said "Bring a disc" over "Easy throws only for now" | Only the greeting while hard throws wait |
| "While you are fresh" was wrong once the sprints were done | "The fast work comes before the lifts." |
| An error in a browser extension could say "could not load" and leave the page dead | Only the app's own files count, and the page wakes up when the app starts |

## The owner's look

**Approved on 2027-01-01, with one change:** the grey line under the day's length says only where, "Field", "Gym" or "Field and gym" ([decision](../decisions.md#under-the-days-length-only-where)). It had been there since PR 13. "No lifts or hard work", for the days just before a tournament, is now a note under the card, so that it stays in sight.
