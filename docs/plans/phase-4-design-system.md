# Phase 4, PR 3: design system

[Build order](../roadmap.md#phase-4-build-order), PR 3. One set of colors, text sizes, spaces, icons and basic parts that every later screen is built from. Today's screens pick up the new colors, type and icons. **Sign-off:** the owner merges it.

## Brief

- **Job:** make every screen look like one app, readable outdoors and by color-blind players. No new action, and nothing moves to another place.
- **Match:** [direction A](../design/today/shots/a-flight-path-full.png) for color, type, buttons, rows and the icons at the bottom. [Rules for every screen](../specs/screen-map.md#rules-for-every-screen) 4 and 5.
- **Real content:** a speed day with 10 exercises, the longest exercise and event names, a day with nothing on it, and all six pillars side by side.
- **States to screenshot:** at 390 and 320 px, 27 states: Today (training, lifts, speed, Lighter, Easy with limits, practice, game, tournament, off, all done, new player), an open exercise, the rest timer, This Week, Calendar, Athlete, Exercises, Guide, six sheets, the privacy page and the sample page. The sample page also in the light theme.
- **Parts used:** this pull request makes them.
- **Motion and haptics:** none added. PR 4 does both. Two durations are named here for it.
- **Must not change:** plans, scores, saved data, exercise IDs and order, and every safety sentence. No safety note may get smaller, paler or hidden.
- **Done when:** the [list below](#done-when) passes.

## Done when

From the [roadmap](../roadmap.md#design-system-done-when), with how each one is checked. All of it on dark and with the light theme's colors.

| Must be true | Checked by |
|---|---|
| **Text passes WCAG AA:** 4.5:1, or 3:1 for text of 24 px and up, or 18.66 px and bold. Every text color on every background the system allows, including on buttons and dimmed text | `tests/design.test.js`, from the colors themselves, and axe-core on every screen |
| **No text is dimmed by making it see-through,** which would slip past that | `tests/design.test.js` |
| **Icons and shapes that mean something reach 3:1** | `tests/design.test.js` |
| **Every pillar color comes with its icon or name,** everywhere | The app can draw a pillar color only through one function, which always adds the icon. A test fails on any other use |
| **Color-blind players can tell the pillars apart:** in red-, green- and blue-blind sight and in gray, on the sample page and Today | Looked at in Chrome's simulation (`npm run check:screens -- --sight`): **Prevention next to Orange first,** then Skill next to Blue, then the closest pair of each theme. `tests/design.test.js` also keeps the measured differences from slipping |
| **`npm run check:screens` passes:** no accessibility or console errors, no sideways scroll, no tap area under 44 px, at 390 and 320 px | Itself |
| **A new screen can't use its own color, text size or spacing** | `tests/design.test.js` |
| **One icon set, with its license** | `tests/design.test.js` |

The simulation pictures go in the sign-off pack.

## What changes for the player

- **Type:** Instrument Sans for text and Big Shoulders for titles and numbers. Inter, Oswald and the typewriter font go. Six text sizes replace 18. The smallest is 13 px, up from 9.5 px.
- **Color:** near-black, one teal, and the six pillar colors as accents. Teal means "do this", "chosen" or "done". It replaces green, blue and teal, which all did parts of that.
- **Safety notes and warnings** are in full-strength white, not orange or blue. Orange now only means Strength, and white is the easiest to read in the sun.
  - **With a warning icon, at 13 px or more:** what a low check-in, a return, a hard practice, a warm-up or a limit changes, what to do about illness, pain or a hit to the head, and the line about seeing a physio
  - **White text without one,** because every row can have them: the sprint, throwing and order notes, and the effort cap. The line about the day is white too
  - **Banners:** a warning has an outline and the triangle, news has an "i" and no outline, and a recovery week is good news, not a warning
- **Red for errors, missed days and Skip** is its own pinker shade, always with an icon and words. The Speed pillar keeps the other one.
- **A chosen answer has a teal outline and bold words.** The solid teal fill is for the button to press next, and for a ticked box.
- **Each exercise shows its pillar's icon** where it had a colored bar, and its sets and reps in full white. The week's tally and the exercise list do too.
- **Nothing else is told by color alone:** messages at the bottom of the screen, the Easier and Skip tags, a stage or test that is done, and the exercises that are locked get an icon or words. The rings and bars that fill up are teal at every value.
- **How hard a game is** shows as five bars, one to five of them raised, not a green, blue, orange or red dot. Those were the pillar colors with another meaning.
- **The calendar** marks events, taper, recovery days, days off, done and missed with icons, with a key below. It had only colored dots and bars. Today's date is in a white pill, and the chosen day has the teal outline.
- **Sheets** rise from the bottom of a phone screen, with the buttons in reach. They still open and close the same way.
- **Bigger tap areas:** every button and tick box is at least 44 px to the finger.
- **Symbols such as ⇆ ▦ 🔒 ☁** become icons from one set.

**Pillar names stay** (Red, Orange and so on) on today's screens, because the guide and the week's text explain the plan with them. PR 5 brings [the real names](../specs/screen-map.md#names) everywhere, as the owner asked at sign-off, and PR 22 rewrites the guide.

## The colors

Every shade was searched for by computer: at least 4.5:1 on all three backgrounds, and as far apart as possible in every kind of sight. Then we picked by eye, close to the mockup.

| Pillar | Now | Dark | Light theme |
|---|---|---|---|
| Red (speed) | `#C6413E` | `#FF6459` | `#C4344A` |
| Orange (strength) | `#E08A34` | `#FF9F1C` | `#622F1B` |
| Prevention | `#D8C24A` | `#FFF27D` | `#755E01` |
| Recovery | `#4C9A6A` | `#B4E0A8` | `#25764E` |
| Blue (conditioning) | `#3E7CB8` | `#86CBF2` | `#165AF5` |
| Skill | `#8A6FD1` | `#AD7DF7` | `#4B196F` |

How different a pair looks (CIEDE2000, bigger is easier to tell apart), in the kind of sight where it is worst:

| Pair | Now | Dark | Light theme |
|---|---|---|---|
| **Prevention and Orange** | 8, green-blind | 13, green-blind | 14, green-blind |
| **Skill and Blue** | 4, red-blind | 14, green-blind | 17, blue-blind |
| Closest pair of all | 4, Skill and Blue | 11, Red and Orange, green-blind (16 now) | 10, Red and Prevention, green-blind |

**Red and Orange get closer than they are now,** from 16 to 11. That is the price of moving the two pairs that were nearly the same, and 11 is still easy to see side by side.

The alert color is `#FF9DB0`, and `#8F0F3C` in the light theme. It is 16 and 12 from Red, but only 6 and 7 from Orange when green-blind. It is only ever an X, a triangle or a line of words, and never beside a pillar without its icon.

**In gray some pairs still match:** Red and Skill in the dark theme, and Red, Blue, Green and Prevention in the light one. Six colors that all pass AA can't also have six clearly different brightnesses. The icon and name do the work there, which is why they are never left out.

**A pillar color is never a background or a tint,** because a pale tint of two pillars looks the same.

The light theme isn't shown in the app until PR 25. Its colors are here so that every part is built with both.

## How it is built

- **`css/tokens.css`:** the fonts and every color, text size, space, corner and duration, for dark and light. Nothing else in the app may contain a raw one, except the status bar's color in the page heads and `manifest.json`, which can't read a variable.
- **`css/system.css`:** the parts: buttons, choices, fields, rows, notes, pillar icon, level bars, sheets, icons.
- **`js/ui/icons.js`:** draws an icon, a pillar's icon with its name, and the level bars. It is the only place that sets a pillar color.
- **`vendor/tabler/icons.js`:** only the Tabler icons in use and our own disc, as code, with the license. Drawn straight into the page, so a redrawn screen never blinks while a picture loads. `node tools/vendor-icons.mjs` makes it. The package isn't added to the project, because it holds 5,700 icons and every test run would download it.
- **`docs/design/system.html`:** the sample page. It is for review and isn't published.
- **Today's styles stay in `breakside.html`,** using the new colors and text sizes. Their spacing stays as it is, because each of those screens is replaced later. A test counts the raw spaces left there and in `js/`, and the count may only go down.
- **The engine stops holding colors.** `COLORS`, `GAME_LEVELS` and the check-in bands in the planner's files lose theirs. Nothing saved holds one.

## Not in this pull request

- Motion, haptics and the reduce-motion switch (PR 4). The existing fades stay
- New layouts, new pillar names, or fewer boxes on today's screens (PRs 5 to 21)
- Switching to the light theme, or light logos (PR 25)
- Text at 200% (PR 26). Text sizes are set so that a larger browser text size already works

## Tests

No training rule changes, so no research section applies. **No plan, score or saved data may change:** every planner and scoring test must pass untouched.

New: `tests/design.test.js`, as in [Done when](#done-when), and `npm run check:screens`.

Expected to change:

| Test | Why |
|---|---|
| `brand.test.js`: one theme color | The background color moves from the pages to `css/tokens.css` |
| `offline.test.js`: files the page asks for, licences, copy of the project | New `css/` and icon files, and the new fonts' licences |
| `build.test.js`: what Build has added so far | A check icon with "Started" read out replaces ✓ |
| `deload`, `lifting`, `repeat-sprints` and `taper.test.js`: the sets and reps on a row | They have their own tag now. The numbers are the same |
| `firebase/app.emulator.mjs`: its local server | It has to serve stylesheets now |
| `modules.test.js`: preloaded files | The icon file is preloaded too |
| `privacy.test.js`: no script and nothing from another site | The page now loads `css/tokens.css`. Its words don't change |

## Sign-off pack

Changed screens at 390 px beside the old ones and the image to match, the sample page in both themes (it isn't in the preview), the color-blindness pictures, the preview link, and the choices below for the owner to confirm. No recording, because nothing moves.

## Docs to update

README, CLAUDE.md, the in-app guide where it names a symbol or color, the decisions, the roadmap (PR 3 done after the owner's yes), `screen-pr`, and the brand brief's sentence on accent colors if needed.
