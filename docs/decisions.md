# Decisions

What has been decided and what is known to be broken. Newest entries go at the top of each section. If a decision changes, mark the old entry as replaced rather than deleting it.

## Decisions

All recorded 2026-12-22, unless an entry gives another date. "Today" describes the code on that date.

### Phase 5 is two lists, and timer alerts wait for a trial

Decided 2027-01-02, in the pull request that plans [Phase 5](roadmap.md#phase-5-timer-alerts-and-release). Our judgment, for the owner to approve.

- **What Claude builds and what only the owner can do are kept apart.** The owner's list sets the pace, so it says what each task needs and when.
- **Timer alerts don't hold up v1.0.** They aren't a must-have in [vision.md](vision.md), and they can't be relied on without signal.
- **A free trial on two locked phones comes before any server.** Nobody could tell from reading whether a player notices the alert mid-workout, or what it does to music.
- **Recommended, not decided: Cloudflare's free plan and not Firebase's Blaze.** Both should cost $0. Blaze needs a card and has no hard stop, and Google says its timer can run minutes late. [The numbers](research/timer-alerts.md#cost). The owner decides after the trial, and billing stays as it is.
- **What happens when the 8 weeks from setup run out is fixed before v1.0.** Without practices and games in Plan, sprints can land the day before a real game, which [a release check](vision.md#safe-plans) forbids.
- **The phone tests and the first-time tester come after the last change on screen.** A tester is new only once.
- **The clinician gets questions first and wording second.** The questions can change what the app does. Writing them down showed gaps that weren't on our list: a sore back takes out no lifts or sprints, and the app names few warning signs.

### An account from the start, and a streak that burns

Decided 2027-01-02, in Phase 4's twenty-seventh pull request ([plan](plans/phase-4-account-and-fire.md)). The owner asked for all three: the account question at the start of setup, the warning at the top of *You*, and the fire. The rest is our judgment, and the owner approved it on 2027-01-02.

- **Welcome offers an account first, and saving on this device second.** Both are one tap. Without a signal the first says so and the second works: the app never needs an account.
- **The question comes before age,** because the owner wanted it at the start. So the screen says first that Breakside is for players 18 and older, and the page after *No* lets someone who has just made an account delete it.
- **After Google's page the player still taps *Get started*.** It shows that it worked. An iPhone's installed app is opened again by Google's page, and would otherwise be a question further by itself.
- **The warning in *You* can't be dismissed.** It says what is at risk and no more: a downloaded backup is safe. The cloud at the top of the tabs stays quiet, and the triangle stays for safety.
- **Nobody with an account reads that they are signed out before Firebase has said so.** On a weak signal that takes a while. A sign-in that lost its signal halfway says that nothing is in the account yet, with *Try again*. If Firebase takes a while to load, the button says *Connecting…*, and Google's page doesn't open for someone who has gone on meanwhile. Welcome used to say *Checking your account…* until the app was closed.
- **The number burns from the second week, and higher every two weeks up to ten.** We read the owner's "when you go for more 2 weeks and so on" that way.
- **It never goes out for a day that is ill or hurt.** That would be a reason to hide one from the check-in. On those days it doesn't shoot up in Progress either. A streak of 0 or 1, or on hold, has no flame, and nothing smolders.
- **It moves once and then stands still,** in Progress and when a week is celebrated, as nothing in the app repeats.

### Text follows the phone's size, and nothing is left of the old design

Decided 2027-01-02, in Phase 4's twenty-sixth pull request ([plan](plans/phase-4-cleanup.md)). Our judgment. The owner approved it on 2027-01-02.

- **Text follows the phone's own size, up to twice the usual.** There is no setting for it in *You*: players who need larger text have set their phone to it already. On an iPhone a web page gets it only through Apple's own font (17 px is the usual), so a script in the page's head measures that. Under the usual size the app stays as it is, because 13 px is small enough.
- **Titles and big numbers stop at a share of the screen's width.** They are large already, and twice that would cut a word in half.
- **With little room, things go one under the other.** That starts where 20 letters' widths no longer fit across, not at a fixed size, so it also helps a small phone. Until then the layout is the same.
- **Every question is a sheet in the app's own look,** and no browser box is left. A swipe, a tap outside, Escape and Back give the answer that changes nothing. Two questions have no such answer and stay until one is given: which of two copies to keep, and what to do about an account that was being deleted.
- **Leaving a half-done check-in, the main button is *Keep going*.** Someone who has just said that they are ill or hurt mustn't lose it to a stray tap. The same goes for *Keep it* when clearing one.
- **Exercises are called what a beginner can look up:** "Romanian Deadlift" and not "RDL", "Line Sprints" and not "Suicide Sprints". The saved IDs are the same, and the library's search still finds the old words.
- **The app's files wait until the styles are there.** The browser used to ask for all hundred at once, and the loading screen's styles had to share a weak line with them: 3.4 seconds of nothing on slow 4G, now 0.9. Today is ready 0.1 s later. It matters once per phone, because the offline copy opens in half a second.
- **The files aren't joined or made smaller.** That needs a build step, which the app [doesn't have](#the-code-is-split-into-es-modules-with-no-build-step).
- **The second tap of a double tap never answers a question.** Its buttons come up where the one that asked was, so a double tap on *Clear check-in* cleared it. The browser's box didn't have that problem.
- **A message with *Undo* waits while the keyboard or a screen reader is on it.** It went after a few seconds, also in the middle of being read out.

### Dark until the player picks light, on each phone by itself

Decided 2027-01-02, in Phase 4's twenty-fifth pull request ([plan](plans/phase-4-light-theme.md)), within the [screen map](specs/screen-map.md#you). Our judgment. The owner approved it on 2027-01-02.

- **Dark for everyone who never opens the setting,** also on a phone that is set to light: "dark by default, with a light theme to choose for sunny fields". *Same as phone* is the third choice, and not the default.
- **The choice stays on that phone,** like the vibration and the rest alert. A phone at the field and a laptop at home may differ, it has to be known before anything loads, and a second device shouldn't change color by surprise. So it isn't in a backup, and deleting this device's data brings dark back.
- **A few lines in the page itself decide the theme,** before the first thing is drawn, so nothing flashes in the other color. No style asks the phone by itself: then the light colors would be written down twice.
- **The colors change under a veil of the old background,** which fades in a quarter of a second and takes no taps. It doesn't show when nothing changes, with reduce-motion, or when it was the phone that changed.
- **Each logo is in the page twice,** once for each theme, and the styles show one. Swapping the file would leave a gap while the other loads.
- **On an iPhone, a near-black strip stays behind the clock** in light, in the app on the home screen. The clock and battery are always white there, and would be lost on a white page. The other status bar that iPhones offer is picked when the app is added to the home screen and can't follow the setting.
- **The privacy page takes the theme from its address,** `privacy.html#light`, because it has no script. Opened from anywhere else, it is dark.

**Known limits.** Android's splash screen and the icons stay near-black: they are fixed when the app is installed. On the privacy page, Android's own bar stays near-black in light. That page can also start dark on a slow first visit, until it has all arrived. From the app it comes from the offline copy, and that doesn't show.

### Under the day's length, only where

Asked for by the owner on 2027-01-01, after the preview of Phase 4's twenty-fourth pull request ([point 43](specs/screen-map.md#owner-feedback-to-address)). Where the rest went is our judgment.

- **The grey line under "About 52 min" is "Field", "Gym" or "Field and gym",** and nothing else, on every kind of day. A day that can be done anywhere has none. A practice, game or pickup counts as a field, and sprints with a sled or jumps from a box need the gym as well.
- **What it used to say is still on the page or a tap away.** The next practice or game is in *Plan*. How long the work before a practice takes is in its list, and after one the list shows how many moves. That an Easy day can be rested is the *Rest today* button, and why is behind the level's info button.
- **"No lifts or hard work, so you arrive fresh" moved to the note under the card,** because it is an instruction. The tournament's name and the days to go are in a chip, as on the earlier days of resting up.
- **Days with no length keep their line,** such as "Day 2 of 2" or "See below when it is safe to train again".

### A loading screen that never holds up the day, and a greeting that stays out of the way

Decided 2027-01-01, in Phase 4's twenty-fourth pull request ([plan](plans/phase-4-loading-and-welcome.md)), within the [screen map](specs/screen-map.md#loading). Our judgment. The owner approved it on 2027-01-01.

- **The loading screen only covers what was there before:** a header and tabs that did nothing yet. Nothing waits for it, and a tap counts from the moment Today is drawn, while the mark is still on its way to the header.
- **Every way of failing to start ends on a message.** That includes a file that arrives but can't run, and a browser too old for the app, which used to leave an empty page. When the app can't load, the loading screen itself says so, with a *Reload* button under the thumb: an app on the home screen has none of its own.
- **After 10 seconds it says "Still loading. Your signal may be weak."** Only a first visit takes that long: an installed app has its files.
- **The welcome line is one plain sentence under the day's own lines,** with no box, icon or button, so that the day and the main button still lead.
- **A sentence shows only on a day that nothing has changed.** The rule lists what is allowed, so a kind of day nobody thought of gets only the greeting. That is the case with a sore spot, pain today or yesterday, limits, easing back, weeks of low check-ins, a lighter week, a taper, a practice close to an event and a day off.
- **Ill, in pain on an Easy day, or stopped: no line at all.** The advice comes first.
- **It stays until the day is done, so every sentence has to hold all day.** It first went with the first tick, and that moved the list under the finger: a quick second tick missed. So a practice has *Today you train with your team*, and not *Have a good practice*, which is wrong once you are back.
- **"Fresh legs" only ever comes from the player's check-in.** No watch number is read.
- **It says "good day", not "good night to sprint"** as in the screen map's example, because the app can stay open from afternoon to evening. Only the greeting follows the clock.

### Setup asks one question a screen, and counts from the day it is done

Decided 2027-01-01, in Phase 4's twenty-third pull request ([plan](plans/phase-4-setup.md)), within the [screen map](specs/screen-map.md#setup). Our judgment. The owner approved it on 2027-01-01, once the date boxes fit on an iPhone.

- **Training counts from the day setup is done.** Someone who stops halfway and comes back on Thursday has missed nothing. What they tried and took back leaves no trace, such as a Light goal to climb up from.
- **A tap is the answer and moves on.** Only what needs more than one tap has a button: the name, the week and the season.
- **A goal or equipment picked in setup changes without a question.** There is no plan in use yet. Someone who already trains is still asked first, in the same words as in *You*.
- **Your week fills this week and the next 8.** The screen says so. A longer stretch would fill weeks nobody has thought about. Nothing says yet when they run out.
- **How hard starts at Medium for a practice and High for a game,** as in Plan, and every level can be seen and changed there.
- **Light's line about hucks and pulls stands under the goals,** in sight before the tap, because it prevents injuries.
- **The week at the end starts today,** not on Monday: on a Friday most of this week is over. On a day without training, the button leads to the first day that has some.
- **No to 18 stops the app, for people who already use it too.** They can still take their data with them or delete it, and sign out of or delete an account. Going back is possible, because a tap can be a mistake.
- **People who already train are asked only what is missing,** once: 18 or older and a name always, and a goal, equipment, week, season or watch if they never said.
- **An account that has been through setup ends it.** Games tapped in setup don't count as training, so signing in never asks which copy to keep because of them.
- **Nothing on a signed-in phone is put right before the server has answered.** Only then is it known whether the account is empty. Games that arrive from another device are never cleared by setup.
- **Welcome also has *Restore from file*,** which the screen map didn't ask for. Someone moving to a new phone without an account would otherwise answer everything first, and the file would then replace the answers.
- **The name is only for greeting.** It is optional, up to 30 letters, and can be changed or removed in *You*. Its first letter is in the circle at the top right.

### The library opens in place, and the guide is a list of topics

Decided 2027-01-01, in Phase 4's twenty-second pull request ([plan](plans/phase-4-library-and-guide.md)), within the [screen map](specs/screen-map.md#you). Our judgment.

- **The library is six rows, one per pillar, that open in place.** Several can be open, because closing one above would move the row under your finger. The filters are gone: the rows do the same with one tap, and the search looks through all of them.
- **An exercise has the same sheet as on Today,** without swaps and the rest timer, which need a day. It shows when to stop, which the library never did.
- **A row says only what stands in the way:** skipped, left out by limits, only with a full gym, comes later, or lighter. The sheet says all that apply.
- **The amount is the usual one, and the page says so.** The day decides. An exercise that an *Easier* limit makes lighter says it there too.
- **A skipped exercise comes back from its sheet.** If other limits still leave it out, the message says so.
- **The sheet closes if another device or a new day changes what it says,** so that no tap lands on a button that has just changed.
- **What an exercise is for is in plain words.** A few promise less than before, where the report doesn't support more, such as *speeds recovery*. Names, doses, ids and order are as they were.
- **The guide is 19 topics, each its own page.** What to do comes first, then why. Each ends with buttons to what it is about, and only to settings this player has. It has no search: the line under each topic says what is in it.
- **Eight statements in the old guide were wrong, and are now right.** They were about conditioning after a hard day, practices around an event, which days before a tournament are excused, what shares a day in Advanced, where the lift-and-jump pairs are, what limits on pushing and pulling take out, where a skipped exercise comes back, and that a Lighter day has no Nordics or Copenhagens. No rule changed.

### You: one page, one setting, and the limits open at once

Decided 2027-01-01, in Phase 4's twenty-first pull request ([plan](plans/phase-4-you.md)), within the [screen map](specs/screen-map.md#you). Our judgment. The owner approved it on 2027-01-01.

- **Every choice shows at once and a tap saves it.** The dropdowns are gone. Goal, equipment and season still ask first, with the same words, because those change the plan.
- **What prevents injuries stays in sight,** not behind the info button: what every goal keeps, Light's line about hucks and pulls, and that barbells need 8 sessions with clean reps.
- **The season page shows the year ahead along the path.** It is worked out each time from the same rule as the plan and saves nothing. Phases start on a Monday, but a season shows its own dates, moved by an event where the plan moves them. Each season has its own stop, and the path never ends before the last one. Smaller weeks around an event say so, so they never look like a season.
- **The limits row opens the editor.** Its page only repeated the value and had one button. Opened after a workout, the advice about pain still comes first.
- **The count by *Save limits* is always there,** and the names of the exercises are a tap away.
- **Sync and backup are two pages,** *Account and sync* and *Backup*, because they answer different questions and had up to seven buttons together. Each has one main button at most. Deleting has *Back up first* beside it.
- **The backup page says that the cloud has a copy only while it says *Synced*.** Otherwise this device may have changes that are nowhere else, and while an account is being deleted it may have the only copy.
- **Limits that are swiped or tapped away unsaved say so.**
- **The barbell question is the app's own,** no longer the browser's box.

### Progress is one list, and each row opens its page

Decided 2027-01-01, in Phase 4's twentieth pull request ([plan](plans/phase-4-progress.md)), within the [screen map](specs/screen-map.md#progress). Our judgment. The owner approved it on 2027-01-01.

- **Weeks on plan and the training score come first,** then a row each for lifts, tests, stage, check-ins and history, with its number and a small line. Nothing there is a target, and no color says that a number is bad.
- **There is one kind of chart:** the disc's flight, with the disc at the latest point. Touching it says another day. One result alone is a number, not a chart.
- **The score's line is drawn on a scale that ends at 100** and starts at 50, or lower if it has to. Fitted to its own highs and lows, a change of two points would look like a collapse.
- **While the streak is on hold, so is the score.** The same days may lower both, and nobody should see that before they could explain.
- **The streak's question is only on Today.** *Answer* in Progress goes there, so it is never open in two places.
- **A week that kept the count isn't called one that didn't count.** What was planned in it still counts for the score.
- **Check-ins are said in the player's own words,** "Good" and not 4/5. Watch numbers stay below, under "These numbers never change the plan."
- **A lift's numbers have no unit,** because the app never asked whether they are pounds or kilos. The ratio to bodyweight names the bodyweight it used, as the app starts with a guess of 165 lb.
- **Tests wait once something hurts or the day's speed work has begun.** *Test now* and the card on Today asked for sprints then. Once something hurts, a landing that wasn't clean can still be logged, because that is what takes harder jumps out. An answer given before another device's *Not clean* arrived never replaces it.
- **The form is a page, not a sheet,** because it is long. What was typed stays until it is saved or the day ends.
- **The list of days is four weeks long,** and no longer ten days. It shows what was saved and scores nothing. Older activities are listed below it.
- **An activity's kind is a choice,** Ultimate, Lift, Run or a name of its own, because a word like "lift" in the old text field decided whether a day's lifts were owed. A day to come is refused. Deleting one offers *Undo* instead of asking first.
- **"Missed sessions" as a percentage of the last 14 days is gone.** The training score says it better, and leaves out days that were ill, hurt or away.

### The streak is on hold until the player says what kept them away

Decided 2026-12-31, in Phase 4's nineteenth pull request ([plan](plans/phase-4-streak-on-screen.md)). The first two points are the owner's, and the rest is our judgment. The owner approved it on 2027-01-01. The rules are in [training principles](training-principles.md#streak-and-training-score).

- **A week is celebrated only once the day is really over, and never twice** (the owner). That is the day that leaves nothing the week expects. Which week was last celebrated is saved as its Monday, so that another device doesn't do it again.
- **A streak never shows as broken before the player could explain** (the owner). After a week or more with nothing ticked the app asks first, and until there is an answer the streak is on hold, not 0.
- **The card on Today asks after 7 days, also with practices on the calendar.** It used to wait 14. Until there is an answer, nothing in the plan changes.
- **From three days with nothing ticked, the streak asks by itself** if the answer would bring weeks back, and it stays on hold after the player ticks something. Someone who is ill from a Thursday would otherwise see 0 on Monday. Days missed here and there still end a streak.
- **It waits for an answer without a time limit,** and asks about one gap at a time. Any answer ends it.
- **Ill or injured, said late, still eases the plan from today,** as from *Change today*. An illness that has been over for two weeks changes only the count. An injury always holds hard work back until the accelerations are ticked pain-free, which is the careful choice and was put to the owner. *I kept training*, said there, never ends a return.
- **The day's finish comes first, and the week's after it.** It stays up for 4 seconds, or until a tap, which does nothing else. The day's finish is over in under a second, but this one has words to read and comes at most once a week.
- **A week that gets on plan without a tap only changes the number,** such as after a late answer. So does one finished in pain, ill, or while easing back: nobody should push through for a celebration.
- **A missed day looks like one to come.** Nothing is crossed out and nothing warns.
- **A celebrated week stays on the count** if a practice is added to it afterwards.

### The streak and the score leave out what the player told the app about

Decided 2026-12-31, in Phase 4's eighteenth pull request ([plan](plans/phase-4-streak-and-score-rules.md)), within [the owner's choice of weeks and four weeks](#the-streak-counts-weeks-and-the-score-covers-four). Our judgment. The rules are in [training principles](training-principles.md#streak-and-training-score). The streak is on Today since [PR 19](#the-streak-is-on-hold-until-the-player-says-what-kept-them-away), and the score is in Progress since [PR 20](#progress-is-one-list-and-each-row-opens-its-page).

- **Nothing about the streak or the score is saved.** Both are worked out from the days, so a late tick or answer corrects them, and two devices can't disagree for long.
- **Being ill, hurt or away never costs, once the app knows.** The days before an answer to "What kept you away?" are left out, back to the last training day that was done. So are the days after illness, injury or rest, until the next one.
- **All five answers count the same for the days before.** If only *I was ill* kept a streak, the app would reward a false answer, and that answer changes what is safe to do.
- **A check-in with pain or illness, a new limit, and a skip or a stop count as telling the app too.** Each covers the days before and after it. Leaving out an exercise from now on is a limit, even if the player just dislikes it. It may forgive a day missed for another reason, which is better than costing someone who is hurt.
- **One small tick doesn't end the cover.** Otherwise a hurt player who does a little would be worse off than one who does nothing.
- **A skip or a stop because it hurt counts as following the plan.** The vision says so, and until now only a limit did that. The day is saved with the player's data, one key a day, and changes no plan. A skip taken back at once removes it only on the device that said it.
- **Another activity leaves the day out** unless at least half the workout was done, and then only what was done is expected. It earns nothing, and it isn't a missed day.
- **A practice nobody ticked isn't a missed day,** because the app can't see whether it was played. It isn't a done one either, unless its effort was answered.
- **A practice in a taper or recovery expects nothing,** unlike in a trained week, because resting around a tournament never breaks a streak.
- **Days that were left out don't use up the score's four weeks,** and it looks further back instead. With four calendar weeks, two weeks of illness would push two good weeks out and lower the score.
- **A week with less than six days on record holds the streak,** as it can't be a trained week. So a first week that starts on a Wednesday doesn't count yet.

### Plan's month is a calendar to read, and each event has its page

Decided 2026-12-31, in Phase 4's seventeenth pull request ([plan](plans/phase-4-month-and-events.md)), from the [screen map](specs/screen-map.md#plan) and the owner's [points 9 to 13](specs/screen-map.md#owner-feedback-to-address). Our judgment. The owner approved it on 2026-12-31.

- **A day of the month opens its page.** The editor under the calendar is gone, so there is one place to change a day. Setting a single practice from the month takes more taps than before. A whole week is quicker in *Edit games and practices*.
- **A practice near an event shows as a practice.** The old month hid it behind the rest-up, but it is the thing to turn up for. The dotted path under it says that it is on the way to an event.
- **The month doesn't show how hard a practice is.** The bars couldn't tell a practice from a game. The day's page says it, and so does a screen reader.
- **A finished day is a full teal circle, as in the week,** a partly finished one is dashed, and a missed one has a small gray cross. It isn't an error, and the app never pushes.
- **The key names only what is in the month,** and events are one band across their days.
- **The bandage is on the same days as in the week,** which takes the plan. So with limits set the month plans its weeks from this one on. Without limits it plans nothing, and it never opens a past week, because that can score it.
- **A saved event can be changed.** Before, only its importance could. Only the fields the player touched are written, over the event as it is then, so a change from another device isn't undone.
- **What is behind the player is fixed.** Finished days are judged by the events as they are now, so moving or shortening one that was played would have turned its days into missed ones. Once it has begun its first day is fixed, and it ends today at the earliest. Once it is over its dates are fixed, and recovery can only get longer than it has been.
- **Deleting an event ahead offers *Undo* instead of asking.** One that the player has rested or played for asks first and has no *Undo*, because scoring those days again can't be taken back. Changing one after resting for it has begun says the same on the page.
- **A draft can be left open while its event begins.** What can't be changed any more is dropped then, and the page says so before anything is saved.
- **Leaving without saving keeps what was typed, for each event, and says so.** Plan's edit page saves every tap, but a half-filled event would change the plan.
- **What the plan does around an event is on its page, and only what always holds.** The short sprints depend on the week, so they aren't promised. "Ask your captain to shorten practice" is there, because it is an instruction.
- **The point length is asked only once an event has begun,** because nobody knows it before. Typing it still sets *Point length* in *You*. Changing something else about an old event doesn't.
- **A new event starts as a tournament of one day.** A name and a first day are enough. It started as a tryout.
- **Two main events too close together say so on both rows.** Two devices can each add one with no signal. The rule is checked again only when the dates or the importance change, so a name can always be put right.

### Plan's week is a list of days, and each day has its page

Decided 2026-12-31, in Phase 4's sixteenth pull request ([plan](plans/phase-4-week-and-day-pages.md)), from the [screen map](specs/screen-map.md#plan) and the owner's [points 9 to 13](specs/screen-map.md#owner-feedback-to-address). Our judgment. The owner approved it on 2026-12-31.

- **The week doesn't list exercises.** A day has its date, its name, one short state and its minutes, and a tap opens the same page as Today. So there is one list of exercises in the app, and a rule that only the old one showed is now in the list or the sheets of the day.
- **Today opens as a page from the week, not as the tab.** All seven days do the same, and Back returns to the week. The Today tab is always today.
- **Next and Previous day replace the page,** so Back needs one tap however many days were looked at. It goes to the week of the day that is open.
- **A day's page opened for today goes on being today's** after midnight and after a reload. One opened for any other day stays that day.
- **How the week is has two or three words and one sentence,** such as "Lighter week. About half the sets, at your usual weights." The first reason that applies leads, and the info button has all of them, the season too.
- **Easing back after time away leads,** before a taper or a season, because it says how much is safe now. The rest is with the reasons.
- **What to do about it isn't behind the button:** "Ask your captain to shorten practice", "Add nothing", "Tick it late". The owner's point 4 is about explanations. Each shows only in a week with a day it is about.
- **Safety stays in sight in the week:** advice for someone ill or hurt, a practice's cautions after a low check-in, what has to wait after time away, and "see a clinician" after low weeks. For someone who should rest it is right under the title, today is called "Rest first" with no minutes, and the next day with work says "Only if you are better".
- **A practice after an Easy check-in has no intensity in the week.** "High intensity" beside "throw and walk through only" would be two instructions.
- **The bandage is on every day from today on that has training work, while limits are set.** The plan is made around the limits, so what they took out can't be counted for one day.
- **The tally shows only pillars with work that week.** It is the one sign of progress. The ring and "0 of 59 exercises" are gone.
- **The week's card has only what is about the whole week:** less conditioning after low weeks, and the injury limits. The check-in and *Change today* are about one day, so they are on its page.
- **Today's page in Plan keeps its check-in and *Change today* once the workout is done.** They go from the Today tab then, so this is where to put something right.
- **What fills or clears a week offers *Undo* instead of asking first.** It takes back the whole week or nothing: once any of its days has changed, it says so and leaves the week as it is. Repeating a week for 4 or 8 weeks still asks first, has no *Undo* and starts tomorrow.
- **None of them changes a day that is over or a workout that has begun.** A ticked warm-up or a logged effort counts as begun, because the game may have been played. When a day was left alone for that, the message says so. Before, a preset could change a finished day, and with it that day's score.
- ***Copy last week* is new.** It asks *Add* or *Replace* only when this week has other games already. Days off and tournaments aren't copied.
- **Clearing a week's ticks is behind the dots,** and says first that swaps go too, that a past day's result can change and that it can't be undone.
- **No swipe between days.** From the edge it is the phone's Back.

### Everything that changes a day is one sheet

Decided 2026-12-31, in Phase 4's fifteenth pull request ([plan](plans/phase-4-change-day-sheet.md)), from the [screen map](specs/screen-map.md#change-day-sheet). Our judgment. The owner approved it on 2026-12-31.

- **Its rows open in place, one at a time.** A second sheet on top of the first would hide what else can be answered, and Back would need two taps.
- **One answer saves, closes the sheet and offers *Undo* for 8 seconds,** as the check-in does. Someone without a gym and without a field opens it twice. Staying open after some answers would make one tap mean two things.
- **Practice and Game are saved at once, at the usual level, and then ask how hard.** Whoever closes it there has still said that they play. One *Undo* takes back both answers.
- ***Undo* puts back what the answer changed, and nothing else.** *Dumbbells only*, *No equipment* and letting a kept workout go bring back the stored workout, because planning it again could make its lifts heavier. Once something is ticked, or the day is changed again, *Undo* changes nothing and says so: what came later counts.
- **Tapping the kind of day that is already set does nothing.** Tapping any other set choice takes it back.
- ***Something hurts* has two answers.** *Just today* is the check-in, as before. *Until it is better* is the limits. With only the limits, one sore day would need something that has to be cleared later. The row is on every day, also one that is off or over, because without limits Today has no other way to them.
- **After "I was ill" or "I was injured" the card with the advice comes into view,** also on today's page in Plan.
- **Closed before *How long were you away?* is answered, Today goes on asking.** Someone who has just said that they are ill or hurt mustn't lose it.
- **On a finished day *Change what kept you away* opens only that question,** because *Change today* is gone by then.
- **Time away isn't in the sheet while Today asks the same,** nor while the history loads, when the app would ask for a length it may already know.
- **(Replaced: it is on the day's page.)** **In Plan, one button opens the sheet** and says what is set, such as "Training, dumbbells only". It takes the place of ⇄, whose outline was the only sign of a swap.
- **The old controls stay in Plan's *This week's games & practices* and in the month,** until PRs 16 and 17. They set many days, not one. **(Replaced for the week by [its edit page](#plans-week-is-a-list-of-days-and-each-day-has-its-page))**

### A finished day is the top of Today, and a practice ends with how hard it was

Decided 2026-12-31, in Phase 4's fourteenth pull request ([plan](plans/phase-4-finish.md)), for the owner's [point 36](specs/screen-map.md#owner-feedback-to-address). Our judgment. The owner approved it on 2026-12-31.

- **There is no Finish page.** The day can be finished in the player, by a tick or by *Mark all done*, and the owner wants the celebration on Today. So the title says "Strength day done", and the summary and the question are under it.
- **The celebration covers the screen for 950 ms** and shrinks into the teal block, which stays. It is a copy on top, and the page is already finished under it, so nothing waits.
- **A tap ends it and goes through, except to what would change an answer:** a tick, the effort question, or *Tap here to undo*. Nobody can see those under the teal, and unticking one would undo the finish. The tab bar and the rest of the page work. The second tap of a double tap doesn't end it.
- **Two broad curves and one giant number,** as in direction B. On a short phone the number stands beside the disc instead of under it, so it stays giant.
- **Then confetti comes out of the disc, for 950 ms.** The owner asked for it on 2026-12-31 (point 39). It is strips and little discs in teal and white, because the pillar colors would look like they mean something. It takes no taps, and doesn't come after a tap that ended the celebration, on a day that ends plainly, or with reduce-motion on.
- **Only what the app knows is counted:** exercises ticked, and "and practice". A camp, a tryout or another event has its own name there, not "the games". No minutes or sets, because it doesn't measure them.
- **How hard it was is ten buttons, whole numbers only.** It is saved as the same number as before (`sessionRpe`), so older versions read it, and half steps saved before still show. No rule reads it.
- **It opens by itself only once the day is done,** and then the other question of the day, such as when the season is, waits until it is answered or skipped. *Skip* is remembered on that phone for the day. On a practice day with only a warm-up it stays a closed row, because the app can't tell when the practice is over.
- **A practice, game, tournament or pickup day can now be finished:** nothing asked for is left, and either the work after it is ticked or the question is answered. The app doesn't also ask "Did you play?".
- **An answer never takes a warm-up away.** With none of the warm-up ticked the day stays open, the button still offers it, and the check-in and *Change today* stay, because the answer may be a mis-tap, or from before the practice was added. Such a day asks "Did you warm up?", and *Mark it done* finishes it with the celebration. It asks only once the player has said how hard it was, because work ticked in the morning can be from before tonight's practice was added. Where the tap also ticks landings the question names them, because they count for harder jumps. Before 2026-12-31 it just never finished, which the owner noticed ([point 40](specs/screen-map.md#owner-feedback-to-address)).
- **Limits set today and all cleared again don't make the day plain:** that was a mis-tap or a look around. The owner hit it on 2026-12-31 ([point 42](specs/screen-map.md#owner-feedback-to-address)). A limit that stays does, and so does *I was injured*, because then the day still holds sprints back until accelerations are pain-free.
- **The circle of today's practice or game can be tapped** ([point 41](specs/screen-map.md#owner-feedback-to-address)). A tap asks how hard it was, and one more takes the answer back, with *Undo*. So does a tap on the number that is set. Once work after it is ticked, that is what says it was played, and a tap says so. "After practice, not before" also stays until that work has begun.
- **No celebration for playing on an Easy day,** when the advice was to throw and walk through only. Someone told to rest first gets no finish on such a day at all.
- **A day whose last work was skipped because it hurts ends plainly.** Before, it never ended. After *Stop for today* it doesn't end, whatever is ticked.

### What is going on with you is one card

The owner asked for this on 2026-12-30, about Today in Phase 4's thirteenth pull request ([points 20 and 21](specs/screen-map.md#owner-feedback-to-address)), and picked the card over one summary line the same day. The details below are our judgment.

- **Rows, in this order:** the check-in, less conditioning, speed, throwing, the injury limits, and *Change today*. All but the last show only when they apply, so most days have two or three. The owner moved the day's own row out on 2026-12-30 ([points 26 and 27](specs/screen-map.md#owner-feedback-to-address)).
- **The day's level stands beside its length,** "About 55 min · Lighter day", and opens the reasons. It is "Full day", "Lighter day", "Only easy work", "Around your sore spot", "Easy throwing only", "Within your limits", "Rest first", "Kept as planned", or "Slightly lighter" when only a rule took something out, such as low weeks. A day before a tournament has no "Full day". When a check-in and limits both count, the check-in names it and the sheet has both. A day with no work has none. The owner asked for the line with its dot, which is otherwise not our style. The dot goes when the two don't fit beside each other.
- **(Replaced: under a length it now [says only where](#under-the-days-length-only-where))** **The grey line under the title has one job on each kind of day,** in words that need no guessing (the owner asked on 2026-12-31). On a training day it says where, "Where: gym", and when the next practice or game is. Not "You need a gym": dumbbells are enough on some of those days. On an Easy day: "You can rest instead. It won't count as missed." A rest day says "Rest is part of your plan", where "This counts" didn't say what it counted for.
- ***Change today* opens a sheet** with *Mark all done*, swaps, the kind of day, limits and time away. **(Replaced)** Each closed it and opened its own: now [they are all in it](#everything-that-changes-a-day-is-one-sheet).
- **Tomorrow is a card with the day's name, length and pillar icons.** The day's own pillar has the big icon. It names no exercises (the owner, 2026-12-31). A practice or game has its intensity: "Medium intensity, plus about 20 min in the app". A rest day shows the next day with something to do, in the same card. For someone who should rest today it has only the day's name and "Only if you are better. Check in first."
- **Once the workout is done, the check-in and *Change today* go** (the owner, 2026-12-31), and so does the dot on the tab. "Does anything hurt now?" with *Set limits* stays under the session effort, because a strain often shows up hours later and a limit protects tomorrow. The limits open there with the advice about pain on top, head knocks included, because nothing else on Today leads to it by then. What was done today stays as it was. Done means that nothing the day asks for is left, skipped work included. On a practice, game or pickup day it is once the work after it is done, or its session effort is logged: until then it may still be called off, and the app can't see it. Plan still has the check-in and the day's kind, to put something right. Someone who stopped, or who should rest first, keeps both rows, and so does a past day.
- **The limits open over the check-in,** from *Injured or hurting? Set limits*, so half an answer isn't lost. It is only in today's check-in, because limits start today.
- **A value is a few words.** The check-in's has how the player feels and one more thing: pain or illness first, then one sore spot, then how sore. The sheet has all of it.
- **Before a check-in the first row is "How do you feel?" with "Check in",** so that it reads as something to do, and every row has a value.
- **The level says what the player gets,** "Only easy work", not "Easy day": under the title "Practice day" that sounded like another day. For someone who should rest it is "Rest first". A finished day whose check-in was changed later says "Kept as planned".
- **Outside the card, in full:** practice instructions, medical advice, "see a clinician", and what has to wait. When a player should rest, that comes above the card. A row never has the triangle. The practice's intensity ("Practice: Medium") hides when an instruction says to rest or only throw.
- **A check-in takes three taps, and there is no *Save*.** The owner asked for this. The row opens the sheet, and the answer that completes it saves and closes it. A follow-up question comes first when there is one, so "Awful" alone saves nothing.
- ***Undo* is a message at the top for 8 seconds,** like the others in the app. It brings back the day and the answers from before, and keeps numbers and notes. If the injury limits had opened it closes them, unless something is marked there already. Later, a tap on the row changes the answers or clears them.
- **Opened again, the sheet stays open and saves each change at once.** Closing after one tap would make changing two answers slow. Watch numbers and the note save by themselves too. *Cancel* is *Done* there.
- **Plan says when not to train too,** under today's name. The sheet closes with the last answer, so its advice is gone before it can be read.
- **Changed to pain or one sore spot, it opens the injury limits when it closes,** not while the player may still be changing answers.
- **Every way out of an unfinished check-in asks first,** also the phone's Back. Someone who has just said that they are ill mustn't lose it to a stray tap and get the full workout.
- ***Cancel* on a day without a check-in takes the dot off the tab,** as *Skip* did. Other ways out leave it.
- **At midnight an open check-in for the day that is over closes,** and a last answer in the minute before the app notices does the same. A message says that it wasn't saved.
- **The injury row opens the limits to edit.** The list of limits that unfolded on Today is gone: the editor and *You* show them.

### Instructions stay in sight, and explanations are a tap away

The owner asked for this on 2026-12-30, about the preview of Phase 4's thirteenth pull request ([the points](specs/screen-map.md#owner-feedback-to-address)). It applies to every screen from now on. The details below are our judgment. The owner approved it on 2026-12-31.

- **A line says what to do or what changed, and an info button beside it opens a sheet with the reasons.** `whyLine` in `js/ui/why.js` draws both.
- **What prevents harm is never behind the button.** Medical advice stays in full. So do "warm up fully", "no layouts" and, for a sore leg, "no sprinting, jumping or cutting", which makes those practice lines longer than the owner's example. "Tell your captain" is behind it. With a sore arm, "No hucks or pulls. Stop throwing if your shoulder or elbow hurts" shows beside the practice line. After three low weeks, "see a clinician" shows. A player who is ill or in pain reads "or stay home" without a tap; after a plain Easy check-in it is in the sheet.
- **The triangle is only for safety instructions.** "Lighter for your limit", missed sessions, a heavy game week and problems with an event's dates have an info circle or no icon. A failed sync and other errors have a circle with an exclamation mark.
- **The injury line counts areas and skipped exercises** (now a row in [the card](#what-is-going-on-with-you-is-one-card)). It is on Today's own day only. Until PR 16, Plan shows no limits.
- **Tapping a saved check-in opens the sheet,** with the answers, watch numbers, a note and *Clear*. **(Replaced)** The first check-in still happens in place: now [it opens the sheet too](#what-is-going-on-with-you-is-one-card). If only a number or the note changes, nothing else is saved again.
- **"Workout kept" is gone from Today.** It showed on a day the player had chosen to keep with *Keep this workout*. The lock beside that control, in Plan and under *Change today*, says the same.

### Lifts and sprints go set by set, and the screen becomes the rest timer

Decided 2026-12-29, in Phase 4's thirteenth pull request ([plan](plans/phase-4-player-sets-and-rest.md)). Our judgment, within the [screen map](specs/screen-map.md#session-player). The owner approved it on 2026-12-31.

- **The dose says which work has sets:** Strength, Speed, Nordics and Copenhagens, when it starts with a number of sets ("6x10m"). Cuts are given in reps and build-up runs have a walk-back rest, so they keep one *Done*, as all other work does.
- **A set of a one-sided exercise is both sides.**
- ***Skip rest* isn't teal,** though it is where the main button is. A big teal *Skip rest* would push players through the rest that sprints and lifts need.
- **Nordics rest 90 seconds and Copenhagens 60, not 30.** The owner chose both on 2026-12-30: the report gives no number (tier C).
- **A range can stop from its low end.** After the fourth of 4–6 sprints the main button is *Finish exercise*, *Set done* is a small one, and the page says "only if you are still fresh".
- **The last set ticks the lift, and then the page asks for the weight.** Closing the app there loses only the weight. Push-ups and glute bridges aren't asked, unless one was logged before. With different weights, the page says to save the heaviest: there is still one entry per lift.
- **"Did anything hurt?" comes after the last set,** and the set counts whatever the answer is.
- **The first set settles the day, as a tick does,** so a change of schedule can't rewrite a workout that has begun.
- **Sets and a running rest stay on that device for the day.** Finishing a lift in the player clears its count, so unticking it starts at set 1. A tick on Today keeps the count, which is kinder after a mis-tap. A swap starts at set 1 too, and swapping back finds the sets that were done.
- **A rest ends when its exercise is no longer asked for:** skipped, stopped, ticked, swapped, or taken out by a limit or an Easy day. No beep may call a player back to work that hurt, so the app looks at the day again right before it beeps. While *Something hurts?* or the limits are open, it stays silent.
- **Today keeps its main button while a rest runs,** with the timer above it. The timer used to take its place, which left no way back into the player.
- ***Resume* goes on with the exercise that was begun last,** and its rest, before anything that was jumped past. A lift that was begun after a practice counts as the practice being over.
- **After a reload the rest ends without a sound** until the player taps something. Browsers only allow sound after a tap.

### One kind of row, one main button, and a rest that ends out loud

Asked for by the owner on 2026-12-30, after trying Phase 4's thirteenth pull request on an iPhone ([points 14 to 19](specs/screen-map.md#owner-feedback-to-address), [plan](plans/phase-4-player-sets-and-rest.md#the-owners-second-look)). The details below are our judgment. The owner approved it on 2026-12-31.

- **A row with one exercise is titled with the exercise, and a row with several with their group,** with the exercises on the line below. It is the same on Today, in the workout and in the whole workout, and `partsOf` in `js/engine/parts.js` decides it. So a lone warm-up is "Field Warm-Up", not "Warm-up".
- **Every number has its unit under it,** right-aligned in a column as wide as the longest dose (`--dose`). A dose without a unit gets "reps", or "sets" for "4–6×".
- **Each screen has one main button, and its words are its state:** *Start workout*, *Resume workout*, *Set done*, *Finish exercise*, *Finish workout*, or *Save and finish* when a lift's weight comes last. Every other action is one kind of small button, and *Undo* and *Something hurts?* are links.
- ***Mark all done* is under *Change today*, and marking one exercise done with all its sets is in the whole workout.** Both are for work done without the app, and beside the main button they looked like it.
- **An Easy day keeps two equal buttons,** *Start easy work* and *Rest today*. Both count, and one main button would push a tired player.
- **The end of a rest is told four ways while the app is open:** a sound, one flash of the whole screen (none with reduce-motion), a long vibration on Android, and a full teal disc that says *Go* until the next set is done. It flashes once, because a blinking screen can set off a seizure. While the small bar says *Go*, the main button under it isn't teal. After enough sets of a range both say *Rested*, because another set is only for fresh legs.
- **A rest ends with a sound file, which is what the owner's iPhone played, also on silent.** Two later versions used Web Audio, which mixes with music, and stayed mute on that phone in every case. We don't know why: Safari's code and other developers say it works. So the file is the default again (the owner's choice, 2026-12-31).
- **Starting a rest makes no sound.** The tap plays the file muted and stops it, which lets it play by itself later. The first version also turned its sound on in that tap, which let a blip out and stopped the music.
- **An iPhone can't be told to start the music again.** Safari hands the phone's sound back once our file has played, but without the signal that tells the other app to go on (`setActive:NO withOptions:0` in [its code](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/audio/cocoa/AudioSessionCocoa.mm), checked on 2026-12-31). That is the only place it does so, whatever a page sets, so the settings for short alerts (`transient`, `transient-solo`) don't help. They would also be quiet on silent. This fits what the owner heard. The page still gives up the file as soon as it ends.
- **The file starts muted two seconds before the end,** and its sound comes on under 0.2 seconds before the first beep. Turning it on is what stops the music, and starting the file at that moment is the likely reason for the second without music. The beep comes about 0.3 seconds after the end, however long the phone took to start.
- ***No beep* covers the whole screen with a giant *Go*** and what comes next, for five seconds or until a tap. That tap does nothing else, because what is under it can't be seen. It is a still picture, so it doesn't blink, and it shows with reduce-motion too. The disc goes on saying *Go* after it.
- **There is no "Mix with my music", because no sound from a web page leaves an iPhone's music playing.** The owner tried six on a test page on 2026-12-31, each on a fresh page: Web Audio as it is, as `ambient` and as `transient`, a sound file as `ambient` and as `transient`, and a spoken "Go". All five beeps stopped the music, and the voice wasn't heard. Safari accepted both settings, and [its code](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/audio/ios/AudioSessionIOS.mm) says they mix, so we don't know why they don't. So the choice is a beep or no beep, kept on the phone only. *No beep* does leave the music playing, on the same phone. **The owner left this unresolved** when approving the pull request: [what a later session can try](roadmap.md#a-rest-beep-over-music).
- **The beep is as loud as a file can be,** and an octave higher than before (1,760 and 2,349 Hz), where a phone's speaker and the ear are stronger (the owner asked on 2026-12-31). The phone's volume still sets the rest. Loudness has nothing to do with whether music stops: a muted file leaves it alone, and any audible one stops it.
- **The beep has a second way,** because no page can hear whether a phone was mute, and no iPhone was at hand. It is the version that the owner heard first on 2026-12-31, which starts the file at the end. *Test rest sound* works like a real rest, a tap and then the sound by itself 3 seconds later, and after it offers the other way. The phone keeps the one that was tried last. The very first version is gone: it could stop the music when a rest started.
- **Not tried: a voice that says "Go".** Safari turns music down for speech and back up after it, but developers report that silent mutes speech too.
- **iPhones can't vibrate by themselves from a web page,** only on a tap. Alerts on a locked phone are [Phase 5's](roadmap.md#timer-alerts-on-a-locked-phone).

### The player does the workout one page at a time, and Today's button only opens it

Decided 2026-12-29, in Phase 4's twelfth pull request ([plan](plans/phase-4-session-player.md)). Our judgment, within the [screen map](specs/screen-map.md#session-player). The owner approved it on 2026-12-29, including the question about pain.

- **Today's main button no longer marks anything.** *Start* and *Resume* open the player at the first exercise the day still asks for. Parts can still be ticked on Today.
- **Work that has to be pain-free is asked about after the tap on *Done*.** "Did anything hurt?" has two answers that look the same. *No, nothing hurt* ticks it. *Yes, something hurt* leaves it unticked. Until now the player had to find the tick box, and could do so without reading the note. *Mark all done* still ticks it, as before.
- ***Skip today* is new, and only for today.** The exercise stays unticked, and neither the player nor Today's button asks for it again. Skipping from now on changes the plan and could put another exercise in its place on the spot, so it stays in the exercise's own sheet.
- **Stopping for pain takes the work off Today,** with the advice, *Set limits* and *Carry on*. After a skip or a stop, the day never gets the teal finish, only the plain one. Undoing a skip at once gives it back.
- **Skips and stops are remembered on that device for the day,** like *Rest today*, and change no plan and no score. A second device still says *Resume*. Set a limit to change both. Since PR 18 the day itself is saved, [for the streak](#the-streak-and-the-score-leave-out-what-the-player-told-the-app-about).
- **On a practice or game day the player ends at the session,** with "Have a good practice". Its list shows only what comes before it, and the work after it opens from its own button.
- **A reload during the practice stays on that page.** A phone can drop the app while it is in a bag, and it opened the Nordics before the practice was over.
- **A page that was jumped past comes back at the end.** Work that has to be pain-free doesn't.
- **Every tap looks at the day again first.** If midnight, a limit or another device has changed the page, the tap marks nothing and the page is drawn again.
- **A weight that was typed but not saved is a draft.** It is still there after closing the player, and is logged only by ticking that lift or *Save set*. Closing doesn't log it, because the lift may not have been done. *Undo* takes the set back too.
- ***Undo* stays until the player moves on,** with no timer, and says what it undoes: *Undo Goblet Squat*. After the last *Done* it is a message on Today for six seconds, and the whole workout has an *Undo* for each done part.
- **A tap in the half second after a page changes does nothing,** on *Done* and on the answers in its sheets, so a double tap can't mark a page nobody saw.
- **On a group that is partly ticked the button says how much it marks:** *Mark the other 3 done*. Since then it says *All done* ([why](#one-kind-of-row-one-main-button-and-a-rest-that-ends-out-loud)). A group's circle on Today leaves out a drill that was skipped.
- **The weight boxes come before the rest timer,** so *Save set* is in sight above the button. The design critic found it covered. *Replaced by [sets and rest](#lifts-and-sprints-go-set-by-set-and-the-screen-becomes-the-rest-timer): the weight has its own view.*
- **The rest timer sits above the button in the player,** so it never covers *Something hurts?*. *Replaced for the exercise that is resting, whose page is the timer. The bar is still there on other pages.*
- **The advice about pain and *Stop for today* stay in sight** below the skips, however many drills a group has.

### An exercise has one sheet, and its swaps are a list

Decided 2026-12-29, in Phase 4's eleventh pull request ([plan](plans/phase-4-exercise-sheet.md)). Our judgment, within the [screen map](specs/screen-map.md#exercise-sheet). The owner approved it on 2026-12-29.

- **Today and Plan's week open the same sheet.** An open part on Today keeps only what is used during the work: the weight log and the rest timer.
- ***This hurts* stays in sight at the bottom,** because someone in pain shouldn't have to scroll past the steps and every swap.
- **The swaps come before *What it's for*,** and the name and dose stay in sight while the rest scrolls. The design critic found the swaps hidden on opening.
- **Each swap shows the dose the player would get today.** The drop-down showed doses from before the check-in, the limits and the planner's own changes.
- **Swaps that did nothing are gone from the list.** The day ignored harder throws picked for easy throwing that a check-in had put in. An Easy day dropped calf raises picked for the balance drill. The first sprints back after time away also stay as they are.
- **The planned exercise isn't in the list while a swap is on.** *Back to planned* clears the swap, so the exercise rotates again. It is there only if the planned one would really come back: after a new limit or check-in, the day might give something else.
- **On a ticked exercise the list says *Did something else?*,** because a swap there records what was done.
- **A swap tapped within half a second of the list changing does nothing,** so a finger can't land on an exercise it hasn't seen. The main button has had the same rule since PR 7.
- **A weight typed but not saved goes when an exercise is swapped or skipped,** as before. Saving it could log it for the wrong lift.
- **The limits have an entry in the browser's history too,** because the sheet opens them. Back closes them, like *Cancel*.
- **The exercise library kept its own how-to until [PR 22](#the-library-opens-in-place-and-the-guide-is-a-list-of-topics).** It has no day, so it has no swaps to offer.

### Watch numbers have the names in the player's own app

Decided 2026-12-28, in Phase 4's tenth pull request ([plan](plans/phase-4-watch-names.md)). Our judgment, within the [roadmap](roadmap.md#watch-aware-check-in).

- **WHOOP and Oura have no stress box.** WHOOP scores stress from 0 to 3 and Oura shows time spent stressed, so neither gives a number from 0 to 100. The other names are in the plan, with the brands' pages they came from.
- **The names were checked on the brands' websites, not in their apps.** Garmin's own words for sleep weren't found, so it keeps *Sleep last night*. Compare them with a real watch before v1.0.
- **Until a watch is set, all five boxes show,** with general names and one line about where to set it. Hiding them would take something away from players who already use them.
- **The link and the sheet say the brand,** such as *Add Oura numbers*, because Oura is a ring and not a watch.
- **A number never gets another brand's name after a change.** The new names start that day, or the next if the day already has numbers. Earlier days get the general names, and so does a chart that covers both.
- **The first watch chosen names every day so far.** That is a guess. General names for four weeks would have been safer, but wrong for almost everyone.
- **A saved number always has its box,** even with *No watch*, so it can be corrected or cleared.
- **The *n/a* buttons look the same whether or not a number is filled in.** The owner asked for it. The dash in the box is what says that nothing is logged.

### The check-in is one question at a time, and the last answer saves it

Decided 2026-12-28, in Phase 4's ninth pull request ([plan](plans/phase-4-check-in-row.md)). Our judgment, within the [screen map](specs/screen-map.md#today). The owner approved it on 2026-12-28. **Replaced on 2026-12-30** by [one card](#what-is-going-on-with-you-is-one-card): the questions are in a sheet that saves by itself, so what is below about answering in place, *Back* and *Skip* no longer holds.

- **There is no *Save*.** The last answer that applies saves, so a check-in is two taps. Until then nothing is saved, and the box says so: "Awful so far. Not saved yet."
- ***Skip* is only on the first question.** After that it is *Back*. Someone who has just said "Awful" isn't offered the full session as the quick way out.
- **Skipping is remembered on that device for the day,** and the dot on the tab goes with it.
- **It opens by itself only on a day that asks for something.** On a rest day, a day off, a recovery day or a finished day it is the closed line. While *What kept you away?* is open it waits, so there is one question at a time.
- **Players see words, not numbers,** here, in the reason a day changed, in the guide and in the README. Answers are still saved from 1 to 5, and Progress charted them that way until [PR 20](#progress-is-one-list-and-each-row-opens-its-page).
- **The line says pain, illness and one sore spot too.** They change later days, so they can't be out of sight.
- **The second tap of a double tap does nothing:** one in the same spot within 0.35 seconds. Each answer is where the last question's was, and after the last one the workout moves up under the finger.
- **Half a check-in is dropped at midnight,** and a tap in the first minute after it opens the new day instead of answering for the old one. Before, it kept the app on yesterday. Now that the last answer saves by itself, it would have been saved to the wrong day.
- **The advice for pain or illness shows on a past day too.** The last answer saves at once, so there is no form left to show it first. A screen reader reads it out before anything else about the day.
- **The last answer changes only the answers,** and the watch sheet only what was changed in it. Both read the check-in again first, so neither undoes what another device saved.
- **A weight that was typed but not saved isn't logged by a check-in.** Only ticking its part does that, because a check-in doesn't mean that the lift was done.
- **A day eased after time away says so once.** With a check-in on it, the same words showed twice.
- ***Clear check-in*** is at the bottom of the box when the answers are being changed, away from *Cancel*. It asks first, because the watch numbers, the note and the session effort go too.

### A day asks only for what is safe to do on it

Decided 2026-12-28, in Phase 4's eighth pull request ([plan](plans/phase-4-today-other-days.md)). Our judgment, within the [screen map](specs/screen-map.md#other-kinds-of-day). The owner approved it on 2026-12-28.

- **On a practice or game day the main button stops at the session.** Finishing the warm-up opens nothing. *Start after-practice work* is a tap of its own, so Nordics and lifts are never opened before the practice by marking the warm-up done.
- **A ticked Nordic, Copenhagen or lift means the session is over,** and the warm-up is no longer offered. Ankles and arm care don't, because they can be done in the morning.
- **The button never offers a throwing drill on a practice day.** Near a tournament the plan still has one, but the advice there is not to add to practice.
- **Nothing asks an ill or hurt player for easy work.** On an Easy day after pain or illness, said in the check-in or under *What kept you away?*, there is no button, no *Mark all done* and no "both count". The line under the day's name says that rest comes first. An Easy practice, game or pickup has no button either, because the advice there is to walk through or stay home. With only a sore leg the button stays: the plan has already taken out what a sore leg can't do.
- **On any other Easy day, *Rest today* and *Start mobility* look the same,** and no ring points at either. Resting is remembered on that device for the day and changes nothing in the plan or the score.
- **Mobility that opens a day is its warm-up,** so the button starts with it. It isn't needed to finish the day unless it is all there is. PR 6 left it out because nothing on an Easy day should push, and the choice of resting now does that job.
- **A day is finished without optional recovery,** and the block counts only what was ticked. It moves to the top of the day.
- **The days just before a tournament can be finished,** because all their work is in the app. Practice, game and pickup days could not until [*Finish*](#a-finished-day-is-the-top-of-today-and-a-practice-ends-with-how-hard-it-was) (PR 14).
- **Later games at a tournament get their warm-up from what the day has left.** Easy runs stay easy runs, and with no warm-up left there is no advice to jog.
- **One notice at a time:** another easy week, a good day to test, a new version, season dates, barbells. Safety notes, time away and easy weeks are never in it.
- **A new version waits in that line** instead of a message that went after 20 seconds. It shows only on Today, and closing the app still loads it.
- **What is done shows no notes while it is closed,** only its dose and its weights.
- **A day marked off near a tournament is a day off,** with *Undo*, as on any other day.

### Today's main button never marks work that has to be pain-free first

Decided 2026-12-28, in Phase 4's seventh pull request ([plan](plans/phase-4-today-training-day.md)). Our judgment, within the [screen map](specs/screen-map.md#today). The owner approved it on 2026-12-28.

- **The button marks the open part done and opens the next,** until the session player exists (PR 12). Replaced: see [the player](#the-player-does-the-workout-one-page-at-a-time-and-todays-button-only-opens-it).
- **It opens gated work but never ticks it.** Replaced in part: [the player asks first](#the-player-does-the-workout-one-page-at-a-time-and-todays-button-only-opens-it). After an injury or a long break, ticking accelerations brings back jumps, hard cuts and all-out sprints. After a sore arm, easy throws bring back hard ones, also near a tournament or on the Light goal, where the day's own note is about something else. Their notes say to leave them unticked if anything hurts, and the player still does that. The note shows beside the work as well as at the top.
- **A tap in the half second after its words change does nothing,** so a double tap can't mark a part nobody saw. The same goes for the half second after the rest timer closes, because its *Stop* is in the same place.
- **It isn't on Easy, practice, game and rest days.** Replaced: see [the entry above](#a-day-asks-only-for-what-is-safe-to-do-on-it).
- **An exercise's order note shows unless every sentence in it is only about order or progress.** So a note nobody thought of shows, not hides.
- **Safety notes in a closed group start with the drill's name,** unless they are for every drill in it.
- **A weight that was changed but not saved is saved when its part is ticked,** and since PR 12 it is still there until then. It used to be lost.
- **Unticking a finished group offers an undo,** because one tap clears drills that may have been ticked one by one.
- **When to stop is in bold, before any other note.** On a throwing exercise it was the last of six lines.
- **Season dates and barbells are asked about at the end,** after the day itself. Replaced by [one notice at a time](#a-day-asks-only-for-what-is-safe-to-do-on-it).
- **The check-in is one line under the day's name,** above the notes. The form is unchanged until PR 9.
- **Day navigation is only in Plan.** **(Replaced: a day opens [as its own page](#plans-week-is-a-list-of-days-and-each-day-has-its-page).)** *Open this day* there shows a day on Today, and a tap on the Today tab goes back to today. (Until the check-in moved into its sheet, both asked before they dropped answers that weren't saved.)
- ***Mark all done* still ticks everything,** gated work included, as it did. It names what it does, and the notes are above it.
- **The day's minutes say "About".** They are an estimate from fixed times per exercise.
- **On the narrowest phones the disc is smaller,** so the longest titles keep their room.

### A day is drawn in parts, and its rows stay as they were

Decided 2026-12-28, in Phase 4's sixth pull request ([plan](plans/phase-4-grouped-parts.md)). Our judgment, within the [screen map](specs/screen-map.md#grouped-parts). Nothing on screen uses the parts until PR 7.

- **Only neighbors are grouped,** so the parts always hold the day's exercises in the day's own order. Nothing is planned, saved or scored by part.
- **An exercise belongs to a part by its slot,** so a swap stays where it was.
- **Nordics on a day without a practice are "Hamstrings and groin".** The screen map only had *After practice*.
- **Landings on a practice day are always part of *Before practice*,** even when limits took out the rest of that warm-up.
- **A practice day's lift has a *Warm-up after practice*,** so that the lift never looks like something to do first.
- **On an Easy day, joint mobility is a part of its own.** It opens the day, and the rest of Recovery closes it. The same goes for a training day with a sore spot, which may be left with nothing else. It stays optional, because nothing on an Easy day should push.
- **A Light practice has no *Before* and *After practice*.** The planner treats it as a pickup.

### Three tabs, and plain names everywhere

Decided 2026-12-27, in Phase 4's fifth pull request ([plan](plans/phase-4-three-tabs.md)). Our judgment, within the [screen map](specs/screen-map.md) the owner agreed to. The owner approved it on 2026-12-28.

- **Each old card moved whole.** The week and the month are in Plan, results in Progress, settings in *You*. Their own pull requests redesign them.
- ***You* is a list that shows each setting as it is now.** A row opens a page. The screen map has rows for a name, watch, theme and sounds, which come when there is something behind them.
- **The phone's Back closes a page, not the app.** It closes a sheet over that page first. Over a tab, the exercise sheet and the limits close with it as well. The other sheets there still close only from their buttons, until their own pull requests.
- **Each open page is one entry in the browser's history,** with no address of its own. After a reload the page opens again, so Back always does something.
- **The sync icon has four shapes,** so its color is never the only sign. A crossed-out cloud, for data on one device only, is quiet: using no account is fine. Since 2027-01-02 [the top of *You* says more](#an-account-from-the-start-and-a-streak-that-burns). Something the player has to do had a triangle, and since 2026-12-30 has a [circle with an exclamation mark](#instructions-stay-in-sight-and-explanations-are-a-tap-away).
- **Effort is reps left, not RPE.** It is the same scale: RPE counts reps left from 10. Carries and medicine-ball throws have no reps to stop short of, so theirs is "out of 10". The planner keeps its RPE labels.
- **When something lowers the effort, only the lower one shows.** Showing both let a player pick the harder one. The day's list used to leave it out after a low check-in.
- **"Deload" is "lighter week" and "taper" is "resting up".** Weeks that are light for another reason got other words, so one name means one thing. A *Lighter day* is still from a check-in, and the guide says how they differ.
- **Screens count exercises, not units.** A unit isn't an exercise, so where work was left out they say so with no number.
- **Week or Month is remembered on each phone,** and isn't synced.
- **On a page, *Back* stays in reach and messages show below it.** A message used to cover it for up to 8 seconds.
- **The day's date opens the date picker,** so the box that showed the date twice is gone.
- **The privacy page leads back to the page the player left.** It has no script, so the open tab remembers the page until then. Nothing is saved for later.
- **Signed out by itself shows the warning icon with no signal too,** because nothing uploads until the player signs in again.
- **A test and the screen check look for the old names,** from one list in `tests/old-names.mjs`.

### The real parts move, and one switch stops them all

Decided 2026-12-27, in Phase 4's fourth pull request ([plan](plans/phase-4-motion-and-haptics.md)). Our judgment. The owner approved it on 2026-12-27.

- **No View Transitions and no library.** The owner's preference was "View Transitions and CSS first". A view transition covers the page with a picture and blocks taps until it ends, and quick ticks are the app's most common taps. The browser's Web Animations and CSS move the real parts instead, so a tap always lands.
- **Every duration is a token, and reduce-motion sets them all to 0.** `js/ui/motion.js` reads the same tokens as the CSS. A test fails if any other file animates.
- **Finishing today's training shows a teal block with the number done,** and a disc flies across it once, for the tap that finished it. It stays all day.
- **After pain, illness or a sore spot it is one plain line, "Day done."** Since PR 14 it says what was done, such as "You did 5 exercises." (An answer counted before it was saved, until the check-in moved into its sheet, which covers the workout.) The same goes for easing back after time away, and for the day an injury limit is set or raised.
- **A Lighter or Easy day for tiredness still gets the block,** and so does a player with an older limit. They followed the plan, and leaving it out would reward skipping the check-in.
- **Practice and game days got neither until *Finish* existed** (PR 14). The app can't know whether the game has been played. *Mark all done* says "All ticked." there, not "Nice work — day complete".
- **The next exercise's box has a teal edge,** on today's training only, and never on Recovery, which is optional.
- **iPhones get their tick from an invisible on/off switch over the button.** It works in Safari's code but Apple doesn't promise it. If it stops a swipe from scrolling on a real iPhone, it comes off the tick boxes.
- **The vibration setting stays on the phone it was set on.** Another phone may feel different or have none.

### One design system, checked by script

Decided 2026-12-27, in Phase 4's third pull request ([plan](plans/phase-4-design-system.md)). Our judgment, within the look the owner chose. The owner approved [the colors, type and icons](design/approved/), and gave [three points](specs/screen-map.md#owner-feedback-to-address) for later pull requests.

- **Every color, text size, corner and duration is in `css/tokens.css`,** for the dark and light themes. A test fails on one anywhere else.
- **Text is Instrument Sans, and titles and numbers are Big Shoulders,** as in direction A. The smallest text is 13 px.
- **Teal means "do this", "chosen" or "done".** Green and blue did part of that before, and both are pillar colors.
- **Safety notes are full-strength white with a triangle,** not orange or blue. (Since 2026-12-30 [nothing else has the triangle](#instructions-stay-in-sight-and-explanations-are-a-tap-away).) Orange means Strength. White is also the easiest to read in the sun.
- **One function draws a pillar color, and it always adds the icon and the name.** A pillar color is never a background or a tint, because two pale tints look the same.
- **The pillar shades were searched for by computer,** for contrast and for color-blind sight. Prevention and Orange went from 8 to 13 apart, and Skill and Blue from 4 to 14 (CIEDE2000). Red and Orange went from 16 to 11, now the closest pair.
- **How hard a game is shows as bars, not as a color.** Green, blue, orange and red already mean pillars.
- **Recovery's icon is a leaf.** The stretching figure we had picked looked like Speed's runner at 16 px.
- **A chosen answer has a teal outline.** A teal fill is only for the button to press next, and for a ticked box.
- **Icons are Tabler's, copied into the project as code** with our own disc for Skill. The package holds thousands more than we need.
- **Pillar names changed everywhere at once in PR 5.** The owner wants the real ones, such as Speed instead of Red. This replaced our plan to change them screen by screen.

### Logos live in one folder, and the page is the brand's near-black

Decided 2026-12-27, in Phase 4's second pull request ([plan](plans/phase-4-brand-files.md)). The owner approved [how it looks](design/approved/).

- **Every logo and icon is in [`brand/`](../brand/README.md), named by where it goes.** Replacing a file changes the app with no code. The app sets only a logo's height, so a new one can have any proportions.
- **On phones the header shows the mark alone,** as the brand brief says. Wide screens and the privacy page show the mark beside the wordmark. "Ultimate Training" is gone from the header.
- **The page background changed with the theme color,** to `#0B0F10`, ahead of the other colors in PR 3. Changing only the theme color would have left a band under the phone's status bar.
- **Two faults in the concept files were fixed, and nothing was redrawn:** the B sat 7% left of the middle in the app icon, and the wordmark's last E was cut off at the right.
- **The browser-tab icon has a wider cut** than the mark, so it doesn't close up at 16 px.

### Previews of a pull request never sync

Decided 2026-12-27, for Phase 4's sign-offs ([plan](plans/phase-4-preview-links.md)). A pull request with the label `sign-off` gets its own web address on the same Firebase project, and Firebase offers its settings there too.

- **The app syncs only at the two live addresses.** This replaces "off on localhost". A new address for the app has to be added to `HOSTING_ADDRESSES` in `js/storage/sync.js`.
- **Google sign-in is never switched on for a preview,** as a second lock. The ready-made GitHub action switches it on, so the workflow runs Firebase's own tool.
- **The deploy key is now used before a merge,** but only for branches in this repository, and only with the label. The pull request's build script isn't handed it. That guards against accidents, not against someone who can push here.

### Screens are briefed, measured and judged the same way

Decided 2026-12-27, from [research the owner asked for](research/ui-craft.md). Which tools to use is our judgment.

- **One skill briefs every screen,** and each approved screen becomes the picture the next one matches.
- **A design critic runs once** on each sign-off pull request. It sees only pictures and the brief, on a cheaper model, because usage is limited.
- **Accessibility is checked by a script,** not a subagent.
- **No design plugins.** Anthropic's frontend-design skill looks for a new look each time; the useful rules are in ours.
- **A pillar color always comes with an icon or label** (owner). Color-blind players can't tell Prevention from Orange, or Skill from Blue.

### The new design is dark, calm and built around one next action

Decided by the owner on 2026-12-27, after an interview and [three mockups](design/today/). The full list is in the [owner preferences](owner-preferences.md#phase-4).

- **Today follows direction A,** where the flight path of a disc runs through the day's parts. Direction B's full-teal color and giant numerals are kept for finishing a day and growing a streak.
- **Three tabs:** Today, Plan and Progress. Settings, the exercise library and the guide sit behind the avatar.
- **A session player** shows one exercise at a time.
- **The logo is a slanted B cut by a flight path** (concept B3), with a matching wordmark. A designer may draw the final version from the [brand brief](brand-brief.md). No mascot: it could clash with a team's own.
- **Haptics are used where they work.** This replaces "v1.0 has none", because an iPhone can still tick on a real tap.
- **Sign-off pull requests wait for the owner.** The checks can't judge how something looks.

### The streak counts weeks, and the score covers four

The owner chose both on 2026-12-27. The numbers are our judgment (tier C).

- **Weeks, not days:** one missed session doesn't wipe out months, so there is less pressure to train when you shouldn't.
- **A week is on plan** at 75% of the work it still expected, or with no more than one training day missed and at least one done. The second part is for Light and Regular plans, where one missed session is a large share of the week.
- **A week with nothing expected holds the streak:** illness, time away or a tournament neither grows nor breaks it.
- **The app never warns that a streak is at risk.** That would push a tired or hurt player to train.
- **The score counts the same work a trained week does,** so it moves with the player's stage. Conditioning, throwing and arm care don't count toward it, though other Prevention on those days does.

### Players choose a training goal

Decided by the owner on 2026-12-25, with the safety answers below on 2026-12-26. Built in [PR 26](plans/pr-26.md).

- **Three goals:** Competitive (today's full plan), Regular (fewer extra sessions) and Light (low-time, to stay healthy and play).
- **This replaces the decision to leave plans by experience level out of v1.0.** [vision.md](vision.md) listed them as out of scope, and now has training goals as a must-have.
- **The goal changes how much is planned, never which exercises a player is ready for.** Everyone still starts in Foundation, earns stages the same way and does the eight beginner lifting sessions. Nobody can skip ahead by saying they have experience.
- **Every goal keeps the prevention core,** and at least one strength session and one speed session a week.
- **Light has two lifts a week off-season.** Decided by the owner on 2026-12-26. The research gives beginners 2–3, and one a week is only known to hold strength.
- **Every goal unlocks stages after the same number of trained weeks,** and with the same landing sessions, jump days and landing checks. Decided by the owner on 2026-12-26.
- **Moving up a goal is gradual:** it starts on a Monday and adds sessions over a few weeks, and never starts during a taper, a return from time away or a week already under way. Decided by the owner on 2026-12-26.
- **Trained weeks, streaks and the training score are judged against the chosen plan,** so a player on a Light plan is never treated as missing work.
- **Build and Advanced ask for finished lifts as well as weeks:** 12 and 24, the same for every goal. Eight weeks with one lift hold 8, not 16, and those stages lead to harder jumps. Decided by the owner on 2026-12-26.

Settled in PR 26 from the [owner's preferences](owner-preferences.md):

- **A step up also waits** for deloads, illness, pain, runs of low check-ins, untrained weeks, and an injury limit's first four weeks. Waiting costs a week. Adding work at the wrong time can cost a season.
- **Moving down has no steps,** and starts on the next Monday.
- **Light has two lifts in pre-season too,** as Regular does.
- **Players who never chose stay on Competitive.** Setup will give Regular to a new player who skips the question.
- **RPE 8–9 needs 12 barbell sessions once a goal is chosen.** Nobody else's lifting changes.
- **Given up:** Light and Regular have at least two landing days, where Competitive has a third after four weeks.

### Build-order pull requests are built and merged without waiting for the owner

Decided 2026-12-24. The steps are in [CLAUDE.md](../CLAUDE.md#build-routine), what the owner wants is in [owner-preferences.md](owner-preferences.md), and the reviewer's checklist is [REVIEW.md](REVIEW.md).

- **The owner is asked only** when a choice changes what a player is told to do for safety, changes the vision, or needs their accounts or money.
- **Pull requests merge themselves once their tests pass,** and merging deploys. The exceptions are a change to `firestore.rules`, a step the owner must do, and an open safety question.
- **An Easy day's only lift may still move to a later day.** The owner kept this as the one exception to the rule that nothing a low check-in removes comes back.
- **Branches don't have to be up to date with `main` to merge,** because a waiting pull request could otherwise wait forever. The tests run again on `main` before anything is published.
- **PR 10 was the first to use the routine.** It merged itself, and that started the deploy.

### A week's targets are what it can hold, and missed sessions count for three weeks

PR 25 of the [change plan](research/change-plan.md#build-order), built: the last counting bugs, with the reasons in [the plan](plans/pr-25.md). The rules are in [training-principles.md](training-principles.md#missed-sessions). Every known issue left is for Phase 3.

- **Pre-season targets stop at one full speed day and two full conditioning days.** ×1.15 asked for a unit more of each than any week holds. The week always said 2 units were trimmed, and the cut for missed sessions came off those 2.
- **The multipliers and the cuts keep their sizes.** Two or three missed sessions still change few weeks, because small cuts round away. The report has nothing on how much to cut, so the week now says what came off instead of cutting more. Off-season Orange ×1.2 stays because 4 missed sessions already take a unit off it.
- **A week counts the sessions missed in it and in the two weeks before it.** The audit asked for this week and next. But counting back 14 days from today let an old one drop out midweek, and the week grew: sprints that an Easy check-in had taken out came back the next day.
- **A week has two conditioning days at most, counting any already started.** Before, work that didn't fit could become a third once the first was done.
- **What a low check-in took out is saved with the old, higher count,** so a device on the previous version doesn't plan it again. What the week was asking for is saved too, and the week can't ask for more of that kind afterwards.
- **Weeks are counted in days.** In New Zealand's summer time, days not yet started move one step along the conditioning and skill rotation, once.

### Some Advanced weeks have two short speed days

PR 24 of the [change plan](research/change-plan.md#17-second-speed-day), built: change 17. The rules are in [training-principles.md](training-principles.md#two-short-speed-days), and the reasons in [the plan](plans/pr-24.md). Decided from [owner-preferences.md](owner-preferences.md), taking the safer option each time:

- **The same work is split, and none is added.** Nobody counts the fast runs at practice, and 7–8 a week can already tire hamstrings.
- **Not in pre-season.** Repeat sprints need the same clear days, and three hard sprint days are more than the evidence covers.
- **The second day never costs anything else.** The first design always put it the day after a lift, so the two days are now chosen together with the lifts and the rest day, or the week keeps one. If a game or practice added later in the week takes that room, the second half is dropped and nothing replaces it.
- **Few weeks with a hard practice have room.** The change plan allows one hard day, but that day, the days either side of it and two lifts rarely leave two clear days.
- **All the jumps and stops are on the first day,** so the second has no jumps from the speed exercises.
- **A later half has accelerations only after a sore spot in the leg, pain or illness,** the same order as elsewhere in the app.
- **In-season, point-length repeats give way** to the bike or tempo when they would fall next to either day.
- **A low check-in writes down which speed day it cut short,** at every stage. Before, a practice added the day after a Lighter speed day brought the whole session back later in the week.
- **On the previous version** a short speed day shows full sets, so twice the sprints, until that device updates. Exercises, ticks and scores are the same.

### Repeat sprints get their own day or are skipped, and shuttles go

PR 23 of the [change plan](research/change-plan.md#16-repeat-sprints), built: change 16. The rules are in [training-principles.md](training-principles.md#repeat-sprints), and the reasons in [the plan](plans/pr-23.md). Decided from [owner-preferences.md](owner-preferences.md), taking the safer option each time:

- **Shuttles are planned for nobody,** Advanced included, and no menu offers them. The change plan had put them in Build. Old days still show them.
- **Many schedules never get repeat sprints.** With one practice they fit only some weekdays, and with practice on Tuesday and Thursday never. The change plan accepts that. The Athlete tab, guide and README say so.
- **They usually follow a lift day.** Requiring a day of rest first would have left almost no weeks with them, so only Nordics keep off the day before.
- **Speed day doesn't move to make room.** Moving it would have changed every pre-season plan, and PR 24 places a second one.
- **Advanced keeps point-length repeats in-season,** without the shuttle version and only 48 hours from speed days and hard days. They now count as sprints for limits and low check-ins, and no longer come back after a sore spot took them out.
- **In a week with repeat sprints, Build usually has one jump day** instead of two, often with landing drills on another day. 7 of the 9 such weeks we compared did.
- **"This hurts" on repeat sprints or point-length repeats takes out every top-speed sprint.** Someone who said it before this change loses flying sprints and 5-10-5s too, until they bring it back.
- **A low check-in writes down that it took them out,** so changing another day can't bring them back there. Correcting the check-in does.
- **On the previous version** a day with repeat sprints shows their old name and dose, *10x20m, 20s rest*, until that device updates. Ticks and scores are the same.

### Deloads halve the sets and keep every exercise

PR 22 of the [change plan](research/change-plan.md#15-deloads), built: change 15, option A. The rules are in [training-principles.md](training-principles.md#deloads), and the reasons in [the plan](plans/pr-22.md). Decided from [owner-preferences.md](owner-preferences.md), taking the safer choice where the change plan left one open:

- **Players on the first lifts get deloads after 8 trained weeks.** The change plan says only "once a player is on the wave", but then someone who never wants barbells would have lost theirs for good.
- **Conditioning is halved too.** The change plan names lifts, sprints and jumps.
- **A deload that has started stays one until Sunday.** The review found that adding a tournament on Wednesday would have brought full training back on Thursday. Each one is written down in the settings.
- **None within three weeks of another one, of easing back, of a main event or of post-season weeks.** Easing back after five weeks away would have gone 50%, 70%, 80%, then 50% again.
- **A main event's taper takes its place** if it starts that week or the next, so there aren't three light weeks in a row before the biggest event.
- **The short runs that check for pain after an injury are never cut.** One 10 m run would have cleared a player for hard work.
- **Off-season Orange ×1.2 and pre-season Red ×1.15 stay.** The audit said they change nothing, and that is true of a normal week. Compared over 256 weeks, taking them out cost Advanced about 5% of its off-season lifts, all in crowded weeks. [PR 25](#a-weeks-targets-are-what-it-can-hold-and-missed-sessions-count-for-three-weeks) stopped pre-season's from absorbing the cut for missed sessions.
- **The previous version shows deload days at full sets.** It doesn't know the new mark. It has the same exercises and scores.

### Barbell lifts stay the same all season

PR 21 of the [change plan](research/change-plan.md#12-in-season-lifting), built: change 12, option A. The rules are in [training-principles.md](training-principles.md#lifting-in-season), and the reasons in [the plan](plans/pr-21.md). Decided from [owner-preferences.md](owner-preferences.md), taking the safer choice where the change plan left one open:

- **Advanced gets the same four lifts as Build,** with no jumps, core lifts or carries. The change plan's one squat, hinge, push and pull applies to everyone on barbells.
- **Advanced's first week with them is at RPE 6–7,** and so is the first week back on its own lifts. The review found that an event added on a Monday would have brought new lifts at RPE 7–8 five days before it, and that the jump pairs could have come back at RPE 8–9.
- **"This hurts" takes out the whole kind for everyone in Advanced now,** and after a lift-and-jump pair too. Before, a player in Advanced since before the steps who skipped the front squat was offered the back squat.
- **The lift-and-jump pairs count their own two weeks.** The second review found that a return after a season holds them back, so they would still have come back at RPE 8–9.
- **Goblet squats, dumbbell deadlifts, push-ups or rows take over in Advanced's own plan** when a limit leaves none of a kind. Before, the kind disappeared.
- **A tournament week has a tournament day or one of the 3 days before one,** whatever taper the event has. A week with only recovery days can have a second lift.
- **A missed lift isn't made up,** in a tournament week or any other. This isn't new.
- **A session already started keeps its lifts** when the season starts that week.
- **Nothing new is saved.** The previous version shows Advanced's finished days as they were, and plans the rest its own way.

### Main events get a taper that shrinks

PR 20 of the [change plan](research/change-plan.md#11-the-taper), built: change 11, option B. The rules are in [training-principles.md](training-principles.md#tapers), and the reasons in [the plan](plans/pr-20.md). Decided from [owner-preferences.md](owner-preferences.md), taking the safer choice where the change plan left one open:

- **A third main event, or one within five weeks, is refused** with a message that names the other one. A warning alone would be easy to tap past.
- **Only someone who has sprinted lately gets the sharpening sprints.** Otherwise a tournament would bring the first sprint in weeks.
- **They stay off a practice and the day before one,** so some tapers have none.
- **No lift within 48 hours of any event,** even with a taper of 0 days, and on days already started or locked unless it is ticked.
- **6 × 20 m waits for 4 trained weeks,** as those runs do everywhere else.
- **Prevention work stays at full size** more than 3 days out.
- **The last three days are saved as the event's taper, and the longer part beside it** (`main`, `taperDays`). The previous version shows a normal 3-day taper and gives every day the same score.
- **An older event with a taper over 3 days** gets half-size training on the earlier days instead of nothing. Those days still don't count as missed, because the previous version doesn't count them.

### Two easy weeks follow a season, then a return

PR 19 of the [change plan](research/change-plan.md#18-post-season), built: change 18, option A. The rules are in [training-principles.md](training-principles.md#post-season-weeks), and the reasons in [the plan](plans/pr-19.md). Decided from [owner-preferences.md](owner-preferences.md), taking the safer choice where the change plan left one open:

- **One short Nordic and Copenhagen session a week stays.** Change 18 doesn't list it, but the report wants prevention work all year.
- **Four easy weeks lead to the four-week return.** Change 18 says two to three weeks, but change 5 gives four to anyone who has gone four weeks without sprints.
- **The return comes even to a player who did every easy session, or says *I kept training*.** None of them had a sprint or a jump.
- **A tournament less than four weeks after a season is treated like a close season:** one easy week, one at half the sets, then in-season amounts.
- **An easy week stays easy until Sunday,** even if the player sets a phase by hand. Everything else is harder, so this is the one phase set by hand that waits.
- **Easy weeks are written down as they happen** (`postWeeks`). Otherwise removing an old season would cancel its return, and weeks from before this version would cause one.
- **Post-season can't be set by hand.** It would never end, and the previous version can't open it.
- **A season entered with the wrong end date gives an easy week that can't be undone before Monday.** The preview shows it before saving.
- **On the previous version** these weeks have in-season amounts and no return, as before. The settings and finished days open there.

### Season dates decide the phase, and events refine them

PR 18 of the [change plan](research/change-plan.md#13-defining-the-season), built: change 13, option B. The rules are in [training-principles.md](training-principles.md#which-phase-a-week-is-in), and the reasons in [the plan](plans/pr-18.md). Decided from [owner-preferences.md](owner-preferences.md), taking the safer choice where the change plan left one open:

- **Two weeks at in-season amounts after each season.** Otherwise the week after nationals would have the most strength work of the year. Replaced in PR 19 by [easy weeks](#two-easy-weeks-follow-a-season-then-a-return), which also come between close seasons.
- **Weeks around an event outside a season stay light,** though it doesn't change the season. The review found that a player who lists next spring's season would otherwise get two lifts in the week of a fall tournament, where they had one.
- **Once the last season is over, events decide again,** so last year's dates can't hide this year's tournaments. The app asks for the next season then.
- **The app never starts a harder phase midweek.** That covers new dates, going back to Auto, and the week this version arrives. Only a phase the player picks by hand starts at once, except in a post-season week (PR 19). The review found that tapping Auto still added a lift on the same Friday.
- **A phase set by hand is kept unless the player chooses the dates.**
- **All calendar events count,** not only tournaments, as before.
- **If two offline devices each add a season, the later save wins.** The list shows which is missing.
- **A season can be removed and added again, not edited.** The setup screens in Phase 4 can do better.
- **On the previous version** the dates are kept but ignored, so days not started can differ between two devices until both update.

### Beginners lift dumbbells first, and choose when to start barbells

PR 17 of the [change plan](research/change-plan.md#14-beginner-lifting), built: change 14, option B. The rules are in [training-principles.md](training-principles.md#the-lifting-steps), and the reasons in [the plan](plans/pr-17.md). Decided from [owner-preferences.md](owner-preferences.md), taking the safer option each time:

- **Four lifts a session instead of six.** Core lifts, med-ball throws and carries wait for Advanced.
- **The same two sessions every week.** Lifts used to change with each wave.
- **The trap bar is a first lift,** because section 4 calls it a good choice for learning. *No barbells where I train* swaps it for dumbbells.
- **Barbells don't start beside a tournament, under a leg limit or while easing back,** even after a yes. The week a leg limit is cleared stays on the first lifts too.
- **3 sets with barbells,** in the wave too, where Advanced has 4.
- **RPE 8–9 needs a finished wave as well as 8 weeks.** Weeks alone would have let tournaments skip the wave at RPE 8.
- **"This hurts" on a barbell lift takes out every barbell lift of its kind.** The review found that a sore back from Romanian deadlifts would have been given the trap bar. That still holds once the player reaches Advanced. PR 21 did the same for players already there.
- **Advanced's lifts wait for the steps,** for players who unlock it from now on. Those already in it keep their plan exactly, and keep barbells if they go back a stage.
- **Overhead pressing is new for beginners, and stays on a day with one sore spot in the shoulder,** like all upper-body lifts there. For the clinician who reads the check-in wording.
- **On the previous version** a started day's new lifts say "Exercise no longer in the bank", days not started have the old six lifts, and editing limits drops a "This hurts" on a new lift. A player who has never answered the question and unlocks Advanced there skips the steps.

### Build opens one kind of work at a time, and the override stops there

PR 16 of the [change plan](research/change-plan.md#the-middle-stage), built: the middle stage, option B. The rules are in [training-principles.md](training-principles.md#the-build-stage), and the reasons in [the plan](plans/pr-16.md). Decided from [owner-preferences.md](owner-preferences.md), taking the safer option each time:

- **Advanced needs 8 of its 16 weeks in Build.** Otherwise a landing check at week 15 would lead from small hops to depth jumps in a week.
- **Advanced also needs four days with one-leg jumps in six weeks.** The review found that a player with three hard sessions a week could spend 8 weeks in Build without a single jump and then get depth jumps. That player now has to skip about four practices in six weeks, or stay in Build. **For the owner to know:** the vision is to plan around practices, so this is a trade for safety.
- **The override skips the weeks, not the landing check,** and nothing new starts before four landing sessions.
- **Players whom the old override put in Advanced move to Build,** unless they now meet the gate. They are told, and their weeks count.
- **At most one kind of work is new in any week,** and again after six weeks without it. Weeks alone would have started three at once after a run of tournaments.
- **(Replaced by PR 23)** **Repeat sprints and shuttles stay in Advanced until PR 23,** though the change plan puts them last in Build. Three shuttle ladders have about 21 turns when tired, and the repeat sprints rest too little.
- **Jump-timing reps moved from Foundation to Advanced.** They are approach jumps with no set dose. Build has a dosed version.
- **Jumps wait until easing back is completely over,** not only until hard work returns. The easier rule would have put them beside the return's own landing drills.
- **Jumps shrink to 50 contacts in week 4 of the strength wave,** like the rest of that week.
- **Skipping *Top-speed sprinting* takes out full-speed cuts and 5-10-5s,** in Advanced too, and the moderate cuts come back. Before, 5-10-5s stayed.
- **"This hurts" on a landing drill takes out every hard jump,** and on one top-speed sprint or Build jump all of its kind. An acceleration that hurts takes out full-speed cuts and turns too. In Advanced the plain lift then replaces a lift-and-jump pair. A jumping limit used to take the squat or hinge out with it.
- **Going back a stage also clears started and locked days** of harder work that isn't ticked. The stored day changes too, and what stands in has a slot of its own (`:stage`), so ticking it never counts as the harder exercise. This fixed a known issue: a swap saved in Advanced no longer comes back in Foundation.
- **Foundation gets more layouts and box-outs,** about one more of each every ten weeks, because jump-timing reps' turns go to the drills beside them. It has fewer hard jumps for the disc in all.
- **Advanced now has two landing drills,** and its cuts are at full speed.
- **Jumps don't count toward a trained week, and nothing about them is saved in a day's score,** so devices on two versions agree.
- **On the previous version** a player in Build is in Foundation, and a started day's jumps say "Exercise no longer in the bank". Its check-in, limits and hard days don't take those jumps off a day already started. It still has the old override, which this version undoes when it next opens.

### Clean landings and trained weeks unlock Advanced, and the tests unlock nothing

PR 15 of the [change plan](research/change-plan.md#20-tests-and-the-gate), built: the rest of change 20, option B for both choices. The rules are in [training-principles.md](training-principles.md#the-gates-to-build-and-advanced), and the reasons in [the plan](plans/pr-15.md). Decided from [owner-preferences.md](owner-preferences.md), taking the safer option each time:

- **The box drills are an exception to "no drops for beginners".** The change plan asks for them before Advanced. They open only after 16 weeks, 12 landing sessions and five clean drills. The app says to measure the box, and that a bench is usually too high.
- **An unclean check takes jumps, layouts and jump catches out in Advanced too,** and gives Advanced the landing block until a check is clean. Nobody loses the tier.
- **One-leg landings return after two weeks and two landing sessions,** not two weeks alone.
- **Advanced starts the day after the check.** The day's workout stays put, and a mistake can still be corrected.
- **The form closes** next to a hard day, with any limit on the legs, and in the week before a tournament. A player who never has a clear day is told to skip a practice. A lasting mild limit on the legs keeps a player in Foundation.
- **Judging your own video is accepted,** so that a player with no partner isn't stuck. The app says someone else is better.
- **Trained weeks are counted separately for each thing that grows,** so a knee limit doesn't keep a player on short throws. Skipping sprints or landings holds back that work and the gate.
- **Weeks finished since PR 10 are judged again by the new conditions.** Older ones keep the 80% rule.
- **An old landing check doesn't count for the gate:** the player judged it alone, on three points.
- **A day's saved score is unchanged,** so devices on two versions don't overwrite each other. The previous version can read the new results, and never unlocks Advanced from them.
- **Known gap:** a player with a sprint limit still gets gate credit for a week with a tournament or four practices, because the app can't tell why no sprints were planned. The landing check stays closed under that limit.

### One hard throwing day a week, and arm care twice

PR 14 of the [change plan](research/change-plan.md#9-arm-care-and-hard-throwing), built: change 9, option A. The rules are in [training-principles.md](training-principles.md#throwing-and-arm-care), and the reasons in [the plan](plans/pr-14.md). Decided from [owner-preferences.md](owner-preferences.md), taking the safer option each time:

- **An arm problem holds hard throwing back by itself.** Before the plan review, ticking accelerations would have released it, whatever the injury. It now waits for ticked throwing days. The date a limit on the arm was eased or cleared is in the settings (`armBackOn`), which the previous version keeps and ignores.
- **"I was injured" doesn't say where,** so it holds throwing back too. For a leg injury that costs a few easier throwing days.
- ***Pushing* and *Pulling & grip* limits take out hard throwing,** because there is no shoulder area. Whether to add one is for the clinician's review, with two more questions: whether upper-body lifts should stay on a day with a sore spot there, and whether arm care and easy throwing should stop after arm pain. For now they carry on unless a limit is set, and each card says to stop if it hurts.
- **The easier drill for a sore or tired arm is Easy Throwing,** not break-mark or off-hand throws. Those are easier but have more throws.
- **Break-mark throws build up too.** The change plan's table leaves them out, but a new player would have had 80.
- **Arm care doesn't count toward a trained week.** It is unproven. The previous version also couldn't count it, and two devices that disagree on a score would keep overwriting each other.
- **Hard throwing has a slot of its own (`:hard`),** so once ticked it is the week's turn even if the day is planned again.
- **A stored plan keeps its throwing step** (`throwStep`). A finished day without one shows the full doses, as it did.
- **On the previous version,** a started day's arm care says "Exercise no longer in the bank". Nothing is overwritten in a loop.

### Hard work stays off the days next to a hard day

PR 13 of the [change plan](research/change-plan.md#10-hard-work-next-to-hard-days), built: change 10, option B. The rules are in [training-principles.md](training-principles.md#next-to-a-hard-day), and the reasons in [the plan](plans/pr-13.md). Decided from [owner-preferences.md](owner-preferences.md), taking the safer option each time:

- **Hard drills are left out the day after too,** and on the hard day itself. Option B names only the day before.
- **Four drills count as hard although their limit tags are lighter:** cone reads, ladder exits, box-outs and throw-and-chase all end in a sprint or a jump. That leaves one easy drill of each kind, so these days vary less.
- **Speed on a pickup day is at most 2 units,** in every week. More of it lands there now that the day after a hard day is avoided, and the pickup is running too. In weeks with several pickups this can also move lifts, and some in-season weeks have one shorter lift.
- **Speed is never split.** (Replaced for some Advanced weeks: see [two short speed days](#some-advanced-weeks-have-two-short-speed-days).) With 1 unit on the day after a hard day, the rest would otherwise have come back as a second speed day.
- **Speed that a new game takes off a started day moves to a clearer day.** Speed that a low check-in took never does.
- **A stand-in has a slot of its own,** like the check-in's, so a tick stays with its drill.
- **On the previous version, a started day still shows the hard work.** Nothing is overwritten in a loop.

### A player who has been away is asked why, then eased back

PR 12 of the [change plan](research/change-plan.md#5-coming-back-after-time-away), built: change 5, option C. The rules are in [training-principles.md](training-principles.md#coming-back), and the reasons in [the plan](plans/pr-12.md). Decided from [owner-preferences.md](owner-preferences.md), taking the safer option each time:

- **One question with five answers.** The change plan asks players who kept training a second one. Both of its answers are in the first list.
- **Practices nobody ticked can't end two weeks away,** because a repeating schedule goes on while its player is ill.
- **An "I'm ill" check-in brings an Easy and a Lighter day,** even if the player feels fine the next morning. The change plan says this about fever, and the app can't tell a fever from a cold.
- **Hard work waits for one acceleration session after pain, injury, clearing a limit on the legs or two weeks away.** PR 11 did this for flying 10s only, so an Advanced player could sprint flat out the day a limit was cleared. The wait has no time limit, so weeks with no room for speed work get three short accelerations after a warm-up.
- **A check-in and easing back don't multiply.** The lower one holds. The trim after missed sessions stays on top, up to 15% less.
- **"I kept training" lasts 14 days without a tick.** It doesn't stop the wave from restarting.
- **It is applied on top of the week, like a check-in,** so answering changes the day at once. A finished day keeps its share in its plan (`back`), and answers are in the settings (`timeAway`). Day scores gain no field, for the reason below.
- **All the check-ins, ticks and game settings kept (400 days) load at startup.** Otherwise a hold from an old check-in would depend on which weeks had been looked at.
- **After an "I'm ill" answer, a player who ticks nothing stays on Easy** until they tick something or change the answer. Guessing that they went to practice would treat silence as healthy.
- **A device on the previous version shows the full day** until it updates. Nothing is overwritten in a loop.
- **A clinician should check the injury and illness rules before v1.0.**

### Relaxed flying 10s wait for fresh legs and recent accelerations

PR 11 of the [change plan](research/change-plan.md#4-building-up-to-top-speed), built: the rest of change 4. The rules are in [training-principles.md](training-principles.md#placing-the-week), and the reasons in [the plan](plans/pr-11.md). The change plan asked only for 4 trained weeks and 4 acceleration sessions. The rest was decided from [owner-preferences.md](owner-preferences.md), taking the safer option each time:

- **None the day after a hard session.** PR 13 later applied that to all hard work. A player with three hard sessions a week therefore never gets them.
- **Accelerations come back first** after a break, five quiet days, pain, illness, a sore spot in the leg or clearing a limit on sprints. Clearing one saves its date in the settings (`sprintsBackOn`), which the previous version keeps and ignores. PR 12 added easing back on top, and that date now covers every limit on the legs.
- **They grow with the sessions done, not with trained weeks.** Skipping them never makes them longer.
- **They can't start within five days before a tournament.** The change plan's week would have meant never for players with two practices a week and a tournament every second weekend.
- **They add no units,** so they never push out a lift, conditioning or Nordics. A speed day gets 5–15 minutes longer.
- **They are never offered as a swap,** so nobody can bring them forward.
- **Any *Deadlifts & hamstrings* limit takes them out,** because a player with a sore hamstring may pick only that. The other sprints stay under it for now: whether they should too is open, for all of them together (Phase 3).
- **Sessions are counted from saved plans and ticks.** The live version compares every field of a day's score and rewrites it if there is an extra one, so a new field there would make two devices on different versions overwrite each other without end.
- **On the previous version, such a day shows "Exercise no longer in the bank" for that row.** Nothing is rewritten.
- **Tempo runs are under 70%,** as decided in PR 2.

### A trained week counts lifts, speed and Prevention

PR 10 of the [change plan](research/change-plan.md#20-tests-and-the-gate), built: the counting parts of changes 20 and 21. The rules are in [training-principles.md](training-principles.md#trained-weeks), and the measurements in [the plan](plans/pr-10.md). These were decided from [owner-preferences.md](owner-preferences.md), taking the safer option each time:

- **Half of the lifts, speed and Prevention each, as well as 75% of them together.** The change plan had only the 75%. Measured, that passed a player who skipped every sprint in 60 of 60 weeks, and every lift in 42.
- **Two days, with a lift or speed exercise.** A week that owes nothing can't count. So a tournament week with one training day doesn't count, even done in full.
- **A practice's warm-up counts only when ticked,** including what the team's warm-up covers. The card says so.
- **A lift logged by hand moves the wave on, but not the four sessions before Foundation's lifts step up.** We don't know what was lifted.
- **A day marked off still owes nothing,** even the week's only speed day. The app can't tell a skipped day from a sick one.
- **Only finished weeks count.** Before, week 16 could unlock Advanced on its Tuesday.
- **Finished days store the trained weeks their doses came from,** so a changed verdict never changes the sprint distance or landings they showed.
- **Past verdicts don't change.** A week with any day scored before this shipped keeps the 80% rule, and its sessions aren't counted.
- **A day's saved score keeps the values the version before would write, with new fields beside them.** That version rewrites a score that differs from its own, so two signed-in devices on different versions would overwrite each other without end. Tournament windows are applied when a score is read instead. Any later change to scoring should do the same.
- **Left for later:** a lift logged on a day without planned lifts doesn't count for the wave. [PR 15](#clean-landings-and-trained-weeks-unlock-advanced-and-the-tests-unlock-nothing) fixed the other three: Nordic sets that rose for someone who skipped them, weeks that counted while a limit removed sprints or jumps, and weeks judged on only a few days.

### Practices and games start with a warm-up, and Nordics follow practice

PR 9 of the [change plan](research/change-plan.md#1-prevention-warm-up-on-practice-days), built: change 1, option B. The rules are in [training-principles.md](training-principles.md#placing-the-week). The plan left these open:

- **Calendar events are games.** Since [Phase 3](#one-control-says-what-kind-of-day-it-is), so is a day the player sets as a game.
- **Nordics go on practice days first, then lift days.** Between two practices, the one with more clear days after it wins, and one the evening before sprints loses. That last part is our judgement.
- **Landing drills go on the speed day first, then practices, then other field days.** They follow balance and come before the cuts. Practices close to a tournament have none.
- **In-season, Nordics are twice a week, or once with two or more Medium-or-harder practices, games or tournament days.** They were once a week. The report says one is enough in a busy week; the cut-off of two is ours.
- **Sets build up on lift days too:** 1 set in the first week, 2 after one or two trained weeks, 3 from the fourth trained week. Since PR 15 they follow the weeks that had the exercise. Days saved before this keep the 3 sets they showed.
- **A practice inside a taper or recovery window gets the short warm-up.** The level buttons now work on those days, because a practice couldn't be entered there before. An empty taper day no longer counts as a hard day when Nordics are placed.
- **Balance is done once.** On a practice day with ankle work, the balance reach gives way to the balance in the warm-up.
- **Skipping sprints or the groin turns the build-ups into easy runs under 70%,** as in the field warm-up. Every other part is skipped by itself.
- **On landing days the warm-up runs longer than the plan's 10–12 minutes,** by our estimate a little over 20 with the four landing drills. Without them it is about 12.
- **A pickup or light practice always opens with the field warm-up,** even with only a lift or nothing else on the day.
- **Scoring didn't change until [PR 10](#a-trained-week-counts-lifts-speed-and-prevention).** A practice already scores in full, so its warm-up, landings and Nordics are left out of its score. Counting them would give free credit toward Advanced. One exception: a practice inside a taper or recovery window now counts as played, where it used to count as missed.
- **The Phase 4 redesign should show the practice warm-up as one grouped item,** like [the landing block](#foundation-gets-landing-drills-instead-of-reactive-jumps). It is up to nine rows on a landing day.

### Prevention and Recovery are separate pillars

PR 8 of the [change plan](research/change-plan.md#build-order), built: [the split of Green](#green-splits-into-prevention-and-recovery). It only regroups and relabels: no exercise, set or score changes.

- **Core stability is in Recovery.** The first decision didn't say. The owner chose this, because the report has no prevention evidence for it, and as Prevention it would have needed a scheduling rule of its own.
- **Prevention is yellow and Recovery keeps the green.** The name "Green" is gone from the app. The owner chose this so that Prevention stands out.
- **In the code, Recovery's key is still `green`,** because saved plans, locked days and swapped days hold it. Prevention's is `prevention`.
- **Prevention has no units.** The week already placed all of it by its own rules, so `PLACED_CATS` is gone. Arm care (PR 14) would fit the same way.
- **Saved days still say `green` for Prevention,** and the app takes the pillar from the category when it reads them. Otherwise the version before this one shows an error at startup, on a second signed-in device that hasn't updated yet or after a rollback. So a day started before this shipped keeps its labels and ticks. Swaps chosen ahead of time for a warm-up, landing, Nordic or ankle exercise go back to the default, and a balance drill ticked on an Easy day that morning has to be ticked again.
- **A practice day's note says only Recovery is optional.** Its warm-up, and Nordics afterwards, came in [PR 9](#practices-and-games-start-with-a-warm-up-and-nordics-follow-practice).
- **Skipping Prevention still counts the same as skipping anything else.** [PR 10](#a-trained-week-counts-lifts-speed-and-prevention) changed that.

### Two answers set the day, and one sore spot stops sprints, jumps and cuts

PR 7 of the [change plan](research/change-plan.md#6-the-two-tap-check-in), built: change 6, option A. The rules are in [training-principles.md](training-principles.md#readiness).

- **Which spots count:** the hip, leg and foot, with one tap for all of them. A sore back or upper body doesn't stop sprints, but it does open the injury limits. The owner chose this over naming each muscle.
- **Overnight HRV is an optional field too, charted only.** The owner asked for it: it is the watch measurement the report rates as reliable, and the one a future trend feature would use. No rule reads it today. The other optional fields are the watch's own score, sleep, resting heart rate and stress. Recovery time and calories are gone.
- **A sore-spot day also drops Nordics, Copenhagens, landing drills and calf raises.** The field warm-up becomes easy running with nothing sideways. Hard conditioning and skill work give way to easier work of the same kind. Lifts, throwing and easy running stay. If no training is left, the day offers mobility, balance and easy throwing. This is our judgement.
- **It adds to Lighter or Easy, and what it removes is never owed.** A speed day lost to it counts toward the build-up runs. It doesn't count as a trim for halving conditioning, because "a trim" means Lighter or Easy.
- **The injury limits open after Save for today's check-in only, and only if none are set.** Otherwise a long-running injury would open them every morning.
- **Save needs both taps, and the follow-up if there is one.** Half an answer would have to be guessed.
- **Pain or illness changes the advice, not the plan.** Replaced by PR 12: they also ease the days that follow.
- **Old check-ins are not converted.** They used other scales, so they no longer change a day. Finished days keep their Lighter or Easy level, and old 85% days show their full sets. A low check-in logged on the morning this ships has to be logged again.
- **Not built:** comparing answers with the player's own normal (option B), which needs weeks of history.
- **A clinician should check the pain, illness and sore-spot wording before v1.0.**

### The strength wave restarts after time away, and Advanced needs 16 weeks

PR 6 of the [change plan](research/change-plan.md#5-coming-back-after-time-away), built: the first part of changes 5 and 20. The rules are in [training-principles.md](training-principles.md#the-4-week-strength-wave).

- **Two weeks without lifting restart the wave too,** even if the player kept practicing. The change plan only covered being fully away. The owner chose this, because practice doesn't prepare anyone for squats at RPE 8–9. It is our judgement: the report has nothing on a two-week break from lifting.
- **It rarely affects a player who follows the plan.** With a tournament every second or third weekend, the plan never had two weeks in a row without a lift. It did with one every weekend and a taper of three days or more, but there the wave already sits at week 1. PR 21 drops the wave in-season for players on barbell lifts.
- **The same lifts come back.** Familiar lifts cause less soreness, and the logged weights still apply. The owner chose this too.
- **Weeks with nothing on record pause the wave,** however short the absence.
- **An activity logged by hand or by a watch counts as training, not as lifting,** unless it is on a lift day with nothing ticked. Otherwise recorded practices would hide weeks without lifting.
- **Weeks older than 400 days are unknown, not time away.** Scores that old are deleted, and counting them as skipped would have stopped the wave for good.
- **The strength test stayed in the gate until [PR 15](#clean-landings-and-trained-weeks-unlock-advanced-and-the-tests-unlock-nothing).** Players already in Advanced stay there, and the override is unchanged until Build exists.
- **Fewer sets and easier sprints on the way back,** and asking what kept the player away, came with PR 12.

### A low check-in removes the hardest work, and it stays removed

PR 5 of the [change plan](research/change-plan.md#3-a-low-check-in), built: change 3, option B. The rules are in [training-principles.md](training-principles.md#readiness).

- **The week is always planned at full size.** The check-in is applied on top, so removed work counts as used and correcting a check-in brings it back. Stored plans hold the full day; once a day is over, they also keep what its check-in left.
- **Marking a low day off, or swapping it, doesn't bring the removed work back.** Only what the check-in would have left may move. The day's status stores what was removed when it is marked off. The owner asked for this, because a sick player often does both.
- **A low speed day marked off doesn't count toward the build-up runs.** Easing back after illness came with PR 12.
- **85% days stayed as they were until PR 7** replaced the check-in and removed that level. The owner chose this.
- **An Easy day with nothing ticked isn't scored as missed.** The owner chose this too.
- **"A trim" means Lighter or Easy** for the build-up runs and the conditioning cut. It never meant 85%, which kept all its speed. Since PR 7, a speed day lost to a sore spot also counts toward the build-ups.
- **Lighter keeps accelerations only,** as the change plan's table says. So Foundation also loses its moderate-speed stops and cuts that day.
- **Lifts already at 2 sets stay at 2 on a Lighter day.** One set isn't worth the warm-up, and RPE is capped anyway.
- **Changing a finished day's check-in doesn't change the day.** Otherwise it could rewrite what was missed or done.
- **A clinician should check the suggestion to see one before v1.0.** It appears when three Mondays running follow a fortnight with at least half its days Lighter or Easy.

### A day keeps its workout when it is marked off, locked or unlocked

Phase 3, part 1 ([plan](plans/phase-3-days-keep-their-workout.md)), built. Decided from the [owner's preferences](owner-preferences.md), taking the safer option each time.

- **A started, locked or finished day marked off and back on is the same day.** Its status stores the workout as `kept` while it is off. Since [part 3](#changing-a-day-and-changing-it-back), one whose level or swap changed comes back too.
- **Unless its work now sits on another day.** If the sprints, lifts or conditioning have since been started, locked or finished elsewhere, and both would be more than the week asks for, the day is planned again. It also is if a day next to it has since got sprints or a lift, and it holds either. Otherwise a player could get two full speed days, or two lifts, in a row. A missed day doesn't count. Work already ticked always comes back, because it happened.
- **The order of a low check-in and marking the day off no longer matters.** The check-in is applied to the workout the day had when it was marked off, not to one planned later, which could have taken other days' work away.
- **A finished day marked off goes by the check-in as it is now.** A player who was ill and says so the next day shouldn't owe that day's sprints.
- **Choosing the level a day off already has turns it back on,** the same as tapping ✕.
- **Unlocking only releases a day that is still ahead with nothing ticked or logged.**
- **A lock needs a stored workout.** Marking a day off, swapping it or changing its level unlocks it, and a day off can't be locked.
- **A low check-in after swapping a day** counts the same as before it since [part 6](#a-day-can-go-without-a-gym-or-a-field).

### Changing a day and changing it back

Phase 3, part 3 ([plan](plans/phase-3-changing-a-day.md)), built. The review of the day-states plan found that its new control would rest on two bugs, so they were fixed first. That made Phase 3 six parts.

- **Each kind of day keeps its own workout.** A kind is the day's level plus its swap. The day's status keeps the others in `was`, so going through several wrong ones, or a day off, still ends where it began. The rule from part 1 applies: the workout is planned again if its work now sits on another day.
- **`was` is a new field, not `kept`.** The version before this one gives `kept` back whatever the level is now, which would put a full lift on a game day.
- **What a low check-in took out stays out when the day's level changes,** as when it is marked off. Before, checking in Easy and then setting a practice moved the full original work to later days. It is always worked out from the workout the day had when the check-in applied, so the route taken makes no difference, and work the check-in also takes out of the day as it is now isn't counted twice.
- **Two quick taps wait for each other.** Before, the second could save over the first.

### One control says what kind of day it is

Phase 3, part 4 ([plan](plans/phase-3-day-states.md)), built. Training, Practice, Game or Day off replaces the lock and ✕ buttons and the row of levels.

- **A game differs from a practice only in its prevention work.** Compared over 784 weeks with one to four games in four setups, sprints, lifts, conditioning and rest days were identical, and every week kept its Nordics.
- **Fewer Nordics and ankle blocks in weeks full of games.** Practices can have Nordics after each one; games can't, so an off-season or pre-season week with three or four games often has one session instead of two. With four games, 4 weeks in 70 have no ankle block. We chose this over soreness or balance work around games.
- **Landing drills keep two days a week** with one or two games, on every goal. Checked over four weeks in a row for 51 schedules in six setups. With three or four games a week often has one, because its free days are side by side or the only pair is a Sunday and the next Monday.
- **A game is Medium or harder.** Pickup is a Chill or Light practice, so there is one way to enter it.
- **A new practice starts at Medium and a new game at High** (tier C). A day set too easy would let sprints land next to it.
- **A game is saved as a level plus `kind: 'game'`.** The previous version ignores `kind` and shows a practice. Whichever version stores the day first, the other shows and scores the same workout, so two devices don't overwrite each other. Both count it as played.
- **Games entered before this stay practices.** The app can't tell which they were, and guessing would change finished weeks.
- **A tournament's own days can't be changed there,** only released if their workout was kept before the event was added.
- **Day off in a taper or recovery window leaves the easy work listed,** as before, and the control now says it is optional. Hiding it would change how those days score between versions.

### A day can go without a gym or a field

Phase 3, part 6 ([plan](plans/phase-3-swaps.md)), built. The ⇄ button asks what is in the way (since Phase 4, [the change-day sheet](#everything-that-changes-a-day-is-one-sheet)): no gym, no field, something hurts, or something else.

- **No gym changes the lifts, not the week.** The day keeps its lifts, with dumbbells or a backpack. A player who would rather wait for barbells picks *Lift another day*.
- **No field plans the week again,** without sprints, hard cuts, hard jumps, games or disc work on that day. So everything it moves follows the same rules as any other plan. It can turn into a lift day or a rest day.
- **Landing drills stay without a field,** because they are prevention and take a few metres. Tempo runs stay too: any path will do.
- **All field work needs a field** (tier C), even jumps that could be done elsewhere. A new sprint or disc drill counts by itself, and so does conditioning of a kind listed in `equipment.js`.
- **A day already started owes nothing.** Whatever isn't done comes off when the field is gone, and isn't moved. Otherwise half a sprint session today would bring a whole one tomorrow. For the same reason *Lift another day* and *Something else* are hidden once anything but the warm-up is ticked, or a set is logged, and on finished days. What moved to another day before the start stays there.
- **Something hurts goes to the check-in today,** and to the injury limits for a later day. There are no separate rules for pain.
- **A swapped-in lift is one of the week's lifts.** Before, it was a third. It isn't offered once the week's lifts are done, or next to one. Swapped-in conditioning and disc work still don't count toward the week's.
- **A low check-in counts the same before or after a swap.** Before, swapping out sprints and then checking in Easy still put full sprints on the next day.
- **A practice set after the week was planned, then a low check-in,** still leaves the day's sprints owed. The practice moved them, not the check-in.
- **Setting a practice or game clears No field and Lift another day.** No gym stays, for a lift after practice.
- **In Advanced, No gym can change which exercise a later day gets,** because a kind of work that is left out doesn't use up its turn. Units and days stay the same.
- **The previous version ignores these choices.** It plans the day as a normal one, and ticking something on a started no-gym day there brings its gym lifts back.

### Plans use only the equipment a player has

Phase 3, part 5 ([plan](plans/phase-3-equipment.md)), built. The player picks full gym, dumbbells only or no gym on the Athlete tab.

- **No new exercises.** The first lifts already had a squat, a hinge, a push and a pull for dumbbells and for a backpack. That answers the [vision's](vision.md) question about whether there are enough. Two harder backpack lifts were planned and dropped, because they needed steps, doses and saved exercises of their own. The lifts' how-tos give harder versions instead.
- **Without a full gym everyone is on the first lifts,** in Advanced too, on days not started or kept yet. Bulgarian split squats, single-leg deadlifts and lunges with dumbbells come with the barbell steps, so a dumbbells-only player doesn't get them. Worth looking at again if players outgrow the first lifts.
- **Barbells after a break** (tier C). Under a week, nothing changes. Under four weeks, the first week back is light, the next isn't heavy, and neither starts in a week with a tournament or taper. It doesn't wait for a clear week after that as a first start does, or in-season players would never get barbells back. After four weeks they start again with four easy weeks, as after *Go back to the first lifts*, and Advanced goes through the steps, even for players who had it before there were steps. Two breaks with no barbell session between them count as one.
- **A tempo run stands in for the bike,** or small-sided games when that day has tempo already. On a day already started that has tempo too, the bike work is left out.
- **With running skipped and no bike there is no conditioning.** The app says so in the limits editor.
- **Low box jumps need a gym,** though a sturdy step would do. The other drill in that slot has the same number of contacts, so nothing is lost.
- **Anyone has** a floor, a field, a disc, cones, a partner, a chair and a backpack.
- **A change taken back the same day was a mis-tap,** and the day gets its exercises back.
- **The previous version ignores the setting,** so an older device plans gym lifts on days not started yet.
- **Found by the review:** with all running and bike work skipped, swapping a day to conditioning stopped the week from loading. It is no longer offered then, and a swap already saved opens as a day without it.

### Limits on a day already started

Phase 3, part 2 ([plan](plans/phase-3-limits-on-a-started-day.md)), built. Decided from the [owner's preferences](owner-preferences.md), taking the safer option each time.

- **A tick belongs to the exercise it was for.** Saying that it hurts afterwards doesn't change what was done. Nothing else ruled out stays.
- **Undoing a limit gives a started or locked day its exercises back,** unless the stand-in has been ticked or has a logged set.
- **Not work that has since become too hard.** A leg limit closes Build's newest step for that week, and going back a stage or to the first lifts is a choice of its own. Undoing the limit brings none of that work back.
- **A day started or locked while a limit was already on keeps its plan** when the limit goes. It was planned around it, and a started day never grows.
- **When a swapped-in exercise hurts, the original comes back only if the limit allows it.** Saying that rows hurt rules out pull-ups too, so the slot gets another row.
- **Taking the tick off an exercise above your stage never brings in another one above it.** Before, it could offer a Foundation player one of Advanced's lift-and-jump pairs.
- **On the previous version,** a ticked exercise that is then skipped still shows as its stand-in, as it always did there.

### Injury limits cover every exercise, and there is one for the groin

PR 4 of the [change plan](research/change-plan.md#8-injury-limits), built: change 8. The rules are in [training-principles.md](training-principles.md#injury-limits).

- **A groin limit covers more than Copenhagen Planks,** which is all the audit listed. A player with a groin strain picks that limit, so it also has to cover what loads the groin: cuts, turns, shuffles, sideways hops, layouts and all-out sprints. Easy straight running, moderate-speed stops and lifts stay.
- **Skipping the groin also changes the field warm-up:** easy runs under 70% instead of build-ups, and nothing sideways.
- **A clinician should check what the groin limit covers before v1.0.** It is our judgement, not the report's.
- **The *Top-speed sprinting* limit now covers sprints inside skill drills:** cut-timing reads, ladder exits, and throw-and-chase.
- **All-out bike work counts as *Squats & lunges*, used lightly:** Assault Bike / Row Tabata as well as the Bike Sprint Intervals the audit listed. Otherwise a player skipping squats for a sore knee would always get the Tabata.
- **Layouts load *Jumping & landing* hard,** so Easier takes them out too. Calf raises use it lightly.
- **Untagged on purpose:** mobility, bird dogs, breathing, balance, easy bike, and the Gym Warm-Up, whose how-to says to leave out whatever hurts.

### Foundation lifts lighter, and steps up after four sessions

PR 3 of the [change plan](research/change-plan.md#14-beginner-lifting), built: change 14, option A. The rules are in [training-principles.md](training-principles.md#the-lifting-steps).

- **Effort rises to RPE 7–8 after four sessions,** as change 14's table says. The build order said RPE 7 at most. The owner chose the table: the report's novice template stops 1–3 reps short of failure and says novices need progressively heavier loading, and Foundation lasts 8 or more weeks, so 3–4 reps left the whole time would under-load it.
- **Never to failure in Foundation.** The first lift of every session says so.
- **It counts lifting sessions, not trained weeks.** A session is a finished day with at least half its lifts ticked. The count is taken on Monday, so the dose never changes partway through a week.
- **A finished or started day keeps the dose of the tier it was built in.** The day's frozen plan now stores the tier. Otherwise unlocking Advanced would show old 2x8 days as 4x5.
- **Added since:** new beginner lifts, fewer lifts in a session and [the step up to barbells](#beginners-lift-dumbbells-first-and-choose-when-to-start-barbells) (PR 17).

### Foundation has no top speed, 180° turns or repeat sprints

PR 2 of the [change plan](research/change-plan.md#build-order), built: change 7, and change 4 except its flying 10s. The rules are in [training-principles.md](training-principles.md#placing-the-week).

- **(Replaced by PR 23)** **RSA Sets and 10-20-30s are planned for nobody.** PR 16 left them out of Build too, until PR 23. Advanced already replaced that block with intervals built from point length. The other sprints, 5-10-5s and shuttles are still in Advanced.
- **In-season, Foundation gets the bike instead of repeat sprints.** Small-sided games would need a group on yet another day, and practices supply them.
- **A bike session always offers a run in its swap menu.** Players without a bike are part of v1.0. Since [Phase 3](#plans-use-only-the-equipment-a-player-has) a player who says they have no gym never gets the bike. The exception is when running is skipped as an injury limit.
- **The *Top-speed sprinting* limit covers every sprint, in both tiers:** accelerations, falling starts, sled sprints and the depth jump to sprint, as well as flying sprints. A player with a pulled hamstring picks that limit. 5-10-5s stayed under *Short sprints & cutting* alone until PR 16, and shuttles and point-length repeats under *Running conditioning*.
- **Skipping that limit also slows the field warm-up, in both tiers:** easy runs under 70% replace its build-ups to 80–90%.
- **Tempo runs at an easy pace, under 70%,** are the audit's suggestion that the change plan had missed. PR 11 built this.

### Foundation gets landing drills instead of reactive jumps

[Change 2](research/change-plan.md#2-reactive-jumps-out-of-foundation) of the change plan, built. The rules are in [training-principles.md](training-principles.md#placing-the-week).

- **Maximal jumps are Advanced too.** Broad Jump to Stick and Lateral Bound to Stick are done for distance, so Foundation has easier versions in the landing block. The skater hop is there so sideways landing isn't lost.
- **Bounds are Advanced only.** Build has a short side bound of its own (PR 16).
- **Advanced had no landing block** until PR 16.
- **Landing drills are Prevention** (below). They were Green until PR 8.
- **Landing days can reach 14 rows,** four of them landing drills. The block doesn't count toward the 10-exercise day limit, because counting it pushed Nordics, Copenhagens and ankle work out of busy weeks. The Phase 4 redesign should show the landing block as one grouped item.

### Build comes after 8 trained weeks, and Advanced after 16

Build is a new stage between Foundation and Advanced. Each step also needs clean landings. The design is in the [change plan](research/change-plan.md#the-middle-stage).

- **Why:** without a strength requirement, time and landings are all that protect a player from depth jumps. The 16 weeks is our number, not the research's.
- **The tests unlock nothing.** The sprint and broad jump are for tracking progress.
- **The manual override stops at Build.** Experienced lifters do the eight beginner sessions like everyone else in v1.0. The first reason, that the vision ruled out plans by experience level, is [replaced](#players-choose-a-training-goal), but the rule stays: a training goal never changes which exercises a player is ready for.
- **Built in PR 16** ([details](#build-opens-one-kind-of-work-at-a-time-and-the-override-stops-there)).

### A sore player is asked "All over, or one spot?"

The check-in stays at two taps, plus this one when soreness is 3 or lower out of 5. Pain in one spot stops sprints, jumps and cutting that day.

- **Why:** a tight hamstring often feels like only mild soreness.
- **Built in PR 7** ([details](#two-answers-set-the-day-and-one-sore-spot-stops-sprints-jumps-and-cuts)).

### Sleep, resting heart rate and stress don't change the plan either

They are charted, like the watch score.

- **Why:** the report reads heart rate as a trend over days, not one morning (section 8).
- **Built in PR 7,** with overnight HRV added.

### A watch score is charted but never changes the plan

The app records and charts the watch's 0–100 score. The plan responds only to how the player says they feel and how sore they are.

- **Why:** the research found these scores rest on unpublished formulas with almost no validation. How a player says they feel tracks training load better ([research report](research/field-sports-training.md), section 8).
- **Also settles:** scores from different watches don't need to match, because nothing has a cut-off.
- **Built in PR 7.** Before, Garmin Body Battery decided, and soreness was ignored when it was logged.

### Advanced is earned with trained weeks and clean landings, not a 1.5× lift

Landings are judged by a partner or from reviewed video. Strength is shown as advice.

- **Why:** the report calls the 1.5× bodyweight rule coach lore, and found that feedback from others lowers knee injury risk (section 3).
- **Built in PR 15** ([details](#clean-landings-and-trained-weeks-unlock-advanced-and-the-tests-unlock-nothing)).

### The core fitness tests are a 10 m sprint and the broad jump

The Yo-Yo test is added later, when the app can play its beeps.

- **Why:** both need only a tape measure and a phone. The Yo-Yo is the best-supported test for ultimate, but needs timed beeps.
- **Built in PR 15.** The 300-yard shuttle is gone.

### Green splits into Prevention and Recovery

Prevention covers warm-ups, landing work, Nordics, Copenhagens, and ankle and calf work. Recovery covers mobility, foam rolling and breathing.

- **Why:** prevention is the best-supported work in the report (section 7), and today it sits under "Recovery / Mobility", which looks optional.
- **Built in PR 8** ([details](#prevention-and-recovery-are-separate-pillars)).

### The player gives season dates in first-run setup

Events refine them. Practices no longer decide the season.

- **Why:** two Medium practices a week put the app in-season all year, which cuts lifting to once a week.
- **Built** in [PR 18](#season-dates-decide-the-phase-and-events-refine-them), as a card on Today and a section on the Athlete tab until setup exists.

### Firestore holds a signed-in player's history

Replaces "Firestore is the source of truth, with an offline cache" below, and says how it works.

- **On the device:** Firestore's offline cache is on. `localStorage` is the copy the screen reads, and all there is without an account. The screen never waits for Firebase: on a weak signal, sign-in alone can take 30 to 60 seconds to start.
- **In the cloud:** `users/{uid}/data/{document}`, laid out in `js/storage/cloud-docs.js`. Only changed entries are written, so devices that log different days offline both keep their work. For the same entry, the last to arrive wins.
- **Why days are grouped by month:** one document per item would be about 2,000 a year, all read again on opening. Spark allows 50,000 reads a day for all players together.
- **Scoring waits for the history.** Past days are not scored before it loads. From the offline copy they are scored on screen only. They are saved once the server confirms the data is current.
- **Given up:** a device offline for more than 13 days doesn't record "missed" for the older days. Everything the player logged is kept.
- **Signing out unlinks the device.** Its data stays, and it carries on as one without an account.
- **Checked on a real iPhone by the owner, 2026-12-22:** Google sign-in reached "Synced", and an exercise ticked in airplane mode survived a restart and appeared on a second device after reconnecting.

### The privacy page is checked against the code

`privacy.html` is a file of its own with no script, so it has an address to link to and opens with no signal.

- **`tests/privacy.test.js` keeps it true.** It fails when the app starts to contact a new address, or save a new key, setting, or check-in, event, test, activity or limit field, and when the page changes without its date. Check the page first, then update the test. Fields nested deeper can still slip through.
- **What Google keeps, and for how long,** comes from [Firebase's privacy page](https://firebase.google.com/support/privacy) (checked 2026-12-26). The 180 days for saved training data comes from [Google Cloud's data terms](https://cloud.google.com/terms/data-processing-addendum), section 6.1.
- **Not read by a lawyer.** Do that before the app is sold: consent for health data and players' legal rights are the likely gaps.

### Deleting an account deletes the cloud data first

The account goes last, because nobody could reach the data without it. The [plan](plans/phase-2-account-deletion.md) says how each step can fail.

- **The step reached is kept on the device,** and nothing syncs from the moment the data may be going. Otherwise a device closed part-way would upload everything again when it next opened.
- **An empty marker stays in the cloud,** `users/{uid}/data/deleted`. A linked device fills an empty cloud copy again from its own data, and its sign-in still works for up to an hour after the account is deleted. The marker tells it to stop. It holds no training data, name or email.
- **Other devices keep their data.** Deleting the account doesn't delete anything from another device without asking there.
- **Google asks who it is again,** on a second Firebase app. Firebase requires a recent sign-in, and a redirect that is cancelled on the main one can sign the player out.
- **Given up:** two small gaps that only a check in `firestore.rules` would close. A device on a version from before this one can upload again within that hour, and so can a device that uploads just after the last check and closes before it sees the marker. The rule would need another read for every save, and publishing by hand.

### The app finds its Firebase project by itself

Players never paste config. The app reads `/__/firebase/init.json`, which Firebase Hosting serves, and keeps a copy for starting offline. Anywhere but the two live addresses there is no sync, except on localhost with the emulators (`?emulators=1`).

- **Checked on the live site, 2026-12-22:** both addresses serve the settings. No web app is registered in the project, so there is no `appId`, and none is needed.

### The Firebase library is copied into the app

`vendor/firebase/` holds Google's own browser build, about 1 MB before compression, and `sw.js` caches it. From Google's server it would be missing offline.

### Security rules are published by hand

`firestore.rules` is not deployed when `main` changes. The deploy key can only publish the website, and stays that way so a leaked key can't open up players' data.

### Sign-in works from both addresses

Replaces "The app's address is breakside-ultimate-v1.firebaseapp.com" below. The same site is at `breakside-ultimate-v1.firebaseapp.com` and `breakside-ultimate-v1.web.app`, and the owner's iPhone may have either.

- **How:** on those two addresses `authDomain` is the page's own. Safari can block redirect sign-in when they differ.
- **Needs in Google's settings:** both in Authorized domains, and both `/__/auth/handler` addresses in the OAuth client's redirect URIs.
- **Still true:** data on the device is saved per address. Signing in on both brings it together.
- **Checked by the owner, 2026-12-22:** signing in works from both addresses.

### Replaced: the app's address is breakside-ultimate-v1.firebaseapp.com

Firebase serves the same site at `.firebaseapp.com` and `.web.app`. Players should be given only the first.

- **Why:** Google sign-in is set up for that address by default. On an iPhone, signing in from the other one needs a different `authDomain` and an extra redirect address in Google's settings.
- **Hard to change later:** training data is saved per address, so a move strands it unless it is synced or carried over with a backup.

### A release is named after its contents, when it is deployed

`tools/build-site.mjs` copies the files listed in `sw.js` to `dist/` and writes their hashes and a release name into the published `sw.js`.

- **Why:** nobody has to remember to change a version number, and the browser refuses a file from another release. Only listed files are published.
- **Updates wait for the player:** a new version is used after they load it from the line on Today or close the app, never in the middle of a workout.

### The code is split into ES modules, with no build step

The script in `breakside.html` moved to `js/`: training engine, storage and sync, and UI. `CLAUDE.md` has the layout and the import rule, and `tests/modules.test.js` checks it. It was a move only: no behavior changed, and the known issues listed at the time were all still there.

- **Given up:** opening `breakside.html` by double-clicking, and pasting it into a Claude artifact as one file. Browsers only load modules from a web address.
- **For the service worker:** `sw.js` must cache the page and every file in `js/` as one versioned set. With a file missing the app does not start offline, and files from two versions can break each other.
- **Today:** the code for running inside a Claude artifact (`hasClaudeStorage`) is still there but can no longer be reached.

### The Raspberry Pi is retired

The app is no longer served from a Pi, and the Pi, Tailscale and nginx instructions are gone from the README.

- **Today:** done. Nothing in the app mentions the Pi any more.

### Hosting is Firebase Hosting on the free Spark plan

- **Today:** set up in the repository, for the project `breakside-ultimate-v1`. Merging to `main` deploys.

### The app must work offline as an installed PWA

- **Today:** built and live.
- **Checked on a real iPhone, 2026-12-22:** in airplane mode the installed app opened from its icon, and a ticked exercise was still there after closing and reopening it.
- **Still to check for [vision.md](vision.md):** a full workout offline and an update arriving on the iPhone, and everything on an Android phone. Updates have only been checked in Chrome.

### Replaced: Firestore is the source of truth, with an offline cache

Done. See "Firestore holds a signed-in player's history" above.

The app must still work with no signal and, per [vision.md](vision.md), without an account.

- **Before:** the reverse. `localStorage` is the main copy and Firestore is an optional mirror, where the last save of each item won. Firestore's own offline cache was not turned on.

### The Strava proxy and Strava support will be removed

Logging an activity by hand is not part of Strava support.

- **Done** in the first part of [Phase 2](plans/phase-2-strava.md).
- **Saved Strava keys are deleted** when the app opens, on the device and in the cloud, because they still give access to a player's Strava account. Only revoking it in Strava's settings ends that access.
- **Activities that came from Strava stay,** because they mark days as trained. They look like ones logged by hand.

### Old data doesn't need to be kept or migrated

v1.0 is a clean start (see [vision.md](vision.md), "Out of scope"). Storage keys and formats can change without a migration.

## Known issues found by the tests

Recorded 2026-12-22 while writing the characterization tests. Each has a test in `tests/` whose name starts with `LOOKS WRONG` and that records the behavior as it is today, unless it says it is only about wording. They are fixed together in the phase shown, not one at a time. When one is fixed, update its test and remove it from this list.

| Fixed in | Covers | Issues |
|---|---|---|
| Phase 3 (day controls) | What kind of day it is | None left |

### Phase 3: day controls

All fixed.
