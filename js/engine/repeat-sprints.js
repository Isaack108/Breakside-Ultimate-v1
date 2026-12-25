// Repeat sprints before the season, and Advanced's point-length repeats in it: who may have
// them, how many sets, and which days are clear enough. The planner picks the day. The rules
// are in docs/training-principles.md ("Repeat sprints").
import { addDays } from '../util.js';
import { findExercise } from '../data.js';
import { checklistCache } from '../storage/state.js';
import { daysDone, eventSoon, REPEATS, sprintsLimited } from './build.js';
import { isAdvanced, exerciseBlocked } from './limits.js';
import { sprintsLately } from './speed.js';

// Point-length repeats hold sprints and hard cuts too, so they follow the same rules.
const POINT_REPEATS = ['b20', 'b22'];
// Too many turns of 180° when tired. Nobody is given these, but old days still show them.
const SHUTTLES = ['b2', 'b8', 'b9', 'b21'];
export const isShuttle = id => SHUTTLES.indexOf(id) >= 0;
export const isSprintRepeat = id => id === REPEATS || POINT_REPEATS.indexOf(id) >= 0;
export const hasRepeats = plan => plan.rows.some(r=>r.exId === REPEATS);

// Ticked ones count even if their day has been planned again or marked off since. A stand-in
// for them has a slot of its own.
const REPEAT_SLOT = /:blue:(rsa|game_sim_rsa):0$/;
export const tickedRepeats = date => Array.from(checklistCache[date] || []).some(k=>REPEAT_SLOT.test(k));
export const repeatsBeside = date => [-1, 0, 1].some(n=>tickedRepeats(addDays(date, n)));

// Whether the player is ready for either kind: sprinting lately, with no limit on sprints and
// not easing back.
export const canSprintTired = d => !sprintsLimited() && sprintsLately(d.dateStr) && !(d.back && !d.back.top);
// The first ones never come just before a tournament.
export const firstTooClose = d => !daysDone([REPEATS], d.dateStr).length && eventSoon(d.dateStr);
export const canRepeat = d => d.phase === 'preseason' && (isAdvanced() || d.openSteps.indexOf('repeats') >= 0) &&
  !exerciseBlocked(findExercise(REPEATS)) && canSprintTired(d) && !firstTooClose(d);

// Two sets, and three after three sessions in the last six weeks. A deload leaves one.
const MORE_AFTER = 3, SETS = [2, 3], SETS_TIME = [1, 1.6];
export const doseRepeats = (rows, d) => rows.map(r=>{
  if(r.ex.id !== REPEATS) return r;
  const i = daysDone([REPEATS], d.dateStr).length >= MORE_AFTER ? 1 : 0;
  return Object.assign({}, r, { ex: Object.assign({}, r.ex, { vol: SETS[i] + 'x(6x20m), 30s rest' + (d.deload ? '' : ', 3 min between sets'), timeShare: SETS_TIME[i] }) });
});
