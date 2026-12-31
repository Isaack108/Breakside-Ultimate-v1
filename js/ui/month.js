// Plan's month: what each day is and how it went, the events along the flight path, and the ones that are coming up. A tap on
// a day opens its page (today.js), and one on an event opens its own (events.js).
import { GAME_LEVELS } from '../data.js';
import { addDays, daysBetween, esc, formatShort, mondayOf, parseISODate, toISODate } from '../util.js';
import { events, loadDateStatus, todayStr } from '../storage/state.js';
import { dayState, getEffectiveStatus, isMainEvent, levelSet, restingUp, taperLength, taperOn } from '../engine/calendar.js';
import { limitsActive } from '../engine/limits.js';
import { scoreOn } from '../engine/scoring.js';
import { mainEventProblem } from '../engine/taper.js';
import { annotateRows, loadWeekData } from '../engine/week.js';
import { $, $$ } from './dom.js';
import { icon, remark } from './icons.js';
import { watch } from './motion.js';
import { openPage } from './panels.js';
import { statusCardHtml, monthRows } from './status-card.js';
import { calMonthAnchor, setCalMonthAnchor } from './view.js';
import { spanOf, worksAroundLimits } from './week-words.js';

// ---------- a day ----------
export const monthOf = dateStr => dateStr.slice(0, 7) + '-01';
const monthsFrom = (first, n) => { const d = parseISODate(first); return toISODate(new Date(d.getFullYear(), d.getMonth() + n, 1)); };
const inMonth = (first, options) => parseISODate(first).toLocaleDateString(undefined, options);
// What a day can be, in the order the key has them: [icon, words]. An event's own days have its band too.
const MARKS = { practice: ['calendar', 'Practice'], game: ['trophy', 'Game'], event: ['trophy', 'Event'], taper: ['trending-down', 'Resting up'], recovery: ['battery-charging', 'Recovery'], off: ['zzz', 'Day off'] };
const RESULT_WORDS = { done: 'Done', partly: 'Partly done', missed: 'Missed' };
const RESULT_OF = { complete: 'done', played: 'done', partial: 'partly', missed: 'missed' };
// { is, near, result, limited, onPath, says }. `is` is a key of MARKS, or '' for a training day. A practice you set shows even where a
// rest-up or recovery is what plans the day: it is the thing to turn up for. `near` is the window, which the path shows, and `says` is read out.
export function monthDay(dateStr, limited = false){
  const status = getEffectiveStatus(dateStr), set = dayState(dateStr), early = taperOn(dateStr), today = dateStr === todayStr;
  const near = status.source !== 'manual' ? status.source : early ? 'taper' : '', result = RESULT_OF[(scoreOn(dateStr) || {}).status] || '';
  const is = set === 'training' ? near : set;
  const window = near && (status.chipLabel || (early ? restingUp(early.event, early.daysOut) : ''));
  return { is, near, result, limited, today, onPath: !!near, says: [inMonth(dateStr, { weekday: 'long', month: 'long', day: 'numeric' }), today ? 'today' : '',
    set === 'practice' || set === 'game' ? MARKS[set][1] + ', ' + GAME_LEVELS[levelSet(dateStr)].abbr + ' intensity' : set === 'off' ? 'day off' : '', window,
    result ? RESULT_WORDS[result].toLowerCase() : '', limited ? 'within your injury limits' : ''].filter(Boolean).join(', ') };
}
// The dates from today on whose training the limits change: the same days as in the week. Without limits nothing is planned for this.
async function limitedDates(dates){
  const found = new Set();
  if(!limitsActive()) return found;
  for(let monday = mondayOf(dates[0] > todayStr ? dates[0] : todayStr); monday <= dates[dates.length - 1]; monday = addDays(monday, 7)){
    const { week, rowsByDate } = await loadWeekData(monday);
    week.days.forEach(d=>{ annotateRows(d, rowsByDate[d.dateStr] || []); if(worksAroundLimits(d)) found.add(d.dateStr); });
  }
  return found;
}
function monthDayHtml(dateStr, day, days){
  const before = days.get(addDays(dateStr, -1)) || monthDay(addDays(dateStr, -1)), after = days.get(addDays(dateStr, 1)) || monthDay(addDays(dateStr, 1)), event = day.is === 'event';
  const classes = ['month-day', day.today && 'today', dateStr < todayStr && 'past', day.result, day.onPath && 'on-path', day.onPath && !before.onPath && 'path-start', day.onPath && !after.onPath && 'path-end',
    event && 'in-event', event && before.is !== 'event' && 'event-start', event && after.is !== 'event' && 'event-end'].filter(Boolean).join(' ');
  return '<button type="button" class="' + classes + '" id="month-' + dateStr + '" data-day="' + dateStr + '" aria-label="' + esc(day.says) + '"' + (day.today ? ' aria-current="date"' : '') + '>' +
    '<span class="month-number">' + parseISODate(dateStr).getDate() + '</span><span class="month-marks">' + (day.is ? icon(MARKS[day.is][0], 's') : '') +
    (day.result === 'missed' ? icon('x', 's') : '') + (day.limited ? icon('bandage', 's') : '') + '</span></button>';
}
// Only what is in this month, so nothing in it has to be looked for.
function monthKeyHtml(days){
  const all = [...days.values()], has = test => all.some(test), entry = (mark, words) => '<span>' + mark + words + '</span>';
  const keys = Object.keys(MARKS).filter(is=>has(d=>d.is === is || d.near === is)).map(is=>entry(is === 'event' ? '<i class="month-mark in-event"></i>' : '<i class="month-mark' + (is === 'taper' || is === 'recovery' ? ' on-path' : '') + '">' + icon(MARKS[is][0], 's') + '</i>', MARKS[is][1]))
    .concat(Object.keys(RESULT_WORDS).filter(r=>has(d=>d.result === r)).map(r=>entry(r === 'missed' ? icon('x', 's') : '<i class="month-ring ' + r + '"></i>', RESULT_WORDS[r])))
    .concat(has(d=>d.limited) ? entry(icon('bandage', 's'), 'Within your limits') : []);
  return keys.length ? '<div class="month-key" data-part="key">' + keys.join('') + '</div>' : '';
}

// ---------- events ----------
// The last day an event has a say in.
const lastDayOf = ev => addDays(ev.end, ev.recoveryDays || 0);
export function eventSays(ev){
  const { start, end } = ev, rest = taperLength(ev), length = daysBetween(start, end) + 1;
  if(end < todayStr) return lastDayOf(ev) >= todayStr ? 'Recover until ' + formatShort(lastDayOf(ev)) : '';
  if(start <= todayStr) return length > 1 ? 'On now, day ' + (daysBetween(start, todayStr) + 1) + ' of ' + length : 'Today';
  const from = addDays(start, -rest), resting = !rest ? '' : from <= todayStr ? 'resting up now' : 'rest up from ' + formatShort(from);
  const words = [isMainEvent(ev) ? 'main event' : '', resting].filter(Boolean).join(', ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}
function eventRowHtml(ev){
  const id = 'open-event-' + ev.id, toGo = daysBetween(todayStr, ev.start), says = eventSays(ev), problem = isMainEvent(ev) && toGo > 0 ? mainEventProblem(ev) : '';
  return '<li class="stop" data-part="' + esc(id) + '"><div class="line"><span class="node">' + icon('trophy', 's') + '</span>' +
    '<button type="button" class="line-open" id="' + esc(id) + '" data-event="' + esc(ev.id) + '"><span class="line-name"><span class="quiet">' + esc(ev.type || 'Event') + ', ' + spanOf(ev.start, ev.end) + '</span>' +
      '<b>' + esc(ev.name) + '</b>' + (says ? '<span class="quiet">' + says + '</span>' : '') + '</span>' +
      (toGo > 0 ? '<span class="number">' + toGo + '<small>' + (toGo === 1 ? 'day' : 'days') + '</small></span>' : '') + '</button></div>' +
    (problem ? '<div class="line-notes">' + remark(esc(problem)) + '</div>' : '') + '</li>';
}
const eventListHtml = (heading, list, key) => list.length ? '<section class="events" data-part="' + key + '"><h4 class="heading">' + heading + '</h4><ol class="stops week">' + list.map(eventRowHtml).join('') + '</ol></section>' : '';
// Those that aren't over, or that you still recover from, and those that were in the month on screen.
export function eventsFor(first){
  const sorted = events.slice().sort((a, b)=>a.start.localeCompare(b.start)), last = addDays(monthsFrom(first, 1), -1);
  return { coming: sorted.filter(ev=>lastDayOf(ev) >= todayStr), past: sorted.filter(ev=>lastDayOf(ev) < todayStr && ev.start <= last && ev.end >= first) };
}

// ---------- the month ----------
let drawnMonth = null;   // the one on screen, so that another one slides in from its side
export async function renderMonth(){
  const el = $('#plan-month'), first = calMonthAnchor, now = monthOf(todayStr), dates = [];
  for(let d = first; monthOf(d) === first; d = addDays(d, 1)) dates.push(d);
  // One day on each side says whether a path or a band goes on.
  for(let i = -1; i <= dates.length; i++) await loadDateStatus(addDays(first, i));
  const limited = await limitedDates(dates);
  if(first !== calMonthAnchor) return;   // another one was asked for meanwhile
  const days = new Map(dates.map(d=>[d, monthDay(d, limited.has(d))])), { coming, past } = eventsFor(first), name = inMonth(first, { month: 'long' });
  const lists = [eventListHtml('Coming up', coming, 'coming'), eventListHtml((first === now ? 'Earlier in ' : 'In ') + name, past, 'past')];

  const play = watch(el, drawnMonth && drawnMonth !== first ? (first > drawnMonth ? 1 : -1) : 0);
  drawnMonth = first;
  el.innerHTML = '<div class="pager"><button type="button" class="round" id="month-before" aria-label="Previous month">' + icon('chevron-left') + '</button>' +
      '<button type="button" class="round" id="month-after" aria-label="Next month">' + icon('chevron-right') + '</button><b>' + first.slice(0, 4) + '</b>' +
      (first === now ? '' : '<button type="button" class="link" id="month-now">This month</button>') + '</div>' +
    '<div class="day month" data-turn="month"><h3 class="title-l">' + name + '</h3>' + statusCardHtml(monthRows(dates[dates.length - 1])) +
      '<div><div class="month-grid">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d=>'<span class="quiet" aria-hidden="true">' + d + '</span>').join('') +
        '<i></i>'.repeat(daysBetween(mondayOf(first), first)) + dates.map(d=>monthDayHtml(d, days.get(d), days)).join('') + '</div>' + monthKeyHtml(days) + '</div>' +
      // A month that is over is opened for what was in it.
      (first < now ? lists.reverse() : lists).join('') + (events.length ? '' : '<p class="quiet">No tryouts or tournaments yet. Add one, and you rest up before it and recover after it.</p>') + '</div>' +
    '<div class="dock"><button type="button" class="button main" id="event-add">Add event</button></div>';

  // From the one that was asked for last, which a quick second tap finds not drawn yet.
  const go = to => ()=>{ setCalMonthAnchor(to()); return renderMonth(); };
  $('#month-before', el).onclick = go(()=>monthsFrom(calMonthAnchor, -1));
  $('#month-after', el).onclick = go(()=>monthsFrom(calMonthAnchor, 1));
  if(first !== now) $('#month-now', el).onclick = go(()=>now);
  $$('[data-day]', el).forEach(b=>{ b.onclick = ()=> openPage('date', b.dataset.day); });
  $$('[data-event]', el).forEach(b=>{ b.onclick = ()=> openPage('event', null, b.dataset.event); });
  $('#event-add', el).onclick = ()=> openPage('event', null, 'new');
  play();
}
