# Making the new design polished with Claude Code

Research for Phase 4, done on 2026-12-27. It covers how to get professional screens out of Claude Code, and what fits an app with no build step that must work offline.

**Nothing recommended here costs money.** Everything is free or already in the project.

## What to change

| # | Change | Where | Extra usage |
|---|---|---|---|
| 1 | **Brief every screen the same way,** with a picture to match and a pass-or-fail list | [`screen-pr` skill](../../.claude/skills/screen-pr/SKILL.md), which loads only when used | About a page of text |
| 2 | **Screenshot, compare, list the differences, fix.** At most three rounds | Same skill | About 450 tokens for each phone-size screenshot |
| 3 | **One design critic,** which sees only pictures and the brief, once per sign-off pull request | [`design-critic` subagent](../../.claude/agents/design-critic.md) | One short run on a cheaper model |
| 4 | **Accessibility checked by a script,** not a subagent | `npm run check:screens`, built in PR 3 | Almost none |
| 5 | **Approved screens become the reference** for the next ones | `docs/design/approved/` | None |
| 6 | **Tabler icons,** only the ones used | PR 3 | None |
| 7 | **A new session for each pull request** | Habit | Saves usage |

**Not worth it:** installing design plugins, a browser plugin, an accessibility subagent, a CSS framework, or many rounds of critique. The reasons are below.

## 1. Anthropic's guidance and tools

### What the guidance says

- **Give Claude something to check against.** Its best-practices page lists "a browser screenshot next to the mockup" as a check, and asks for evidence rather than "looks done" ([best practices](https://code.claude.com/docs/en/best-practices)).
- **Left alone, Claude drifts to the safe middle.** Anthropic calls it "distributional convergence", and says naming what to avoid and what to use instead improves results at once. It suggests CSS variables for consistency, strong jumps in size and weight, and one well-planned moment of motion over many small ones ([blog post](https://claude.com/blog/improving-frontend-design-through-skills)).
- **Put this kind of guidance in a skill.** A skill's full text loads only when needed, but `CLAUDE.md` loads every time and works best short ([best practices](https://code.claude.com/docs/en/best-practices)).
- **Start each task fresh.** Every request sends the whole conversation, so a long session keeps paying for old work ([best practices](https://code.claude.com/docs/en/best-practices)).

### The frontend-design skill

[Anthropic's skill](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) (Apache 2.0, about 1,500 words) is for finding a distinctive look. It has you plan colors, type and layout first, check the plan against the brief, then build, look at screenshots and remove what isn't needed.

**It is a warning about our own direction.** Among the looks it says AI falls back on are "a near-black background with a single bright acid-green or vermilion accent", and near-black tints such as `#0B0B0B`. Ours is `#0B0F10` with teal. The skill also says a direction the client has picked always wins, so **the colors stay**. But color alone won't make Breakside look like itself. The flight path, the jersey numerals and the big moments have to do that. The critic checks it by asking: with the logo covered, could this be any other training app?

Other habits it names that the app should avoid:

- identical rounded cards, all with the same corner and shadow
- small all-caps labels above headings
- details strung together with dots, such as "A · B · C"
- a monospaced font for small data, and arrows added to buttons
- one word of a heading in another color
- everything fading and sliding in

**Recommendation:** don't install it. It pushes for a fresh look each time, and 26 pull requests need the same look. Its useful rules are in `screen-pr`. Read the full skill once, while planning PR 3.

### Official plugins

Checked in [Anthropic's plugin list](https://github.com/anthropics/claude-plugins-official), 316 plugins on 2026-12-18.

| Plugin | Verdict |
|---|---|
| frontend-design | No. The same text as the skill above |
| playwright, chrome-devtools-mcp | No. Playwright is already in the project and in cloud sessions, and scripts do the job without extra tools in every session |
| [webapp-testing](https://github.com/anthropics/skills/blob/main/skills/webapp-testing/SKILL.md) (a skill) | No. It teaches Python scripts for the same Playwright |
| playground | Maybe, in PR 4, to tune springs with sliders. A plain page does the same |
| figma | Only if a hired designer works in Figma |
| code-review, pr-review-toolkit | No. The existing reviewer covers this |

Skills and agents saved in the repository's `.claude/` folder also work in cloud sessions, but plugins switched on only in your own settings don't ([what carries over](https://code.claude.com/docs/en/cloud-environments)). That is another reason to keep ours in the repository.

## 2. Subagents

### A design critic: yes, once per sign-off pull request

- **Why it helps:** Anthropic found that Claude is too generous about its own work, and that a separate, skeptical judge is easier to get right. Four criteria worked: design quality, originality, craft and functionality. The first two counted most, because Claude already did well on the others ([harness design](https://www.anthropic.com/engineering/harness-design-long-running-apps)).
- **Why only once:** that experiment ran 5 to 15 rounds, for up to four hours. The author sometimes preferred a middle round to the last, and designs grew more complicated as rounds went on. The same article says a judge isn't always worth its cost.
- **Its limits:** it still missed small layout problems. The owner's sign-off stays the real test.

**How it is kept lean** ([subagent settings](https://code.claude.com/docs/en/sub-agents)):

- It gets up to six pictures and the brief, and doesn't load `CLAUDE.md`.
- It can only read files. It runs on Sonnet and stops after 12 turns.
- It reports at most seven problems, each with a fix, and no praise.
- It runs after the scripts pass, so it never spends time on contrast or tap sizes.
- It doesn't run again after fixes, unless a layout was redone.

The model, limits and counts are our judgment. It hasn't been tried yet. After PRs 2 and 3, compare its findings with what the owner said, and rewrite it or drop it if they don't match.

### An accessibility checker: a script, not a subagent

Contrast, missing labels and tap sizes are measurements. A script gives the same answer every time and uses almost nothing.

[axe-core](https://github.com/dequelabs/axe-core) (free, MPL 2.0, used only in development) does most of it. In a trial on today's app it found two real problems on the first screen: small gray text at 3.6:1, and a button whose spoken name doesn't match its label.

**What it can't settle:** it left six pieces of text as "check by hand". Contrast of icons and shapes, color used alone, and whether the reading order makes sense also need a look.

### The existing reviewer

It stays as it is: safety, saved data and scope. It doesn't judge looks, and the critic doesn't judge training.

## 3. Libraries

| Need | Choice | Why |
|---|---|---|
| Icons | **[Tabler Icons](https://github.com/tabler/tabler-icons)** (MIT) | More than 5,700 outline icons and 1,300 filled ones, still updated. 30 of them take about 15 KB, or 2 KB compressed |
| Accessibility checks | **axe-core** (MPL 2.0) | Development only, never published |
| Colors, sizes and spacing | **Our own CSS variables** | [Open Props](https://open-props.style) (MIT) has ready-made ones, but a borrowed set works against having our own look |
| Motion | **CSS and View Transitions** | [Already decided](../roadmap.md#motion) |
| Comparing pictures pixel by pixel | **Nothing for now** | [pixelmatch](https://github.com/mapbox/pixelmatch) (ISC) is small, but screens will change in almost every pull request |

**Icons, compared at 32 px:** [Lucide](https://lucide.dev) (ISC) and [Phosphor](https://phosphoricons.com) (MIT) also fit. Tabler has the clearest set for the pillars: barbell, sprinter, lungs, shield and stretching. (PR 3 uses a leaf for Recovery instead: at 16 px the stretching figure looked like the sprinter.) None has a real ultimate disc: Tabler's `disc-golf` is a basket. We draw that one in the same style.

**How icons ship:** copy only the ones used into one SVG file by script, with the license beside it, and list both like the other files. No icon font, and nothing loaded from another site.

## 4. The brief for each screen

The template is in the [`screen-pr` skill](../../.claude/skills/screen-pr/SKILL.md), and it fills the plan that each pull request already needs. Its parts:

1. **Job:** the one question the screen answers, and the one next action
2. **Match:** the picture to match, and the screen map section
3. **Real content:** including the longest and the emptiest case
4. **States to screenshot**
5. **Parts used** from the design system, and anything new with a reason
6. **Motion and haptics,** and what replaces them with reduce-motion on
7. **Must not change**
8. **Done when:** a pass-or-fail list

Two habits do most of the work of keeping 26 pull requests alike:

- **Use the design system's values, never raw ones.** A test in PR 3 fails when a new screen has its own color, text size or spacing.
- **Match approved screens.** After each sign-off, its screenshots go in `docs/design/approved/`. The next brief points at them, so the look carries over without explaining it again.

## 5. Pillar colors today

Measured to set [PR 3's checks](../roadmap.md#design-system-done-when). WCAG AA asks for 4.5:1 for normal text and 3:1 for large text ([rule](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/contrast-minimum.html)), and 3:1 for icons that carry meaning ([rule](https://github.com/w3c/wcag/blob/main/guidelines/sc/21/non-text-contrast.html)). Color can't be the only way something is told ([rule](https://github.com/w3c/wcag/blob/main/guidelines/sc/20/use-of-color.html)).

| Pillar | Color now | On the new background `#0B0F10` | On a panel `#151B1D` | On white |
|---|---|---|---|---|
| Red (speed) | `#C6413E` | **3.9** | **3.5** | 5.0 |
| Skill | `#8A6FD1` | 4.8 | **4.4** | **4.0** |
| Orange (strength) | `#E08A34` | 7.2 | 6.5 | **2.7** |
| Blue (conditioning) | `#3E7CB8` | **4.4** | **4.0** | **4.4** |
| Prevention | `#D8C24A` | 10.8 | 9.7 | **1.8** |
| Recovery | `#4C9A6A` | 5.6 | 5.1 | **3.4** |

**Bold fails AA for normal text.** Red, Skill and Blue need lighter shades for text on dark. The light theme needs its own, darker set.

**Color blindness,** using Chrome's built-in simulation. The number is how different two colors look (CIEDE2000, where a small number means hard to tell apart).

| Pair | Normal sight | Red-blind | Green-blind | Blue-blind |
|---|---|---|---|---|
| **Prevention and Orange** | 23 | 13 | **8** | 16 |
| **Skill and Blue** | 18 | **4** | **5** | 22 |
| Red and Recovery | – | – | 11 | – |
| Orange and Recovery | – | 12 | – | – |
| Blue and Recovery | – | – | – | **9** |

- **Prevention next to Orange is a real problem,** worst for green-blind players: the two become `#DAC551` and `#B9A635`.
- **Skill next to Blue is worse,** and wasn't on the list.
- **An icon or label is the real fix.** Better shades help, but six colors can't all stay apart for everyone.

"–" means the pair wasn't among the four closest, so it isn't listed.

## Sources and limits

- **Read in full or in the parts used:** Anthropic's two articles, its best-practices, subagent and cloud pages, the skill files and plugin list, the WCAG rules, and the icon packages themselves.
- **Screenshot cost** comes from Anthropic's [vision page](https://platform.claude.com/docs/en/build-with-claude/vision): one token for each 28×28 px block, so 390×844 px is 434.
- **Anthropic's results are from its own projects,** building new sites from short prompts. How much a critic helps an app with a fixed design is our judgment.
- **The simulation shows full color blindness.** Most people who are affected have a milder form.
