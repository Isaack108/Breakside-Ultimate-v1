// What the calendar says about a day: taper and recovery around events, and whether it
// is a game, off or open. The season phase is in season.js.
import { GAME_LEVELS } from '../data.js';
import { addDays, daysBetween } from '../util.js';
import { dateStatusCache, events, settings } from '../storage/state.js';

// ---------- event-phase resolution ----------
export function getEventPhase(dateStr){
  for(const ev of events){
    if(dateStr >= ev.start && dateStr <= ev.end) return {phase:'event', event:ev};
  }
  for(const ev of events){
    if(!ev.prepDays) continue;
    const prepStart = addDays(ev.start, -ev.prepDays);
    if(dateStr >= prepStart && dateStr < ev.start) return {phase:'taper', event:ev};
  }
  for(const ev of events){
    if(!ev.recoveryDays) continue;
    const recEnd = addDays(ev.end, ev.recoveryDays);
    if(dateStr > ev.end && dateStr <= recEnd) return {phase:'recovery', event:ev};
  }
  return null;
}

// ---------- tapers ----------
// The last days of a taper have no training but throwing and a few short sprints. A main event's
// taper is longer, and an event saved by an earlier version can have a longer one too: the days
// before those last ones stay ordinary days, with half-size training (see taper.js). `prepDays` is
// what the version before this one goes by, so a main event's whole taper is in `taperDays`, or goes
// by the player's stage if they never chose a length.
export const FULL_TAPER_DAYS = 3;
export const isMainEvent = ev => ev.main === true;
export const USUAL_TAPER = 10;   // after Foundation
export const usualTaper = () => settings.tier === 'foundation' ? 7 : USUAL_TAPER;
export const taperLength = ev => Math.max(ev.prepDays || 0, isMainEvent(ev) ? Number(ev.taperDays) || usualTaper() : 0);
// The event window a day is in, with a long taper's early days left out.
function windowOn(dateStr){
  const found = getEventPhase(dateStr);
  if(!found || found.phase !== 'taper') return found;
  const last = events.find(ev=>ev.prepDays && dateStr < ev.start && daysBetween(dateStr, ev.start) <= Math.min(ev.prepDays, FULL_TAPER_DAYS));
  if(last) return { phase:'taper', event:last };
  const after = events.find(ev=>ev.recoveryDays && dateStr > ev.end && dateStr <= addDays(ev.end, ev.recoveryDays));
  return after ? { phase:'recovery', event:after } : null;
}
// The early taper day a date is, as { event, daysOut }, or null.
export function taperOn(dateStr){
  if(windowOn(dateStr)) return null;
  const near = events.map(ev=>({ event:ev, daysOut:daysBetween(dateStr, ev.start) })).filter(x=>x.daysOut > 0 && x.daysOut <= taperLength(x.event));
  return near.sort((a, b)=>a.daysOut - b.daysOut)[0] || null;
}

// What a player reads for a taper day.
export const toGo = (ev, daysOut) => ev.name + ', ' + daysOut + (daysOut === 1 ? ' day' : ' days') + ' to go';
export const restingUp = (ev, daysOut) => 'Resting up for ' + toGo(ev, daysOut);

export function getEffectiveStatus(dateStr){
  const evPhase = windowOn(dateStr);
  if(evPhase){
    const ev = evPhase.event;
    if(evPhase.phase==='event'){
      return { level:5, isOff:false, meta:GAME_LEVELS[5], source:'event',
        chipLabel: ev.type + ': ' + ev.name,
        event:ev, note: ev.type + ' — treat this as max intensity. Training stays recovery-only around it.' };
    }
    if(evPhase.phase==='taper'){
      const daysOut = daysBetween(dateStr, ev.start);
      return { level:3, isOff:false, meta:{green:1, blocksHeavy:true, buffersRed:true, buffersOrange:false}, source:'taper', daysOut, event:ev,
        chipLabel: restingUp(ev, daysOut),
        note:'Resting up for ' + ev.name + ' — no lifts or hard work, so you arrive fresh. Easy throwing stays in.' };
    }
    if(evPhase.phase==='recovery'){
      return { level:4, isOff:false, meta:{green:2, blocksHeavy:true, buffersRed:true, buffersOrange:true}, source:'recovery', event:ev,
        chipLabel:'Recovery from ' + ev.name,
        note:'Recovering from ' + ev.name + ' — kept light regardless of what the calendar would normally schedule.' };
    }
  }
  const manual = dateStatusCache[dateStr] || {level:0, off:false};
  if(manual.off){
    return { level:0, isOff:true, meta:GAME_LEVELS[0], source:'manual', chipLabel:null, note:null };
  }
  const lvl = manual.level || 0;
  const gl = GAME_LEVELS[lvl];
  return { level:lvl, isOff:false, meta:gl, source:'manual',
    chipLabel: lvl>0 ? (manual.kind === 'game' ? 'Game' : 'Practice') + ': ' + gl.abbr : null, note:null };
}

// The level the player set on a day, even one now inside a taper or recovery window, which
// hides it from the status above. Marked off, or not set, is 0.
export function levelSet(dateStr){
  const manual = dateStatusCache[dateStr];
  return manual && !manual.off ? manual.level || 0 : 0;
}
// Whether the player set a day as a practice or game that is the day's work: Medium or harder.
export const playsOn = dateStr => getEffectiveStatus(dateStr).source !== 'event' && GAME_LEVELS[levelSet(dateStr)].blocksHeavy;
// What kind of day the player made it: 'training', 'practice', 'game' or 'off', or 'event' on an event's own days.
export function dayState(dateStr){
  const { level, kind, off } = dateStatusCache[dateStr] || {};
  if(getEffectiveStatus(dateStr).source === 'event') return 'event';
  return off ? 'off' : !level ? 'training' : kind === 'game' ? 'game' : 'practice';
}
// 'game' on an event day or a game the player set, 'practice' for any other session, or null.
export function sessionOn(dateStr){
  if(getEffectiveStatus(dateStr).source === 'event') return 'game';
  return !playsOn(dateStr) ? null : dateStatusCache[dateStr].kind === 'game' ? 'game' : 'practice';
}

// The same, counting a session on a day that was then marked off: resting from it is no reason to
// train more on another day.
export const sessionSet = dateStr => !!sessionOn(dateStr) || !!GAME_LEVELS[(dateStatusCache[dateStr] || {}).level || 0].blocksHeavy;

// blocksHeavy is the gate, not level>2 — the flag now actually does the job it
// was declared for, and changing a level's flag changes behavior.
export function dayClass(status){
  if(status.isOff) return 'off';
  if(status.level === 0) return 'open';
  return status.meta.blocksHeavy ? 'blocked' : 'semi';
}
