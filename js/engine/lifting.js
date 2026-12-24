// Foundation's lighter lifting: the sets, reps and effort of each lift, and when they
// step up. Advanced keeps the bank's sets and the four-week wave's effort.
import { EXERCISES } from '../data.js';
import { isAdvanced } from './limits.js';
import { getProgressionWeek, getRPETargetForWeek } from './progression.js';
import { liftSessionsBefore } from './scoring.js';
import { readinessRpeCap } from './volume.js';

// Finished lifting sessions before the step up from 2 sets to 3.
const FIRST_LIFT_SESSIONS = 4;
const LIFT_STEPS = {
  first: { sets: 2, reps: '8', label: 'RPE 6-7', desc: '(stop with 3-4 reps left)',
    note: 'Pick a weight you could lift 11 or 12 times. Never lift to failure.' },
  later: { sets: 3, reps: '6-10', label: 'RPE 7-8', desc: '(stop with 2-3 reps left)',
    note: 'Add weight once every set reaches 10 reps. Never lift to failure.' }
};
// The lifts Foundation has. The med-ball throw and the carries keep their reps or
// distance: throws stay fast, and a carry has no reps to count.
const FOUNDATION_LIFTS = EXERCISES.orange.filter(c=>!c.tier).flatMap(c=>c.list).map(ex=>ex.id);
const FIXED_AMOUNT = ['o16', 'o14', 'o15'];

// A day that is finished or started keeps the tier it was built in, so unlocking
// Advanced never relabels the work you did. `d` needs only a dateStr for a day ahead.
const liftsAdvanced = d => d.plan && d.plan.tier ? d.plan.tier === 'advanced' : isAdvanced();
const liftStep = d => LIFT_STEPS[liftSessionsBefore(d.dateStr) < FIRST_LIFT_SESSIONS ? 'first' : 'later'];

// The exercise with its Foundation dose for that day. Anything else comes back as it was.
export function doseLift(ex, d){
  if(FOUNDATION_LIFTS.indexOf(ex.id) < 0 || liftsAdvanced(d)) return ex;
  const step = liftStep(d);
  const [, bankSets, amount, extra] = ex.vol.match(/^(\d+)x([^,]+)(.*)$/);   // "4x6/side, 3010"
  const side = amount.endsWith('/side') ? '/side' : '';
  return Object.assign({}, ex, {
    vol: step.sets + 'x' + (FIXED_AMOUNT.indexOf(ex.id) >= 0 ? amount : step.reps + side) + extra,
    timeShare: step.sets / Number(bankSets)
  });
}
// While easing back after time away, in place of the note about adding weight.
const returnLiftNote = d => !d.back || !d.back.weeks ? '' :
  'Easing back: lift less than last time, stop with at least ' + (10 - Number(readinessRpeCap(liftStep(d).label, d.back.share).slice(4))) + ' reps left, and add no weight this week.';
// Puts the day's dose on its lifts, and says on the first one how to pick the weight.
export function doseLifts(rows, d){
  if(liftsAdvanced(d)) return rows;
  const dosed = r => r.color === 'orange' && FOUNDATION_LIFTS.indexOf(r.ex.id) >= 0;
  const first = rows.find(r=>dosed(r) && FIXED_AMOUNT.indexOf(r.ex.id) < 0);
  return rows.map(r=>dosed(r) ? Object.assign({}, r, { ex: doseLift(r.ex, d), orderNote: r === first ? returnLiftNote(d) || liftStep(d).note : r.orderNote }) : r);
}
// The effort to aim for on a day's lifts, or on one of them.
export function liftTarget(d, ex){
  if(liftsAdvanced(d)) return getRPETargetForWeek(getProgressionWeek(d.dateStr));
  const { label, desc } = liftStep(d);
  return { label, desc: ex && FIXED_AMOUNT.indexOf(ex.id) >= 0 ? '' : desc };
}
// Where the log form starts when you have never logged that lift.
export const liftLogDefaults = d => liftsAdvanced(d) ? { reps: 5, rpe: 8 } : { reps: 8, rpe: 7 };
