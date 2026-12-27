# Phase 4, PR 4: motion and haptics

[Build order](../roadmap.md#phase-4-build-order), PR 4. **Sign-off:** the owner merges it, after trying it on a real iPhone and Android phone.

## Brief

- **Job:** every tap gets an answer at once, and everything that changes moves from where it was to where it goes. No new action on any screen.
- **Match:** the [motion table](../specs/screen-map.md#motion-and-haptics). For the finished day, the teal and giant numerals of [direction B](../design/today/shots/b-jersey-full.png). Everything else keeps the look [approved in PR 3](../design/approved/).
- **Answers the owner's feedback 1, "It still feels static":** every row of that table that today's screens have gets motion on those screens, not on a sample page. The table below says where.
- **Real content:** the speed day (10 exercises), a five-exercise lift day, a 28-day calendar, a player who has never ticked anything.
- **States to screenshot:** Today with one tick, all done, done on an Easy day, the rest timer running and at Go, the vibration setting, week, light theme. 390 px, and 320 px for the done block.
- **Parts used:** the design system. New: the done block, the disc of the rest timer, the tab marker, the ring that marks the next exercise. Nothing existing says "finished", "time left" or "this one next".
- **Motion and haptics:** the whole pull request. With reduce-motion on, every screen looks the same as when the motion has ended.
- **Must not change:** plans, scores, saved ticks, exercise IDs and order, the words and strength of safety notes, the rest timer's beep and vibration.
- **Done when:** the checks under [Tests](#tests) pass, and the owner has tried both phones.

## What moves on today's screens

| Moment | On screen now |
|---|---|
| Changing tab | A pill behind the tab's icon slides to the new one, and the page fades in quickly |
| Changing day, week or month | The old page slides out as the new one slides in, from the side the player is heading to. *Prev*, *Next* and the tabs stay still, so they can be tapped again at once |
| Opening a day, an exercise's how-to, the weight form, the week's setup, a how-to in the bank | It unfolds, and what is below moves down. Closing is the reverse. The arrow turns |
| Sheets | Rise from the bottom and drop away |
| Pressing any button | It gives a little and springs back |
| Ticking | The mark springs, a line draws through the name, the bar and the count run up, and a teal ring moves to the next exercise |
| Work added, removed or swapped (check-in, limits, a day changed, a swap, another device) | Rows close up or open in the list. A swapped one slides in |
| Rest timer | The bar rises, and a disc in it drains. At zero the disc fills and springs |
| Finishing a day | *Mark all done* opens into a teal block with giant numerals, and a disc flies its path across it, in under a second |
| Progress | Opening Week or Athlete runs the ring, bars, numbers and check-in lines up from zero |
| Messages | Drop in from the top and leave the same way |

**Not possible yet:** the title growing into the player (PR 7), a new week on plan (PR 19), and *Set done* and *Finish* (PRs 7 and 14).

**The finished day.** The block stays all day, so it isn't lost with reduce-motion on or when the day is opened again. It never covers anything, and a tap anywhere ends the flight and does what it was meant to.

| | What shows once everything is ticked |
|---|---|
| **A training day, today** | The teal block. The disc flies only when a tap on this phone ticked the last exercise, not on opening the day or when another device did it |
| **Today, with pain, illness or a sore spot** in the check-in, while easing back after time away, or with an injury limit set or raised today | One plain line, "Day done." No teal, no flight, no longer buzz |
| **Practice and game days** | Nothing new. The app can't know whether the game has been played, and part of the list is optional or comes after it. *Finish* (PR 14) asks |
| **Rest days, days with only Recovery, other dates** | Nothing new |

- **A Lighter or Easy day for tiredness alone gets the block.** Easy days count as following the plan, and leaving it out would reward skipping the check-in.
- **A player with an older injury limit gets it too:** training within limits is following the plan.
- *Mark all done* used to say "Nice work — day complete" on every day, after pain and before a game too. Now it says "All ticked." where there is no block to see, and nothing where there is one.
- This is only about looks, and changes no advice.

**"The next one takes focus"** is the box of the first exercise that isn't ticked: its edge turns teal. When you tick, a teal ring runs from that box to the next one. Only on today, never on Recovery, and never on a practice or game day, where some work waits until afterwards. The keyboard's outline stays outside the box, so the two can be told apart. Keyboard focus also stays on the box you ticked: today it is lost, because the list is redrawn.

## How it is built

- **`js/ui/motion.js`**, one module, about 200 lines. Screens call it and never animate by themselves:
  - `watch(el)` remembers what is on screen before a redraw, and returns a function that plays the difference after it. The screens replace their HTML, so nothing could move until now.
  - `fold(el, open)` for what opens in place, `glideTo(el)` for scrolling, `countUp`, and `leave(el)`.
- **No library, and no View Transitions.** The browser's Web Animations and CSS do all of it. This departs from "View Transitions and CSS first" in the [roadmap](../roadmap.md#motion) and the owner's preferences, so the sign-off pack says so. A view transition puts a picture over the page and stops taps until it ends. Quick ticks down a list are the app's most common taps, and handing a caught tap on to the button below can't be trusted on an iPhone. Moving the real parts has no such problem, and works on older phones too (Web Animations: iOS 13.4, Chrome 84).
- **What moves is the thing itself.** A row that opens grows in height, so what is below moves with it and a tap lands on what is under the finger. For a row that leaves, a copy closes in its place for a quarter of a second. Copies can't be tapped, read out or found by the app: no handlers, no ids, `inert` and `pointer-events:none`.
- **Durations and springs are tokens:** `--fast`, `--slow`, `--flight`, `--ease`, `--spring` (`linear()`, with a plain curve for browsers without it), `--press`.
- **One switch.** With reduce-motion on, `css/tokens.css` sets every duration to 0 and `--press` to 1. `motion.js` reads the same values, so CSS and scripts can't disagree. Under it, no copies are made, scrolling jumps, numbers show their final value, and the timer's disc steps once a second with its number. Where a browser can't say (or in the tests' stand-in page), nothing moves.
- **Drawing never waits for motion.** Saving, ticking and redrawing are done before anything moves.

**`js/ui/haptics.js`:**

- **Android:** `navigator.vibrate` with 15 ms for a tick, 25 ms for a saved set, and a short pattern for a finished day.
- **iPhone:** an invisible `<input type="checkbox" switch>` over the tick boxes, *Mark all done*, and *Save set* once there is a weight to save, so a refused save never feels like a success. It is added only where the browser has switches, isn't read out and isn't reached by keyboard. The tap goes on to the button itself.
- **From Safari's source** ([CheckboxSwitch.cpp](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/html/CheckboxSwitch.cpp), read 2026-12-27): it ticks before the page hears of the tap and needs a real one. It also treats the start of a touch as its own, so **a swipe that starts on a switch might not scroll, or might count as a tap.** So it covers only the box's 44 px, a touch that moves over 10 px never ticks anything, and swiping from a box is part of the owner's phone test. **If scrolling from a box is blocked, the switch comes off the tick boxes** before this merges.
- **Off switch:** a "Vibration on taps" card on the Athlete tab, on phones that can do it (not Firefox, which says it can and doesn't). On Android it adds that the rest timer still buzzes when it ends. The choice stays on that phone (`metaSet`), because another phone may differ. The previous version ignores it. `privacy.html` lists it.

## Not in this pull request

- Dragging sheets or pages with a finger, a page that slides in over a tab, and motion for screens that don't exist yet
- Rearranging today's screens
- Sounds

## Tests

No plan, score or synced data changes, so no research section applies and `test:firebase` runs only in GitHub.

New `tests/motion.test.js`, on the files and on functions that return HTML or a word, because the tests' stand-in page draws nothing:

- with reduce-motion on, every duration in `css/tokens.css` is 0 and `--press` is 1
- only `motion.js` starts an animation, a smooth scroll or a frame loop, or reads the reduce-motion setting; only tokens time anything in CSS; nothing repeats forever
- what a finished day shows, one test for each: a normal, Lighter and Easy day; pain; illness; a sore spot in the leg and in the upper body; easing back; a first limit today; an older limit raised today; an older limit left alone; practice, game, rest and past days
- which exercise is next: the first unticked today, never Recovery, none on a practice or game day
- haptics: the right length for each, nothing when turned off or unsupported, and no switch outside Safari

New `npm run check:motion` (Chromium, both settings), which also records the videos later sign-offs need. It runs in the session, like `check:screens`, not on GitHub:

- two ticks 60 ms apart both count, and a tap during a page slide, a closing row, a sheet closing and the flight counts
- the flight ends within a second, and at a tap
- after motion ends, the page is the one a reduce-motion player sees, with no copies left
- with reduce-motion on, nothing animates at any step
- with the iPhone switch forced on: one tap gives one tick, a swipe gives none, and neither the keyboard nor a screen reader finds it. Chromium has no such switch, so the feel, and scrolling, are for the phone test

Expected to change:

| Test | Why |
|---|---|
| `design.test.js` | The switch is invisible (`opacity:0`), which it bans; allowed for that one class. `motion.js` fades with keyframes in the CSS, so scripts still never say "opacity" |
| `privacy.test.js` | The page's words and date |
| `offline.test.js`, `modules.test.js` | Only if they count files |

No training test changes. Docs: decisions, roadmap, screen map, README, in-app guide, CLAUDE.md, the `screen-pr` skill and the sample page.
