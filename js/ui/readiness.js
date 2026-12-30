// The check-in: its questions, its sheet and what it saves. The sheet opens from the first row of the status card
// on Today (status-card.js), and from a day in Plan.
import { esc, parseISODate, toISODate } from '../util.js';
import { clearReadiness, DEFAULT_READINESS, readinessCache, todayStr } from '../storage/state.js';
import { limitsActive } from '../engine/limits.js';
import { answersInWords, changesDay, checkInAdvice, FEEL_WORDS, followUps, getReadinessScale, hasUpperSpot, nextQuestion, opensLimits, SORE_WORDS } from '../engine/readiness.js';
import { readinessEffectText } from '../engine/volume.js';
import { logCheckIn } from '../engine/week.js';
import { $, $$, focusBack, ignoreNextTap, toast } from './dom.js';
import { cautionList, icon, remark } from './icons.js';
import { openLimitsEditor } from './limits.js';
import { glideTo, watch } from './motion.js';
import { rerenderActive, sheetClosed, sheetOpened } from './panels.js';
import { skipCheckIn } from './status-card.js';
import { stepperHtml, wireSteppers } from './steppers.js';
import { openReadinessDate, setOpenReadinessDate } from './view.js';
import { hasWatchNumbers, numbersName, scoreHelp, startOfLine, WATCH_FIELDS, watchBoxes, watchIsSet } from './watch-names.js';

// ---------- the questions ----------
// Two taps, plus one when soreness is 3 or lower and one when either answer is 1.
const rated = words => words.map((label, i)=>({ value:i + 1, label }));
export const QUESTIONS = {
  feel: { ask:'How do you feel?', options:rated(FEEL_WORDS), need:'How do you feel? Tap an answer.' },
  freshness: { ask:'How sore are you?', options:rated(SORE_WORDS), need:'How sore are you? Tap an answer.' },
  soreWhere: { ask:'All over, or one spot?', need:'One more tap: sore all over, or in one spot?', options:[
    { value:'all', label:'All over' }, { value:'leg', label:'One spot: hip, leg or foot' }, { value:'upper', label:'One spot: back or upper body' }] },
  cause: { ask:'Is it pain or illness?', need:'One more tap: is it pain or illness?', options:[
    { value:'neither', label:'Neither, just run down' }, { value:'pain', label:'Pain or an injury' }, { value:'ill', label:'I\'m ill' }] }
};
const isRating = key => key === 'feel' || key === 'freshness';
// The ones that apply to the answers so far, in the order they are asked.
export const questionsFor = state => { const more = followUps(state); return Object.keys(QUESTIONS).filter(k=>more[k] !== false); };
// `value` as the button has it. A follow-up that no longer applies loses its answer.
export function setAnswer(state, key, value){
  state[key] = isRating(key) ? Number(value) : value;
  const more = followUps(state);
  Object.keys(more).forEach(k=>{ if(!more[k]) state[k] = null; });
}
// For the row on Today: how the player feels, and the one thing that matters most beside it.
export function shortCheckIn(r){
  const said = answersInWords(r).split(', ').map(s=>s.replace(/.* in one spot$/, 'sore spot'));
  return (said.length > 2 ? [said[0], said[2]] : said).join(', ') || 'Checked in';
}
// Read out after a check-in. When not to train comes first: the day's own words can say that there is easy work.
export function sayCheckIn(dateStr, readinessScale){
  $('#hp-said').textContent = ['Checked in.'].concat(checkInAdvice(readinessCache[dateStr])).join(' ') + (changesDay({ readinessScale }) || hasUpperSpot({ readinessScale }) ? ' You get ' + readinessEffectText(readinessScale) + '.' : '');
}
// The form's copy of a check-in: only the fields it still has, and only answers it knows.
export function readinessState(stored){
  const s = {};
  Object.keys(DEFAULT_READINESS).forEach(k=>{ if(k !== 'logged') s[k] = stored && stored[k] !== undefined ? stored[k] : DEFAULT_READINESS[k]; });
  Object.keys(QUESTIONS).forEach(k=>{ if(!QUESTIONS[k].options.some(o=>o.value === s[k])) s[k] = null; });
  s.note = s.note || '';
  return s;
}
const take = (state, keys) => Object.fromEntries(keys.map(k=>[k, state[k]]));
// A saved check-in with new answers, or with new watch numbers and notes, and the rest as it was: another
// device may have added to it since the screen was drawn.
export const withAnswers = (stored, state) => Object.assign(readinessState(stored), take(state, Object.keys(QUESTIONS)));
// `opened` is what the sheet had when it opened: only what was changed in it is saved.
export const withExtras = (stored, state, opened) => Object.assign(readinessState(stored), take(state, WATCH_FIELDS.concat('note').filter(k=>state[k] !== opened[k])));
export const choicesHtml = (key, state) => '<div class="choices ' + (isRating(key) ? 'five' : 'stack') + '" role="group" aria-label="' + QUESTIONS[key].ask + '">' +
  QUESTIONS[key].options.map(o=>'<button type="button" class="choice" aria-pressed="' + (state[key] === o.value) + '" data-q="' + key + '" data-v="' + o.value + '">' + esc(o.label) + '</button>').join('') + '</div>';
const questionsHtml = state => questionsFor(state).map(k=>'<div class="field" data-part="ask ' + k + '"><span>' + QUESTIONS[k].ask + '</span>' + choicesHtml(k, state) + '</div>').join('');

// ---------- watch numbers and notes ----------
const NUMBER_BOXES = {
  watchScore: {step:1, min:0, max:100, def:60, sub:'0-100'},
  sleep: {step:0.25, min:0, max:14, def:7.5, digits:2, sub:'hours'},
  hrv: {step:1, min:5, max:250, def:50, sub:'ms'},
  restingHr: {step:1, min:30, max:120, def:55, sub:'bpm'},
  avgStress: {step:1, min:0, max:100, def:30, sub:'0-100'}
};
function watchHtml(state, dateStr){
  const boxes = watchBoxes(state, dateStr);
  if(!boxes.length) return '';
  const number = ({ key, label }) => {
    const note = key === 'watchScore' ? scoreHelp(dateStr) : '';
    return '<div class="field"><span>' + label + '</span>' + stepperHtml(key, state[key], Object.assign({ nullable:true, aria:label }, NUMBER_BOXES[key])) + (note ? '<p class="quiet">' + note + '</p>' : '') + '</div>';
  };
  return '<p class="quiet">Charted in Progress. These numbers never change the plan: only your answers do.' + (watchIsSet() ? '' : ' Say which watch you have in <b>You</b> to see its own names here.') + '</p>' +
    boxes.map(number).join('');
}
const noteHtml = state => '<label class="field"><span>Notes</span><textarea class="input" data-rf="note" maxlength="1000" placeholder="Energy, niggles, what went well…">' + esc(state.note) + '</textarea></label>';
export function readinessFormHtml(state, dateStr = todayStr){
  const numbers = watchHtml(state, dateStr);
  return '<div class="fields" data-rf="questions">' + questionsHtml(state) + '</div>' +
    '<div class="field hp-ex-tip" data-rf="preview" data-part="preview"></div>' +
    (numbers && '<details class="hp-details"' + (hasWatchNumbers(state) ? ' open' : '') + '><summary>' + icon('chevron-right', 's') + startOfLine(numbersName(dateStr)) + ' (optional)</summary><div class="fields">' + numbers + '</div></details>') +
    noteHtml(state);
}
export const adviceHtml = r => cautionList(checkInAdvice(r));
function wireReadinessForm(ctx, state){
  const box = $('[data-rf="questions"]', ctx), note = $('[data-rf="note"]', ctx);
  const preview = ()=>{
    const p = $('[data-rf="preview"]', ctx), waiting = nextQuestion(state);
    if(!p) return;
    if(waiting === 'feel' || waiting === 'freshness'){ p.innerHTML = '<span class="quiet">Answer both to see what you get. With no check-in it is the full session.</span>'; return; }
    const band = getReadinessScale(Object.assign({}, state, {logged:true}));
    const says = '<b>You get ' + readinessEffectText(band) + '.</b>';
    p.innerHTML = (changesDay({ readinessScale: band }) || band.upper ? remark(says) : says) + adviceHtml(state);
  };
  wireSteppers(ctx, state);
  const wireQuestions = ()=> $$('[data-q]', box).forEach(btn=>{
    btn.onclick = (e)=>{
      e.stopPropagation();
      const { q, v } = btn.dataset;
      setAnswer(state, q, v);
      const play = watch(ctx);
      box.innerHTML = questionsHtml(state);
      wireQuestions();
      const again = $('[data-q="' + q + '"][data-v="' + v + '"]', box);
      if(again) again.focus({ preventScroll:true });
      preview();
      play();
    };
  });
  if(box) wireQuestions();
  note.oninput = (e)=>{ state.note = e.target.value.slice(0, 1000); };
  // Keep the text box above the on-screen keyboard.
  note.addEventListener('focus', ()=>{ setTimeout(()=>{ try { glideTo(note, 'center'); } catch(e){} }, 150); });
  preview();
}
// Saves the answers, or says which tap is missing and returns false. `redraw` runs once they are
// saved. One sore spot or pain today then opens the injury limits, unless some are set.
export async function saveCheckIn(dateStr, state, redraw){
  const missing = nextQuestion(state);
  if(missing){ toast(QUESTIONS[missing].need, 'warn'); return false; }
  await logCheckIn(dateStr, state);
  await redraw();
  if(dateStr === todayStr && opensLimits(state) && !limitsActive()){
    openLimitsEditor('Today\'s check-in is saved. If this may last past today, mark what hurts here and the plan works around it until you clear it. If it\'s only for today, tap Cancel.');
  }
  return true;
}

export const CLEAR_CHECK_IN = 'Clear this day\'s check-in, with its numbers, notes and session effort?';

// ---------- the sheet ----------
export function openCheckIn(dateStr){ setOpenReadinessDate(dateStr); renderReadinessModal(); }
// The app looks at the date once a minute. In between, *Save* on today's check-in would answer for the day that is over.
let newDay = null, dropSheetNow = null;
export function onNewDay(turn){ newDay = turn; }
const isOver = dateStr => dateStr === todayStr && toISODate(new Date()) !== todayStr;
// Closes it without saving, when the day it is for is over.
export function dropCheckIn(){ if(dropSheetNow) dropSheetNow(); }
export function renderReadinessModal(){
  const modal = $('#hp-readiness-modal'), dateStr = openReadinessDate;
  if(!dateStr) return;
  const opener = document.activeElement, stored = readinessCache[dateStr] || {}, state = readinessState(stored), body = $('#hp-readiness-body'), clear = $('#hp-readiness-clear');
  const opened = Object.assign({}, state), title = $('#hp-readiness-title');
  $('#hp-readiness-date').textContent = parseISODate(dateStr).toLocaleDateString(undefined,{weekday:'long', month:'long', day:'numeric'});
  body.innerHTML = readinessFormHtml(state, dateStr);
  body.scrollTop = 0;
  wireReadinessForm(body, state);

  const isChanged = () => JSON.stringify(state) !== JSON.stringify(opened);
  const hide = ()=>{ modal.classList.remove('open'); setOpenReadinessDate(null); dropSheetNow = null; focusBack(opener); };
  const close = ()=>{ hide(); sheetClosed(); };
  // Every way out asks first: someone who has just said that they are ill or hurt mustn't lose it.
  const mayGo = () => !isChanged() || confirm('Your check-in isn\'t saved. Discard it?');
  const leave = ()=>{ if(mayGo()) close(); };
  const onBack = ()=>{ if(mayGo()) hide(); else sheetOpened(onBack); };   // the phone's Back
  dropSheetNow = ()=>{ if(isChanged()) toast('That day is over, so its check-in wasn\'t saved.', 'warn'); close(); };
  const done = async said =>{
    close();
    await rerenderActive();
    if(said) sayCheckIn(dateStr, getReadinessScale(readinessCache[dateStr]));
  };
  $('#hp-readiness-save').onclick = async (e)=>{
    e.stopPropagation();
    ignoreNextTap(e);   // the injury limits may open under the finger, and Today has a button there
    if(isOver(dateStr)){ newDay(); return; }
    if(!await saveSheet(dateStr, state, opened, !!stored.logged, done)) return;
    toast('Check-in saved.', 'success');
  };
  clear.style.display = stored.logged ? '' : 'none';
  clear.onclick = async (e)=>{
    e.stopPropagation();
    if(isOver(dateStr)){ newDay(); return; }
    if(!confirm(CLEAR_CHECK_IN)) return;
    await clearReadiness(dateStr);
    await done();
  };
  // On today, that is a no to checking in, so the dot on the tab goes.
  $('#hp-readiness-cancel').onclick = (e)=>{
    e.stopPropagation();
    ignoreNextTap(e);
    if(!mayGo()) return;
    if(!stored.logged && dateStr === todayStr) skipCheckIn();
    close();
  };
  modal.onclick = (e)=>{ if(e.target === modal) leave(); };
  modal.onkeydown = (e)=>{ if(e.key === 'Escape') leave(); };
  modal.classList.add('open');
  title.focus({ preventScroll:true });
  sheetOpened(onBack);
}
// A saved check-in whose answers weren't touched gets only its new numbers and note, and asks nothing again.
export async function saveSheet(dateStr, state, opened, wasLogged, done){
  const now = readinessCache[dateStr], changed = !wasLogged || !(now && now.logged) || Object.keys(QUESTIONS).some(k=>state[k] !== opened[k]);
  if(changed) return saveCheckIn(dateStr, withExtras(withAnswers(now, state), state, opened), ()=>done(true));
  await logCheckIn(dateStr, withExtras(now, state, opened));
  await done();
  return true;
}
