// The season phase of each week, from the season dates the player gives and the events on
// their calendar. Practices and league games never decide it.
import { addDays, daysBetween, isDate, isObj, mondayOf } from '../util.js';
import { clearProgressionMemo, dateStatusCache, events, saveSettings, settings, todayStr } from '../storage/state.js';
import { historyMode } from '../storage/sync.js';
import { taperLength } from './calendar.js';

const PRESEASON_DAYS = 56;          // training before a season
const EDGE_DAYS = 21;               // an event this close to a season is part of it
const GAP_DAYS = 28;                // fewer days than this between two seasons is no time to build up again
const POST_WEEKS = 2;               // easy weeks after a season
const MOST_EXTRA_WEEKS = 2;         // that the player can add to them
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
const isLight = phase => phase === 'postseason' || phase === 'inseason';
// The phase of the week starting on `monday`, and why.
function inferSeason(monday, list){
  const found = phaseFromDates(monday, list);
  const oldRule = monday <= mondayOf(isDate(settings.seasonsSince) ? settings.seasonsSince : todayStr);
  return !isLight(found.phase) && oldRule && countedPractices(monday) ? phaseIs('inseason', 'practices') : found;
}
// An event outside every season whose light days reach into the week.
const eventAround = (monday, seasons) => events.find(ev => outside(ev, seasons) &&
  addDays(ev.start, -Math.max(taperLength(ev), AWAY_EVENT_DAYS.before)) <= addDays(monday, 6) && addDays(ev.end, Math.max(ev.recoveryDays || 0, AWAY_EVENT_DAYS.after)) >= monday);
const extraWeeks = first => isObj(settings.postExtra) && settings.postExtra.from === first ? Math.max(0, Math.min(MOST_EXTRA_WEEKS, Math.floor(settings.postExtra.weeks) || 0)) : 0;
function phaseFromDates(monday, list = settings.seasons, extra){
  const sunday = addDays(monday, 6), seasons = joinedSeasons(list);
  const during = seasons.find(s => s.start <= sunday && s.end >= monday);
  if(during) return phaseIs('inseason', 'season', { season: during });
  const before = seasons.filter(s => s.end < monday).pop(), next = seasons.find(s => s.start > sunday);
  // The first full week after a season, and how many weeks after that one this is.
  const first = before && mondayOf(addDays(before.end, 7)), week = before ? daysBetween(first, monday) / 7 : 0;
  if(before && next && daysBetween(before.end, next.start) - 1 < GAP_DAYS) return phaseIs(week ? 'inseason' : 'postseason', 'between', { season: next });
  // A tournament that soon after a season leaves the same one easy week.
  const soon = before && events.filter(ev => ev.start > before.end && outside(ev, seasons) && daysBetween(before.end, ev.start) - 1 < GAP_DAYS).sort((a, b) => a.start.localeCompare(b.start))[0];
  if(soon && monday <= soon.end) return phaseIs(week ? 'inseason' : 'postseason', week ? 'event' : 'between', { event: soon });
  if(before && week < POST_WEEKS) return phaseIs('postseason', 'after', { season: before, first });
  // An event outside every season doesn't start one, but the weeks around it still stay light. It also ends the easy weeks a player has added.
  if(before && week < POST_WEEKS + (extra === undefined ? extraWeeks(first) : extra)){
    let clear = true;
    for(let m = addDays(first, 7 * POST_WEEKS); m <= monday; m = addDays(m, 7)) if(eventAround(m, seasons)) clear = false;
    if(clear) return phaseIs('postseason', 'after', { season: before, first });
  }
  if(!next) return phaseFromEvents(monday);
  const event = eventAround(monday, seasons);
  if(event) return phaseIs('inseason', 'event', { event });
  return daysBetween(monday, next.start) <= PRESEASON_DAYS ? phaseIs('preseason', 'preseason', { season: next }) : phaseIs('offseason', 'before', { season: next });
}
// With no season ahead, from the events alone.
function phaseFromEvents(monday){
  if(events.some(ev => ev.start >= addDays(monday, -10) && ev.start <= addDays(monday, 28))) return phaseIs('inseason', 'events');
  return phaseIs(events.some(ev => ev.start > addDays(monday, 28) && ev.start <= addDays(monday, 70)) ? 'preseason' : 'offseason', 'events');
}
// Only a lighter phase can start halfway through a week. Post-season is the lightest, then in-season.
const startsNow = (found, now) => found === 'postseason' || (found === 'inseason' && now !== 'postseason');
// The phase a week keeps after a change in the middle of it. `easy` stands for post-season, which
// the version before this one can't open as a phase.
const heldPhase = monday => { const held = settings.seasonHeld; return !isObj(held) || held.week !== monday ? null : held.easy ? 'postseason' : held.phase; };
// The phase in force in the week of `refDate`, and why. One set by hand starts at once, except in
// a post-season week. A week written down as post-season stays one, whatever changes: the season's
// dates, the calendar, or a phase set on a device with the version before this one.
export function seasonNow(refDate){
  const monday = mondayOf(refDate || todayStr), held = heldPhase(monday), byHand = settings.seasonPhase !== 'auto', p = notedWeeks();
  const found = byHand ? phaseIs(settings.seasonPhase, 'hand') : inferSeason(monday);
  if(p && p.weeks.indexOf(monday) >= 0) return found.phase === 'postseason' ? found : phaseIs('postseason', 'held');
  // A past week that wasn't written down had in-season amounts.
  if(found.phase === 'postseason' && monday < mondayOf(todayStr) && !(p && monday > p.noted)) return Object.assign(found, { phase: 'inseason' });
  return held && held !== found.phase && (byHand ? held === 'postseason' : !startsNow(found.phase, held)) ? phaseIs(held, 'held') : found;
}
export const activeSeasonPhase = refDate => seasonNow(refDate).phase;

// ---------- giving the dates ----------
// What is wrong with a season's dates, or ''. One that has just ended still has its easy weeks.
export function seasonProblem(start, end){
  if(!isDate(start) || !isDate(end)) return 'Enter the first and last day of the season.';
  if(end < start) return 'The last day must be on or after the first.';
  if(end < addDays(todayStr, -7 * POST_WEEKS)) return 'That season is already over. Check the year, or enter your next one.';
  if(daysBetween(start, end) >= LONGEST_SEASON_DAYS) return 'That season is longer than ' + LONGEST_SEASON_DAYS + ' days. Check the dates, or add two seasons.';
  return '';
}
// What saving these seasons would do, and the events soon that none of them covers.
export function previewSeasons(list){
  const monday = mondayOf(todayStr), seasons = joinedSeasons(list), found = inferSeason(monday, list).phase, now = activeSeasonPhase(todayStr);
  return { thisWeek: startsNow(found, now) ? found : now, nextWeek: inferSeason(addDays(monday, 7), list).phase,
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
// Keeps the phase this week had, unless the new one is lighter. `from` is the week's first.
async function holdThisWeek(phase){
  const week = mondayOf(todayStr), held = settings.seasonHeld, easy = phase === 'postseason';
  settings.seasonHeld = Object.assign({ week, phase: easy ? 'inseason' : phase, from: isObj(held) && held.week === week && held.from || phase }, easy ? { easy } : {});
  clearProgressionMemo();   // easy weeks pause the wave
  await saveSettings();
  await notePostWeeks();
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
export const seasonDue = () => historyMode() !== 'wait' && seasonMissing();
// The same for setup, which a signed-in player goes through before their history has loaded.
export const seasonMissing = () => settings.seasonPhase === 'auto' &&
  !(isDate(settings.seasonAskOn) && settings.seasonAskOn > todayStr) && !joinedSeasons().some(s => s.end >= todayStr);

// ---------- post-season weeks ----------
// Each one is written down as it happens, because the plan after them depends on them: removing
// an old season, or setting a phase by hand, must not bring full training straight back. Nothing
// is written for the weeks before this version, which had normal training.
const notedWeeks = () => { const p = settings.postWeeks; return isObj(p) && isDate(p.noted) ? { noted: p.noted, weeks: Array.isArray(p.weeks) ? p.weeks.filter(isDate) : [] } : null; };
const fromSeason = monday => seasonNow(monday).phase === 'postseason';
export function isPostWeek(monday){
  if(monday >= mondayOf(todayStr)) return fromSeason(monday);
  const p = notedWeeks();
  return !!p && (monday > p.noted ? fromSeason(monday) : p.weeks.indexOf(monday) >= 0);
}
export const isPostDay = date => isPostWeek(mondayOf(date));
// How many of them came right before a week that isn't one, or 0.
export function postWeeksBefore(monday){
  let weeks = 0;
  while(isPostWeek(addDays(monday, -7 * (weeks + 1)))) weeks++;
  return weeks && !isPostWeek(monday) ? weeks : 0;
}
export async function notePostWeeks(){
  const now = mondayOf(todayStr), old = notedWeeks();
  if(historyMode() !== 'save' || (!old && !seasonsGiven().length)) return;
  const weeks = old ? old.weeks.filter(m => m < now) : [];
  for(let m = old && old.noted < now ? addDays(old.noted, 7) : now; m <= now; m = addDays(m, 7)) if(fromSeason(m)) weeks.push(m);
  if(old && old.noted === now && old.weeks.join() === weeks.join()) return;
  settings.postWeeks = { noted: now, weeks };
  clearProgressionMemo();
  await saveSettings();
}
// The easy weeks under way, or null: which one this is, how many there are, the last day, whether
// another can be added or an added one that hasn't started taken back, and `next`, a season close enough to start before
// the player is back at full size. `run` is the easy weeks the return will go by, which can be
// fewer: a week before this version opened wasn't one. `ask` is whether Today asks for another week.
export function postSeasonNow(){
  const monday = mondayOf(todayStr), { phase, why, first } = seasonNow(monday);
  if(phase !== 'postseason') return null;
  let run = 1;
  while(isPostWeek(addDays(monday, -7 * run))) run++;
  if(why !== 'after') return { why, run, week: 1, weeks: 1, until: addDays(monday, 6), canAdd: false, canTakeBack: false, ask: false };
  const added = extraWeeks(first), isPost = (m, extra) => { const x = phaseFromDates(m, settings.seasons, extra); return x.phase === 'postseason' && x.why === 'after'; };
  let last = monday;
  while(isPost(addDays(last, 7))) last = addDays(last, 7);
  const canAdd = added < MOST_EXTRA_WEEKS && isPost(addDays(last, 7), added + 1), next = joinedSeasons().find(s => s.start > last);
  return { why, week: daysBetween(first, monday) / 7 + 1, weeks: daysBetween(first, last) / 7 + 1, until: addDays(last, 6), canAdd, canTakeBack: added > 0 && last > monday, next: next || null, run: run + daysBetween(monday, last) / 7,
    ask: historyMode() !== 'wait' && canAdd && last === monday && !(isObj(settings.postExtra) && settings.postExtra.from === first && settings.postExtra.asked === monday) };
}
// Adds an easy week (1), takes one back (-1), or says no to another this week (0).
export async function changePostWeeks(by){
  const { phase, first } = seasonNow(todayStr), post = postSeasonNow();
  if(!first || (by > 0 && !post.canAdd) || (by < 0 && !post.canTakeBack)) return;
  const weeks = Math.max(0, Math.min(MOST_EXTRA_WEEKS, extraWeeks(first) + by));
  settings.postExtra = { from: first, weeks, asked: mondayOf(todayStr) };
  await holdThisWeek(phase);
}
