// The four-week strength wave: which week a date falls in, and its RPE and volume.
import { addDays, mondayOf, weekDates } from '../util.js';
import {
  activities, compliance, overloadLog, progPauseMemo, progressionStart, progWeekMemo, RETAIN_DAYS, todayStr
} from '../storage/state.js';
import { getEventPhase, taperOn } from './calendar.js';
import { isPostWeek, postWeeksBefore } from './season.js';

// ---------- progression cycle (4-week strength wave, taper-aware) ----------
// The wave advances only through weeks that were real strength weeks, so the
// strength wave and the competitive calendar do not drift apart. A week pauses
// it when it came right after a season, when it held a taper/event/recovery window (a long taper's early days too), or, once finished, when its
// lifts mostly did not happen (under half the prescribed lift exercises
// ticked or logged as a lift, none prescribed, or nothing on record at all). Planned rest days no
// longer count against it: before, three rest days marked off froze the wave at
// week 1 for good. After time away it restarts at week 1 (see restartsIn).
// It reads only stored results, logs and events, which are always fully loaded,
// never the per-day settings cache (which holds only the weeks near the one
// on screen), so the week number no longer depends on where you have looked.
// Weeks not finished yet are assumed to advance, as a projection.

// Scores are kept for RETAIN_DAYS. A week that has lost some of its days is unknown,
// not skipped: it advances the wave, and its missing days are not time away.
const oldestKept = () => addDays(todayStr, -RETAIN_DAYS);
const firstKnownDay = () => progressionStart > oldestKept() ? progressionStart : oldestKept();
function weekIsPaused(mondayStr){
  if(progPauseMemo[mondayStr] !== undefined) return progPauseMemo[mondayStr];
  const ds = weekDates(mondayStr);
  let paused = isPostWeek(mondayStr) || ds.some(d=>getEventPhase(d) || taperOn(d));
  if(!paused && ds[6] < todayStr && ds[0] >= oldestKept()){
    let op = 0, od = 0, scored = false, records = 0, legacyMissed = 0;
    ds.forEach(d=>{
      const c = compliance[d];
      if(!c) return;
      records++;
      if(c.op != null){ scored = true; op += c.op; od += c.lift ? c.op : c.od || 0; }
      else if(c.status === 'missed') legacyMissed++;
    });
    // Records from before lift counts were stored fall back to "most of the
    // week was missed".
    if(!records) paused = true;
    else if(scored) paused = !op || od / op < 0.5;
    else paused = legacyMissed >= 4;
  }
  progPauseMemo[mondayStr] = paused;
  return paused;
}

// ---------- time away ----------
// Empty days in a row before the wave restarts, full weeks without lifting, and easy ones after a season.
const AWAY_DAYS = 14, WEEKS_WITHOUT_LIFTS = 2, EASY_WEEKS = 2;
const setsLogged = d => !!overloadLog[d] && Object.keys(overloadLog[d]).length > 0;
// Anything ticked, a game or practice, a tournament, a logged activity or a logged
// set. Days marked off, missed or never scored are empty.
function trainedOn(d){
  const c = compliance[d];
  if(c && (c.d > 0 || c.status === 'played' || c.status === 'external')) return true;
  if(setsLogged(d) || activities.some(a=>a.date === d)) return true;
  const phase = getEventPhase(d);
  return !!phase && phase.phase === 'event';
}
// An activity counts as lifting only on a lift day with nothing ticked: a practice
// recorded by a watch would otherwise hide weeks without lifting.
function liftedOn(d){
  const c = compliance[d];
  return setsLogged(d) || !!c && (c.od > 0 || c.lift || (c.status === 'external' && c.op > 0));
}
// Whether a day in that week, up to today, follows 14 empty days in a row.
function awayFrom(mondayStr){
  const known = firstKnownDay(), sunday = addDays(mondayStr, 6);
  let empty = 0;
  for(let d = addDays(mondayStr, -AWAY_DAYS); d <= sunday && d <= todayStr; d = addDays(d, 1)){
    if(empty >= AWAY_DAYS) return true;
    empty = d >= known && !trainedOn(d) ? empty + 1 : 0;
  }
  return false;
}
// A finished Monday-to-Sunday week, all of it on record, with no lifting.
const weekWithoutLifts = mondayStr => mondayStr >= firstKnownDay() && addDays(mondayStr, 6) < todayStr && !weekDates(mondayStr).some(liftedOn);
// Practice does not prepare you for heavy lifts, so weeks without lifting restart the
// wave too, even if you kept training (see "The strength wave restarts" in docs/decisions.md).
function restartsIn(mondayStr){
  if(postWeeksBefore(mondayStr) >= EASY_WEEKS) return true;
  for(let i = 1; i <= WEEKS_WITHOUT_LIFTS; i++) if(!weekWithoutLifts(addDays(mondayStr, -7 * i))) return awayFrom(mondayStr);
  return true;
}

// A long taper is the wave's easy week when it falls on one, so there isn't another after the event.
const easedByTaper = (mondayStr, advanced) => advanced % 4 === 3 && weekDates(mondayStr).some(d=>taperOn(d));

// How many real strength weeks have passed since the wave started (paused
// weeks do not count). The wave week is that count mod 4, plus one. The wave
// number, which 4-week cycle you are in, picks the lifts (see buildWeekRows).
// A restart goes back to the start of the same wave, so the lifts stay familiar.
function progressionAdvance(dateStr){
  if(!progressionStart) return 0;
  const targetMon = mondayOf(dateStr);
  let advanced = 0, guard = 0;
  for(let mon = mondayOf(progressionStart); mon <= targetMon && guard++ < 520; mon = addDays(mon, 7)){
    if(progWeekMemo[mon] === undefined) progWeekMemo[mon] = restartsIn(mon) ? advanced - advanced % 4 : advanced;
    advanced = progWeekMemo[mon];
    if(mon < targetMon && (!weekIsPaused(mon) || easedByTaper(mon, advanced))) advanced++;
  }
  return advanced;
}
export function getProgressionWeek(dateStr){ return (progressionAdvance(dateStr) % 4) + 1; }
export function progressionCycle(dateStr){ return Math.floor(progressionAdvance(dateStr) / 4); }
export function getRPETargetForWeek(weekNum){
  if(weekNum === 1) return {label:'RPE 6-7', desc:'(light, learn form)'};
  if(weekNum === 2) return {label:'RPE 7-8', desc:'(moderate)'};
  if(weekNum === 3) return {label:'RPE 8-9', desc:'(heavy)'};
  return {label:'RPE 6-7', desc:'(deload week)'};
}
// Week 4 used to change only the RPE label while prescribing the same number of
// session-blocks, which is not a deload. Volume now comes down with it.
export function getProgressionMultipliers(weekNum){
  if(weekNum === 4) return { orange:0.6, red:0.7, blue:0.85, skill:1.0 };
  if(weekNum === 3) return { orange:1.0, red:1.0, blue:1.0, skill:1.0 };
  return { orange:1.0, red:1.0, blue:1.0, skill:1.0 };
}
