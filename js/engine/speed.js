// Speed and running rules that depend on training so far: how far accelerations go,
// when Foundation gets relaxed flying 10s and how many, and swaps from outside a slot's
// own rotation.
import { findCategory, findExercise } from '../data.js';
import { addDays, mondayOf } from '../util.js';
import { checklistCache, compliance, planCache, planIsOpen, readinessCache, settings, todayStr } from '../storage/state.js';
import { getEventPhase } from './calendar.js';
import { afterHardNote } from './hard-days.js';
import { exerciseBlocked, isAdvanced } from './limits.js';
import { BUILD_UPS, holdsBackSprints } from './readiness.js';
import { activityOnDate, weeksTrainedBefore } from './scoring.js';
import { ARM_CARE } from './throwing.js';
import { TEST_SLOT } from './time-away.js';

// Metres per acceleration sprint after 0, 1, 2 and 3 or more trained weeks with a session of them.
const ACCEL_METRES = [10, 10, 15, 20];
const ACCEL_SPRINTS = 'r15';
const FIRST_RUNS_NOTE = 'Straight after the warm-up. Hard work comes back once these are pain-free: if anything hurts, stop and leave them unticked';
const BUILD_UPS_NOTE = 'In place of the warm-up\'s build-up runs. Your last two speed days were cut short.';

// Puts the day's distance on its acceleration sprints and its number of flying 10s on
// those, and in Foundation says why there are none. The distance ignores the tier, so
// unlocking Advanced never changes a finished day.
export function doseSpeed(rows, d){
  if(rows.some(r=>r.ex.id === BUILD_UPS)) rows = rows.map(r=>r.ex.id === BUILD_UPS ? Object.assign({}, r, { orderNote: BUILD_UPS_NOTE }) : r);
  const first = rows.find(isAcceleration);
  // A return from time away starts at 10 m again, and 15 m in its second week.
  const metres = Math.min(ACCEL_METRES[Math.min(d.sprintWeeks, ACCEL_METRES.length - 1)], d.back && d.back.weeks ? ACCEL_METRES[Math.min(d.back.week + 1, ACCEL_METRES.length - 1)] : Infinity);
  return rows.map(r=>{
    if(r.ex.id === FLYING){
      const reps = d.flying || FLYING_REPS.first;
      return Object.assign({}, r, { ex: Object.assign({}, r.ex, { vol: reps + 'x10m fly, 4 min rest', timeShare: reps / FLYING_REPS.most }) });
    }
    if(r !== first) return r;
    if(r.slotKey.endsWith(TEST_SLOT)) return Object.assign({}, r, { ex: Object.assign({}, r.ex, { vol: '3x10m, 90-120s rest', timeShare: 0.5 }), orderNote: FIRST_RUNS_NOTE });
    return Object.assign({}, r, {
      ex: r.ex.id === ACCEL_SPRINTS ? Object.assign({}, r.ex, { vol: '6x' + metres + 'm, 90-120s rest' }) : r.ex,
      orderNote: [r.orderNote, afterHardNote(d) || d.flyingNote].filter(Boolean).join('. ') || null
    });
  });
}

// ---------- relaxed flying 10s (Foundation) ----------
// Trained weeks never go down, so the other conditions are what stop someone running near
// top speed straight after a break, on top of easing back (time-away.js). Advanced gets
// them only while easing back, in place of its maximal sprints.
export const FLYING = 'r24';
export const FLYING_NEEDS = { weeks: 4, sessions: 4 };
// One more run for every two flying sessions done in the last six weeks.
const FLYING_REPS = { first: 2, most: 4, sessionsPerStep: 2 };
export const FLYING_HISTORY_DAYS = 42;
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
function flyingSessions(before){
  let done = 0;
  for(let i = 1; i <= FLYING_HISTORY_DAYS; i++){
    const date = addDays(before, -i), plan = planCache[date], ticked = checklistCache[date];
    if(plan && ticked && plan.rows.some(r=>r.exId === FLYING && ticked.has(r.slotKey))) done++;
  }
  return done;
}
// Whether limits take out flying 10s or any of Foundation's accelerations: skipping one
// with "This hurts" means sprinting hurts.
const sprintsLimited = () => [findExercise(FLYING)]
  .concat(findCategory('red', 'acceleration').list.filter(ex=>!ex.tier && !ex.swapOnly)).some(ex=>exerciseBlocked(ex));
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
  const none = why => ({ reps: 0, note: why ? FLYING_NOTES[why] : '' });
  const instead = isAdvanced() && !!d.back && !d.back.top && d.back.flying;
  if((isAdvanced() && !instead) || sprintsLimited()) return none();
  if(d.back && !d.back.flying) return none('easing');
  const own = mondayOf(d.dateStr), monday = own < mondayOf(todayStr) ? own : mondayOf(todayStr);
  if(d.weeks < FLYING_NEEDS.weeks || accelerationDays('', monday).length < FLYING_NEEDS.sessions) return none(instead ? 'easing' : 'early');
  if(mustEaseBack(d.dateStr, monday)) return none('easing');
  const done = flyingSessions(monday);
  if(!done && daysToEvent !== null && daysToEvent <= NO_START_BEFORE_EVENT) return none('event');
  if(!fresh) return none('tired');
  return { reps: Math.min(FLYING_REPS.most, FLYING_REPS.first + Math.floor(done / FLYING_REPS.sessionsPerStep)), note: '' };
}
// Takes flying 10s off a day that isn't over when they no longer fit it: the schedule changed
// after it was started, or its accelerations are gone. Ticked ones stay.
export function checkFlying(d, rows){
  const row = rows.find(r=>r.baseExId === FLYING);
  if(!row || !planIsOpen(d.plan) || (checklistCache[d.dateStr] || new Set()).has(row.slotKey)) return rows;
  return d.flyingOff || !rows.some(isAcceleration) ? rows.filter(r=>r !== row) : rows;
}

// Swaps the planner never makes by itself, by the category they stand in for: solo runs
// when there is nobody to play small-sided games with, runs when there is no bike, and arm
// care that needs no band.
const EXTRA_SWAPS = { game_specific: ['b23'], alt_modality: ['b3', 'b4'], [ARM_CARE]: ['g32'] };
const BAND_ROTATION = 'g29';
const SOLO_RUNS_AFTER_WEEKS = 4;

// The exercise a saved swap names, if it belongs in that category or stands in for it.
export function findSwap(cat, id){
  if(!cat || !id) return null;
  return cat.list.find(x=>x.id === id) || ((EXTRA_SWAPS[cat.key] || []).indexOf(id) >= 0 ? findExercise(id) : null);
}
// The extra swaps to offer for one of a day's rows, leaving out what the day already has.
export function extraSwaps(row, rows, dateStr){
  if(row.catKey === 'game_specific' && weeksTrainedBefore(dateStr) < SOLO_RUNS_AFTER_WEEKS) return [];
  if(row.catKey === ARM_CARE && row.baseExId !== BAND_ROTATION) return [];
  return (EXTRA_SWAPS[row.catKey] || []).filter(id=>!rows.some(r=>r.slotKey !== row.slotKey && r.ex.id === id)).map(findExercise);
}
