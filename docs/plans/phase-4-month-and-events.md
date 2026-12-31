# Phase 4, PR 17: Month and events

[Build order](../roadmap.md#phase-4-build-order), PR 17. **Sign-off:** auto-merge stays off and the owner looks first.

## Brief

- **Job:** the month answers "When do I play, and what is coming?" The one next action is *Add event*. An event's page answers "What will this do to my training?"
- **Match:** [Plan's week](../design/approved/plan-week-with-limits.png) for the top, the status card, the events and the button, and [the edit page](../design/approved/plan-edit.png) for the event page. Screen map: [Plan](../specs/screen-map.md#plan).
- **Real content:** a March with practices, games, a two-day tournament with its days before and after, and finished, partly finished and missed days; "Northeast Regional Championships" and "September" at 320 px; a month with six rows; a player with no events.
- **States to screenshot:** this month, next month, a past month with a past event, limits, no events, two events of which one is a main one, a main event too close to another; the event page empty, filled in, for a main event, for a saved event, and for one that is over. 390 and 320 px, both themes.
- **Parts used:** `.pager`, `.title-l`, the status card, `.stops` with the number column, `.choices`, `.field`, `.dock`, *Undo*. New: the calendar grid, because nothing shows a month, and its key.
- **Motion and haptics:** another month slides the way it goes. The event page slides in and Back slides it out. *Undo* opens a deleted event's row again, and what the plan will do changes in place. All at once with reduce-motion on. No new buzz.
- **Must not change:** how plans and scores are worked out, the fields an event is saved with, which events can be main ones, safety wording.
- **Done when:** the checks under [Tests](#tests) pass.

### The owner's points

| Point | Answer |
|---|---|
| **9, 21.** The same injury row, and a small icon on the days it affects | The status card with its *Injury* row is above the calendar. A bandage is on the same days as in the week |
| **10.** Hide pillars with nothing planned | The month has no pillars. Its key names only the marks that are in this month |
| **11.** The season paragraph is one line | The month has none. What resting up means is on the event's page, for that event |
| **12.** Fewer chips on each day | None. A day is its number and at most two small icons |
| **13.** *Go to today* must never cover content | *This month* is a link beside the year, as *This week* is |
| **2, 14–16, 20–22** | Rows, the number column, one main button and the card are the week's |

## What changes for the player

**Month**

1. Two arrows and the year, then the month's name in Today's big type.
2. **A day** is its number with the icon of what it is under it: practice, game, event, day off, resting up or recovery. A practice near an event shows as a practice, which the old month hid.
3. **How a past day went** is its circle: full teal once done, dashed when partly done, and a small cross when missed. Today has a teal ring.
4. **An event is one band** across its days, and the flight path runs through the icons of the days that lead up to it and away from it.
5. **A tap on a day opens its page,** and Back returns to the month of the open day. The editor under the calendar is gone. *Change this day* on the day's page has the kind of day, how hard, and *Keep this workout*.
6. **Coming up** lists the events that aren't over, or that you are still recovering from: type and dates, name, "Main event", when to rest up or until when to recover, and how many days are left. A tap opens the event. Past events are in the month they were in.
7. *Add event* is the main button. The form that was always open is gone.

**Event page**

1. Name, what it is, first and last day, and *How much does it matter?* The advice stays beside it: two main events a season at most, five weeks apart, and in a series only the last one.
2. **What the plan does,** as stops on the flight path: resting up, the event, recovery, each with its dates and one sentence. It changes with every answer. It promises only what always holds: no short sprints, which depend on the week, and nothing about "back to normal". A rest that should have begun already starts today. For a long rest the instruction shows: "Ask your captain to shorten practice, and don't add sessions."
3. How many days to rest up and to recover, already filled in. The ranges are today's: 0–3 days of rest, 5–14 before a main event (5–7 in Foundation), 0–14 to recover.
4. **A saved event can be changed.** Until now only its importance could, and anything else meant deleting it. The main button is *Done*, and *Save changes* once something is different.
5. **Leaving without saving** says so, and a tap on that message goes back to what was typed. A reload loses it.
6. *Delete event* is a link at the end. An event you haven't begun to rest up for goes at once, with *Undo*.
7. The refusals and warnings of the old form stay: no name or first day, the last day before the first, longer than three weeks, an overlap, a point length outside 15–180 seconds, and a main event too close to another. The last one is checked only when the dates or the importance change, so a typo can always be fixed. It also shows on the event's row.

**An event that has begun.** Whether a finished day was missed is worked out from the events as they are now, so changing one that is under way could turn a tournament into two missed days.

| | Can change |
|---|---|
| Rest-up has begun | Everything. A note says that rest days behind you count as ordinary days if you move it. Deleting asks first |
| Under way | Name, type, last day (today at the earliest), recovery, point length. Deleting asks first |
| Over, still recovering | Name, type, point length, and recovery, but no shorter than it has been already. Deleting asks first |
| Over | Name, type, point length. Deleting asks first, as today |

**From another device.** Only the fields the player touched are written, over the event as it is now. If the event was deleted there, its page closes and says so.

**From a day.** *Change this day* and *Edit games and practices* say that an event is on that day. They now have a button that opens it.

## Choices to record

- **The month doesn't show how hard a practice is.** The day's page does, and screen readers hear it. The bars couldn't tell a practice from a game.
- **A missed day's cross is quiet,** as "Missed" is in the week. It isn't an error, and the app never pushes.
- **The bandage needs the plan,** so with limits set the weeks from this one on are planned as the week does it. Without limits the month plans nothing.
- **A new event starts as a two-answer form:** a name and a first day are enough. The last day follows the first, and an event that is already longer keeps its length when it moves.
- **The type starts at Tournament.** It started at Tryout.
- **Point length is asked only once an event has begun.** Until now it could be given for one still ahead. *Point length* in *You* does that. It changes that setting only when it is typed in, not when an old event is renamed.
- **Setting a practice from the month takes more taps** (the day, *Change this day*, *Kind of day*), because the screen map has a tap open the day. *Edit games and practices* does a whole week, and copies it. Ask the owner in the sign-off.
- **An event whose saved rest is longer than the choices keeps it** until the player picks another.

## Build

- `js/ui/month.js` replaces `js/ui/calendar.js`: the grid, its key and the events under it. What a day says is a function without drawing, as in `week-words.js`.
- `js/ui/events.js`: the event page. The draft is kept apart from the page, so an update from another device doesn't clear what is typed.
- `js/ui/panels.js`: the page `event`, with the event's id in a field of its own, because `on` is a date everywhere. The month follows the open day, also over midnight.
- `js/ui/status-card.js`: the card for a month. `js/ui/day-state.js`: the *Keep this workout* part goes, because only the month's editor used it.
- `js/app.js` and `edit-week.js`: no list to draw apart from the month.
- `css/system.css`: the month. `breakside.html`: the old month's and form's markup and styles go. Lower counts in `tests/design.test.js`.
- **No new saved data, setting or address.** The event's fields are the same, so the previous version opens them. Which event is open is in the browser's history. Nothing for `privacy.html` or `firestore.rules`.

**Research sections:** none. No training rule, dose or plan changes.

## Tests

**Expected to change:** `tabs.test.js` (the old ids), `design.test.js` (counts, and today's white pill), `privacy.test.js` (where an event is built), `midnight.test.js` (the month too), and the month in both `tools/check-*.mjs`.

**New, `tests/month.test.js`:** what a day says for each kind and result; a practice inside a rest window; the bandage on the same days as the week; the key; which events are coming up and which are past; the event form for a normal and a main event, limits of each number, the messages for wrong dates, two main events too close; a changed event keeps its id and what wasn't asked; a main event from an older version can rest for less; finished days keep their score through every change the page allows; a change from another device is kept; delete and *Undo*; two quick taps add one event; what the previous version reads from a saved event.

**In a browser:** Back, Forward and reload on the event page, a day opened from the month and paged into the next one, an update from another device while typing, focus, reduce-motion.

**No planner or scoring code changes,** so the plan comparisons aren't run.

## Docs

README, the in-app guide, `docs/decisions.md`, the screen map, the roadmap and `CLAUDE.md`.

## Left for later

Season cards in *You* still use the old event styles (PR 21). Swiping between months.
