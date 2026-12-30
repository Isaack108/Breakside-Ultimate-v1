// The Today view: the day and the one next thing to do, the check-in, and the day's parts along the flight path.
import { estMinutes, TRAINABLE } from '../data.js';
import { addDays, esc, mondayOf, parseISODate } from '../util.js';
import { metaGet, metaSet, storageAPI } from '../storage/local.js';
import { activities, DEFAULT_READINESS, readinessCache, todayStr } from '../storage/state.js';
import { practiceNotes, sessionName } from '../engine/check-in.js';
import { tookHardNote } from '../engine/hard-days.js';
import { limitsActive } from '../engine/limits.js';
import { adviceFor, changesDay, hasSoreSpot, hasUpperSpot, isEasyScale, isTrimmed, lowWeeksAdvice, lowWeeksNote, saidPain } from '../engine/readiness.js';
import { throwsWait, tookThrowsNote } from '../engine/throwing.js';
import { readinessEffectText } from '../engine/volume.js';
import { annotateRows, changeDay, loadWeekData, tickRows } from '../engine/week.js';
import { askCheckIn, checkInRowHtml, dayForm, forgetAnswers, keepAnswers, mayLeave, wireCheckInRow } from './check-in-row.js';
import { $, toast } from './dom.js';
import { carryOn, celebrate, dayEnd, dayEndHtml, hasStopped, isSkippedToday, kindOfDay, restComesFirst, tapped } from './day-end.js';
import { dayStateButton, openDayState } from './day-state.js';
import { dayLine, dayTitle } from './day-words.js';
import { buzz, feelTap } from './haptics.js';
import { caution, cautionList, icon } from './icons.js';
import { limitsCardHtml, wireLimitsCard } from './limits.js';
import { glideTo, watch } from './motion.js';
import { showTab, updateTabBadge } from './panels.js';
import { newVersionHtml, noticeSlotHtml, wireNotice } from './notices.js';
import { checkRest, startPlayer } from './player.js';
import { mainButtonHtml, nextStopHtml, partsListHtml, shownIf, wireMainButton, wirePartsList } from './parts-list.js';
import { adviceHtml } from './readiness.js';
import { barbellsCardHtml, wireBarbells } from './lifting.js';
import { stepperHtml, wireSteppers } from './steppers.js';
import { openTests, testDayHtml } from './tests.js';
import { asksEasyWeek, postSeasonCardHtml, seasonCardHtml, wirePostSeason, wireSeasonCard } from './season.js';
import { returnHtml, timeAwayCardHtml, timeAwayLinkHtml, wireTimeAway } from './time-away.js';
import { isSwapped, openSubstitute } from './substitute.js';
import { changeOpen, closePanels, dayViewDate, setChangeOpen, setDayViewDate } from './view.js';
import { whyLine, wireWhys } from './why.js';
import { dayFactsHtml, dayKeptNote, saveTypedSet } from './workout-rows.js';

// ---------- render: Today (single-day) view ----------
let drawnDate = null;   // the day on screen, so that another one slides in from its side

function leaveTo(dateStr){
  forgetAnswers();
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

// What to do about how the player is, in sight, and one line for whatever changed the day, with its reasons on tap.
const sentences = text => text.split(/(?<=[.?]) (?=[A-Z])/);
// Why the day is smaller: what the check-in or easing back leaves out, and what it goes by.
function easedLine(d){
  const { note, source } = d.readinessScale, [kind, ...effects] = readinessEffectText(d.readinessScale).split('. ');
  const spot = isTrimmed(d) ? '' : hasSoreSpot(d) ? 'Around your sore spot' : 'Easy throwing only', easy = isEasyScale(d.readinessScale.scale);
  // On an Easy day the title says so already.
  const words = spot || (!easy ? 'Lighter day' : kindOfDay(d) === 'easy' ? 'Only easy work' : 'Easy day');
  return whyLine('eased', words, [isTrimmed(d) ? '' : 'You get ' + kind + '.', ...effects.map(s=>s.replace(/\.?$/, '.')), ...(source === 'back' ? ['You are easing back, so the first days are smaller.'] : [note]),
    source === 'answers' && d.dateStr >= todayStr && !restComesFirst(d) ? 'Your answers decide this. Change them, and the day changes with them.' : ''], { title: spot || (easy ? 'Easy day' : 'Lighter day') });
}
function safetyNotes(d, stored, week){
  const { dateStr } = d, isToday = dateStr === todayStr, unwell = isToday && restComesFirst(d), low = dateStr >= todayStr ? week.lowWeeks : 0;
  const ill = unwell ? '<div class="urgent">' + adviceHtml(stored) + '</div>' : '';
  return ill + [!ill && stored.logged ? adviceHtml(stored) : '',
    lowWeeksAdvice(low) ? caution('<b>' + lowWeeksAdvice(low) + '</b>') : '',
    practiceNotes(d, unwell).map((n, i)=>whyLine('session-' + i, n.does, [n.more, n.why], { safety: n.safety, title: sessionName(d) })).join(''),
    isToday ? '' : returnHtml(d.back),
    // It says to wait for a day without pain, so all of it shows.
    tookThrowsNote(d) && throwsWait(d) ? caution(tookThrowsNote(d)) : '',
    changesDay(d) || hasUpperSpot(d) ? easedLine(d) : '',
    low ? whyLine('low-weeks', 'Less conditioning this week', sentences(lowWeeksNote(low))) : '',
    tookHardNote(d) ? whyLine('hard', d.tookLate ? 'Less work before the tournament' : 'No hard sprints, cuts or jumps', [tookHardNote(d)]) : '',
    tookThrowsNote(d) && !throwsWait(d) ? whyLine('throws', d.throwsOff === 'post' ? 'No throwing today' : 'Easier throws', [tookThrowsNote(d)]) : '',
    isToday ? limitsCardHtml() : ''].join('');
}

// The controls that change the day, behind one line until the change-day sheet replaces them.
function changeHtml(d, canMarkAll){
  const { dateStr } = d, isToday = dateStr === todayStr, away = isToday ? timeAwayLinkHtml() : '';
  return '<div class="part" data-part="change"><button type="button" class="row tap" id="day-change" data-role="change" aria-expanded="' + changeOpen + '"><b class="main">Change ' + (isToday ? 'today' : 'this day') + '</b><span class="quiet">' +
      (isToday ? 'No field, sore or done?' : 'Swaps and kind of day') + '</span></button>' +
    '<div data-fold="change"' + shownIf(changeOpen) + '><div class="panel changes">' +
      (canMarkAll ? '<div class="row"><span class="main">Did all of it already?</span><button type="button" class="button" id="day-all">Mark all done</button></div>' : '') +
      '<div class="row"><span class="main">No gym, no field, or something hurts?</span><button type="button" class="button" data-role="substitute-day">' + (isSwapped(dateStr) ? icon('check', 's') + 'Swapped' : 'Swap') + '</button></div>' +
      '<div class="row"><span class="main">What kind of day it is</span>' + dayStateButton(dateStr, 'This day') + '</div>' +
      (limitsActive() ? '' : '<div class="row"><span class="main">Injured or sore?</span><button type="button" class="button" data-open-limits>Set limits</button></div>') +
      (away ? '<div class="row"><span class="main">Been away, ill or hurt?</span>' + away + '</div>' : '') + '</div></div></div>';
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
  keepAnswers(dateStr, stored);

  const tmr = addDays(dateStr, 1);
  const tData = mondayOf(tmr) === data.dates[0] ? data : await loadWeekData(mondayOf(tmr));
  const td = tData.week.days.find(x=>x.dateStr === tmr);

  // A day that asks for nothing leads to the next one that does. A finished one has its end first, and what was done after it.
  const kind = kindOfDay(d), resting = isResting(d, tally), end = resting ? '' : dayEnd(d, rows), quietDay = isToday && (resting || ['rest', 'off', 'recovery'].indexOf(kind) >= 0);
  const ahead = quietDay ? await nextSessionDay(dateStr) : null, tomorrow = td && !ahead ? '<div class="row"><b class="main">' + nameOf(tmr) + '</b><span class="quiet">' + esc(dayTitle(td, tData.rowsByDate[tmr] || [])) + '</span></div>' : '';

  const line = end ? { strong: '' } : dayLine(d, rows, parts, resting), note = end ? '' : dayKeptNote(d), facts = dayFactsHtml(d), title = dayTitle(d, rows);
  const notes = safetyNotes(d, stored, data.week);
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
  // One question at a time: what kept someone away comes first.
  const awayCard = isToday ? timeAwayCardHtml() : '', asksAway = /data-away-(?:why|days)/.test(awayCard);
  const checkIn = { d, stored, asks: !end && !quietDay && !asksAway && !hasStopped(d), undo: kind === 'off' && dateStr >= todayStr ? '<button type="button" class="button" id="day-undo">Undo</button>' : '' }, ways = parts.length || ahead || d.session;
  // Not beside the main button, which it would look like another of: see changeHtml.
  const canMarkAll = rows.some(r=>!r.checked && !isSkippedToday(d, r)) && !isFuture && !end && !resting && !restComesFirst(d) && !hasStopped(d) && ['off', 'recovery'].indexOf(kind) < 0;
  el.innerHTML = '<div class="day" data-turn="day">' +
    '<div class="flight' + (end ? ' landed' : '') + '">' + (end ? '' : FLIGHT_DISC + (ways ? CURVE : '')) +
      '<header class="day-head">' +
        (isToday ? '' : '<div class="day-when"><b>' + longDate(dateStr) + '</b><button type="button" class="link" id="day-today">Back to today</button></div>') +
        '<h2 class="day-title title-l' + (title.split(' ').some(w=>w.length > 9) ? ' long' : '') + '" data-part="title" data-is="' + esc(title) + '">' + esc(title) + '</h2>' +
        (line.strong ? '<p class="day-line"><b data-count="minutes">' + esc(line.strong) + '</b>' + esc(line.rest) + '</p>' : '') +
        (end ? dayEndHtml(d, rows) : '') +
      '</header>' +
      // Right under "You stopped for today", before anything else is asked.
      part(['stopped', hasStopped(d) ? '<div class="day-safety">' + (saidPain(stored) ? '' : cautionList(adviceFor('pain'))) + '</div><div class="day-acts"><button type="button" class="button" data-open-limits>Set limits</button><button type="button" class="button" id="day-carry-on">Carry on</button></div>' : '']) +
      checkInRowHtml(checkIn) +
      (note ? '<p class="day-note">' + esc(note) + '</p>' : '') +
      (facts ? '<div class="day-facts">' + facts + '</div>' : '') +
      part(['safety', notes ? '<div class="day-safety">' + notes + '</div>' : '']) +
      (isToday ? cards([['away', awayCard], ['post-season', asksWeek ? '' : post]]) + (end ? '' : noticeSlotHtml(notices)) : '') +
      (end ? effortHtml + '<div class="day-after">' + tomorrow + '</div>' + noticeSlotHtml(notices) : '') +
    '</div>' +

    (ahead ? nextStop(ahead) : '') +
    '<div id="day-parts">' + (resting ? '' : partsListHtml(d, rows, parts)) + '</div>' +
    (resting && !restComesFirst(d) ? '<div class="part" data-part="show-work"><button type="button" class="button" id="day-work">Show the easy work</button></div>' : '') +
    (end ? '' : effortHtml) +

    '<div class="day-more">' +
      acts.map(a=>'<div class="row"><b class="main">' + esc(a.type) + (a.name ? '<span class="quiet">' + esc(a.name) + '</span>' : '') + '</b><span class="quiet">' +
        [a.min ? a.min + ' min' : '', a.hr ? a.hr + ' bpm' : ''].filter(Boolean).map(esc).join(', ') + '</span></div>').join('') +
      changeHtml(d, canMarkAll) +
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
      await saveTypedSet(rows.filter(r=>!isSkippedToday(d, r)));
      return true;
    });
  }
  const undo = $('#day-undo', el), work = $('#day-work', el);
  if(undo) undo.onclick = async ()=>{ await changeDay(dateStr, { off: false }); await renderDay(); };
  const carry = $('#day-carry-on', el);
  if(carry) carry.onclick = ()=>{ carryOn(); renderDay(); };
  if(work) work.onclick = ()=>{ setResting(false); renderDay(); };
  $('[data-role="day-state"]', el).onclick = ()=> openDayState(dateStr, renderDay);
  $('[data-role="substitute-day"]', el).onclick = ()=> openSubstitute(d, async ()=>{
    askCheckIn();
    await renderDay();
    glideTo($('#day-feel', el));
  });
  wireCheckInRow(el, checkIn, renderDay);
  wireWhys(el);
  wireLimitsCard(el);
  const effortEl = $('#day-effort', el);
  if(effortEl) wireSteppers(effortEl, effort, async ()=>{ await saveSessionEffort(dateStr, effort.sessionRpe); });

  wirePartsList($('#day-parts', el), d, rows, parts, renderDay);
  wireMainButton(el, d, resting ? [] : parts, startPlayer, ()=>{ closePanels(); setResting(true); return renderDay(); });
  const allBtn = $('#day-all', el);
  feelTap(allBtn);
  if(allBtn) allBtn.onclick = async ()=>{
    buzz('tick');
    const picked = rows.filter(r=>!isSkippedToday(d, r));
    await saveTypedSet(picked);
    tapped(d, rows);
    await tickRows(d, rows, picked, true);
    setChangeOpen(false);
    await renderDay();
    if(!dayEnd(d, rows.map(r=>Object.assign({}, r, { checked: true })))) toast('All ticked.', 'success');
  };
  updateTabBadge();
  celebrate(el, d, rows);
  play();
  await checkRest();
  return d;
}
