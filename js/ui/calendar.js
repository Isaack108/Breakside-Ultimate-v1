// The month calendar and the editor for the day you tap.
import { esc, parseISODate, toISODate } from '../util.js';
import { loadDateStatus, loadDayPlan, todayStr } from '../storage/state.js';
import { getEffectiveStatus } from '../engine/calendar.js';
import { scoreOn } from '../engine/scoring.js';
import { $, $$ } from './dom.js';
import { dayStateHtml, wireDayStates } from './day-state.js';
import { showPanel } from './panels.js';
import { calMonthAnchor, setCalMonthAnchor, setDayViewDate } from './view.js';

let calSelectedDate = null;

// ---------- render: month calendar ----------
export async function renderCalendar(){
  const monthDate = parseISODate(calMonthAnchor);
  const year = monthDate.getFullYear(), month = monthDate.getMonth();
  $('#hp-cal-nav-label').textContent = monthDate.toLocaleDateString(undefined,{month:'long', year:'numeric'});

  const firstOfMonth = new Date(year, month, 1);
  const startOffset = (firstOfMonth.getDay()+6)%7;
  const daysInMonth = new Date(year, month+1, 0).getDate();
  const gridDates = [];
  for(let i=0;i<startOffset;i++) gridDates.push(null);
  for(let d=1; d<=daysInMonth; d++) gridDates.push(toISODate(new Date(year, month, d)));

  for(const dateStr of gridDates){ if(dateStr) await loadDateStatus(dateStr); }

  const dowLabels = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const gridEl = $('#hp-cal-grid');
  gridEl.innerHTML = dowLabels.map(l=>'<div class="hp-cal-dow">'+l+'</div>').join('')
    + gridDates.map(dateStr=>{
      if(!dateStr) return '<div class="hp-cal-cell empty"></div>';
      const status = getEffectiveStatus(dateStr);
      const isToday = dateStr === todayStr;
      const isSelected = dateStr === calSelectedDate;
      const dotHex = status.isOff ? null : (status.chipHex || null);
      const comp = scoreOn(dateStr);
      const label = parseISODate(dateStr).toLocaleDateString(undefined,{weekday:'long', month:'long', day:'numeric'}) +
        (status.isOff ? ', day off' : status.chipLabel ? ', ' + status.chipLabel : '');
      return '<div class="hp-cal-cell' + (isToday?' today':'') + (isSelected?' selected':'') + (status.isOff?' off':'') + '" data-date="' + dateStr + '"' +
        ' role="button" tabindex="0" aria-label="' + esc(label) + '"' + (isSelected ? ' aria-pressed="true"' : '') + '>' +
        parseISODate(dateStr).getDate() +
        (dotHex ? '<div class="hp-cal-dot" style="background:' + dotHex + '"></div>'
                : (status.isOff ? '<div class="hp-cal-dot" style="background:var(--ink-dim)"></div>' : '')) +
        (comp && comp.status === 'missed' ? '<div class="hp-cal-event-bar" style="background:var(--red)"></div>' : '') +
        (comp && (comp.status === 'complete' || comp.status === 'played') ? '<div class="hp-cal-event-bar" style="background:var(--green)"></div>' : '') +
        '</div>';
    }).join('');

  $$('.hp-cal-cell:not(.empty)', gridEl).forEach(cell=>{
    cell.onclick = ()=>{ calSelectedDate = cell.dataset.date; renderCalendar(); };
    cell.onkeydown = (e)=>{ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); cell.click(); } };
  });

  const editorEl = $('#hp-cal-day-editor');
  if(!calSelectedDate){
    editorEl.innerHTML = '';
  } else {
    await loadDayPlan(calSelectedDate);   // whether its workout is kept
    const status = getEffectiveStatus(calSelectedDate);
    // A taper or recovery day can still have a practice or game; only the event itself is fixed.
    const isEvent = status.source === 'event', inWindow = !isEvent && status.source !== 'manual';
    const comp = scoreOn(calSelectedDate);
    editorEl.innerHTML =
      '<div class="hp-cal-day-editor">' +
        '<div class="hp-cal-day-editor-title">' + parseISODate(calSelectedDate).toLocaleDateString(undefined,{weekday:'long', month:'long', day:'numeric'}) + '</div>' +
        dayStateHtml(calSelectedDate, true) +
        (isEvent ? '<div class="hp-cal-day-editor-note">' + esc(status.note) + ' Edit or delete the event below to change this.</div>' : '') +
        (inWindow ? '<div class="hp-cal-day-editor-note">' + esc(status.note) + ' You can still set a practice or game here. Edit or delete the event below to change the rest.</div>' : '') +
        (comp && comp.status !== 'none' ? '<div class="hp-cal-day-editor-note">Logged: ' + comp.d + ' of ' + comp.p + ' prescribed — ' + comp.status + '.</div>' : '') +
        '<button class="hp-link-btn" id="hp-cal-open-day">Open this day ›</button>' +
      '</div>';
    $('#hp-cal-open-day', editorEl).onclick = ()=>{ setDayViewDate(calSelectedDate); showPanel('day'); };
    wireDayStates(editorEl, renderCalendar);
  }
}
$('#hp-cal-prev').onclick = ()=>{ const d=parseISODate(calMonthAnchor); d.setMonth(d.getMonth()-1); setCalMonthAnchor(toISODate(d)); renderCalendar(); };
$('#hp-cal-next').onclick = ()=>{ const d=parseISODate(calMonthAnchor); d.setMonth(d.getMonth()+1); setCalMonthAnchor(toISODate(d)); renderCalendar(); };
