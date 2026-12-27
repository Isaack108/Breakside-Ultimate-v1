// Tryouts and tournaments: the list and the form that adds one.
import { addDays, daysBetween, esc, formatShort, isDate } from '../util.js';
import { FULL_TAPER_DAYS, isMainEvent, taperLength, usualTaper } from '../engine/calendar.js';
import { mainEventProblem, taperChoices } from '../engine/taper.js';
import { events, saveEvents, saveSettings, setEvents, settings, todayStr } from '../storage/state.js';
import { renderAthlete } from './athlete.js';
import { renderCalendar } from './calendar.js';
import { $, $$, choose, toast } from './dom.js';
import { caution, icon } from './icons.js';
import { watch } from './motion.js';
import { renderDays } from './week.js';

// ---------- render: events manager ----------
const redraw = ()=>{ renderEvents(); renderCalendar(); renderDays(); renderAthlete(); };
// Two devices can each add a main event while offline, so a card can have a problem too.
function eventCard(ev){
  const main = isMainEvent(ev), days = taperLength(ev), problem = main ? mainEventProblem(ev) : '';
  const recEnd = ev.recoveryDays ? addDays(ev.end, ev.recoveryDays) : ev.end;
  return '<div class="hp-event-card" data-part="' + esc(ev.id) + '">' +
    '<div class="hp-event-info">' +
      '<div class="hp-event-type-tag">' + icon('trophy', 's') + esc(ev.type) + '</div>' +
      '<div class="hp-event-name">' + esc(ev.name) + (main ? ' <span class="hp-adv-badge">Main</span>' : '') + '</div>' +
      '<div class="hp-event-dates">' + formatShort(ev.start) + (ev.start!==ev.end ? ' – '+formatShort(ev.end) : '') +
        (days ? ' · taper from ' + formatShort(addDays(ev.start, -days)) : '') + (ev.recoveryDays ? ' · recovery to ' + formatShort(recEnd) : '') +
        (ev.pointLength ? ' · avg point ' + ev.pointLength + 's' : '') + '</div>' +
      (problem ? caution(esc(problem)) : '') +
      (ev.start > todayStr ? '<button class="hp-link-btn" data-main-event="' + esc(ev.id) + '">' + (main ? 'Make it a normal event' : 'Make it a main event') + '</button>' : '') +
    '</div>' +
    '<button class="hp-event-delete" data-id="' + esc(ev.id) + '" title="Delete event" aria-label="Delete ' + esc(ev.name) + '">' + icon('x') + '</button>' +
  '</div>';
}
async function switchMain(id){
  const ev = events.find(e=>e.id === id);
  if(!ev) return;
  const problem = isMainEvent(ev) ? '' : mainEventProblem(ev);
  if(problem){ toast(problem, 'warn'); return; }
  const next = Object.assign({}, ev, { main: !isMainEvent(ev) });
  delete next.taperDays;
  // The last three days are the same for every event, and are what the version before this one shows.
  if(next.main) next.prepDays = Math.max(next.prepDays || 0, FULL_TAPER_DAYS);
  setEvents(events.map(e=>e.id === id ? next : e));
  await saveEvents();
  toast(next.main ? next.name + ' has a ' + taperLength(next) + '-day taper now.' : next.name + ' is a normal event now.', 'success');
  redraw();
}

export function renderEvents(){
  const listEl = $('#hp-events-list'), play = watch(listEl);
  if(!events.length){
    listEl.innerHTML = '<div class="hp-sub">No tryouts or tournaments scheduled yet.</div>';
  } else {
    const sorted = events.slice().sort((a,b)=> a.start.localeCompare(b.start));
    listEl.innerHTML = sorted.map(eventCard).join('');
    $$('[data-main-event]', listEl).forEach(btn=>{ btn.onclick = ()=> switchMain(btn.dataset.mainEvent); });
    $$('.hp-event-delete', listEl).forEach(btn=>{
      btn.onclick = async ()=>{
        // One tap used to delete a tournament and its taper/recovery windows.
        const ev = events.find(e=>e.id === btn.dataset.id);
        const ok = await choose('Delete ' + (ev ? ev.name : 'this event') + '?',
          'Its taper and recovery days go back to your normal schedule. This cannot be undone.',
          [{label:'Delete', value:true, cls:'cancel'}, {label:'Keep it', value:false, cls:'save'}]);
        if(!ok) return;
        setEvents(events.filter(e=>e.id !== btn.dataset.id));
        await saveEvents();
        redraw();
      };
    });
  }
  play();
  renderEventForm();
}

function renderEventForm(){
  const el = $('#hp-event-form');
  el.innerHTML =
    '<div class="hp-event-form-row"><label for="hp-ev-name">Event Name</label>' +
      '<input type="text" id="hp-ev-name" placeholder="e.g. Fall Tryouts"></div>' +
    '<div class="hp-event-form-grid">' +
      '<div class="hp-event-form-row"><label for="hp-ev-type">Type</label><select id="hp-ev-type">' +
        '<option>Tryout</option><option>Tournament</option><option>Camp</option><option>Other</option></select></div>' +
      '<div class="hp-event-form-row"><label for="hp-ev-point">Avg point length (s, optional)</label>' +
        '<input type="number" id="hp-ev-point" min="15" max="180" placeholder="e.g. 45"></div>' +
      '<div class="hp-event-form-row"><label for="hp-ev-start">Start Date</label><input type="date" id="hp-ev-start"></div>' +
      '<div class="hp-event-form-row"><label for="hp-ev-end">End Date</label><input type="date" id="hp-ev-end"></div>' +
      '<div class="hp-event-form-row"><label for="hp-ev-main">How much it matters</label><select id="hp-ev-main">' +
        '<option value="">Normal event</option><option value="main">Main event</option></select></div>' +
      '<div class="hp-event-form-row"><label for="hp-ev-prep">Taper Days Before</label><input type="number" id="hp-ev-prep" min="0" max="' + FULL_TAPER_DAYS + '" value="' + FULL_TAPER_DAYS + '"></div>' +
      '<div class="hp-event-form-row"><label for="hp-ev-recovery">Recovery Days After</label><input type="number" id="hp-ev-recovery" min="0" max="14" value="2"></div>' +
    '</div>' +
    '<div class="hp-swap-hint" style="margin:0 0 12px">A main event gets a longer taper: about half the sets, then short sprints and rest. ' +
      'Two a season at most, five weeks apart. In a series, pick only the last one.</div>' +
    '<button class="hp-event-add-btn" id="hp-ev-add">+ Add Event</button>';
  const mainEl = $('#hp-ev-main'), prepEl = $('#hp-ev-prep'), range = taperChoices();
  mainEl.onchange = ()=>{
    prepEl.min = mainEl.value ? range.least : 0;
    prepEl.max = mainEl.value ? range.most : FULL_TAPER_DAYS;
    prepEl.value = mainEl.value ? usualTaper() : FULL_TAPER_DAYS;
  };
  $('#hp-ev-add').onclick = async ()=>{
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const name = $('#hp-ev-name').value.trim().slice(0, 80);
    const type = $('#hp-ev-type').value;
    const start = $('#hp-ev-start').value;
    const end = $('#hp-ev-end').value || start;
    const main = !!mainEl.value, typed = parseInt(prepEl.value,10);
    const taperDays = main ? clamp(typed || usualTaper(), range.least, range.most) : clamp(typed || 0, 0, FULL_TAPER_DAYS);
    const recoveryDays = clamp(parseInt($('#hp-ev-recovery').value,10) || 0, 0, 14);
    const rawPoint = parseInt($('#hp-ev-point').value,10);
    const pointLength = rawPoint ? clamp(rawPoint, 15, 180) : null;
    if(!name || !isDate(start)){ toast('Enter at least a name and a start date.', 'warn'); return; }
    if(!isDate(end) || end < start){ toast('The end date must be on or after the start date.', 'warn'); return; }
    if(daysBetween(start, end) > 21){ toast('That event is longer than three weeks — check the dates.', 'warn'); return; }
    if(rawPoint && rawPoint !== pointLength) toast('Point length adjusted to ' + pointLength + 's (allowed range 15–180s).', 'warn');
    const clash = events.find(ev => ev.start <= end && ev.end >= start);
    if(clash) toast('Heads up: this overlaps ' + clash.name + '.', 'warn');
    // A main event keeps its own length only if it isn't the usual one, which follows the player's stage.
    const ev = { id: 'ev_' + Date.now(), name, type, start, end, prepDays: main ? FULL_TAPER_DAYS : taperDays, recoveryDays, pointLength };
    if(main) Object.assign(ev, { main: true }, taperDays === usualTaper() ? {} : { taperDays });
    const problem = main ? mainEventProblem(ev) : '';
    if(problem){ toast(problem, 'warn'); return; }
    events.push(ev);
    await saveEvents();
    // A logged point length from a real event is what the advanced
    // in-season intervals are built from, rather than a generic one.
    if(pointLength){ settings.avgPointLength = pointLength; await saveSettings(); }
    toast('Added ' + name + '.', 'success');
    redraw();
  };
}
