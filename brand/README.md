# Brand files

Every logo and icon the app uses. **To replace one, keep its file name.** No code changes. What the logo is and why is in the [brand brief](../docs/brand-brief.md).

| File | Where it goes | In the app now |
|---|---|---|
| `logo.svg` | Mark beside wordmark, on dark | Top of the page on wide screens, privacy page |
| `mark.svg` | Mark alone, on dark | Top of the page on phones, loading screen |
| `wordmark.svg` | Wordmark, on dark, at least 120 px wide, and better from 170 px | Loading screen |
| `wordmark-small.svg` | Wordmark under 120 px wide, with no cut | |
| `logo-on-light.svg`, `mark-on-light.svg`, `wordmark-on-light.svg` | The same, on light backgrounds | The same places, in the light theme |
| `mark-on-teal.svg` | Mark on full teal, for finishing a day and a new week on plan | |
| `mark-one-color.svg` | Print and embroidery | |
| `tab-icon.svg` | Browser tab. Its cut is wider, so it shows when tiny | As `tab-icon-16.png` and `tab-icon-32.png` |
| `app-icon.svg` | Phone home screen. Square and filled to the edges: the phone rounds the corners | As `app-icon-180.png`, `app-icon-192.png` and `app-icon-512.png` |
| `app-icon-maskable.svg` | Android, which may crop it to a circle. Keep the mark inside the middle 80% | As `app-icon-maskable-512.png` |

## Rules for a new file

- **SVGs:** outlines only, with no text, fonts or links to other files. Trim logos to their edges, because the app sets only the height. Any proportions work.
- **Icons:** replace the SVG, then make the PNGs from it. On your own computer, run `npm install` and `npx playwright install chromium` once first:

  ```bash
  npm run icons
  ```

  Or replace the PNGs too, at the size in their name.
- **Check it:** `npm test tests/brand.test.js`, then look at the app and at the PNGs. The test can't tell when a PNG was made from an older SVG.

**A new file name, or one that no screen used before, does need code:** add it to `FILES` in `sw.js`, or it isn't published.
