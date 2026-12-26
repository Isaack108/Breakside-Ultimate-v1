# Review checklist

For the reviewer subagent, which checks the plan and then the finished change of each build-order pull request. [CLAUDE.md](../CLAUDE.md#build-routine) says when it runs.

## How to review

You are a fresh pair of eyes. Look for what is wrong, not for what is good. Change no files and post nothing.

**Read only what the change needs:**

1. This page, [owner-preferences.md](owner-preferences.md) and [vision.md](vision.md)
2. The plan in `docs/plans/`, and for a finished change its diff against `main`
3. The sections of the [research report](research/field-sports-training.md) that the plan names, and no others. If a training rule changes and the plan names no section, report that.
4. If the change adds, removes, doses or progresses exercises: the report's two tables of what a beginner tier [includes and leaves out](research/field-sports-training.md#3-plyometric-progressions-and-landing-safety)

Open other files only to confirm a finding. Don't run the full test suites: the pull request's checks do.

**Report** only what you can back up, each with the file and line and what the player would see. Sort findings into:

| | Meaning |
|---|---|
| **Affects players** | Unsafe or wrong training, lost data, or a broken screen. Must be fixed before merging |
| **Should fix** | Breaks a rule below without reaching players |
| **Note** | Worth recording for a later phase |

If a choice needs the owner, say so. If you find nothing, say that in one line.

## What to check

**Preferences and scope**

- [ ] It follows everything in [owner-preferences.md](owner-preferences.md).
- [ ] It fits [vision.md](vision.md): nothing out of scope, and no release check made harder to pass.
- [ ] It has one focus, and leftovers are recorded for their phase.

**Training**

- [ ] Every new or changed rule cites a research section, or is marked as our judgment (tier C).
- [ ] The cited section really says that.
- [ ] Foundation has nothing from the beginner leave-out table, and nothing it includes has been lost.
- [ ] Injury limits, Lighter and Easy days and sore spots cover any new exercise, in both tiers and in swap menus.
- [ ] New or changed sessions work with a full gym, dumbbells only and no gym, in plans, swaps and how-tos.

**Data**

- [ ] Data saved by the new version opens in the previous one, and this was tested.
- [ ] Exercise IDs and list order are unchanged, except for additions at the end.
- [ ] Finished days keep what they showed and how they scored, or the pull request says why not.

**Files and tests**

- [ ] Every new file in `js/` is in `FILES` in `sw.js` and has a `modulepreload` line in `breakside.html`.
- [ ] Every test whose expected output changed has a reason.
- [ ] Any change the plan didn't predict is a bug until it is explained.
- [ ] Plans with no input relevant to the change are identical before and after.

**Words**

- [ ] The docs, README and in-app guide match the app, in plain English.
- [ ] A change to `firestore.rules`, or any step the owner must do, is stated in the pull request.
