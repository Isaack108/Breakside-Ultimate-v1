---
name: screen-pr
description: Brief and build loop for a Phase 4 pull request that changes what players see. Use when planning or building any screen, sheet, icon or motion in the Phase 4 build order.
---

# Screen pull request

This adds to the build routine in `CLAUDE.md`. The reasons are in `docs/research/ui-craft.md`.

## 1. Write the brief

First read [the owner's feedback](../../../docs/specs/screen-map.md#owner-feedback-to-address) in the screen map. If it names this pull request, the brief says how it answers each point.

Put this at the top of `docs/plans/phase-4-<name>.md`. Keep it under a page, and link to the screen map instead of copying it.

```markdown
## Brief
- **Job:** the one question this screen answers. The one next action.
- **Match:** the image to match, and the screen map section.
- **Real content:** a typical day, the longest names and numbers, and the emptiest case.
- **States to screenshot:** each one that applies, at 390 px, and the tightest at 320 px.
- **Parts used:** from the design system. Anything new, and why nothing existing works.
- **Motion and haptics:** what moves, what it tells the player, and what happens with reduce-motion on.
- **Must not change:** saved data, exercise IDs and order, safety wording, and what else is at risk.
- **Done when:** checks that pass or fail.
```

**The image to match** is the approved screenshot of this screen, or else the closest one in `docs/design/approved/`, or else `docs/design/today/a-flight-path.html` (`b-jersey.html` for big moments). For a new layout, build it with fixed content first and check that before wiring it up.

**States to consider:** first use, typical, longest, all done, Easy, Lighter, injury limit, rest or off day, no signal, signed out, and light theme once it exists.

## 2. Build

- Build from the design system: values in `css/tokens.css`, parts in `css/system.css`, icons and notes from `js/ui/icons.js`. `docs/design/system.html` shows them all. If one is missing, add it there with a reason. Names that start with `hp-` belong to the old screens: don't use them in a new one.
- When a new screen replaces an old one, delete the old styles from `breakside.html` and lower the counts in `tests/design.test.js`.
- One obvious next action: one main button, whose words change with the state (start, resume, finish). Everything else is a plain `.button` or a `.link`, all the same size. Never two buttons that say roughly the same thing.
- A list of exercises uses `.line`: the title, one smaller line under it, and the number in its column with its unit below. One exercise is titled with its name, and several with their group's. Details on tap. Group with space before adding a line, and with a line before adding a box.
- Use the pillars' real names (Speed, not Red), from the screen map's Names table.
- Every pillar color comes with its icon and name. `pillarName()` and `pillarIcon()` do it, and nothing else may use the color.
- **Instructions stay visible, explanations go behind a tap** ([the owner's rule](../../../docs/specs/screen-map.md#owner-feedback-to-address)). `whyLine()` in `js/ui/why.js` draws a short line with an info button, whose sheet has the reasons. Never put behind it what prevents harm.
- **How the player or a day is doing goes in the status card** ([rule 7](../../../docs/specs/screen-map.md#rules-for-every-screen)), on every screen that shows it, Plan included. Use `statusCardHtml` in `js/ui/status-card.js`: an icon, a label, a short value and an arrow, at least 44 points high, and a tap opens its sheet. Add a row there. Never make another pill, line or card for it, and never put a safety instruction in it.
- **The triangle is only for a real safety instruction:** `caution()`, `banner('caution', …)` or `whyLine` with `safety`, in full-strength text, never quiet. What the app changed, or news, uses `remark()` or `banner('info', …)`.
- Write what the player does or sees, in plain words. A button and what follows it use the same word.
- Motion is part of the design, not a finishing touch: the owner found the app static. Whatever changes moves from where it was to where it goes, and every tap gets an answer at once. Nothing fades in for decoration. Use `js/ui/motion.js` and `js/ui/haptics.js`, and add nothing that animates by itself.
- Avoid identical cards, small all-caps labels, "A · B · C" strings, monospaced data, arrows on buttons, and one colored word in a heading.
- Remove one thing before calling it finished.

## 3. Look and compare

1. Add the screen's states to `SCREENS` in `tools/check-screens.mjs`. Run `npm run check:screens`, and again with `-- --light`, and fix what it finds. The pictures are in `screens/`. If the screen shows pillars, run it with `-- --sight` and look at the color-blindness pictures.
2. Run `npm run check:motion`, with the screen's moves added to its `tour`. It checks taps during motion and reduce-motion, and records both for the sign-off pack.
3. Put your screenshot beside the image to match. **List the differences first,** then fix them: hierarchy, spacing, text size, color, alignment, content.
4. Repeat, at most three rounds. If it still isn't right, the brief or the layout is wrong: go back to it.

Use normal-size screenshots (`deviceScaleFactor: 1`) for your own checks, and 2 for the ones the owner sees.

## 4. Get it judged

1. For a sign-off pull request, run the `design-critic` subagent once. Give it the plan and up to six images, the one to match first. If that agent type isn't available, give a new subagent the text of `.claude/agents/design-critic.md`.
2. Fix every "Must fix". For anything else you leave, say why in the pull request.
3. Run it again only if the layout was redone.
4. Then do the usual change review, and the sign-off pack.

## 5. After the owner's yes

Before merging, save the approved screenshots in `docs/design/approved/<screen>-<state>.png`, at normal size. If the owner asked for a change that applies to every screen, add it to the design system or to this skill, so it isn't asked for twice.
