// The streak, which counts weeks on plan, and the training score, the share of the plan done over four
// weeks. The rules are in docs/training-principles.md ("Streak and training score"). Everything is worked
// out from the scores of past days (scoring.js) and none of it is saved, so a late tick, a late answer or
// another device's history corrects it. No rule of the plan reads any of it. What is saved is which week was last
// celebrated, as its Monday in settings.weekCelebrated.
import { addDays, mondayOf, weekDates } from '../util.js';
import { compliance, hurtDays, readinessCache, settings, todayStr } from '../storage/state.js';
import { historyMode } from '../storage/sync.js';
import { getEventPhase } from './calendar.js';
import { changesDay, getReadinessScale, saidIll, saidPain } from './readiness.js';
import { activityOnDate, hasWorkCounts, inTournamentWindow, liftedElsewhere, onRecord, sumPairs, workOn } from './scoring.js';
import { isPostDay } from './season.js';
import { timeAwayToday, untickedSpells } from './time-away.js';
import { dayCounts } from './week.js';

const ON_PLAN = { share: 0.75, missed: 1 };   // either is enough
const DAY_DONE = 0.5;
const SCORE_DAYS = 28;

// ---------- days ----------
const wasLow = date => changesDay({ readinessScale: getReadinessScale(readinessCache[date]) });
// What a day came to: its lifts, speed and Prevention as `done` and `owed`, and its `state`. 'done', 'missed', and 'played'
// for a practice or game nobody ticked, which the app can't see was played. The others owe nothing: 'free', and 'excused'
// for a day that would have asked for work, or may have. Null without a record. `c` is the day's score, or the same for
// a day still to come. `told` is a day the player told the app about (see daysExcused): less than half done it is left
// out, and otherwise it owes only what was done. `trains` is whether it had lifts, speed, a practice or a game: a
// skipped ankle exercise on a conditioning day is no missed training day.
function dayResult(date, c, told){
  const nothing = state => ({ done: 0, owed: 0, state });
  if(getEventPhase(date) || (c && (c.status === 'off' || isPostDay(date) || inTournamentWindow(date, c)))) return nothing('excused');
  if(!c) return null;
  // Another activity may have been the day's training. Today is still open after one. A lift excuses only the lifts.
  const excused = told || (date < todayStr && !c.lift && (c.status === 'external' || !!activityOnDate(date)));
  const work = hasWorkCounts(c) ? workOn(date, c) : null, [done, planned] = work ? sumPairs(Object.values(work)) : [c.d || 0, c.p || 0];
  // *How hard was that?* says that a practice was played.
  const played = c.status === 'played', isDone = !!c.lift || (planned > 0 && done / planned >= DAY_DONE) || (played && planned > 0 && (readinessCache[date] || {}).sessionRpe != null);
  if(!planned && !c.lift) return nothing(excused || wasLow(date) ? 'excused' : 'free');
  if(excused && !isDone) return nothing('excused');
  return { done, owed: excused ? done : planned, state: isDone ? 'done' : played ? 'played' : 'missed', trains: played || !!c.lift || !work || work.lifts[1] + work.speed[1] > 0 };
}
// What a saved day came to, kept for as long as `run` lasts: drawing the streak reads the whole history many times.
let memo = null;
export function readOnce(run){
  if(memo) return run();
  memo = {};
  try { return run(); } finally { memo = null; }
}
function pastResult(date, told){
  const key = date + (told ? ' told' : ''), read = ()=>dayResult(date, compliance[date], told);
  return !memo ? read() : key in memo ? memo[key] : memo[key] = read();
}
const firstScored = () => { const read = ()=>Object.keys(compliance).sort()[0]; return !memo ? read() : 'first' in memo ? memo.first : memo.first = read(); };
const didTrain = d => { const r = pastResult(d, false); return !!r && r.state === 'done' && r.trains; };
const isLost = d => { const r = pastResult(d, false); return !!r && r.done < r.owed; };
// The days before one, back to the last training day that was done. `sure` is how many days the player said it was, whatever
// was done on them.
function daysBack(date, sure = 0, each){
  const first = firstScored();
  for(let d = addDays(date, -1), n = 1, away = true; first && d >= first; d = addDays(d, -1), n++){
    away = away && !didTrain(d);
    if(!away && n > sure) return;
    each(d);
  }
}
// The days around one on which the player told the app that they were away, ill or hurt. Those before it, back to the
// last training day that was done, and after illness, injury or rest also those on from it, up to the next one. Less than
// a day's work never ends it, or a hurt player who does a little would be worse off than one who does nothing.
function daysExcused(){
  const out = new Set(), before = (date, sure) => daysBack(date, sure, d=>out.add(d));
  const from = date => { for(let d = date; d < todayStr && !didTrain(d); d = addDays(d, 1)) out.add(d); };
  Object.entries(settings.timeAway || {}).forEach(([date, { why, asked, days }])=>{
    before(date, asked ? days : 0);
    if(why === 'ill' || why === 'injured' || why === 'rested') from(date);
  });
  // That day too, whatever was done on it before or after.
  const hurt = date => { before(date); out.add(date); from(addDays(date, 1)); };
  Object.keys(readinessCache).filter(d=>saidPain(readinessCache[d]) || saidIll(readinessCache[d])).forEach(hurt);
  hurtDays.forEach(hurt);
  return out;
}

// ---------- weeks ----------
// 'on' plan, 'missed', or 'held', which neither grows a streak nor ends it. `days` are the week's results, and `ahead` the
// dates still to come.
function verdictOn(dates, days, ahead){
  const [done, owed] = sumPairs(days.map(r=>r ? [r.done, r.owed] : [0, 0])), count = (...states) => days.filter(r=>r && states.includes(r.state)).length;
  const missed = days.filter(r=>r && r.trains && r.state === 'missed').length, did = days.some(r=>r && r.trains && r.state === 'done');
  // Nothing was expected, or too little of the week is on record.
  if(!count('done', 'played', 'missed') || !onRecord(dates, ahead)) return 'held';
  if((owed && done / owed >= ON_PLAN.share) || (missed <= ON_PLAN.missed && did)) return 'on';
  // One missed day doesn't end it when the rest of the week was excused, or was practices the app can't see.
  return !missed || (missed <= ON_PLAN.missed && count('excused', 'played')) ? 'held' : 'missed';
}
// Every finished week on record before a Monday, oldest first. `full` is one with six days on record.
function weeksBefore(monday, excused = daysExcused()){
  const out = [], first = firstScored();
  for(let m = first && mondayOf(first); m && m < monday; m = addDays(m, 7)){
    const dates = weekDates(m), days = dates.map(d=>pastResult(d, excused.has(d)));
    // `size` is how many of its days count toward the score's four weeks.
    out.push({ monday: m, result: verdictOn(dates, days), full: onRecord(dates), size: days.filter(r=>r && r.state !== 'excused').length, sum: sumPairs(days.map(r=>r ? [r.done, r.owed] : [0, 0])) });
  }
  return out;
}
const thisMonday = () => mondayOf(todayStr);

// This week, from loadWeekData: `onPlan`, and each day's state for the week filling in. That is 'ahead' until the day is
// over or all its work is ticked, and null before the app was used. The week can be on plan early, once nothing it
// expects is left, and one that was celebrated stays on plan when something is added to it. Nothing else is settled before
// it is over. Null while the history loads.
export function thisWeek({ dates, week, rowsByDate }){
  if(historyMode() === 'wait') return null;
  const excused = daysExcused(), ahead = dates.filter(d=>d >= todayStr);
  const days = week.days.map(d=>{
    if(d.dateStr < todayStr) return pastResult(d.dateStr, excused.has(d.dateStr));
    const counts = dayCounts(d, rowsByDate[d.dateStr] || []);
    // Today is still open after a skip, so it isn't excused until it is over.
    return dayResult(d.dateStr, Object.assign(counts, { status: d.status.isOff ? 'off' : counts.played ? 'played' : '', lift: liftedElsewhere(d.dateStr, counts) }));
  });
  const isLeft = i => !!days[i] && dates[i] >= todayStr && days[i].done < days[i].owed;
  const settled = !dates.some((_, i)=>isLeft(i)) || settings.weekCelebrated === dates[0];
  return { onPlan: settled && verdictOn(dates, days.map((r, i)=>isLeft(i) ? null : r), ahead) === 'on',
    days: dates.map((dateStr, i)=>({ dateStr, state: !days[i] ? null : dateStr >= todayStr && (isLeft(i) || !days[i].owed) ? 'ahead' : days[i].state })) };
}
const inARow = excused => weeksBefore(thisMonday(), excused).reduce((n, w)=>w.result === 'on' ? n + 1 : w.result === 'held' ? n : 0, 0);
// Why the streak is on hold, or null: nobody is shown a broken one before they could say what kept them away. 'ask' is that
// Today's card is asking, and `back` whether there are weeks to get back. 'spell' is a stretch with nothing ticked that costs
// weeks unless the player says why: `on` is the day they came back, or today, and `also` are days in it on which they did train,
// such as a practice whose effort was answered, which would end what an answer covers. Only one at a time, the latest that matters.
export function streakHold(){
  if(historyMode() === 'wait') return null;
  return readOnce(()=>{
    const { ask } = timeAwayToday(), base = daysExcused(), now = inARow(base), monday = thisMonday();
    const spells = untickedSpells().map(({ on, from })=>{
      const also = [], days = [];
      for(let d = addDays(on, -1); d >= from; d = addDays(d, -1)) if(didTrain(d)) also.push(d);
      [on].concat(also).forEach(date=>daysBack(date, 0, d=>{ if(d < monday && !base.has(d) && isLost(d)) days.push(d); }));
      return { on, also, days };
    }).filter(s=>s.days.length).reverse();
    const withAll = list => inARow(new Set([...base, ...list.flatMap(s=>s.days)])), most = spells.length ? withAll(spells) : now;
    if(ask) return { why: 'ask', back: most > 0 };
    if(most <= now) return null;
    // One that is enough by itself, or else the one that is, with the later ones. An answer takes it off the list either way.
    const at = spells.find(s=>withAll([s]) > now) || spells.find((s, i)=>withAll(spells.slice(0, i + 1)) > now);
    return { why: 'spell', on: at.on, also: at.also };
  });
}
// The weeks on plan in a row, this one included as soon as it is, or null while the history loads. Data of another
// week, such as one read before midnight, adds nothing.
export function streakNow(data){
  if(historyMode() === 'wait') return null;
  return inARow() + (data.dates[0] === thisMonday() && thisWeek(data).onPlan ? 1 : 0);
}
// The training score as it stood on a Monday, 0-100: what was done of what was expected in the last four weeks. Weeks
// that expected nothing and days that were left out don't use any of the four weeks up, or being ill would push good
// weeks out and lower it. It looks further back instead, and the oldest week can count in part. Null before the first
// full week, and while the history loads.
export function trainingScore(monday = thisMonday()){
  if(historyMode() === 'wait') return null;
  return scoreAfter(weeksBefore(monday < thisMonday() ? monday : thisMonday()));
}
// The same, from every week before that Monday.
function scoreAfter(weeks){
  if(!weeks.some(w=>w.full && w.sum[1])) return null;
  let left = SCORE_DAYS, done = 0, owed = 0;
  for(const { size, sum } of weeks.filter(w=>w.sum[1]).reverse()){
    const part = Math.min(1, left / size);
    done += part * sum[0]; owed += part * sum[1]; left -= part * size;
    if(left <= 0) break;
  }
  return Math.round(100 * done / owed);
}
// The last `n` finished weeks, oldest first: `result` as in verdictOn, or 'free' when nothing was expected, `share` of the
// work that was done, or null, and the training score as it stood once the week was over. Null while the history loads.
export function scoreWeeks(n){
  if(historyMode() === 'wait') return null;
  const weeks = weeksBefore(thisMonday());
  return weeks.map(({ monday, result, sum }, i)=>i < weeks.length - n ? null : { monday, result: sum[1] || result === 'on' ? result : 'free', share: sum[1] ? sum[0] / sum[1] : null, score: scoreAfter(weeks.slice(0, i + 1)) }).filter(Boolean);
}
// What each day before today came to, from a date on: its state, how much was done and whether it was a practice or game, or null without a record.
export function pastDays(from){
  const excused = daysExcused(), out = {};
  for(let d = from; d < todayStr; d = addDays(d, 1)){
    const c = compliance[d];
    out[d] = dayResult(d, c, excused.has(d));
    if(out[d]) out[d].played = c ? c.status === 'played' : false;
  }
  return out;
}
