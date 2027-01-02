# Timer alerts on a locked phone

How Breakside could tell a player that a rest is over while the phone is locked: what each way needs, costs and can promise. Written 2027-01-02. **Nothing here is built, and billing hasn't changed.** The owner decides.

**How this was checked:** the Firebase pages were read directly. This session's network blocks most other sites, so facts from Apple, Cloudflare, Chrome and the developer reports come from search results that quote those pages. What nobody could confirm is listed under [not confirmed](#not-confirmed).

## Recommendation

**Use push notifications, in two steps, and don't turn on Blaze.**

1. **Try it first, for free.** One test page on a preview link, and real notifications sent to the owner's iPhone and an Android phone. No billing, no new account, nothing in the live app. It answers the one question that reading can't: **do you notice it, mid-workout, with the phone locked?**
2. **If it passes, send the alerts from a small server on Cloudflare's free plan,** and leave Firebase as it is.

**Expected cost: $0 a month,** for the owner alone and for a few hundred players.

**Why Cloudflare and not Blaze:**

- **It can't send a bill.** Past the free amount it returns errors and the alert doesn't come. On Blaze there is no hard stop.
- **Google says its timer can run late.** Cloud Tasks gives no promise of an exact time, and [Google's own page](https://docs.cloud.google.com/tasks/docs/common-pitfalls) says tasks may now and then be delayed, usually by a few minutes. A rest lasts one to five minutes.
- **The catch:** a second company and a second account to look after, and one more name on the privacy page.

**What the alert can't be:** something to rely on. It needs signal, and Apple and Google deliver "as soon as they can". So the beep in the app stays the one that always works, and the alert is an extra that a player turns on.

**It shouldn't hold up v1.0.** It isn't a must-have in [vision.md](../vision.md). If the trial fails, or you would rather not run a server, v1.0 ships as it is today: the player keeps the screen on, and the app says that nothing sounds while the phone is locked.

## The options

Costs are for the owner alone, and for 300 players.

| | Works on a locked phone | Without signal | Monthly cost | One-time cost | Can bill you by surprise |
|---|---|---|---|---|---|
| **A. Do nothing:** the screen stays on during a workout | No | Yes | $0 | $0 | No |
| **B. Push, sent from Cloudflare's free plan** | Yes, if the trial passes | No | $0 for both | $0 | No |
| **C. Push, sent from Firebase** (Cloud Functions and Cloud Tasks) | Yes, if the trial passes | No | $0 expected for both, perhaps a few cents | $0 | **Yes** |
| **D. A silent sound file with a beep at the end** | iPhone: probably. Android: unknown | Yes | $0 | $0 | No |
| **E. A real app from the App Store and Google Play** | Yes, the most reliable | Yes | About $8.25 ($99 a year to Apple), for any number of players | $25 to Google | No |

- **A web page can't set an alarm on the phone by itself.** Chrome worked on a way (Notification Triggers) and [stopped](https://developer.chrome.com/docs/web-platform/notification-triggers). We found nothing like it in Safari. So B and C need a server.
- **D stops the player's music for the whole rest,** because the phone counts the silence as playing. It could suit someone who trains without music. It is worth five minutes in the trial, and no more.
- **E is out of scope for v1.0** ([vision](../vision.md#out-of-scope-for-v10)). It is the only way that works without signal and could lower the music and bring it back. New personal accounts at Google also need [12 testers for 14 days in a row](https://support.google.com/googleplay/android-developer/answer/14151465) before the app can be published.

## What push needs

The same for B and C.

**From the player**

| | iPhone | Android |
|---|---|---|
| **Version** | iOS 16.4 or later | Any recent Chrome |
| **On the Home Screen** | **Yes.** Not possible in a Safari tab ([WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)) | Not needed |
| **Permission** | A yes to notifications, asked after a tap. After a no, only the phone's settings can change it | The same |
| **Signal** | When the rest starts, and when it ends | The same |
| **Breakside account** | No | No |
| **Cost to the player** | Nothing | Nothing |

**From the owner**

| | B. Cloudflare | C. Firebase |
|---|---|---|
| **Account** | A new free Cloudflare account | The one you have |
| **Billing** | None | **The Blaze plan, with a card on file** ([plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans)) |
| **Apple developer account** | Not needed | Not needed |
| **Your part** | Make the account, and give Claude's pull request a key to publish with | Turn on Blaze, set a budget alert and a spend cap |

**To build, for either:** the setting and its permission, showing the notification (`sw.js`), the server, cancelling when a rest is skipped or made longer, a limit on how often one phone can ask, the privacy page, and the guide.

**Firebase Cloud Messaging, Google's push service, is free on both plans, and doesn't solve this by itself.** It sends a message when a server tells it to. The part that waits 90 seconds and then sends is what needs Cloudflare or Blaze.

## Cost

**How much would be used.** These are our assumptions: 4 workouts a week, 20 rests in each, and three messages to the server for each rest (start, cancel or change, send).

| | One player | 300 players |
|---|---|---|
| Rests a month | About 350 | About 104,000 |
| Messages a month | About 1,000 | About 312,000 |
| Messages a day | About 35 | About 10,000 |

**B. Cloudflare's free plan** allows [100,000 requests a day](https://developers.cloudflare.com/workers/platform/limits/) to the server and [100,000 a day](https://developers.cloudflare.com/durable-objects/platform/pricing/) to the part that waits (Durable Objects, where alarms count too). Each rest uses about three of the second kind, so that is enough for roughly 2,500 players training 4 times a week. Past it, alerts stop until midnight UTC. Going further costs $5 a month, and only if you choose it.

**C. Firebase on Blaze**

| | Free each month | 300 players use | After that |
|---|---|---|---|
| Function calls | 2 million | 312,000 | $0.40 a million |
| Cloud Tasks | 1 million | 312,000 | $0.40 a million |
| Building and storing the function | Small free amounts | Close to them | A few cents |

Sources: [Firebase pricing](https://firebase.google.com/pricing), [Cloud Tasks pricing](https://cloud.google.com/tasks/pricing).

- **$0 is what we expect, not a promise.** A function that has been idle also starts slowly. Keeping one awake to avoid that costs about $10 a month.
- **A budget alert only sends an email.** Google says that it doesn't cap usage or charges.
- **Spend caps are new and still a preview.** They can pause functions for the rest of the month, several minutes after the limit is passed. Firestore and Hosting aren't on the list of what they can pause ([Firebase](https://firebase.google.com/docs/projects/billing/spend-caps)).
- **Blaze changes the rest of the app too.** On Spark, sync pauses when it runs out. On Blaze it goes on and is billed. **If you ever choose C, use a second Firebase project for the alerts alone,** so that the main one stays on Spark.

## How fast and how reliable

| | What to expect |
|---|---|
| **Usually** | A few seconds after the rest ends. The trial measures it |
| **Gym with a weak signal** | Late, or not at all |
| **iPhone** | Apple calls delivery [best effort](https://developer.apple.com/documentation/usernotifications/sending-notification-requests-to-apns). It can hold back, store or drop one. It shows on the Lock Screen and on a paired Apple Watch |
| **iPhone, sound** | The app can't choose the sound or how loud it is. On silent there is no sound, and the phone may vibrate if [its settings](https://support.apple.com/guide/iphone/silence-iphone-iph81c7fd7d1/ios) say so. Focus can hide it |
| **Android** | It works with the browser closed. Battery saving can [delay it](https://developer.android.com/training/monitoring-device-state/doze-standby), and a push marked urgent is meant to get through. The sound follows the phone's setting for the site |
| **The server's timer** | B: meant to fire on time, but we couldn't confirm how exactly. C: may be minutes late now and then |

- **Developers have reported trouble.** Early versions of iPhone web push [made no sound](https://developer.apple.com/forums/thread/732594), and one [WebKit bug](https://bugs.webkit.org/show_bug.cgi?id=319865) says notifications were accepted and never shown on a locked screen. That is why the trial comes first.
- **A late alert is worse than none:** it could call someone back in the middle of a set. The server drops one that is more than 10 seconds late, and the phone replaces an old one instead of adding to it.

## The trial

[PR 3 of the build order](../roadmap.md#phase-5-build-order). It needs about 30 minutes of the owner's time, two phones, and no billing.

**How it works:** a test page on a preview link asks for permission. A job on GitHub, started for the test, waits and sends the alerts straight to Apple and Google. Nothing is merged, and the page is taken down afterwards. The owner adds two secrets to the repository for it, and the pull request says how, step by step.

| # | Try | iPhone | Android |
|---|---|---|---|
| 1 | Locked, sound on: 10 alerts. Note how many came and how late each was | | |
| 2 | Locked, on silent, in a pocket. Did you feel it? | | |
| 3 | Locked, music playing in your usual app. Did the music stop, get quieter, or go on? Did it come back? | | |
| 4 | The same with headphones | | |
| 5 | With the Focus or Do Not Disturb you train with | | |
| 6 | In the gym or at the field, on mobile data | | |
| 7 | With an Apple Watch or other watch, if you wear one | | |
| 8 | Option D: the silent sound file, without music | | |

**It passes if,** on the owner's iPhone, at least 9 of 10 alerts come within 5 seconds, and the owner notices them in the way they train. If not, we stop there, and nothing else is built.

**The trial can't test the server's timer,** because GitHub sends the alerts. That gets its own check once the server exists: 50 alerts, with how late each was.

**It also answers the older question of [a beep over music](../roadmap.md#a-rest-beep-over-music):** row 3 shows whether a notification leaves the music playing, which no sound from a web page has done.

## If it is built

- **Off until the player turns it on,** in *You* under *Rest alert*. The app asks for permission only then.
- **The server gets as little as possible:** the phone's push address and the time the rest ends. No name, account or exercise. It deletes both once the alert is sent or cancelled.
- **The alert says "Rest over" and nothing about the workout,** because others can read a Lock Screen.
- **No alert may call a player back to work that hurt.** Skipping, stopping or setting a limit cancels it, as it does the beep. If that message can't get through, the alert may still come, so its words must never tell anyone to start: "Rest over", not "Go".
- **Nothing waits for the server.** If it is down, the workout is the same as today.
- **Apple requires every push to show.** So the app has to cancel an alert when the player is looking at the screen, or both will come.

## What the owner decides

1. **Run the free trial?** We recommend yes.
2. **After it: Cloudflare, Firebase on Blaze, or no alerts?** We recommend Cloudflare. Nothing is needed from you on this until the trial is done.

## Not confirmed

- Whether a notification pauses music on an iPhone. We found no answer.
- How exactly on time Cloudflare's alarms are.
- Whether Cloudflare asks for a card when you sign up for the free plan. If it does, stop and tell Claude.
- How a phone treats many notifications from one site in an hour.
- Whether the silent sound file keeps playing on a locked iPhone. One WebKit [bug page](https://bugs.webkit.org/show_bug.cgi?id=198277) suggests it does since iOS 15.4.
