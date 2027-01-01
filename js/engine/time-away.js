// Coming back after time away, illness or injury: how long the player was away, which week
// of the return they are in, and what hard work is still waiting. The rules are in
// docs/training-principles.md ("Coming back"). Applied on top of the planned week, like a
// check-in: see placeReturn in planner.js and applyCheckIn in check-in.js.
import { findCategory } from '../data.js';
import { addDays, daysBetween, formatShort, mondayOf } from '../util.js';
import {
  activities, checklistCache, compliance, loadDateStatus, loadDayChecklist, loadDayOverrides, loadReadiness, overloadLog, overridesCache, progressionStart, readinessCache,
  RETAIN_DAYS, settings, todayStr
} from '../storage/state.js';
import { historyMode } from '../storage/sync.js';
import { getEventPhase, playsOn, sessionOn } from './calendar.js';
import { goalLeavesFree } from './goals.js';
import { exerciseBlocked, isAdvanced, isBuild } from './limits.js';
import { getReadinessScale, isTrimmed, saidIll, saidPain } from './readiness.js';
import { boxCleanSince, checkCleanSince, landingsKeptSmall, oneLegLandingsOff, retestOn, uncleanCheck, uncleanFor } from './fitness-tests.js';
import { isPostDay, postWeeksBefore } from './season.js';
import { hasThrown } from './throwing.js';

// Empty days before the app asks, before a two-week return, a four-week one, and before
// Advanced's reactive jumps also wait for a landing check.
const GAP = 5, GAP_WITH_REST = 7, LONG_GAP = 14, LONGER_GAP = 28, LANDING_CHECK_GAP = 56;
const LANDING_CHECK_AFTER = 21;   // days back before that check counts
// The share of the sets each week, by how many weeks the return takes.
const SHARES = { 1: [0.5], 2: [0.5, 0.7], 4: [0.5, 0.7, 0.8, 0.9] };
const FLYING_FROM = { 1: 1, 2: 1, 4: 2 }, HARD_FROM = { 1: 1, 2: 2, 4: 3 };
const POST_SHARE = 0.67;          // of the sets and minutes in the easy weeks after a season
// How long the return after those weeks takes. One is all a gap between two close seasons has.
const weeksBackFrom = easyWeeks => easyWeeks >= 4 ? 4 : easyWeeks >= 2 ? 2 : 1;
// How long it will take if the player follows the plan until `until`, after `easyWeeks` of them.
export function returnAhead(easyWeeks, until){
  const st = standings([])[todayStr], gone = awayDays(st) ? st.idle + daysBetween(todayStr, until) + 1 : 0;
  return Math.max(weeksBackFrom(easyWeeks), st.ret ? st.ret.weeks : 0, gone >= LONGER_GAP ? 4 : 0);
}
// Whether the player is still in those weeks or in the return after them.
export function afterSeason(){
  const { ret } = standings([])[todayStr];
  return isPostDay(todayStr) || !!(ret && ret.season);
}
const JUST_BACK = 7;              // days after a two-week return with throwing still short
const WEEK_NEEDS = 2;             // days trained for a week of the return to count
const TRAINED_LASTS = 14;         // days "I kept training" holds without a tick
const NOTHING_LOGGED = 14;        // days with only unticked practices before they count as time away by themselves
const SILENT = 7;                 // and before the app asks, which changes nothing until there is an answer
const ASK_AGAIN = 14;             // days after an answer before that question comes again
const SPELL = 3;                  // days in a row with nothing ticked that the streak asks about

const start = () => ({ started:false, idle:0, resting:0, free:0, unlogged:0, silent:0, answered:false, toldOn:null, ret:null, ill:0, hurt:null, answeredOn:null, accelerate:false, jumpsFrom:null, shortEnd:null });
const awayDays = st => st.idle >= GAP ? st.idle : 0;
export const isAway = st => awayDays(st) > 0;
const longer = (ret, days) => Math.max(ret ? ret.weeks : 0, days >= LONGER_GAP ? 4 : 2);
// The return a player is in, counting one that starts today.
const returnNow = st => awayDays(st) >= LONG_GAP ? { weeks: longer(st.ret, st.idle), week: 0 } : st.ret;

// ---------- the walk through the days on record ----------
// Everything the walk reads, however long ago: without it, a hold from an old pain check-in
// would depend on which weeks have been looked at.
export async function loadReturnHistory(){
  for(let date = firstDay(); date <= todayStr; date = addDays(date, 1)){
    await loadReadiness(date);
    await loadDateStatus(date);
    if(!checklistCache[date]) await loadDayChecklist(date);
    // Which lifts were really done decides the lifting step.
    if(hasTicks(date) && !overridesCache[date]) await loadDayOverrides(date);
  }
}
const oldestDay = () => addDays(todayStr, -RETAIN_DAYS);
const firstDay = () => progressionStart > oldestDay() ? progressionStart : oldestDay();
// What a past day held. `logged` is anything ticked, an activity or a set; `session` is a practice, game or tournament on the calendar, ticked or not.
const hasTicks = date => (checklistCache[date] || new Set()).size > 0;
const wasTicked = date => hasTicks(date) || ['od', 'sd', 'vd'].some(k=>((compliance[date] || {})[k] || 0) > 0);
function pastDay(date, active){
  const c = compliance[date], phase = getEventPhase(date), ticked = wasTicked(date);
  const isEvent = !!phase && phase.phase === 'event';
  return { event: isEvent, logged: ticked || active.has(date) || (!!c && (c.status === 'external' || (c.status !== 'played' && c.d > 0))),
    session: isEvent || (c ? c.status === 'played' : playsOn(date)), rest: isPostDay(date) || (!!phase && !isEvent), free: !!c && c.status === 'none' && !c.p && !((readinessCache[date] || {}).logged && isTrimmed({ readinessScale: getReadinessScale(readinessCache[date]) })) && goalLeavesFree(mondayOf(date)), accelerated: !!c && !!c.acc };
}
// The Monday after the easy weeks at the end of a season starts a return, however much of them
// the player did, because none of them had a sprint or a jump.
function noteSeasonOver(st, date){
  const weeks = date === mondayOf(date) ? postWeeksBefore(date) : 0;
  if(!weeks) return;
  st.ret = { weeks: Math.max(st.ret ? st.ret.weeks : 0, weeksBackFrom(weeks)), week: 0, from: date, days: 0, loggedDays: 0, season: weeksBackFrom(weeks) };
  st.accelerate = true;
}
// What was said that day: an answer to "What kept you away?", and a limit on the legs
// cleared. The day itself is eased by it too. An answer keeps the length the player gave,
// or takes it from the days on record, which can still change when another device's arrive.
function noteAnswers(st, date){
  noteSeasonOver(st, date);
  const answer = (settings.timeAway || {})[date];
  if(answer) st.toldOn = date;
  if(answer && answer.why === 'trained'){
    // The easy weeks after a season had no sprints or jumps, whatever else the player did.
    const over = st.ret && st.ret.season ? { ret: Object.assign({}, st.ret, { weeks: st.ret.season, week: Math.min(st.ret.week, st.ret.season - 1) }), accelerate: st.accelerate } : {};
    Object.assign(st, start(), { started:true, toldOn: date, idle: GAP - TRAINED_LASTS, hurt: st.hurt === 'answer' ? null : st.hurt }, over);
  } else if(answer){
    if(answer.asked && answer.days >= GAP) st.idle = Math.max(st.idle, answer.days);
    else if(!awayDays(st) && st.unlogged >= NOTHING_LOGGED) st.idle = st.unlogged;
    if(answer.why === 'ill') st.ill = 2;
    if(answer.why === 'injured') st.hurt = 'answer';
    st.answered = st.started = true;
    st.answeredOn = date;
    st.unlogged = 0;
  }
  if(settings.sprintsBackOn === date) st.hurt = 'limit';
}
function closeDay(st, date, day){
  if(day.logged){
    if(awayDays(st) >= LONG_GAP){
      st.ret = { weeks: longer(st.ret, st.idle), week: 0, from: date, days: 0, loggedDays: 0, season: st.ret && st.ret.season };
      st.accelerate = true;
      if(st.idle >= LANDING_CHECK_GAP) st.jumpsFrom = date;
    }
    if(st.ill) st.ill--;
    Object.assign(st, { started:true, idle:0, resting:0, free:0, unlogged:0, silent:0, answered:false });
  } else {
    if(st.started && !isPostDay(date)) st.unlogged++;
    // Saying how hard a practice was says that the player was there.
    if((readinessCache[date] || {}).sessionRpe != null) st.silent = 0; else if(st.started && !day.rest && !day.event) st.silent++;
    if(day.session){
      st.started = true;
      // A practice nobody ticked keeps a gap short, but can't end one of two weeks or more:
      // a repeating schedule goes on while its player is away or ill.
      if(awayDays(st) < LONG_GAP){ st.idle = Math.min(st.idle, 0); st.resting = st.free = 0; st.answered = false; }
    } else if(st.started){
      // Rest around a tournament or after a season is the plan, so it only counts once a gap has started.
      // So do the days a training goal leaves empty, or one missed session could look like a gap: they
      // start one only once a week has passed with nothing.
      if(awayDays(st)) st.idle++;
      else {
        if(day.rest) st.resting++; else if(day.free) st.free++; else st.idle++;
        if(st.idle >= GAP || (st.free && st.idle + st.free >= GAP_WITH_REST)){ st.idle += st.resting + st.free; st.resting = st.free = 0; }
      }
    }
  }
  if(day.accelerated){ st.hurt = null; st.accelerate = false; }
  noteCheckIn(st, date);
  noteLateAnswers(st, date);
  if(day.logged && !st.ret && !st.ill && st.hurt !== 'answer') st.answeredOn = null;
  if(st.ret && !awayDays(st)){
    if(day.logged || day.session) st.ret.days++;
    if(day.logged) st.ret.loggedDays++;
  }
  endWeek(st, date);
}
// Illness counts from the last check-in that said so, and pain until the next accelerations.
// Either one also answers what kept the player away.
function noteCheckIn(st, date){
  const r = readinessCache[date];
  if(saidPain(r)) st.hurt = 'check-in';
  if(saidIll(r)) st.ill = 2;
  if(saidPain(r) || saidIll(r)){ st.answered = true; st.toldOn = date; }
}
// What was ticked before an answer came doesn't count against it: `ticked` is that anything
// was, `accelerated` that the accelerations were.
function noteLateAnswers(st, date){
  const answer = (settings.timeAway || {})[date];
  if(answer && answer.why === 'ill' && answer.ticked) st.ill = 2;
  if(answer && answer.why === 'injured' && answer.accelerated) st.hurt = 'answer';
  if(settings.sprintsBackOn === date && settings.sprintsBackLate) st.hurt = 'limit';
}
export const tickedOn = date => Object.assign({}, hasTicks(date) ? { ticked: true } : {}, ranOn(date) ? { accelerated: true } : {}, hasThrown(date) ? { threw: true } : {});
export const ranOn = date => Array.from(checklistCache[date] || []).some(k=>k.indexOf(':acceleration:') >= 0);
export const tickedToday = () => tickedOn(todayStr), acceleratedToday = () => ranOn(todayStr);
function endWeek(st, date){
  if(st.ret && date >= addDays(st.ret.from, 6)){
    const counts = st.ret.days >= WEEK_NEEDS && st.ret.loggedDays > 0, week = st.ret.week + (counts ? 1 : 0);
    if(week >= st.ret.weeks && st.ret.weeks === 2) st.shortEnd = addDays(date, 1);
    st.ret = week >= st.ret.weeks ? null : Object.assign({}, st.ret, { week, from: addDays(date, 1), days: 0, loggedDays: 0 });
  }
}
const copyOf = st => Object.assign({}, st, { ret: st.ret && Object.assign({}, st.ret) });
// Where the player stands at the start of each of these days, up to today.
export function standings(dates){
  const oldest = oldestDay(), first = firstDay();
  const active = new Set(activities.map(a=>a.date).concat(Object.keys(overloadLog).filter(d=>Object.keys(overloadLog[d] || {}).length)));
  const wanted = new Set(dates), out = {}, st = start();
  if(!progressionStart) return { [todayStr]: st };
  for(let date = first; date <= todayStr; date = addDays(date, 1)){
    noteAnswers(st, date);
    // Nothing in all the days kept, from someone who used the app before them.
    if(date === todayStr && !st.started && progressionStart < oldest) Object.assign(st, { started:true, idle:RETAIN_DAYS });
    if(wanted.has(date) || date === todayStr) out[date] = copyOf(st);
    if(date < todayStr) closeDay(st, date, pastDay(date, active));
  }
  return out;
}
// Moves on a day that hasn't happened yet, as if the plan is followed. Days without
// training change nothing.
const PLANNED = { logged:true, session:false, rest:false };
export function assumeDone(st, date, { trains, accelerates }){
  if(trains) closeDay(st, date, Object.assign({ accelerated: accelerates }, PLANNED));
  else {
    noteCheckIn(st, date);
    endWeek(st, date);
  }
  noteAnswers(st, addDays(date, 1));
}

// ---------- what it means for a day ----------
// Whether the app was told, or saw training start again. A past day in a gap nobody has
// explained is left at full size, for players who tick late.
export const isExplained = st => !!(st.hurt || st.ill || st.ret || st.answered);
// The short accelerations for a week that has none of its own, so that a wait for them can
// end. Null when limits leave them all out.
export const TEST_SLOT = ':acceleration:first-runs';
export const firstRuns = () => findCategory('red', 'acceleration').list.find(ex=>!ex.tier && !ex.swapOnly && !exerciseBlocked(ex)) || null;
export const isJustBack = (st, date) => !!st.shortEnd && daysBetween(st.shortEnd, date) < JUST_BACK;
// How a day is eased, or null. `level` makes it an Easy or Lighter day; `share` is how much
// of the sets it keeps; `hard` and `top` are whether hard work and maximal sprints are back.
// `noJumps` holds back Build's and Advanced's harder jumps until a landing check is clean, with
// the box drills in Advanced, and `low`, after any check that wasn't, every harder jump at any stage. Landing
// drills then stay small from the day after, as they do for any player easing back.
export function returnOn(st, date, isSessionDay){
  // A tournament in one of those weeks is played, and warmed up for, like any other.
  const phase = getEventPhase(date);
  return isPostDay(date) && !(phase && phase.phase === 'event') ? easyDay(st) : easedDay(st, date, isSessionDay);
}
// A day in the easy weeks after a season: nothing hard and about two-thirds of the sets. An illness
// or injury still counts. Any other return waits, and so does a landing check, until they are over.
function easyDay(st){
  const ret = returnNow(st);
  return { post: true, level: st.ill === 2 ? 'easy' : st.ill === 1 ? 'lighter' : null, ill: st.ill > 0, weeks: 0, week: 0, share: Math.min(POST_SHARE, ret ? SHARES[ret.weeks][ret.week] : 1),
    hard: false, top: false, flying: false, hurt: !!st.hurt, wait: false, needsRuns: false, noJumps: false, checkFrom: null, passed: false, stillUnclean: false, low: false, smallLandings: false, noOneLeg: false };
}
function easedDay(st, date, isSessionDay){
  const ret = returnNow(st), away = awayDays(st), hurt = !!st.hurt;
  // A short gap leaves a practice or game itself alone, or weekly players would sit out every week.
  const level = st.ill === 2 ? 'easy' : st.ill === 1 || (away && away < LONG_GAP && !isSessionDay) ? 'lighter' : null;
  const wait = !ret && st.accelerate, unclean = uncleanFor(date), stillUnclean = uncleanCheck(date), tomorrow = addDays(date, 1);
  const checkFrom = (isAdvanced() || isBuild()) && st.jumpsFrom ? addDays(st.jumpsFrom, LANDING_CHECK_AFTER) : null, cleanSince = isAdvanced() ? boxCleanSince : checkCleanSince;
  const noJumps = !!checkFrom && !cleanSince(checkFrom, date);
  if(!level && !ret && !hurt && !wait && !noJumps && !unclean) return null;
  // `passed` is a check logged today that gives everything back tomorrow.
  const passed = (noJumps || !!unclean) && !stillUnclean && (!noJumps || cleanSince(checkFrom, tomorrow));
  const flying = !hurt && (!ret || ret.week >= FLYING_FROM[ret.weeks]);
  return { level, ill: st.ill > 0, weeks: ret ? ret.weeks : 0, week: ret ? ret.week : 0, share: ret ? SHARES[ret.weeks][ret.week] : 1,
    hard: !hurt && !wait && (!ret || ret.week >= HARD_FROM[ret.weeks]), top: !hurt && !wait && !ret, flying, hurt, wait, needsRuns: hurt || st.accelerate || away >= LONG_GAP, noJumps: noJumps || !!unclean,
    checkFrom: stillUnclean && !(noJumps && checkFrom > retestOn(stillUnclean)) ? retestOn(stillUnclean) : noJumps ? checkFrom : null, passed, stillUnclean: !!stillUnclean, low: !!unclean, smallLandings: landingsKeptSmall(date), noOneLeg: oneLegLandingsOff(date) };
}
// The part of it that comes from landing checks alone, for a past day nobody explained: it
// goes back to full size, but not to jumps the player had been told to leave out.
export const checksOn = (st, date) => returnOn(Object.assign(start(), { jumpsFrom: st.jumpsFrom }), date, false);
// What Today's card needs: whether to ask, and how long the player has been away. `unsure` is that only practices nobody
// ticked keep it from being time away: the answer saves the length, or it would ease nothing.
export function timeAwayToday(){
  const st = standings([])[todayStr], r = readinessCache[todayStr], sick = saidPain(r) || saidIll(r), known = awayDays(st) || (st.unlogged >= NOTHING_LOGGED ? st.unlogged : 0);
  const unsure = !known && st.silent >= SILENT && (!st.toldOn || daysBetween(st.toldOn, todayStr) >= ASK_AGAIN);
  return { ask: historyMode() !== 'wait' && !sick && !isPostDay(todayStr) && (unsure || (known > 0 && !st.answered)), away: known || (unsure ? st.unlogged : 0), unsure,
    loading: historyMode() === 'wait', answeredOn: st.answeredOn,
    back: returnOn(st, todayStr, sessionOn(todayStr) !== null) };
}
// The stretches of three days or more with nothing ticked, oldest first: `from` the first day, and `on` the day that ended it,
// the next one with a tick, or today. Rest around a tournament or after a season is the plan, so it isn't counted.
export function untickedSpells(){
  const out = [];
  let days = 0, from = null;
  for(let date = firstDay(); progressionStart && date <= todayStr; date = addDays(date, 1)){
    const phase = getEventPhase(date);
    if(date === todayStr || wasTicked(date)){
      if(days >= SPELL) out.push({ on: date, from });
      days = 0; from = null;
    } else if(!phase && !isPostDay(date)){ days++; from = from || date; }
  }
  return out;
}

// Whether a return, or an injury the player told the app about, is still easing the plan, or
// was on any day since `from`.
export function easingBackNow(from = todayStr){
  const days = [todayStr];
  for(let d = from; d < todayStr; d = addDays(d, 1)) days.push(d);
  return Object.values(standings(days)).some(st=>!!returnNow(st) || !!st.hurt);
}

// The Mondays of the weeks with any day spent easing back: those on record, and those the
// return under way still needs if the player follows the plan.
export function easedWeeks(){
  const days = [];
  for(let d = firstDay(); progressionStart && d < todayStr; d = addDays(d, 1)) days.push(d);
  const states = standings(days), weeks = new Set(Object.keys(states).filter(d=>returnNow(states[d])).map(mondayOf));
  const ret = returnNow(states[todayStr]);
  if(ret) for(let d = todayStr, end = addDays(ret.from || todayStr, 7 * (ret.weeks - ret.week)); d < end; d = addDays(d, 1)) weeks.add(mondayOf(d));
  return weeks;
}

// ---------- in words ----------
const percentOf = share => Math.round(share * 100) + '%';
// What easing back does to a day, one sentence for each part that applies: first how far along it is, then what
// has to wait, and for what.
export const returnNotes = back => returnProgress(back).concat(returnWaits(back));
export function returnProgress(back){
  if(!back) return [];
  const out = [];
  if(back.level) out.push(back.ill ? (back.level === 'easy' ? 'First day back after being ill: Easy.' : 'Second day back after being ill: Lighter.') + ' Tick something each day you train, practices included, so the plan moves on.' : 'First day back: Lighter.');
  if(back.weeks) out.push('Easing back, week ' + (back.week + 1) + ' of ' + back.weeks + ': about ' + percentOf(back.share) + ' of the sets, with lighter weights than last time.' +
    ' Tick what you do: a week counts once you have trained on two days.' +
    (back.hard ? ' All-out sprints come after this week.' : ' Hard work waits' + (back.week + 1 < HARD_FROM[back.weeks] ? '.' : ' until next week.')));
  if(back.passed && !back.post) out.push('Your landing check was clean. Harder jumps come back tomorrow' + (back.hard ? '.' : ', once the rest of your plan allows them.'));
  return out;
}
export function returnWaits(back){
  if(!back || back.post) return [];
  const out = [], noRuns = !firstRuns();
  if((back.hurt || back.wait) && noRuns) out.push('Hard cuts, jumps and all-out sprints wait for accelerations, which your limits leave out for now.');
  else if(back.hurt) out.push('Hard cuts, jumps and all-out sprints wait until walking, jogging and then your accelerations are pain-free. Tick the accelerations once they are.');
  else if(back.wait) out.push('Do one acceleration session first. Then hard cuts, jumps and all-out sprints return.');
  if(back.passed) return out;
  if(back.stillUnclean) out.push('Your last landing check wasn\'t clean' + (!back.smallLandings ? ', so from tomorrow landings are low and on two feet' : back.noOneLeg ? ', so landings stay low and on two feet for now' : ', so landings stay short') + '. Harder jumps, jump catches and layouts wait for a clean one. Retest on a speed day from ' + formatShort(back.checkFrom) + '.');
  else if(back.noJumps && !back.weeks) out.push((isAdvanced() ? 'Reactive' : 'Harder') + ' jumps wait for a new landing check, on ' + formatShort(back.checkFrom) + ' or later. Log it in Progress.');
  return out;
}
// What to do at a practice or game while easing back, for practiceNotes in check-in.js, or null.
export function returnPracticeNote(back){
  if(!back) return null;
  if(back.hurt) return { does: 'no sprinting, jumping or hard cutting until your accelerations are pain-free', more: 'Tell your captain.', why: 'Walking comes first, then jogging, then accelerations.' };
  if(back.post) return { does: 'keep it relaxed or skip it. No sprinting, no layouts and no hucks', more: '', why: 'Your season is over, and these weeks are for recovering from it.' };
  if(!back.weeks || back.hard) return null;
  return { does: 'warm up fully, ' + (back.share < 0.8 ? 'sit out about ' + (back.share > 0.5 ? 'a third' : 'half') + ', and no layouts' : 'and no layouts yet'), more: 'Tell your captain you are just back.',
    why: 'A full practice or game would be a big step up from what you have done lately.' };
}
