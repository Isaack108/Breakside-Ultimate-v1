// The four-week strength wave: which week a date falls in, and its RPE and volume.
import { addDays, mondayOf, weekDates } from '../util.js';
import { compliance, progPauseMemo, progressionStart, progWeekMemo, todayStr } from '../storage/state.js';
import { getEventPhase } from './calendar.js';

// ---------- progression cycle (4-week strength wave, taper-aware) ----------
// The wave advances only through weeks that were real strength weeks, so the
// strength wave and the competitive calendar do not drift apart. A week pauses
// it when it held a taper/event/recovery window, or, once finished, when its
// lifts mostly did not happen (under half the prescribed lift exercises
// ticked, or none prescribed). Planned rest days no longer count against it:
// before, three rest days marked off froze the wave at week 1 for good.
// It reads only stored compliance and events, which are always fully loaded,
// never the per-day settings cache (which holds only the weeks near the one
// on screen), so the week number no longer depends on where you have looked.
// Weeks not finished yet are assumed to advance, as a projection.
function weekIsPaused(mondayStr){
  if(progPauseMemo[mondayStr] !== undefined) return progPauseMemo[mondayStr];
  const ds = weekDates(mondayStr);
  let paused = ds.some(d=>getEventPhase(d));
  if(!paused && ds[6] < todayStr){
    let op = 0, od = 0, scored = false, legacyMissed = 0;
    ds.forEach(d=>{
      const c = compliance[d];
      if(!c) return;
      if(c.op != null){ scored = true; op += c.op; od += c.od || 0; }
      else if(c.status === 'missed') legacyMissed++;
    });
    // Records from before lift counts were stored fall back to "most of the
    // week was missed".
    if(scored) paused = !op || od / op < 0.5;
    else paused = legacyMissed >= 4;
  }
  progPauseMemo[mondayStr] = paused;
  return paused;
}
// How many real strength weeks have passed since the wave started (paused
// weeks do not count). The wave week is that count mod 4, plus one. The wave
// number, which 4-week cycle you are in, picks the lifts (see buildWeekRows).
function progressionAdvance(dateStr){
  if(!progressionStart) return 0;
  if(progWeekMemo[dateStr] !== undefined) return progWeekMemo[dateStr];
  const startMon = mondayOf(progressionStart);
  const targetMon = mondayOf(dateStr);
  let advanced = 0;
  if(targetMon > startMon){
    let cur = startMon, guard = 0;
    while(cur < targetMon && guard++ < 520){
      if(!weekIsPaused(cur)) advanced++;
      cur = addDays(cur, 7);
    }
  }
  progWeekMemo[dateStr] = advanced;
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
