// Throwing: one hard day a week and none around a tournament, how throwing builds up, and
// the arm-care exercises. The rules are in docs/training-principles.md ("Throwing and arm
// care"). Which day is the hard one is decided with the rest of the week, in planner.js.
import { findExercise } from '../data.js';
import { daysBetween, mondayOf } from '../util.js';
import { checklistCache, didOn, events, overridesCache, readinessCache, settings, todayStr } from '../storage/state.js';
import { taperOn } from './calendar.js';
import { throwWeeksBefore } from './goals.js';
import { exerciseBlocked, loadsAny, loadsHard } from './limits.js';
import { getReadinessScale, saidPain } from './readiness.js';

export const ARM_CARE = 'arm_care', THROWING_CAT = 'throwing_power';
const PULLS = 's5', HUCK_READS = 's16', EASY_THROWING = 's19', BREAK_MARKS = 's3';

// The distance ladders, pulls and huck reads.
export const isHardThrow = ex => loadsHard(ex, ['throwing']);
const isFullEffort = ex => ex.id === PULLS || ex.id === HUCK_READS;
// The hard throwing has a slot of its own, so its tick never lands on an easier throw, and
// still counts as the week's turn if the day is planned again.
export const HARD_SLOT = ':hard';
export const tickedHardThrows = dateStr => Array.from(checklistCache[dateStr] || []).some(k=>k.indexOf(':' + THROWING_CAT + ':') >= 0 && k.endsWith(HARD_SLOT));

// ---------- how throwing builds up ----------
// Trained weeks before the middle step and before the full dose.
const THROW_STEPS = [4, 8];
const SHORT_LADDER = '4x6 throws, 10 to 25yd', MIDDLE_LADDER = '5x6 throws, 15 to 35yd';
const THROW_DOSES = {
  s1: [SHORT_LADDER, MIDDLE_LADDER], s2: [SHORT_LADDER, MIDDLE_LADDER],
  s3: ['3x5/side', '3x8/side'], s4: ['3x5 each shape', '3x10 each shape'],
  s5: ['6-8 pulls, full rest', '6-8 pulls, full rest'], s16: ['10 throws, 2 shapes', '10 throws, 2 shapes']
};
const THROW_TIMES = { s1: [0.8, 1], s2: [0.8, 1], s3: [0.4, 0.6], s4: [0.4, 0.7], s5: [0.5, 0.5], s16: [0.5, 0.5] };
// A two-week return is followed by a week on the middle step (see time-away.js); a longer
// one already ends with it. A taper keeps throwing short.
export const stepAfter = weeks => THROW_STEPS.filter(n=>weeks >= n).length;
// Pulls and huck reads, for someone who is new to hard throwing.
export const isThrowTooSoon = (ex, weeks) => isFullEffort(ex) && stepAfter(weeks) <= 0;
const eased = (d, step) => d.back && d.back.weeks ? (d.back.hard ? Math.min(step, 1) : 0) : d.justBack || d.taper || d.status.source === 'taper' ? Math.min(step, 1) : step;
// After a sore arm, how many throwing days have to be ticked before hard throwing, the middle
// step and the full dose are back. One sore spot above the hip only asks for an easy day first.
const AFTER_PAIN = [1, 3, 5], AFTER_SPOT = [1, 1, 1];
export const hasThrown = dateStr => Array.from(checklistCache[dateStr] || []).some(k=>k.indexOf(':' + THROWING_CAT + ':') >= 0);
const THROWING_DAYS_A_WEEK = 2;   // assumed for weeks still to come
// Everything on record that says the throwing arm may be hurt: a check-in, "I was injured", or
// a limit on it that was eased or cleared. Pain counts unless it was in the hip, leg or foot.
function armTroubles(before){
  const out = [];
  Object.keys(readinessCache).forEach(date=>{
    const r = readinessCache[date];
    if(date >= before || !r) return;
    if(saidPain(r) && r.soreWhere !== 'leg') out.push({ date, needs: AFTER_PAIN });
    else if(getReadinessScale(r).upper) out.push({ date, needs: AFTER_SPOT });
  });
  // Throwing ticked later that same day counts for these two.
  Object.keys(settings.timeAway || {}).forEach(date=>{
    const answer = settings.timeAway[date];
    if(date <= before && answer.why === 'injured') out.push({ date, needs: AFTER_PAIN, sameDay: !answer.threw });
  });
  if(settings.armBackOn && settings.armBackOn <= before) out.push({ date: settings.armBackOn, needs: AFTER_PAIN, sameDay: !settings.armBackLate });
  return out;
}
// The step a day of the week is on, or -1 when hard throwing has to wait for an easy
// throwing day. Days still to come count as done, so later days are planned as if it goes well.
export function throwStepFor(d, days){
  const monday = days[0].dateStr, base = eased(d, stepAfter(throwWeeksBefore(monday, d.weeks)));
  const troubles = armTroubles(d.dateStr);
  if(!troubles.length) return base;
  const thrown = Object.keys(checklistCache).filter(date=>date < d.dateStr && hasThrown(date));
  const ahead = days.filter(x=>x.dateStr < d.dateStr && x.dateStr >= todayStr && x.counts.skill > 0 && !hasThrown(x.dateStr)).map(x=>x.dateStr);
  const later = Math.max(0, Math.round(daysBetween(mondayOf(todayStr), monday) / 7)) * THROWING_DAYS_A_WEEK;
  return troubles.reduce((step, { date, needs, sameDay })=>{
    const done = thrown.concat(ahead).filter(x=>x > date || (sameDay && x === date)).length + later;
    return Math.min(step, needs.filter(n=>done >= n).length - 1);
  }, base);
}
export function doseThrow(ex, step){
  const at = Math.max(0, step), vol = (THROW_DOSES[ex.id] || [])[at];
  return vol ? Object.assign({}, ex, { vol, timeShare: THROW_TIMES[ex.id][at] }) : ex;
}
const isThrowing = r => r.catKey === THROWING_CAT;
// Puts the day's dose on its throwing, and says on the hard throwing which day it is, or on
// the easier throwing that hard throwing is waiting for it to be ticked.
export function doseThrowing(rows, d){
  if(!rows.some(isThrowing)) return rows;
  return rows.map(r=>{
    if(!isThrowing(r)) return r;
    const note = d.dateStr < todayStr ? '' : isHardThrow(r.ex) && d.hardThrows ? (d.throwStep <= 0 ? SHORT_NOTE : '') + HARD_NOTE
      : d.throwsOff === 'arm' ? ARM_NOTE : '';
    return Object.assign({}, r, { ex: doseThrow(r.ex, d.throwStep), orderNote: [r.orderNote, note].filter(Boolean).join('. ') || null });
  });
}
const SHORT_NOTE = 'Up to 25 yards for now, nothing at full effort. ';
const ARM_NOTE = 'Easy throws only for now. Tick them once they are done without pain, and hard throwing comes back';
const HARD_NOTE = 'Your one hard throwing day this week. Hucked a lot at practice already? Swap this for ' + findExercise(BREAK_MARKS).name;

// ---------- which exercise ----------
// Whether a day may have an exercise: hard throws only on the week's hard day, and none at
// full effort on the first step.
export const throwFits = (d, ex) => !isHardThrow(ex) || (!!d.hardThrows && !(isFullEffort(ex) && d.throwStep <= 0));
// The throwing a new plan gives a day. `week` moves on by one each week and `turn` with each
// easier day in it. The extra step keeps the turns even for someone with a tournament
// every second week. Easy throwing fills in when limits leave nothing else.
export function pickThrow(d, cat, week, turn){
  if(d.easyThrows && !exerciseBlocked(findExercise(EASY_THROWING))) return findExercise(EASY_THROWING);
  const list = cat.list.filter(ex=>d.hardThrows ? isHardThrow(ex) && throwFits(d, ex) : !isHardThrow(ex));
  if(list.length) return list[(d.hardThrows ? week + Math.floor(week / list.length) : week + turn) % list.length];
  const easy = findExercise(EASY_THROWING);
  return exerciseBlocked(easy) ? null : easy;
}
// Whether a stored plan has hard throwing, planned or swapped in.
export function plansHardThrows(dateStr, plan){
  const swaps = overridesCache[dateStr] || {};
  return !!plan && plan.rows.some(r=>r.catKey === THROWING_CAT && [r.exId, swaps[r.slotKey], didOn(dateStr, r.slotKey)].some(id=>isHardThrow({ id })));
}

// ---------- when ----------
// Days from one hard throwing day, or a tournament, to the next.
export const HARD_THROW_GAP = 4;
// A tournament is its week's hard throwing, and a long taper has none.
export const nearTournament = dateStr => !!taperOn(dateStr) || events.some(ev=>
  (mondayOf(ev.start) <= dateStr && mondayOf(ev.end) >= mondayOf(dateStr)) ||
  (daysBetween(ev.end, dateStr) < HARD_THROW_GAP && daysBetween(dateStr, ev.start) < HARD_THROW_GAP));
const OFF_NOTES = {
  post: 'Your arm rests after a season, so there is no throwing today.',
  goal: 'Your training goal has no hard throwing, so easier throws stand in today.',
  event: 'No hard throwing around a tournament, so easier throws stand in today.',
  week: 'This week already has a hard throwing day, so easier throws stand in today.',
  arm: 'Hard throwing waits for an easy throwing day with no pain, so easier throws stand in today.',
  step: 'No full-effort throws while you build up, so easier ones stand in today.'
};
// What a started or locked day says when its hard throwing no longer fits.
export const tookThrowsNote = d => d.tookThrows && d.dateStr >= todayStr ? OFF_NOTES[d.throwsOff || (d.hardThrows ? 'step' : 'week')] : '';
// Whether it says to wait for a day without pain.
export const throwsWait = d => d.throwsOff === 'arm';

// ---------- arm care ----------
// What every throwing and arm-care card says.
export const throwNote = ex => loadsAny(ex, ['throwing']) ? 'Stop if your shoulder or elbow hurts.' : '';
