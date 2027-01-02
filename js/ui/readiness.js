// The check-in: its questions, its sheet and what it saves. The sheet opens from the first row of the status card
// on Today (status-card.js), and from a day in Plan.
import { esc, parseISODate, toISODate } from '../util.js';
import { clearReadiness, DEFAULT_READINESS, readinessCache, takeBackReadiness, todayStr } from '../storage/state.js';
import { limitsActive } from '../engine/limits.js';
import { answersInWords, changesDay, checkInAdvice, FEEL_WORDS, followUps, getReadinessScale, hasUpperSpot, nextQuestion, opensLimits, SORE_WORDS } from '../engine/readiness.js';
import { readinessEffectText } from '../engine/volume.js';
import { logCheckIn } from '../engine/week.js';
import { $, $$, focusBack, ignoreNextTap, offerUndo, toast } from './dom.js';
import { cautionList, icon, remark } from './icons.js';
import { openLimitsEditor } from './limits.js';
import { glideTo, watch } from './motion.js';
import { rerenderActive, sheetClosed, sheetOpened } from './panels.js';
import { choose, lower, raise } from './sheet.js';
import { skipCheckIn } from './status-card.js';
import { stepperHtml, wireSteppers } from './steppers.js';
import { openReadinessDate, setOpenReadinessDate } from './view.js';
import { hasWatchNumbers, numbersName, scoreHelp, startOfLine, WATCH_FIELDS, watchBoxes, watchIsSet } from './watch-names.js';

// ---------- the questions ----------
// Two answers, plus one when soreness is 3 or lower and one when either answer is 1.
const rated = words => words.map((label, i)=>({ value:i + 1, label }));
export const QUESTIONS = {
  feel: { ask:'How do you feel?', options:rated(FEEL_WORDS) },
  freshness: { ask:'How sore are you?', options:rated(SORE_WORDS) },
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
  $('#said').textContent = ['Checked in.'].concat(checkInAdvice(readinessCache[dateStr])).join(' ') + (changesDay({ readinessScale }) || hasUpperSpot({ readinessScale }) ? ' You get ' + readinessEffectText(readinessScale) + '.' : '');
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
    '<div class="field tip" data-rf="preview" data-part="preview"></div>' +
    (dateStr === todayStr ? '<div class="check-in-limits"><button type="button" class="button plain" id="check-in-limits" data-open-limits>' + icon('bandage', 's') + 'Injured or hurting? Set limits</button></div>' : '') +
    (numbers && '<details class="details"' + (hasWatchNumbers(state) ? ' open' : '') + '><summary>' + icon('chevron-right', 's') + startOfLine(numbersName(dateStr)) + ' (optional)</summary><div class="fields">' + numbers + '</div></details>') +
    noteHtml(state);
}
export const adviceHtml = r => cautionList(checkInAdvice(r));
// `answered` runs after each answer, and `noted` after a number or the note is changed.
function wireReadinessForm(ctx, state, answered, noted){
  const box = $('[data-rf="questions"]', ctx), note = $('[data-rf="note"]', ctx);
  const preview = ()=>{
    const p = $('[data-rf="preview"]', ctx), waiting = nextQuestion(state);
    if(!p) return;
    if(isRating(waiting)){ p.innerHTML = '<span class="quiet">Your last answer saves it. With no check-in you get the full session.</span>'; return; }
    const band = getReadinessScale(Object.assign({}, state, {logged:true}));
    const says = '<b>You get ' + readinessEffectText(band) + '.</b>';
    p.innerHTML = (waiting ? '<b>' + QUESTIONS[waiting].need + '</b>' : changesDay({ readinessScale: band }) || band.upper ? remark(says) : says) + adviceHtml(state);
  };
  wireSteppers(ctx, state, noted);
  const draw = ()=>{
    box.innerHTML = questionsHtml(state);
    wireQuestions();
    preview();
  };
  const wireQuestions = ()=> $$('[data-q]', box).forEach(btn=>{
    btn.onclick = (e)=>{
      e.stopPropagation();
      ignoreNextTap(e);   // the sheet grows, closes or gives way to the limits, so something else is under the finger
      const { q, v } = btn.dataset, asked = questionsFor(state);
      setAnswer(state, q, v);
      const play = watch(ctx);
      draw();
      const again = $('[data-q="' + q + '"][data-v="' + v + '"]', box);
      if(again) again.focus({ preventScroll:true });
      play();
      const waiting = nextQuestion(state);
      if(waiting && asked.indexOf(waiting) < 0) glideTo($('[data-part="ask ' + waiting + '"]', box), 'nearest');
      answered();
    };
  });
  wireQuestions();
  note.oninput = (e)=>{ state.note = e.target.value.slice(0, 1000); };
  note.onchange = noted;
  // Keep the text box above the on-screen keyboard.
  note.addEventListener('focus', ()=>{ setTimeout(()=>{ try { glideTo(note, 'center'); } catch(e){} }, 150); });
  preview();
  return draw;
}

const LIMITS_WHY = 'Today\'s check-in is saved. If this may last past today, mark what hurts here and the plan works around it until you clear it. If it\'s only for today, tap Cancel.';

// ---------- saving ----------
const ANSWERS = Object.keys(QUESTIONS), EXTRAS = WATCH_FIELDS.concat('note');
const differ = (a, b, keys) => keys.some(k=>a[k] !== b[k]);
// Saves what was changed in the sheet since `opened`. Answers wait until the last one is there, and one that wasn't
// touched is never saved again: another device may have changed it. `extrasOnly` leaves them alone altogether. Returns
// whether there was anything to save.
export async function saveSheet(dateStr, state, opened, extrasOnly){
  const now = readinessCache[dateStr], logged = !!(now && now.logged), answers = !extrasOnly && !nextQuestion(state) && (!logged || differ(state, opened, ANSWERS));
  if(!answers && !(logged && differ(state, opened, EXTRAS))) return false;
  await logCheckIn(dateStr, withExtras(answers ? withAnswers(now, state) : now, state, opened));
  return true;
}
// Takes back the answers saved last. `before` is the check-in as it was.
export async function undoCheckIn(dateStr, before){
  if(before.logged) await logCheckIn(dateStr, withAnswers(readinessCache[dateStr], before));
  else await takeBackReadiness(dateStr);
  if(sheetNow && sheetNow.dateStr === dateStr) sheetNow.undone();
  if(dropLimits) dropLimits();
  await rerenderActive();
  $('#said').textContent = 'Check-in undone.';
}
let dropLimits = null;    // the limits that the last answers opened, for undoing both

// ---------- the sheet ----------
export function openCheckIn(dateStr){ setOpenReadinessDate(dateStr); renderReadinessModal(); }
// The app looks at the date once a minute. In between, an answer to today's check-in would be for the day that is over.
let newDay = null, sheetNow = null;
export function onNewDay(turn){ newDay = turn; }
const isOver = dateStr => dateStr === todayStr && toISODate(new Date()) !== todayStr;
// Closes it when the day it is for is over. An unfinished one isn't saved.
export function dropCheckIn(){ if(sheetNow) sheetNow.drop(); }
// A first check-in closes with its last answer. One that is changed stays open, and each change is saved at once.
export function renderReadinessModal(){
  const el = $('#check-in-sheet'), dateStr = openReadinessDate;
  if(!dateStr) return;
  const opener = document.activeElement, stored = readinessCache[dateStr] || {}, first = !stored.logged, state = readinessState(stored), body = $('#check-in-body'), clear = $('#check-in-clear'), cancel = $('#check-in-cancel');
  const asked = Object.assign({}, state);
  let saved = Object.assign({}, state), isOpen = true, saving = Promise.resolve();
  $('#check-in-date').textContent = parseISODate(dateStr).toLocaleDateString(undefined,{weekday:'long', month:'long', day:'numeric'});
  body.innerHTML = readinessFormHtml(state, dateStr);

  // One after the other, each with what is on the screen by then.
  const save = extrasOnly => saving = saving.then(async ()=>{
    const now = Object.assign({}, state), opened = saved;
    saved = extrasOnly || nextQuestion(now) ? Object.assign({}, saved, take(now, EXTRAS)) : now;
    return saveSheet(dateStr, now, opened, extrasOnly);
  });
  const isUnfinished = () => differ(state, saved, ANSWERS) || (first && differ(state, saved, EXTRAS));
  const hide = ()=>{
    if(!isOpen) return;
    isOpen = false;
    lower(el); setOpenReadinessDate(null); sheetNow = null;
    if(!first && differ(state, saved, EXTRAS)) save(true);
    focusBack(opener);
  };
  const close = ()=>{ if(!isOpen) return; hide(); sheetClosed(onBack); };
  // Pain or one sore spot today opens the injury limits, unless some are set.
  const askLimits = ()=>{ if(dateStr === todayStr && opensLimits(saved) && differ(saved, asked, ANSWERS) && !limitsActive() && !$('#limits-sheet').classList.contains('open')) dropLimits = openLimitsEditor(LIMITS_WHY); };
  // Every way out asks first: someone who has just said that they are ill or hurt mustn't lose it.
  // `goes` runs only if the sheet is still open by then: at midnight one that is for today closes by itself.
  const mayGo = async goes => { if((!isUnfinished() || await choose('Leave your check-in?', '<p>It isn\'t finished, so your answers won\'t be saved.</p>',
    [{ label: 'Keep going', value: false, cls: 'do', out: true }, { label: 'Leave without saving', value: true, cls: 'plain' }])) && isOpen) goes(); };
  const gone = ()=>{ close(); if(!first) askLimits(); };
  const leave = ()=>mayGo(gone);
  // The phone's Back has closed it already, unless there is something to ask.
  const onBack = ()=>{ if(isUnfinished()){ sheetOpened(onBack); leave(); return; } hide(); if(!first) askLimits(); };
  const answered = async ()=>{
    if(!isOpen || nextQuestion(state) || !differ(state, saved, ANSWERS)) return;
    if(isOver(dateStr)){ newDay(); return; }
    const before = Object.assign({}, readinessCache[dateStr]);
    await save();
    if(first) close();
    await rerenderActive();
    sayCheckIn(dateStr, getReadinessScale(readinessCache[dateStr]));
    offerUndo('Checked in: ' + shortCheckIn(readinessCache[dateStr]), ()=>undoCheckIn(dateStr, before));
    if(first) askLimits();
  };
  const redraw = wireReadinessForm(body, state, answered, ()=>{ if(!first) save(true); });
  sheetNow = { dateStr,
    drop: ()=>{ if(isUnfinished()) toast('That day is over, so its check-in wasn\'t saved.', 'warn'); close(); },
    // One that was the first is gone altogether, so its sheet starts over the next time.
    undone: ()=>{ if(!readinessCache[dateStr].logged){ close(); return; } Object.assign(state, take(readinessState(readinessCache[dateStr]), ANSWERS)); saved = Object.assign({}, saved, take(state, ANSWERS)); redraw(); } };
  clear.style.display = first ? 'none' : '';
  clear.onclick = async ()=>{
    if(isOver(dateStr)){ newDay(); return; }
    if(!await choose('Clear this check-in?', '<p>Its answers, numbers and note go, and how hard the day was.</p>',
      [{ label: 'Clear it', value: true, cls: 'plain' }, { label: 'Keep it', value: false, cls: 'do', out: true }]) || !isOpen) return;
    await saving;
    saved = Object.assign({}, state);
    close();
    await clearReadiness(dateStr);
    await rerenderActive();
  };
  cancel.textContent = first ? 'Cancel' : 'Done';
  cancel.onclick = e=>{
    ignoreNextTap(e);
    mayGo(()=>{
      if(first && dateStr === todayStr) skipCheckIn();   // a no to checking in, so the dot on the tab goes
      gone();
    });
  };
  raise(el, leave);
  sheetOpened(onBack);
}
