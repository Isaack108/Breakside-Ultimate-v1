// Foundation's landing block: which drills a day gets and how much of each.
// Which days get it is decided with the rest of the week, in planner.js.
import { findExercise } from '../data.js';
import { daysBetween, mondayOf } from '../util.js';
import { exerciseBlocked } from './limits.js';
import { foundationProgress } from './scoring.js';

export const LANDING_CAT = 'landing';
// The block in order. Where a slot has two drills they take turns: forward and
// sideways one-leg landings, then small hops and low box jumps.
const LANDING_SLOTS = [['g17'], ['g18'], ['g19', 'g20'], ['g21', 'g22']];
// Sets for each slot. Foot contacts (both legs): 28, then 40 or 50 on the speed
// day, and 25 on any other day. Both drills in a slot share a dose, so taking
// turns or swapping never changes the total.
const LANDING_REST = ', 60s rest';
const LANDING_DOSES = {
  start: ['2x4', '2x3', '1x3/side', '1x8'],    // 8 + 6 + 6 + 8 = 28
  build: ['2x5', '2x4', '2x3/side', '1x10'],   // 10 + 8 + 12 + 10 = 40
  full:  ['2x5', '3x4', '2x4/side', '2x6'],    // 10 + 12 + 16 + 12 = 50
  small: ['1x5', '2x3', '1x3/side', '1x8']     // 5 + 6 + 6 + 8 = 25
};
// Finished weeks of training needed for the 40-contact speed day, then the 50.
const LANDING_STEPS = [2, 4];

// Counted up to the Monday of the week in question, so the dose cannot change
// partway through a week and a finished day keeps the one it had.
const weeksTrainedBefore = dateStr => foundationProgress(mondayOf(dateStr)).adherentWeeks;
export function landingDaysPerWeek(dateStr){ return weeksTrainedBefore(dateStr) >= LANDING_STEPS[1] ? 3 : 2; }
export const hasLanding = plan => !!plan && plan.rows.some(r=>r.catKey === LANDING_CAT);
export const sameLandingSlot = (a, b) => LANDING_SLOTS.some(s=>s.indexOf(a) >= 0 && s.indexOf(b) >= 0);
// Whole weeks since a Monday, counted in calendar days so clock changes don't matter.
export const weekIndex = mondayStr => Math.round(daysBetween('2024-01-01', mondayStr) / 7);

// The drills for one landing day. `turn` goes up by one each time. A drill your
// limits rule out gives its place to the other one in its slot.
export function landingDrills(turn){
  return LANDING_SLOTS.map((ids, slot)=>{
    const lead = Math.abs(turn) % ids.length;
    const drill = ids.slice(lead).concat(ids.slice(0, lead)).map(findExercise).find(ex=>!exerciseBlocked(ex));
    return { slot, drill };
  }).filter(x=>x.drill);
}
// Puts the day's dose on its landing rows, and says when to do them. Other rows
// come back as they were.
export function doseLanding(rows, d){
  const first = rows.find(r=>r.catKey === LANDING_CAT);
  if(!first) return rows;
  const weeks = weeksTrainedBefore(d.dateStr);
  const step = weeks < LANDING_STEPS[0] ? 'start' : !(d.counts.red > 0) ? 'small' : weeks < LANDING_STEPS[1] ? 'build' : 'full';
  return rows.map(r=>{
    const slot = r.catKey === LANDING_CAT ? LANDING_SLOTS.findIndex(ids=>ids.indexOf(r.ex.id) >= 0) : -1;
    if(slot < 0) return r;
    return Object.assign({}, r, {
      ex: Object.assign({}, r.ex, { vol: LANDING_DOSES[step][slot] + LANDING_REST }),
      orderNote: r === first ? 'Right after the warm-up, while fresh' : null
    });
  });
}
