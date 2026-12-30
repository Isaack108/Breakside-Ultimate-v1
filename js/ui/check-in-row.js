// The check-in on Today: one question at a time in the same place, then one line that says what was
// answered. The last answer saves it, and the workout below changes in view. A tap on the line opens the sheet.
import { esc, toISODate } from '../util.js';
import { metaGet, metaSet } from '../storage/local.js';
import { clearReadiness, readinessCache, todayStr } from '../storage/state.js';
import { answersInWords, changesDay, checkInAdvice, hasUpperSpot } from '../engine/readiness.js';
import { readinessEffectText } from '../engine/volume.js';
import { answersSoFar } from './day-end.js';
import { $, $$ } from './dom.js';
import { icon } from './icons.js';
import { watch } from './motion.js';
import { updateTabBadge } from './panels.js';
import { checkInWords, choicesHtml, CLEAR_CHECK_IN, QUESTIONS, questionsFor, readinessState, renderReadinessModal, saveCheckIn, setAnswer, withAnswers } from './readiness.js';
import { setOpenReadinessDate } from './view.js';

// ---------- answers so far ----------
// They survive a redraw, one that sync starts too. `at` is the question that was opened by hand or
// comes next, and `dirty` says that something was answered and isn't saved.
const newForm = (date = null, state = null) => ({ date, state, at:null, dirty:false });
export let dayForm = newForm();
export function forgetAnswers(){ dayForm = newForm(); answersSoFar(dayForm); }
export function keepAnswers(dateStr, stored){
  if(dayForm.date !== dateStr) dayForm = newForm(dateStr, readinessState(stored));
  else if(!dayForm.dirty) dayForm.state = readinessState(stored);
  answersSoFar(dayForm);
}
export const mayLeave = () => !dayForm.dirty || confirm('Discard your unsaved check-in changes?');
// Opens the first question, unless one is open.
export function askCheckIn(){ if(!dayForm.at) dayForm.at = 'feel'; }

// *Skip* is remembered on this device, for that day.
const askSkipped = () => metaGet('checkInSkipped', null) === todayStr;
// For the dot on the Today tab.
export const wantsCheckIn = () => !(readinessCache[todayStr] || {}).logged && !askSkipped();

// ---------- the row ----------
// `row` is { d, stored, asks, undo }: `asks` is whether this kind of day may open the question by itself,
// and `undo` a button that goes beside the line.
const opensItself = ({ d, asks }) => asks && d.dateStr === todayStr && wantsCheckIn();
const questionAt = row => dayForm.at || (opensItself(row) ? 'feel' : null);
const beforeThis = key => { const all = questionsFor(dayForm.state); return all[all.indexOf(key) - 1] || null; };
const afterThis = key => { const all = questionsFor(dayForm.state); return all[all.indexOf(key) + 1] || null; };

const quietLink = (id, label, more = '') => '<button type="button" class="link quiet" id="' + id + '"' + more + '>' + label + '</button>';
function askHtml(key, row){
  const first = !beforeThis(key), way = !first ? ['back', 'Back'] : opensItself(row) ? ['skip', 'Skip'] : ['cancel', 'Cancel'], before = questionsFor(dayForm.state), soFar = answersInWords(Object.fromEntries(before.slice(0, before.indexOf(key)).map(k=>[k, dayForm.state[k]])));
  return '<div class="panel ask"><div class="ask-head"><h3 tabindex="-1">' + QUESTIONS[key].ask + '</h3>' +
    quietLink('day-ask-out', way[1], ' data-way="' + way[0] + '"') + '</div>' + choicesHtml(key, dayForm.state) +
    (soFar && dayForm.dirty ? '<p class="so-far">' + esc(soFar) + ' so far. Not saved yet.</p>' : '') + (first && row.stored.logged ? quietLink('day-ask-clear', 'Clear check-in') : '') + '</div>';
}
function lineHtml({ d, stored }){
  if(d.dateStr > todayStr) return '<p class="quiet">Check-in opens on the day.</p>';
  const words = stored.logged ? esc(checkInWords(stored)) : d.dateStr === todayStr ? 'How do you feel?' : 'Log a check-in';
  return '<button type="button" class="button" id="day-feel-line">' + (stored.logged ? icon('check', 's') : '') + words + (stored.logged ? '<span class="sr-only">. Change your check-in or add to it</span>' : '') + '</button>';
}
export function checkInRowHtml(row){
  const { d, stored } = row, at = d.dateStr > todayStr ? null : questionAt(row), line = (at ? '' : lineHtml(row)) + (row.undo || '');
  // A finished day whose check-in was changed afterwards.
  const settled = stored.logged && d.readinessScale.source === 'settled' && !changesDay(d) && !hasUpperSpot(d) ? '<p class="quiet">' + esc(d.readinessScale.note) + '</p>' : '';
  return '<div class="part" data-part="feel" id="day-feel" data-is="' + (at || esc('said ' + checkInWords(stored))) + '">' + (at ? askHtml(at, row) : '') +
    (line ? '<div class="day-acts">' + line + '</div>' : '') + settled + '</div>';
}

// ---------- taps ----------
// Each answer is where the last question's was, and after the last one the workout moves up under the
// finger. So the second tap of a double tap does nothing: one in the same spot, this soon after.
const DOUBLE_TAP = 350, SAME_SPOT = 24;   // ms, px
// A click from the keyboard has no place, and no count of its own.
const isTap = e => e.detail > 0;
let lastTap = null, saving = false;
document.addEventListener('click', e=>{
  if(!lastTap || !isTap(lastTap) || !isTap(e) || e.timeStamp - lastTap.timeStamp >= DOUBLE_TAP || Math.hypot(e.clientX - lastTap.clientX, e.clientY - lastTap.clientY) > SAME_SPOT) return;
  e.preventDefault();
  e.stopImmediatePropagation();
}, true);
// The app looks at the date once a minute. In between, a tap here would answer for the day that is over.
let newDay = null;
export function onNewDay(turn){ newDay = turn; }
const isOver = d => d.dateStr === todayStr && toISODate(new Date()) !== todayStr;
export function wireCheckInRow(el, row, redraw){
  const { d, stored } = row, box = $('#day-feel', el);
  // Not while it saves, nor when the answers are another day's by now.
  const wire = (b, act) => { b.onclick = e=>{
    if(saving || dayForm.date !== d.dateStr) return;
    lastTap = e;
    if(isOver(d)) newDay(); else return act(e);
  }; };
  const on = (id, act) => { const b = $(id, box); if(b) wire(b, act); };
  // Only this box is drawn again, so whatever is open or being typed below it stays.
  const show = at => {
    dayForm.at = at;
    const play = watch(el);
    box.outerHTML = checkInRowHtml(row);
    wireCheckInRow(el, row, redraw);
    play();
    focusOnRow(el);
  };
  // Saves with `act`, which draws the day again, and nothing here can be tapped meanwhile.
  const save = async act => {
    saving = true;
    try { await act(async ()=>{ forgetAnswers(); const now = await redraw(); focusOnRow(el); return now; }); } finally { saving = false; }
  };
  // A saved one opens the sheet, with all its answers, the watch numbers and a note.
  on('#day-feel-line', ()=>{ if(!stored.logged){ show('feel'); return; } setOpenReadinessDate(d.dateStr); renderReadinessModal(); });
  on('#day-ask-clear', ()=>{ if(confirm(CLEAR_CHECK_IN)) return save(async drawn => { await clearReadiness(d.dateStr); await drawn(); }); });
  on('#day-ask-out', e=>{
    const { way } = e.currentTarget.dataset;
    if(way === 'back'){ show(beforeThis(questionAt(row))); return; }
    if(way === 'skip') metaSet('checkInSkipped', todayStr);
    dayForm = newForm(d.dateStr, readinessState(stored));
    answersSoFar(dayForm);
    updateTabBadge();
    show(null);
  });
  $$('[data-q]', box).forEach(b=>wire(b, async ()=>{
    const { q, v } = b.dataset;
    setAnswer(dayForm.state, q, v);
    dayForm.dirty = true;
    const next = afterThis(q);
    if(next){ show(next); return; }
    await save(drawn => saveCheckIn(d.dateStr, withAnswers(readinessCache[d.dateStr], dayForm.state), async ()=>{
      sayCheckIn(d.dateStr, (await drawn()).readinessScale);
    }));
  }));
}
// Read out after a check-in. When not to train comes first: the day's own words can say that there is easy work.
export function sayCheckIn(dateStr, readinessScale){
  $('#hp-said').textContent = ['Checked in.'].concat(checkInAdvice(readinessCache[dateStr])).join(' ') + (changesDay({ readinessScale }) || hasUpperSpot({ readinessScale }) ? ' You get ' + readinessEffectText(readinessScale) + '.' : '');
}
// On the question, so that it is read out, or on the line.
export function focusOnRow(el){
  const at = $('#day-feel h3', el) || $('#day-feel-line', el);
  if(at) at.focus({ preventScroll:true });
}
