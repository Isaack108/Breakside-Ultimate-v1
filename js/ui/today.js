// The Today view: one day's workout and check-in.
import { estMinutes, TRAINABLE } from '../data.js';
import { addDays, esc, formatShort, isDate, mondayOf, parseISODate } from '../util.js';
import { storageAPI } from '../storage/local.js';
import {
  activities, checklistCache, clearReadiness, daySubstitutions, DEFAULT_READINESS, freezeDay, isDayLocked,
  readinessCache, saveDayChecklist, todayStr
} from '../storage/state.js';
import { practiceAdvice } from '../engine/check-in.js';
import { tookHardNote } from '../engine/hard-days.js';
import { limitsActive } from '../engine/limits.js';
import { changesDay, hasUpperSpot, lowWeeksNote } from '../engine/readiness.js';
import { tookThrowsNote } from '../engine/throwing.js';
import { returnNotes } from '../engine/time-away.js';
import { readinessEffectText } from '../engine/volume.js';
import { annotateRows, loadWeekData } from '../engine/week.js';
import { $, toast } from './dom.js';
import { limitsBannerHtml } from './limits.js';
import { updateTabBadge } from './panels.js';
import { adviceHtml, answerText, readinessFormHtml, readinessState, saveCheckIn, wireReadinessForm } from './readiness.js';
import { barbellsCardHtml, wireBarbells } from './lifting.js';
import { stepperHtml, wireSteppers } from './steppers.js';
import { openTests, testDayHtml } from './tests.js';
import { postSeasonCardHtml, seasonCardHtml, wirePostSeason, wireSeasonCard } from './season.js';
import { timeAwayCardHtml, timeAwayLinkHtml, wireTimeAway } from './time-away.js';
import { renderSubstituteModal } from './substitute.js';
import { dayViewDate, setDayViewDate, setOpenLoadSlotKey, setOpenSubstituteDate, setOpenSwapSlotKey } from './view.js';
import {
  dayChipsHtml, dayNoteText, daySummaryText, exerciseCount, exerciseRowsHtml, toggleDayLock, toggleDayOff,
  wireExerciseRows
} from './workout-rows.js';
import { stravaConnected } from '../strava.js';

// ---------- render: Today (single-day) view ----------
// Unsaved check-in edits survive re-renders (including ones triggered by sync).
export let dayForm = { date:null, state:null, dirty:false, editing:false };

function readinessSummaryHtml(stored){
  const r = readinessState(stored);
  const cell = (k, v) => '<div class="hp-kv"><div class="k">' + k + '</div><div class="v">' + (v == null ? '—' : esc(v)) + '</div></div>';
  const optional = (k, v, unit) => v == null ? '' : cell(k, v + unit);
  return '<div class="hp-kv-grid">' +
      cell('Feel', answerText('feel', r.feel)) + cell('Soreness', answerText('freshness', r.freshness)) +
      optional('Where', answerText('soreWhere', r.soreWhere), '') + optional('Pain or illness', answerText('cause', r.cause), '') +
      optional('Watch score', r.watchScore, '') + optional('Sleep', r.sleep, ' h') + optional('HRV', r.hrv, ' ms') +
      optional('Resting HR', r.restingHr, ' bpm') + optional('Stress', r.avgStress, '') +
    '</div>' +
    (r.note ? '<div class="hp-day-note" style="margin-top:10px; padding:0; font-style:normal; color:var(--ink); white-space:pre-wrap;">' + esc(r.note) + '</div>' : '');
}

function goDay(dateStr){
  if(dayForm.dirty && !confirm('Discard your unsaved check-in changes?')) return;
  dayForm = { date:null, state:null, dirty:false, editing:false };
  setDayViewDate(dateStr);
  setOpenSwapSlotKey(null); setOpenLoadSlotKey(null);
  renderDay();
}

// Session effort is logged after training, apart from the morning check-in,
// so logging it never marks the check-in as done.
async function saveSessionEffort(dateStr, rpe){
  const cur = readinessCache[dateStr] || Object.assign({}, DEFAULT_READINESS);
  readinessCache[dateStr] = Object.assign({}, cur, { sessionRpe: rpe });
  if(dayForm.date === dateStr && dayForm.state) dayForm.state.sessionRpe = rpe;
  await storageAPI.set('readiness:' + dateStr, JSON.stringify(readinessCache[dateStr]));
}

// The Today tab leads with the workout, the thing you open it for mid-session.
// The check-in sits below it, open until today's is logged. It must stay below: when a
// ten-field form came first, it pushed the exercises two and a half screens down.
export async function renderDay(){
  const el = $('#panel-day');
  const dateStr = dayViewDate;
  const data = await loadWeekData(mondayOf(dateStr));
  const d = data.week.days.find(x=>x.dateStr === dateStr);
  const rows = data.rowsByDate[dateStr] || [];
  const tally = annotateRows(d, rows);
  const isToday = dateStr === todayStr, isFuture = dateStr > todayStr;
  const stored = readinessCache[dateStr] || DEFAULT_READINESS;
  if(dayForm.date !== dateStr) dayForm = { date:dateStr, state:readinessState(stored), dirty:false, editing:false };
  else if(!dayForm.dirty) dayForm.state = readinessState(stored);
  const showForm = !isFuture && (dayForm.editing || dayForm.dirty || (isToday && !stored.logged));

  const tmr = addDays(dateStr, 1);
  const tData = mondayOf(tmr) === data.dates[0] ? data : await loadWeekData(mondayOf(tmr));
  const td = tData.week.days.find(x=>x.dateStr === tmr);

  const pct = tally.total ? Math.round(100 * tally.done / tally.total) : 0;
  const note = dayNoteText(d);
  const isLocked = isDayLocked(dateStr);
  const hasSub = daySubstitutions[dateStr] !== undefined;
  const dayActs = activities.filter(a=>a.date === dateStr);
  const dp = parseISODate(dateStr);
  const rel = isToday ? 'Today' : dateStr === addDays(todayStr, -1) ? 'Yesterday' : dateStr === addDays(todayStr, 1) ? 'Tomorrow' : '';
  const mins = !d.status.isOff && d.cls !== 'blocked' && tally.total ? estMinutes(rows) : 0;
  const planTitle = d.status.isOff ? 'Day off' : d.isRest ? 'Rest day' : tally.total ? 'Plan · ' + exerciseCount(tally.total) + (mins ? ' · ~' + mins + ' min' : '') : 'Recovery day';
  const hasTraining = rows.some(r=>TRAINABLE.indexOf(r.color) >= 0);
  const effort = { sessionRpe: stored.sessionRpe == null ? null : stored.sessionRpe };
  const askEffort = !isFuture && (hasTraining || d.cls === 'blocked' || d.cls === 'semi' || effort.sessionRpe != null);

  let feelHtml;
  if(isFuture){
    feelHtml = '<div class="hp-sub" style="margin-top:0">Check-in opens on the day. The plan above can still shift as the week fills in.</div>';
  } else if(showForm){
    feelHtml = '<div id="hp-dv-form">' + readinessFormHtml(dayForm.state) + '</div>' +
      '<div class="hp-dv-actions"><button class="hp-btn primary" id="hp-dv-save">Save check-in</button>' +
        (dayForm.editing ? '<button class="hp-btn" id="hp-dv-cancel">Cancel</button>' : '') +
        (stored.logged ? '<button class="hp-btn danger" id="hp-dv-clear">Clear log</button>' : '') +
      '</div>';
  } else if(stored.logged){
    feelHtml = readinessSummaryHtml(stored) +
      '<div class="hp-sub">' + (changesDay(d) || hasUpperSpot(d)
        ? '<b style="color:' + d.readinessScale.color + '">This is ' + readinessEffectText(d.readinessScale) + '.</b> ' + esc(d.readinessScale.note)
        : (d.back ? '' : 'Full session. ') + esc(d.readinessScale.note)) + '</div>' + (isToday ? adviceHtml(stored) : '');
  } else {
    feelHtml = '<div class="hp-sub" style="margin-top:0">No check-in was logged for this day.</div>' +
      '<div class="hp-dv-actions"><button class="hp-btn primary" id="hp-dv-log">Log check-in</button></div>';
  }

  el.innerHTML =
    '<div class="hp-dv-nav">' +
      '<button class="hp-week-nav-btn" id="hp-dv-prev" aria-label="Previous day">‹ Prev</button>' +
      '<div class="hp-dv-title"><div class="big">' + dp.toLocaleDateString(undefined,{weekday:'long'}) + '</div>' +
        '<div class="small">' + dp.toLocaleDateString(undefined,{month:'long', day:'numeric', year:'numeric'}) + (rel ? ' · <b>' + rel + '</b>' : '') + '</div></div>' +
      '<button class="hp-week-nav-btn" id="hp-dv-next" aria-label="Next day">Next ›</button>' +
    '</div>' +
    '<div class="hp-dv-sub">' +
      (isToday ? '' : '<button class="hp-preset-btn" id="hp-dv-today">Back to today</button>') +
      '<input type="date" id="hp-dv-pick" value="' + dateStr + '" aria-label="Jump to a date">' +
    '</div>' +
    (isToday ? timeAwayCardHtml() + testDayHtml(d) + barbellsCardHtml(d) + postSeasonCardHtml() + seasonCardHtml() : '') +
    (dateStr >= todayStr ? limitsBannerHtml() : '') +
    (dateStr >= todayStr && data.week.lowWeeks ? '<div class="hp-warning-banner">' + lowWeeksNote(data.week.lowWeeks) + '</div>' : '') +

    '<div class="hp-ref-card">' +
      '<div class="hp-card-head"><h3>' + planTitle + '</h3>' +
        '<div class="hp-status-btns">' +
          '<button class="hp-status-btn' + (hasSub?' substituted':'') + '" data-role="substitute-day" title="Substitute this day (no gym, no field)" aria-label="Substitute this day">&#8646;</button>' +
          '<button class="hp-status-btn' + (isLocked?' locked':'') + '" data-role="lock-day" title="Lock this day so it will not recalculate" aria-label="' + (isLocked ? 'Unlock this day' : 'Lock this day') + '">' + (isLocked?'🔒':'🔓') + '</button>' +
          '<button class="hp-status-btn' + (d.status.isOff?' on-off':'') + '" data-role="mark-off" title="Mark day off" aria-label="' + (d.status.isOff ? 'Unmark day off' : 'Mark day off') + '">✕</button>' +
        '</div></div>' +
      '<div class="hp-day-chips">' + dayChipsHtml(d) + '</div>' +
      (note ? '<div class="hp-day-note" style="padding:10px 0 0">' + esc(note) + '</div>' : '') +
      (isToday && !stored.logged && hasTraining ? '<button class="hp-link-btn" id="hp-dv-log-top">Log today\'s check-in ›</button>' : '') +
      (limitsActive() ? '' : '<button class="hp-link-btn" style="display:block" data-open-limits>Injured or sore? Set limits ›</button>') +
      (isToday ? timeAwayLinkHtml() : '') +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<div class="hp-card-head"><h3>Workout</h3>' +
        (tally.total ? '<div class="hp-day-pct" style="font-size:13px">' + tally.done + '/' + tally.total + ' · ' + pct + '%</div>' : '') + '</div>' +
      (tally.total ? '<div class="hp-bar" style="margin-top:0"><div class="hp-bar-fill" style="width:' + pct + '%"></div></div>' : '') +
      (changesDay(d) || hasUpperSpot(d) ? '<div class="hp-day-note" style="color:' + d.readinessScale.color + '">' + (d.readinessScale.source === 'back' ? 'Eased, so you get ' : 'Adjusted for ' + (isToday ? 'today\'s' : 'this day\'s') + ' check-in: ') +
        readinessEffectText(d.readinessScale) + '.</div>' : '') +
      (isToday ? '' : returnNotes(d.back).map(n=>'<div class="hp-day-note">' + esc(n) + '</div>').join('')) +
      (practiceAdvice(d) ? '<div class="hp-day-note"><b>' + practiceAdvice(d) + '</b></div>' : '') +
      (tookHardNote(d) ? '<div class="hp-day-note">' + tookHardNote(d) + '</div>' : '') +
        (tookThrowsNote(d) ? '<div class="hp-day-note">' + tookThrowsNote(d) + '</div>' : '') +
      '<div id="hp-dv-rows">' + exerciseRowsHtml(d, rows) + '</div>' +
      (tally.total && tally.done < tally.total && !isFuture ? '<div class="hp-dv-actions"><button class="hp-btn" id="hp-dv-all">Mark all done</button></div>' : '') +
      (askEffort ? '<div class="hp-field" id="hp-dv-effort" style="margin:16px 0 0"><label>Session effort — how hard the whole session felt' +
        (d.cls === 'blocked' || d.cls === 'semi' ? ', game or practice included' : '') + '</label>' +
        stepperHtml('sessionRpe', effort.sessionRpe, {step:0.5, min:1, max:10, digits:1, def:7, sub:'RPE 1-10', nullable:true}) + '</div>' : '') +
    '</div>' +

    '<div class="hp-ref-card" id="hp-dv-feel">' +
      '<div class="hp-card-head"><h3>Check-in</h3>' +
        (stored.logged && !showForm && !isFuture ? '<button class="hp-btn" id="hp-dv-edit">Edit</button>'
          : (dayForm.dirty ? '<span class="hp-unsaved">Unsaved changes</span>' : '')) + '</div>' +
      feelHtml +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Activity</h3>' +
      (dayActs.length
        ? '<table class="hp-mini-table"><tr><th>Activity</th><th>Min</th><th>HR</th><th>kcal</th><th>Effort</th></tr>' +
          dayActs.map(a=>'<tr><td>' + esc(a.type) + (a.name ? '<div style="color:var(--ink-dim); font-size:11px">' + esc(a.name) + '</div>' : '') +
            '</td><td class="mono">' + esc(a.min ?? '—') + '</td><td class="mono">' + esc(a.hr ?? '—') + '</td><td class="mono">' + esc(a.kcal ?? '—') +
            '</td><td class="mono">' + esc(a.suffer ?? '—') + '</td></tr>').join('') + '</table>'
        : '<div class="hp-sub" style="margin-top:0">No Strava or hand-logged activity on this day.' +
            (stravaConnected() ? '' : ' Connect Strava or log one by hand in the Athlete tab.') + '</div>') +
    '</div>' +

    (td ? '<div class="hp-legend" style="text-align:center">Up next — <b>' + formatShort(tmr) + '</b>: ' + esc(daySummaryText(td)) + '</div>' : '');

  $('#hp-dv-prev', el).onclick = ()=> goDay(addDays(dateStr, -1));
  $('#hp-dv-next', el).onclick = ()=> goDay(addDays(dateStr, 1));
  const todayBtn = $('#hp-dv-today', el);
  if(todayBtn) todayBtn.onclick = ()=> goDay(todayStr);
  $('#hp-dv-pick', el).onchange = (e)=>{ if(isDate(e.target.value)) goDay(e.target.value); };

  if(isToday){
    wireTimeAway(el, renderDay);
    wireBarbells(el);
    wireSeasonCard(el);
    wirePostSeason(el, renderDay);
    const testBtn = $('#hp-dv-tests', el);
    if(testBtn) testBtn.onclick = openTests;
  }
  $('[data-role="mark-off"]', el).onclick = async ()=>{ await toggleDayOff(dateStr); renderDay(); };
  $('[data-role="lock-day"]', el).onclick = async ()=>{ await toggleDayLock(d, rows); renderDay(); };
  $('[data-role="substitute-day"]', el).onclick = ()=>{ setOpenSubstituteDate(dateStr); renderSubstituteModal(d); };

  const openForm = async ()=>{
    if(!showForm){ dayForm.editing = true; await renderDay(); }
    const card = $('#hp-dv-feel', el);
    if(card){ try { card.scrollIntoView({behavior:'smooth', block:'start'}); } catch(e){ card.scrollIntoView(); } }
  };
  ['#hp-dv-log', '#hp-dv-log-top', '#hp-dv-edit'].forEach(id=>{ const b = $(id, el); if(b) b.onclick = openForm; });
  if(showForm){
    wireReadinessForm($('#hp-dv-form', el), dayForm.state, ()=>{
      if(dayForm.dirty) return;
      dayForm.dirty = true;
      const head = $('#hp-dv-feel .hp-card-head', el);
      if(head && !head.querySelector('.hp-unsaved')) head.insertAdjacentHTML('beforeend', '<span class="hp-unsaved">Unsaved changes</span>');
    });
    $('#hp-dv-save', el).onclick = async ()=>{
      await saveCheckIn(dateStr, dayForm.state, async ()=>{ dayForm.dirty = false; dayForm.editing = false; await renderDay(); });
    };
    const cancelBtn = $('#hp-dv-cancel', el);
    if(cancelBtn) cancelBtn.onclick = ()=>{ dayForm.dirty = false; dayForm.editing = false; renderDay(); };
    const clearBtn = $('#hp-dv-clear', el);
    if(clearBtn) clearBtn.onclick = async ()=>{
      if(!confirm('Clear this day\'s check-in?')) return;
      await clearReadiness(dateStr);
      dayForm = { date:null, state:null, dirty:false, editing:false };
      await renderDay();
    };
  }
  const effortEl = $('#hp-dv-effort', el);
  if(effortEl) wireSteppers(effortEl, effort, async ()=>{ await saveSessionEffort(dateStr, effort.sessionRpe); });

  wireExerciseRows($('#hp-dv-rows', el), d, rows, renderDay);
  const allBtn = $('#hp-dv-all', el);
  if(allBtn) allBtn.onclick = async ()=>{
    await freezeDay(d, rows, 'started');
    const set = checklistCache[dateStr] || (checklistCache[dateStr] = new Set());
    rows.forEach(r=> set.add(r.slotKey));
    await saveDayChecklist(dateStr);
    toast('Nice work — day complete.', 'success');
    renderDay();
  };
  updateTabBadge();
}
