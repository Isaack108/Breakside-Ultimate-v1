// *Edit games and practices*, a page over Plan: what each day of the week is, and ways to fill in a whole week. Every tap
// saves. What fills or clears the week can be undone.
import { GAME_LEVELS, ORDERED_DAYS } from '../data.js';
import { addDays, dayOfWeekName, esc, formatShort, mondayOf, parseISODate, weekDates } from '../util.js';
import { checklistCache, dateStatusCache, events, loadDateStatus, readinessCache, saveEvents, setEvents, todayStr } from '../storage/state.js';
import { getEffectiveStatus } from '../engine/calendar.js';
import { changeDay, isDayBegun, loadWeekData, putBack } from '../engine/week.js';
import { dayAsItIs, isDayAs, undoDay } from './change-day.js';
import { dayStateHtml, wireDayStates } from './day-state.js';
import { $, $$, dropUndo, offerUndo, toast } from './dom.js';
import { watch } from './motion.js';
import { goBack, openPage, rerenderActive } from './panels.js';
import { choose } from './sheet.js';
import { weekAnchor } from './view.js';
import { weekSpan } from './week-words.js';

const editDayHtml = dateStr => {
  // A taper or recovery day can still have a practice or game; only the event itself is fixed.
  const status = getEffectiveStatus(dateStr), id = 'edit-' + dateStr;
  return '<section class="edit-day" data-part="' + id + '"><h3 class="heading">' + dayOfWeekName(dateStr) + ' ' + parseISODate(dateStr).getDate() + (dateStr === todayStr ? ' <span class="now">Today</span>' : '') + '</h3>' +
    dayStateHtml(dateStr) +
    (status.source === 'manual' ? '' : '<p class="quiet">' + esc(status.chipLabel) + '</p>' + (status.source === 'event' ? '<button type="button" class="link" id="open-' + dateStr + '" data-event="' + esc(status.event.id) + '">Open the event</button>' : '')) + '</section>';
};

export async function renderEditWeek(){
  const el = $('#panel-edit-week'), dates = weekDates(weekAnchor);
  await loadWeekData(weekAnchor);
  if(dates[0] !== weekAnchor) return;
  const play = watch(el);
  el.innerHTML = '<div class="edit-week"><h2 class="title-m" tabindex="-1">Games and practices</h2><p>' + weekSpan(dates) + '. Training is planned around them.</p>' +
    dates.map(editDayHtml).join('') +
    // A week that is over isn't filled in, only put right day by day.
    (dates[6] < todayStr ? '' : '<section><h3 class="heading">Fill in the week</h3><p>Days that are over or begun stay as they are.</p><div class="acts fills">' +
      '<button type="button" class="button" id="fill-last">Copy last week</button>' + FILLS.map(f=>'<button type="button" class="button" id="fill-' + f.key + '" data-fill="' + f.key + '">' + f.label + '</button>').join('') +
      '</div><button type="button" class="link" id="fill-clear" data-fill="clear">Clear them all</button></section>') +
    '<section><h3 class="heading">Same every week?</h3><p>Copy this week\'s games and practices to the weeks after it.</p><div class="acts">' +
      '<button type="button" class="button" id="repeat-4" data-repeat="4">Next 4 weeks</button><button type="button" class="button" id="repeat-8" data-repeat="8">Next 8 weeks</button></div></section></div>' +
    '<div class="dock"><button type="button" class="button main" id="edit-done">Done</button></div>';
  wireDayStates(el, renderEditWeek);
  $$('[data-event]', el).forEach(b=>{ b.onclick = ()=> openPage('event', null, b.dataset.event); });
  $('#edit-done', el).onclick = goBack;
  const last = $('#fill-last', el);
  if(last) last.onclick = ()=> copyLastWeek(dates);
  $$('[data-fill]', el).forEach(b=>{ const f = FILLS.concat(CLEAR).find(x=>x.key === b.dataset.fill); b.onclick = ()=> fillWeek(dates, f.said, f.apply); });
  $$('[data-repeat]', el).forEach(b=>{ b.onclick = ()=> repeatWeek(dates, Number(b.dataset.repeat)); });
  play();
}

// ---------- a whole week at once ----------
// A day you marked off stays off unless a game or practice goes on it.
// Only days still to come change, and today until something is ticked or logged on it, a warm-up or how hard it was too: what
// has begun or is over keeps what it was, and its score.
const isToCome = dateStr => dateStr > todayStr;
const isUsed = dateStr => isDayBegun(dateStr) || (checklistCache[dateStr] || new Set()).size > 0 || (readinessCache[dateStr] || {}).sessionRpe != null;
const isStillOpen = dateStr => isToCome(dateStr) || (dateStr === todayStr && !isUsed(dateStr));
const isSetAs = (dateStr, { level, kind }) => { const now = dateStatusCache[dateStr] || {}; return (now.level || 0) === level && (now.kind === 'game') === (kind === 'game'); };
// Both ways to fill a week return { left }: whether a day would have changed but has begun or is over.
async function setDays(dates, map, others){
  let left = false;
  for(const dateStr of dates){
    const set = map[dayOfWeekName(dateStr)];
    if(!isStillOpen(dateStr)){ left = left || ((!!set || others) && !isSetAs(dateStr, set || { level: 0 })); continue; }
    if(set) await changeDay(dateStr, Object.assign({ off: false }, set));
    else if(others) await changeDay(dateStr, { level: 0 });
  }
  return { left };
}
const dayNamed = (dates, name) => dates.find(d=>dayOfWeekName(d) === name);
async function addTournament(dates){
  const start = dayNamed(dates, 'Saturday'), end = dayNamed(dates, 'Sunday');
  if(!isStillOpen(start)){ toast('This weekend has begun. Add the tournament under Month.', 'warn'); return false; }
  if(events.some(ev=>ev.start === start && ev.end === end)){ toast('This weekend already has a tournament. Edit or delete it under Month.', 'warn'); return false; }
  events.push({ id: 'ev_' + Date.now(), name: 'Weekend Tournament', type: 'Tournament', start, end, prepDays: 3, recoveryDays: 1, pointLength: null });
  await saveEvents();
  return setDays(dates, { Tuesday: { level: 3 } }, false);
}
// `apply` says false when it did nothing.
const FILLS = [
  { key: 'standard', label: 'Practice Tuesday, game Sunday', said: 'Practice on Tuesday, game on Sunday', apply: dates=>setDays(dates, { Tuesday: { level: 3 }, Sunday: { level: 4, kind: 'game' } }, true) },
  { key: 'tournament', label: 'Tournament this weekend', said: 'Tournament added', apply: addTournament },
  { key: 'pickup', label: 'Pickup Saturday', said: 'Pickup on Saturday', apply: dates=>setDays(dates, { Saturday: { level: 2 } }, true) }
];
const CLEAR = { key: 'clear', said: 'Games and practices cleared', apply: dates=>setDays(dates, {}, true) };
// Saves, and offers to take back the whole week.
export async function fillWeek(dates, said, apply){
  await loadWeekData(dates[0]);
  const was = dates.map(dayAsItIs), had = events.map(ev=>ev.id);
  const result = await apply(dates);
  if(result === false) return;
  const kept = result.left ? 'Days that are over or begun stay as they are' : '';
  await rerenderActive();
  const left = dates.map(dayAsItIs), added = events.filter(ev=>had.indexOf(ev.id) < 0).map(ev=>ev.id);
  if(!added.length && dates.every((d, i)=>isDayAs(d, was[i]))){ toast(kept ? 'Nothing changed. ' + kept + '.' : 'This week is like that already.', kept ? 'warn' : 'success'); return; }
  offerUndo(said + (kept && '. ' + kept), async ()=>{
    const undone = await undoWeek(dates, was, left, added);
    await rerenderActive();
    if(undone) $('#said').textContent = 'Undone.'; else toast('This week has changed since, so it stays as it is.', 'warn');
  });
}
// All of it or nothing: a week that is half undone would be one nobody chose. Plans are compared last, because each day's
// follows from the others.
export async function undoWeek(dates, was, left, added){
  await loadWeekData(dates[0]);
  if(!dates.every((d, i)=>isDayAs(d, left[i]) && dayAsItIs(d).ticks === left[i].ticks)) return false;
  if(added.length){
    setEvents(events.filter(ev=>added.indexOf(ev.id) < 0));
    await saveEvents();
  }
  for(let i = 0; i < 7; i++) if(!isDayAs(dates[i], was[i])) await undoDay(dates[i], was[i], left[i]);
  await loadWeekData(dates[0]);
  for(let i = 0; i < 7; i++) if(was[i].plan && JSON.stringify(dayAsItIs(dates[i]).plan) !== JSON.stringify(was[i].plan)) await putBack(dates[i], was[i]);
  return dates.every((d, i)=>isDayAs(d, was[i]));
}

// What the days of a week are set as. A day marked off, and what a tournament's window does, aren't copied.
async function levelsOf(dates){
  for(const dateStr of dates) await loadDateStatus(dateStr);
  return dates.map(dateStr=>{ const { level, kind } = dateStatusCache[dateStr] || {}; return { level: level || 0, kind: level ? kind : undefined }; });
}
const gamesInWords = (dates, sets) => dates.map((dateStr, i)=> sets[i].level ? dayOfWeekName(dateStr).slice(0, 3) + ' ' + GAME_LEVELS[sets[i].level].abbr + (sets[i].kind === 'game' ? ' game' : ' practice') : null).filter(Boolean).join(', ');
const NOTHING = 'has no games or practices set to copy.';
const CANCEL = { label: 'Cancel', value: null, cls: 'plain', out: true };
// Copies each day's setting to the same weekday from `first` on. A day marked off stays off, and tournaments are left alone: their windows override the day either way. With `clears`, the other days
// lose their games, or only those that it says yes to. Nothing stays tied to a weekday: any single day can still change. Returns how many days it changed, and `left`.
async function copyTo(first, sets, clears, isOpen = isStillOpen){
  let written = 0, left = false;
  for(let i = 0; i < 7; i++){
    const target = addDays(first, i);
    if(!sets[i].level && !(typeof clears === 'function' ? clears(target) : clears)) continue;
    await loadDateStatus(target);
    if(isSetAs(target, sets[i])) continue;
    if(!isOpen(target)){ left = true; continue; }
    await changeDay(target, sets[i]);
    written++;
  }
  return { written, left };
}
// What setup asks: `week` has the { level, kind } of each weekday with a practice or a game. It fills the rest of this week and
// the `weeks` after it. Another answer replaces the first: `clears` says which other days lose theirs. It ends once `goesOn` says
// no, when data from an account has come in between.
export async function fillWeeks(week, weeks, clears, goesOn){
  const monday = mondayOf(todayStr), sets = ORDERED_DAYS.map(day=>week[day] || { level: 0 });
  await loadWeekData(monday);
  for(let w = 0; w <= weeks && goesOn(); w++) await copyTo(addDays(monday, 7 * w), sets, clears);
}
const ADD_OR_REPLACE = '<p><b>Add</b> keeps games you already entered on other days. <b>Replace</b> also clears them.</p>';
async function copyLastWeek(dates){
  const before = dates.map(d=>addDays(d, -7)), sets = await levelsOf(before), here = await levelsOf(dates);
  if(!gamesInWords(before, sets)){ toast('Last week ' + NOTHING, 'warn'); return; }
  const others = here.some((s, i)=>s.level && !sets[i].level && isStillOpen(dates[i]));
  const mode = others ? await choose('Copy last week?', '<p>Copies <b>' + esc(gamesInWords(before, sets)) + '</b> to this week.</p>' + ADD_OR_REPLACE,
    [{ label: 'Add', value: 'add', cls: 'do' }, { label: 'Replace', value: 'replace' }, CANCEL]) : 'add';
  if(mode) await fillWeek(dates, 'Last week copied', ()=>copyTo(dates[0], sets, mode === 'replace'));
}
async function repeatWeek(dates, weeks){
  const sets = await levelsOf(dates), summary = gamesInWords(dates, sets);
  if(!summary){ toast('This week ' + NOTHING, 'warn'); return; }
  const mode = await choose('Repeat for the next ' + weeks + ' weeks?',
    '<p>Copies <b>' + esc(summary) + '</b> to the same days from ' + formatShort(addDays(dates[0], 7)) + ' to ' + formatShort(addDays(dates[6], 7 * weeks)) + '.</p>' + ADD_OR_REPLACE +
    '<p>Days you marked off stay off, tournaments are left alone, and you can still change any single day afterwards.</p>',
    [{ label: 'Add', value: 'add', cls: 'do' }, { label: 'Replace', value: 'replace' }, CANCEL]);
  if(!mode) return;
  dropUndo();
  let written = 0;
  for(let w = 1; w <= weeks; w++) written += (await copyTo(addDays(dates[0], 7 * w), sets, mode === 'replace', isToCome)).written;   // it has no Undo, so today is left alone
  toast(written ? 'Copied to the next ' + weeks + ' weeks.' : 'Those weeks already match this one.', 'success');
  await rerenderActive();
}
