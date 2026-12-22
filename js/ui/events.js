// Tryouts and tournaments: the list and the form that adds one.
import { addDays, daysBetween, esc, formatShort, isDate } from '../util.js';
import { events, saveEvents, saveSettings, setEvents, settings } from '../storage/state.js';
import { renderAthlete } from './athlete.js';
import { renderCalendar } from './calendar.js';
import { $, $$, choose, toast } from './dom.js';
import { renderDays } from './week.js';

// ---------- render: events manager ----------
export function renderEvents(){
  const listEl = $('#hp-events-list');
  if(!events.length){
    listEl.innerHTML = '<div style="color:var(--ink-dim); font-size:13px; padding:8px 0;">No tryouts or tournaments scheduled yet.</div>';
  } else {
    const sorted = events.slice().sort((a,b)=> a.start.localeCompare(b.start));
    listEl.innerHTML = sorted.map(ev=>{
      const taperStart = ev.prepDays ? addDays(ev.start, -ev.prepDays) : ev.start;
      const recEnd = ev.recoveryDays ? addDays(ev.end, ev.recoveryDays) : ev.end;
      return '<div class="hp-event-card">' +
        '<div class="hp-event-type-tag">' + esc(ev.type) + '</div>' +
        '<div class="hp-event-info">' +
          '<div class="hp-event-name">' + esc(ev.name) + '</div>' +
          '<div class="hp-event-dates">' + formatShort(ev.start) + (ev.start!==ev.end ? ' – '+formatShort(ev.end) : '') +
            ((ev.prepDays||ev.recoveryDays) ? ' · window ' + formatShort(taperStart) + ' – ' + formatShort(recEnd) : '') +
            (ev.pointLength ? ' · avg point ' + ev.pointLength + 's' : '') + '</div>' +
        '</div>' +
        '<button class="hp-event-delete" data-id="' + esc(ev.id) + '" title="Delete event" aria-label="Delete ' + esc(ev.name) + '">✕</button>' +
      '</div>';
    }).join('');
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
        renderEvents(); renderCalendar(); renderDays(); renderAthlete();
      };
    });
  }
  renderEventForm();
}

function renderEventForm(){
  const el = $('#hp-event-form');
  el.innerHTML =
    '<div class="hp-event-form-row"><label>Event Name</label>' +
      '<input type="text" id="hp-ev-name" placeholder="e.g. Fall Tryouts"></div>' +
    '<div class="hp-event-form-grid">' +
      '<div class="hp-event-form-row"><label>Type</label><select id="hp-ev-type">' +
        '<option>Tryout</option><option>Tournament</option><option>Camp</option><option>Other</option></select></div>' +
      '<div class="hp-event-form-row"><label>Avg point length (s, optional)</label>' +
        '<input type="number" id="hp-ev-point" min="15" max="180" placeholder="e.g. 45"></div>' +
      '<div class="hp-event-form-row"><label>Start Date</label><input type="date" id="hp-ev-start"></div>' +
      '<div class="hp-event-form-row"><label>End Date</label><input type="date" id="hp-ev-end"></div>' +
      '<div class="hp-event-form-row"><label>Taper Days Before</label><input type="number" id="hp-ev-prep" min="0" max="14" value="3"></div>' +
      '<div class="hp-event-form-row"><label>Recovery Days After</label><input type="number" id="hp-ev-recovery" min="0" max="14" value="2"></div>' +
    '</div>' +
    '<button class="hp-event-add-btn" id="hp-ev-add">+ Add Event</button>';
  $('#hp-ev-add').onclick = async ()=>{
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const name = $('#hp-ev-name').value.trim().slice(0, 80);
    const type = $('#hp-ev-type').value;
    const start = $('#hp-ev-start').value;
    const end = $('#hp-ev-end').value || start;
    const prepDays = clamp(parseInt($('#hp-ev-prep').value,10) || 0, 0, 14);
    const recoveryDays = clamp(parseInt($('#hp-ev-recovery').value,10) || 0, 0, 14);
    const rawPoint = parseInt($('#hp-ev-point').value,10);
    const pointLength = rawPoint ? clamp(rawPoint, 15, 180) : null;
    if(!name || !isDate(start)){ toast('Enter at least a name and a start date.', 'warn'); return; }
    if(!isDate(end) || end < start){ toast('The end date must be on or after the start date.', 'warn'); return; }
    if(daysBetween(start, end) > 21){ toast('That event is longer than three weeks — check the dates.', 'warn'); return; }
    if(rawPoint && rawPoint !== pointLength) toast('Point length adjusted to ' + pointLength + 's (allowed range 15–180s).', 'warn');
    const clash = events.find(ev => ev.start <= end && ev.end >= start);
    if(clash) toast('Heads up: this overlaps ' + clash.name + '.', 'warn');
    events.push({ id: 'ev_' + Date.now(), name, type, start, end, prepDays, recoveryDays, pointLength });
    await saveEvents();
    // A logged point length from a real event is what the advanced
    // game-simulated RSA work is built from, rather than a generic interval.
    if(pointLength){ settings.avgPointLength = pointLength; await saveSettings(); }
    toast('Added ' + name + '.', 'success');
    renderEvents(); renderCalendar(); renderDays(); renderAthlete();
  };
}
