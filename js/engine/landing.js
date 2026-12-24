// The landing block: which drills a day gets and how much of each. Foundation has four drills.
// Build's jump days and Advanced keep the middle two, before harder jumps.
// Which days get it is decided with the rest of the week, in planner.js.
import { findExercise } from '../data.js';
import { daysBetween } from '../util.js';
import { landingsBeforeJumps } from './build.js';
import { exerciseBlocked, stageOf } from './limits.js';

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
// Jump and stick, then a one-leg landing. Advanced's dose is 26 contacts.
const SHORT_BLOCK = [1, 2], ADVANCED_DOSE = ['2x5', '2x4/side'];
// Trained weeks with a landing session needed for the 40-contact speed day, then the 50.
const LANDING_STEPS = [2, 4];

// Two days a week at first, for a player easing back, and after a check that wasn't clean.
export function landingDaysPerWeek(weeks, small){ return !small && weeks >= LANDING_STEPS[1] ? 3 : 2; }
export const hasLanding = plan => !!plan && plan.rows.some(r=>r.catKey === LANDING_CAT);
export const sameLandingSlot = (a, b) => LANDING_SLOTS.some(s=>s.indexOf(a) >= 0 && s.indexOf(b) >= 0);
// Easing back, or after a check that wasn't clean, everyone has Foundation's four small drills.
export const landsSmall = d => !!d.back && (d.back.weeks > 0 || !!d.back.smallLandings);
export const hasShortBlock = d => !!d.jumps || (stageOf(d) === 'advanced' && !landsSmall(d));
// Whole weeks since a Monday, counted in calendar days so clock changes don't matter.
export const weekIndex = mondayStr => Math.round(daysBetween('2024-01-01', mondayStr) / 7);

// The drills for one landing day. `turn` goes up by one each time. A drill your
// limits rule out gives its place to the other one in its slot.
export function landingDrills(turn, short){
  return LANDING_SLOTS.map((ids, slot)=>{
    if(short && SHORT_BLOCK.indexOf(slot) < 0) return {};
    const lead = Math.abs(turn) % ids.length;
    const drill = ids.slice(lead).concat(ids.slice(0, lead)).map(findExercise).find(ex=>!exerciseBlocked(ex));
    return { slot, drill };
  }).filter(x=>x.drill);
}
const FILM_NOTE = '. Film three landings this week, from the front and side: quiet, knees over toes, held';
export const filmingNote = d => d.filming ? FILM_NOTE : '';
// Puts the day's dose on its landing rows, and says when to do them. Other rows
// come back as they were. `landingSmall` marks a speed day after a hard day, and `filming`
// the first landing day of the week (see planner.js).
export function doseLanding(rows, d){
  const first = rows.find(r=>r.catKey === LANDING_CAT);
  if(!first) return rows;
  const weeks = d.landingWeeks, short = !hasShortBlock(d) ? null : d.jumps ? landingsBeforeJumps(d) : ADVANCED_DOSE;
  const step = weeks < LANDING_STEPS[0] || landsSmall(d) ? 'start' : !(d.counts.red > 0) || d.landingSmall ? 'small' : weeks < LANDING_STEPS[1] ? 'build' : 'full';
  return rows.map(r=>{
    const slot = r.catKey === LANDING_CAT ? LANDING_SLOTS.findIndex(ids=>ids.indexOf(r.ex.id) >= 0) : -1;
    if(slot < 0) return r;
    const dose = (short && short[SHORT_BLOCK.indexOf(slot)]) || LANDING_DOSES[step][slot];
    return Object.assign({}, r, {
      ex: Object.assign({}, r.ex, { vol: dose + LANDING_REST }),
      orderNote: r === first ? 'Right after the warm-up, while fresh' + filmingNote(d) : null
    });
  });
}
