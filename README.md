# Breakside: Ultimate Training

A training app for ultimate frisbee: strength, speed, conditioning,
recovery and disc-skill work that auto-generates around your actual game schedule.

## What is in this folder

| File | What it is |
|---|---|
| `breakside.html` | The page: its layout and styles. It loads the code in `js/`. |
| `js/` | The code, as plain JavaScript modules: no build step, no dependencies. `engine/` plans the training, `storage/` saves and syncs it, `ui/` draws it. |
| `tests/` | Automated tests. Run them with `npm test`. |
| `sw.js` | Keeps a copy of the app on the phone, so it opens with no signal. |
| `manifest.json`, `icons/` | The name, colors and icons phones use when the app is installed. |
| `fonts/` | The app's fonts and their licences. |
| `firebase.json`, `.firebaserc`, `tools/`, `.github/` | How the app is [published](#publishing-changes). |
| `strava-proxy-worker.js` | Unused going forward. Strava support is [being removed](#strava-being-removed). |
| `docs/vision.md` | What v1.0 is for and what it must do. |
| `docs/training-principles.md` | Why each training rule exists, its current numbers, and how much evidence is behind each one. |
| `docs/decisions.md` | Decisions made so far, and known issues to fix. |
| `CLAUDE.md` | Working notes for Claude Code. |
| `README.md` | This file. |

---

# Part 1 — Running it

## On one computer

Run this in the project folder, then open
<http://localhost:8080/breakside.html>:

```bash
python3 -m http.server 8080
```

Double-clicking `breakside.html` no longer works: browsers only load the app's
code from a web address, so the page shows a message instead. Training you
logged in a double-clicked copy is saved under that file, not under this
address. To bring it over, open an earlier version of the file, use **Download backup** there,
then **Restore from file** here.

## On your phone

The app's address is <https://breakside-ultimate-v1.firebaseapp.com>. To install
it on an iPhone:

1. Open the address in **Safari**, then **Share → Add to Home Screen**. If it
   shows **Open as Web App**, leave that on.
2. Open Breakside **from its icon** while you still have signal, and wait for
   **Saved for offline use**.

From then on it opens with no signal. Log your training only in the installed
app: Safari keeps a separate log.

When a new version is out, the app says so. Tap the message to load it, or close
the app fully and open it again.

**To check that it works offline:** swipe the app closed, turn on airplane mode
and make sure Wi-Fi is off too (iPhones can keep Wi-Fi on in airplane mode). Open
it from the icon, tick an exercise, swipe it closed and open it again. The tick
should still be there.

Firebase also serves the app at `breakside-ultimate-v1.web.app`. Don't use that
one: data is saved per address, and Google sign-in is set up for the first.

## Publishing changes

**Merging to `main` publishes the app.** GitHub runs the tests, then deploys
(`.github/workflows/deploy.yml`). If a test fails, nothing is published. Progress
is in the repository's **Actions** tab, where **Run workflow** deploys again.

To deploy from your own computer (Node 22 or newer), run these in the project
folder. The first is only needed once:

```bash
npx firebase-tools@16.0.1 login
```

```bash
npx firebase-tools@16.0.1 deploy --only hosting
```

**The deploy key.** GitHub deploys with a key saved as the secret
`FIREBASE_SERVICE_ACCOUNT_BREAKSIDE_ULTIMATE_V1`. It belongs to a Google service
account named `github-deploy`. To replace the key, open the project's
[service accounts](https://console.cloud.google.com/iam-admin/serviceaccounts?project=breakside-ultimate-v1):

1. Only if `github-deploy` isn't listed: click **Create service account** and use
   that name. Give it the roles **Firebase Hosting Admin**, **API Keys Viewer**
   and **Service Usage Consumer**. Wait a minute before the next step.
2. Click the account's email address, then **Keys → Add key → Create new key →
   JSON → Create**. A file downloads. Treat it like a password, and never put it
   in this folder: the repository is public.
3. Save it as the secret. This uses the newest key file in Downloads:

   ```bash
   gh secret set FIREBASE_SERVICE_ACCOUNT_BREAKSIDE_ULTIMATE_V1 --repo Isaack108/Breakside-Ultimate-v1 < "$(ls -t ~/Downloads/breakside-ultimate-v1-*.json | head -1)"
   ```

4. Use **Run workflow** in the **Actions** tab to check that it deploys. Then
   delete the downloaded file, and any old key still listed under **Keys**.

`firebase init hosting:github` is meant to do all this, but it failed for this
project with "Unknown service account".

**Free plan limits:** 10 GB of storage and 10 GB of downloads a month. Past the
download limit the site is turned off until the next month, but phones that
already have the app installed still open it.

## Where your data lives

Everything is saved in the browser you use, on that device. Nothing is uploaded
unless you turn on [cloud sync](#cloud-sync-use-it-on-several-devices). Without
it, two devices, two browsers, or a browser tab and an installed app each keep
separate logs, so pick one and see
[Backing up your data](#backing-up-your-data).

The plan is for the cloud copy (Firestore) to become the main one, with an
offline copy on each device. The app will still work with no signal: sync is a
bonus, not a requirement. v1.0 is a clean start, so data from this version will
not carry over.

---

# Part 2 — Using the app

## The daily loop

1. Open it. It lands on **Today**. (A red dot on the tab means today's check-in
   is not logged yet.)
2. First, tell it about your schedule: on **This Week**, open **Set This Week's
   Games & Practices** and tap an intensity for any day you have a game,
   practice or pickup. Everything else is built around those.
3. On **Today**, tap **Log check-in** and enter your morning numbers from the
   Forerunner 55 — Body Battery at wake-up, sleep hours, resting HR, yesterday's
   stress — plus soreness, how you feel and a note.
4. Train. The workout is at the top, in the order to do it. Tap an exercise
   for how to do it and a rest timer; tap its checkbox when you finish it.
5. On lifts, tap **▤** and log what you actually lifted (type the number or use
   − / +). After training, set **Session effort** under the workout.

That is the whole loop. Steps 3 and 5 are optional but they are what make the
app adapt instead of just displaying a fixed plan.

## The six tabs

**Today** — one day at a time: that day's workout in order with an estimate of
how long it takes, the morning check-in below it, any logged activity,
and a one-line preview of tomorrow. Tap an exercise for its how-to, a rest
timer and swaps. Prev / Next or the date picker reach any day; past days show
what you checked off. On a phone the tabs sit in a bar at the bottom of the
screen.

**This Week** — your seven days, the work prescribed for each, and the controls
below. Each day has an **Open in Today view** link.

**Calendar** — set intensity for any date, weeks or months out, and add
tournaments and tryouts. The small bars under dates show completed (green) and
missed (red) days.

**Athlete** — season phase, the Foundation→Advanced gate and test battery, your
lifting log and best estimated 1RMs, adherence adherence stats, body metrics, activity log, and
**Data, Backup & Sync**.

**Exercise Bank** — every exercise, searchable, with what it is for. Tap any
exercise for a short how-to: the setup, the movement, and the key safety point.
Advanced-tier work shows here with a 🔒 even before you unlock it, so you can see
what you are working toward.

**How It Works** — the reasoning behind every rule, in more depth than this README.

## The intensity scale

Set this for every game, practice and pickup. It drives everything else.

| | Meaning | Effect |
|---|---|---|
| **None** | No game | Day is free for training |
| **Chill** | Easy jog / social pickup | A casual day: training still goes here and still counts, kept to a short session |
| **Light** | Light practice / easy scrimmage | Same as Chill |
| **Medium** | Competitive game | Counts as the day's session. No max-speed work the day before, and only a short session the day after; lifting the day before is avoided |
| **High** | High-intensity competitive game | Counts as the day's session. No max-speed work the day before, and only a short session the day after; lifting avoids the days either side |
| **Max** | 3hr practice + conditioning | Same as High, with more (optional) recovery work |

Games can go on **any** day; the week re-plans around wherever you put them.

**A regular schedule is entered once.** Set one week (say Tue and Sat
practice), then in **Set This Week's Games & Practices** copy it to the next 4
or 8 weeks. **Add** keeps one-off games you already entered on other days;
**Replace** clears them, for when your regular schedule changed. Days you
marked off stay off, tournaments are untouched, and any single day can still
be changed afterwards.

Within the week, the rest day, the sprint day and the lifting days are chosen
together: the app scores every combination and keeps:

- **One rest day a week** with no training. A day you marked off counts. Pick a
  preferred rest day in the Athlete tab, or leave it on Auto; a game on that day
  always wins and the rest day moves.
- **A minimum dose:** at least two lifts a week while building (one in-season)
  and one speed session, even in a crowded week. Before, two hard practices and
  a game a week left no lift at all.
- **Distance from hard sessions:** lifts go as far from games and hard practices
  as the week allows. The day after one is better than the day before, and a
  short lift after practice on the same day is the last resort.
- **Spacing:** no lifting the day before sprints, no back-to-back lifts, no lift /
  sprint / lift runs where it can be avoided. When days are scarce, sprints and a
  short lift can share one day (sprints first).

Volume that does not fit is trimmed rather than crammed, and each day stays one
session long: extra throwing or conditioning on a lift or speed day is one block.

A **Tournament or Tryout** (added in the Calendar tab) is different from several
Max days in a row, and you should use it for anything multi-day. Only an Event
adds the full arc: a **taper** before it, the event itself, and a **recovery**
window after — each as long as you set. Events also pause your strength cycle
(see below) and override manual settings on the days they touch.

## The five pillars

| | Pillar | What it is |
|---|---|---|
| 🟠 | **Orange** | Strength & power. Runs on a 4-week RPE wave. |
| 🟣 | **Skill** | Throwing power and mechanics, cutting footwork, contested-disc work. Low CNS cost, so it fits on days strength and speed cannot. |
| 🔵 | **Blue** | Conditioning — repeat-sprint ability, shuttles, aerobic base. |
| 🔴 | **Red** | Max speed, reactive plyos, deceleration, change of direction. Always concentrated into one day. |
| 🟢 | **Green** | Recovery, mobility, and prehab scheduled by the week (below). |

Exercises are **numbered in the order you should do them**, and the day runs
Red → Skill → Orange → Blue → Green. Do the numbered work in order: if you are
cooked after ①, you know to scale the rest rather than finding out halfway in.

**Prehab is placed by the week, not by the day:**

- **Nordic + Copenhagen** (hamstrings and groin): twice a week, or once in-season.
  They're preferably on lift days and never on the rest day, a game or practice
  day, the day before one, or within two days of a tournament, because the
  soreness they cause is the wrong thing to carry into a hard session.
- **Ankle & calf** (balance reach and calf raises): twice a week on other days.

A prehab block is only added to a day with room for it.

## Day controls

Each day header has four buttons:

| Button | Does |
|---|---|
| **○ / ✓** | Readiness check-in. ✓ means logged. |
| **⇄** | Substitute the day (no gym, no field). Pick a replacement; the swapped-out work gets re-placed on another day that week if a safe one exists. Game and practice days have nothing to swap. |
| **🔓 / 🔒** | Lock a future day so it keeps its exact workout even if the rest of the week changes. You don't need to lock past days: they, and today once you tick anything, are kept automatically. |
| **✕** | Mark the day off. |

**Mark days off explicitly.** A day you simply ignore is recorded as a *missed
session*, which pulls next week's volume down. A day marked off is understood as
planned rest and does not count against you; up to two a week are ordinary rest
and never make the week a "recovery week".

**Finished days don't change.** Once a day is in the past, or you have ticked
anything on it, its workout is kept as it was, so adding a tournament or next
week's games re-plans only the days still ahead.

On each exercise row: the **checkbox** marks it done, **tapping the name** or **⇄**
shows how to do it and lets you swap it for another exercise in the same movement
pattern, and **▤** (on lifts only) logs your weight, reps and RPE.

## Readiness check-in

The check-in is built around the **Garmin Forerunner 55** and asks only for what
it records. Read these off the watch or Garmin Connect each morning:

| Field | Where on the Forerunner 55 |
|---|---|
| **Body Battery at wake-up** | Body Battery widget, or the morning high in Garmin Connect. Use the wake-up number — it drains all day. |
| **Sleep hours** | Garmin Connect → Sleep |
| **Resting heart rate** | Heart rate widget (RHR) |
| **Yesterday's average stress** | Garmin Connect → Stress (0–100) |
| Recovery time left *(optional)* | Shown after a run |
| Calories *(optional)* | Garmin Connect |

Soreness, how you feel, session effort and a note are yours to fill in. The
Forerunner 55 has **no** Sleep Score, HRV Status or Training Readiness, so the
app does not ask for them. (Values logged in those fields before this change
still show on old check-ins.)

Body Battery is the primary signal when logged:

| Body Battery | Today scales to |
|---|---|
| 65+ | 100% — full session |
| 45–64 | 85% |
| 30–44 | 67% |
| under 30 | 40% — touch only |

Then these can trim the day further:

- **"Off today"** caps it at 67%.
- **Under 6 hours of sleep** caps it at 85%, even if Body Battery recharged.
- **Resting HR 5+ bpm above your baseline** caps it at 85%. The baseline is the
  median of your last four weeks of logged mornings and needs at least 5 of them.

Stress and recovery time only add notes — Body Battery already accounts for
them. No Body Battery? It falls back to your sleep hours minus half your
soreness score.

**A day with no check-in trains at 100%.** No data is not treated as bad data —
you never need to log anything to get your full session.

## Injuries and limits

Hurt something? Tap **Injured or sore? Set limits** on Today (or **Athlete →
Injuries & Limits**). There is no injury list: you mark what hurts by what it
stops you doing. Each area can be **Full**, **Easier** or **Skip**:

| Area | Covers |
|---|---|
| Top-speed sprinting | max-velocity and flying sprints |
| Short sprints & cutting | acceleration, cuts, stops, agility |
| Jumping & landing | plyos, bounds, skying for the disc |
| Running conditioning | tempo, shuttles, repeat sprints, long runs |
| Squats & lunges | knee-dominant leg lifts |
| Deadlifts & hamstrings | hinges, RDLs, Nordics, lower back |
| Pushing | presses: chest and shoulders |
| Pulling & grip | rows, pull-ups, carries: back, arms, hands |
| Core & rotation | chops, rotational throws, anti-rotation |
| Throwing | every throwing drill |
| Catching & layouts | catching, contested disc, diving |

- **Easier** drops the exercises that load the area hardest and keeps the rest
  at about two-thirds of the sets or minutes, with lifts capped at RPE 7.
- **Skip** drops everything that uses the area. A pillar left empty is not
  planned at all (skip all running and jumping and there is no speed day); a
  pillar left partly empty just gets a shorter session.
- **One exercise:** tap it in a workout and choose **This hurts**. Undo from
  the toast, or bring it back in the editor or the Exercise Bank.

Some starting points: a sore heel or plantar fasciitis, running, jumping and
top speed on Easier. A pulled hamstring, top speed on Skip and deadlifts &
hamstrings on Easier. A jammed finger, throwing, catching and pulling & grip
on Skip.

Limits apply from today on, including a workout you have already started;
finished days keep what they had. A banner on Today and This Week shows what
you are working around until you clear it. If pain lasts more than a week or
two or keeps getting worse, see a physio or doctor.

## The 4-week strength wave

Orange sessions cycle: weeks 1–3 step up in RPE, week 4 deloads.

| Week | Target | Volume |
|---|---|---|
| 1 | RPE 6-7 (light, learn form) | full |
| 2 | RPE 7-8 (moderate) | full |
| 3 | RPE 8-9 (heavy) | full |
| 4 | RPE 6-7 (deload) | Orange −40%, Red −30%, Blue −15% |

Match the **RPE**, not a fixed weight. Adjust load up or down to hit it.

The wave **pauses** during tapers, events and recovery windows, and in weeks whose
lifts mostly didn't happen (under half the lift exercises ticked), so it stays in
phase with your season and your actual training. Rest days don't pause it.

Log your sets with **▤** so you can check the wave is real: week 3 should be
heavier than week 1 at the same RPE. If it is not, the wave is not working, and
the Athlete tab will show you that.

## Season phase

In the Athlete tab. **Auto** works week by week: **in-season** when a tournament
or tryout is within four weeks, or when the week has three or more
Medium-or-harder games (or five or more across the surrounding three weeks — a
once-a-week league game alone does not cut your strength block); **pre-season**
when an event is 4–10 weeks out; otherwise **off-season**.

| Phase | Effect |
|---|---|
| **Off-season** | Highest strength and skill volume (Orange ×1.2, Skill ×1.25) |
| **Pre-season** | Speed and conditioning rise (Red and Blue ×1.15) |
| **In-season** | Strength *volume* drops to two-thirds; RPE target unchanged. The games are the load; the lifts hold what you built. |

## Missed sessions

A prescribed day left completely unchecked past end-of-day, and never marked off,
is logged as missed. **Games and practices rated Medium or harder count as played**
on their own, so the optional recovery work on those days never makes them
missed. A casual Chill/Light pickup day still has work that counts. Three
consequences of a missed day:

- Half credit toward recovery-week detection.
- A rolling 14-day trim: 2 missed cuts volume 7%, 4+ cuts it 15%. The generator
  stops prescribing against work you did not absorb.
- It counts against the 80% adherence floor on the Foundation clock.

An activity logged that day (Athlete tab → *Log an activity by hand*) downgrades it from *missed* to
*logged externally* — evidence the session happened and just was not ticked off.

The last **13 days** are scored (the checklist is stored per real date). Nothing
older is re-scored.

## Foundation → Advanced tier

Advanced work — depth-jump contrast complexes, resisted and overspeed sprints,
live layout D — assumes a strength and landing base already exists. Skipping that
base is one of the most common avoidable injury paths, so it is gated on **both**
of these, not either:

**Time served:** 10 weeks of Foundation training at 80%+ adherence. Weeks below
the floor do not advance the clock.

**Test battery** (Athlete tab → *Log test battery*, retest every 4–6 weeks):

| Test | Target |
|---|---|
| Squat or trap-bar estimated 1RM ÷ bodyweight | ≥ 1.5× |
| Standing broad jump ÷ height | ≥ 1.2× |
| Landing mechanics: quiet, no knee valgus, 3s stable stick | all three |
| 300-yard shuttle | ≤ your target (default 68s, 75s at most) |

Film the landing check from the front on your phone and be honest about it — that
is the test protecting your knees. No true 1RM attempt is needed; an estimate from
a heavy set of 3–5 is fine, and the app will suggest one from your logged sets.

Fail a retest and the Athlete tab names the **specific** test that is the gap.
Pass everything with the clock met and advanced work unlocks itself, and the
generator keeps conditioning off lift and speed days, and skill off speed days,
whenever another day has room.

There is a manual override, and a real reason not to use it unless you genuinely
have years of that base already.

## Strava (being removed)

Strava sync and its proxy are still in the app but will be removed, so don't set
them up. To record an activity, use Athlete tab → *Log an activity by hand*.

---

# Cloud sync (use it on several devices)

Optional, free, and about 10 minutes of one-time setup. Once it is on, you sign
in with Google on each device and every check-off, check-in and setting follows
you. Each device keeps a full working copy, so the app still works offline and
uploads when it reconnects.

1. Go to <https://console.firebase.google.com> → **Add project** (Google
   Analytics can be off).
2. **Build → Authentication → Get started → Sign-in method → Google → Enable →
   Save.**
3. **Build → Firestore Database → Create database** → production mode → pick a
   region near you.
4. **Firestore → Rules**, replace everything with this, then **Publish**:

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{uid}/{document=**} {
         allow read, write: if request.auth != null && request.auth.uid == uid;
       }
     }
   }
   ```

   This is what keeps your data private to your Google account — skip it and
   sync fails with "permission denied".
5. **Project settings (gear) → General → Your apps → Web (`</>`)** → register an
   app → copy the `firebaseConfig` object it shows.
6. Either paste that object into `FIREBASE_CONFIG` near the top of
   `js/storage/sync.js` (every device then picks it up), or paste
   it into **Athlete → Data, Backup & Sync** on each device.
7. Sign-in works from `localhost` by default. Any other address
   must use **https** and be listed under **Authentication → Settings →
   Authorized domains**. The app's own address,
   `breakside-ultimate-v1.firebaseapp.com`, is there from the start.
8. Open the app on each device → **Sign in with Google**.

**First sign-in on a device that already has data:** if your account already
has data from another device, it asks which copy this device should use — the
cloud's, or this device's (which then replaces the cloud copy for all devices).
Either way a copy of this device's previous data is kept locally, downloadable
from **Download pre-sync copy**.

**How conflicts resolve:** the most recent save of each item wins. Day-level
items (a day's checklist, check-in, game setting) sync independently; the lift
log, compliance history, events and activity list are each one item, so editing
the same one on two devices while both are offline keeps the later save.

**Known issue:** opening the app on a linked device you haven't used for a while
can overwrite newer history in the cloud, because it scores past days before it
connects. Until that is fixed, download a backup on your main device before
opening an old one. Details are in [docs/decisions.md](docs/decisions.md).

---

# Backing up your data

**Athlete → Data, Backup & Sync → Download backup** saves everything as one JSON
file; **Restore from file** loads it back (on any device). With cloud sync on,
a restore also replaces the cloud copy. Without sync there is no server-side
copy — if you clear your browser data, it is gone. Every key is prefixed
`husky_` in `localStorage` (from the app's old name). Without sync, the app
reminds you to download a backup once a week has passed since the last one (at most every few days).

The console method below still works as a fallback, but **restore a console
export only with the console**. *Restore from file* adds the `husky_` prefix a
second time to these exports, so the app can't see the restored data. Files from
**Download backup** are not affected.

**To export:** open the page, open your browser's developer console, and run:

```js
copy(JSON.stringify(Object.fromEntries(
  Object.entries(localStorage).filter(([k]) => k.startsWith('husky_'))
)))
```

That puts a JSON blob on your clipboard. Paste it into a file and keep it
somewhere safe. (On a phone, use *Share → Copy* of the same output, or just do
this occasionally from a desktop browser.)

**To restore it, or to move your data to another device**, run this on the target
device with your backup pasted in place of `BACKUP`:

```js
const BACKUP = { /* paste the JSON here */ };
Object.entries(BACKUP).forEach(([k, v]) => localStorage.setItem(k, v));
location.reload();
```

Compliance and lifting history are pruned after 400 days.

---

# Troubleshooting

**My progress vanished.**
Almost always a different storage context: a different browser, a private/incognito
window, Safari vs. the home-screen icon, a different web address, or cleared site
data. The data is per browser per device and per address.
Pick one and stick to it, and move data with Download backup / Restore from file.

**Every day says "Missed".**
You are not ticking the checkboxes, or you are leaving days you do not intend to
train un-marked. Use **✕** to mark real rest days off — that stops them counting
against you.

**Everything says Blue and nothing else.**
You probably have no games set. With no schedule the generator has no structure to
build around. Set your games and practices first.

---

# Tuning it

Everything is plain, commented JavaScript. Search `js/` for these to adjust:

| Search for | In `js/` | Controls |
|---|---|---|
| `baseOrange`, `baseRed`, `baseBlue`, `baseSkill` | `engine/planner.js` | Weekly volume targets before any multipliers |
| `SEASON_PHASES` | `data.js` | Off/pre/in-season multipliers |
| `getProgressionMultipliers` | `engine/progression.js` | Deload-week volume cuts |
| `getReadinessScale` | `engine/readiness.js` | Body Battery bands and the sleep/soreness fallback |
| `TEST_TARGETS`, `FOUNDATION_WEEKS_REQUIRED`, `ADHERENCE_FLOOR` | `engine/scoring.js` | The Advanced-tier gate |
| `MAX_DAILY_UNITS`, `DAY_EXERCISE_BUDGET` | `engine/planner.js` | Ceilings on how much can land on one day |
| `PLACE_PENALTY`, `MIN_LIFTS` | `engine/planner.js` | How the week's rest, sprint and lifting days are chosen, and the minimum lifts per week |
| `PREHAB_PER_WEEK` | `engine/planner.js` | Weekly Nordic/Copenhagen and ankle/calf frequency |
| `EXERCISES` | `data.js` | The exercise bank itself — add your own |
| `HOW_TO` | `data.js` | The how-to cues for each exercise, keyed by exercise id — add one for any exercise you add |
| `EST_MIN` | `data.js` | Minutes per exercise (including its rest) behind each day's time estimate |
| `restSecondsFor` | `ui/rest-timer.js` | Default rest-timer lengths when a prescription does not name one |
| `BLUE_TEMPLATES`, `SKILL_ROTATION` | `engine/planner.js` | Which conditioning and skill categories each session draws on, per season phase |
| `LIMIT_AREAS`, `LIMIT_TAGS`, `EASE_SCALE` | `engine/limits.js` | The injury-limit areas, which areas each exercise uses (1) or loads hard (2), and how much an Easier limit leaves |
| `GAME_LEVELS` | `data.js` | The intensity scale, including which levels block heavy work |

After editing, reload the page. If you change a training rule or number, update
[docs/training-principles.md](docs/training-principles.md) too.
