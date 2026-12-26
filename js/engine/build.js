// The Build stage, between Foundation and Advanced: which of its steps are open, and its
// harder jumps. Steps open one at a time, so jumps, sprints and turns never all get harder in
// the same week. The rules are in docs/training-principles.md ("The Build stage").
import { findCategory, findExercise } from '../data.js';
import { addDays, daysBetween, isDate, mondayOf } from '../util.js';
import { checklistCache, didOn, events, overridesCache, planCache, settings, tests, todayStr } from '../storage/state.js';
import { taperOn } from './calendar.js';
import { landingResult, uncleanFor } from './fitness-tests.js';
import { exerciseBlocked, isBuild } from './limits.js';
import { foundationProgress, sessionsDone } from './scoring.js';
import { activeSeasonPhase } from './season.js';

export const JUMPS_CAT = 'build_jumps';
const TWO_FEET = ['r27', 'r28'], ONE_LEG = ['r29', 'r30'], JUMP_SLOTS = [TWO_FEET, ONE_LEG];
export const FAST_10 = 'r25', FAST_20 = 'r26', ANY_FLYING = ['r24', FAST_10, FAST_20];
export const FULL_SPEED_CUTS = 'r31', SHARP_TURNS = 'r9', REPEATS = 'b1';
// In the order they open.
export const BUILD_STEPS = [
  { key:'twoFeet', ids:TWO_FEET, label:'two-foot jumps' },
  { key:'oneLeg', ids:ONE_LEG, label:'one-leg jumps' },
  { key:'fast', ids:[FAST_10, FAST_20], label:'faster flying sprints' },
  { key:'cuts', ids:[FULL_SPEED_CUTS], label:'90° cuts at full speed' },
  { key:'turns', ids:[SHARP_TURNS], label:'5-10-5s, with your first 180° turns' },
  { key:'repeats', ids:[REPEATS], label:'repeat sprints, only in pre-season and when a day is clear' }
];
const HISTORY_DAYS = 42;                 // work not done for this long counts as new again
const NOTHING_NEW_BEFORE_EVENT = 5;      // days, as for the first flying 10s
const FIRST_LANDING_SESSIONS = 4;        // only an override gets here with fewer
const FLYING_BEFORE_FAST = 2;
// Before Advanced's depth jumps: days with one-leg jumps in the last six weeks.
export const JUMP_SESSIONS_REQUIRED = 4;

// ---------- what has been done lately ----------
// The days, in the `days` before the week a date is in, that had any of these exercises
// ticked, as they were done. Weeks still to come go by the weeks before this one.
const historyEnd = date => mondayOf(date < todayStr ? date : todayStr);
export function daysDone(ids, date, days = HISTORY_DAYS){
  const monday = historyEnd(date), out = [];
  for(let i = 1; i <= days; i++){
    const day = addDays(monday, -i), plan = planCache[day], ticked = checklistCache[day], swaps = overridesCache[day] || {};
    if(plan && ticked && plan.rows.some(r=>ids.indexOf(didOn(day, r.slotKey) || swaps[r.slotKey] || r.exId) >= 0 && ticked.has(r.slotKey))) out.push(day);
  }
  return out;
}

export const jumpSessions = () => daysDone(ONE_LEG, todayStr).length;

// ---------- the steps ----------
const allBlocked = ids => ids.map(findExercise).every(ex=>exerciseBlocked(ex));
// Whether limits take out flying sprints or any of Foundation's accelerations: skipping one
// with "This hurts" means sprinting hurts.
export const sprintsLimited = () => [findExercise(ANY_FLYING[0])]
  .concat(findCategory('red', 'acceleration').list.filter(ex=>!ex.tier && !ex.swapOnly)).some(ex=>exerciseBlocked(ex));
// Limits that rule out the easier kind rule out the harder one too: two feet come before one,
// and full-speed cuts before sharp turns. Neither goes with sprinting that hurts.
const stepWith = ex => BUILD_STEPS.find(s=>s.ids.indexOf(ex.id) >= 0);
// Whether an exercise is Build's own work, from a step that is not in `open`.
export const isStepShut = (ex, open) => !!stepWith(ex) && open.indexOf(stepWith(ex).key) < 0;
const stepOf = key => BUILD_STEPS.find(s=>s.key === key);
const NEEDS_SPRINTS = ['fast', 'cuts', 'turns', 'repeats'];
const ruledOut = step => allBlocked(step.ids) || (step.key === 'oneLeg' && allBlocked(TWO_FEET)) || (NEEDS_SPRINTS.indexOf(step.key) >= 0 && sprintsLimited()) || (step.key === 'turns' && allBlocked([FULL_SPEED_CUTS]));
export const eventSoon = date => !!taperOn(date) || events.some(ev=>{ const days = daysBetween(date, ev.start); return days > 0 && days <= NOTHING_NEW_BEFORE_EVENT; });
// Whether there was a clean landing check before a date, and since Build was last left for
// Foundation. The version before this one leaves Advanced for Foundation too, without a note in
// `buildBefore`; going from Advanced to Build keeps `buildSince`.
export function checkedSinceLeaving(date){
  const fromAdvanced = (settings.advancedBefore || []).filter(x=>!settings.buildSince || x.to <= settings.buildSince);
  const left = (settings.buildBefore || []).concat(fromAdvanced).map(x=>x.to).sort().pop() || '';
  return tests.some(t=>t.date > left && t.date < date && landingResult(t).check === 'clean');
}
// Whether the steps still wait for that check and a few landing sessions.
export const stepsWait = date => !checkedSinceLeaving(date) || sessionsDone().landings < FIRST_LANDING_SESSIONS;
// The step that is new now or comes next, or null once all have been done lately.
export const nextStep = date => BUILD_STEPS.find(s=>!ruledOut(s) && !daysDone(s.ids, date).length) || null;
// The steps open on each of these days, which are in one week: every one done lately, and at
// most one new one. That waits until those before it are done, for a trained week in Build for
// each place it is down the list, and until after a tournament. A step that limits rule out still
// counts toward those weeks, so a limit never brings the next one forward.
export function openStepsOn(dates){
  if(!isBuild() || dates.every(stepsWait)) return dates.map(()=>[]);
  const next = nextStep(dates[0]), possible = BUILD_STEPS.filter(s=>!ruledOut(s)), done = possible.filter(s=>s !== next && daysDone(s.ids, dates[0]).length > 0);
  // Nor in a week whose leg limits changed: the step after one that now hurts would start at once.
  const limitsChanged = isDate(settings.legLimitsOn) && mondayOf(settings.legLimitsOn) === mondayOf(dates[0]);
  const ready = !!next && !limitsChanged && foundationProgress(historyEnd(dates[0])).buildWeeks >= BUILD_STEPS.indexOf(next) &&
    (next.key !== 'fast' || daysDone(ANY_FLYING, dates[0]).length >= FLYING_BEFORE_FAST);
  const inPhase = s => s.key !== 'repeats' || activeSeasonPhase(dates[0]) === 'preseason';
  return dates.map(date=> stepsWait(date) ? [] : possible.filter(inPhase).filter(s=> s === next ? ready && !eventSoon(date) && !uncleanFor(date) : done.indexOf(s) >= 0).map(s=>s.key));
}
export const openSteps = date => openStepsOn([date])[0];

// ---------- the jumps ----------
// Jumps that were ticked count, even if their day has been planned again or marked off since.
export const tickedJumps = dateStr => Array.from(checklistCache[dateStr] || []).some(k=>k.indexOf(':red:' + JUMPS_CAT + ':') >= 0);
export const JUMP_DAYS = 2;              // a week
// Sets for the two landing drills before the jumps, then for each kind of jump. Foot
// contacts: 35, 64, 74 and 50, counting a two-foot landing as one.
const JUMP_REST = ', 60s rest';
const JUMP_DOSES = {
  first:  { landings:['2x4', '2x3/side'], jumps:['3x5'] },                  // 8 + 12 + 15
  base:   { landings:['2x5', '2x4/side'], jumps:['4x5', '3x3/side'] },      // 10 + 16 + 20 + 18
  full:   { landings:['2x5', '2x4/side'], jumps:['4x6', '3x4/side'] },      // 10 + 16 + 24 + 24
  season: { landings:['2x5', '2x4/side'], jumps:['3x4', '2x3/side'] }       // 10 + 16 + 12 + 12
};
const RESTART_DAYS = 28, FULL_AFTER_WEEKS = 4;
// How many jumps a jump day has: a small dose until one-leg jumps open and after a month
// without any, and a smaller one in-season and in a taper. A deload halves whichever it is.
export function jumpDoseFor(d){
  if((d.openSteps.indexOf('oneLeg') < 0 && !ruledOut(stepOf('oneLeg'))) || !daysDone(TWO_FEET, d.dateStr, RESTART_DAYS).length) return 'first';
  if(d.phase === 'inseason' || d.taper) return 'season';
  return new Set(daysDone(TWO_FEET, d.dateStr).map(mondayOf)).size >= FULL_AFTER_WEEKS ? 'full' : 'base';
}
export const landingsBeforeJumps = d => JUMP_DOSES[d.jumps].landings;
// The jumps for one day. `turn` goes up by one each landing day. One a limit on the groin rules
// out gives its place to the other of its kind.
export function jumpsFor(turn, d){
  return JUMP_SLOTS.slice(0, d.openSteps.indexOf('oneLeg') < 0 ? 1 : JUMP_DOSES[d.jumps].jumps.length).map((ids, slot)=>{
    const lead = Math.abs(turn) % ids.length;
    return { slot, jump: ids.slice(lead).concat(ids.slice(0, lead)).map(findExercise).find(ex=>!exerciseBlocked(ex)) };
  }).filter(x=>x.jump);
}
// Whether a day may have them, as far as the player's progress and time away go. Easing back
// for weeks has landing drills of its own.
export const canPlanJumps = d => d.openSteps.indexOf('twoFeet') >= 0 && !(d.back && (d.back.weeks || d.back.noJumps || d.back.smallLandings));
export const sameJumpSlot = (a, b) => JUMP_SLOTS.some(s=>s.indexOf(a) >= 0 && s.indexOf(b) >= 0);
export const isJump = r => r.catKey === JUMPS_CAT;
export const isJumpId = id => JUMP_SLOTS.some(ids=>ids.indexOf(id) >= 0);
export function doseJumps(rows, d){
  const first = rows.find(isJump);
  if(!first || !d.jumps) return rows;
  return rows.map(r=>{
    const slot = isJump(r) ? JUMP_SLOTS.findIndex(ids=>ids.indexOf(r.ex.id) >= 0) : -1, dose = JUMP_DOSES[d.jumps].jumps[slot];
    return !dose ? r : Object.assign({}, r, { ex: Object.assign({}, r.ex, { vol: dose + JUMP_REST }),
      orderNote: r === first ? 'After the landing drills, before any sprints. Stop when a landing gets loud or wobbly' : null });
  });
}

// ---------- turns ----------
// A 5-10-5 has two turns of 180°, so Build's two or three make 4 to 6. `tier` is the day's.
export const doseTurns = (ex, tier) => ex.id === SHARP_TURNS && tier === 'build' ? Object.assign({}, ex, { vol: '2-3 reps, 2 min rest', timeShare: 0.6 }) : ex;
