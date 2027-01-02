# Release audit

The checklist for v1.0. Each release check in [vision.md](vision.md#release-criteria) is here, with who does it, how, and what counts as a pass. **v1.0 is finished when every box marked Must is ticked.**

It is filled in during [PR 8 of the Phase 5 build order](roadmap.md#phase-5-build-order), on the version that will be released. If something that affects a check changes afterwards, do that check again.

**Result** holds the date, the version or phone, and pass or fail. A fail gets a pull request of its own, and then the check is done again.

## At a glance

| Part | Who | Time |
|---|---|---|
| [1. No lost data](#1-no-lost-data) | Claude | In the audit session |
| [2. Safe plans](#2-safe-plans) | Claude | In the audit session |
| [3. Real phones](#3-real-phones) | **Owner** | About 45 minutes for each phone |
| [4. Rest alert with music](#4-rest-alert-with-music) | **Owner** | 15 minutes for each phone |
| [5. Three minutes, never seen it](#5-three-minutes-never-seen-it) | **Owner** and a first-time tester | 15 minutes |
| [6. Player data](#6-player-data) | Both | Owner: 10 minutes |
| [7. The must-haves](#7-the-must-haves) | Claude | In the audit session |
| [8. Clinician, real week, sign-in page](#8-clinician-real-week-sign-in-page) | **Owner** | See the roadmap |
| [9. Running it](#9-running-it) | Both | Owner: 10 minutes |

## 1. No lost data

All **Must**. Claude runs `npm test` and `npm run test:firebase`, and links the run.

| ☐ | Check | How | Result |
|---|---|---|---|
| ☐ | Backup and restore | `tests/backup.test.js` | |
| ☐ | Two devices in sync | `tests/firebase/app.emulator.mjs`: "two devices that log different days with no signal both keep their work", and "training logged with no signal is kept, uploads later and reaches a second device" | |
| ☐ | A device back after weeks | The same file: "a device unused for two weeks does not overwrite newer history when it opens", and "nor when it first opens with no signal, is used, and connects later" | |
| ☐ | Every backup format the app or README offers restores, or is refused with nothing changed | `tests/backup.test.js`. Claude compares it with the formats in the README | |
| ☐ | Data saved by v1.0 opens in the version before it | Claude saves a full month in one and opens it in the other | |
| ☐ | The live security rules are the ones in the repository | **Owner:** Firebase console, **Firestore Database**, **Rules**. Copy what is there and paste it to Claude, who compares it with `firestore.rules` | |

## 2. Safe plans

All **Must**. These are covered today by several tests that each look at one thing. [PR 1](roadmap.md#phase-5-build-order) puts them in one test that tries every mix: schedules, equipment, injury limits, stages, goals, seasons and low check-ins.

| ☐ | Check | Covered today by | What PR 1 adds | Result |
|---|---|---|---|---|
| ☐ | No all-out sprints on the day of, or the day before, a Medium or harder game or practice | `tests/week.test.js`: 256 schedules | Equipment, limits, later stages and goals at the same time | |
| ☐ | At least one rest day a week, unless games or practices fill all seven | The same test | The same, and weeks with five to seven sessions | |
| ☐ | Skipped areas and missing equipment never in a plan or a swap | `tests/equipment.test.js`, `tests/limits.test.js` | Limits and equipment together, on many schedules | |
| ☐ | Advanced exercises never in Foundation | `tests/landing.test.js`, `tests/speed.test.js` | The same, through swaps, limits and time away | |
| ☐ | Foundation has only approved exercises | Only in parts | A fixed list, checked against the [research report](research/field-sports-training.md#3-plyometric-progressions-and-landing-safety) | |

## 3. Real phones

All **Must**. **Do the whole list once on an iPhone and once on an Android phone.** The Android phone has to be a real one: Chrome on a computer doesn't count. Samsung or Pixel is best, because most players have one.

Write down first:

| | iPhone | Android |
|---|---|---|
| Model | | |
| iOS or Android version | | |
| Browser | Safari | Chrome |

**Before you start, on a phone with your real training:** *You*, *Backup*, *Download backup*. On a borrowed Android phone, use it without an account, or with a Google account made for testing.

| # | Do this | It passes if | iPhone | Android |
|---|---|---|---|---|
| 1 | Open <https://breakside-ultimate-v1.firebaseapp.com> and install it. iPhone: Share, *Add to Home Screen*. Android: menu, *Install app* or *Add to Home screen* | The Breakside icon is on the Home Screen, whole and sharp | | |
| 2 | Open it from the icon | It opens without the browser's bars | | |
| 3 | Turn on airplane mode, and Wi-Fi off. Close the app fully and open it again | Today opens as before | | |
| 4 | Still offline, tap *Start workout* and do all of it: tick everything, do two sets with the rest timer, save a weight | Every tap works, and the finish shows | | |
| 5 | Still offline, close the app fully and open it again | Every tick and the weight are still there | | |
| 6 | Signal back on. If you have an account, look at the sync icon | It says synced within a minute, and the workout is on your other device | | |
| 7 | Tap through Today, Plan, Progress and *You* | Nothing is cut off or under the clock or the bottom bar | | |
| 8 | Press Back (Android) or swipe back (iPhone) from an exercise, a day in Plan and a page in *You* | It goes back one step, and never leaves the app from there | | |
| 9 | Start a workout and leave the phone alone for 2 minutes | The screen stays on. On an iPhone this needs iOS 18.4 | | |
| 10 | Tick a few exercises and finish a set | Android: short buzzes. iPhone: one light tick, if the phone still allows it. **Nice to have** | | |
| 11 | Scroll Today by starting the swipe on a tick box | It scrolls, and nothing gets ticked | | |
| 12 | Set the phone's text to its largest, then look at Today and a workout | Everything can be read and tapped | | |
| 13 | **Update:** Claude merges a small change while the app is installed. Open the app with signal, and take the update when it offers it | The new version is there, and every tick, weight and setting too | | |
| 14 | Turn the phone's screen reader on (VoiceOver or TalkBack) and do one exercise. **Nice to have** | It reads the exercise, the set and the button | | |

**Delete an account, on the iPhone's installed app.** It has never been tried on a real one. Use a Google account made for testing, never your own: make an account in Breakside, tick one day, then *You*, *Account and sync*, *Delete account*. It passes if Google's page comes back to the app, and signing in again finds an empty account.

## 4. Rest alert with music

**Must:** rows 1 to 5, as the app works today. Do it in the gym, or anywhere you can play music aloud.

Settings are in *You*, *Rest alert*. Start with *Test rest sound*, then use a real rest in a workout.

| # | Set up | It passes if | iPhone | Android |
|---|---|---|---|---|
| 1 | No music, sound on, *Beep* | You hear three beeps at zero, and the screen says *Go* | | |
| 2 | No music, **phone on silent**, *Beep* | You still hear it on an iPhone. On Android, write down what happens | | |
| 3 | Music playing, *Beep* | The music plays until just before zero, then you hear the beep. **The music stops, as the app says.** Write down whether it comes back by itself | | |
| 4 | Music playing, *No beep* | The music never stops, and the whole screen says *Go* for 5 seconds | | |
| 5 | Music playing, *Beep*, and *+30 s* or *Skip rest* before the end | No beep at the old time, and the music goes on | | |
| 6 | Rows 3 and 4 with headphones | The same | | |
| 7 | Lock the phone during a rest, and unlock it after zero | No sound while locked, and the screen shows that the rest is over | | |

**Write down for each phone:** the music app, the phone's version, and whether silent was on. These were missing the last time, and [the open problem with music](roadmap.md#a-rest-beep-over-music) needs them.

**If [locked-phone alerts](research/timer-alerts.md) are built,** also check:

| # | Set up | It passes if | iPhone | Android |
|---|---|---|---|---|
| 8 | Alerts on, phone locked, 10 rests | At least 9 come, within 5 seconds | | |
| 9 | The same, with music playing | You notice it. Write down what the music does | | |
| 10 | Lock the phone, unlock it and skip the rest | No alert comes | | |
| 11 | Stay in the app until zero | One alert only, the app's own | | |

## 5. Three minutes, never seen it

**Must.** From opening the link to the first workout in under 3 minutes, with no guide and no help.

**The tester:** 18 or older, plays ultimate or another field sport, uses their own phone, and **has never seen Breakside**, not even over your shoulder. Each person can only be used once, so ask three: one for the test, and two in case something has to be fixed. A program estimated 2 minutes 50 for reading every word, and 3 minutes 55 for someone who also sets a limit ([why](plans/phase-4-cleanup.md#setup-against-3-minutes)). So it will be close, and only a real person can settle it.

**Before**

- [ ] The link is ready to send: `https://breakside-ultimate-v1.firebaseapp.com`
- [ ] Their phone has signal, and they know their Google password if they'd want an account
- [ ] You have a stopwatch, and something to write on
- [ ] You ask whether you may record their screen. If not, just watch

**Say this, and nothing else:** "This is a training app for ultimate. Set it up for yourself, as if you were going to use it, and start your first workout. I can't help or answer questions. Say out loud what you are thinking."

**Start** the stopwatch when they open the link. **Stop** it when the first exercise, or the first session's page, is on the screen. Don't help, nod or point. If they are stuck for a full minute, stop: that is a fail, and worth more than a pass.

| | |
|---|---|
| Date, phone and browser | |
| Plays what, and for how long | |
| Time from link to first workout | |
| Account or this device only | |
| Did they set an injury limit? | |
| Where they stopped, went back or frowned | |
| Anything they read twice or got wrong | |
| What they said | |

**Ask afterwards:** "What do you think this app will do for you tomorrow?" "Was there a question you didn't understand?" "If your hamstring hurt now, what would you tap?"

| ☐ | It passes if | Result |
|---|---|---|
| ☐ | Under 3 minutes, without help. Time spent on Google's own sign-in page doesn't count, but write it down | |
| ☐ | They end on a workout that fits what they answered | |
| ☐ | They find where to say that something hurts | |

If someone with an injury goes over 3 minutes only because they read the limits, write it down and ask the owner: that page is worth reading.

## 6. Player data

All **Must**.

| ☐ | Check | Who | How | Result |
|---|---|---|---|---|
| ☐ | The privacy page is live at both addresses | Claude | <https://breakside-ultimate-v1.firebaseapp.com/privacy.html> and <https://breakside-ultimate-v1.web.app/privacy.html> | |
| ☐ | It matches what the app saves and sends | Claude | `tests/privacy.test.js`, then a read from top to bottom beside the code, because the test can't see every nested field | |
| ☐ | Export works | Owner | *Download backup* on each phone, and the file opens | |
| ☐ | Deleting an account removes its cloud data | Both | `tests/firebase/app.emulator.mjs`, and the real deletion in [part 3](#3-real-phones). Owner: look in the Firebase console that the test account's data is gone | |
| ☐ | Google's sign-in screen links the privacy page | Owner | [The steps](google-sign-in-privacy-link.md). If Google refuses, the owner may accept that | |

## 7. The must-haves

Claude tries each of the [eleven must-haves](vision.md) in the built app at phone size, as a new player and as one with a year of training, and ticks it with a screenshot.

| ☐ | Check | Result |
|---|---|---|
| ☐ | All eleven work, in both themes | |
| ☐ | `npm test`, `npm run lint` and `npm run test:firebase` pass | |
| ☐ | `npm run check:screens` passes in dark, light, `--large-text` and `--small`, and `npm run check:motion` passes | |
| ☐ | No test starts with `LOOKS WRONG`, and [known issues](decisions.md#known-issues-found-by-the-tests) has none left | |
| ☐ | README, the in-app guide and the privacy page say what the app does | |
| ☐ | Nothing [out of scope](vision.md#out-of-scope-for-v10) got in | |

## 8. Clinician, real week, sign-in page

| ☐ | Check | Who | Result |
|---|---|---|---|
| ☐ | **Must.** A clinician has signed [the review](clinician-review.md#sign-off), and every "must change" is in the app | Owner, then Claude | |
| ☐ | **Must.** The owner has trained with it for a real week ([what to do](roadmap.md#a-real-week)) and nothing that matters is open | Owner | |
| ☐ | The privacy page is linked from Google's sign-in screen, or the owner accepted Google's no | Owner | |

## 9. Running it

| ☐ | Check | Who | How | Result |
|---|---|---|---|---|
| ☐ | **Must.** How many players the free plan carries | Claude | See below | |
| ☐ | **Must.** Today's workout still opens when a free limit is reached | Claude | Block Firestore and the address, and open the installed copy | |
| ☐ | **Must.** Firebase is still on Spark, unless the owner chose otherwise | Owner | Firebase console, bottom left | |
| ☐ | The owner knows how to go back to the last version | Owner | Firebase console, **Hosting**, the menu beside the last release, **Roll back**. Don't do it, just find it | |
| ☐ | GitHub has the version as a release | Claude | Tag `v1.0`, with the owner's yes | |

**A first estimate for the free plan,** from 2027-01-02, against [Firebase's free limits](https://firebase.google.com/pricing):

| Limit | What one player uses | Players it carries |
|---|---|---|
| **Hosting: 360 MB a day** | About 0.9 MB on a first visit, and probably the same again after an update | **About 400 a day.** Over it, the site stops until the next day. Installed copies go on working |
| **Firestore: 20,000 writes a day** | Not measured. 300 players could each save 66 times | To measure in the audit |
| **Firestore: 50,000 reads a day** | Not measured. 300 players could each read 166 documents | To measure in the audit |

So a few hundred players fit, but an update that reaches all of them on one day comes close to the first limit. Don't share the link widely on the day of a release.

## Result

| | |
|---|---|
| Version audited | |
| Date | |
| Open, and accepted by the owner | |
| **The owner says it is v1.0** | ☐ |
