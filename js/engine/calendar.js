// What the calendar says about a day or week: season phase, taper and recovery
// around events, and whether a day is a game, off or open.
import { GAME_LEVELS } from '../data.js';
import { addDays, daysBetween, mondayOf } from '../util.js';
import { dateStatusCache, events, settings, todayStr } from '../storage/state.js';

// ---------- season phase ----------
// Inferred per week, not from today, so a week months out reflects its own
// calendar. Regular competitive games count as well as tournaments: three or
// more Medium-or-harder games across the surrounding three weeks is a season
// in progress, and the games are already carrying the load.
// A once-a-week summer-league game should not cut a summer strength block, so
// the bar is a game-heavy week or a sustained two-a-week schedule.
export const SEASON_GAME_WINDOW = { before: 7, after: 13 };
export const IN_SEASON_WEEK_GAMES = 3;
export const IN_SEASON_WINDOW_GAMES = 5;
function competitiveGames(mondayStr, from, to){
  let n = 0;
  for(let i = from; i <= to; i++){
    const s = dateStatusCache[addDays(mondayStr, i)];
    if(s && !s.off && s.level >= 3) n++;
  }
  return n;
}
function inferSeasonPhase(refDate){
  const ref = mondayOf(refDate || todayStr);
  const soon = events.some(ev => ev.start >= addDays(ref, -10) && ev.start <= addDays(ref, 28));
  const gameHeavy = competitiveGames(ref, 0, 6) >= IN_SEASON_WEEK_GAMES ||
    competitiveGames(ref, -SEASON_GAME_WINDOW.before, SEASON_GAME_WINDOW.after) >= IN_SEASON_WINDOW_GAMES;
  if(soon || gameHeavy) return 'inseason';
  const mid = events.some(ev => ev.start > addDays(ref, 28) && ev.start <= addDays(ref, 70));
  if(mid) return 'preseason';
  return 'offseason';
}
export function activeSeasonPhase(refDate){
  return settings.seasonPhase === 'auto' ? inferSeasonPhase(refDate) : settings.seasonPhase;
}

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
