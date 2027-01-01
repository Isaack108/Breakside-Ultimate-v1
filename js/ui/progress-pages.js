// The pages behind Progress: the training score, lifts, tests and their form, your stage, check-ins and history. Each row
// of the tab opens one. They draw what was saved and plan nothing.
import { findExercise } from '../data.js';
import { addDays, esc, formatShort, mondayOf } from '../util.js';
import { activities, events, overloadLog, settings, todayStr } from '../storage/state.js';
import { BUILD_STEPS, JUMP_SESSIONS_REQUIRED, nextStep, openSteps, stepsWait } from '../engine/build.js';
import { hasGym } from '../engine/equipment.js';
import { goBackTo, LANDING_SESSIONS_REQUIRED, landingResult, overrideToBuild, tierGateStatus } from '../engine/fitness-tests.js';
import { barbellsAgreed } from '../engine/lifting.js';
import { isAdvanced, isBuild } from '../engine/limits.js';
import { BUILD_WEEKS_REQUIRED, sessionsDone, TRAINED_WEEK } from '../engine/scoring.js';
import { FLYING_NEEDS } from '../engine/speed.js';
import { pastDays, readOnce, scoreWeeks, streakHold } from '../engine/streak.js';
import { epley1RM } from '../engine/volume.js';
import { activityFacts, deleteActivity, openActivity } from './activities.js';
import { renderBank } from './bank.js';
import { lineChartHtml, wireCharts } from './chart.js';
import { checkInChartHtml } from './check-in-chart.js';
import { $, $$, choose } from './dom.js';
import { icon } from './icons.js';
import { arrive, watch } from './motion.js';
import { activePanel, openPage, rerenderActive } from './panels.js';
import { noteWaiting } from './progress.js';
import { MAIN_LIFTS } from './rest-timer.js';
import { followTests, gateNote, planForTests, testFormHtml, testsPageHtml, testsShut, wireTestForm, wireTestsPage } from './tests.js';
import { spanOf, weekName } from './week-words.js';
import { answerOnToday, COUNTS } from './weeks-on-plan.js';
import { keepReasons, wireWhys } from './why.js';

export const WAITING = 'Your training history is still loading.';
const infoButton = (key, label) => '<button type="button" class="round" data-why="' + key + '" aria-haspopup="dialog" aria-label="' + esc(label) + '">' + icon('info-circle') + '</button>';
// What a page is about in one sentence, with the rest behind its info button.
function leadHtml(key, words, title, paras){
  keepReasons(key, title, paras);
  return '<div class="page-lead"><p>' + words + '</p>' + infoButton(key, title) + '</div>';
}

// ---------- the training score ----------
const SCORE_SHOWN = 12;   // weeks
// The chart's points: the score after each finished week that has one. Null while the history loads.
export function scoreLine(){
  const weeks = readOnce(()=>scoreWeeks(SCORE_SHOWN));
  if(!weeks) return null;
  const points = weeks.filter(w=>w.score !== null).map(w=>({ date: addDays(w.monday, 6), v: w.score, say: String(w.score) })), lowest = Math.min(50, ...points.map(p=>p.v));
  // The scale ends at 100, so a small change looks small.
  return { weeks, points, range: [lowest, 100], from: points.length ? points[0].date : todayStr, to: points.length ? points[points.length - 1].date : todayStr };
}
const WEEK_RESULTS = { on: 'On plan', missed: 'Not on plan', held: 'Kept your count', free: 'Didn\'t count' };
function scorePageHtml(){
  const line = scoreLine(), held = line && streakHold();
  if(!line) return '<p class="quiet">' + WAITING + '</p>';
  const lead = leadHtml('score', 'How much of your plan you did in the last four weeks. <b>Days you are ill, hurt or away never lower it,</b> once the app knows.', 'What counts', [
    'It counts lifts, speed and injury prevention, out of 100. Extra work adds nothing, and there is no target to reach.'].concat(COUNTS, 'A week that kept your count neither added to it nor ended it, such as one with a few days you were away. What was planned in it still counts for the score.'));
  if(held) return lead + '<p class="score-held"><b class="weeks-held">On hold</b></p><p>Say what kept you away, and your score is back.</p><div class="acts"><button type="button" class="button" data-weeks-ask>Answer</button></div>';
  if(!line.points.length) return lead + '<p class="quiet">It starts after your first full week.</p>';
  return lead + lineChartHtml({ key: 'score', label: 'Training score', ...line, ends: line.range.map(String) }) +
    '<section class="list"><h3 class="heading">Your weeks</h3>' + line.weeks.slice().reverse().map(w=>'<div class="row"><span class="main"><b>' + spanOf(w.monday, addDays(w.monday, 6)) + '</b><span class="quiet">' + WEEK_RESULTS[w.result] + '</span></span>' +
      (w.share === null ? '' : '<b class="number">' + Math.round(100 * w.share) + '%<small>done</small></b>') + '</div>').join('') + '</section>';
}

// ---------- lifts ----------
// Each lift that was logged with a weight: the best estimate of each day, the best of all, the latest of equal ones, and the days newest first. The
// lift done last comes first.
export function liftTrends(){
  const byLift = {};
  Object.keys(overloadLog).sort().forEach(date=>Object.values(overloadLog[date]).forEach(({ exId, w, reps, rpe })=>{
    const v = epley1RM(w, reps, rpe), days = byLift[exId] || (byLift[exId] = []), last = days[days.length - 1];
    if(v == null) return;
    if(!last || last.date !== date) days.push({ date, v, w, reps, rpe }); else if(v > last.v) Object.assign(last, { v, w, reps, rpe });
  }));
  return Object.entries(byLift).filter(([, days])=>days.length).map(([id, days])=>{
    const points = days.map(x=>({ date: x.date, v: x.v, say: String(x.v) }));
    return { id, name: (findExercise(id) || { name: id }).name, days: days.slice().reverse(), best: days.reduce((a, b)=>b.v >= a.v ? b : a), line: { points, from: days[0].date, to: days[days.length - 1].date } };
  }).sort((a, b)=>b.line.to.localeCompare(a.line.to) || b.best.v - a.best.v);
}
// The strongest squat or trap-bar pull, or undefined.
export const bestMainLift = lifts => lifts.filter(l=>MAIN_LIFTS.indexOf(l.id) >= 0).sort((a, b)=>b.best.v - a.best.v)[0];
const setWords = x => x.w + ' × ' + x.reps + (x.rpe ? ', ' + x.rpe + '/10' : '');
const LIFT_DAYS = 6;   // how many days of a lift are listed
let openLift = null;   // the one that is open, or '' for none
function liftHtml(l, open){
  return '<section class="lift' + (open ? ' open' : '') + '" data-part="lift-' + esc(l.id) + '"><button type="button" class="row tap" id="lift-' + esc(l.id) + '" data-lift="' + esc(l.id) + '" aria-expanded="' + open + '">' +
      '<span class="main"><b>' + esc(l.name) + '</b><span class="quiet">' + esc(setWords(l.best)) + ', ' + formatShort(l.best.date) + '</span></span><b class="number">' + l.best.v + '<small>one rep</small></b><span class="turns">' + icon('chevron-right', 's') + '</span></button>' +
    '<div class="lift-body" data-fold="lift-' + esc(l.id) + '">' + lineChartHtml({ key: 'lift-' + l.id, label: 'Estimated for one rep', ...l.line }) +
      '<div class="table-box" tabindex="0" role="region" aria-label="' + esc(l.name) + ', last days"><table class="table"><tr><th>Date</th><th>Set, how hard</th><th>One rep</th></tr>' + l.days.slice(0, LIFT_DAYS).map(x=>'<tr><td>' + formatShort(x.date) + '</td><td>' + esc(setWords(x)) + '</td><td>' + x.v + '</td></tr>').join('') + '</table></div></div></section>';
}
function liftsPageHtml(){
  const lifts = liftTrends(), main = bestMainLift(lifts);
  if(!lifts.length) return '<p>None logged yet. On a strength day, open a lift on Today, and save the weight, the reps and how hard it was.</p>';
  if(!lifts.some(l=>l.id === openLift)) openLift = openLift === '' ? '' : lifts[0].id;
  return leadHtml('lifts', 'The most you could lift once, worked out from your sets.', 'Reading your lifts', [
      'Week 3 should be heavier than week 1 at the same effort. If it isn\'t, your weights aren\'t going up. On the first lifts, they should climb as every set reaches 10 reps.',
      'How hard is out of 10: 10 is nothing left, 9 is one more rep, 8 is two more.', 'Next to your bodyweight, your best squat or trap-bar lift unlocks nothing. Watch the trend.']) +
    // The app starts with a guess of the player's bodyweight, so it says what it used.
    (!main ? '' : !settings.bodyweight ? '<div class="acts"><button type="button" class="link" id="lifts-body">Add your bodyweight to compare</button></div>' : '<div class="weeks-count ratio"><b class="weeks-number">' + (main.best.v / settings.bodyweight).toFixed(1) + '×</b><span class="weeks-words">your<br>bodyweight</span></div>' +
      '<div class="ratio-from"><p class="quiet">Your best ' + esc(main.name) + ', for a bodyweight of ' + esc(settings.bodyweight) + ' lb</p><button type="button" class="link" id="lifts-body">Change your bodyweight</button></div>') +
    lifts.map(l=>liftHtml(l, l.id === openLift)).join('');
}
function wireLifts(el){
  $$('[data-lift]', el).forEach(b=>{ b.onclick = ()=>{ openLift = openLift === b.dataset.lift ? '' : b.dataset.lift; renderProgressPage('lifts'); }; });
  const body = $('#lifts-body', el);
  if(body) body.onclick = ()=>openPage('body');
}

// ---------- your stage ----------
const STAGE_LIST = [
  { key: 'foundation', name: 'Foundation', about: 'The base: lifts, sprints and clean landings' },
  { key: 'build', name: 'Build', about: 'Harder jumps, faster sprints, full-speed cuts and 180° turns, one at a time' },
  { key: 'advanced', name: 'Advanced', about: 'All-out sprints, depth jumps, lift-and-jump pairs and live layout D' }
];
const stageAt = () => isAdvanced() ? 2 : isBuild() ? 1 : 0;
export const stageNow = () => ({ ...STAGE_LIST[stageAt()], last: isAdvanced() });
// The three stages as a throw that rises, with the disc at this one.
export function stageSparkHtml(){
  const at = [[9, 23], [36, 16], [63, 8]], now = stageAt();
  return '<svg class="spark stage-spark" viewBox="0 0 72 30" aria-hidden="true"><path d="M9 23L36 16L63 8"/>' + (now ? '<polyline pathLength="1" points="' + at.slice(0, now + 1).map(p=>p.join()).join(' ') + '"/>' : '') +
    at.map(([x, y], i)=>i < now ? '<circle class="full" cx="' + x + '" cy="' + y + '" r="3"/>' : i > now ? '<circle cx="' + x + '" cy="' + y + '" r="3"/>' : '').join('') +
    '<g class="chart-disc" transform="translate(' + at[now].join(' ') + ')"><ellipse rx="7" ry="3.2" transform="rotate(-20)"/></g></svg>';
}
// What the next stage asks for, each with how far it has come.
export function stageNeeds(gate){
  const check = landingResult(gate.last), need = (name, have, of) => ({ name, have, of, met: have >= of });
  return [need('Trained weeks', gate.prog.gateWeeks, gate.weeksNeeded)]
    .concat(gate.stage === 'advanced' ? need('Of them in Build', gate.prog.buildWeeks, BUILD_WEEKS_REQUIRED) : [], need('Lifting sessions', gate.lifts, gate.liftsNeeded), need('Landing sessions', gate.landings, LANDING_SESSIONS_REQUIRED),
      gate.stage === 'advanced' ? need('One-leg jump days, last 6 weeks', gate.jumps, JUMP_SESSIONS_REQUIRED) : [],
      { name: gate.stage === 'advanced' ? 'Landing check, with the box drills' : 'Landing check', word: !check.check ? 'Not done' : check.check === 'unclean' ? 'Not clean yet' : check.box === 'clean' ? 'Clean, with box' : 'Clean', met: gate.checkMet });
}
const needHtml = n => '<div class="need"><div><span>' + n.name + '</span>' + (n.word ? '<b class="word">' + n.word + '</b>' : '<b class="number">' + Math.min(n.have, n.of) + '/' + n.of + '</b>') + (n.met ? '<span class="met">' + icon('check', 's') + '<span class="sr-only">Done</span></span>' : '') + '</div>' +
  (n.word ? '' : '<div class="bar"><i data-bar="' + n.name + '" style="width:' + Math.min(100, Math.round(100 * n.have / n.of)) + '%"></i></div>') + '</div>';
// What Build has added so far, and what comes next.
export function buildStepsHtml(){
  if(!isBuild()) return '';
  if(stepsWait(addDays(todayStr, 1))) return '<p>Nothing new joins the plan until your landing check is clean and you have done four landing sessions.</p>';
  const open = openSteps(todayStr), next = nextStep(todayStr);
  return '<ul class="build-steps">' + BUILD_STEPS.map(s=>{
    const on = open.indexOf(s.key) >= 0;
    return '<li' + (on ? ' class="on"' : '') + '>' + icon(on ? 'check' : 'lock', 's') + '<span>' + (on ? '<span class="sr-only">Started: </span>' : '') + esc(s.label.charAt(0).toUpperCase() + s.label.slice(1)) + (s === next ? '<b class="now">' + (on ? ' New now' : ' Next') + '</b>' : '') + '</span></li>';
  }).join('') + '</ul>' +
    '<p>One new kind of work at most joins each week, once you have done the one before. None starts in the five days before a tournament' + (next && next.key === 'fast' ? '. Faster flying sprints also need two relaxed flying sessions in the last six weeks' : '') + '.</p>';
}
function stagePageHtml(){
  const gate = tierGateStatus(), at = stageAt(), { prog } = gate, { accelerations } = sessionsDone(), percent = n => Math.round(100 * n) + '%', extra = prog.weeksLogged - prog.gateWeeks;
  const since = i => i !== at ? '' : isAdvanced() && settings.tierUnlockedAt ? 'You are here since ' + formatShort(settings.tierUnlockedAt) : 'You are here';
  const inside = i => (i === at && i === 1 ? buildStepsHtml() : '') + (i === at + 1 ? '<div class="needs"><h3 class="heading">What it needs</h3>' + stageNeeds(gate).map(needHtml).join('') + '<p>' + esc(gateNote(gate)) + '</p></div>' : '');
  const flying = !isAdvanced() && (prog.adherentWeeks < FLYING_NEEDS.weeks || accelerations < FLYING_NEEDS.sessions);
  return leadHtml('stage', 'Harder work needs a base first: enough training, and landings that someone has seen are clean.', 'What counts as a trained week', [
      'One in which you tick at least ' + percent(TRAINED_WEEK.share) + ' of its lifts, speed and injury prevention, and half of each, over two days or more with a lift or speed exercise among them.',
      'Toward the next stage it also needs an acceleration session and a landing session with a one-leg landing.',
      'Recovery, throwing, arm care and conditioning don\'t affect it. A practice\'s warm-up, landings and Nordics do, so tick them.']) +
    '<ol class="stops stages">' + STAGE_LIST.map((s, i)=>'<li class="stop mark' + (i < at ? ' done' : '') + '" data-part="stage-' + s.key + '"><div class="line"><span class="node' + (i === at ? ' next' : '') + '">' + icon(i < at ? 'check' : i === at ? 'map-pin' : 'lock', 's') + '</span>' +
      '<div class="line-name">' + (i === at ? '<span class="now">' + since(i) + '</span>' : '') + '<b class="title-s">' + s.name + '</b><span class="quiet">' + s.about + '</span></div></div>' + inside(i) + '</li>').join('') + '</ol>' +
    (extra > 0 && !isAdvanced() ? '<p class="quiet">' + extra + ' finished week' + (extra === 1 ? '' : 's') + ' did not count toward the next stage.</p>' : '') +
    (!flying ? '' : '<div class="row"><span class="main"><b>Acceleration sessions</b><span class="quiet">Relaxed flying sprints come after ' + FLYING_NEEDS.sessions + ' of them and ' + FLYING_NEEDS.weeks + ' trained weeks</span></span><b class="number">' + accelerations + '<small>done</small></b></div>') +
    '<div class="acts stage-ways">' + (isAdvanced() ? '<button type="button" class="button plain" data-stage-down="build">Return to Build</button>' : '') +
      (isAdvanced() || isBuild() ? '<button type="button" class="button plain" data-stage-down="foundation">Return to Foundation</button>' : '<button type="button" class="button plain" id="stage-skip">Skip to Build</button>') + '</div>';
}
const CANCEL_STAGE = { label: 'Cancel', value: false, cls: 'cancel' };
function wireStage(el){
  const changed = async ()=>{ renderBank(); await rerenderActive(); }, skip = $('#stage-skip', el);
  if(skip) skip.onclick = async ()=>{
    if(!await choose('Start Build now?', '<p>It skips the trained weeks and the lifting sessions. Only do this if you have trained like this for years.</p><p>You still need a clean landing check and four landing sessions before anything new joins the plan.</p>', [{ label: 'Start Build', value: true, cls: 'confirm' }, CANCEL_STAGE])) return;
    await overrideToBuild();
    await changed();
  };
  $$('[data-stage-down]', el).forEach(b=>{ b.onclick = async ()=>{
    const stage = b.dataset.stageDown, name = stage === 'build' ? 'Build' : 'Foundation';
    if(!await choose('Return to ' + name + '?', (stage === 'build' ? '<p>Advanced exercises leave the plan. To come back you will need a new clean landing check, with the box drills.</p>' : '<p>Harder jumps, sprints and cuts leave the plan. To come back you will need a new clean landing check.</p>') +
      (barbellsAgreed() && hasGym() ? '<p>Your lifts stay on barbells, with a heavy week in most waves. You can go back to the first lifts in You, under Lifting steps.</p>' : ''), [{ label: 'Return', value: true, cls: 'confirm' }, CANCEL_STAGE])) return;
    await goBackTo(stage);
    await changed();
  }; });
}

// ---------- history ----------
export const HISTORY_SHOWN = 28;
// Today and the four weeks up to it, from a Monday: { date, state, full, done, owed, played, event, acts }. `state` is null without a record.
export function historyDays(){
  const from = addDays(mondayOf(todayStr), 7 - HISTORY_SHOWN), past = readOnce(()=>pastDays(from)), out = [];
  for(let i = 0; i < HISTORY_SHOWN; i++){
    const date = addDays(from, i), r = past[date];
    out.push({ date, state: r ? r.state : null, full: !!r && (r.played ? r.state !== 'excused' : r.state === 'done' && r.done >= r.owed), played: !!r && r.played, event: events.find(e=>date >= e.start && date <= e.end), done: r ? r.done : 0, owed: r ? r.owed : 0, acts: activities.filter(a=>a.date === date) });
  }
  return out;
}
const DAY_RESULTS = { done: 'Done', free: 'Nothing planned', excused: 'Doesn\'t count', missed: 'Not done' };
const resultWords = d => d.date === todayStr ? 'Today' : d.event ? esc(d.event.name) : d.played ? 'Practice or game' : d.state === 'excused' ? d.acts.length ? 'Your own training' : DAY_RESULTS.excused : d.state === 'done' && d.done < d.owed || d.state === 'missed' && d.done ? 'Partly done' : DAY_RESULTS[d.state] || 'Not used yet';
const historyRowHtml = d => '<button type="button" class="row tap" id="history-' + d.date + '" data-day="' + d.date + '"><span class="main"><b>' + formatShort(d.date) + '</b><span class="quiet">' + resultWords(d) + '</span></span>' +
  (d.full ? '<span class="met">' + icon('check', 's') + '</span>' : d.done && d.owed && d.date < todayStr ? '<b class="number">' + d.done + '/' + d.owed + '</b>' : '') + icon('chevron-right', 's') + '</button>';
const activityHtml = (a, dated) => '<div class="row activity" data-part="activity-' + esc(a.id) + '"><span class="main"><b>' + esc(a.type) + '</b><span class="quiet">' + esc([dated ? formatShort(a.date) : '', a.name, activityFacts(a)].filter(Boolean).join(', ')) + '</span></span>' +
  '<button type="button" class="round" data-activity="' + esc(a.id) + '" aria-label="Delete ' + esc(a.type) + ' on ' + formatShort(a.date) + '">' + icon('x') + '</button></div>';
const OLDER_SHOWN = 20;
function historyPageHtml(){
  const days = historyDays(), from = days[0].date, older = activities.filter(a=>a.date < from || a.date > todayStr).sort((a, b)=>b.date.localeCompare(a.date)).slice(0, OLDER_SHOWN), mondays = [...new Set(days.map(d=>mondayOf(d.date)))].reverse();
  return leadHtml('history', 'Tap a day to open it. Ticks you forgot still count for 13 days.', 'What a missed day does', [
      'A training day with nothing ticked by its end counts as missed. Missed sessions can make their own week and the next two smaller, so you don\'t jump back into work you haven\'t built up to. They count for half toward spotting a recovery week.',
      'Medium or harder games and practices count as played on their own. Only the recovery work on those days is optional. A casual pickup day still has work that counts.',
      'The days of rest before and after a tournament are never missed. If you can\'t train, mark the day off: that is always cleaner than leaving it blank.']) +
    mondays.map(m=>{
      const shown = days.filter(d=>mondayOf(d.date) === m && d.date <= todayStr && (d.state || d.acts.length || d.date === todayStr)).reverse();
      return shown.length ? '<section class="list"><h3 class="heading">' + weekName(m) + '</h3>' + shown.map(d=>historyRowHtml(d) + d.acts.map(a=>activityHtml(a)).join('')).join('') + '</section>' : '';
    }).join('') +
    (older.length ? '<section class="list"><h3 class="heading">Other activities</h3>' + older.map(a=>activityHtml(a, true)).join('') + '</section>' : '') +
    '<p class="quiet">Tracking since ' + formatShort(settings.foundationStart) + '.</p>' +
    '<div class="dock"><button type="button" class="button main" id="activity-add">Add an activity</button></div>';
}
function wireHistory(el){
  $$('[data-day]', el).forEach(b=>{ b.onclick = ()=>openPage('date', b.dataset.day); });
  $$('[data-activity]', el).forEach(b=>{ b.onclick = ()=>deleteActivity(b.dataset.activity); });
  $('#activity-add', el).onclick = openActivity;
}

// ---------- the pages ----------
const checkInsPageHtml = () => '<p>Your last four weeks. Only your two answers, how you feel and how sore you are, change a day.</p>' + (checkInChartHtml(todayStr) || '<p class="quiet">None in the last four weeks. Days without one are full sessions.</p>');
// `load` gets what the page needs first, and is given to `html`.
const PROGRESS_PAGES = {
  score: { title: 'Training score', html: scorePageHtml },
  lifts: { title: 'Lifts', html: liftsPageHtml, wire: wireLifts },
  tests: { title: 'Tests', load: ()=>planForTests(), html: plan => testsPageHtml(plan), wire: el => wireTestsPage(el) },
  'test-form': { title: 'Landing check and tests', load: ()=>planForTests(), html: ({ d }) => { const closed = testsShut(d); return testFormHtml(closed, followTests(closed)); }, wire: el => wireTestForm(el) },
  stage: { title: 'Your stage', html: stagePageHtml, wire: wireStage },
  'check-ins': { title: 'Check-ins', html: checkInsPageHtml },
  history: { title: 'History', html: historyPageHtml, wire: wireHistory }
};
export const isProgressPage = name => !!PROGRESS_PAGES[name];
let drawnProgressPage = '';
export async function renderProgressPage(name){
  const el = $('#panel-progress-page'), page = PROGRESS_PAGES[name], titleHtml = '<h2 class="title-m" id="progress-title" tabindex="-1">' + page.title + '</h2>', isNew = drawnProgressPage !== name;
  // Its name is there at once, and nothing of the page before it.
  if(isNew){ el.innerHTML = titleHtml; drawnProgressPage = name; }
  const loaded = page.load ? await page.load() : null;
  if(activePanel() !== name || drawnProgressPage !== name) return;   // another one was asked for meanwhile
  // A number is being typed here: what it is about is read again when it is saved.
  const typing = document.activeElement;
  if(!isNew && typing && el.contains(typing) && typing.tagName === 'INPUT') return;
  noteWaiting();
  const play = isNew ? ()=>{} : watch(el), keyboard = !!typing && el.contains(typing);
  el.innerHTML = titleHtml + page.html(loaded);
  if(page.wire) page.wire(el);
  wireCharts(el);
  wireWhys(el);
  $$('[data-weeks-ask]', el).forEach(b=>{ b.onclick = answerOnToday; });
  play();
  // What it was on is gone, such as an activity that was deleted, or its name that was there first.
  if(keyboard && !el.contains(document.activeElement)) $('#progress-title').focus({ preventScroll: true });
}
export const progressPageArrives = () => arrive($('#panel-progress-page'));
