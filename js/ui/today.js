// The Today view: the day and the one next thing to do, the check-in, and the day's parts along the flight path.
import { TRAINABLE } from '../data.js';
import { addDays, esc, mondayOf, parseISODate } from '../util.js';
import { metaGet, metaSet, storageAPI } from '../storage/local.js';
import { activities, DEFAULT_READINESS, readinessCache, todayStr } from '../storage/state.js';
import { practiceNotes, sessionName } from '../engine/check-in.js';
import { adviceFor, lowWeeksAdvice, saidPain } from '../engine/readiness.js';
import { throwsWait, tookThrowsNote } from '../engine/throwing.js';
import { annotateRows, changeDay, loadWeekData, tickRows } from '../engine/week.js';
import { openChange, refreshChange } from './change-day.js';
import { $, ignoreNextTap, toast } from './dom.js';
import { carryOn, celebrate, dayEnd, dayEndHtml, hasStopped, isDayOver, isSkippedToday, kindOfDay, restComesFirst, tapped } from './day-end.js';
import { daySizeHtml, dayLevel } from './day-level.js';
import { previewHtml } from './day-preview.js';
import { dayLine, dayTitle } from './day-words.js';
import { buzz } from './haptics.js';
import { caution, cautionList } from './icons.js';
import { watch } from './motion.js';
import { showTab, updateTabBadge } from './panels.js';
import { newVersionHtml, noticeSlotHtml, wireNotice } from './notices.js';
import { checkRest, startPlayer } from './player.js';
import { mainButtonHtml, partsListHtml, wireMainButton, wirePartsList } from './parts-list.js';
import { adviceHtml } from './readiness.js';
import { barbellsCardHtml, wireBarbells } from './lifting.js';
import { stepperHtml, wireSteppers } from './steppers.js';
import { hurtsLaterHtml, noteDayOver, statusCardHtml, statusRows, wireStatusCard } from './status-card.js';
import { openTests, testDayHtml } from './tests.js';
import { asksEasyWeek, postSeasonCardHtml, seasonCardHtml, wirePostSeason, wireSeasonCard } from './season.js';
import { returnHtml, timeAwayCardHtml, wireTimeAway } from './time-away.js';
import { closePanels, dayViewDate, setDayViewDate } from './view.js';
import { whyLine, wireWhys } from './why.js';
import { dayFactsHtml, dayKeptNote, saveTypedSet } from './workout-rows.js';

// ---------- render: Today (single-day) view ----------
let drawnDate = null;   // the day on screen, so that another one slides in from its side

function leaveTo(dateStr){
  setDayViewDate(dateStr);
  closePanels();
}
// A tap on the Today tab: from another day, it goes back to today.
export function backToToday(){ if(dayViewDate !== todayStr) leaveTo(todayStr); }

// *Open this day*, in Plan.
export function showDay(dateStr){
  if(dateStr !== dayViewDate) leaveTo(dateStr);
  showTab('day');
}

// Session effort is logged after training, apart from the morning check-in,
// so logging it never marks the check-in as done.
async function saveSessionEffort(dateStr, rpe){
  const cur = readinessCache[dateStr] || Object.assign({}, DEFAULT_READINESS);
  readinessCache[dateStr] = Object.assign({}, cur, { sessionRpe: rpe });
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
// The next day with something to do, or tomorrow, as a card.
const preview = (d, rows, unwell) => previewHtml(d, rows, annotateRows(d, rows).parts, nameOf(d.dateStr), unwell);

// What to do about how the player is, all of it in sight. What only says how the day changed is in the card.
// When not to train, for someone ill or hurt, comes before everything else.
const urgentHtml = (d, stored) => d.dateStr === todayStr && restComesFirst(d) ? adviceHtml(stored) : '';
function safetyNotes(d, stored, low){
  const isToday = d.dateStr === todayStr, unwell = isToday && restComesFirst(d);
  return [!unwell && stored.logged ? adviceHtml(stored) : '',
    lowWeeksAdvice(low) ? caution('<b>' + lowWeeksAdvice(low) + '</b>') : '',
    practiceNotes(d, unwell).map((n, i)=>whyLine('session-' + i, n.does, [n.more, n.why], { safety: n.safety, title: sessionName(d) })).join(''),
    isToday ? '' : returnHtml(d.back),
    // It says to wait for a day without pain, so all of it shows.
    tookThrowsNote(d) && throwsWait(d) ? caution(tookThrowsNote(d)) : ''].join('');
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

  const tmr = addDays(dateStr, 1);
  const tData = mondayOf(tmr) === data.dates[0] ? data : await loadWeekData(mondayOf(tmr));
  const td = tData.week.days.find(x=>x.dateStr === tmr);

  // A day that asks for nothing leads to the next one that does. A finished one has its end first, and what was done after it.
  const kind = kindOfDay(d), resting = isResting(d, tally), end = resting ? '' : dayEnd(d, rows), quietDay = isToday && (resting || ['rest', 'off', 'recovery'].indexOf(kind) >= 0);
  const unwell = isToday && (restComesFirst(d) || hasStopped(d));
  const ahead = quietDay ? await nextSessionDay(dateStr) : null, tomorrow = td && !ahead ? preview(td, tData.rowsByDate[tmr] || [], unwell) : '';

  const line = end ? { strong: '', rest: '' } : dayLine(d, rows, parts, resting), note = end ? '' : dayKeptNote(d), facts = dayFactsHtml(d), title = dayTitle(d, rows), low = dateStr >= todayStr ? data.week.lowWeeks : 0, level = dayLevel(d, stored, low);
  const over = isDayOver(d, rows);
  noteDayOver(d, over);
  const urgent = urgentHtml(d, stored), notes = safetyNotes(d, stored, low);
  const acts = activities.filter(a=>a.date === dateStr);
  const hasTraining = rows.some(r=>TRAINABLE.indexOf(r.color) >= 0);
  const effort = { sessionRpe: stored.sessionRpe == null ? null : stored.sessionRpe };
  const askEffort = !isFuture && (effort.sessionRpe != null || !!d.session || kindOfDay(d) === 'pickup' || (hasTraining && (!isToday || tally.done > 0)));

  const fromCard = /^status-/.test((document.activeElement || {}).id || '');
  const play = watch(el, drawnDate && drawnDate !== dateStr ? (dateStr > drawnDate ? 1 : -1) : 0);
  drawnDate = dateStr;
  const post = isToday ? postSeasonCardHtml() : '', asksWeek = isToday && asksEasyWeek();
  // Every one is asked for, even behind another: seasonCardWaiting goes by it.
  const notices = () => [asksWeek ? postSeasonCardHtml() : '', testDayHtml(d), newVersionHtml(), seasonCardHtml(), barbellsCardHtml(d)];
  const effortHtml = askEffort ? '<div class="part" data-part="effort"><div class="day-effort" id="day-effort"><label>Session effort: how hard the whole session felt' +
      (d.session || kind === 'pickup' ? ', game or practice included' : '') + '</label>' +
      stepperHtml('sessionRpe', effort.sessionRpe, {step:0.5, min:1, max:10, digits:1, def:7, sub:'1 easy, 10 all out', nullable:true}) + '</div></div>' : '', laterHtml = part(['hurts-later', over ? hurtsLaterHtml() : '']);
  const awayCard = isToday ? timeAwayCardHtml() : '', awayFirst = !!awayCard && !urgent && restComesFirst(d), undo = kind === 'off' && dateStr >= todayStr, ways = parts.length || ahead || d.session;
  // In the *Change today* sheet: beside the main button it would look like another of it.
  const canMarkAll = rows.some(r=>!r.checked && !isSkippedToday(d, r)) && !isFuture && !end && !resting && !restComesFirst(d) && !hasStopped(d) && ['off', 'recovery'].indexOf(kind) < 0;
  const changes = { redraw: renderDay, markAll: async ()=>{
    buzz('tick');
    const picked = rows.filter(r=>!isSkippedToday(d, r));
    await saveTypedSet(picked);
    tapped(d, rows);
    await tickRows(d, rows, picked, true);
    await renderDay();
    if(!dayEnd(d, rows.map(r=>Object.assign({}, r, { checked: true })))) toast('All ticked.', 'success');
  } };
  el.innerHTML = '<div class="day" data-turn="day">' +
    '<div class="flight' + (end ? ' landed' : '') + '">' + (end ? '' : FLIGHT_DISC + (ways ? CURVE : '')) +
      '<header class="day-head">' +
        (isToday ? '' : '<div class="day-when"><b>' + longDate(dateStr) + '</b><button type="button" class="link" id="day-today">Back to today</button></div>') +
        '<h2 class="day-title title-l' + (title.split(' ').some(w=>w.length > 9) ? ' long' : '') + '" data-part="title" data-is="' + esc(title) + '">' + esc(title) + '</h2>' +
        (end ? dayEndHtml(d, rows) : '') +
        // A finished day says it only when there is something to explain.
        daySizeHtml(line, hasStopped(d) || (end && level && level.words === 'Full day') ? null : level) +
      '</header>' +
      // Right under "You stopped for today", before anything else is asked.
      part(['stopped', hasStopped(d) ? '<div class="day-safety">' + (saidPain(stored) ? '' : cautionList(adviceFor('pain'))) + '</div><div class="day-acts"><button type="button" class="button" data-open-limits>Set limits</button><button type="button" class="button" id="day-carry-on">Carry on</button></div>' : '']) +
      part(['urgent', urgent && '<div class="day-safety urgent">' + urgent + '</div>']) +
      (awayFirst ? part(['away', awayCard]) : '') +
      statusCardHtml(statusRows(d, stored, low, over)) +
      (undo ? '<div class="day-acts"><button type="button" class="button" id="day-undo">Undo</button></div>' : '') +
      (note ? '<p class="day-note">' + esc(note) + '</p>' : '') +
      (facts ? '<div class="day-facts">' + facts + '</div>' : '') +
      part(['safety', notes ? '<div class="day-safety">' + notes + '</div>' : '']) +
      (isToday ? cards([['away', awayFirst ? '' : awayCard], ['post-season', asksWeek ? '' : post]]) + (end ? '' : noticeSlotHtml(notices)) : '') +
      (end ? effortHtml + laterHtml + '<div class="day-after">' + tomorrow + '</div>' + noticeSlotHtml(notices) : '') +
    '</div>' +

    (ahead ? preview(ahead.d, ahead.rows, unwell) : '') +
    '<div id="day-parts">' + (resting ? '' : partsListHtml(d, rows, parts)) + '</div>' +
    (resting && !restComesFirst(d) ? '<div class="part" data-part="show-work"><button type="button" class="button" id="day-work">Show the easy work</button></div>' : '') +
    (end ? '' : effortHtml + laterHtml) +

    '<div class="day-more">' +
      acts.map(a=>'<div class="row"><b class="main">' + esc(a.type) + (a.name ? '<span class="quiet">' + esc(a.name) + '</span>' : '') + '</b><span class="quiet">' +
        [a.min ? a.min + ' min' : '', a.hr ? a.hr + ' bpm' : ''].filter(Boolean).map(esc).join(', ') + '</span></div>').join('') +
    '</div>' + (end ? '' : tomorrow) + '</div>' + (resting ? '' : mainButtonHtml(d, parts));

  const back = $('#day-today', el);
  if(back) back.onclick = ()=>{ leaveTo(todayStr); renderDay(); };
  const change = $('[data-change]', el);
  if(change) change.onclick = e=>{ ignoreNextTap(e); openChange(d, canMarkAll, changes); };
  refreshChange(d, canMarkAll, changes);
  if(isToday){
    wireTimeAway(el, renderDay);
    wireNotice($('#day-notice', el), notices, box=>{
      wireBarbells(box);
      wireSeasonCard(box);
      wirePostSeason(box, renderDay);
      const testBtn = $('[data-open-tests]', box);
      if(testBtn) testBtn.onclick = openTests;
    }, async ()=>{
      await saveTypedSet(rows.filter(r=>!isSkippedToday(d, r)));
      return true;
    });
  }
  const undoBtn = $('#day-undo', el), work = $('#day-work', el);
  if(undoBtn) undoBtn.onclick = async ()=>{ await changeDay(dateStr, { off: false }); await renderDay(); };
  const carry = $('#day-carry-on', el);
  if(carry) carry.onclick = ()=>{ carryOn(); renderDay(); };
  if(work) work.onclick = ()=>{ setResting(false); renderDay(); };
  wireStatusCard(el, dateStr);
  wireWhys(el);
  const effortEl = $('#day-effort', el);
  if(effortEl) wireSteppers(effortEl, effort, async ()=>{ await saveSessionEffort(dateStr, effort.sessionRpe); });

  wirePartsList($('#day-parts', el), d, rows, parts, renderDay);
  wireMainButton(el, d, resting ? [] : parts, startPlayer, ()=>{ closePanels(); setResting(true); return renderDay(); });
  updateTabBadge();
  celebrate(el, d, rows);
  play();
  // The last tick takes the row it came from away, so the keyboard goes to what is there instead.
  if(fromCard && document.activeElement === document.body && $('#day-hurts', el)) $('#day-hurts', el).focus({ preventScroll: true });
  await checkRest();
  return d;
}
