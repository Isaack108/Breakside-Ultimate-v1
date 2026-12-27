# Phase 4, PR 2: brand files

[Build order](../roadmap.md#phase-4-build-order), PR 2. Every logo and icon moves to one `brand/` folder, named by use, and the app shows the B3 mark and wordmark from the [brand brief](../brand-brief.md). **Sign-off:** the owner merges it.

## Brief

- **Job:** show at a glance that this is Breakside, without taking attention from today's workout. No new action on any screen.
- **Match:** the header and background of [direction A](../design/today/shots/a-flight-path.png), and the app icon on the [B3 board](../design/brand/round-2/shots/b3.png). [Where each piece goes](../brand-brief.md#where-the-logo-appears).
- **Real content:** the header beside its longest date ("Wednesday, Sep 30") and longest sync message.
- **States to screenshot:** Today at 390, 360, 320 and 1000 px, signed out ("Sign in to sync", which previews can't show), the privacy page, the icon on a phone's home screen in iPhone and Android shapes, and the browser tab at 16 and 32 px on light and dark. No signal: the logo still shows.
- **Parts used:** there is no design system yet. The header, its two pills and the line under it stay as they are.
- **Motion and haptics:** none.
- **Must not change:** saved data, plans, exercise IDs and order, and every word on the screens except the header's name and "Ultimate Training".
- **Done when:** the tests below pass, no console errors on any tab, nothing scrolls sideways at 320 px, and the logo loads with no signal.

## What changes for the player

- **App icon and browser tab:** the B on near-black.
- **Header, on a phone** (up to 560 px, the width the app already uses): the mark alone. The B is 28 px high, as the brand brief says. The mockup drew it at about 23 px, because its file had empty margins. The two pills sit to its right, so the workout starts about 60 px higher. On phones under 375 px wide, the pills take two lines beside the mark.
- **Header, on a wide screen:** the mark beside the wordmark, 40 px high. That makes the wordmark about 170 px wide, above the 120 px where its cut turns to noise. We tried 34 px first, and the cut looked scratchy on an ordinary monitor.
- **"Ultimate Training" goes.** The heading is still "Breakside" for screen readers, said once.
- **Background:** `#12161A` becomes the brand's near-black `#0B0F10`, in the page as well as the theme color. The theme color paints the phone's status bar, so changing it alone would leave a band across the top. Every other color waits for PR 3.
- **Privacy page:** the logo at the top, 40 px high. Its words don't change.
- **An installed iPhone app keeps its old icon** until it is removed and added again, and removing it deletes a signed-out player's data. The README says to back up first.

## The folder

| File | Used for | Published now |
|---|---|---|
| `logo.svg` | Mark beside wordmark, on dark | Header on wide screens, privacy page |
| `mark.svg` | Mark, on dark | Header on phones |
| `wordmark.svg` | Wordmark, on dark | |
| `logo-on-light.svg`, `mark-on-light.svg`, `wordmark-on-light.svg` | The same, for the light theme | |
| `mark-on-teal.svg` | Finishing a day, a new week on plan | |
| `wordmark-small.svg` | Under 120 px wide, with no cut | |
| `mark-one-color.svg` | Print | |
| `tab-icon.svg`, made into PNGs at 16 and 32 px | Browser tab | The PNGs |
| `app-icon.svg`, made into PNGs at 180, 192 and 512 px | Home screen | The PNGs |
| `app-icon-maskable.svg`, made into a PNG at 512 px | Android, which crops it | The PNG |
| `README.md` | What each file is for and how to swap one | |

- **Swapping a logo:** replace the file and keep its name. Any proportions work, because the app sets only the height. For icons, replace the SVG and run `npm run icons`, which makes the PNGs (`tools/render-icons.mjs`), or replace the PNGs too.
- **Only the files a screen uses are published.** The rest are added to `sw.js` by the pull request that first shows them.
- **What a designer delivers that no screen needs yet** (stacked logo, one-color logo and wordmark, flight path) has its file name in the brand brief, so it is settled once.
- **`icons/` is deleted.** The concept files in `docs/design/brand/` stay as the record.

## Fixed on the way

- **The B sits left of the middle in the concept app icon,** by 7% of its width. The new icons center it.
- **The concept wordmark is cut off at the right:** its drawing area is narrower than the last E. The new files show all of it.
- **The mark's empty margins go,** so 28 px high means the B is 28 px high.
- **The browser-tab icon has a wider cut,** because the brief says the cut may close up at that size.

## Not in this pull request

- New type, or any other color (PR 3)
- The loading screen (PR 24), and light-theme logos on screen (PR 25)
- Any redrawing of the B3 mark or the wordmark

## Tests

No plan, score or saved data changes, so no research section applies.

New, in `tests/brand.test.js`:

- every logo and icon that the pages and the manifest use comes from `brand/`, and none is drawn in the header or the privacy page
- each PNG has the size its name and the manifest say
- the header is one heading, read out as "Breakside" once
- the logos need no font, script or other file, so they work as pictures
- the theme color, both pages' backgrounds and the manifest are the same color
- `brand/README.md` lists every file in the folder

Expected to change:

| Test | Why |
|---|---|
| `offline.test.js`: files the page asks for | Also checks pictures, and the privacy page |
| `offline.test.js`: copy of the project, release name | `icons/` is now `brand/` |
| `privacy.test.js`: nothing from another site | Its icon links and picture now come from `brand/`, and nothing else is allowed |
| `firebase/app.emulator.mjs`: deleting an account | It opens an icon as a blank page; only the address changes |

## Docs to update

README (folder table, the iPhone icon), CLAUDE.md (`npm run icons`, `brand/`), the brand brief (file names), the decisions (the background color, the header, the two faults in the concepts) and the roadmap (PR 1 done, Phase 4 started).
