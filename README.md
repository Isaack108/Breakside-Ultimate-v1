# Breakside: Ultimate Training

A training app for ultimate frisbee: strength, speed, conditioning,
recovery and disc-skill work that auto-generates around your actual game schedule.

## What is in this folder

| File | What it is |
|---|---|
| `breakside.html` | The page: its layout and styles. It loads the code in `js/`. |
| `privacy.html` | The privacy page. It uses no code and opens with no signal. |
| `js/` | The code, as plain JavaScript modules: no build step. `engine/` plans the training, `storage/` saves and syncs it, `ui/` draws it. |
| `css/` | The design system: `tokens.css` holds every color, text size and space, and `system.css` the buttons, fields, notes and other parts. |
| `vendor/` | Google's Firebase library and the [Tabler icons](https://tabler.io/icons) in use, kept here so the app never waits for another site. |
| `firestore.rules` | Who can read and write what in the cloud. [Published by hand](#publishing-the-security-rules). |
| `tests/` | Automated tests. Run them with `npm test`, and `npm run test:firebase` for sync. |
| `eslint.config.mjs` | Settings for `npm run lint`, which finds missing imports. |
| `sw.js` | Keeps a copy of the app on the phone, so it opens with no signal. |
| `manifest.json` | The name, colors and icons phones use when the app is installed. |
| `brand/` | Every logo and icon. [Replace a file](brand/README.md) to change it in the app. |
| `fonts/` | The app's fonts and their licences. |
| `firebase.json`, `.firebaserc`, `tools/`, `.github/` | How the app is [published](#publishing-changes). |
| `docs/vision.md` | What v1.0 is for and what it must do. |
| `docs/training-principles.md` | Why each training rule exists, its current numbers, and how much evidence is behind each one. |
| `docs/decisions.md` | Decisions made so far, and known issues to fix. |
| `docs/owner-preferences.md` | What the owner wants, used to decide small choices. |
| `docs/clinician-review.md` | All injury and illness wording, for a clinician to check. |
| `docs/release-audit.md` | The checklist for v1.0. |
| `docs/REVIEW.md` | The checklist every build-order change is reviewed against. |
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

When a new version is ready, a line on Today says so. Tap it, then **Load it now**, or
close the app fully and open it again.

**The icon on an iPhone stays the one you installed.** To get a new one, remove
the app and add it again. Removing it deletes everything saved in it, so first
sign in and wait for **Synced**, or use **Download backup**. In the new copy, sign
in again or use **Restore from file**.

**To check that it works offline:** swipe the app closed, turn on airplane mode
and make sure Wi-Fi is off too (iPhones can keep Wi-Fi on in airplane mode). Open
it from the icon, tick an exercise, swipe it closed and open it again. The tick
should still be there.

Firebase also serves the app at <https://breakside-ultimate-v1.web.app>. Either
works, and you can sign in from both, but each keeps its own copy of your data on
the phone. Use one, or sign in with the same Google account on both.

## Publishing changes

**Merging to `main` publishes the app, but not `firestore.rules`**
([below](#publishing-the-security-rules)). Every pull request runs the tests
and checks for missing imports (`.github/workflows/test.yml`). After a merge,
GitHub does both again, then deploys (`.github/workflows/deploy.yml`). If any of it
fails, nothing is published. Progress is in the repository's **Actions** tab, where
**Run workflow** deploys again.

To deploy from your own computer (Node 22 or newer), run these in the project
folder. The first is only needed once:

```bash
npx firebase-tools@16.0.1 login
```

```bash
npx firebase-tools@16.0.1 deploy --only hosting
```

### Trying a pull request on your phone

Add the label **`sign-off`** to a pull request. In a few minutes a comment appears
with a link to a preview, and it updates with every change.

- **Previews never sync,** so nothing you do there reaches your real data.
- **They start empty.** To try one with your own history, use **Download backup** in
  the real app, then **Restore from file** in the preview.
- **They are taken down** when the pull request closes, and after 30 days anyway.
  They share the free plan's limits below.

This uses the deploy key. Forks can't get a preview.

### Publishing the security rules

**Changes to `firestore.rules` must be published by hand.** Merging doesn't do it:
the deploy key can only publish the website. Until you publish them, the old rules
stay in force. Do one of these:

- In the [Firebase console](https://console.firebase.google.com/project/breakside-ultimate-v1/firestore/rules),
  open **Firestore → Rules**, replace everything with the contents of
  `firestore.rules`, and click **Publish**.
- Or run this in the project folder, after `login` above:

  ```bash
  npx firebase-tools@16.0.1 deploy --only firestore:rules
  ```

### The deploy key

GitHub deploys, and publishes previews, with a key saved as the secret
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

Without an account, everything is saved in the browser you use, on that device,
and nothing is uploaded. Two devices, two browsers, or a browser tab and an
installed app each keep separate logs, so pick one and see
[Backing up your data](#backing-up-your-data).

Signed in with Google, your history lives in your own private space in the cloud
(Firestore), and each device keeps a copy that works with no signal. See
[Cloud sync](#cloud-sync-use-it-on-several-devices).

The [privacy page](https://breakside-ultimate-v1.firebaseapp.com/privacy.html) says what
is saved, who can see it and how to delete it. In the app it is linked from
*You* and the guide.

---

# Part 2 — Using the app

## The daily loop

1. Open it. The first time, it asks [a few questions](#the-first-time). After that it lands on
   **Today**. (A teal dot on the tab means today's check-in is still waiting for you.)
2. Keep your schedule right: open **Plan**, then **Edit games
   and practices**, and say which days have a practice or a game, and how
   hard. Pickup is a Chill or Light practice. Everything else is built around those.
3. On **Today**, tap **How do you feel?**, answer it and then **How sore are you?** That saves it,
   and the workout changes to fit. Without a check-in, the day stays as planned.
4. Tap **Start warm-up** and train. It shows one exercise at a time: tap **Done** and the next
   one comes. You can also tap any part on Today to open it, or its circle to mark it done.
5. On lifts and sprints, tap **Set done** after each set. After a lift's last one, say what you
   lifted (type the number or use − / +). After training, say **how hard that was**, from 1 to 10.

That is the whole loop. Steps 3 and 5 are optional but they are what make the
app adapt instead of just displaying a fixed plan.

## The first time

One question a screen, and a tap on an answer moves on. It takes about two minutes, and works without an account or a signal.

The first screen asks where your training is saved. **Create an account** signs you in with Google and keeps a copy in
the cloud, so you don't lose it with your phone. **Save on this device only** starts without one. You can make an account later, at the
top of *You*.

1. **Are you 18 or older?** The training is made for adults, so *No* stops here.
2. **What should we call you?** Skip it if you like.
3. **How much do you want to train?** See [Training goal](#training-goal). If you aren't sure, start with Regular.
4. **What can you train with?** See [Equipment](#equipment).
5. **When do you play?** Tap the days, then practice or game and how hard. This fills the rest of this week and the next
   8 weeks. Add later weeks yourself in Plan.
6. **When is your season?** Its first and last day, or *Not sure yet*. See [Season phase](#season-phase).
7. **Do you wear a watch?** The check-in then uses your watch's own names.

Then you see your first seven days. If something hurts already, tap **Something hurts right now?** there, before you
start. You can change every answer later, under the circle at the top right or in **Plan**. Your training counts from the day you finish, so
you can close the app halfway and come back.

- **Already have an account?** Tap **I already have an account** on the first screen. Your training comes back, and you
  are asked only what is missing.
- **Have a backup?** Tap **Restore from file** on the first screen.
- **Used the app before it had these questions?** It asks what it doesn't know yet, once. Your training stays as it is.

## Finding your way

Three tabs, in a bar at the bottom of the screen on a phone. Everything else is behind the
circle at the top right.

**Today** — what kind of day it is, about how long it takes and where, then its parts in
the order to do them, one line each. Work that goes together is one part, such as
**Landings** with its four drills.

- **A line greets you** and says one thing about the day, such as *Evening, Sam. Fresh legs, good day
  to sprint.* When you are hurt, working around a limit or easing back it only says hello, or nothing. It goes
  once the day is done.
- **Every row** has the name, one smaller line under it, and how much to do on the right. A row with
  one exercise has its name, and a row with several has the name of the group.
- **Tap a part** for its rest timer and weights. A group opens to its drills, each with its own tick.
- **Tap *How to do it*,** or a drill's name, for the exercise's own sheet: its steps, what it is
  for, what you can swap it for and what to do if it hurts. Swipe it down to close it.
- **Tap its circle** to mark it done, or to undo that. The next part's circle is teal.
- **The button at the bottom** starts the workout, one exercise at a time, or resumes it where
  you were. See [Doing the workout](#doing-the-workout).
- **On a practice or game day** the warm-up comes before the session and the Nordics and any
  lift after it. The button starts the warm-up, then waits: *Start after-practice work* is for
  when you are back. At a tournament the list also has the shorter warm-up for later games.
- **On an Easy day** you can do the easy work or tap **Rest today**, which won't count as missed. If you said you
  are ill or in pain, there is no button, and the notes say when to start again.
- **On a rest day or a day off** there is nothing to do, and Today shows what comes next.
  **Undo** takes back a day off.
- **Optional recovery** is at the end of the list. You never need it to finish the day.
- **Under the day's name** is how long it takes and how much of the plan it is, such as "About 28 min · Lighter day".
  It follows your check-in and injury limits. Tap it for the reasons.
- **The card below** has your check-in, your injury limits when you have some, and **Change today**. Tap a row to open it. What you must do to stay safe is written out below the card, or above it if
  you should rest.
- **One question at a time** waits in a line under the card, such as when your season is.
  Tap it when you have a moment.
- **Once the workout is done,** the check-in and **Change today** are gone from here. On a practice, game or pickup day that is after the work that follows it, or once you say how hard it was. To put something right, open the day in Plan, where both still are. If something hurts later, tap **Set limits** beside "Does anything hurt now?", and tomorrow's workout changes.
- **Change today,** the last row of the card, asks what's different today: no gym or no field, something hurts, time away, the kind of day, or other work instead. Beside it is what you have set, such as "Dumbbells only". It also has **Mark all done**, for a day you did without the app. See [Day controls](#day-controls).
- **Tomorrow** shows what kind of day comes next, which pillars are in it and how long it takes.
- **Weeks on plan** counts the weeks in a row you followed your plan, with this week filling in under it.
  The number catches fire at 2 weeks. See [Weeks on plan](#weeks-on-plan).

The tap that finishes the day fills the screen for a moment: the disc lands, and the number of
exercises you did is as large as it goes. Then it becomes the block at the top of Today, under a title such as
"Strength day done", and confetti comes out of the disc. A tap ends it sooner. After pain, illness or a sore spot, while
easing back after time away, when you skipped something because it hurt, or on the day you set or raise an
injury limit (unless you clear them all again), there is only a plain line, such as "You did 5 exercises."

**How hard was that?** opens under it: tap a number from 1, easy, to 10, all out, for the whole day together, or **Skip**.
Tap the row later to change or clear it. You can also answer before the day is finished, or on a past day. On a
practice, game or pickup day your answer also says that you played, so the day is finished once the rest of its work
is done. If you ticked none of the warm-up, the button still offers it, and **Mark it done** beside "Did you warm up?"
finishes the day. The circle beside **Practice** or **Game** asks the same question. Tap it again, or the number that is
set, to take the answer back.

When the day also puts your week on plan, the screen stays teal and shows your new count. It goes after
a few seconds, or with a tap, and comes once a week at most.

A phone that can vibrate gives a small buzz
when you tick: turn it off in *You*, under **Vibration on taps**. Today is always today: other days are
in [Plan](#your-week).

### Weeks on plan

A week is on plan when you do about three-quarters of its work, or miss no more than one training day.
It counts as soon as nothing is left to do in it. Extra work adds nothing.

From 2 weeks in a row the number catches fire, and the flame grows every 2 weeks, up to 10. Being ill or hurt never puts it out, once the
app knows.

Rest days, Easy days, days off and tournaments never count against it. Nor do days you were ill, hurt or away, once the
app knows: check in, or say so in **Change today**.

**On hold** means that nothing was ticked for some days and the app wants to know why before it counts them. Tap
**Answer** and say what kept you away. Any answer brings your weeks back. *I was ill* or *I was injured* can
also make your next days easier.

### Doing the workout

**Start workout** on Today opens the first exercise over the whole screen: its name, how much to
do, when to stop and one line on how. Warm-ups, landings and other small drills come as one page
with a tick for each.

- **The big button** always does the next thing: **Set done**, **Done**, **Finish exercise** and, at the end,
  **Finish workout**, or **Save and finish** after a lift. **Undo** is under it until you move on.
- **Lifts, sprints, jumps, Nordics and Copenhagens go set by set.** **Set done** starts the rest, and
  the screen becomes the timer. When it ends, the phone beeps, the screen lights up and the disc says
  **Go** until you have done the next set. Android phones also vibrate. **+30 s** and **Skip rest** change
  it. If you did the sets without the phone, tap the path at the top, then the button under the list.
- **The beep also plays while your phone is on silent,** but it stops your music, and an iPhone doesn't start it again by itself.
  To train with music, open *You*, then **Rest alert**, and pick **No beep**: then the whole screen says **Go** instead.
  **Test rest sound** there shows what your choice does, and offers a second way if you hear nothing.
  Starting a rest makes no sound, and no alert comes while the phone is locked.
- **A range, such as 4–6 sprints,** can stop at its low end: tap **Finish exercise**. Do more only while you are fresh.
- **After a lift's last set** it asks what you lifted, filled in from last time. **Save** it or **Skip**.
  If the sets had different weights, save the heaviest.
- **The rest goes on** if you close the player, look at another exercise or the phone sleeps. A bar
  shows it. After the app reloads it ends without a sound until you tap something.
- **The path at the top** shows how far you are. Tap it for the whole workout, to jump ahead, go
  back or undo a part. What you jumped past comes back at the end.
- **How to** and **Swap** open the exercise's sheet. **Log weight** or **Change weight** is beside them once a lift has begun.
- **Something hurts?** can skip the exercise for today, set an injury limit, or stop for today.
  What you did is saved, and **Carry on** on Today takes a stop back. Another device still
  asks for that work, so set a limit if it shouldn't.
- **After an injury, a long break or a sore arm** some work has to be pain-free before harder work
  comes back. **Done** then asks whether anything hurt before it marks it.
- **✕** or your phone's Back closes it and keeps everything, the sets you have done included. Today then
  says **Resume workout**. Another device knows about finished exercises, but not about single sets.
- **Before a practice or game** it ends with the warm-up. Come back for the work after it.
- **The screen stays on** while it is open, where the phone allows it.

**Plan** — with a switch at the top, which your phone remembers:

- <a id="your-week"></a>**Week:** how your week is in a few words, such as "Lighter week", and your seven days.
  Tap the **i** for the reasons, your season included. The row of icons counts the exercises you have done for
  each pillar that has work this week. The arrows at the top go to other weeks.
  - **Each day** has its main pillar, or its practice, game or rest, and its length. "+20 min" comes on top of a
    practice. Once you start it counts what you have done, and a check means it is done. A **bandage** means the day
    was planned within your [limits](#injuries-and-limits), and a **lock** that you kept its workout.
  - **Tap a day** to open it: the same page as Today, with its parts, check-in and **Change this day**. The arrows
    go to the day before and after. Past days show what you ticked, and you can still tick one late.
  - **Edit games and practices** sets each day, or the whole week at once: **Copy last week**, **Practice Tuesday, game
    Sunday**, **Tournament this weekend**, **Pickup Saturday** or **Clear them all**. Each of these can be undone for 8
    seconds, and days that are over or begun stay as they are.
  - **The dots** at the top have **Clear this week's ticks**.
- **Month:** a calendar with what each day is: practice, game, day off, event, resting up or recovery. A full circle is
  a finished day, a dashed one is partly done, and a cross is missed. A dotted path leads up to each event and away from it.
  - **Tap a day** to open its page, weeks or months out too. **Change this day** there makes it a practice, a game or a day off.
  - **Coming up** lists your events, with how many days are left and when you begin to rest up. Tap one to change or delete it.
    Past events are in the month they were in.
  - **Add event** adds a tournament, tryout or camp. A name and a first day are enough, and the page shows what the plan does around it.

**Progress** shows whether your training is working. Your weeks on plan and your training score come first, and a
tap on any row opens its page:

- **Training score:** how much of your plan you did in the last four weeks, out of 100, and its line over 12 weeks. It counts
  lifts, speed and injury prevention. Days you are ill, hurt or away never lower it, once the app knows. It has no target.
- **Lifts:** the most you could lift once, worked out from the sets you log. Tap a lift for its chart and its last sets.
- **Tests:** your 10 m sprint and broad jump over time, your last landing check, and when to test.
- **Your stage:** Foundation, Build or Advanced, and what the next one needs.
- **Check-ins:** how you felt and how sore you were over four weeks, and your watch's numbers if you type them in.
- **History:** the last four weeks, day by day, and the training you did outside the plan.

Touch a chart, or use the arrow keys, to read any day on it.

**You** — tap the circle at the top right. It has the first letter of your name once you
are signed in. A list shows each setting as it is now, and a tap opens it:

- **Training:** your [training goal](#training-goal), [equipment](#equipment),
  [season](#season-phase), rest day, [injuries and limits](#injuries-and-limits), lifting
  steps and point length.
- **About you:** your [watch](#readiness-check-in), and bodyweight and height.
- **App:** the theme, the rest alert, and vibration on taps. The theme is dark until you pick **Light**, which is
  easier to read in bright sun, or **Same as phone**. Each phone keeps its own. Text follows your phone's own
  text size, up to twice the usual: change it in your phone's settings.
- **Account and data:** [account and sync](#cloud-sync-use-it-on-several-devices),
  [backup](#backing-up-your-data) and privacy.
- **Learn:** the **exercise library** and **How Breakside works**.

**The exercise library** has a row for each kind of training. Tap one to open it, then an exercise for how to do
it, when to stop and what it is for. Or search, by name or by what it is for, such as "hamstring". The number is the
usual amount: your day says how much to do. A line under the name says if your plan leaves it out for more than a day,
and why, such as *Left out by your limits*, *Only with a full gym* or *Comes with Build*. If it hurts, skip it from now on there, and
bring it back there too.

**How Breakside works** explains the app and the reasons behind its rules, one topic on each page, with buttons to
the settings it is about.

*Back* at the top closes a page, and so does your phone's own Back.

**Without an account,** the top of *You* says that your training is saved on this device only, with a button to make one.

**The cloud at the top** shows where your data is saved. Tap it for your account and sync.

| Shape | Means |
|---|---|
| Cloud with a check | Saved in your account |
| Cloud with an arrow | On its way, or waiting for a signal |
| Cloud crossed out | On this device only |
| Red circle with an exclamation mark | Something needs you |

## How hard a practice or game is

Each day is **Training** (planned for you), **Practice**, **Game** or **Day off**. Change it
in Plan, under **Edit games and practices**, or open the day and tap **Change this day** (**Change today** on Today). A practice
or game also has a level, which drives everything else. A game is Medium, High or Max.
Pickup is a Chill or Light practice.

| | Meaning | Effect |
|---|---|---|
| **Chill** | Easy jog or social pickup | A casual day: training still goes here and still counts, kept to a short session. Do sprints, landings and jumps before you play |
| **Light** | Easy, almost no sprinting | Same as Chill |
| **Medium** | A normal practice or game, with some sprinting | Counts as the day's session. No sprints, jumps, layouts or hard cuts the day before, and only accelerations the day after; lifting the day before is avoided |
| **High** | Hard for most of it | Counts as the day's session. No sprints, jumps, layouts or hard cuts the day before, and only accelerations the day after; lifting avoids the days either side |
| **Max** | About 3 hours, several games, or conditioning added | Same as High, with more (optional) recovery work |

A practice and a game at the same level change the rest of the week's training in the same
way. A game gets the shorter [game warm-up](#the-six-pillars), and landing drills, ankle work
and Nordics go on other days. Add tournaments under **Plan → Month** as events, so you rest up
for them. You can still set a practice or game on a day of resting up or recovery.

Games you entered before this control existed are still practices. Change the ones ahead
to **Game** if you like.

Games can go on **any** day; the week re-plans around wherever you put them.

**A regular schedule is entered once.** Set one week (say Tue and Sat
practice), then in **Edit games and practices** copy it to the next 4
or 8 weeks. **Add** keeps one-off games you already entered on other days;
**Replace** clears them, for when your regular schedule changed. Days you
marked off stay off, tournaments are untouched, and any single day can still
be changed afterwards.

Within the week, the rest day, the sprint day and the lifting days are chosen
together: the app scores every combination and keeps:

- **One rest day a week** with no training. A day you marked off counts. Pick a
  preferred rest day in *You*, or leave it on Auto; a game on that day
  always wins and the rest day moves.
- **A minimum:** at least two lifts a week while building (one in-season)
  and one speed session, even in a crowded week. Some Advanced weeks
  [split it over two days](#two-short-speed-days). Before, two hard practices and
  a game a week left no lift at all.
- **Distance from hard sessions:** lifts go as far from games and hard practices
  as the week allows. The day after one is better than the day before, and a
  short lift after practice on the same day is the last resort.
- **Hard work stays clear of hard days:** layouts, jump catches, hard cutting drills and
  Advanced's lift-and-jump pairs give way to easier work the day before and the day after a
  Medium-or-harder game or practice. Speed never goes the day before one. It goes the day
  after only when no clearer day is free, and then it is accelerations only, with a small
  set of landing drills in Foundation. If you add a game next to a day you have already
  started, its unticked hard work goes too, and any speed it lost moves to a clearer day.
- **Speed on a pickup day is short,** because the pickup is running too.
- **Spacing:** no lifting the day before sprints, no back-to-back lifts, no lift /
  sprint / lift runs where it can be avoided. When days are scarce, sprints and a
  short lift can share one day (sprints first).

Work that does not fit is left out rather than crammed in, and each day stays one
session long: extra throwing or conditioning on a lift or speed day is one block.

A **Tournament or Tryout** (added under **Plan → Month**) is different from several
Max days in a row, and you should use it for anything multi-day. Only an Event
adds all three parts: **resting up** before it, the event itself, and **recovery**
after. Events also pause your strength cycle (see below) and override manual
settings on the days they touch.

### Resting up and main events

When you add an event, say whether it is a **main event**. That is for the one or two you most
want to peak for: two a season at most, five weeks apart. In a series such as sectionals,
regionals and nationals, pick only the last. You can switch an event either way on its page
until it starts.

**What you can change later.** Tap an event under **Plan → Month**. Whether a finished day was missed depends on your events,
so what is behind you stays: once an event has begun its first day is fixed, and once it is over so are its dates. You can still
change its name and type, add the average point length and, until its recovery ends, take longer to recover. Leaving the page without saving keeps
what you typed until the app reloads, and a message takes you back to it. Deleting an event ahead can be undone for 8 seconds.
One you have already rested or played for asks first, because those days then count as ordinary days.

| | Main event | Normal event |
|---|---|---|
| **Resting up** | 7 days in Foundation (5–7), 10 after that (5–14) | 3 days (0–3) |
| **More than 3 days out** | About half the sets, at the same weight and speed. Last lift at least 5 days out. No extra conditioning, and only short, easy throwing | Normal training |
| **3 days out, or 2** | Three short sprints to stay sharp, plus half your flying sprints if you do them | Three short sprints |
| **The other last days** | Easy throwing and recovery work | Same |

- **No lifting in the 48 hours before any event.**
- **The short sprints** never fall on a practice, the day before one, or a day off. You get them
  only if you have been sprinting lately, and a sore spot or an Easy day takes them out.
- **Nothing new starts before a main event:** no new exercises, barbells, fitness tests or stage.
- **Practices are the conditioning.** With none in all that time you get one short set of
  6 × 20 m runs, 5 or 6 days out. Ask your captain to shorten practice, and don't add sessions.
- **An event you added before this version** keeps its length of resting up. If that was more than 3
  days, the earlier days now have half-size training instead of none.

## Training goal

Choose how much a week holds in *You*: a tap picks it, and the app says what changes and when before it does. The goal never changes which exercises you are
ready for.

| Each week | Light | Regular | Competitive |
|---|---|---|---|
| **Lifts** | 2, the second a short one; 1 in-season | 2; 1 in-season | 2; 1 or 2 in-season |
| **Speed** | 1 day | 1 day | 1 day, sometimes split in Advanced |
| **Conditioning** | None with a Medium or harder practice or game; otherwise 1 easy run, ride or small-sided game session | 1; none with two of those days | Up to 2 |
| **Throwing** | About 10 easy minutes | 1 block | 2 or 3 blocks |

- **Every goal keeps** practice warm-ups, landing drills, Nordics and Copenhagens.
- **Your score goes by your own plan.** Days with nothing planned are rest days, so you can't miss them.
- **A change starts on a Monday.** Moving down is at once. Moving up adds sessions a step at a
  time, one a week at most. A step waits while you rest up for a tournament, in a tournament week or a lighter week, in easy
  weeks after a season, while you are ill, hurt or easing back, after two weeks with mostly low
  check-ins, and after a week you didn't train. An injury limit holds it back for four weeks at most.
- **Light's second lift never replaces the speed day.** In a week too crowded for both, the lift goes.
- **Light has no hucks or pulls.** Build those up at practice before a tournament. After a spell of
  Light, hard throwing starts short again.

## Equipment

Say what you can train with in *You*: **Full gym**, **Dumbbells only** or **No gym**.
Plans and swaps then use only what you have.

- **Every lifting session keeps a squat, a hinge, a push and a pull.** With dumbbells that is goblet
  or split squats, Romanian deadlifts, push-ups or overhead presses, and rows. Without a gym it is
  squats with a loaded backpack or split squats, single-leg glute bridges, push-ups and backpack rows.
- **Landings, Nordics, Copenhagens and throwing stay,** and so do sprints, except Advanced's with a
  sled, a band or a box. A tempo run or small-sided games
  replace the bike. Boxes, sleds, bands and foam rollers leave the plan.
- **It applies from today.** Finished days and ticked exercises stay. Changing back the same day
  undoes it.
- **Barbells stop until you have a gym again.** Back within a week, nothing changes. After a longer
  break they come back on a Monday with a light week, but not in a week with a tournament or while you rest up for one.
  After four weeks or more they start again with four easy weeks, and Advanced's own lifts come after
  at least eight weeks with barbells.
- **If you skip running as an injury limit and have no bike,** no conditioning is planned.

## The six pillars

| | Pillar | What it is |
|---|---|---|
| 🟠 | **Strength** | Light first lifts, then barbells, then a 4-week cycle. |
| 🟣 | **Throwing and skills** | Throwing power and mechanics, cutting footwork, contested-disc work. Easier on your body, so it fits on days strength and speed cannot. Hard throwing is one day a week. |
| 🔵 | **Conditioning** | Small-sided games, easy tempo runs, bike work, aerobic base. [Repeat sprints](#repeat-sprints) before the season, from Build on. |
| 🔴 | **Speed** | Acceleration, deceleration, change of direction, and relaxed flying 10s after a few weeks. Harder jumps, faster sprints, full-speed cuts and 180° turns in Build; all-out sprints and depth jumps in Advanced. Sprints and cuts are always concentrated into one day. |
| 🟡 | **Injury prevention** | Warm-ups, landing drills, Nordics and Copenhagens, ankle and calf work, arm care. Mostly the best-proven way to avoid injuries, so it's part of the workout. |
| 🟢 | **Recovery** | Mobility, foam rolling, light core work and breathing. Optional on game and practice days. |

Exercises are **listed in the order you should do them**, and the day runs
speed, throwing and skills, strength, conditioning, injury prevention, recovery. The warm-up and
landing drills are injury prevention too, but come first. Do them in that order: if you are
cooked after the first, you know to scale the rest rather than finding out halfway in.

**Foundation speed days have no all-out sprints.** You get six accelerations (10 m
at first, 20 m from your fourth trained week with sprints), stops, and planned cuts at moderate
speed.

**Relaxed flying 10s join them after four trained weeks and four acceleration
sessions:** a 20 m run-in, then 10 m fast but relaxed, with about 4 minutes between
runs. You start with two and build to four as you do them. They are left out when your
legs may not be fresh or ready, and the acceleration card says why: next to a hard day,
on a pickup day, or until you have done accelerations again after a break, pain,
illness, a sore spot in the leg or clearing a limit on sprints. They never start in the five days before a
tournament.

**No group, or no bike?** Open the exercise and look under *Swap it for*. A bike
session always offers a run instead, unless you have skipped *Running conditioning*.
Small-sided games offer solo runs once you have four trained weeks.

**Landing drills (Foundation) come right after the warm-up**, on the speed day and
one or two other field days, never two days in a row. There are four: a snap-down,
a two-foot jump and stick, a one-leg landing that alternates between a forward hop
and a sideways skater hop, and small hops or a low box jump. Do them on grass or
turf at 70–80% effort, aiming for a quiet, still landing.

| Trained weeks with a landing session | Landings on the speed day | On other days |
|---|---|---|
| 1–2 | 28 | 28, one day |
| 3–4 | 40 | 25, one day |
| 5 onward | 50 | 25, up to two days |

**A trained week** is a finished one where you ticked at least 75% of its lifts, speed and
injury prevention, and at least half of each, over two days or more with a lift or speed exercise
among them. Recovery, throwing, arm care and conditioning don't affect it.
Practices between Tuesday and Saturday can be landing days too. Pickups and lift-only
days never are.

**Practices and games have their own warm-up,** with a tick for each part:

| | Parts, in order |
|---|---|
| **Practice** (Medium or harder) | Jog and skip, mobility, balance, landing drills on a landing day, planned cuts, three build-ups |
| **Game** (Medium or harder), tournament day, or a practice close to a tournament | Jog and skip, mobility, planned cuts, three build-ups |

It takes about 12 minutes, or a little over 20 with landing drills. If your team runs its own
warm-up, jog first, or add the balance and landings after the team's running, and tick the
parts the team's covers: they count toward a trained week. Before each
later game of a tournament day, do 4–5 minutes and two build-ups. Pickups and light practices start
with the ordinary field warm-up.

**The rest of injury prevention is placed by the week, not by the day:**

- **Nordic + Copenhagen** (hamstrings and groin): twice a week. In-season it's once in a
  week with two or more practices (Medium or harder), games or tournament days. They go after practice first,
  then on lift days: never before practice, on the rest day or a game day, the day before
  a practice or game, or within two days of a tournament, because of the soreness they
  cause. If no day is clear, one short set follows the week's last practice, or its last game if you had no practice. You start
  with one set of each and reach three after three weeks that had them.
- **Ankle & calf** (balance reach and calf raises): twice a week on other days.
- **Arm care** (band external rotation, Y/T raises and a towel squeeze): about six minutes
  twice a week, at least two days apart. After practice, never before. No band? Swap it
  for the lying version, and [without a gym](#equipment) you get it anyway. It's sensible but less proven than the rest, so skipping it
  doesn't stop a week from counting.

A block is only added to a day with room for it.

**One day a week has hard throwing:** the distance ladders and pulls, and huck reads in
Advanced. It is at least four days from the last one and from a tournament, and there is
none in a tournament's week. Other days have break-mark and off-hand throws. If you hucked
a lot at practice, swap it for break-mark throws: the app can't see that.

| Trained weeks | Ladders | Pulls | Huck reads | Off-hand, each shape | Break-mark, each side |
|---|---|---|---|---|---|
| 0–3 | 4 sets of 6, 10 to 25 yd | None | None | 3 sets of 5 | 3 sets of 5 |
| 4–7 | 5 sets of 6, 15 to 35 yd | 6–8 | 10 | 3 sets of 10 | 3 sets of 8 |
| 8 onward | 5 sets of 6, up to 40 or 45 yd | 12–15 | 20 | 3 sets of 15 | 4 sets of 10 |

## Day controls

**How do you feel?** and **Change today** are on Today, and on each day's page in **Plan**, where they are called
**Check-in** and **Change this day**.

**Change today** has a row for each thing that can be different, and only the rows that apply to the day. Tap a row to see its answers. Your answer saves by itself, and *Tap here to undo* shows for 8 seconds. If you tick something or change the day again first, the day stays as it is.

**Kind of day:** Training, Practice, Game or Day off. A practice or game also asks how hard it is. Chosen by mistake? Change it back: a day you had started, kept or finished has the same workout. It is planned again instead if you have done that work on another day since, or lifted or sprinted the day before or after. The same goes for a swap.

**Keep this workout** is for a day ahead that should stay exactly as it is even if the rest of the week changes. A kept day shows a lock. You don't need it for past days: they, and today once you tick anything, are kept automatically. Changing the day or swapping it stops keeping it, and changing it back keeps it again.

In the other rows, tap a choice again to take it back:

- **No gym:** *Dumbbells only* or *No equipment* keeps the day's lifts, in versions you can do. *Lift another day* moves them if a safe day is free that week.
- **No field:** the week is planned again without sprints, games or disc work on that day. Landing drills stay. If you have already started, what's left of the field work comes off and isn't moved.
- **Something hurts:** *Just today* opens today's check-in, and *Until it is better* opens your injury limits. Other days have only the limits, which count from today.
- **Been away, ill or hurt:** see [Coming back after time away](#coming-back-after-time-away). Only on today.
- **Something else instead:** swap the day's main work for another kind. What comes off goes on another day that week if one is safe. A lift you swap in counts as one of the week's lifts, so it is offered only while the week has one left and there is none the day before or after. You can't swap a day that is over or that you have started, or a game or practice day, where the session is the training.

**Mark days off explicitly.** A day you simply ignore is recorded as a *missed
session*, which pulls next week's volume down. A day marked off is understood as
planned rest and does not count against you; up to two a week are ordinary rest
and never make the week a "recovery week".

**Finished days don't change.** Once a day is in the past, or you have ticked
anything on it, its workout is kept as it was, so adding a tournament or next
week's games re-plans only the days still ahead.

An open lift logs your weight, reps and how hard it was: 10 is nothing left, 8 is two reps left.

## Readiness check-in

Two answers each morning: **how you feel** and **how sore you are**. No watch needed. Tap **How do you
feel?** at the top of **Today** and answer. The last answer saves it and closes the sheet. The row then says what you
answered, such as *Low, barely sore*, and the workout changes to fit.

| Your answers | Today is |
|---|---|
| Okay or better, and a bit sore or less | The full session |
| Low, or sore | A **Lighter** day |
| Awful, or very sore, or both low and sore | An **Easy** day |

- **Tapped the wrong one?** Tap the message at the top to undo it. Later, tap the row to answer again, add
  watch numbers or a note, or **Clear check-in**. Those changes save by themselves.
- **Don't want to?** Leave it: the day stays as planned. **Cancel** also takes the dot off the tab for the day.

Some answers bring one more question:

- **Any soreness from *a bit* up asks "All over, or one spot?"** One spot in the hip, leg or
  foot takes out every sprint, jump and cut today, plus landing drills, calf raises,
  Nordics and Copenhagens. The warm-up becomes easy running; lifts, throwing and easy
  running stay. One spot in the back or upper body leaves only easy throwing and no arm
  care, and hard throwing waits until you have ticked easy throwing on a later day.
- ***Awful* or *very sore* asks "Is it pain or illness?"** and shows when to stop and see a
  clinician.

If you have one sore spot or pain today, your [injury limits](#injuries-and-limits) open
after you save, unless you already have some set. Mark what hurts if it may last past
today, or tap Cancel.

**Watch numbers** are optional, and so is a note. Both are in the check-in sheet, below the questions. Say what you wear in *You*, under **Watch**, and the boxes use the names in its app:

| Watch | Its 0–100 score | The other boxes |
|---|---|---|
| **Garmin** | Body Battery, when you woke up | Sleep last night, Overnight HRV, Resting heart rate, Average stress |
| **WHOOP** | Recovery | Hours of sleep, Heart rate variability, Resting heart rate |
| **Oura** | Readiness | Total sleep, Average HRV, Resting heart rate |
| **Other,** or not set | Watch score | The same as Garmin |
| **No watch** | None | None: only a note |

WHOOP and Oura don't give stress as a number from 0 to 100, so they have no box for it. If you change
watch, days before the change keep general names. **Progress**
charts the last four weeks of your check-ins, with both answers from 1 to 5 and 5 best. These numbers never change the plan.

What each level does:

- **Lighter:** no top speed, hard jumps, hard cuts, layouts or hard throwing, and fewer
  accelerations. Landing drills stay. Lifts lose about a set and stop with at least 3 reps left.
  Conditioning and throwing drop to about two-thirds.
- **Easy:** no speed, jumps, lifts or conditioning. You get mobility, balance and
  easy throwing instead.

Of the practice warm-up, Lighter keeps everything, Easy only the balance, and a sore spot
the jog, mobility and balance. On a practice or game day, a Lighter, Easy or sore-spot check-in also says how much of it to do.

**Work a check-in takes out doesn't come back later in the week.** The one
exception is an Easy day with the week's only lift: the lift moves to a later day
that is safe for it, if there is one. If you also mark the day off, before or after
checking in, only what the check-in left can move to another day. You can check in, or change it,
after you have started. Anything ticked stays, and raising it brings the rest back.

**If you are often a bit sore,** two things change. After two speed days
in a row that were Lighter, Easy or lost to a sore spot, your next full training day gets
three build-up runs. And if at
least half of the 14 days before Monday were Lighter or Easy, that week's
conditioning is halved.

**A day with no check-in is a full session.** No data is not treated as bad data —
you never need to log anything to get your full session.

## Coming back after time away

After five days with nothing ticked, or a week if you have practices or your [training goal](#training-goal) leaves
days free, Today asks **What kept you away?** You can also open it yourself: **Change today**, then **Been away, ill or hurt**.

| Your answer | What happens |
|---|---|
| **I kept training,** with sprints and heavy lifts every week | You carry on |
| **I kept training,** but not both every week, or **rest, travel or life** | You ease back by how long you were away |
| **I was ill** | One Easy day and one Lighter day, then by how long you were away |
| **I was injured** | By how long you were away, and hard cuts, jumps and all-out sprints wait until you have done your accelerations without pain |

If you don't answer, you ease back by how long you were away.

| Time away | Easing back |
|---|---|
| 5–13 days | One Lighter day |
| 2–3 weeks | A week at 50% of the sets, then one at 70% |
| 4 weeks or more | Four weeks at 50, 70, 80 and 90% |

- **Hard work comes back last.** Hard cuts, jumps and hard intervals return in week 4
  of four, or after a two-week return. All-out sprints return when it is over.
- **Build's harder jumps** wait until easing back is over. After 8 weeks or more away, they
  and Advanced's reactive jumps also wait for a clean landing check, at least three weeks
  after coming back. Advanced's includes the box drills.
- **A week counts once you have trained on two days.** Tick what you do, or it repeats.
- **Practices you don't tick can't end two weeks away or an illness.** Tick your warm-up.
- **Tapped the wrong answer?** **Change what kept you away** corrects it.
- **Throwing builds up again too.** It starts short after two weeks or more away. After an
  injury, pain anywhere but the hip, leg or foot, or clearing a limit on throwing, pushing or
  pulling, hard throwing waits for one easy throwing day, after the day of a pain check-in. The middle amounts come back after
  three throwing days and the full ones after five. Tick them, or it keeps waiting.
- **An "I'm ill" or pain check-in, or clearing a limit on your legs,** eases the next
  days the same way.

## Injuries and limits

Hurt something? Open your check-in on Today and tap **Injured or hurting? Set limits** (or *You*, then
**Injuries and limits**). There is no injury list: you mark what hurts by what it
stops you doing. Each area can be **Full**, **Easier** or **Skip**. The line above **Save limits** counts what is
left out and what is lighter: tap it for the names.

| Area | Covers |
|---|---|
| Top-speed sprinting | every sprint: accelerations, falling starts, relaxed flying sprints and the sprints in disc drills, plus full-speed cuts and 5-10-5s, and all-out and sled sprints in Advanced |
| Short sprints & cutting | acceleration, cuts, stops, agility |
| Jumping & landing | landing drills, bounds, skying for the disc, layouts, calf raises |
| Running conditioning | tempo, repeat sprints, small-sided games, long runs |
| Groin & inner thigh | Copenhagen planks, cuts and sideways moves, all-out sprints, layouts |
| Squats & lunges | knee-dominant leg lifts, all-out bike work |
| Deadlifts & hamstrings | hinges, Romanian deadlifts, Nordics, lower back, relaxed flying sprints |
| Pushing | presses, hard throwing, arm care: chest and shoulders |
| Pulling & grip | rows, pull-ups, carries, hard throwing, arm care: back, arms, hands |
| Core & rotation | chops, rotational throws, anti-rotation |
| Throwing | every throwing drill, and arm care |
| Catching & layouts | catching, contested disc, diving |

- **Easier** drops the exercises that load the area hardest and keeps the rest
  at about two-thirds of the sets or minutes, with lifts stopping with at least 3 reps left.
- **Skip** drops everything that uses the area. A kind of training left empty is not
  planned at all (skip all running and jumping and there is no speed day); a
  kind left partly empty just gets a shorter session. With top-speed sprinting
  skipped, warm-ups end in easy runs under 70% instead of build-up runs.
  With the groin skipped it also leaves out everything sideways.
- **One exercise:** open it in a workout. **This hurts** is at the bottom: tap **Skip it from now on**. That also
  takes out what would hurt the same way: all hard throws, all top-speed sprints, or every
  hard jump if it was a landing drill. Undo from the message, or bring it back later in the exercise library or in
  *Injuries and limits*.

Some starting points: a sore heel or plantar fasciitis, running, jumping and
top speed on Easier. A pulled hamstring, top speed and short sprints & cutting on
Skip, and deadlifts & hamstrings on Easier. (Top speed takes out the sprints; short
sprints & cutting also takes out the stops and cuts.) A groin strain, groin & inner
thigh on Skip: easy straight running, moderate stops and lifts stay. A jammed finger, throwing, catching and pulling & grip
on Skip.

Limits apply from today on, including a workout you have already started;
finished days keep what they had. Whatever you have ticked stays ticked, even if you
then say it hurts. Undo a limit and today's exercises come back, unless you have
already done the ones that stood in for them. The **Injury** row on Today says how many limits you have until
you clear them. Tap it to see or change them. If pain lasts more than a week or
two or keeps getting worse, see a physio or doctor.

## Lifting in Foundation and Build

Each session has four lifts: a squat, a hinge, a push and a pull. Two lifts a week
alternate between two sessions. With one lift a week, it is the same session every time.

| | First session | Second session |
|---|---|---|
| **First lifts** | Goblet squat, dumbbell Romanian deadlift, push-up, single-arm row | Split squat, trap bar deadlift, dumbbell overhead press, lat pulldown |
| **Barbell lifts** | Front squat, barbell Romanian deadlift, incline dumbbell press, pull-ups | Bulgarian split squat, trap bar deadlift, dumbbell overhead press, single-arm row |

They get harder in steps:

| Step | Sets and reps | Effort |
|---|---|---|
| **First 4 lifting sessions** | 2 sets of 8 | Stop with 3-4 reps left |
| **After that** | 3 sets of 6-10 | Stop with 2-3 reps left |
| **First 4 weeks with barbells** | 3 sets of 8 | Stop with 3-4 reps left |
| **After those** | 3 sets of 6 on heavy squats and deadlifts, 3 sets of 8 on the rest | The 4-week cycle below, with at least 2 reps left the first time. In-season, 2-3 reps left every week |

- **Never lift to failure.** Before barbells, add weight once every set reaches 10 reps.
- **Push-ups and glute bridges** have more reps instead of weight: 6-12, then 8-15. The
  card says how to make them easier or harder.
- **Barbells are your choice.** After 8 lifting sessions Today asks whether every rep was
  clean. *Yes* starts them on the next Monday clear of tournaments. *Not yet* asks again in two
  weeks. *No barbells where I train* stops asking and swaps the trap bar for dumbbells. **Lifting steps** in *You*
  shows where you are, and can start them or go back to the first lifts.
- **Barbells wait** while a limit is on squats, deadlifts or a leg exercise, and while you
  are easing back.
- **A session counts** when you tick at least half its lifts. Steps change at the start of
  a week, never partway through one.
- **No gym, or only dumbbells?** Say so under [Equipment](#equipment), and the plan uses other lifts.
- **"This hurts" on a lift** also takes out the harder ones of its kind. On a barbell lift it
  takes out every barbell lift of that kind, and an easier one replaces it. One of
  Advanced's lift-and-jump pairs takes out the other pairs too.

**Advanced** adds lift-and-jump pairs, core work and carries. If you weren't in Advanced
before these steps existed, they start after 8 weeks with barbells, including one whole cycle.
If you have chosen a training goal, they also need 12 sessions with barbells.

### Lifting in-season

Once you are on barbells, in Advanced too, every in-season week has the same four lifts:

| Lift | Sets and reps |
|---|---|
| Front squat | 3 sets of 6 |
| Barbell Romanian deadlift, or trap bar deadlift if you were in Advanced before the steps | 3 sets of 6 |
| Incline dumbbell press | 3 sets of 8 |
| Pull-ups | 3 sets of 8 |

- **Stop with 2-3 reps left every week.** Your first four weeks with barbells stay
  at 3 sets of 8 with 3-4 reps left. So does Advanced's first week with these lifts.
- **One lift in a week with a tournament,** or with one in the 3 days after it. Other weeks have a second one where it fits. Both
  are then shorter, with the push on one day and the pull on the other.
- **Advanced's own lifts come back after the season,** with 3-4 reps left in the first week and at
  least 2 in the second. The lift-and-jump pairs count their own two weeks. While you rest up for a main event you keep the lifts you had when it started.
- **The first lifts don't change** with the season.

## The 4-week lifting cycle

Four weeks after barbells start, and in Advanced, lifting runs in a cycle outside the season:
in weeks 1–3 you stop with fewer reps left each week, and week 4 is a [lighter week](#lighter-weeks). [In-season](#lifting-in-season) the effort is steady.

| Week | Target | Sets |
|---|---|---|
| 1 | Stop with 3-4 reps left (light, learn form) | full |
| 2 | Stop with 2-3 reps left (moderate) | full |
| 3 | Stop with 1-2 reps left (heavy) | full |
| 4 | Stop with 3-4 reps left (lighter week) | about half |

Match the **reps left**, not a fixed weight. Go up or down in weight to hit it.

The cycle **pauses** around events, from resting up to recovery, and in weeks whose
lifts mostly didn't happen (under half the lift exercises ticked, or nothing on
record), so it stays in phase with your season and your actual training. Rest days
don't pause it.

The cycle **restarts at week 1**, with the lifts you were on, after any of:

- 14 days in a row with no training: nothing ticked, no Medium-or-harder game or
  practice, no tournament, and no set or activity logged
- two full Monday-to-Sunday weeks without lifting, even if you kept practicing
- two easy weeks [after your season](#after-your-season)

If you trained somewhere else, log it by hand in Progress → *History*. It counts as
lifting only on a day the plan had a lift.

Log your sets, inside the lift, on Today or on its day in Plan, so you can check the cycle is working: once your lifts follow it, week 3
should be heavier than week 1 at the same effort. If it isn't, your weights aren't going up, and
Progress → *Lifts* shows you that.

## Lighter weeks

A lighter week has about half the work, so your body can catch up. It is planned ahead. A Lighter
*day* is different: that comes from your [check-in](#readiness-check-in), and only for that day. Every exercise stays:

- **Halved:** the sets of lifts, sprints, jumps and conditioning. With 3 sets, squats, hinges and single-leg lifts keep 2 and the rest keep 1.
- **In full:** warm-ups, landing drills, Nordics, Copenhagens, ankle work, arm care and throwing.
- **No added weight,** even if you feel fresh.

| When | How often |
|---|---|
| Off-season and pre-season | Week 4 of the cycle |
| In-season | After six weeks in a row without a tournament or an easier week |
| Your first 8 trained weeks, and first 4 barbell weeks | None: the loads are still low |

Week 4 is a normal week, with lighter lifts, if one of the three weeks before it was a lighter week, resting up for a main event
or the event itself, easing back after time away, or an easy week after your season. A sick day changes nothing.
Resting up for a main event, from that week or the next, also takes its place. A lighter week
stays one until Sunday, whatever you change in Plan. On a day of easing back or resting up, or with a low
check-in, the bigger cut counts, never both.

## Season phase

Today asks when your season is, and you can add or remove dates under **Season** in *You* at any
time. It shows the phase you are in and each one in the year ahead, with its dates. Add every season you play, such as college and club. *Not sure* is fine: the app asks
again in 8 weeks, and asks for your next season when the last one is over. Before saving, it
shows what this week and next week become.

Each week gets the first of these that fits:

| The week | Phase |
|---|---|
| Is in a season | In-season |
| Is between two seasons, or a season and a tournament, that are less than four weeks apart | One easy post-season week, then in-season |
| Is one of the two full weeks after a season, or one you added | Post-season |
| Is next to an event outside your seasons, or in the days of resting up or recovery around one | In-season amounts |
| Starts in the 8 weeks before a season | Pre-season |
| Is before a season, but earlier than that | Off-season |
| Has no season ahead | Your events decide: in-season with one in the next four weeks or the last 10 days, pre-season at 4–10 weeks, otherwise off-season |

- **An event up to 3 weeks before or after a season counts as part of it.** The season page in *You* shows the date it moved.
- **Practices and league games never decide the season.** They still cut that week's extra conditioning.
- **New dates never make the week you are in harder,** and nor does going back to Auto. In-season and post-season start at once; anything else starts next Monday.
- **You can set the phase by hand instead.** That starts at once and stays until you change it. During a post-season week it starts on Monday.
- **To change a season's dates,** remove it and add it again.

| Phase | Effect |
|---|---|
| **Off-season** | Highest amount of strength (×1.2) and throwing and skills (×1.25) |
| **Pre-season** | Speed and conditioning get priority in weeks with games or practices (both ×1.15). An open week already has as much as fits: one full speed day and two conditioning days |
| **In-season** | Lifting drops to two-thirds, and [barbell lifts stay the same all season](#lifting-in-season). The games are the load; the lifts hold what you built. |
| **Post-season** | One light lift, up to two easy runs, rides or swims, and short prevention work. No sprints, jumps or throwing drills. |

### After your season

Two easy weeks come first, so sore spots can heal. You can skip the lift and the
aerobic work, but keep the short prevention work. Nothing in them counts as missed. In the last one Today asks whether you need another, up to four in all. The
season page in *You* can add one or take one back.

Then the plan builds back up: two weeks at 50% and 70% of the sets, or four weeks if you took
four easy ones. Sprints start short, and hard cuts and jumps come back last. This happens even
if you did every easy session, because none of them had a sprint. Fitness tests, and a new
stage you have earned, wait until that is over.

## Missed sessions

A training day with nothing ticked by its end, and not marked off,
counts as missed. **Games and practices rated Medium or harder count as played**
on their own, so they are never missed. **Neither are the last 3 days before a
tournament and the recovery days after it,** even if you add it afterwards: resting then is the plan. Earlier days of a
main event's rest still have work that counts. An Easy day after a low check-in isn't scored unless you tick something.
A casual Chill/Light pickup day still has work that counts. Three
consequences of a missed day:

- It counts for half toward spotting a recovery week.
- It can make its own week and the next two smaller. At 4 or more missed, the plan shrinks by about
  15%, which usually means fewer lifts and throwing drills. At 2 or 3 it is 7%, which often
  changes nothing. The week in Plan says so when it is smaller.
- Its lifts, speed and injury prevention count as not done when the app decides whether the week
  was a [trained one](#foundation-build-and-advanced).

An activity logged that day (Progress → *History*) means the day no longer counts as
missed: the session happened and just was not ticked. If you
log it as a lift and the plan had lifts that day, your lifting cycle moves
on and those lifts stop counting against your week.

The last **13 days** are scored (the checklist is stored per real date). Nothing
older is re-scored.

## Foundation, Build and Advanced

Harder work is only safe on a base of training and clean landings, so it comes in two steps.
Each starts the day after you have everything it needs, so a mistake can still be corrected.

| | Trained weeks | Lifting sessions | Landing sessions | [Landing check](#landing-check-and-tests) |
|---|---|---|---|---|
| **Build** | 8 | 12 | 12 | Five drills, all clean |
| **Advanced** | 16, at least 8 of them in Build | 24 | 12 | The five drills and two box drills, all clean |

Advanced also needs four days with Build's one-leg jumps in the last six weeks. With hard
sessions on three days a week Build has no room for them, so you would need to skip about four of
those sessions in the six weeks.

**A trained week** is a finished one where you ticked at least 75% of its lifts, speed and
injury prevention, and at least half of each, over two days or more with a lift or speed exercise
among them. To count here it also needs an acceleration session and a landing session.
Practices count as played without a tick, but their warm-up, landings and Nordics count
toward the week only when ticked.

- **A lifting session** is a day with at least half its lifts ticked, or a lift you logged by hand on
  a day that had one.
- **A landing session** is a day with at least half its landing drills ticked, the one-leg
  landing among them.
- **Not held against you:** a week without sprints because of a tournament or four practices,
  and one week whose sprints or landings fell to a tournament or a low check-in.
- **Six of the week's seven days must be on record,** so open the app at least every two weeks.

**Build adds one kind of work at a time:**

| Trained weeks finished in Build | What joins the plan |
|---|---|
| 0 | Two-foot jumps: low hurdle hops or two-step approach jumps |
| 1 | One-leg jumps: hop over a line and stick it, or a short side bound and back |
| 2, with two flying sessions in the last six weeks | Faster flying 10s, then 20s after four sessions |
| 3 | 90° cuts at full speed, in place of the moderate ones |
| 4 | 5-10-5s, 2–3 a session: your first 180° turns |
| 5, in pre-season only | [Repeat sprints](#repeat-sprints), when a day is clear enough |

At most one joins each week, once you have done the ones before it, and none in the five days
before a tournament. Work you haven't done for six weeks starts over. A step your limits rule
out is passed over, without bringing the next one forward, and nothing
new joins in a week when you change a limit on your legs. Progress → *Your stage* shows what has joined and what is next.

**The jumps** come up to two days a week, at least 48 hours apart: on the speed day, and on a
field day without a lift. They follow two landing drills and come before any sprints. With the
landing drills there are 35 landings on your first jump days, then 64, then 74, and 50 in-season.
A lighter week halves the jumps but not the landing drills. A Lighter, Easy or sore-spot day, a hard practice or
game next to them, or a limit on jumping takes them out, and they aren't owed later.

**Advanced adds** all-out sprints, depth jumps, long bounds, lift-and-jump pairs,
resisted and overspeed sprints, and live layout D. In-season it also has intervals as long as your
points, on days clear enough for sprints. It does two of the four landing
drills. It keeps conditioning off lift and speed days, and skill off speed days, whenever
another day has room.

**The override** starts Build, never Advanced. It skips the weeks, not the landing check:
nothing new joins the plan until that is clean and you have done four landing sessions. Use it
only if you have trained like this for years. If an earlier version's override put you in
Advanced, you are now in Build, and your weeks there count.

**Going back** is in Progress, under *Your stage*: *Return to Build* or *Return to Foundation*. Harder work
leaves the plan at once, except what you have ticked. Coming up again needs a new clean check. Your trained weeks still count.

### Two short speed days

**Some Advanced weeks split speed over two days,** off-season and in-season. You do the same exercises and as
many sprints as on one speed day, in two shorter sessions: 3 accelerations and half the top-speed sprints each
day, with the jumps and stops on the first and the cuts on the second.

**The week needs room for it:** two days at least 48 hours apart, neither of them the day after a lift or next to a
Medium or harder practice or game. One hard practice usually takes that room, and then you have one speed
day as before. You also have one with more than two days of playing, a tournament close by, a lighter week, a limit on
sprinting, or while you ease back. Before the season, repeat sprints need the same clear days.
If you add a game or practice after the first short day, the second may be dropped.

**What a Lighter, Easy or sore-spot day takes out isn't owed later.** After a sore spot in the leg, pain or illness,
a second speed day that week has accelerations only.

### Repeat sprints

**Before the season, one conditioning day a week is repeat sprints,** in Build and Advanced: 2 sets of
6 x 20 m, with 30 seconds between sprints and 3 minutes between sets. It grows to 3 sets once you have
done three sessions, and starts again at 2 after six weeks without them.

**They need a day of their own,** 48 hours from your speed day and from any Medium or harder practice or
game. With two or three practices a week there is often no such day. Then speed day wins, and small-sided
games or the bike stay in the plan. Your practices already have plenty of repeated sprints.

**They are left out** on a Lighter, Easy or sore-spot day, when you haven't sprinted lately, while you
ease back after time away, and with a limit on sprinting, running, cutting, hamstrings or the groin. They
aren't owed later, and your first ones never come in the five days before a tournament.

**There are no shuttles.** They mean dozens of 180° turns while tired.

## Landing check and tests

Progress → *Tests*. They open after four trained weeks with sprints and
landings, and Today says when it is a good day: a speed day at full size. Do them after your
warm-up, in place of that day's sprints, jumps and landing drills, and tick those.

**The landing check** is five drills: snap-down, broad jump, one-leg hop, sideways bound and
three-step stop. Clean means three landings in a row, on each leg for the one-leg drills:
quiet, knees over your toes, held for 3 seconds. Have someone watch, or film it in slow motion
from the front and the side. The video stays on your phone.

**If one isn't clean,** landings go low and onto two feet for two weeks and two landing
sessions, then you check again. Harder jumps, jump catches and layouts come back the day
after a clean check, at every stage.

**The two box drills** are stepping off something no higher than 30 cm onto two feet, and no
higher than 15 cm onto each leg. Use something sturdy and measure it. A stair is often 15 to
18 cm, and a bench is usually too high.

**The tests** are a 10 m sprint and a standing broad jump, best of three. They show your
progress and unlock nothing. Changes under about 5% are probably noise. The broad jump opens
once your landing check is clean. Repeat everything when the season changes, or every 16 weeks.

**The tests stay closed, and say why:** once something hurts, on a Lighter, Easy or sore-spot day, while you ease
back, with a limit on your legs, on or next to a hard practice or game, and from 7 days before
a tournament until you have recovered from it. A landing that wasn't clean can still be logged after something hurts.

## Logging other training

To record training outside the plan, open Progress → *History* and tap *Add an activity*. Say whether it was Ultimate, a lift,
a run or something else, how long it took and, if you like, your heart rate. Tap the cross beside one to delete it. The app doesn't connect to
Strava or a watch.

---

# Cloud sync (use it on several devices)

Optional and free. Tap the cloud at the top, or the circle and then **Account and sync**. Or use **Create an account** in setup or at the top of *You*. Choose **Sign in with Google** on
each device, with the same account. There is nothing to set up or paste. Every
check-off, check-in and setting then follows you.

**With no signal** you train and log as usual. What you log is kept on the device,
even if you close the app, and uploads when you reconnect. The cloud at the top
has an arrow until everything is saved in your account, and then a check.

**First sign-in on a device that already has data:** if your account has different
data from another device, it asks which copy to use: the cloud's, or this device's
(which then replaces the cloud copy for all devices). Either way a copy of this
device's previous data is kept locally: **Download pre-sync copy** is under **Backup** in *You*.

**When two devices change things offline,** both keep their work: each day, lift
log date, event and setting is saved separately. If both changed the same one, for
example ticked exercises on the same day, the one that reaches the cloud last wins.

**Past days** are scored only after your history has loaded, so an old device can't
mark days as missed over what you really did. With no signal, scores on screen are
worked out from the device's copy and saved once you are back online. If a device
is offline for more than 13 days, older days with nothing ticked are not recorded as
missed. Everything you logged is kept.

**Signing out** keeps your data on the device and stops syncing it.

**Deleting your account** is on the same page. First open the app on your other
devices and wait for **Synced**. Then tap **Delete account** and choose whether to
keep the data on this device. Google asks you to sign in again, and then your cloud
data and account are deleted for good. Only an empty record with a random ID stays. It needs a connection. If it is interrupted,
the page shows how far it got and lets you finish, or keep the account. Your other
devices stop syncing and keep their own copy. If one says you were signed out, tap
**Use without an account**.

**Without an account,** the page has **Delete this device's data**, which removes
everything the app saved in that browser. Backup files you downloaded are yours to
delete.

## Setting up Firebase (owner only, once)

Players never do any of this. In the
[Firebase console](https://console.firebase.google.com/project/breakside-ultimate-v1),
in this order:

1. **Security → Authentication → Get started**, then **Sign-in method → Google →
   Enable**. Choose a support email and **Save**.
2. **Databases & Storage → Firestore → Create database.** Choose the location
   nearest your players (it can't be changed later) and **production mode**.
3. In **Firestore → Rules**, paste the contents of `firestore.rules` and click
   **Publish**. Until you do, sync fails with "permission denied".
4. **Authentication → Settings → Authorized domains:** check that both
   `breakside-ultimate-v1.firebaseapp.com` and `breakside-ultimate-v1.web.app` are
   listed. Add whichever is missing.
5. In the [Google Cloud console](https://console.cloud.google.com/apis/credentials?project=breakside-ultimate-v1),
   open **APIs & Services → Credentials** and the OAuth web client that Firebase
   made in step 1. Under **Authorized redirect URIs**, check that both of these are
   listed. The second one normally has to be added:

   ```
   https://breakside-ultimate-v1.firebaseapp.com/__/auth/handler
   https://breakside-ultimate-v1.web.app/__/auth/handler
   ```

   Without it, signing in from `.web.app` fails with `redirect_uri_mismatch`.

You don't need to register a web app or copy any keys. Firebase Hosting gives the app
its settings at `/__/firebase/init.json`.

**Free plan limits:** 50,000 reads, 20,000 writes and 20,000 deletes a day, and 1 GB
stored. Opening the app reads about 25 documents after a year of training. Past a
limit, sync pauses until the next day and the app keeps working from the device.

---

# Backing up your data

**You → Backup → Download backup** saves everything as one JSON
file; **Restore from file** loads it back (on any device). Signed in, a restore
also replaces the cloud copy. Without an account there is no other copy: if you
clear your browser data, it is gone. So the app reminds you to download a backup
once a week has passed since the last one (at most every few days).

An earlier version of this guide made backups by pasting code into the browser's
developer console. **Restore from file** accepts those files too. A file that is
damaged, or isn't a Breakside backup, is refused and changes nothing.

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
train un-marked. Set real rest days to **Day off** — that stops them counting
against you.

**Everything says Conditioning and nothing else.**
You probably have no games set. With no schedule the generator has no structure to
build around. Set your games and practices first.

---

# Tuning it

Everything is plain, commented JavaScript. Search `js/` for these to adjust:

| Search for | In `js/` | Controls |
|---|---|---|
| `baseOrange`, `baseRed`, `baseBlue`, `baseSkill` | `engine/planner.js` | Weekly volume targets before any multipliers |
| `SEASON_PHASES` | `data.js` | Off/pre/in-season multipliers |
| `PRESEASON_DAYS`, `EDGE_DAYS`, `GAP_DAYS`, `POST_WEEKS`, `MOST_EXTRA_WEEKS` | `engine/season.js` | How season dates and events become a phase, and how many easy weeks follow a season |
| `POST_LIFTS`, `POST_AEROBIC`, `POST_SHARE` | `engine/planner.js`, `engine/time-away.js` | What an easy week after a season holds |
| `TRAINED_WEEKS`, `FULL_WEEKS`, `WEEKS_BETWEEN`, `TRAINING_DAYS` | `engine/deload.js` | Who gets a lighter week and when |
| `HALF_UP`, `HALF_DOWN`, `ROUND_UP` | `engine/taper.js` | How much each exercise keeps in a lighter week |
| `getReadinessScale` | `engine/readiness.js` | Which answers make a day Lighter or Easy |
| `applyCheckIn` | `engine/check-in.js` | What a Lighter, Easy or sore-spot day takes out, and what it offers instead |
| `LOW_DAYS_LIMIT`, `SPEED_DAYS_LOST` | `engine/readiness.js` | When frequent low check-ins halve conditioning, and when build-up runs appear |
| `BUILD_WEEKS_REQUIRED`, `ADVANCED_WEEKS_REQUIRED` | `engine/scoring.js` | Trained weeks before Build, and before Advanced |
| `MORE_AFTER`, `SETS` | `engine/repeat-sprints.js` | How many sets of repeat sprints, and when they grow |
| `BUILD_STEPS`, `JUMP_DOSES`, `JUMP_DAYS` | `engine/build.js` | What Build adds and in what order, and how many jumps on how many days |
| `FIRST_LIFTS`, `BARBELL_LIFTS`, `LIFT_STEPS`, `BARBELL_SESSIONS`, `LEARNING_WEEKS`, `STEP_WEEKS` | `engine/lifting.js` | The lifts of each session, how much and how hard at each step, and when barbells and heavy weeks come |
| `CHECK_DRILLS`, `BOX_DRILLS`, `LANDING_SESSIONS_REQUIRED`, `FIRST_TEST_WEEKS` | `engine/fitness-tests.js` | The landing check, the gate and when tests are due |
| `TRAINED_WEEK` | `engine/scoring.js` | What makes a week count as trained |
| `MAX_DAILY_UNITS`, `DAY_EXERCISE_BUDGET` | `engine/planner.js` | Ceilings on how much can land on one day |
| `PLACE_PENALTY`, `MIN_LIFTS` | `engine/planner.js` | How the week's rest, sprint and lifting days are chosen, and the minimum lifts per week |
| `PREHAB_PER_WEEK` | `engine/planner.js` | Weekly Nordic/Copenhagen and ankle/calf frequency |
| `PARTS`, `NORDIC_SETS` | `engine/practice.js` | The parts of the practice and game warm-up, and the Nordic and Copenhagen sets by the weeks that had them |
| `LANDING_SLOTS`, `LANDING_DOSES`, `LANDING_STEPS` | `engine/landing.js` | The landing block: its drills, how much of each, and the trained weeks each step needs |
| `EXERCISES` | `data.js` | The exercise bank itself — add your own |
| `HOW_TO` | `data.js` | The how-to cues for each exercise, keyed by exercise id — add one for any exercise you add |
| `EST_MIN` | `data.js` | Minutes per exercise (including its rest) behind each day's time estimate |
| `restSecondsFor` | `ui/rest-timer.js` | Default rest-timer lengths when an exercise does not name one |
| `BLUE_TEMPLATES`, `SKILL_ROTATION` | `engine/planner.js` | Which conditioning and skill categories each session draws on, per season phase |
| `LIMIT_AREAS`, `LIMIT_TAGS`, `EASE_SCALE` | `engine/limits.js` | The injury-limit areas, which areas each exercise uses (1) or loads hard (2), and how much an Easier limit leaves |
| `GAME_LEVELS` | `data.js` | How hard a practice or game is, including which levels block heavy work |

After editing, reload the page. If you change a training rule or number, update
[docs/training-principles.md](docs/training-principles.md) too.
