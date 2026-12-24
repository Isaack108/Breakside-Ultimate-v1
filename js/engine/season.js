// The season phase of each week, from the season dates the player gives and the events on
// their calendar. Practices and league games never decide it.
import { addDays, daysBetween, isDate, isObj, mondayOf } from '../util.js';
import { dateStatusCache, events, saveSettings, settings, todayStr } from '../storage/state.js';
import { historyMode } from '../storage/sync.js';

const PRESEASON_DAYS = 56;          // training before a season
const EDGE_DAYS = 21;               // an event this close to a season is part of it
const GAP_DAYS = 28;                // fewer days than this between two seasons is no time to build up again
const EASING_OUT_DAYS = 14;         // full weeks after a season at in-season amounts, until post-season weeks exist
const AWAY_EVENT_DAYS = { before: 3, after: 7 };   // light days around an event outside every season
const LONGEST_SEASON_DAYS = 300;    // longer is probably a typing mistake
const ASK_SEASON_DAYS = 56;
const EVENTS_AHEAD_DAYS = 28;

// ---------- the dates ----------
const usable = list => (Array.isArray(list) ? list : []).filter(s => isObj(s) && isDate(s.start) && isDate(s.end) && s.start <= s.end);
// The seasons the player gave, in the order they were added.
export const seasonsGiven = () => usable(settings.seasons);
// A season with its edges moved out to events just before or after it. The distance is always
// from the player's own dates, so events can't pull an edge further one after another.
export function movedSeason(season){
  const out = { start: season.start, end: season.end, startEvent: null, endEvent: null };
  events.forEach(ev => {
    if(ev.start < out.start && daysBetween(ev.end, season.start) <= EDGE_DAYS) Object.assign(out, { start: ev.start, startEvent: ev });
    if(ev.end > out.end && daysBetween(season.end, ev.start) <= EDGE_DAYS) Object.assign(out, { end: ev.end, endEvent: ev });
  });
  return out;
}
// The same in date order, with overlapping seasons joined into one.
export function joinedSeasons(list = settings.seasons){
  const out = [];
  usable(list).map(movedSeason).sort((a, b) => a.start.localeCompare(b.start)).forEach(({ start, end }) => {
    const last = out[out.length - 1];
    if(last && start <= addDays(last.end, 1)){ if(end > last.end) last.end = end; }
    else out.push({ start, end });
  });
  return out;
}
const outside = (ev, seasons) => !seasons.some(s => ev.start <= s.end && ev.end >= s.start);

// ---------- the phase ----------
// How the phase was worked out before players gave dates: three Medium-or-harder days in a week,
// or five in three weeks, meant in-season. Only for weeks up to the one in which this version
// first opened, so that week doesn't get harder halfway through.
export const GAMES_AROUND = { before: 7, after: 13 };
function countedPractices(monday){
  const hard = (from, to) => {
    let n = 0;
    for(let i = from; i <= to; i++){ const s = dateStatusCache[addDays(monday, i)]; if(s && !s.off && s.level >= 3) n++; }
    return n;
  };
  return hard(0, 6) >= 3 || hard(-GAMES_AROUND.before, GAMES_AROUND.after) >= 5;
}
const phaseIs = (phase, why, extra) => Object.assign({ phase, why }, extra);
// The phase of the week starting on `monday`, and why.
function inferSeason(monday, list){
  const found = phaseFromDates(monday, list);
  const oldRule = monday <= mondayOf(isDate(settings.seasonsSince) ? settings.seasonsSince : todayStr);
  return found.phase !== 'inseason' && oldRule && countedPractices(monday) ? phaseIs('inseason', 'practices') : found;
}
function phaseFromDates(monday, list = settings.seasons){
  const sunday = addDays(monday, 6), seasons = joinedSeasons(list);
  const during = seasons.find(s => s.start <= sunday && s.end >= monday);
  if(during) return phaseIs('inseason', 'season', { season: during });
  const before = seasons.filter(s => s.end < monday).pop(), next = seasons.find(s => s.start > sunday);
  if(before && next && daysBetween(before.end, next.start) - 1 < GAP_DAYS) return phaseIs('inseason', 'between', { season: next });
  if(before && monday <= addDays(before.end, EASING_OUT_DAYS)) return phaseIs('inseason', 'after', { season: before });
  if(!next) return phaseFromEvents(monday);
  // An event outside every season doesn't start one, but the weeks around it still stay light.
  const event = events.find(ev => outside(ev, seasons) &&
    addDays(ev.start, -Math.max(ev.prepDays || 0, AWAY_EVENT_DAYS.before)) <= sunday && addDays(ev.end, Math.max(ev.recoveryDays || 0, AWAY_EVENT_DAYS.after)) >= monday);
  if(event) return phaseIs('inseason', 'event', { event });
  return daysBetween(monday, next.start) <= PRESEASON_DAYS ? phaseIs('preseason', 'preseason', { season: next }) : phaseIs('offseason', 'before', { season: next });
}
// With no season ahead, from the events alone.
function phaseFromEvents(monday){
  if(events.some(ev => ev.start >= addDays(monday, -10) && ev.start <= addDays(monday, 28))) return phaseIs('inseason', 'events');
  return phaseIs(events.some(ev => ev.start > addDays(monday, 28) && ev.start <= addDays(monday, 70)) ? 'preseason' : 'offseason', 'events');
}
// The phase in force in the week of `refDate`, and why.
export function seasonNow(refDate){
  if(settings.seasonPhase !== 'auto') return phaseIs(settings.seasonPhase, 'hand');
  const monday = mondayOf(refDate || todayStr), found = inferSeason(monday), held = settings.seasonHeld;
  return isObj(held) && held.week === monday && found.phase !== 'inseason' && held.phase !== found.phase ? phaseIs(held.phase, 'held') : found;
}
export const activeSeasonPhase = refDate => seasonNow(refDate).phase;

// ---------- giving the dates ----------
// What is wrong with a season's dates, or ''.
export function seasonProblem(start, end){
  if(!isDate(start) || !isDate(end)) return 'Enter the first and last day of the season.';
  if(end < start) return 'The last day must be on or after the first.';
  if(end < addDays(todayStr, -EASING_OUT_DAYS)) return 'That season is already over. Check the year, or enter your next one.';
  if(daysBetween(start, end) >= LONGEST_SEASON_DAYS) return 'That season is longer than ' + LONGEST_SEASON_DAYS + ' days. Check the dates, or add two seasons.';
  return '';
}
// Only in-season, the lightest phase, can start halfway through a week.
const heldBack = (found, now) => found === 'inseason' ? found : now;
// What saving these seasons would do, and the events soon that none of them covers.
export function previewSeasons(list){
  const monday = mondayOf(todayStr), seasons = joinedSeasons(list);
  return { thisWeek: heldBack(inferSeason(monday, list).phase, activeSeasonPhase(todayStr)), nextWeek: inferSeason(addDays(monday, 7), list).phase,
    outside: events.filter(ev => ev.end >= todayStr && ev.start <= addDays(todayStr, EVENTS_AHEAD_DAYS) && outside(ev, seasons)) };
}
// `useDates` gives up a phase set by hand.
export async function saveSeasons(list, useDates){
  const now = activeSeasonPhase(todayStr);
  settings.seasons = usable(list).map(({ start, end }) => ({ start, end }));
  settings.seasonAskOn = null;
  if(useDates) settings.seasonPhase = 'auto';
  await holdThisWeek(now);
}
export async function setSeasonPhase(phase){
  const now = activeSeasonPhase(todayStr);
  settings.seasonPhase = phase;
  await holdThisWeek(now);
}
// Keeps the phase this week had, unless the new one is in-season. `from` is the week's first.
async function holdThisWeek(phase){
  const week = mondayOf(todayStr), held = settings.seasonHeld;
  settings.seasonHeld = { week, phase, from: isObj(held) && held.week === week && held.from || phase };
  await saveSettings();
}
// Whether a week turned in-season partway through, by new dates or by hand. Its lifts then keep a light week's effort.
export function turnedInSeason(monday){
  const held = settings.seasonHeld;
  return isObj(held) && held.week === monday && !!held.from && held.from !== 'inseason';
}
export async function askSeasonLater(){
  settings.seasonAskOn = addDays(todayStr, ASK_SEASON_DAYS);
  await saveSettings();
}
// Whether Today asks: no season under way or ahead, and the phase isn't set by hand.
export const seasonDue = () => historyMode() !== 'wait' && settings.seasonPhase === 'auto' &&
  !(isDate(settings.seasonAskOn) && settings.seasonAskOn > todayStr) && !joinedSeasons().some(s => s.end >= todayStr);
