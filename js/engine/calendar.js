// What the calendar says about a day: taper and recovery around events, and whether it
// is a game, off or open. The season phase is in season.js.
import { GAME_LEVELS } from '../data.js';
import { addDays, daysBetween } from '../util.js';
import { dateStatusCache, events } from '../storage/state.js';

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

export function getEffectiveStatus(dateStr){
  const evPhase = getEventPhase(dateStr);
  if(evPhase){
    const ev = evPhase.event;
    if(evPhase.phase==='event'){
      return { level:5, isOff:false, meta:GAME_LEVELS[5], source:'event',
        chipLabel: ev.type + ': ' + ev.name, chipClass:'game', chipHex:GAME_LEVELS[5].hex,
        note: ev.type + ' — treat this as max intensity. Training stays recovery-only around it.' };
    }
    if(evPhase.phase==='taper'){
      const daysOut = daysBetween(dateStr, ev.start);
      return { level:3, isOff:false, meta:{green:1, blocksHeavy:true, buffersRed:true, buffersOrange:false}, source:'taper',
        chipLabel:'Taper (' + daysOut + 'd to ' + ev.name + ')', chipClass:'taper', chipHex:'#E08A34',
        note:'Tapering into ' + ev.name + ' — no new heavy strength/speed added here so you arrive fresh. Throwing stays in.' };
    }
    if(evPhase.phase==='recovery'){
      return { level:4, isOff:false, meta:{green:2, blocksHeavy:true, buffersRed:true, buffersOrange:true}, source:'recovery',
        chipLabel:'Recovery from ' + ev.name, chipClass:'recovery', chipHex:'#4C9A6A',
        note:'Recovering from ' + ev.name + ' — kept light regardless of what the calendar would normally schedule.' };
    }
  }
  const manual = dateStatusCache[dateStr] || {level:0, off:false};
  if(manual.off){
    return { level:0, isOff:true, meta:GAME_LEVELS[0], source:'manual', chipLabel:null, chipClass:null, chipHex:null, note:null };
  }
  const lvl = manual.level || 0;
  const gl = GAME_LEVELS[lvl];
  return { level:lvl, isOff:false, meta:gl, source:'manual',
    chipLabel: lvl>0 ? gl.abbr + ': ' + gl.label : null, chipClass:'game', chipHex: lvl>0 ? gl.hex : null, note:null };
}

// The level the player set on a day, even one now inside a taper or recovery window, which
// hides it from the status above. Marked off, or not set, is 0.
export function levelSet(dateStr){
  const manual = dateStatusCache[dateStr];
  return manual && !manual.off ? manual.level || 0 : 0;
}
// 'game' on an event day, 'practice' for a Medium-or-harder day the player set, or null.
// Only events count as games for now: a league game set by its level is a practice here.
export function sessionOn(dateStr){
  if(getEffectiveStatus(dateStr).source === 'event') return 'game';
  return GAME_LEVELS[levelSet(dateStr)].blocksHeavy ? 'practice' : null;
}

// blocksHeavy is the gate, not level>2 — the flag now actually does the job it
// was declared for, and changing a level's flag changes behavior.
export function dayClass(status){
  if(status.isOff) return 'off';
  if(status.level === 0) return 'open';
  return status.meta.blocksHeavy ? 'blocked' : 'semi';
}
