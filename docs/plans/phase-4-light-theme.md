# Phase 4, PR 25: light theme

[Build order](../roadmap.md#phase-4-build-order), PR 25. **Sign-off.** The player can pick dark, light, or the same as the phone. No training rule changes, so no research section applies.

## Brief

- **Job:** *Theme* in *You* answers "can I read this in bright sun?" The one action is picking a theme, and the page changes with the tap.
- **Match:** the light sample page the owner approved, `docs/design/approved/design-system-light.png`, and for each screen its own approved picture in dark: same layout, other colors. Screen map: [You](../specs/screen-map.md#you) and [Loading](../specs/screen-map.md#loading).
- **Real content:** a speed day with limits, a practice day, a finished day, the longest names, and a new player's first screen.
- **States to screenshot:** the *Theme* page with each choice, *You*'s list, loading, could not load, Welcome, the privacy page, and every other screen in light at 390 and 320 px. One with an iPhone's status bar.
- **Parts used:** the light colors from PR 3, `.choices`, the `-on-light` logos in `brand/`. New: a dark strip behind an iPhone's status bar, because its clock is always white there, and a veil for the change of colors.
- **Motion and haptics:** the page takes on its new colors under a veil of the old background, which fades in 250 ms and takes no taps. Reduce-motion: it changes at once. No buzz: it is a setting, like the others in *You*.
- **Must not change:** anything for a player who doesn't touch the setting, also on a phone that is set to light. Saved data that syncs, every layout, every safety line, and how soon the loading screen shows.
- **Done when:** the tests below, `check:screens` in both themes and `check:motion` pass; no frame of the app is drawn in the wrong theme; and every logo is readable in both.

**The owner's feedback.** "Dark by default, with a light theme to choose for sunny fields" ([preferences](../owner-preferences.md#phase-4)): so *Dark* stays the choice until the player picks another, and the page says what light is for. Point 1, the app felt static: the whole page answers the tap. Point 8, the triangle is only for safety: it has none here.

## What changes for the player

- **A *Theme* row in *You*,** first under *App*, with *Dark*, *Light* or *Same as phone*. One tap sets it, and the page shows it at once.
- ***Same as phone* follows the phone** while the app is open too, such as when it turns dark in the evening.
- **It is for that phone only,** like the vibration and the rest alert: a phone at the field and a laptop at home may differ. It isn't in a backup, and deleting this device's data sets it back to dark.
- **The loading screen has the right theme from its first frame,** and so has *Breakside could not load*.
- **Logos have their version for light backgrounds** in the header, on Welcome, on the loading screen and on the privacy page.
- **The phone's own bar** at the top has the page's color on Android, except on the privacy page. In the installed app on an iPhone it is a near-black strip on light, because the clock and battery there are always white.
- **The privacy page opens in the theme the app has.** Opened from anywhere else it is dark, as now.

## How

| File | Change |
|---|---|
| `breakside.html` | A short script in the head, before the style sheets. It reads the choice, sets `data-theme` and the phone's bar color, and listens to the phone. `window.showTheme` is the only place that decides the theme. Each logo is there twice, `on-dark` and `on-light` |
| `js/ui/theme.js` (new) | The row's value and the page. It saves the choice with `metaSet('theme', …)` and calls `showTheme` |
| `js/ui/motion.js` | `recolor`: the veil. `liftLoading` takes the mark that shows |
| `js/ui/you.js` | The row and its page |
| `js/ui/setup.js` | Welcome's logo, twice |
| `js/app.js` | A tap on a link to the privacy page adds `#light` when the app is light. Once this device's data has been deleted, the theme is read again |
| `css/tokens.css` | The light colors also for `:root:target`, the strip, and which logo shows |
| `css/system.css` | The veil, and the strip on the loading screen |
| `privacy.html` | `id="light"` on the page itself, so that `#light` turns it light without a script. The logo twice. What is saved on the phone: the theme |
| `sw.js` | `js/ui/theme.js` and the three `-on-light` logos |
| `tools/` | `check:screens --light` sets the real setting instead of forcing the colors. New pictures and motion checks |
| Docs | Decisions, roadmap, screen map, README, `brand/README.md`, CLAUDE.md, the guide's page about the phone |

**Why a script in the page:** the app's modules run after the first picture is drawn, and a white flash in a dark gym, or a dark one in the sun, is what this has to avoid. It is plain old JavaScript, so that a browser too old for the app still gets its message in the right colors. If the choice can't be read, it is dark.

**Why not `prefers-color-scheme` in the CSS:** the light colors would be written twice, once for the phone's setting and once for the player's.

**Why not in the synced settings:** they load with the app, which is too late, and would change a second device by surprise.

## Tests

**New, `tests/theme.test.js`:** runs the page's own script. Dark without a choice, also on a light phone; each choice on a light and a dark phone; a choice that can't be read, and storage that is blocked; *Same as phone* follows a change and the other two don't; the bar's color is each theme's `--bg`; the script comes before the first style sheet. Every logo in the pages and on Welcome comes as a pair with the right files, and both are published. The page in *You*: three choices, the picked one pressed, what it saves, and that it isn't in the synced settings or a backup. The privacy page turns light only by its address, and has no script.

**New in the browser checks:** pictures of the *Theme* page, and of light with an iPhone's status bar. In `check:motion`: picking a theme recolors the page, a tap during it counts, the keyboard's place stays, a reload opens in it, the loading screen has it before the app runs, its mark lands on the light mark, and with reduce-motion nothing moves.

**Changed, and why:**

| Test | Why |
|---|---|
| `brand`: the heading is read out once | The heading has two pictures with the name now, and only one shows |
| `brand`: the theme color | The bar's color is changed by the script, so it checks both |
| `loading`: the files it needs, and their empty descriptions | The two light logos |
| `loading`: the page's own script | It is no longer the first script in the page |
| `privacy`: the date and the words | The theme is a new thing kept on the phone |

**Expected unchanged:** every planning, scoring, season, setup and sync test.

## Left for later

- **Android's splash screen stays near-black** in both themes: its color is in `manifest.json`, which can't know the choice. So are the icons.
- **Start-up time (PR 26).** This adds one short script and three small files. PR 26 measures it.
- **The privacy page can start dark on a slow first visit,** because the address only counts once the page has all arrived. From the app it comes from the offline copy.

## The plan's review

A fresh subagent checked this plan against [REVIEW.md](../REVIEW.md). What changed:

| Finding | Now |
|---|---|
| Deleting this device's data left the app light until the next start | The theme is read again once the data is gone |
| The veil would show when no color changed, such as from *Dark* to *Same as phone* on a dark phone | It compares the two backgrounds. When the phone changes by itself there is none |
| The strip under an iPhone's clock could lie over the finish, or under a sheet | Its place is checked against every layer, with a picture on a page, a sheet, the finish and the loading screen |
| `check:screens --light` would have drawn the privacy page and the sample in dark and passed | They turn light too, and a screen in the wrong theme fails |
| The privacy page's own bar on Android stays near-black | A known limit, in the decisions |
| Tests that count the loading screen's pictures weren't listed | Listed |
| The privacy page might show dark first on a slow visit | It does, for as long as the page takes to arrive. A known limit |
| Both sets of loading logos are fetched | On purpose: the light pair is 1.8 KB, and has to be there when light is picked and the offline copy is gone. The page asks for all four first. When only a script asked for the light ones, they waited behind the app's hundred files |

## Compared with the image to match

| Difference | Now |
|---|---|
| The sample had the mark for dark backgrounds on white | The mark for light ones |
| Everything else on Today, the player, *You* and *Progress* | The same colors and parts, on every screen and at both widths |

**The `design-critic`** had one thing it had to have fixed, and two it would improve:

| Finding | Now |
|---|---|
| The light loading screen had no logo in its picture | Fixed, and it was real: without the offline copy, the logo waited behind the app's own files. The page asks for it first now, and `check:screens` fails on a picture that isn't there |
| "For this phone only" could be read as being about *Same as phone* | "Your choice is for this phone only." |
| The disc on Today has a thin grey outline on white | Left: it is the disc of the light sample the owner approved, and its outline has over 3:1 contrast |

## The change's review

A second fresh subagent checked the finished change and found nothing serious. All four of its suggestions are done:

| Finding | Now |
|---|---|
| A browser that darkens sites by itself darkened *Light* too | `color-scheme: only light` tells it not to |
| With storage full or blocked, a tap on a theme did nothing and said nothing | It says that it could not be saved |
| A second open tab kept the old theme | It changes too |
| The screen skill said "light theme once it exists" | Put right |

## The owner's look

**Approved on 2027-01-02,** with no changes.
