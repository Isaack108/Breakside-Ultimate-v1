// Advanced's speed day as two shorter ones, 48 hours apart, in weeks with at most one hard day:
// which weeks can have them, what each half holds and how much. The planner picks the days. The
// rules are in docs/training-principles.md ("Two short speed days").
import { addDays, daysBetween } from '../util.js';
import { events, planCache, readinessCache } from '../storage/state.js';
import { sprintsLimited } from './build.js';
import { levelSet } from './calendar.js';
import { isHardDay } from './hard-days.js';
import { catsForPlan, isAdvanced } from './limits.js';
import { changesDay, SPEED_DAYS_LOST, speedDaysLostBefore } from './readiness.js';
import { sprintsLately } from './speed.js';
import { easedWeeks } from './time-away.js';

// All the jumps are on the first day.
const HALVES = {
  1: ['acceleration', 'contrast_reactive', 'top_speed', 'deceleration'],
  2: ['acceleration', 'top_speed', 'multidirectional_cod']
};
// Fewer units than this don't make two sessions.
const LEAST_TO_SPLIT = 3, SPLIT_PHASES = ['offseason', 'inseason'], MOST_PLAYING = 2, CLEAR_BEFORE_EVENT = 5;
export const otherHalf = part => 3 - part;
export const halfUnits = (total, part) => Math.max(1, part === 1 ? Math.ceil(total / 2) : Math.floor(total / 2));

// Whether the calendar allows two. A week with one half already done is asked again, so a second
// hard practice takes the other half away.
export const weekCanSplit = (days, { units, phase, smaller }) => isAdvanced() && SPLIT_PHASES.indexOf(phase) >= 0 && !smaller && units >= LEAST_TO_SPLIT &&
  !sprintsLimited() && ['acceleration', 'top_speed'].every(key=>catsForPlan('red').some(c=>c.key === key)) &&
  days.filter(d=>isHardDay(d.status)).length <= 1 && days.filter(d=>levelSet(d.dateStr) > 0).length <= MOST_PLAYING &&
  !days.some(d=>d.taper || ['event', 'taper', 'recovery'].indexOf(d.status.source) >= 0);
// Whether the player is ready to start one, judged on its Monday so that it doesn't change midweek.
export const readyToSplit = monday => sprintsLately(monday) && speedDaysLostBefore(monday) < SPEED_DAYS_LOST && !easedWeeks().has(monday);
// Whether a day is clear enough for a half, apart from this week's lifts and its other half. Never on
// Sunday, because next week's speed day is often Monday.
export function clearForHalf(d){
  const sunday = d.idx ? null : planCache[addDays(d.dateStr, -1)];
  return d.cls === 'open' && d.idx < 6 && !isHardDay(d.prev) && !isHardDay(d.next) && !(sunday && (sunday.counts.red > 0 || sunday.counts.orange > 0)) &&
    !events.some(ev=>{ const days = daysBetween(d.dateStr, ev.start); return days > 0 && days <= CLEAR_BEFORE_EVENT; });
}

// Which half a low check-in cut short, or 0 for a whole speed day (see logCheckIn in week.js).
// Undefined when none did.
export const cutShort = d => changesDay(d) ? (readinessCache[d.dateStr] || {}).speedPart : undefined;

// The exercises a half has. After a sore spot, pain or illness, accelerations have to go well first.
export const halfCategories = (d, categories) => categories.filter(c=>HALVES[d.speedPart].indexOf(c.key) >= 0 && (!d.speedEased || c.key === 'acceleration'));

const HALF_ACCELERATIONS = 3, WHOLE_ACCELERATIONS = 6;
export const HALF_NOTE = 'Short speed day: this week\'s speed work is split in two';
// Half the accelerations and half the top-speed sprints. The second day has the odd one.
export function doseHalf(r, d){
  const round = d.speedPart === 1 ? Math.floor : Math.ceil, start = /^(\d+)(?:-(\d+))?x/.exec(r.ex.vol);
  if(!d.speedPart || r.color !== 'red' || !start || ['acceleration', 'top_speed'].indexOf(r.catKey) < 0) return r;
  const halved = start.slice(1).filter(Boolean).map(n=>r.catKey === 'acceleration' ? Math.min(+n, HALF_ACCELERATIONS) : round(+n / 2));
  return Object.assign({}, r, { ex: Object.assign({}, r.ex, { vol: halved.join('-') + 'x' + r.ex.vol.slice(start[0].length), timeShare: 0.5 }) });
}
export const accelerationsOn = d => d.speedPart ? HALF_ACCELERATIONS : WHOLE_ACCELERATIONS;
