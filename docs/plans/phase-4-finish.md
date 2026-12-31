# Phase 4, PR 14: Finish

[Build order](../roadmap.md#phase-4-build-order), PR 14. **Sign-off:** auto-merge stays off and the owner looks first.

## Brief

- **Job:** "What did I do today, and how hard was it?" The one next action is to answer *How hard was that?*, or skip it.
- **Match:** [the finished day](../design/approved/today-all-done.png) for the page, and [direction B](../design/today/b-jersey.html) for the big moment: full teal, the trail's two deep curves, a dark title and one giant number. Screen map: [Finish](../specs/screen-map.md#finish).
- **Owner feedback:** point 36. The celebration covers the whole Today screen, on top of each exercise's own tick. The disc flies across and lands, the screen is full teal, and the number is as large as it goes. It ends within a second, every tap goes through it, and with reduce-motion it is a still picture. Point 1 (static): the teal grows from the tap that finished the day and becomes the block on the page.
- **Real content:** a Strength day of 5 exercises, a two-digit count, "Speed and strength done" at 320 px, a practice day whose only app work is the warm-up, and a practice with nothing ticked.
- **States to screenshot:** the still celebration; done with the question open, answered and being changed; an Easy day; practice, game, pickup and tournament finished; plain after pain, a sore spot, a new limit and a skip; stopped; practice before it is answered; a past day. 390 and 320 px, both themes.
- **Parts used:** the teal block, `.choice`, `.row.tap`'s look, `.link`, `fold`, `.title-l`. New: the full-screen version of the teal block, because nothing else covers the screen in motion; and a scale of ten answers in two rows of five.
- **Motion and haptics:** the teal grows from the finishing tap while the disc flies its curve and the number springs up (650 ms), then everything shrinks into the block on the page (300 ms). It says that the day is finished, and where to find it. The finish buzz stays. Reduce-motion: the landed picture for about a second, with nothing moving.
- **Must not change:** plans, scores, exercise IDs and order, safety wording, how ticks are saved, and `sessionRpe` as a number from 1 to 10 in `readiness:<date>`.
- **Done when:** the checks under [Tests](#tests) pass.

## What changes for the player

1. **The title says so:** "Strength day done". Resting up becomes "Done for today", and a tournament of several days "Day 1 done". There is no separate Finish page: point 36 puts the celebration on Today, and the day can be finished by the player, by ticks or by *Mark all done*.
2. **The celebration fills the screen,** for the tap that finished the day and only on that phone. Opening the day again shows only the block. Plan's list keeps its own small flight.
3. **The block has what was done:** the number, "exercises", and on those days "and practice" or "and a game". No minutes or sets: the app doesn't measure them.
4. ***How hard was that?*** is ten buttons, "1 easy" to "10 all out", instead of a number to step up and down. Once the day is done it is open by itself, with *Skip*. Before that, after skipping, and on past days it is one row, *Add* or "7 of 10", that opens in place. An answer can be changed or cleared there. The words name the day: *How hard was practice?*, *the game* or *pickup*, and that the whole day counts together.
5. **Practice, game, tournament and pickup days can be finished.** They end when nothing the app asks for is left and either the work after it is ticked or the effort is answered (`isDayOver`, as now), **and some of the warm-up was ticked**, if there was one.
   - Without that, the day stays as it is today: the answer is kept, and the main button still offers the warm-up. An answer tapped by mistake, or given before the practice was added to the day, never takes a warm-up away.
   - The answer doesn't change `sessionOver` either. "After practice, not before" stays on the button until that work has begun.
   - Everything asked for is ticked: the celebration. A throwing drill isn't asked for on these days, so it never counts.
   - Something left unticked, or nothing was asked: one plain line, "You did 3 exercises and practiced." or "You practiced."
   - Where the only work is the warm-up, the question stays a closed row, because the app can't know when the practice is over. Where there is work after it, ticking that opens the question.
6. **No celebration, as before,** after pain, illness, a sore spot, on the way back from time away, or on the day a limit is set. Also not on any Easy practice, game, tournament or pickup, where the advice was to throw and walk only. The title says "done", with one line, "You did 5 exercises.", and *Set limits*. **Someone told to rest first,** ill or hurt, gets no finish at all on a practice or game day: "See below when it is safe to train again" stays.
7. **A day whose last exercises were skipped because they hurt now ends too,** plainly, if at least one was done. Until now Today went on as if work were left.
8. **Stopping wins over finishing.** After *Stop for today*: "You did 3 exercises, and they are saved." (nothing about exercises if there were none) with the same advice, *Set limits* and *Carry on*. The effort is one closed row there, never a question in the way.
9. **For a screen reader:** "Strength day done. 5 exercises." The celebration itself is hidden from it. If the finished button had the keyboard, it goes to the title.

## Choices to record

- The finish is the top of Today, not a page.
- A practice or game is finished by its effort answer. The app doesn't ask "Did you play?" as well.
- Ten whole numbers. Half steps saved before still show as "7.5 of 10".
- *Skip* is remembered on the phone for that day and doesn't sync.
- Taps go through the celebration, as the owner asked, but not to the effort answers, which can't be seen under it: a tap meant to end the celebration must not save an answer.
- The celebration covers toasts for its second. *Undo* is there for five more.

## Build

- `css/tokens.css`: `--finish` (650 ms, 0 with reduce-motion) and the giant number's size.
- `js/ui/motion.js`: `fillScreen(html, block, title, from)`. It draws a fixed, `aria-hidden` cover with no pointer events, and removes it on any tap or key, on time out, or at the end.
- `js/ui/day-end.js`: `dayEnd` for session and pickup days; the celebration chooses the full screen on Today.
- `js/ui/day-words.js`: `finishedTitle`, `dayDoneWords`.
- `js/ui/effort.js` holds the planner's effort words already, so the question goes in a new `js/ui/day-effort.js`, with its `modulepreload` and `FILES` lines.
- `js/ui/today.js`, `js/ui/player.js`: draw and wire it. The finishing tap's double is ignored.
- One device-only key, `effortSkipped`, on `privacy.html`.

**Research sections:** none. No training rule, dose or plan changes. No rule reads the session effort.

## Tests

**Expected to change:**

| Test | Why |
|---|---|
| `motion.test.js`: plain line, practice and game days, the token list | "Day done." now says what was done; those days can end; `--finish` is new |
| `player.test.js`: a day with a skip, the stopped line | They end plainly, and say how much was saved |
| `today.test.js`: the effort question's markup, place and order | Ten buttons instead of a stepper |
| `privacy.test.js` | The new key |

**New:** every kind of day ends as in the table above, and only after its answer; an answer without the warm-up never ends a practice day or hides the warm-up; titles for every kind; saving, changing, clearing and skipping, with the check-in untouched; the previous version reads the saved answer. In a browser: it is over within a second, a tap goes through and ends it, a double tap on the last *Done* answers nothing, reduce-motion stands still, the block is where the celebration lands, and it doesn't play again on a second look.

**`check:motion`** waits for the small flight on Today, so those checks move to the full screen.

**No plan or score changes** are expected, so the plan comparisons aren't run.

## Docs

README, the in-app guide, `docs/decisions.md`, the screen map, the roadmap, `privacy.html`, `docs/design/system.html` and `CLAUDE.md`.

## Left for later

The week's celebration (PR 19), *Change today* (PR 15), and effort in Progress (PR 20).

## What the reviews of the finished change found

**The design critic** (all "Must fix" done):

- The number wasn't giant on a small phone. It now stands beside the disc there.
- One thin curve instead of the two broad ones in the image to match. Both are there now, and run out into the disc as the picture shrinks.
- The season question competed with *How hard was that?*, so it waits.
- **Left as they are,** because the owner approved them in earlier pull requests: the outline of a chosen number (the check-in's), the gray of "Does anything hurt now?", "9 moves" in the rows, and the gaps between the sections.

**The change review** (all fixed, each with a check in `tools/check-motion.mjs` or `tests/finish.test.js`):

- A double tap on the day's last drill could save an answer or undo the finish.
- A tap to end the celebration could hit "Tap here to undo", or untick an exercise.
- Quick taps on *+30 s* were lost.
- A camp or tryout was called "the games".
- Ending the celebration early left the page scrolled down.
- Two places still said "session effort".

**Found while recording it:** when the player slid away, the browser counted the screen as almost twice as tall for a moment, and the giant number jumped out of sight. The celebration now has a fixed size.

## Asked for after the preview

- **Confetti after the disc's flight** (point 39). [How it works](../decisions.md#a-finished-day-is-the-top-of-today-and-a-practice-ends-with-how-hard-it-was).
