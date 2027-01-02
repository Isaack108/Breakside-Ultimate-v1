// An event's page: a tryout, tournament or camp, how much it matters, and what the plan does around it. What is typed is kept
// apart from the event until it is saved. Plan's month (month.js) lists the events and opens this.
import { addDays, daysBetween, esc, formatShort, isDate } from '../util.js';
import { FULL_TAPER_DAYS, isMainEvent, taperLength, usualTaper } from '../engine/calendar.js';
import { mainEventProblem, TAPER_PRACTICE, taperChoices } from '../engine/taper.js';
import { events, saveEvents, saveSettings, setEvents, settings, todayStr } from '../storage/state.js';
import { $, $$, dropUndo, offerUndo, toast } from './dom.js';
import { icon, remark } from './icons.js';
import { monthOf } from './month.js';
import { watch } from './motion.js';
import { eventOnPage, goBack, openPage, rerenderActive, turnToEvent } from './panels.js';
import { choose } from './sheet.js';
import { setCalMonthAnchor } from './view.js';
import { spanOf } from './week-words.js';

const TYPES = ['Tournament', 'Tryout', 'Camp', 'Other'], MOST_RECOVERY = 14, LONGEST = 21, POINT = { least: 15, most: 180 };
const daysWord = n => n + (n === 1 ? ' day' : ' days');
const between = (v, least, most) => Math.max(least, Math.min(most, v));
const eventById = id => events.find(ev=>ev.id === id);
export const canOpenEvent = id => id === 'new' || !!eventById(id);

// ---------- what is typed ----------
// { id, was, now }: the event's answers as they were saved, and as they are on the page. Only what differs is ever written.
let eventDraft = null, saving = false;
const kept = new Map();   // the unsaved drafts of other events, by id
const NEW_EVENT = { name: '', type: 'Tournament', start: '', end: '', main: false, rest: FULL_TAPER_DAYS, recovery: 2, point: null };
const answersOf = ev => ev ? { name: ev.name, type: ev.type || 'Other', start: ev.start, end: ev.end, main: isMainEvent(ev), rest: taperLength(ev), recovery: ev.recoveryDays || 0, point: ev.pointLength || null } : NEW_EVENT;
const touched = () => Object.keys(eventDraft.now).filter(k=>eventDraft.now[k] !== eventDraft.was[k]);
// The event can change on another device while its page is open, or begin: what the player hasn't touched follows it, and
// what can't be changed any more goes. Whether something did.
function followEvent(id){
  const ev = eventById(id), saved = answersOf(ev);
  if(!eventDraft || eventDraft.id !== id){
    if(eventDraft && touched().length){ kept.set(eventDraft.id, eventDraft); sayUnsaved(eventDraft); }
    eventDraft = kept.get(id) || { id, was: saved, now: { ...saved } };
    kept.delete(id);
  }
  const typed = Object.fromEntries(touched().map(k=>[k, eventDraft.now[k]])), mine = stillOpen(ev, typed), lost = Object.keys(typed).some(k=>mine[k] !== typed[k]);
  eventDraft = { ...eventDraft, was: saved, now: { ...saved, ...mine } };
  if(lost) toast('The event has begun since, so some of your changes can\'t be made.', 'warn');
  return lost;
}

// ---------- what can still change ----------
// Whether a finished day was missed is worked out from the events as they are now, so what is behind the player stays.
// { begun, over, dates, recovery, least }: `least` is the fewest days of recovery there can be.
export function openAnswers(ev){
  const begun = !!ev && ev.start <= todayStr, over = !!ev && ev.end < todayStr, healing = over && addDays(ev.end, ev.recoveryDays || 0) >= todayStr;
  return { begun, over, healing, least: healing ? daysBetween(ev.end, todayStr) : 0 };
}
// Those of the changed answers that can still be saved. A draft can be left open while the event begins or ends.
function stillOpen(ev, changes){
  const { begun, over, healing, least } = openAnswers(ev), next = { ...changes }, drop = keys => keys.forEach(k=>{ delete next[k]; });
  if(!begun) return next;
  // A last day that moved along with the first one goes with it.
  if(over || 'start' in next) drop(['end']); else if(next.end < todayStr) next.end = todayStr;
  drop(['start', 'main', 'rest']);
  if(over && !healing) drop(['recovery']); else if(next.recovery < least) next.recovery = least;
  return next;
}
// The first day of resting up for it. One before today means that some of those days are behind the player.
const restsFrom = a => addDays(a.start, -a.rest);
const hasRested = ev => restsFrom(answersOf(ev)) < todayStr;

// The stops of its flight path: [icon, name, first day, last day, what training is like, what to do]. Only what always holds.
export function planAround(a, begun = false){
  const long = a.rest > FULL_TAPER_DAYS, from = restsFrom(a), last = addDays(a.start, -FULL_TAPER_DAYS), first = from < todayStr ? todayStr : from;
  return [
    a.rest && !begun && a.start > todayStr ? ['trending-down', 'Rest up', first, addDays(a.start, -1), long && first < last ? 'About half the sets. From ' + formatShort(last) + ', no lifts or hard work, so you arrive fresh.' : 'No lifts or hard work, so you arrive fresh.', long ? TAPER_PRACTICE : ''] : null,
    ['trophy', a.type === 'Other' ? 'Event' : a.type, a.start, a.end, 'Only a warm-up and easy mobility in the plan.'],
    a.recovery ? ['battery-charging', 'Recover', addDays(a.end, 1), addDays(a.end, a.recovery), 'Easy mobility in the plan, and a warm-up if you practice.'] : null
  ].filter(Boolean);
}
const hasDates = a => isDate(a.start) && isDate(a.end) && a.end >= a.start && daysBetween(a.start, a.end) <= LONGEST;

// ---------- saving ----------
// Why the page can't be saved as it is: [words, the field], or null.
function whatIsWrong(a, id){
  if(!a.name.trim()) return ['Give it a name.', 'event-name'];
  if(!isDate(a.start)) return ['Pick the first day.', 'event-start'];
  if(!isDate(a.end) || a.end < a.start) return ['The last day must be on or after the first day.', 'event-end'];
  if(daysBetween(a.start, a.end) > LONGEST) return ['That is longer than three weeks. Check the dates.', 'event-end'];
  // One from two devices can break the rule already. Its name can still be put right.
  // Once it has begun there is nothing left to choose.
  const asks = id === 'new' || (!openAnswers(eventById(id)).begun && ['start', 'end', 'main'].some(k=>a[k] !== eventDraft.was[k])), problem = a.main && asks ? mainEventProblem({ id, start: a.start, end: a.end }) : '';
  return problem ? [problem, 'event-main'] : null;
}
// The event with the answers in it. What the page doesn't ask, and what wasn't touched, stays as it is.
export function eventFrom(saved, a, changed){
  const { type, start, end, main } = a, name = a.name.trim().slice(0, 80), range = taperChoices();
  const taperDays = main ? between(a.rest, range.least, range.most) : between(a.rest, 0, FULL_TAPER_DAYS), recoveryDays = between(a.recovery, 0, MOST_RECOVERY), pointLength = a.point;
  // A main event keeps its own length only if it isn't the usual one, which follows the player's stage. Its last three days
  // are the same as for every event.
  const ev = { id: 'ev_' + Date.now(), name, type, start, end, prepDays: main ? FULL_TAPER_DAYS : taperDays, recoveryDays, pointLength };
  if(main) Object.assign(ev, { main: true }, taperDays === usualTaper() ? {} : { taperDays });
  if(!saved) return ev;
  const next = { ...saved };
  ['name', 'type', 'start', 'end'].filter(k=>changed.indexOf(k) >= 0).forEach(k=>{ next[k] = ev[k]; });
  if(changed.indexOf('recovery') >= 0) next.recoveryDays = recoveryDays;
  if(changed.indexOf('point') >= 0) next.pointLength = pointLength;
  if(changed.indexOf('main') >= 0 || changed.indexOf('rest') >= 0){
    delete next.taperDays;
    Object.assign(next, { prepDays: ev.prepDays, main }, ev.taperDays ? { taperDays } : {});
  }
  return next;
}
async function saveEvent(){
  if(saving || !eventDraft) return;
  const { id } = eventDraft;
  // Deleted on another device, or begun since: the page says so first.
  if(!canOpenEvent(id) || followEvent(id)){ renderEvent(); return; }
  const { now } = eventDraft, changed = touched(), wrong = whatIsWrong(now, id);
  if(id !== 'new' && !changed.length){ goBack(); return; }
  if(wrong){ toast(wrong[0], 'warn'); $('#' + wrong[1]).focus(); return; }
  saving = true;
  try {
    const ev = eventFrom(eventById(id), now, changed);
    dropUndo();   // an older message would take back more than its own change
    setEvents(id === 'new' ? events.concat(ev) : events.map(x=>x.id === id ? ev : x));
    eventDraft = null;
    await saveEvents();
    // How long a point really was is what the in-season intervals are built from, rather than a usual one.
    if(changed.indexOf('point') >= 0 && ev.pointLength){ settings.avgPointLength = ev.pointLength; await saveSettings(); }
    if(id === 'new' || changed.indexOf('start') >= 0) setCalMonthAnchor(monthOf(ev.start));
    toast((id === 'new' ? 'Added ' : 'Saved ') + ev.name + '.', 'success');
    goBack();
  } finally { saving = false; }
}
async function deleteEvent(id){
  const ev = eventById(id);
  if(!ev || saving) return;
  // Taking away days that are behind the player changes how they count, and a message can't put that back.
  const asks = hasRested(ev);
  if(asks && !await choose('Delete ' + ev.name + '?', '<p>' + (openAnswers(ev).begun ? 'The days you played and rested then count as ordinary days, so they can turn into missed ones.' : 'The days you have rested for it then count as ordinary days, so they can turn into missed ones.') + ' This can\'t be undone.</p>',
    [{ label: 'Delete', value: true, cls: 'plain' }, { label: 'Keep it', value: false, cls: 'do', out: true }])) return;
  dropUndo();
  eventDraft = null;
  setEvents(events.filter(x=>x.id !== id));
  await saveEvents();
  if(eventOnPage() === id) goBack();
  if(asks){ toast('Deleted ' + ev.name + '.', 'success'); return; }
  offerUndo('Deleted ' + ev.name, async ()=>{
    if(!eventById(id)){ setEvents(events.concat(ev)); await saveEvents(); }
    await rerenderActive();
    $('#said').textContent = 'Undone.';
  });
}
// Leaving by any way but the main button keeps what was typed, and says so. panels.js calls it whenever no event is open.
export function eventPageClosed(){
  if(!eventDraft || saving) return;
  const { id } = eventDraft;
  if(!touched().length || !canOpenEvent(id)) eventDraft = null; else sayUnsaved(eventDraft);
}
function sayUnsaved(draft){
  const { id, now, told } = draft;
  if(told || !canOpenEvent(id)) return;
  draft.told = true;
  toast((now.name.trim() || 'The new event') + ' isn\'t saved. Tap here to go on with it.', 'warn', 8000, ()=>{ if(!canOpenEvent(id)) return; if(eventOnPage()) turnToEvent(id); else openPage('event', null, id); });
}

// ---------- the page ----------
const option = (value, words, now) => '<option value="' + esc(value) + '"' + (value === now ? ' selected' : '') + '>' + esc(words) + '</option>';
const daysMenu = (least, most, now) => {
  const all = [];
  for(let n = least; n <= most; n++) all.push(n);
  if(all.indexOf(now) < 0) all.push(now);   // one an earlier version saved
  return all.map(n=>option(n, n ? daysWord(n) : 'None', now)).join('');
};
const field = (id, label, input) => '<label class="field" for="' + id + '"><span>' + label + '</span>' + input + '</label>';
const fact = (label, words) => '<div class="field"><span>' + label + '</span><b>' + words + '</b></div>';
function formHtml(id, { begun, over }){
  const { now } = eventDraft, date = key => '<input class="input" type="date" max="2099-12-31" id="event-' + key + '" value="' + esc(now[key]) + '">';
  return '<h2 class="title-m" id="event-title" tabindex="-1">' + (id === 'new' ? 'New event' : 'Event') + '</h2>' + (over ? '<p class="quiet fixed">It is over, so its dates are fixed.</p>' : begun ? '<p class="quiet fixed">It has begun, so its first day is fixed.</p>' : '') + '<div class="fields">' +
    field('event-name', 'Name', '<input class="input" type="text" id="event-name" maxlength="80" autocomplete="off" enterkeyhint="done" value="' + esc(now.name) + '">') +
    field('event-type', 'What it is', '<select class="input" id="event-type">' + TYPES.concat(TYPES.indexOf(now.type) < 0 ? now.type : []).map(t=>option(t, t, now.type)).join('') + '</select>') +
    '<div class="pair">' + (begun ? fact('First day', formatShort(now.start)) : field('event-start', 'First day', date('start'))) + (over ? fact('Last day', formatShort(now.end)) : field('event-end', 'Last day', date('end'))) + '</div>' +
    '<div id="event-around"></div>' +
    (begun ? field('event-point', 'Average point length, in seconds', '<input class="input" type="number" inputmode="numeric" id="event-point" min="' + POINT.least + '" max="' + POINT.most + '" value="' + (now.point || '') + '"><span class="quiet">Optional. In season, your intervals are built from it.</span>') : '') +
    (id === 'new' ? '' : '<div><button type="button" class="link" id="event-delete">Delete event</button></div>') + '</div>' +
    '<div class="dock"><button type="button" class="button main" id="event-save"></button></div>';
}
// What follows from the answers, drawn again with each of them. The fields above it stay, so nobody loses the keyboard.
function aroundHtml(id, { begun, over, healing, least }){
  const { now } = eventDraft, range = taperChoices(), dated = hasDates(now), clash = dated && !over && events.find(ev=>ev.id !== id && ev.start <= now.end && ev.end >= now.start);
  const problem = now.main && dated && !begun ? mainEventProblem({ id, start: now.start, end: now.end }) : '', saved = eventById(id);
  const choice = (main, name, says) => '<button type="button" class="choice" id="event-' + (main ? 'main' : 'normal') + '" data-main="' + main + '" aria-pressed="' + (now.main === main) + '"><span><b>' + name + '</b><span class="quiet">' + says + '</span></span></button>';
  const rests = !begun && now.rest < 2 ? '<p class="quiet">There are no lifts in the two days before an event, whatever you pick.</p>' : '';
  const past = dated && !begun && now.start <= todayStr ? (now.end < todayStr ? 'These dates are over. Once saved, they can\'t be changed.' : 'It has begun on these dates. Once saved, its first day can\'t be changed.') : '';
  return (past ? '<div data-part="past">' + remark(past) + '</div>' : '') + (clash ? '<div data-part="clash">' + remark('This overlaps ' + esc(clash.name) + '.') + '</div>' : '') +
    (begun ? '' : '<section data-part="matters"><h3 class="heading" id="event-matters">How much does it matter?</h3><div class="choices stack" role="group" aria-labelledby="event-matters">' +
      choice(false, 'Normal event', 'You rest up for ' + (!now.main && now.rest > FULL_TAPER_DAYS ? '' : 'up to ') + daysWord(now.main ? FULL_TAPER_DAYS : Math.max(now.rest, FULL_TAPER_DAYS)) + ' before it.') + choice(true, 'Main event', 'You rest up for ' + daysWord(now.main ? now.rest : usualTaper()) + ' before it.') + '</div>' +
      '<p class="quiet">Pick two main events a season at most, five weeks apart. In a series, only the last one.</p></section>') +
    (problem ? '<div data-part="problem">' + remark(esc(problem)) + '</div>' : '') +
    (dated && !(over && !healing) ? '<section data-part="around"><h3 class="heading">What the plan does</h3><ol class="stops week around">' + planAround(now, begun).map(([mark, name, from, to, says, does])=>
      '<li class="stop"><div class="line"><span class="node">' + icon(mark, 's') + '</span><div class="line-name"><span class="quiet">' + spanOf(from, to) + '</span><b>' + esc(name) + '</b><span class="says">' + [says, does].filter(Boolean).join(' ') + '</span></div></div></li>').join('') + '</ol></section>' : '') +
    (saved && !begun && dated && hasRested(saved) && restsFrom(now) > restsFrom(eventDraft.was) ? '<div data-part="moved">' + remark('You have already rested for it. With this change, some of those days count as ordinary days, so they can turn into missed ones.') + '</div>' : '') +
    (over && !healing ? '' : '<div data-part="days"><div class="pair">' + (begun ? '' : field('event-rest', 'Days to rest up', '<select class="input" id="event-rest">' + (now.main ? daysMenu(range.least, range.most, now.rest) : daysMenu(0, FULL_TAPER_DAYS, now.rest)) + '</select>')) +
      field('event-recovery', 'Days to recover', '<select class="input" id="event-recovery">' + daysMenu(least, MOST_RECOVERY, now.recovery) + '</select>') + '</div>' + rests + '</div>');
}
let drawnForm = '';   // which fields are there: another event, or the same one once it has begun, needs others
function paintAround(open){
  const el = $('#panel-event'), play = watch(el), { id, now } = eventDraft, put = (key, value) => { const x = $('#event-' + key, el); if(x && x !== document.activeElement && x.value !== value) x.value = value; };
  // What another device changed. The field that is being typed in is the player's.
  ['name', 'type', 'start', 'end'].forEach(k=>put(k, now[k]));
  const at = document.activeElement && document.activeElement.id;
  $('#event-around', el).innerHTML = aroundHtml(id, open);
  $$('[data-main]', el).forEach(b=>{ b.onclick = ()=>answer({ main: b.dataset.main === 'true' }); });
  ['rest', 'recovery'].forEach(k=>{ const menu = $('#event-' + k, el); if(menu) menu.onchange = ()=>answer({ [k]: Number(menu.value) }); });
  $('#event-save', el).textContent = id === 'new' ? 'Add event' : touched().length ? 'Save changes' : 'Done';
  play();
  if(at === 'event-rest' || at === 'event-recovery') $('#' + at, el).focus({ preventScroll: true });
}
export function renderEvent(){
  const id = eventOnPage(), saved = eventById(id);
  if(!id || saving) return;
  if(!canOpenEvent(id)){
    toast((eventDraft && eventDraft.id === id && eventDraft.was.name ? eventDraft.was.name : 'This event') + ' was deleted.', 'warn');
    eventDraft = null;
    goBack();
    return;
  }
  followEvent(id);
  eventDraft.told = false;
  const el = $('#panel-event'), open = openAnswers(saved), form = [id, open.begun, open.over].join();
  if(drawnForm !== form || !$('#event-around', el)){
    drawnForm = form;
    el.innerHTML = formHtml(id, open);
    const on = (key, event, read) => { const x = $('#event-' + key, el); if(x) x[event] = ()=>answer(read(x)); };
    on('name', 'oninput', x=>({ name: x.value }));
    on('type', 'onchange', x=>({ type: x.value }));
    ['start', 'end'].forEach(k=>{
      const x = $('#event-' + k, el);
      if(!x) return;
      // On a keyboard each digit is a change: the year 2026 begins as 0002.
      x.onchange = ()=>{ if(x.value >= '2000') answer({ [k]: x.value }); };
      x.onblur = ()=>dateDone(k);
    });
    on('point', 'onchange', x=>{
      const typed = parseInt(x.value, 10), point = typed ? between(typed, POINT.least, POINT.most) : null;
      if(typed && typed !== point){ x.value = point; toast('Changed to ' + point + ' seconds. It can be ' + POINT.least + ' to ' + POINT.most + '.', 'warn'); }
      return { point };
    });
    const gone = $('#event-delete', el);
    if(gone) gone.onclick = ()=>deleteEvent(id);
    $('#event-save', el).onclick = ()=>{ ['start', 'end'].forEach(dateDone); return saveEvent(); };
  }
  paintAround(open);
}
// One answer, and what follows from it. An event that moves keeps its length, and a new one starts as a single day.
export function answerNext(a, change, was){
  const next = { ...a, ...change };
  if('start' in change && isDate(change.start)) next.end = isDate(a.start) && isDate(a.end) && a.end >= a.start ? addDays(change.start, daysBetween(a.start, a.end)) : a.end >= change.start ? a.end : change.start;
  if('main' in change && change.main !== a.main) next.rest = change.main === was.main ? was.rest : change.main ? usualTaper() : FULL_TAPER_DAYS;
  return next;
}
function answer(change){
  if(!eventDraft) return;
  eventDraft.now = answerNext(eventDraft.now, change, eventDraft.was);
  if('name' in change) $('#event-save').textContent = eventDraft.id === 'new' ? 'Add event' : touched().length ? 'Save changes' : 'Done';
  else paintAround(openAnswers(eventById(eventDraft.id)));
}
// The player has left a date's field, or saves.
function dateDone(key){
  const x = $('#event-' + key, $('#panel-event')), id = eventOnPage();
  if(!x || !eventDraft || eventDraft.id !== id) return;
  let date = x.value < '0100' && x.value ? '20' + x.value.slice(2) : x.value < '2000' ? '' : x.value;   // 26 is 2026
  // An event under way ends today at the earliest: the days that were played stay played.
  if(key === 'end' && date && date < todayStr && openAnswers(eventById(id)).begun){ date = todayStr; toast('It can end today at the earliest, because it has begun.', 'warn'); }
  if(x.value !== date) x.value = date;
  if(date !== eventDraft.now[key]) answer({ [key]: date });
}
