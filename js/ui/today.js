// The Today view: the day and the one next thing to do, its parts along the flight path, and the check-in.
import { estMinutes, TRAINABLE } from '../data.js';
import { addDays, esc, mondayOf, parseISODate } from '../util.js';
import { metaGet, metaSet, storageAPI } from '../storage/local.js';
import { activities, clearReadiness, DEFAULT_READINESS, readinessCache, todayStr } from '../storage/state.js';
import { practiceAdvice } from '../engine/check-in.js';
import { tookHardNote } from '../engine/hard-days.js';
import { limitsActive } from '../engine/limits.js';
import { changesDay, hasUpperSpot, lowWeeksNote } from '../engine/readiness.js';
import { tookThrowsNote } from '../engine/throwing.js';
import { returnNotes } from '../engine/time-away.js';
import { readinessEffectText } from '../engine/volume.js';
import { annotateRows, changeDay, loadWeekData, tickRows } from '../engine/week.js';
import { $, toast } from './dom.js';
import { answersSoFar, celebrate, dayEnd, dayEndHtml, kindOfDay, restComesFirst, tapped } from './day-end.js';
import { dayStateButton, openDayState } from './day-state.js';
import { dayLine, dayTitle } from './day-words.js';
import { buzz, feelTap } from './haptics.js';
import { banner, caution, icon } from './icons.js';
import { limitsBannerHtml } from './limits.js';
import { glideTo, watch } from './motion.js';
import { showTab, updateTabBadge } from './panels.js';
import { newVersionHtml, noticeSlotHtml, wireNotice } from './notices.js';
import { mainButtonHtml, nextStopHtml, partsListHtml, shownIf, wireMainButton, wirePartsList } from './parts-list.js';
import { adviceHtml, answerText, checkInWords, readinessFormHtml, readinessState, saveCheckIn, wireReadinessForm } from './readiness.js';
import { barbellsCardHtml, wireBarbells } from './lifting.js';
import { stepperHtml, wireSteppers } from './steppers.js';
import { openTests, testDayHtml } from './tests.js';
import { asksEasyWeek, postSeasonCardHtml, seasonCardHtml, wirePostSeason, wireSeasonCard } from './season.js';
import { timeAwayCardHtml, timeAwayLinkHtml, wireTimeAway } from './time-away.js';
import { isSwapped, openSubstitute } from './substitute.js';
import { changeOpen, closePanels, dayViewDate, setChangeOpen, setDayViewDate } from './view.js';
import { dayFactsHtml, dayKeptNote, saveTypedSet } from './workout-rows.js';

// ---------- render: Today (single-day) view ----------
// Unsaved check-in edits survive re-renders (including ones triggered by sync). `editing` is the form
// opened by hand, and `open` the answers.
const newForm = (date = null, state = null) => ({ date, state, dirty:false, editing:false, open:false });
export let dayForm = newForm();
let drawnDate = null;   // the day on screen, so that another one slides in from its side

function readinessSummaryHtml(stored){
  const r = readinessState(stored);
  const cell = (k, v) => v == null ? '' : '<div class="fact"><dt>' + k + '</dt><dd>' + esc(v) + '</dd></div>';
  const optional = (k, v, unit) => cell(k, v == null ? null : v + unit);
  return '<dl class="facts">' +
      cell('Feel', answerText('feel', r.feel)) + cell('Soreness', answerText('freshness', r.freshness)) +
      cell('Where', answerText('soreWhere', r.soreWhere)) + cell('Pain or illness', answerText('cause', r.cause)) +
      optional('Watch score', r.watchScore, '') + optional('Sleep', r.sleep, ' h') + optional('HRV', r.hrv, ' ms') +
      optional('Resting HR', r.restingHr, ' bpm') + optional('Stress', r.avgStress, '') +
    '</dl>' + (r.note ? '<p class="said">' + esc(r.note) + '</p>' : '');
}

const mayLeave = () => !dayForm.dirty || confirm('Discard your unsaved check-in changes?');
function leaveTo(dateStr){
  dayForm = newForm();
  setDayViewDate(dateStr);
  closePanels();
}
// A tap on the Today tab: from another day, it goes back to today.
export function backToToday(){ if(dayViewDate !== todayStr && mayLeave()) leaveTo(todayStr); }

// *Open this day*, in Plan.
export function showDay(dateStr){
  if(dateStr !== dayViewDate){
    if(!mayLeave()) return;
    leaveTo(dateStr);
  }
  showTab('day');
}

// Session effort is logged after training, apart from the morning check-in,
// so logging it never marks the check-in as done.
async function saveSessionEffort(dateStr, rpe){
  const cur = readinessCache[dateStr] || Object.assign({}, DEFAULT_READINESS);
  readinessCache[dateStr] = Object.assign({}, cur, { sessionRpe: rpe });
  if(dayForm.date === dateStr && dayForm.state) dayForm.state.sessionRpe = rpe;
  await storageAPI.set('readiness:' + dateStr, JSON.stringify(readinessCache[dateStr]));
}

// A card that comes and goes.
const part = ([key, html]) => html ? '<div class="part" data-part="' + key + '">' + html + '</div>' : '';
const cards = list => list.map(part).join('');
const longDate = dateStr => parseISODate(dateStr).toLocaleDateString(undefined, { weekday:'long', month:'long', day:'numeric', ...(dateStr.slice(0, 4) === todayStr.slice(0, 4) ? {} : { year:'numeric' }) });
const nameOf = dateStr => dateStr === addDays(todayStr, 1) ? 'Tomorrow' : dateStr === todayStr ? 'Today' : parseISODate(dateStr).toLocaleDateString(undefined, { weekday:'long' });

// The disc, thrown from the end of the day's parts, and the curve that leads down to the first one.
const FLIGHT_DISC = '<svg class="flight-disc" viewBox="0 0 64 84" aria-hidden="true"><path class="trail" d="M38 26C35 46 28 65 19 82"/><g transform="rotate(-26 34 16)"><ellipse class="disc" cx="34" cy="16" rx="27" ry="11"/><ellipse class="rim" cx="34" cy="14" rx="16" ry="5.5"/></g></svg>';
const CURVE = '<svg class="flight-curve" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M100 0C82 38 60 52 38 55C12 58 0 68 0 100"/></svg>';

// ---------- a day that asks for nothing ----------
// Resting on an Easy day is remembered on this device, for that day. It changes nothing in the plan: an Easy day with
// nothing ticked isn't scored. A tick ends it, and so does a check-in that brings more than easy work back.
const restingOn = () => metaGet('restingOn', null);
const setResting = on => metaSet('restingOn', on ? todayStr : null);
function isResting(d, tally){
  if(d.dateStr !== todayStr || restingOn() !== todayStr) return false;
  if(kindOfDay(d) === 'easy' && !tally.done) return true;
  setResting(false);
  return false;
}
const LOOK_AHEAD = 7;   // days
// The next day with training, a practice or a game, or null.
async function nextSessionDay(dateStr){
  for(let i = 1; i <= LOOK_AHEAD; i++){
    const date = addDays(dateStr, i), { week, rowsByDate } = await loadWeekData(mondayOf(date)), d = week.days.find(x=>x.dateStr === date), rows = rowsByDate[date] || [];
    if(!d.status.isOff && (d.session || rows.some(r=>TRAINABLE.indexOf(r.color) >= 0))) return { d, rows };
  }
  return null;
}
const nextStop = found => found ? nextStopHtml(dayTitle(found.d, found.rows), nameOf(found.d.dateStr) + (found.d.session ? '' : ', about ' + estMinutes(found.rows) + ' min')) : '';

// What changed the day, and what to watch for on it. Always in sight.
function safetyNotes(d, stored, week){
  const { dateStr } = d, isToday = dateStr === todayStr, eased = changesDay(d) || hasUpperSpot(d), back = d.readinessScale.source === 'back';
  const [kind, ...effects] = readinessEffectText(d.readinessScale).split('. ');
  const ill = isToday && restComesFirst(d) ? '<div class="urgent">' + adviceHtml(stored) + '</div>' : '';
  return ill + (dateStr >= todayStr ? limitsBannerHtml() : '') +
    (dateStr >= todayStr && week.lowWeeks ? banner('caution', lowWeeksNote(week.lowWeeks)) : '') +
    [eased && stored.logged ? caution('<b>This is ' + kind + '.</b> ' + effects.map(s=>s + '. ').join('') + esc(d.readinessScale.note)) : '',
      eased && (back || !stored.logged) ? caution((d.readinessScale.source === 'back' ? 'Eased, so you get ' : 'Adjusted for ' + (isToday ? 'today\'s' : 'this day\'s') + ' check-in: ') + readinessEffectText(d.readinessScale) + '.') : '',
      isToday && stored.logged && !ill ? adviceHtml(stored) : '',
      isToday ? '' : returnNotes(d.back).map(n=>caution(esc(n))).join(''),
      practiceAdvice(d) ? caution('<b>' + practiceAdvice(d) + '</b>') : '',
      tookHardNote(d) ? caution(tookHardNote(d)) : '',
      tookThrowsNote(d) ? caution(tookThrowsNote(d)) : ''].filter(Boolean).join('');
}

function checkInHtml(d, stored, showForm){
  const isToday = d.dateStr === todayStr;
  if(d.dateStr > todayStr) return { line: '<p class="quiet">Check-in opens on the day.</p>', inside: '' };
  const open = showForm || dayForm.open;
  const line = '<button type="button" class="button" id="day-feel-line" data-role="check-in" aria-expanded="' + open + '">' +
    (stored.logged ? icon('check', 's') + esc(checkInWords(stored)) : isToday ? 'How do you feel?' : 'Log a check-in') + '</button>';
  const inside = !showForm && stored.logged ? readinessSummaryHtml(stored) +
      (changesDay(d) || hasUpperSpot(d) ? '' : '<p class="quiet">' + (d.back ? '' : 'Full session. ') + esc(d.readinessScale.note) + '</p>') +
      '<div class="actions"><button type="button" class="button" id="day-edit">Edit</button></div>'
    : '<div id="day-form">' + readinessFormHtml(dayForm.state) + '</div>' +
      '<div class="actions"><button type="button" class="button do" id="day-save">Save check-in</button>' +
        '<button type="button" class="button" id="day-cancel">Cancel</button>' +
        (stored.logged ? '<button type="button" class="button plain" id="day-clear">Clear log</button>' : '') +
        '<span class="unsaved" id="day-unsaved"' + (dayForm.dirty ? '' : ' hidden') + '>Unsaved changes</span></div>';
  return { line, inside: '<div class="part" data-part="feel" id="day-feel"><div data-fold="feel"' + shownIf(open) + '><div class="panel">' + inside + '</div></div></div>' };
}

// The controls that change the day, behind one line until the change-day sheet replaces them.
function changeHtml(d){
  const { dateStr } = d, isToday = dateStr === todayStr, away = isToday ? timeAwayLinkHtml() : '';
  return '<div class="part" data-part="change"><button type="button" class="row tap" id="day-change" data-role="change" aria-expanded="' + changeOpen + '"><b class="main">Change ' + (isToday ? 'today' : 'this day') + '</b><span class="quiet">' +
      (isToday ? 'No field, sore or away?' : 'Swaps and kind of day') + '</span></button>' +
    '<div data-fold="change"' + shownIf(changeOpen) + '><div class="panel changes">' +
      '<button type="button" class="row tap" data-role="substitute-day"><span class="main">No gym, no field, or something hurts?</span>' + (isSwapped(dateStr) ? '<span class="tag good">' + icon('check', 's') + 'Changed</span>' : '') + '</button>' +
      '<div class="row"><span class="main">What kind of day it is</span>' + dayStateButton(dateStr, 'This day') + '</div>' +
      (limitsActive() ? '' : '<div class="row"><button type="button" class="hp-link-btn" data-open-limits>Injured or sore? Set limits</button></div>') +
      (away ? '<div class="row">' + away + '</div>' : '') + '</div></div></div>';
}

// The top says only what day it is and what to do next. Everything else is below it or on tap.
export async function renderDay(){
  const el = $('#panel-day');
  const dateStr = dayViewDate;
  const data = await loadWeekData(mondayOf(dateStr));
  const d = data.week.days.find(x=>x.dateStr === dateStr);
  const rows = data.rowsByDate[dateStr] || [];
  const tally = annotateRows(d, rows), { parts } = tally;
  const isToday = dateStr === todayStr, isFuture = dateStr > todayStr;
  const stored = readinessCache[dateStr] || DEFAULT_READINESS;
  if(dayForm.date !== dateStr) dayForm = newForm(dateStr, readinessState(stored));
  else if(!dayForm.dirty) dayForm.state = readinessState(stored);
  answersSoFar(dayForm);
  const showForm = !isFuture && (dayForm.editing || dayForm.dirty);

  const tmr = addDays(dateStr, 1);
  const tData = mondayOf(tmr) === data.dates[0] ? data : await loadWeekData(mondayOf(tmr));
  const td = tData.week.days.find(x=>x.dateStr === tmr);

  // A day that asks for nothing leads to the next one that does. A finished one has its end first, and what was done after it.
  const kind = kindOfDay(d), resting = isResting(d, tally), end = resting ? '' : dayEnd(d, rows), quietDay = isToday && (resting || ['rest', 'off', 'recovery'].indexOf(kind) >= 0);
  const ahead = quietDay ? await nextSessionDay(dateStr) : null, tomorrow = td && !ahead ? '<div class="row"><b class="main">' + nameOf(tmr) + '</b><span class="quiet">' + esc(dayTitle(td, tData.rowsByDate[tmr] || [])) + '</span></div>' : '';

  const line = end ? { strong: '' } : dayLine(d, rows, parts, resting), note = end ? '' : dayKeptNote(d), facts = dayFactsHtml(d), title = dayTitle(d, rows);
  const notes = safetyNotes(d, stored, data.week), feel = checkInHtml(d, stored, showForm);
  const acts = activities.filter(a=>a.date === dateStr);
  const hasTraining = rows.some(r=>TRAINABLE.indexOf(r.color) >= 0);
  const effort = { sessionRpe: stored.sessionRpe == null ? null : stored.sessionRpe };
  const askEffort = !isFuture && (effort.sessionRpe != null || !!d.session || kindOfDay(d) === 'pickup' || (hasTraining && (!isToday || tally.done > 0)));

  const play = watch(el, drawnDate && drawnDate !== dateStr ? (dateStr > drawnDate ? 1 : -1) : 0);
  drawnDate = dateStr;
  const post = isToday ? postSeasonCardHtml() : '', asksWeek = isToday && asksEasyWeek();
  // Every one is asked for, even behind another: seasonCardWaiting goes by it.
  const notices = () => [asksWeek ? postSeasonCardHtml() : '', testDayHtml(d), newVersionHtml(), seasonCardHtml(), barbellsCardHtml(d)];
  const effortHtml = askEffort ? '<div class="part" data-part="effort"><div class="day-effort" id="day-effort"><label>Session effort: how hard the whole session felt' +
      (d.session || kind === 'pickup' ? ', game or practice included' : '') + '</label>' +
      stepperHtml('sessionRpe', effort.sessionRpe, {step:0.5, min:1, max:10, digits:1, def:7, sub:'1 easy, 10 all out', nullable:true}) + '</div></div>' : '';
  const canUndo = kind === 'off' && dateStr >= todayStr, ways = parts.length || ahead || d.session;
  el.innerHTML = '<div class="day" data-turn="day">' +
    '<div class="flight' + (end ? ' landed' : '') + '">' + (end ? '' : FLIGHT_DISC + (ways ? CURVE : '')) +
      '<header class="day-head">' +
        (isToday ? '' : '<div class="day-when"><b>' + longDate(dateStr) + '</b><button type="button" class="link" id="day-today">Back to today</button></div>') +
        '<h2 class="day-title title-l' + (title.split(' ').some(w=>w.length > 9) ? ' long' : '') + '">' + esc(title) + '</h2>' +
        (line.strong ? '<p class="day-line"><b>' + esc(line.strong) + '</b>' + esc(line.rest) + '</p>' : '') +
        (end ? dayEndHtml(d, rows) : '') +
        '<div class="day-acts">' + feel.line + (canUndo ? '<button type="button" class="button plain" id="day-undo">Undo</button>' : '') + '</div>' +
      '</header>' +
      (note ? '<p class="day-note">' + esc(note) + '</p>' : '') +
      (facts ? '<div class="day-facts">' + facts + '</div>' : '') +
      feel.inside +
      part(['safety', notes ? '<div class="day-safety">' + notes + '</div>' : '']) +
      (isToday ? cards([['away', timeAwayCardHtml()], ['post-season', asksWeek ? '' : post]]) + (end ? '' : noticeSlotHtml(notices)) : '') +
      (end ? effortHtml + '<div class="day-after">' + tomorrow + '</div>' + noticeSlotHtml(notices) : '') +
    '</div>' +

    (ahead ? nextStop(ahead) : '') +
    '<div id="day-parts">' + (resting ? '' : partsListHtml(d, rows, parts)) + '</div>' +
    (resting && !restComesFirst(d) ? '<div class="part" data-part="show-work"><button type="button" class="link" id="day-work">Show the easy work</button></div>' : '') +
    (tally.total && tally.done < tally.total && !isFuture && !end && !resting && !restComesFirst(d) && ['off', 'recovery'].indexOf(kind) < 0 ? '<div class="day-all" data-part="mark-all"><button type="button" class="button plain" id="day-all">Mark all done</button></div>' : '') +
    (end ? '' : effortHtml) +

    '<div class="day-more">' +
      acts.map(a=>'<div class="row"><b class="main">' + esc(a.type) + (a.name ? '<span class="quiet">' + esc(a.name) + '</span>' : '') + '</b><span class="quiet">' +
        [a.min ? a.min + ' min' : '', a.hr ? a.hr + ' bpm' : ''].filter(Boolean).map(esc).join(', ') + '</span></div>').join('') +
      changeHtml(d) +
      (end ? '' : tomorrow) +
    '</div></div>' + (resting ? '' : mainButtonHtml(d, parts));

  const back = $('#day-today', el);
  if(back) back.onclick = ()=>{ if(mayLeave()){ leaveTo(todayStr); renderDay(); } };
  $('#day-change', el).onclick = ()=>{ setChangeOpen(!changeOpen); renderDay(); };
  if(isToday){
    wireTimeAway(el, renderDay);
    // Its question opens at the top, and the link to it is near the bottom.
    const ask = $('.changes [data-away-open]', el), open = ask && ask.onclick;
    if(ask) ask.onclick = async ()=>{ await open(); const card = $('#hp-away-card', el); if(card) glideTo(card); };
    wireNotice($('#day-notice', el), notices, box=>{
      wireBarbells(box);
      wireSeasonCard(box);
      wirePostSeason(box, renderDay);
      const testBtn = $('[data-open-tests]', box);
      if(testBtn) testBtn.onclick = openTests;
    }, async ()=>{
      if(!mayLeave()) return false;
      await saveTypedSet();
      return true;
    });
  }
  const undo = $('#day-undo', el), work = $('#day-work', el);
  if(undo) undo.onclick = async ()=>{ await changeDay(dateStr, { off: false }); await renderDay(); };
  if(work) work.onclick = ()=>{ setResting(false); renderDay(); };
  $('[data-role="day-state"]', el).onclick = ()=> openDayState(dateStr, renderDay);
  $('[data-role="substitute-day"]', el).onclick = ()=> openSubstitute(d, async ()=>{
    if(!showForm){ dayForm.editing = true; await renderDay(); }
    glideTo($('#day-feel', el));
  });
  wireCheckIn(el, dateStr, stored, showForm);
  const effortEl = $('#day-effort', el);
  if(effortEl) wireSteppers(effortEl, effort, async ()=>{ await saveSessionEffort(dateStr, effort.sessionRpe); });

  wirePartsList($('#day-parts', el), d, rows, parts, renderDay);
  wireMainButton(el, d, rows, resting ? [] : parts, renderDay, ()=>{ closePanels(); setResting(true); return renderDay(); });
  const allBtn = $('#day-all', el);
  feelTap(allBtn);
  if(allBtn) allBtn.onclick = async ()=>{
    buzz('tick');
    await saveTypedSet();
    tapped(d, rows);
    await tickRows(d, rows, rows, true);
    await renderDay();
    if(!dayEnd(d, rows.map(r=>Object.assign({}, r, { checked: true })))) toast('All ticked.', 'success');
  };
  updateTabBadge();
  celebrate(el, d, rows);
  play();
}

function wireCheckIn(el, dateStr, stored, showForm){
  const line = $('#day-feel-line', el), on = (id, act) => { const b = $(id, el); if(b) b.onclick = act; };
  // Answers that aren't saved keep the form open.
  if(line) line.onclick = ()=>{
    if(dayForm.dirty){ glideTo($('#day-feel', el)); return; }
    if(showForm || dayForm.open) dayForm.editing = dayForm.open = false;
    else if(stored.logged) dayForm.open = true; else dayForm.editing = true;
    renderDay();
  };
  on('#day-edit', async ()=>{ dayForm.editing = true; await renderDay(); glideTo($('#day-feel', el)); });
  if(!$('#day-form', el)) return;
  wireReadinessForm($('#day-form', el), dayForm.state, ()=>{
    dayForm.dirty = true;
    $('#day-unsaved', el).hidden = false;
  });
  on('#day-save', async ()=>{ await saveCheckIn(dateStr, dayForm.state, async ()=>{ dayForm = newForm(); await renderDay(); }); });
  on('#day-cancel', ()=>{ dayForm = newForm(); renderDay(); });
  on('#day-clear', async ()=>{
    if(!confirm('Clear this day\'s check-in?')) return;
    await clearReadiness(dateStr);
    dayForm = newForm();
    await renderDay();
  });
}
