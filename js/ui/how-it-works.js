// How Breakside works, in You: the app's own user guide. A list of topics, and a page for each. What a page says to do
// comes first, and why it is so after that.
import { GAME_LEVELS } from '../data.js';
import { $, $$ } from './dom.js';
import { caution, icon, levelMark, pillarName } from './icons.js';
import { openPage } from './panels.js';
import { YOU_PAGES } from './you.js';

const heading = words => '<h3 class="heading">' + words + '</h3>';
const list = (...items) => '<ul>' + items.map(x=>'<li>' + x + '</li>').join('') + '</ul>';
const level = (n, effect) => '<h3 class="heading">' + levelMark(n) + ' ' + GAME_LEVELS[n].abbr + '</h3><p>' + GAME_LEVELS[n].label + '. ' + effect + '</p>';
const pillar = (color, html) => '<h3 class="heading">' + pillarName(color) + '</h3>' + html;

// `line` is what the list says under the title. `to` are the pages where what it is about is set or shown, as [name, words].
export const GUIDE_PAGES = {
  // ---------- every day ----------
  'guide-today': { title: 'Finding your way', line: 'The three tabs, and what Today shows', html: ()=> `
    <p><b>Today</b> has today's training, <b>Plan</b> your week and your month, and <b>Progress</b> how you are getting on. The circle at the top right opens <b>You</b>, with your settings, your account, the exercise library and this guide.</p>
    ${heading('Today, from the top')}
    ${list('<b>The day:</b> what kind it is, about how long it takes, and how much of the plan it is, such as <i>Lighter day</i>. Tap that for the reasons.',
      '<b>A greeting,</b> with a word about the day. It goes once the day is done.',
      '<b>The card:</b> your check-in, your injury limits if you have any, and <i>Change today</i>.',
      '<b>The parts,</b> in the order to do them. A part with several drills has the name of the group. Tap a part to open it, or its circle to mark it done.',
      '<b>The button</b> at the bottom starts the workout, or goes on where you were.',
      '<b>Optional recovery</b> comes last. You never need it to finish a day.')}
    ${caution('A line with this triangle is there to keep you safe. Do what it says.')}
    ${heading('Practice and game days')}
    <p>The button starts the warm-up, then waits until you are back for the work after it. Say how hard the session was, and the day counts as played. The circle beside the practice asks the same. Tap it again to take the answer back.</p>
    ${heading('Easy days')}
    <p>Do the easy work, or tap <i>Rest today</i>. Resting counts as well. If you are ill or in pain there is no button, and the notes say when to start again.</p>
    ${heading('Once the workout is done')}
    <p>The check-in and <i>Change today</i> go from Today. To put something right, open the day in <i>Plan</i>, where both still are. If something hurts later, tap <i>Set limits</i> beside <i>Does anything hurt now?</i>, and tomorrow's workout changes.</p>
    ${heading('Other days')}
    <p>Tap a day in <i>Plan</i>. Past days show what was planned and what you ticked. Days ahead show the plan as it is now.</p>` },
  'guide-workout': { title: 'Doing a workout', line: 'Sets, the rest timer, and what to do if it hurts', html: ()=> `
    <p>Tap the button on Today. The workout fills the screen, one exercise at a time, and the big button always does the next thing.</p>
    ${list('<b>Lifts, sprints, jumps, Nordics and Copenhagens</b> go set by set. Tap <i>Set done</i>, and the screen becomes the rest timer.',
      '<b>Warm-ups, landings and other small drills</b> are done with one tap.',
      '<b>After a lift\'s last set</b> say what you lifted: the weight, the reps and how hard it was.',
      '<b><i>Undo</i></b> is under the button until you move on.',
      '<b>The path at the top</b> opens the whole workout, to jump ahead, go back, or mark an exercise done with all its sets.',
      '<b>The X,</b> or your phone\'s Back, closes it and keeps everything.')}
    <p>Did the work without the app? Tap <i>Change today</i>, then <i>Mark all done</i>.</p>
    ${heading('If something hurts')}
    <p>Tap <i>Something hurts?</i> on any page. You can skip the exercise for today, set an injury limit or stop for today. None of them counts as missed.</p>
    ${caution('After an injury, a long break or a sore arm, some work has to be free of pain before harder work comes back. The button asks whether anything hurt before it marks that work. Say so if it did.')}
    ${heading('The rest timer')}
    <p>It starts after each set, and the next set comes up when it ends. Anywhere else, open an exercise and tap <i>Rest</i>. It goes on at the bottom of the screen while you look at other things.</p>
    <p>An exercise that names its rest gets that one. Otherwise it is 3 minutes after heavy squats and pulls, 2 after stops, cuts and jumps, 90 seconds after other lifts and Nordics, and 1 minute after Copenhagens, conditioning and throwing.</p>
    ${heading('The beep and your music')}
    <p>At zero the phone beeps, also on silent, and the screen says <i>Go</i>. Android phones also vibrate. The beep stops your music, and an iPhone doesn't start it again by itself. To train with music, choose <i>No beep</i>: then the whole screen says <i>Go</i> instead.</p>
    <p>Nothing sounds while the phone is locked, but the time is right when you unlock it. The screen stays awake during a workout, where your phone allows it.</p>`, to: [['sound', 'Rest alert']] },
  'guide-check-in': { title: 'The check-in', line: 'Two answers that fit the day to you', html: ()=> `
    <p>Tap <i>How do you feel?</i> on Today and answer two questions: how you feel, and how sore you are. The last answer saves, and the workout changes to fit. Skip it, and you get the full session.</p>
    <table class="table"><tr><th>You say</th><th>The day</th></tr>
      <tr><td>Okay or better, and a bit sore or less</td><td>Full session</td></tr>
      <tr><td>Low, or sore</td><td>Lighter</td></tr>
      <tr><td>Awful, or very sore, or both low and sore</td><td>Easy</td></tr></table>
    ${list('<b>Lighter</b> takes out the hardest work first: top speed, hard jumps, hard cuts, layouts and hard throwing, and some accelerations. Landing drills stay, but Nordics and Copenhagens don\'t. Lifts lose about a set and stop with at least 3 reps left. Conditioning and throwing drop to about two-thirds.',
      '<b>Easy</b> has no speed, jumps, lifts or conditioning. You get mobility, balance and easy throwing, and with nothing ticked the day isn\'t missed.')}
    ${heading('All over, or one spot?')}
    <p>The app asks when you are even a bit sore, because that is often all a tight hamstring feels like.</p>
    ${list('<b>One spot in the hip, leg or foot</b> takes out every sprint, jump and cut, landing drills, calf raises, Nordics and Copenhagens, whatever the day\'s level. The warm-up becomes easy running. Lifts, throwing and easy running stay.',
      '<b>One spot in the back or upper body</b> takes out hard throwing and arm care. Easy throwing stays, and so does the rest of the day.')}
    <p>One spot anywhere, or pain, also opens your injury limits, for when it may last past today.</p>
    ${caution('<b>Awful or very sore</b> asks whether it is pain or illness. Do what the notes then say: when to stop, and when to see a clinician.')}
    ${heading('What it takes out stays out')}
    <p>It doesn't come back later in the week. The one exception is an Easy day with the week's only lift: the lift moves to a later day that is safe for it, if there is one. If you are ill, check in as well as marking the day off, in either order, so that only what the check-in left can move.</p>
    <p>You can check in, or change it, after you start. What you ticked stays, and a better answer brings the rest back.</p>
    ${heading('Often a bit sore?')}
    <p>After two speed days in a row that were Lighter, Easy or lost to a sore spot, your next full training day gets three build-up runs, so that you still run fast sometimes. If at least half of the 14 days before a Monday were Lighter or Easy, that week's conditioning is halved.</p>
    ${heading('Watch numbers')}
    <p>They are optional. <i>Progress</i> charts them, and they never change the plan: how players say they feel tracks training better than a watch's score.</p>
    ${heading('How hard was that?')}
    <p>Once the day is done, tap a number from 1, easy, to 10, all out, for the whole day together. On a practice, game or pickup day it also says that you played.</p>`, to: [['check-ins', 'Your check-ins']] },
  'guide-change': { title: 'Changing a day', line: 'No gym, no field, other work, or a day off', html: ()=> `
    <p>Tap <i>Change today</i> on Today, or open a day in <i>Plan</i> and tap <i>Change this day</i>. Open the row that fits. Your answer saves by itself, and a message offers to undo it for 8 seconds. Later, tap a choice again to take it back.</p>
    ${list('<b>No gym:</b> the day keeps its lifts, with dumbbells, or with your bodyweight and a loaded backpack. Or lift another day, if a safe one is free that week.',
      '<b>No field:</b> the week is planned again without sprints, games or disc work on that day. Landing drills stay. If you have started, the field work you have left comes off and isn\'t moved.',
      '<b>Something hurts:</b> <i>Just today</i> opens the check-in, and <i>Until it is better</i> your injury limits.',
      '<b>Been away, ill or hurt:</b> your answer sets how you ease back.',
      '<b>Kind of day:</b> training, practice, game or day off.',
      '<b>Something else instead:</b> swaps the day\'s main work for another kind. What comes off goes on another day if one is safe. If it can\'t fit, the week says so. A lift is offered only while the week has one left and no lift is next door.')}
    <p>A day you have started, or that is over, keeps its work. Practice and game days have nothing to swap: the session is the training.</p>
    ${heading('Days that stay as they are')}
    <p>Once you tick something, or the day is past, its exercises are saved. A new tournament or a new stage then changes only the days ahead.</p>
    <p><i>Keep this workout</i> ${icon('lock', 's')} does the same for a day to come, and the rest of the week is planned around it. Changing what kind of day it is, or swapping it, stops keeping it. Change it back and the workout is the same as before, unless you have done that work on another day since, or lifted or sprinted the day before or after.</p>` },

  // ---------- when something hurts ----------
  'guide-limits': { title: 'Injuries and limits', line: 'Train around what hurts until it is better', html: ()=> `
    <p>Hurt something? Mark what it stops you doing, and the plan works around it from today, also on a day you have started.</p>
    ${caution('Pain that lasts more than a week or two, keeps getting worse, or changes how you move is worth showing a physio or doctor.')}
    ${heading('Easier or Skip')}
    ${list('<b>Easier</b> drops what loads that area hardest, such as all-out sprints, depth jumps, repeat sprints or Nordics. The rest stays at about two-thirds of the sets or minutes, and lifts stop with at least 3 reps left.',
      '<b>Skip</b> drops everything that uses the area.')}
    <p>If that empties a whole kind of training, the week is planned without it. If it empties part of one, the session gets shorter: what is left is never doubled up.</p>
    ${heading('What each area covers')}
    ${list('<b>Top-speed sprinting:</b> accelerations, sled sprints and the sprints in disc drills too. On <i>Skip</i>, warm-ups end in easy runs under 70%, not build-ups.',
      '<b>Short sprints and cutting</b>',
      '<b>Jumping and landing:</b> layouts and calf raises too.',
      '<b>Running conditioning:</b> on <i>Skip</i>, with a full gym it moves to the bike or pool, and the warm-up becomes the gym one.',
      '<b>Groin and inner thigh:</b> Copenhagens, cuts, sideways moves, all-out sprints and layouts. On <i>Skip</i>, the field warm-up is easy running with nothing sideways.',
      '<b>Squats,</b> with all-out bike work.',
      '<b>Deadlifts and hamstrings</b>',
      '<b>Pushing, and pulling and grip:</b> hard throwing too, and on <i>Skip</i> most or all of arm care, because a sore shoulder feels all three.',
      '<b>Core and rotation, throwing, and catching and layouts</b>')}
    ${heading('Just one exercise')}
    <p>Open it, in a workout or in the exercise library. At the bottom, under <i>This hurts</i>, tap <i>Skip it from now on</i>. That also takes out what would hurt the same way: all hard throws, all top-speed sprints, or every hard jump if it was a landing drill. Bring it back in the library, or in your limits.</p>
    ${heading('Afterwards')}
    <p>Clear the limits when you are back to normal. Undoing one brings today's exercises back, unless you have done their stand-ins. What you ticked stays ticked, and finished days keep what they had.</p>`, limits: true },
  'guide-away': { title: 'Coming back after time away', line: 'How you ease back after a break, illness or injury', html: ()=> `
    <p>After five days with nothing ticked, Today asks <b>What kept you away?</b> If you have practices, or your goal leaves days free, it asks after a week. You can say it yourself: <i>Change today</i>, then <i>Been away, ill or hurt</i>.</p>
    <p>If you kept sprinting and lifting heavy every week, you carry on. Otherwise you ease back, also if you don't answer:</p>
    <table class="table"><tr><th>Away for</th><th>You come back with</th></tr>
      <tr><td>5–13&nbsp;days</td><td>One Lighter day</td></tr>
      <tr><td>2–3&nbsp;weeks</td><td>A week at 50% of the sets, then one at 70%</td></tr>
      <tr><td>Longer</td><td>Four weeks at 50, 70, 80 and 90%</td></tr></table>
    ${heading('Hard work comes back last')}
    <p>Hard cuts, jumps and hard intervals return in week 4 of four, or after a two-week return. All-out sprints return when it is over, and Build's harder jumps too. After 8 weeks or more away, those jumps and Advanced's reactive ones also wait for a clean landing check at least three weeks after you come back, with the box drills in Advanced.</p>
    ${heading('Ill or injured')}
    ${list('<b>Ill:</b> one Easy day, then one Lighter day.',
      '<b>Injured,</b> a check-in with pain, or a limit on your legs that you clear: hard cuts, jumps and all-out sprints wait until your accelerations are done and ticked without pain.',
      '<b>Throwing</b> builds up again too, after an injury, pain anywhere but the hip, leg or foot, or a limit on throwing, pushing or pulling that you clear. Hard throwing waits for one easy throwing day you tick, and the full amounts for five.')}
    ${caution('Leave that work unticked if anything hurt. Ticking it is what brings the harder work back.')}
    ${heading('Tick what you do')}
    <p>A week back counts once you have trained on two days. A practice you don't tick can't end two weeks away or an illness, so tick your warm-up. Tapped the wrong answer? <i>Change what kept you away</i> corrects it.</p>` },

  // ---------- your plan ----------
  'guide-pillars': { title: 'The six kinds of training', line: 'What each one is for, and how it grows', html: ()=> `
    ${pillar('red', `<p>Accelerations first, over 10 to 20 m, because most cuts in ultimate are short. Then stops, and planned cuts at a moderate speed. Accelerations start at 10 m and reach 20 m by your fourth trained week with sprints.</p>
    <p>After four trained weeks and four acceleration sessions come two relaxed flying 10s: a 20 m run-in, then 10 m fast but relaxed. They grow to four as you do them. They need fresh legs, so they are left out next to a hard day, on a pickup day, and until accelerations are back after a break, pain, illness or a limit on sprints. Build adds harder jumps, faster flying sprints, full-speed cuts and 5-10-5s. All-out sprints, depth jumps and long bounds are only in Advanced.</p>`)}
    ${pillar('skill', `<p>Throwing, footwork and the timing of cuts, layouts, skies and boxing out. It is easier on your body, so it fits on days that lifts and sprints can't.</p>
    <p>One day a week has hard throwing: the distance ladders, pulls, and in Advanced huck reads. It is at least four days from the last one and from a tournament. New players start with ladders up to 25 yards and no pulls, and reach the full amounts after eight trained weeks.</p>`)}
    ${pillar('orange', '<p>A squat, a hinge, a push and a pull. Light first lifts, then barbells, then a 4-week cycle. <i>Lifting</i> in this guide has the steps.</p>')}
    ${pillar('blue', `<p>The off-season builds your base with tempo runs and games. The pre-season has more small-sided games, and from Build on repeat sprints. In-season it is short tempo runs and bike work, and in Advanced also intervals as long as your points.</p>
    <p>No bike? Swap it for a run, unless you have skipped running. Nobody to play small-sided games with? After four trained weeks their swaps have solo runs. The day after a hard practice gets easy running or riding instead, and a day that also has sprints or a lift gets a short tempo finish.</p>`)}
    ${pillar('prevention', `<p>Warm-ups, landings, hamstrings, groin, ankles and arm care. Most of it is the best-proven way to avoid injuries, so it is part of the workout, not an extra.</p>
    ${list('<b>A warm-up</b> starts every training day: one on the field before sprints, conditioning or throwing, and a shorter one in the gym before a lift.',
      '<b>Nordics and Copenhagens</b> come twice a week. In-season, Nordics come once in a week with two or more practices, games or tournament days. Everyone starts with one set and reaches three in the fourth trained week.',
      '<b>Ankles and calves</b> come twice a week.',
      '<b>Landings</b> in Foundation are four short drills after the warm-up, on the speed day and one or two other field days, never two days running. Go at 70 to 80% effort on grass or turf. A quiet, still landing is the point. They start at 28 landings a session and reach 50 on the speed day after four trained weeks with landings. Build and Advanced do two of the four before their harder jumps.',
      '<b>Arm care</b> is about six minutes twice a week, after practice and never before. It is sensible, but less proven than the rest.')}`)}
    ${pillar('green', '<p>Mobility, foam rolling, trunk control and breathing, for light days. It is optional on practice and game days.</p>')}`, to: [['library', 'Exercise library']] },
  'guide-week': { title: 'How your week is built', line: 'Rest, spacing, and what gives way in a busy week', html: ()=> `
    <p>Put in your games and practices, on any day. The app tries every way to place a rest day, a sprint day and one or two lifting days around them, and keeps the best.</p>
    ${list('<b>One rest day a week.</b> A day you marked off counts. A game or practice on your rest day always wins, and the rest day moves.',
      '<b>A minimum.</b> At least two lifts a week while you build up, one in-season, and one speed session, even in a crowded week. One heavy session a week is enough to hold strength.',
      '<b>Lifts stay away from hard sessions,</b> as far as the week allows. The day after one is better than the day before, and a short lift after practice on the same day is the last resort.',
      '<b>Hard days have easier neighbors.</b> Layouts, jump catches, hard cutting drills and Advanced\'s lift-and-jump pairs give way the day before and the day after a Medium or harder game or practice.',
      '<b>Speed never comes the day before one.</b> It comes the day after only when no clearer day is free, and then it is accelerations, with a few landing drills in Foundation.',
      '<b>Lifts and sprints are spaced.</b> Where the week allows, no lift the day before sprints and no lifts two days running. When days are scarce, sprints and a short lift share one day, sprints first.',
      '<b>One session a day.</b> Work that doesn\'t fit is left out, not crammed in.')}
    ${heading('Nordics and Copenhagens')}
    <p>They go after a practice first, then on lift days. They are never on a rest day, a game day, the day before a practice or game, or within two days of a tournament, because the soreness they cause is the wrong thing to carry into a hard session. If no day is clear, one short set follows the week's last practice, or its last game.</p>
    ${heading('The order of a session')}
    <p>Do a session in the order shown, so that the fastest work comes while you are fresh. After the warm-up come landings and any harder jumps, then speed, throwing and skills, strength, conditioning, injury prevention and recovery.</p>
    ${heading('From one week to the next')}
    <p>A game on the last day of a week also protects the first day or two of the next.</p>`, to: [['rest', 'Rest day']] },
  'guide-games': { title: 'Practices and games', line: 'Entering them, how hard they are, and what that changes', html: ()=> `
    <p>Enter every practice and game in <i>Plan</i>: under <i>Edit games and practices</i> for a whole week, or tap a day in the month. Set how hard each is, because the plan around it depends on that. Pickup is a Chill or Light practice, and a game is Medium or harder.</p>
    ${level(1, 'A casual day: your training still goes here, and counts. Do the sprints, landings and jumps before you play.')}
    ${level(2, 'The same as Chill.')}
    ${level(3, 'It is the day\'s session. The day before has no sprints, jumps, layouts, hard cuts or conditioning and, if it can be avoided, no lifts. The day after has accelerations at most, and only easy running or riding.')}
    ${level(4, 'The same as Medium, and lifts stay off the day after too, where the week allows.')}
    ${level(5, 'The same as High, with more optional recovery.')}
    <p>A short lift goes after one of these only when no better day is free.</p>
    ${heading('The same every week?')}
    <p>Set one week, then copy it to the next 4 or 8. <i>Copy last week</i> does one week. <i>Add</i> keeps the one-off games you already entered, and <i>Replace</i> clears them. Days you marked off and tournaments stay, and you can still change any single day.</p>
    ${heading('The warm-up before you play')}
    <p>Before a Medium or harder practice you jog, loosen up, balance, make planned cuts and do three build-ups to 90%. On a landing day the landing drills come in the middle. Before games, on tournament days and at practices close to a tournament it is shorter, with no balance or landings.</p>
    <p>Does your team run its own warm-up? Jog first, or add the balance and landings after the team's running. Tick the parts your team covers, because only ticked ones count.</p>
    ${heading('Practice or game?')}
    <p>At the same level they change the rest of the week in the same way. A game's landing drills, ankle work and Nordics go on other days.</p>` },
  'guide-season': { title: 'Your season', line: 'How your dates change the plan through the year', html: ()=> `
    <p>Add your season dates, one season or several, such as college and club. The plan follows them week by week.</p>
    ${list('<b>Off-season</b> builds strength and skills.',
      '<b>Pre-season</b> is the 8 weeks before a season. Speed and conditioning come first.',
      '<b>In-season</b> cuts lifting to about two-thirds, because the games are hard work themselves.',
      '<b>Post-season</b> is two easy weeks. Then training builds up again.')}
    <p>Seasons less than four weeks apart have one easy week between them, and the rest stays in-season. An event up to 3 weeks before or after a season counts as part of it. One further away only makes the weeks around it lighter.</p>
    ${heading('The easy weeks')}
    <p>They have one light lift, up to two easy runs, rides or swims, and short prevention work, with no sprints, jumps or throwing drills. You can skip the lift and the runs, but keep the prevention work. Nothing counts as missed.</p>
    <p>In the last one you can take another, up to four in all. Then the plan builds back up over two weeks, or four if you took four, with hard cuts and jumps last. That happens even if you did every easy session, because none of them had a sprint.</p>
    ${heading('Without dates')}
    <p>The plan goes by your events: in-season when one is within four weeks, pre-season when it is 4–10 weeks away, and otherwise off-season. Practices and league games never decide the season. You can also set the phase by hand.</p>
    <p>New dates never make the week you are in harder. That waits for Monday.</p>`, to: [['season', 'Season']] },
  'guide-events': { title: 'Tournaments and tryouts', line: 'Resting up before, and recovering after', html: ()=> `
    <p>Add one in <i>Plan</i>, under <i>Month</i>. The app then plans three parts:</p>
    ${list(icon('trending-down', 's') + ' <b>Resting up:</b> heavy work backs off. Throwing stays in, but layouts and contested work don\'t.',
      icon('trophy', 's') + ' <b>The event:</b> warm-ups, and optional recovery.',
      icon('battery-charging', 's') + ' <b>Recovery:</b> easy days after it.')}
    <p>The event replaces the practices and games you set on its own days. In the other two parts they stay, count as played and keep a warm-up. The lifting cycle waits.</p>
    ${heading('Before any event')}
    <p>Lifting stops 48 hours out. Three short sprints 3 days out, or 2, keep your legs sharp, if you have been sprinting lately and no practice is in the way.</p>
    ${heading('A main event')}
    <p>It gets a longer rest: 7 days in Foundation and 10 later, unless you pick another length. Until 3 days out you train with about half the sets at the same weight and speed. The last lift is at least 5 days out, practice is the only conditioning, and nothing new starts.</p>
    <p>Have two a season at most, five weeks apart, because resting up is time not spent building. You can change all of it on the event's page until the event starts.</p>
    ${heading('Once it has begun')}
    <p>Its page asks for the average length of a point. That sets how long Advanced's in-season intervals are, so they match your real points.</p>`, to: [['points', 'Point length']] },
  'guide-goal': { title: 'Training goal', line: 'How much a week holds', html: ()=> `
    ${list('<b>Competitive</b> is the full plan.',
      '<b>Regular</b> has fewer extra sessions.',
      '<b>Light</b> has two lifts, the second a short one, or one in-season. It has one speed day and a little easy throwing.')}
    <p>The goal changes how much a week holds, never which exercises you are ready for. Every goal keeps the warm-ups before practices, landing drills, Nordics and Copenhagens.</p>
    <p>Your week is scored against your own plan, and days with nothing planned are rest days.</p>
    ${heading('Changing it')}
    <p>A change starts on a Monday. Moving up adds one step a week at most. A step waits while you rest up for a tournament, in a tournament week or a lighter week, while you are ill, hurt or easing back, after two weeks with mostly low check-ins, and after a week you didn't train.</p>
    <p>Build and Advanced ask for the same number of finished lifts whatever your goal, so weeks with one lift take you there more slowly.</p>`, to: [['goal', 'Training goal']] },
  'guide-equipment': { title: 'Equipment', line: 'A full gym, dumbbells only, or no gym', html: ()=> `
    <p>Say what you have, and plans and swaps use only that, from today on.</p>
    <p>Every lifting session still has a squat, a hinge, a push and a pull: with dumbbells, or with your bodyweight and a loaded backpack. Landings, Nordics, Copenhagens and throwing stay, and so do sprints, except Advanced's with a sled, a band or a box. A tempo run or small-sided games replace the bike, so if you also skip running as an injury limit, no conditioning is planned.</p>
    ${heading('Getting stronger with light weights')}
    <p>They build muscle and some strength if each set ends with 2 or 3 reps left. When a set gets easy, add weight or do it a harder way: each lift's how-to has one. For your heaviest lifts, barbells work better.</p>
    ${heading('Barbells stop without a full gym')}
    <p>Back within a week, nothing changes. After a longer break they come back on a Monday with a light week, but not in a week with a tournament or while you rest up for one. After four weeks or more they start again with four easy weeks, because your body has lost some of what it was used to. Advanced's own lifts then come after at least eight weeks with barbells.</p>
    <p>Only away from the gym today? Use <i>Change today</i> instead.</p>`, to: [['equipment', 'Equipment']] },

  // ---------- getting better ----------
  'guide-lifting': { title: 'Lifting', line: 'When to add weight, and when barbells start', html: ()=> `
    <p>A session in Foundation and Build has four lifts: a squat, a hinge, a push and a pull. Two sessions alternate.</p>
    ${list('<b>The first four sessions</b> are 2 sets of 8. Stop with 3–4 reps left.',
      '<b>After that</b> it is 3 sets of 6–10, with 2–3 reps left. Add weight once every set reaches 10 reps.')}
    ${caution('Never lift to failure.')}
    <p>A session counts when you tick at least half its lifts. Steps change at the start of a week.</p>
    ${heading('Barbells')}
    <p>They come after 8 sessions, if you say that every rep was clean. They start on a Monday clear of tournaments, with four weeks of stopping with 3–4 reps left. Then comes the 4-week cycle, the first time always with at least 2 reps left. In-season you stop with 2–3 left.</p>
    <p>They wait while you are easing back, or while any limit is set on your legs: squats, deadlifts, running, sprints, cuts, jumps or groin, or a leg exercise you skip.</p>
    ${heading('The 4-week cycle')}
    <p>It begins four weeks after barbells, and in Advanced, outside the season. In weeks 1 to 3 you stop with fewer reps left each week, and week 4 is a lighter week. The same lifts stay for the whole cycle, so you can compare week 3 with week 1. Advanced's lifts change with the next cycle.</p>
    ${list('<b>It pauses</b> around an event, and in a week where you did under half of the lifts. Rest days never pause it.',
      '<b>It starts again at week 1</b> after 14 days with no training, after two full weeks without lifting, even if you kept practicing, or after two post-season weeks.')}
    <p>Trained somewhere else? Add it in <i>Progress</i>, under <i>History</i>. It counts as lifting if you choose <i>Lift</i>, on a day when the plan had one.</p>
    ${heading('Lighter weeks')}
    <p>They have about half the sets of lifts, sprints, jumps and conditioning, so that your body can catch up. Every exercise stays. Warm-ups, landings, Nordics, Copenhagens and throwing stay in full. Add no weight.</p>
    <p>You get none in your first 8 trained weeks or your first 4 weeks with barbells, because the loads are still low. In-season one comes after six weeks in a row without a tournament or an easier week. Easing back, or resting up for a main event, takes its place. A Lighter <i>day</i> is different: it comes from your check-in, and is only for that day.</p>
    ${heading('In-season')}
    <p>Barbell lifts stay the same all season, with 2–3 reps left, because familiar lifts make you less sore. A second, short lift comes only in weeks without a tournament. Advanced's own lifts come back after the season, starting with 3–4 reps left. The first lifts don't change.</p>
    ${heading('Logging')}
    <p>Save the weight, the reps and how hard it was, inside the lift. 10 is nothing left, and 8 is two reps left. <i>Progress</i> shows your estimated best for each lift.</p>`, to: [['lifting', 'Lifting steps'], ['lifts', 'Your lifts']] },
  'guide-stages': { title: 'Foundation, Build and Advanced', line: 'What each stage adds, and what it takes', html: ()=> `
    <p>Harder work is only safe on a base of training and clean landings, so it comes in two steps. Each starts the day after you have everything it needs.</p>
    ${list('<b>Build:</b> 8 trained weeks, 12 lifting sessions, 12 landing sessions and a clean landing check.',
      '<b>Advanced:</b> 16 trained weeks, at least 8 of them in Build, 24 lifting sessions, and a clean check with two low box drills. The drills open once you have the weeks, the sessions and four days with Build\'s one-leg jumps in the last six weeks.')}
    ${heading('A trained week')}
    <p>It is a finished week in which you tick at least 75% of the lifts, speed and injury prevention, and at least half of each, over two days or more with a lift or speed exercise among them. Recovery, throwing, arm care and conditioning don't affect it.</p>
    <p>To count toward a stage it also needs an acceleration session and a landing session: a day with at least half its landing drills ticked, the one-leg landing among them. A practice's warm-up, landings and Nordics count only when you tick them.</p>
    ${heading('What Build adds')}
    <p>One kind of work at a time: two-foot jumps, one-leg jumps, faster flying sprints, 90° cuts at full speed, 5-10-5s with your first 180° turns, then repeat sprints. At most one joins each week, once you have done the one before, and none in the five days before a tournament. Work you haven't done for six weeks starts over.</p>
    ${list('<b>Jumps</b> come up to two days a week, at least 48 hours apart, on the speed day and a field day without a lift. They follow two landing drills and come before any sprints.',
      '<b>Repeat sprints</b> come once a week before the season, also in Advanced: 2 sets of 6 × 20 m, then 3 after three sessions. They need a day 48 hours from your speed day and from any Medium or harder practice or game. When no day is that clear, they are left out. Practices have plenty of repeated sprints.')}
    <p>A Lighter, Easy or sore-spot day takes both out, and they aren't owed later. A hard practice or game the day before or after takes out the jumps, and so does a limit on jumping. A limit on sprints, running, cuts, hamstrings or groin takes out the repeat sprints.</p>
    <p>With hard sessions on three days a week there is no room for jumps, so to reach Advanced you would need to skip about four of those sessions in six weeks.</p>
    ${heading('What Advanced adds')}
    <p>All-out sprints, depth jumps, lift-and-jump pairs, sled and band sprints, and live layout D. Conditioning stays off days with sprints or lifts, and throwing and skills stay off sprint days, when another day has room.</p>
    <p>In some weeks off-season and in-season, two short speed days replace one. Together they have as many sprints as one. They are at least 48 hours apart, and neither is the day after a lift or next to a hard practice or game. After a sore spot in the leg, pain or illness, the second one that week has accelerations only.</p>
    ${heading('Skipping ahead')}
    <p><i>Skip to Build</i> skips the weeks and the lifts, not the landing check. Nothing new joins until that is clean and you have done four landing sessions. Nothing skips to Advanced.</p>`, to: [['stage', 'Your stage']] },
  'guide-tests': { title: 'Landing check and tests', line: 'Five landings, a sprint and a jump', html: ()=> `
    <p>They open after four trained weeks with sprints and landings. Today says when it is a good day: a speed day at full size. Do them after your warm-up, in place of that day's sprints, jumps and landing drills. Repeat them when the season changes, or every 16 weeks.</p>
    ${heading('The landing check')}
    <p>Five drills, with three clean landings in a row on each. Clean means quiet, knees over your toes and held for 3 seconds. Have someone watch, or film it in slow motion. In Foundation the plan suggests filming three landings once a week.</p>
    ${caution('<b>Not every landing clean?</b> Say so. Landings then go low and onto two feet for two weeks and two landing sessions, and you check again. Harder jumps, jump catches and layouts come back the day after a clean check.')}
    ${heading('The 10 m sprint and the broad jump')}
    <p>They show your progress and unlock nothing. Changes under about 5% are probably noise. The broad jump for distance opens once your landing check is clean.</p>
    ${heading('When they are closed')}
    <p>Once something hurts, on a Lighter, Easy or sore-spot day, while you ease back, with a limit on your legs, on or next to a hard practice or game, and in the 7 days before a tournament. The page says why. You can still log a landing that wasn't clean after something hurts.</p>`, to: [['tests', 'Tests']] },
  'guide-score': { title: 'Weeks on plan and training score', line: 'What counts, and what never counts against you', html: ()=> `
    <p><b>A week is on plan</b> when you do about three-quarters of its work, or miss no more than one training day. Extra work adds nothing.</p>
    <p>Rest days, Easy days, days off and tournaments never count against it. Neither do days you were ill, hurt or away, once the app knows.</p>
    <p>From 2 weeks in a row the number catches fire, and the flame grows every 2 weeks, up to 10. Being ill or hurt never puts it out, once the app knows.</p>
    <p><b>On hold</b> means that nothing was ticked for some days. Say what kept you away, and your count is back.</p>
    ${heading('Your training score')}
    <p>It is how much of your lifts, speed and injury prevention you did in the last four weeks, out of 100. Days you were ill, hurt or away never lower it, once the app knows. Neither the score nor your weeks change anything in your plan.</p>
    ${heading('Missed days')}
    <p>A training day with nothing ticked by its end counts as missed. Can't train? Mark the day off: that is always better than leaving it blank. Never missed:</p>
    ${list('Practices and games that are Medium or harder, which count as played by themselves. A pickup day still has work that counts.',
      'An Easy day after a low check-in, unless you tick something.',
      'The last 3 days before a tournament and the recovery days after it, even if you add it afterwards. Earlier days of a main event\'s rest still have work that counts.',
      'A day with an activity you logged. If it was a lift, that day\'s lifts stop counting against your week.')}
    <p>Missed days can make a plan smaller, so that you don't jump back into work you haven't built up to. At 4 or more, that week and the next two shrink by about 15%. At 2 or 3 it is 7%, which often changes nothing. <i>Plan</i> says so when a week is smaller. A missed day also counts as half a day off when the app decides whether a week was a recovery week, and its work counts as not done when the app decides whether a week was a trained one.</p>`, to: [['score', 'Training score'], ['history', 'History']] },

  // ---------- the app ----------
  'guide-data': { title: 'Your data and account', line: 'Sync, backup, and using the app offline', html: ()=> `
    <p>Without an account, your training is saved only on this device. Lose the device or clear the browser, and what isn't in a backup is gone. Make an account at the top of <i>You</i>, with Google, and it is saved online and follows you between your phone and your laptop.</p>
    ${heading('The cloud at the top')}
    ${list(icon('cloud-check', 's') + ' <b>A check:</b> everything is saved in your account.',
      icon('cloud-up', 's') + ' <b>An arrow:</b> it is on its way, or waiting for a signal.',
      icon('cloud-off', 's') + ' <b>A line through it:</b> your data is on this device only.',
      icon('alert-circle', 's') + ' <b>A red circle:</b> something needs you. Tap it.')}
    <p>With no signal the app still works. What you log stays on the device and uploads later.</p>
    ${heading('Backup')}
    <p><i>Backup</i> saves one file that you can restore from at any time. Without an account, the app reminds you now and then.</p>
    ${heading('Install it as an app')}
    <p>On an iPhone, open it in Safari and choose <i>Share</i>, then <i>Add to Home Screen</i>. Open it from the icon once while you have a signal, and wait for <i>Saved for offline use</i>. From then on it opens with no connection. When a newer version is ready, a line on Today says so.</p>
    <p>The installed app keeps its own data, apart from the browser tab you had before. To bring your training over, sign in on both, or use <i>Download backup</i> in the old one and <i>Restore from file</i> in the new one.</p>
    ${heading('Privacy')}
    <p><a href="privacy.html">What the app saves, who can see it and how to delete it</a>. <i>Account and sync</i> can delete your account and its cloud data, or everything saved on this device.</p>`, to: [['sync', 'Account and sync'], ['backup', 'Backup']] },
  'guide-phone': { title: 'Watch, theme, text size and motion', line: 'What the app does with your watch and your phone', html: ()=> `
    <p><b>Watch.</b> You type a watch's numbers in by hand, if you want them charted, because Garmin doesn't let a personal app read its data. Choose your watch, and the check-in uses the names in its app. With <i>No watch</i> it has no boxes for numbers.</p>
    <p><b>Theme.</b> Breakside is dark until you pick <i>Light</i> in <i>You</i>, which is easier to read in bright sun. <i>Same as phone</i> changes along with your phone. Each phone keeps its own.</p>
    <p><b>Text size.</b> The app follows your phone's own, up to twice the usual. Change it in your phone's settings.</p>
    <p><b>Vibration.</b> On most Android phones, and on iPhones where Safari allows it, you feel a small buzz when you tick an exercise, save a set or finish a day. Where your phone can do it, <i>Vibration on taps</i> in <i>You</i> turns it off.</p>
    <p><b>Motion.</b> Things move from where they were to where they go, so that you can see what changed. A tap always counts while they do. If your phone is set to reduce motion, nothing moves.</p>`, to: [['watch', 'Watch'], ['theme', 'Theme'], ['buzz', 'Vibration']] }
};
const GUIDE_GROUPS = [
  ['Every day', ['guide-today', 'guide-workout', 'guide-check-in', 'guide-change']],
  ['When something hurts', ['guide-limits', 'guide-away']],
  ['Your plan', ['guide-games', 'guide-week', 'guide-pillars', 'guide-season', 'guide-events', 'guide-goal', 'guide-equipment']],
  ['Getting better', ['guide-lifting', 'guide-stages', 'guide-tests', 'guide-score']],
  ['The app', ['guide-data', 'guide-phone']]
];
export const isGuidePage = name => name === 'guide' || !!GUIDE_PAGES[name];
export const guideListHtml = () => GUIDE_GROUPS.map(([group, names])=>'<section class="list"><h3 class="quiet">' + group + '</h3>' + names.map(name=>'<button type="button" class="row tap" id="' + name + '"><span class="main"><b>' + GUIDE_PAGES[name].title + '</b><span class="quiet">' + GUIDE_PAGES[name].line + '</span></span>' +
  icon('chevron-right', 's') + '</button>').join('') + '</section>').join('');
// The ways to what it is about: a page, or the limits' own sheet. Some settings are only on some phones, or at some stages.
const isThere = ([name]) => !YOU_PAGES[name] || !YOU_PAGES[name].when || YOU_PAGES[name].when();
const waysHtml = ({ to = [], limits }) => limits || to.some(isThere) ? '<div class="acts">' + (limits ? '<button type="button" class="button" id="guide-to-limits" data-open-limits aria-haspopup="dialog">Set limits</button>' : '') + to.filter(isThere).map(([name, words])=>'<button type="button" class="button" id="guide-to-' + name + '" data-to="' + name + '">' + words + '</button>').join('') + '</div>' : '';
export const guidePageHtml = name => '<div class="guide">' + GUIDE_PAGES[name].html() + waysHtml(GUIDE_PAGES[name]) + '</div>';
let drawnGuide = '';
// `name` is 'guide' for the list, or a topic. Nothing here changes by itself, so a redraw leaves what is being read alone.
export function renderGuide(name){
  const el = $('#panel-guide'), page = GUIDE_PAGES[name];
  const html = '<h2 class="title-m" id="guide-title" tabindex="-1">' + (page ? page.title : 'How Breakside works') + '</h2>' + (page ? guidePageHtml(name) : guideListHtml());
  if(html === drawnGuide) return;
  drawnGuide = html;
  el.innerHTML = html;
  $$('.row', el).forEach(row=>{ row.onclick = ()=> openPage(row.id); });
  $$('[data-to]', el).forEach(b=>{ b.onclick = ()=> openPage(b.dataset.to); });
}
