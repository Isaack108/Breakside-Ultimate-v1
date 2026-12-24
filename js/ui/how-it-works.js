// The How It Works tab: the app's own user guide.
import { GAME_LEVELS } from '../data.js';
import { $ } from './dom.js';

// ---------- render: how it works ----------
export function renderHowItWorks(){
  const el = $('#panel-frameworks');
  el.innerHTML = `
    <div class="hp-ref-card">
      <h3>Today, Sync &amp; Backup</h3>
      <p><b style="color:var(--ink)">Today</b> is the one-day version of the week. The workout comes first, numbered in the order to do it, with an estimate of how long it takes; the morning check-in sits below it and opens with <i>Log check-in</i>. Tap an exercise for how to do it, a rest timer and swaps. After training, set <i>Session effort</i> at the bottom of the workout. Prev / Next or the date picker reach any day — past days show what was prescribed and what you checked off, future days show the current plan. A red dot on the tab means today's check-in is not logged yet.</p>
      <p>Check-offs are saved against the real date, so ticking Monday this week no longer marks every Monday. <b style="color:var(--ink)">Cloud sync</b> (Athlete → Data, Backup &amp; Sync) keeps your history in your Google account, so it follows you between phone and laptop. It still works with no signal: what you log is kept on the device and uploads later. <b style="color:var(--ink)">Download backup</b> saves one file you can restore from at any time.</p>
    </div>
    <div class="hp-ref-card">
      <h3>The Six Pillars</h3>
      <p><b style="color:var(--orange)">Orange — Strength &amp; Power.</b> Lifts, unilateral work, rotational power. Foundation lifts lighter; Advanced runs a 4-week RPE wave.</p>
      <p><b style="color:var(--skill)">Skill — Throwing, Footwork &amp; Contested Disc.</b> The pillar that makes you a better <i>ultimate player</i> rather than a more athletic generic team-sport athlete. Throwing power and mechanics, cut-timing and fake-and-go footwork (disc-reading and timing, distinct from Red's raw change-of-direction), and layout/sky/box-out work. Low CNS cost, so it fits on days strength and speed cannot. One day a week has hard throwing (the distance ladders and pulls, and huck reads in Advanced), at least four days from the last and from a tournament. New players start with ladders up to 25 yards and no pulls, and reach the full amounts after eight trained weeks.</p>
      <p><b style="color:var(--blue)">Blue — Aerobic &amp; Anaerobic Capacity.</b> Small-sided games, tempo, bike work, aerobic base; repeat sprints and shuttles are Advanced only. Each session follows a plan for the season phase: off-season builds the aerobic base with tempo and game-specific work, pre-season adds more small-sided games (repeat sprints and shuttles in Advanced), in-season keeps short tempo and bike work (repeat sprints in Advanced). No bike? Its swap menu offers a run, unless you have skipped running. Nobody to play small-sided games with? After four trained weeks, theirs offers solo runs. The day after a hard practice gets easy Zone 2 instead, and a day that also has sprints or a lift gets a short tempo finish. At most two categories per session, because these energy systems compete.</p>
      <p><b style="color:var(--red)">Red — Max CNS / Plyo / Speed.</b> Acceleration over 10–20 m first (most cuts in ultimate are short), then stops and planned cuts at moderate speed. Accelerations start at 10 m and reach 20 m by your fourth trained week with sprints. After four trained weeks and four acceleration sessions come 2 relaxed flying 10s: a 20 m run-in, then 10 m fast but relaxed. They grow to 4 as you do them, and need fresh legs, so they are left out next to a hard day, on a pickup day, and until accelerations are back after a break, pain, illness or a limit on sprints. All-out sprints, 5-10-5s, depth jumps and bounds are Advanced only. Always concentrated into one day.</p>
      <p><b style="color:var(--prevention)">Prevention — Warm-Ups, Landing, Hamstrings, Groin, Ankles &amp; Arm Care.</b> Mostly the best-proven way to avoid injuries, so treat it as part of the workout, not an extra. Every training day starts with a warm-up: a field warm-up before sprints, conditioning or throwing, a shorter gym warm-up before a lift. The week also places a Nordic + Copenhagen block and an ankle &amp; calf block twice each. In-season, Nordics are once in a week with two or more practices, games or tournament days. Arm care is about six minutes twice a week, after practice and never before: band rotations (there is a version with no band), Y/T raises and a towel squeeze. It is sensible but less proven than the rest.</p>
      <p><b style="color:var(--prevention)">Before a practice or game.</b> A Medium-or-harder practice opens with a jog, mobility, balance, planned cuts and three build-ups to 90%, with the landing drills in the middle on a landing day. Tournament days, and practices close to one, get a shorter version. If your team runs its own warm-up, jog first, or add the balance and landings after the team's running.</p>
      <p><b style="color:var(--prevention)">Landing drills (Foundation).</b> Four short drills right after the warm-up on the speed day and one or two other field days, practices included, never two days running: snap-downs, two-foot jump and stick, a one-leg landing that alternates between forward and sideways, and small hops or low box jumps. Go at 70–80% effort on grass or turf; a quiet, still landing is the point. It starts at 28 landings a session and reaches 50 on the speed day after four trained weeks with landings. Once a week the card suggests filming three.</p>
      <p><b style="color:var(--green)">Recovery — Mobility, Tissue Work, Core &amp; Breathing.</b> Easy work for light days. It's optional on game and practice days.</p>
    </div>
    <div class="hp-ref-card">
      <h3>How the Week Is Built</h3>
      <p>Put games and practices on any day; everything else is planned around them. The app scores every combination of a rest day, a sprint day and one or two lifting days and keeps the best:</p>
      <ul style="margin:8px 0; padding-left:20px; color:var(--ink-dim); font-size:12.5px; line-height:1.6;">
        <li><b style="color:var(--ink)">One rest day a week</b>, with no training. A day you marked off counts. Set a preferred rest day in the Athlete tab; a game on it always wins and the rest day moves.</li>
        <li><b style="color:var(--ink)">A minimum dose:</b> at least two lifts a week while building (one in-season) and one speed session, even in a crowded week. One heavy session a week is enough to hold strength; none for a season is not.</li>
        <li><b style="color:var(--ink)">Distance from hard sessions:</b> lifts go as far from games and hard practices as the week allows. The day after one beats the day before, and a short lift after practice on the same day is the last resort.</li>
        <li><b style="color:var(--ink)">Hard work stays clear of hard days:</b> layouts, jump catches, hard cutting drills and Advanced's lift-and-jump pairs give way to easier work the day before and the day after a Medium-or-harder game or practice. Speed never goes the day before one. It goes the day after only when no clearer day is free, and then it is accelerations only, with a small set of landing drills in Foundation. On a pickup day speed is short: do it, and any landings and jumps, before you play.</li>
        <li><b style="color:var(--ink)">Spacing:</b> no lifting the day before sprints, no back-to-back lifts, no lift / sprint / lift runs where avoidable. When days are scarce, sprints and a short lift share one day, sprints first.</li>
        <li><b style="color:var(--ink)">One session per day:</b> on a lift or speed day, extra throwing or conditioning is a single block, and a Nordic or ankle block only goes where there is room. Volume that does not fit is trimmed rather than crammed.</li>
      </ul>
      <p>Prevention follows the same logic. Nordics and Copenhagens go after a practice first, then on lift days. They never land on the rest day, a game day, the day before a practice or game, or within two days of a tournament: the soreness they cause is the wrong thing to carry into a hard session. If no day is clear, one short set follows the week's last practice. Everyone starts with one set and reaches three in the fourth trained week.</p>
      <p><b style="color:var(--ink)">A regular schedule is entered once.</b> Set one week's practices and games, then open <i>Set This Week's Games</i> and copy it to the next 4 or 8 weeks. <i>Add</i> keeps one-off games already entered; <i>Replace</i> clears them for when the regular schedule itself changed. Days you marked off stay off, tournaments are untouched, and any single day can still be changed: nothing is tied to a weekday.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Check-In</h3>
      <p>Two taps on the Today tab, or the ○ / ✓ button on any day in This Week: <b style="color:var(--ink)">how you feel</b> and <b style="color:var(--ink)">how sore you are</b>, 1 to 5 with 5 best. How players say they feel tracks training better than a watch's score, so only these answers change a day. With no check-in you get the full session. Session effort is separate: you set it after training, at the bottom of the workout.</p>
      <table class="hp-ref-table">
        <tr><td>Both 3 or more</td><td class="d">Full session</td></tr>
        <tr><td>Either is 2</td><td class="d">Lighter</td></tr>
        <tr><td>Either is 1, or both are 2</td><td class="d">Easy</td></tr>
        <tr><td>One sore spot in the hip, leg or foot</td><td class="d">No sprints, jumps or cutting that day, whatever the level</td></tr>
        <tr><td>Watch score, sleep, HRV, resting heart rate, stress</td><td class="d">Optional. Charted on the Athlete tab; they never change the plan</td></tr>
      </table>
      <p><b style="color:var(--ink)">All over, or one spot?</b> The app asks when soreness is 3 or lower, because a tight hamstring often feels like only a 3. One spot in the hip, leg or foot takes out every sprint, jump and cut, landing drills, calf raises, Nordics and Copenhagens. The warm-up becomes easy running, and lifts, throwing and easy running stay. One spot in the back or upper body leaves only easy throwing and no arm care. One spot anywhere, or pain, also opens your injury limits, for when it may last past today.</p>
      <p><b style="color:var(--ink)">An answer of 1</b> asks whether it is pain or illness, and shows when to stop and see a clinician.</p>
      <p><b style="color:var(--ink)">Lighter</b> takes out the hardest work first: no top speed, hard jumps, hard cuts, layouts or hard throwing, and fewer accelerations. Landing drills stay. Lifts lose about a set and stop at RPE 7, and conditioning and skill drop to about two-thirds.</p>
      <p><b style="color:var(--ink)">Easy</b> has no speed, jumps, lifts or conditioning. You get mobility, balance and easy throwing instead, and with nothing ticked the day isn't scored as missed.</p>
      <p><b style="color:var(--ink)">Work a check-in takes out doesn't come back later in the week.</b> The one exception is an Easy day with the week's only lift: the lift moves to a later day that is safe for it, if there is one. Feeling ill? Check in before you mark the day off: then only what the check-in left can move to another day. You can check in or change it after you start. Anything ticked stays, and raising the check-in brings the rest back.</p>
      <p><b style="color:var(--ink)">Often a bit sore?</b> After two speed days in a row that were Lighter, Easy or lost to a sore spot, your next full training day gets three build-up runs, so you still run fast sometimes. If at least half of the 14 days before Monday were Lighter or Easy, that week's conditioning is halved.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Coming Back After Time Away</h3>
      <p>After five days with nothing ticked, Today asks <b style="color:var(--ink)">What kept you away?</b> You can open it yourself with <i>Been away, ill or hurt?</i> If you kept sprinting and lifting heavy every week, you carry on. Otherwise you ease back by how long you were away: one Lighter day after 5–13 days, a week at 50% of the sets and one at 70% after 2–3 weeks, and four weeks at 50, 70, 80 and 90% after longer. Not answering eases you back too.</p>
      <p><b style="color:var(--ink)">Hard work comes back last.</b> Hard cuts, jumps and hard intervals return in week 4 of four, or after a two-week return, and all-out sprints when it is over. After 8 weeks or more in Advanced, reactive jumps also wait for a clean landing check, box drills included, at least three weeks after coming back.</p>
      <p><b style="color:var(--ink)">Ill</b> means one Easy day, then one Lighter day. <b style="color:var(--ink)">Injured,</b> a pain check-in, or clearing a limit on your legs means hard cuts, jumps and all-out sprints wait until your accelerations are pain-free and ticked. Throwing builds up again too: after an injury, pain anywhere but the hip, leg or foot, or clearing a limit on throwing, pushing or pulling, hard throwing waits for one easy throwing day you tick, and the full amounts for five.</p>
      <p>A week counts once you have trained on two days, so tick what you do. Practices you don't tick can't end two weeks away or an illness: tick your warm-up. Tapped the wrong answer? <i>Change what kept you away</i> corrects it.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Strength Progression (4-Week Wave)</h3>
      <p><b style="color:var(--ink)">Foundation lifts lighter.</b> Your first four lifting sessions are 2 sets of 8 at RPE 6-7, stopping with 3-4 reps left. After that it is 3 sets of 6-10 at RPE 7-8, with 2-3 left. Add weight once every set reaches 10 reps, and never lift to failure. A session counts when you tick at least half its lifts, and the change comes at the start of a week. There is no heavy third week; the cycle below still changes your lifts and eases week 4.</p>
      <p>In Advanced, Orange sessions run a 4-week cycle: weeks 1–3 step up in RPE, week 4 deloads. <b style="color:var(--ink)">Week 4 cuts prescribed volume too</b> — Orange down 40%, Red down 30% in both tiers — not just the RPE label. A deload that keeps the same number of session-blocks and only relabels the target intensity is not a deload.</p>
      <p><b style="color:var(--ink)">The clock pauses when you are not training normally.</b> Taper, event and recovery windows do not advance the wave, and neither does a finished week whose lifts mostly did not happen (under half the lift exercises ticked or logged, or nothing on record). Rest days never pause it. Otherwise the strength cycle and the competitive calendar drift out of phase over a season, and you arrive at a tournament in what the app thinks is week 3.</p>
      <p><b style="color:var(--ink)">After time away it restarts at week 1,</b> with the lifts you were on. That happens after 14 days in a row with no training, or after two full Monday-to-Sunday weeks without lifting, even if you kept practicing. A tick, a practice rated Medium or harder, a tournament, a logged set or a logged activity all count as training. Trained somewhere else? Log it by hand in the Athlete tab. It counts as lifting only on a day the plan had a lift, and moves the wave on if you call it a lift, weights, strength or gym.</p>
      <p><b style="color:var(--ink)">The same lifts stay in place for the whole wave</b>, so week 1 and week 3 loads are comparable and the RPE steps mean something; the rotation moves on when the next wave starts. Log what you actually lift with the ▤ button on any Orange row. The Athlete tab tracks your best estimated 1RM per lift, so the wave can be checked against real numbers rather than trusted because it is displayed.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Season Phase</h3>
      <p>Set off-season / pre-season / in-season in the Athlete tab, or leave it on Auto. Auto works week by week: in-season when a tournament or tryout is within four weeks, or the week has three or more Medium-or-harder games (five or more across the surrounding three weeks — a once-a-week league game alone does not cut your strength block), pre-season when an event is 4–10 weeks out, otherwise off-season. Off-season raises the strength and skill ceiling; in-season drops strength <i>volume</i> to about two-thirds while holding the RPE target, which is standard team-sport periodization — general prep heavy in the off-season, specific prep and maintenance in-season, with the games themselves carrying the load.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Missed Sessions</h3>
      <p>A prescribed day that is still entirely unchecked after end-of-day — and was never explicitly marked off — is logged as a missed session. An Easy day after a low check-in isn't scored unless you tick something. Games and practices rated Medium or harder count as <i>played</i> on their own, so they are never missed sessions. Neither are the taper and recovery days around a tournament, even if you add it afterwards: resting then is the plan. A casual Chill/Light pickup day still has work that counts. A missed day has three downstream effects:</p>
      <ul style="margin:8px 0; padding-left:20px; color:var(--ink-dim); font-size:12.5px; line-height:1.6;">
        <li>Half credit toward recovery-week detection, alongside explicit days off.</li>
        <li>A rolling 14-day count that trims weekly volume (7% at 2 missed, 15% at 4+), so the generator stops assuming you absorbed work you did not do.</li>
        <li>Its lifts, speed and Prevention count as not done when the app decides whether the week was a trained one.</li>
      </ul>
      <p>A synced or hand-logged Strava activity on that date downgrades it from <i>missed</i> to <i>logged externally</i> — evidence the session happened and just was not ticked off. If you call it a lift, that day's lifts stop counting against your week. Marking a day off explicitly is always cleaner than ghosting it.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Foundation → Advanced Tier</h3>
      <p>Advanced work (top-speed sprints, 180° turns, depth jumps, lift-and-jump pairs, resisted and overspeed sprints, live layout D) is only safe on a base of training and clean landings. It unlocks when you have <b style="color:var(--ink)">both</b>:</p>
      <ul style="margin:8px 0; padding-left:20px; color:var(--ink-dim); font-size:12.5px; line-height:1.6;">
        <li><b style="color:var(--ink)">Time served:</b> 16 weeks trained, each with an acceleration session and a landing session, and 12 landing sessions in all. A finished week counts as trained when you tick at least 75% of its lifts, speed and Prevention, and at least half of each, over two days or more with a lift or speed exercise among them. Recovery, throwing, arm care and conditioning don't affect it. A practice's warm-up, landings and Nordics count only when ticked, including the parts your team's own warm-up covers. A landing session is a day with at least half its landing drills ticked, the one-leg landing among them.</li>
        <li><b style="color:var(--ink)">A clean landing check:</b> five drills and two low box drills, three clean landings in a row on each. Clean means quiet, knees over your toes and held for 3 seconds, judged by someone watching or from slow-motion video. The box drills open once you have the weeks and sessions.</li>
      </ul>
      <p>Advanced starts the day after the check. Doses follow the same idea: sprints get longer with weeks that had sprints, landings with weeks that had landings, and Nordics and Copenhagens with weeks you did them.</p>
      <p>In Advanced, conditioning and skill stop sharing a day with max-CNS or heavy strength work whenever another day has room.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Landing Check &amp; Tests</h3>
      <p>Open them on the Athlete tab after four trained weeks with sprints and landings, or from Today, which says when it is a good day: a speed day at full size. Do them after your warm-up, in place of that day's sprints, jumps and landing drills. Repeat them when the season changes, or every 16 weeks.</p>
      <p><b style="color:var(--ink)">Not every landing clean?</b> Landings go low and onto two feet for two weeks and two landing sessions, then you check again. Harder jumps, jump catches and layouts come back the day after a clean check, in Advanced too.</p>
      <p><b style="color:var(--ink)">The 10 m sprint and broad jump</b> show your progress and unlock nothing. Changes under about 5% are probably noise. The broad jump for distance opens once your landing check is clean.</p>
      <p>The form stays closed, and says why, on a Lighter, Easy or sore-spot day, while you ease back, with a limit on your legs, on or next to a hard practice or game, and in the 7 days before a tournament.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Substitute Days (No Gym? No Field?)</h3>
      <p>Tap ⇄ in a day header to swap that day's primary block. Skill work is usually the best substitute for a missed gym day — throwing and footwork need nothing but a disc and space. The removed color is re-placed elsewhere in the week if a safe day exists; if it cannot fit, it is flagged as unplaced rather than crammed somewhere unsafe. Game and practice days have nothing to swap: the session is the training. Tap ⇄ again and Clear to undo.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Lock Days</h3>
      <p>Finished days keep their workout automatically: once a day is in the past, or you have ticked anything on it, its exact exercises are stored, so a new tournament, next week's games or a tier change re-plan only the days still ahead. Lock (🔒) is for a <i>future</i> day you want kept as it is. Kept and locked days are excluded from reallocation, and their units come off the week's targets so the remaining days are built around what is already fixed.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Exercise Ordering (CNS-Aware Sequencing)</h3>
      <p>Sessions are both numbered and displayed in the order they should be performed, after the warm-up and, on a landing day, the landing drills. <b style="color:var(--ink)">Red:</b> acceleration first, then relaxed flying 10s, or in Advanced contrast complexes and top-end speed, on the freshest CNS, then deceleration and COD. <b style="color:var(--ink)">Blue:</b> the hard part first, then the easy running. <b style="color:var(--ink)">Skill:</b> technical throwing and footwork while fresh, disc-in-hand conditioning last. Across colors, a day runs Red → Skill → Orange → Blue → Prevention (Nordics, ankle work and arm care) → Recovery.</p>
    </div>
    <div class="hp-ref-card">
      <h3>The Intensity Scale</h3>
      <p>Set every game, practice or pickup from the This Week tab for the current 7 days, or the Calendar tab for any date months out. Settings are saved per real calendar date and persist indefinitely. Whether a level blocks heavy training on its own day is driven by the level's own <code>blocksHeavy</code> flag, so changing that flag changes behavior.</p>
      <table class="hp-ref-table">
        ${GAME_LEVELS.map(gl=>'<tr><td style="color:'+gl.hex+'">'+gl.abbr+'</td><td class="d">'+gl.label+(gl.level>0?(gl.blocksHeavy?' — counts as the day\'s session, with '+gl.green+' optional recovery block(s); a short lift goes after it only when no better day is free':' — a casual day: training still goes here and counts')+(gl.buffersRed?', no sprints, jumps, layouts or hard cuts the day before (accelerations only the day after)':'')+(gl.buffersOrange?', lifting avoids the days either side':(gl.buffersOrangeEve?', lifting avoids the day before':''))+(gl.blocksHeavy?', no extra conditioning the days either side':'')+'.':'')+'</td></tr>').join('')}
      </table>
    </div>
    <div class="hp-ref-card">
      <h3>Real Dates, Not a Sealed Week</h3>
      <p>The calendar runs on actual dates, so a game on the last day of one week correctly protects the first day or two of the next. Buffering checks read the real adjacent calendar date, including across the displayed week's boundaries.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Tryouts &amp; Tournaments (Calendar tab)</h3>
      <p>High-load events get three automatic windows: a <b style="color:var(--orange)">taper</b> before (heavy work backs off; throwing stays in, layout and contested work does not), the <b style="color:var(--red)">event</b> itself (max intensity, recovery-only training), and a <b style="color:var(--green)">recovery</b> window after. These override manual game settings on the days they touch, and they pause the strength wave.</p>
      <p>Logging an event's average point length feeds the advanced game-simulated RSA work, so those intervals are built from your real points rather than a generic 20-second template.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Wearables: What Is and Is Not Possible</h3>
      <p>Garmin has no accessible personal API — the Connect Developer Program is business/partner-gated, and community workarounds broke against Garmin's bot detection and are not a stable foundation. So a watch's numbers are typed in by hand, if you want them charted.</p>
      <p>Strava's API does provide per-activity duration, pace, heart rate and calories, which is enough to verify a prescribed session happened and how hard it was. It does <b style="color:var(--ink)">not</b> carry a watch's readiness score, sleep, HRV or stress.</p>
      <p>Strava's OAuth needs a client secret for the code-to-token exchange, which cannot safely live in a single-file client-side app. Three paths, in the Athlete tab: paste a short-lived access token (no backend, expires in hours), deploy the included proxy worker and point the app at it, or log activities by hand. Sandboxed artifact frames also block outbound network calls, so live sync requires opening this file directly in a browser.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Built for a Phone, Mid-Workout</h3>
      <p>Every control has at least a 44px tappable area even where the visual size is smaller; on a phone the tabs sit in a bar at the bottom, within thumb reach; day headers reflow so the button cluster gets its own row instead of squeezing seven elements onto one line; tap states are explicit rather than hover-only; small mono labels have a font-size floor on narrow screens; number fields have − / + steppers and also take a typed value, so a 185 lb squat is not eighteen taps; modals use a sticky footer with dynamic-viewport height so the confirm button survives the on-screen keyboard; and the app opens on the Today tab with the workout first, so the question "what do I do right now" does not start with scrolling.</p>
      <p><b style="color:var(--ink)">Rest timer.</b> Tap an exercise and <i>Start</i> under <i>Rest between sets</i>. The length comes from the prescription where it names one (90-120s rest, 3-5 min rest, full rest), otherwise from the kind of work: 3 minutes after heavy squats and pulls, 2 after stops, cuts and jumps, 90 seconds after accessory lifts, 1 minute for conditioning and throwing. The countdown stays at the bottom of the screen while you switch tabs or tick boxes, keeps the screen awake where the browser allows it, and beeps at zero (and vibrates, on Android).</p>
    </div>
    <div class="hp-ref-card">
      <h3>Injuries &amp; Limits</h3>
      <p>Hurt something? Open <i>Injured or sore? Set limits</i> on the Today tab, or Athlete → Injuries &amp; Limits. You mark what hurts by what it stops you doing rather than by diagnosis: top-speed sprinting (accelerations, sled sprints and the sprints in disc drills included), short sprints and cutting, jumping and landing (layouts and calf raises included), running conditioning, groin and inner thigh (Copenhagen planks, cuts, sideways moves, all-out sprints and layouts), squats and all-out bike work, deadlifts and hamstrings, pushing, pulling and grip, core and rotation, throwing, and catching and layouts. Pushing and pulling also take out hard throwing and arm care, because a sore shoulder feels all three. Each is <b style="color:var(--ink)">Full</b>, <b style="color:var(--ink)">Easier</b> or <b style="color:var(--ink)">Skip</b>.</p>
      <p><b style="color:var(--ink)">Easier</b> drops the exercises that load that area hardest (max-speed sprints, depth jumps, repeat-sprint conditioning, Nordics…) and keeps the rest at about two-thirds of the sets or minutes, with lifts capped at RPE 7. <b style="color:var(--ink)">Skip</b> drops everything that uses the area. If that empties a whole pillar, the week is planned without it; if it empties part of one, the session is simply shorter rather than doubled up from what is left. With running skipped, conditioning moves to the bike or pool and the warm-up moves to the gym version. With top speed or the groin skipped, warm-ups end in easy runs under 70% instead of build-ups; with the groin skipped the field warm-up also leaves out everything sideways. For one exercise that hurts, tap it in a workout and choose <i>This hurts</i>; you can undo it straight away, or bring it back later in the editor or the Exercise Bank.</p>
      <p>Limits apply from today on, including a day you have already started. Finished days keep what they had, so your history and scores stay true. The banner at the top of Today and This Week shows what you are working around; clear it when you are back to normal. Pain that lasts more than a week or two, keeps getting worse, or changes how you move is worth showing a physio or doctor.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Install It as an App</h3>
      <p>Added to the home screen, the app opens full screen from its own icon. On an iPhone, open it in Safari and choose <i>Share → Add to Home Screen</i>. Then open it from the icon once while you have signal and wait for <i>Saved for offline use</i>: from then on it opens and works with no connection. It tells you when a newer version is ready; tap the message to load it, or close the app and open it again.</p>
      <p>The installed app keeps its own saved data, separate from the browser tab you had before. Move your log across once with <i>Download backup</i> in the old one and <i>Restore</i> in the new one, or turn on cloud sync. Without sync, the app reminds you now and then to download a backup.</p>
    </div>
  `;
}
