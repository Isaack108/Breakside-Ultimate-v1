// Keeps hard work off the day before and the day after a hard day: a Medium-or-harder game
// or practice, or a day in a tournament's taper, event or recovery window. Throwing, lifts,
// easy running, accelerations and landing drills stay.
import { TRAINABLE } from '../data.js';
import { checklistCache, didOn, overridesCache, planIsOpen, todayStr } from '../storage/state.js';
import { easierRow } from './check-in.js';
import { loadsHard } from './limits.js';
import { BUILD_UPS, changesDay } from './readiness.js';
import { isShuttle, isSprintRepeat } from './repeat-sprints.js';
import { isFlying } from './speed.js';
import { isHardThrow, throwFits, THROWING_CAT } from './throwing.js';
import { isSharp, isTopUp } from './taper.js';
import { TEST_SLOT } from './time-away.js';

// Top speed, hard cuts and turns, reactive jumps, layouts.
export const HARD_AREAS = ['speed', 'cutting', 'jumping'];
// All-out intervals, on foot or on a bike.
const BIKE_SPRINTS = ['b5', 'b6'];
export const isHardWork = ex => loadsHard(ex, HARD_AREAS) || loadsHard(ex, ['running']) || BIKE_SPRINTS.indexOf(ex.id) >= 0;

// Skill drills whose tags are lighter but whose reps still end in a sprint or a jump: timed
// cuts, ladder exits, box-outs that finish with a jump, and throw-and-chase.
const SPRINT_OR_JUMP_DRILLS = ['s6', 's8', 's12', 's14'];
export const tooHardNearby = ex => isHardWork(ex) || SPRINT_OR_JUMP_DRILLS.indexOf(ex.id) >= 0;

// Layouts and other hard jumping for the disc stay off a day with Build's jumps or repeat sprints.
export const tooManyJumps = (d, r, ex) => (!!d.jumps || !!d.repeats) && r.color === 'skill' && loadsHard(ex, ['jumping']);

export const isHardDay = status => !!status && !status.isOff && !!status.meta.blocksHeavy;
export const isDayAfterHard = d => isHardDay(d.prev);
// The hard day itself counts too: a lift after practice, or throwing in a taper.
export const isNearHardDay = d => !d.status.isOff && [d.status, d.prev, d.next].some(isHardDay);
// Accelerations fit the day after an ordinary hard day, but never the hard day itself, the
// day before one, or the day after a tournament window.
export const accelerationsFit = d => !isHardDay(d.status) && !isHardDay(d.next) && !(isHardDay(d.prev) && d.prev.source !== 'manual');

export const isTicked = (d, r) => !!checklistCache[d.dateStr] && checklistCache[d.dateStr].has(r.slotKey);
export const liftsTicked = d => !!d.plan && d.plan.rows.some(r=>r.color === 'orange' && isTicked(d, r));
// Whether a started, locked or finished day lost all its speed to a hard day next to it, so
// another day may have the week's speed. Not when a low check-in took it: that is never owed.
export function speedLostToHardDay(d){
  if(!d.counts.red || changesDay(d) || (d.plan && d.plan.back && d.plan.back.level)) return false;
  if(!planIsOpen(d.plan)) return !!d.plan.shown && !d.plan.shown.some(r=>r.color === 'red');
  return !accelerationsFit(d) && !(d.plan && d.plan.rows.some(r=>r.color === 'red' && isTicked(d, r)));
}

// What stands in has a slot of its own, so a tick never lands on the exercise it stood in for.
export const CLEAR_SLOT = ':clear';
export const leftForTaper = (d, r) => tooLate(d, r) || (isSharp(r.slotKey) && !!d.sharpOff);
const goes = (d, r) => TRAINABLE.indexOf(r.color) >= 0 && !isFlying(r.baseExId) && !isSharp(r.slotKey) && !r.slotKey.endsWith(TEST_SLOT) &&   // flying sprints: see checkFlying
  (r.color === 'red' ? r.catKey !== 'acceleration' || r.ex.id === BUILD_UPS || !accelerationsFit(d) : tooHardNearby(r.ex));
// Work that a tournament added later rules out on a started, locked or swapped day: lifts too close
// to it, and conditioning in a long taper.
const tooLate = (d, r) => (r.color === 'orange' && !!d.liftsClosed && !liftsTicked(d)) || (r.color === 'blue' && !!d.taper && !isTopUp(r.slotKey));
// The day's exercises with hard work replaced by something easier of its kind, or left out:
// of a speed day at most the accelerations stay. Hard throws that don't fit the day, near a
// game or not, give way to easier throws. Shuttles, and repeat sprints that speed day has come
// next to, give way to easy running. What is ticked stays too, and so does an
// exercise whose stand-in for a check-in is ticked. Returns the same list when nothing changes.
export function clearOfHardDays(d, rows){
  if(d.status.isOff || !planIsOpen(d.plan)) return rows;
  const ticked = Array.from(checklistCache[d.dateStr] || []), near = isNearHardDay(d), out = [];
  let changed = false;
  rows.forEach(r=>{
    const throwing = isHardThrow(r.ex) && !throwFits(d, r.ex);
    const late = leftForTaper(d, r), tired = isShuttle(r.ex.id) || (isSprintRepeat(r.ex.id) && !!d.repeatsOff);
    const eased = !!d.speedEased && r.color === 'red' && r.catKey !== 'acceleration';   // see speed-split.js
    const kept = !(late || eased || throwing || tired || (near && goes(d, r)) || tooManyJumps(d, r, r.ex)) || ticked.some(k=>k === r.slotKey || k.startsWith(r.slotKey + ':'));
    if(kept && !ticked.some(k=>k.startsWith(r.slotKey + CLEAR_SLOT))){ out.push(r); return; }
    changed = true;
    const stand = r.color === 'red' || late ? null : easierRow(r, rows.concat(out), overridesCache[d.dateStr] || {}, CLEAR_SLOT, throwing || r.catKey === THROWING_CAT ? ex=>!throwFits(d, ex) : tooHardNearby, didOn(d.dateStr, r.slotKey + CLEAR_SLOT));
    if(stand) out.push(stand);
  });
  return changed ? out : rows;
}

const AFTER_HARD_NOTE = 'Accelerations only, the day after a hard day. If your legs feel heavy, stop after 4 and still tick it';
// What the acceleration card says the day after a hard day. A day that is over keeps its own note.
export const afterHardNote = d => isDayAfterHard(d) && d.dateStr >= todayStr ? AFTER_HARD_NOTE : '';
// What the day says when a hard day turned up next to it after it was started or locked.
export const tookHardNote = d => d.tookLate && d.dateStr >= todayStr ? 'A tournament is close now, so what no longer fits before it is out.'
  : d.tookHard && isNearHardDay(d) && d.dateStr >= todayStr ? 'There is a hard day next to this one now, so hard sprints, cuts and jumps are out.' : '';
