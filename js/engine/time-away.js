// Coming back after time away, illness or injury: how long the player was away, which week
// of the return they are in, and what hard work is still waiting. The rules are in
// docs/training-principles.md ("Coming back"). Applied on top of the planned week, like a
// check-in: see placeReturn in planner.js and applyCheckIn in check-in.js.
import { addDays, formatShort } from '../util.js';
import {
  activities, checklistCache, compliance, overloadLog, progressionStart, readinessCache, RETAIN_DAYS, settings, tests, todayStr
} from '../storage/state.js';
import { historyMode } from '../storage/sync.js';
import { getEventPhase, sessionOn } from './calendar.js';
import { isAdvanced } from './limits.js';
import { saidIll, saidPain } from './readiness.js';
import { evaluateTest } from './scoring.js';

// Empty days before the app asks, before a two-week return, a four-week one, and before
// Advanced's reactive jumps also wait for a landing check.
const GAP = 5, LONG_GAP = 14, LONGER_GAP = 28, LANDING_CHECK_GAP = 56;
const LANDING_CHECK_AFTER = 21;   // days back before that check counts
// The share of the sets each week, by how many weeks the return takes.
const SHARES = { 2: [0.5, 0.7], 4: [0.5, 0.7, 0.8, 0.9] };
const FLYING_FROM = { 2: 1, 4: 2 }, HARD_FROM = { 2: 2, 4: 3 };
const WEEK_NEEDS = 2;             // days trained for a week of the return to count
const TRAINED_LASTS = 14;         // days "I kept training" holds without a tick
const NOTHING_LOGGED = 14;        // days with only unticked practices before the app asks

const start = () => ({ started:false, idle:0, resting:0, unlogged:0, answered:false, ret:null, ill:0, hurt:null, accelerate:false, jumpsFrom:null });
const awayDays = st => st.idle >= GAP ? st.idle : 0;
const longer = (ret, days) => Math.max(ret ? ret.weeks : 0, days >= LONGER_GAP ? 4 : 2);
// The return a player is in, counting one that starts today.
const returnNow = st => awayDays(st) >= LONG_GAP ? { weeks: longer(st.ret, st.idle), week: 0 } : st.ret;

// ---------- the walk through the days on record ----------
// What a past day held. `logged` is anything ticked, an activity or a set (around a practice,
// its warm-up, Prevention or lifts); `session` is a practice, game or tournament on the calendar, ticked or not.
function pastDay(date, active){
  const c = compliance[date], phase = getEventPhase(date);
  const ticked = !c ? (checklistCache[date] || new Set()).size > 0 : (c.od || 0) + (c.sd || 0) + (c.vd || 0) > 0;
  const isEvent = !!phase && phase.phase === 'event';
  return { logged: ticked || active.has(date) || (!!c && (c.status === 'external' || (c.status !== 'played' && c.d > 0))),
    session: isEvent || (c ? c.status === 'played' : sessionOn(date) === 'practice'), rest: !!phase && !isEvent, accelerated: !!c && !!c.acc };
}
// What was said before training that day: an answer to "What kept you away?", and a limit
// on the legs cleared.
function noteAnswers(st, date){
  const answer = (settings.timeAway || {})[date];
  if(answer && answer.why === 'trained'){
    Object.assign(st, start(), { started:true, idle: GAP - TRAINED_LASTS, hurt: st.hurt === 'answer' ? null : st.hurt });
  } else if(answer){
    if(answer.days >= GAP) st.idle = Math.max(st.idle, answer.days);
    if(answer.why === 'ill') st.ill = 2;
    if(answer.why === 'injured') st.hurt = 'answer';
    st.answered = st.started = true;
    st.unlogged = 0;
  }
  if(settings.sprintsBackOn === date) st.hurt = 'limit';
}
function closeDay(st, date, day){
  if(day.logged){
    if(awayDays(st) >= LONG_GAP){
      st.ret = { weeks: longer(st.ret, st.idle), week: 0, from: date, days: 0, loggedDays: 0 };
      st.accelerate = true;
      if(st.idle >= LANDING_CHECK_GAP) st.jumpsFrom = date;
    }
    if(st.ill) st.ill--;
    Object.assign(st, { started:true, idle:0, resting:0, unlogged:0, answered:false });
  } else {
    if(st.started) st.unlogged++;
    if(day.session){
      st.started = true;
      // A practice nobody ticked keeps a gap short, but can't end one of two weeks or more:
      // a repeating schedule goes on while its player is away or ill.
      if(awayDays(st) < LONG_GAP){ st.idle = Math.min(st.idle, 0); st.resting = 0; st.answered = false; }
    } else if(st.started){
      // Rest around a tournament is the plan, so it only counts once a gap has started.
      if(day.rest && !awayDays(st)) st.resting++;
      else if(++st.idle === GAP) st.idle += st.resting;
    }
  }
  if(day.accelerated){ st.hurt = null; st.accelerate = false; }
  noteCheckIn(st, date);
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
  if(saidPain(r) || saidIll(r)) st.answered = true;
}
function endWeek(st, date){
  if(st.ret && date >= addDays(st.ret.from, 6)){
    const counts = st.ret.days >= WEEK_NEEDS && st.ret.loggedDays > 0, week = st.ret.week + (counts ? 1 : 0);
    st.ret = week >= st.ret.weeks ? null : Object.assign({}, st.ret, { week, from: addDays(date, 1), days: 0, loggedDays: 0 });
  }
}
const copyOf = st => Object.assign({}, st, { ret: st.ret && Object.assign({}, st.ret) });
// Where the player stands at the start of each of these days, up to today.
export function standings(dates){
  const oldest = addDays(todayStr, -RETAIN_DAYS), first = progressionStart && progressionStart > oldest ? progressionStart : oldest;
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
const landingChecked = (from, date) => tests.some(t=>t.date >= addDays(from, LANDING_CHECK_AFTER) && t.date <= date && evaluateTest(t).landing.pass);
// How a day is eased, or null. `level` makes it an Easy or Lighter day; `share` is how much
// of the sets it keeps; `hard` and `top` are whether hard work and maximal sprints are back.
export function returnOn(st, date, isSessionDay){
  const ret = returnNow(st), away = awayDays(st), hurt = !!st.hurt;
  // A short gap leaves a practice or game itself alone, or weekly players would sit out every week.
  const level = st.ill === 2 ? 'easy' : st.ill === 1 || (away && away < LONG_GAP && !isSessionDay) ? 'lighter' : null;
  const wait = !ret && st.accelerate, noJumps = isAdvanced() && !!st.jumpsFrom && !landingChecked(st.jumpsFrom, date);
  if(!level && !ret && !hurt && !wait && !noJumps) return null;
  const flying = !hurt && (!ret || ret.week >= FLYING_FROM[ret.weeks]);
  return { level, ill: st.ill > 0, weeks: ret ? ret.weeks : 0, week: ret ? ret.week : 0, share: ret ? SHARES[ret.weeks][ret.week] : 1,
    hard: !hurt && !wait && (!ret || ret.week >= HARD_FROM[ret.weeks]), top: !hurt && !wait && !ret, flying, hurt, wait, noJumps, checkFrom: noJumps ? addDays(st.jumpsFrom, LANDING_CHECK_AFTER) : null };
}
// What Today's card needs: whether to ask, and how long the player has been away.
export function timeAwayToday(){
  const st = standings([])[todayStr], away = awayDays(st), r = readinessCache[todayStr], answered = st.answered || saidPain(r) || saidIll(r), onlyPractices = !away && st.unlogged >= NOTHING_LOGGED;
  return { ask: historyMode() !== 'wait' && !answered && (away > 0 || onlyPractices), away: away || (onlyPractices ? st.unlogged : 0),
    back: returnOn(st, todayStr, sessionOn(todayStr) !== null) };
}

// ---------- in words ----------
const percentOf = share => Math.round(share * 100) + '%';
// What easing back does to a day, one sentence for each part that applies.
export function returnNotes(back){
  if(!back) return [];
  const out = [];
  if(back.level) out.push(back.ill ? (back.level === 'easy' ? 'First day back after being ill: Easy.' : 'Second day back after being ill: Lighter.') : 'First day back: Lighter.');
  if(back.weeks) out.push('Easing back, week ' + (back.week + 1) + ' of ' + back.weeks + ': about ' + percentOf(back.share) + ' of the sets, and lighter weights than you last used.' +
    ' Tick what you do: a week counts once you have trained on two days.' +
    (back.hard ? ' All-out sprints come after this week.' : ' Hard work waits' + (back.week + 1 < HARD_FROM[back.weeks] ? '.' : ' until next week.')));
  if(back.hurt) out.push('Hard cuts, jumps and all-out sprints wait until walking, jogging and then your accelerations are pain-free. Tick the accelerations once they are.');
  else if(back.wait) out.push('Do one acceleration session first. Then hard cuts, jumps and all-out sprints return.');
  if(back.noJumps && !back.weeks) out.push('Reactive jumps wait for a new landing check, on ' + formatShort(back.checkFrom) + ' or later. Log it on the Athlete tab.');
  return out;
}
// What to do at a practice or game while easing back.
export function returnPracticeAdvice(back){
  if(!back) return '';
  if(back.hurt) return 'Practice or game today: tell your captain. No sprinting, jumping or hard cutting until your accelerations are pain-free.';
  if(!back.weeks || back.hard) return '';
  return 'Practice or game today: warm up fully, tell your captain you are just back, ' +
    (back.share < 0.8 ? 'sit out about ' + (back.share > 0.5 ? 'a third' : 'half') + ', and no layouts.' : 'and no layouts yet.');
}
