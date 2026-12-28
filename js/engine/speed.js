// Speed and running rules that depend on training so far: how far accelerations go,
// when flying sprints come in and how many, and swaps from outside a slot's
// own rotation.
import { findExercise } from '../data.js';
import { addDays, mondayOf } from '../util.js';
import { checklistCache, compliance, planIsOpen, readinessCache, settings, todayStr } from '../storage/state.js';
import { getEventPhase } from './calendar.js';
import { afterHardNote } from './hard-days.js';
import { ANY_FLYING, daysDone, doseTurns, FAST_10, FAST_20, sprintsLimited } from './build.js';
import { isAdvanced, isBuild, stageOf } from './limits.js';
import { BUILD_UPS, holdsBackSprints } from './readiness.js';
import { activityOnDate, weeksTrainedBefore } from './scoring.js';
import { accelerationsOn, doseHalf, HALF_NOTE } from './speed-split.js';
import { ARM_CARE } from './throwing.js';
import { isSharp, isTopUp } from './taper.js';
import { TEST_SLOT } from './time-away.js';

// Metres per acceleration sprint after 0, 1, 2 and 3 or more trained weeks with a session of them.
const ACCEL_METRES = [10, 10, 15, 20];
const ACCEL_SPRINTS = 'r15';
export const PAIN_GATE_NOTE = 'Hard work comes back once these are pain-free: if anything hurts, stop and leave them unticked';
const FIRST_RUNS_NOTE = 'Straight after the warm-up. ' + PAIN_GATE_NOTE;
const SHARP_NOTE = 'To stay sharp, not to train: full speed, full rest, then stop';
const BUILD_UPS_NOTE = 'In place of the warm-up\'s build-up runs. Your last two speed days were cut short.';

// Puts the day's distance on its acceleration sprints and its number of flying 10s on
// those, and in Foundation says why there are none. The distance ignores the tier, so
// unlocking Advanced never changes a finished day.
export function doseSpeed(rows, d){
  if(rows.some(r=>r.ex.id === BUILD_UPS)) rows = rows.map(r=>r.ex.id === BUILD_UPS ? Object.assign({}, r, { orderNote: BUILD_UPS_NOTE }) : r);
  rows = rows.map(r=>doseHalf(r, d));
  const first = rows.find(isAcceleration);
  // A return from time away starts at 10 m again, and 15 m in its second week.
  const metres = Math.min(ACCEL_METRES[Math.min(d.sprintWeeks, ACCEL_METRES.length - 1)], d.back && d.back.weeks ? ACCEL_METRES[Math.min(d.back.week + 1, ACCEL_METRES.length - 1)] : Infinity);
  return rows.map(r=>{
    if(isFlying(r.ex.id)){
      const reps = d.flying || FLYING_REPS.first;
      return Object.assign({}, r, { ex: Object.assign({}, r.ex, { vol: reps + FLYING_SETS[r.ex.id], timeShare: reps / FLYING_REPS.most }) });
    }
    if(r.color === 'red' && r !== first){
      const ex = doseTurns(r.ex, isBuild() && planIsOpen(d.plan) ? 'build' : stageOf(d));
      return ex === r.ex ? r : Object.assign({}, r, { ex });
    }
    if(r !== first) return r;
    if(r.slotKey.endsWith(TEST_SLOT)) return Object.assign({}, r, { ex: Object.assign({}, r.ex, { vol: '3x10m, 90-120s rest', timeShare: 0.5 }), orderNote: FIRST_RUNS_NOTE });
    if(isSharp(r.slotKey)) return Object.assign({}, r, { ex: Object.assign({}, r.ex, { vol: '3x' + metres + 'm, 90-120s rest', timeShare: 0.5 }), orderNote: SHARP_NOTE });
    return Object.assign({}, r, {
      ex: r.ex.id === ACCEL_SPRINTS ? Object.assign({}, r.ex, { vol: accelerationsOn(d) + 'x' + metres + 'm, 90-120s rest' }) : r.ex,
      orderNote: [r.orderNote, afterHardNote(d) || d.flyingNote || (d.speedPart ? HALF_NOTE : '')].filter(Boolean).join('. ') || null
    });
  });
}

// ---------- flying sprints (Foundation and Build) ----------
// Foundation's are relaxed 10s. Build's third step makes them faster, then longer, with the
// same conditions and more: see openSteps in build.js.
// Trained weeks never go down, so the other conditions are what stop someone running near
// top speed straight after a break, on top of easing back (time-away.js). Advanced gets
// them only while easing back, in place of its maximal sprints.
export const FLYING = 'r24';
export const FLYING_NEEDS = { weeks: 4, sessions: 4 };
// One more run for every two flying sessions done in the last six weeks.
const FLYING_REPS = { first: 2, most: 4, sessionsPerStep: 2 };
export const FLYING_HISTORY_DAYS = 42;
export const isFlying = id => ANY_FLYING.indexOf(id) >= 0;
const FLYING_SETS = { [FLYING]:'x10m fly, 4 min rest', r25:'x10m fly, 4-5 min rest', r26:'x20m fly, 5 min rest' };
// Fast ones: three at first and four after two sessions, over 10 m and then the same over 20 m.
const FAST_FIRST = 3, FAST_LONGER_AFTER = 4;
// At least this many acceleration sessions in the two weeks, and the four weeks, before.
const RECENT_SESSIONS = [{ days: 14, sessions: 1 }, { days: 28, sessions: 2 }];
const QUIET_DAYS = 5, NO_START_BEFORE_EVENT = 5;
const FLYING_NOTES = {
  early: 'Accelerations only for now. Relaxed flying sprints come after ' + FLYING_NEEDS.weeks + ' trained weeks and ' + FLYING_NEEDS.sessions + ' acceleration sessions',
  easing: 'Accelerations only today, to ease back into sprinting',
  event: 'Accelerations only for now. Relaxed flying sprints can start after your tournament',
  tired: 'Accelerations only today: flying sprints need fresher legs'
};
const isAcceleration = r => r.catKey === 'acceleration' && r.ex.id !== BUILD_UPS;
const accelerationDays = (from, to) => Object.keys(compliance).filter(d=>compliance[d].acc && d >= from && d < to).sort();
const flyingSessions = (before, ids) => daysDone(ids, before, FLYING_HISTORY_DAYS).length;
// Whether anything was done on a past day, in the app or out of it.
function wasActive(date){
  const c = compliance[date], phase = getEventPhase(date);
  return !!c && (c.d > 0 || c.status === 'played') || !!activityOnDate(date) || (!!phase && phase.phase === 'event');
}
// Whether accelerations have to come back first: no session lately, or none since a limit on
// sprints was cleared, pain, illness, a sore spot in the leg or a run of days with nothing done. Days still to come
// are left out, so later weeks are planned as if training goes on.
function mustEaseBack(dateStr, monday){
  if(RECENT_SESSIONS.some(n=>accelerationDays(addDays(monday, -n.days), monday).length < n.sessions)) return true;
  const end = dateStr < todayStr ? dateStr : todayStr, last = accelerationDays(addDays(monday, -FLYING_HISTORY_DAYS), end).pop();
  const cleared = settings.sprintsBackOn;   // set by saveLimits
  if(cleared && cleared <= dateStr && !(settings.sprintsBackLate ? last > cleared : last >= cleared)) return true;
  let quiet = 0;
  for(let date = last; date < dateStr; date = addDays(date, 1)){
    if(readinessCache[date] && holdsBackSprints(readinessCache[date])) return true;
    quiet = date >= end || wasActive(date) ? 0 : quiet + 1;
    if(quiet >= QUIET_DAYS) return true;
  }
  return false;
}
// How many flying 10s a speed day may have, and what the acceleration card says when it may
// have none. `fresh` is whether the days around it leave room for them (see planner.js).
export function flyingFor(d, { fresh, daysToEvent }){
  const none = why => ({ reps: 0, ex: FLYING, note: why ? FLYING_NOTES[why] : '' });
  const instead = isAdvanced() && !!d.back && !d.back.top && d.back.flying;
  if((isAdvanced() && !instead) || sprintsLimited()) return none();
  if(d.back && !d.back.flying) return none('easing');
  const own = mondayOf(d.dateStr), monday = own < mondayOf(todayStr) ? own : mondayOf(todayStr);
  if(d.weeks < FLYING_NEEDS.weeks || accelerationDays('', monday).length < FLYING_NEEDS.sessions) return none(instead ? 'easing' : 'early');
  if(mustEaseBack(d.dateStr, monday)) return none('easing');
  const done = flyingSessions(monday, ANY_FLYING);
  if(!done && ((daysToEvent !== null && daysToEvent <= NO_START_BEFORE_EVENT) || d.taper)) return none('event');
  if(!fresh) return none('tired');
  // Relaxed again while easing back, like Advanced's.
  if(d.openSteps.indexOf('fast') >= 0 && (!d.back || d.back.top)){
    const fast = flyingSessions(monday, [FAST_10, FAST_20]), longer = fast >= FAST_LONGER_AFTER;
    return { reps: Math.min(FLYING_REPS.most, FAST_FIRST + Math.floor((longer ? fast - FAST_LONGER_AFTER : fast) / FLYING_REPS.sessionsPerStep)), ex: longer ? FAST_20 : FAST_10, note: '' };
  }
  return { reps: Math.min(FLYING_REPS.most, FLYING_REPS.first + Math.floor(done / FLYING_REPS.sessionsPerStep)), ex: FLYING, note: '' };
}
// Whether someone has been sprinting: enough sessions lately and nothing since that means easing back.
export const sprintsLately = date => { const own = mondayOf(date), now = mondayOf(todayStr); return !mustEaseBack(date, own < now ? own : now); };
// A taper or a deload has half the flying sprints, at least one.
const half = found => Object.assign({}, found, { reps: found.reps && Math.max(1, Math.floor(found.reps / 2)) });
export const halveFlying = (d, found) => d.taper || d.deload ? half(found) : found;
// The ones that go with the sharpening sprints before a main event. Advanced has its all-out
// sprints on other days, so it gets two of the longer ones here.
const SHARP_ADVANCED = 2;
export function sharpFlying(d, fits){
  if(!fits) return { reps: 0, ex: FLYING, note: '' };
  if(isAdvanced() && !(d.back && !d.back.top)) return { reps: sprintsLimited() ? 0 : SHARP_ADVANCED, ex: FAST_20, note: '' };
  return Object.assign(half(flyingFor(d, { fresh: true, daysToEvent: d.status.daysOut })), { note: '' });
}
// Takes flying 10s off a day that isn't over when they no longer fit it: the schedule changed
// after it was started, or its accelerations are gone. Ticked ones stay.
export function checkFlying(d, rows){
  const row = rows.find(r=>isFlying(r.baseExId));
  if(!row || !planIsOpen(d.plan) || (checklistCache[d.dateStr] || new Set()).has(row.slotKey)) return rows;
  return d.flyingOff || !rows.some(isAcceleration) ? rows.filter(r=>r !== row) : rows;
}

// Swaps the planner never makes by itself, by the category they stand in for: solo runs
// when there is nobody to play small-sided games with, runs when there is no bike, and arm
// care that needs no band.
const EXTRA_SWAPS = { game_specific: ['b23'], rsa: ['b23'], alt_modality: ['b3', 'b4'], [ARM_CARE]: ['g32'] };
const BAND_ROTATION = 'g29';
const SOLO_RUNS_AFTER_WEEKS = 4;

// The exercise a saved swap names, if it belongs in that category or stands in for it.
export function findSwap(cat, id){
  if(!cat || !id) return null;
  return cat.list.concat(cat.replaced || []).find(x=>x.id === id) || ((EXTRA_SWAPS[cat.key] || []).indexOf(id) >= 0 ? findExercise(id) : null);
}
// The extra swaps to offer for one of a day's rows, leaving out what the day already has.
export function extraSwaps(row, rows, dateStr){
  if(isTopUp(row.slotKey)) return [];
  if(row.catKey === 'game_specific' && weeksTrainedBefore(dateStr) < SOLO_RUNS_AFTER_WEEKS) return [];
  if(row.catKey === ARM_CARE && row.baseExId !== BAND_ROTATION) return [];
  return (EXTRA_SWAPS[row.catKey] || []).filter(id=>id !== row.baseExId && !rows.some(r=>r.slotKey !== row.slotKey && r.ex.id === id)).map(findExercise);
}
