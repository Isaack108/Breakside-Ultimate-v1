// Tapers before tournaments: half-size training in a long taper's early days, the short sprints
// that keep legs sharp in the last three days of any taper, and how many main events fit in a
// season. Which days are which is in calendar.js, and where the work goes in planner.js.
import { TRAINABLE } from '../data.js';
import { addDays, daysBetween, mondayOf } from '../util.js';
import { dateStatusCache, daySubstitutions, events, planCache, settings, todayStr } from '../storage/state.js';
import { isJump } from './build.js';
import { getEventPhase, isMainEvent, levelSet, sessionOn, taperLength, taperOn, USUAL_TAPER } from './calendar.js';
import { joinedSeasons } from './season.js';
import { BUILD_UPS } from './readiness.js';
import { isSprintRepeat } from './repeat-sprints.js';
import { isFlying } from './speed.js';
import { THROWING_CAT } from './throwing.js';
import { TEST_SLOT } from './time-away.js';

// ---------- half-size training ----------
export const TAPER_SHARE = 0.5;
// A deload halves the sets. An odd number rounds up where few sets do the most, and down elsewhere.
const HALF_UP = 0.5, HALF_DOWN = 0.45;
const ROUND_UP = ['squat_hinge', 'unilateral', 'contrast_complex', 'lift_squat', 'lift_hinge'];
// Throwing stays in full. So do the short sprints that check for pain or keep legs sharp, which are few already.
function deloadShare(r){
  if(r.catKey === THROWING_CAT || r.slotKey.endsWith(TEST_SLOT) || isSharp(r.slotKey) || isTopUp(r.slotKey) || (r.baseExId || r.ex.id) === BUILD_UPS) return 1;
  return r.color === 'red' || isJump(r) || isSprintRepeat(r.ex.id) || (r.color === 'orange' && ROUND_UP.indexOf(r.catKey) < 0) ? HALF_DOWN : HALF_UP;
}
// How much of its sets an exercise has, from easing back, a taper or a deload: the lowest one, never two.
// Flying sprints and jumps have taper doses of their own, and throwing is one light block already.
export function setShare(d, r){
  if(isFlying(r.baseExId)) return 1;
  const tapers = (d.taperShare || 1) < 1, own = isJump(r) || isTopUp(r.slotKey) || r.color === 'skill';
  return Math.min(d.back ? d.back.share : 1, tapers && !own ? d.taperShare : 1, d.deload && !(tapers && isJump(r)) ? deloadShare(r) : 1);
}
// Lifts stop this many days before the event.
export const LAST_LIFT_DAY = 5;
// Whether a date is in a main event's taper, any day of it, or so close that a new stage's longer
// taper would already have begun.
export function inMainTaper(date){
  const early = taperOn(date), last = getEventPhase(date);
  return events.some(ev=>isMainEvent(ev) && date < ev.start && daysBetween(date, ev.start) <= USUAL_TAPER) || (!!early && isMainEvent(early.event)) || (!!last && last.phase === 'taper' && isMainEvent(last.event));
}
// The week whose exercises a taper keeps, so that nothing new turns up in it.
export function weekBeforeTaper(monday){
  for(let i = 0; i < 7; i++){
    const taper = taperOn(addDays(monday, i));
    if(taper) return addDays(mondayOf(addDays(taper.event.start, -taperLength(taper.event))), -7);
  }
  return null;
}

// ---------- sprints that keep legs sharp ----------
// They have a slot of their own, which is how the rest of the app knows them.
export const SHARP_SLOT = ':sharp', SHARP_RUN = 'r15';
export const isSharp = slotKey => slotKey.endsWith(SHARP_SLOT);
const SHARP_DAYS = [3, 2];           // days before the event, best first
const REST_AFTER_EVENT = 2;
// From this many days before a main event they are the only sprints.
export const SHARP_ONLY_DAYS = 7;
// What a low check-in took out of a day doesn't come back on the next, even if the day was then
// marked off or swapped (see removedUnits in check-in.js).
const tookOut = (date, what) => [dateStatusCache[date], daySubstitutions[date]].some(x=>!!x && !!x.removed && !!x.removed[what]);
// Whether the calendar leaves room for them: in a taper's last days, never on a practice, a pickup
// or a day off, the day before a practice, or just after another event.
export function sharpDay(date){
  const phase = getEventPhase(date);
  if(!phase || phase.phase !== 'taper' || SHARP_DAYS.indexOf(daysBetween(date, phase.event.start)) < 0) return false;
  if(tookOut(addDays(date, -1), 'sharp')) return false;
  if(events.some(ev=>ev.end < date && daysBetween(ev.end, date) <= Math.max(REST_AFTER_EVENT, ev.recoveryDays || 0))) return false;
  return !levelSet(date) && !(dateStatusCache[date] || {}).off && !sessionOn(addDays(date, 1));
}
export const sharpComing = ev => SHARP_DAYS.some(n=>sharpDay(addDays(ev.start, -n)));
// The days that can have them, best first: not after a practice, then the earlier one. When the
// two are in different weeks, the second waits for the first, because each week is planned alone.
export function sharpFirst(days){
  const taken = d => {
    const before = addDays(d.dateStr, -1), plan = planCache[before];
    return daysBetween(d.dateStr, d.status.event.start) === 2 && mondayOf(before) !== mondayOf(d.dateStr) &&
      (plan ? plan.rows.some(r=>isSharp(r.slotKey)) : before >= todayStr && sharpDay(before));
  };
  const cost = d => (sessionOn(addDays(d.dateStr, -1)) ? 1 : 0);
  return days.filter(d=>!taken(d)).sort((a, b)=>cost(a) - cost(b) || a.idx - b.idx);
}

// ---------- running when there is no practice ----------
export const TOP_UP = 'b23', TOP_UP_SLOT = ':top-up';
const TOP_UP_DAYS = [6, 5], TOP_UP_WEEKS = 4;
export const isTopUp = slotKey => slotKey.endsWith(TOP_UP_SLOT);
export const hasTopUp = plan => plan.rows.some(r=>isTopUp(r.slotKey));
const TOP_UP_DOSE = { vol: '6x20m, 40-60s rest', timeShare: 0.5 };
const TOP_UP_NOTE = 'In place of practice, because there is none before this event';
export const doseTopUp = rows => !rows.some(r=>isTopUp(r.slotKey)) ? rows : rows.map(r=>!isTopUp(r.slotKey) ? r
  : Object.assign({}, r, { ex: Object.assign({}, r.ex, TOP_UP_DOSE), orderNote: TOP_UP_NOTE }));
// Whether a taper has running of its own on any day: a practice, a pickup or another event.
function runsInTaper(ev){
  for(let i = 1; i <= taperLength(ev); i++) if(levelSet(addDays(ev.start, -i)) || sessionOn(addDays(ev.start, -i))) return true;
  return false;
}
// The days that can have it, best first: away from the lift. When the two are in different weeks
// it is Monday's, or Sunday's if Monday is a day off.
export function topUpDays(days){
  const otherWeek = d => {
    const monday = addDays(mondayOf(d.dateStr), 7), start = d.taper.event.start;
    if(daysBetween(d.dateStr, start) === TOP_UP_DAYS[0]) return addDays(d.dateStr, 1) === monday && !(dateStatusCache[monday] || {}).off && settings.restDay !== 'Monday';
    const sunday = planCache[addDays(d.dateStr, -1)];
    return !!sunday && hasTopUp(sunday);
  };
  return days.filter(d=>isMainEvent(d.taper.event) && TOP_UP_DAYS.indexOf(d.taper.daysOut) >= 0 && d.weeks >= TOP_UP_WEEKS && !runsInTaper(d.taper.event) && !otherWeek(d) && !tookOut(addDays(d.dateStr, -1), 'topUp'))
    .sort((a, b)=>(a.counts.orange ? 1 : 0) - (b.counts.orange ? 1 : 0) || a.idx - b.idx);
}

// ---------- main events ----------
const MAIN_A_SEASON = 2, MAIN_GAP_DAYS = 35, HALF_YEAR = 182;
export const taperChoices = () => ({ least: 5, most: settings.tier === 'foundation' ? 7 : 14 });
// Why an event can't be a main event, or ''.
export function mainEventProblem(ev){
  const others = events.filter(x=>isMainEvent(x) && x.id !== ev.id), seasons = joinedSeasons();
  const close = others.find(x=>daysBetween(x.end, ev.start) < MAIN_GAP_DAYS && daysBetween(ev.end, x.start) < MAIN_GAP_DAYS);
  if(close) return 'Main events need five weeks between them, and ' + close.name + ' is closer than that. In a series, make only the last one a main event.';
  const seasonOf = x => (seasons.find(s=>x.start <= s.end && x.end >= s.start) || {}).start, season = seasonOf(ev);
  const same = others.filter(x=>seasonOf(x) === season && (season || Math.abs(daysBetween(x.start, ev.start)) <= HALF_YEAR));
  return same.length < MAIN_A_SEASON ? '' : 'Two main events a season is the most, and you have ' + same.map(x=>x.name).join(' and ') + '.';
}

// ---------- words ----------
export const TAPER_PRACTICE = 'Ask your captain to shorten practice, and don\'t add sessions.';
export const TAPER_GAME = 'Play fewer points than usual, and don\'t add sessions.';
// What a deload day says, unless a taper, easing back or the weeks after a season already say more.
export const inDeload = d => !!d.deload && !((d.taperShare || 1) < 1) && !(d.back && (d.back.weeks || d.back.post));
// Whether it says so: only on a day away from a tournament, with something on it that is cut.
export const showsDeload = d => inDeload(d) && !getEventPhase(d.dateStr) && (d.rows || []).some(r=>TRAINABLE.indexOf(r.color) >= 0 && deloadShare(r) < 1);
export const deloadNote = d => showsDeload(d) ? 'Lighter week: about half the sets of everything hard, and no added weight. Nothing extra, even if you feel fresh.' : '';
// What a long taper's early day says.
export const taperNote = d => !d.taper ? '' : d.taper.daysOut + ' days to ' + d.taper.event.name + ': about half the sets, at the same weight and speed as before. Nothing extra, even if you feel fresh.';
