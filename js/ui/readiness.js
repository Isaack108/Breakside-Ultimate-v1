// The check-in form, shared by the Today view and the week view's dialog.
import { esc, parseISODate } from '../util.js';
import { clearReadiness, DEFAULT_READINESS, readinessCache, todayStr } from '../storage/state.js';
import { limitsActive } from '../engine/limits.js';
import { changesDay, checkInAdvice, followUps, getReadinessScale, nextQuestion, opensLimits, rating } from '../engine/readiness.js';
import { readinessEffectText } from '../engine/volume.js';
import { logCheckIn } from '../engine/week.js';
import { $, $$, toast } from './dom.js';
import { caution, cautionList, icon } from './icons.js';
import { openLimitsEditor } from './limits.js';
import { glideTo, watch } from './motion.js';
import { rerenderActive } from './panels.js';
import { stepperHtml, wireSteppers } from './steppers.js';
import { openReadinessDate, setOpenReadinessDate } from './view.js';

// ---------- readiness form (shared by the Today tab and the week-view modal) ----------
// Two taps, plus one when soreness is 3 or lower and one when either answer is 1.
const FEEL_WORDS = ['Awful', 'Low', 'Okay', 'Good', 'Great'], SORE_WORDS = ['Very sore', 'Sore', 'A bit', 'Barely', 'Not sore'];
const rated = words => words.map((label, i)=>({ value:i + 1, label }));
const QUESTIONS = {
  feel: { ask:'How do you feel?', options:rated(FEEL_WORDS), need:'How do you feel? Tap 1 to 5.' },
  freshness: { ask:'How sore are you?', options:rated(SORE_WORDS), need:'How sore are you? Tap 1 to 5.' },
  soreWhere: { ask:'All over, or one spot?', need:'One more tap: sore all over, or in one spot?', options:[
    { value:'all', label:'All over' }, { value:'leg', label:'One spot: hip, leg or foot' }, { value:'upper', label:'One spot: back or upper body' }] },
  cause: { ask:'Is it pain or illness?', need:'One more tap: is it pain or illness?', options:[
    { value:'neither', label:'Neither, just run down' }, { value:'pain', label:'Pain or an injury' }, { value:'ill', label:'I\'m ill' }] }
};
// What an answer says in words, for the summary.
export function answerText(key, value){
  const o = QUESTIONS[key].options.find(x=>x.value === value);
  return o ? (rating(value) ? value + '/5 ' : '') + o.label : null;
}
// Both in one line: "Good, barely sore".
export function checkInWords(r){
  const word = key => (answerText(key, r[key]) || '').replace(/^\d\/5 /, ''), sore = word('freshness').toLowerCase();
  return [word('feel'), sore && !/sore$/.test(sore) ? sore + ' sore' : sore].filter(Boolean).join(', ') || 'Checked in';
}
// The form's copy of a check-in: only the fields it still has, and only answers it knows.
export function readinessState(stored){
  const s = {};
  Object.keys(DEFAULT_READINESS).forEach(k=>{ if(k !== 'logged') s[k] = stored && stored[k] !== undefined ? stored[k] : DEFAULT_READINESS[k]; });
  Object.keys(QUESTIONS).forEach(k=>{ if(!answerText(k, s[k])) s[k] = null; });
  s.note = s.note || '';
  return s;
}
function questionsHtml(state){
  const more = followUps(state);
  return Object.keys(QUESTIONS).filter(k=>more[k] !== false).map(k=>{
    const q = QUESTIONS[k], isRating = k === 'feel' || k === 'freshness';
    return '<div class="hp-readiness-field" data-part="ask ' + k + '"><div class="hp-readiness-label" id="hp-ask-' + k + '">' + q.ask + '</div>' +
      '<div class="hp-readiness-buttons' + (isRating ? ' five' : '') + '" role="radiogroup" aria-labelledby="hp-ask-' + k + '">' +
      q.options.map(o=>'<button type="button" role="radio" class="hp-readiness-btn-option' + (state[k] === o.value ? ' selected' : '') +
        '" aria-checked="' + (state[k] === o.value) + '" data-q="' + k + '" data-v="' + o.value + '">' +
        (isRating ? '<b>' + o.value + '</b>' : '') + esc(o.label) + '</button>').join('') + '</div></div>';
  }).join('');
}
export function readinessFormHtml(state){
  const field = (label, inner, note) => '<div class="hp-readiness-field"><div class="hp-readiness-label">' + label + '</div>' +
    inner + (note ? '<div class="hp-readiness-note">' + note + '</div>' : '') + '</div>';
  const fromWatch = (label, key, opts, note) => field(label, stepperHtml(key, state[key], Object.assign({ nullable:true, aria:label }, opts)), note);
  const has = k => state[k] != null;
  return '<div data-rf="questions">' + questionsHtml(state) + '</div>' +
    '<div class="hp-ex-tip" style="margin:0 0 12px" data-rf="preview" data-part="preview"></div>' +
    '<details class="hp-details"' + (['watchScore', 'sleep', 'hrv', 'restingHr', 'avgStress'].some(has) ? ' open' : '') + '><summary>' + icon('chevron-right', 's') + 'From your watch (optional)</summary>' +
      '<div class="hp-readiness-note" style="margin:0 0 12px">Charted in Progress. These numbers never change the plan: only your two answers do.</div>' +
      fromWatch('Readiness score', 'watchScore', {step:1, min:0, max:100, def:60, sub:'0-100'}, 'Any watch\'s own score, such as Body Battery when you woke up, WHOOP recovery or Oura readiness.') +
      '<div class="hp-grid2">' +
        fromWatch('Sleep last night', 'sleep', {step:0.25, min:0, max:14, def:7.5, digits:2, sub:'hours'}) +
        fromWatch('Overnight HRV', 'hrv', {step:1, min:5, max:250, def:50, sub:'ms'}) +
        fromWatch('Resting heart rate', 'restingHr', {step:1, min:30, max:120, def:55, sub:'bpm'}) +
        fromWatch('Average stress', 'avgStress', {step:1, min:0, max:100, def:30, sub:'0-100'}) +
      '</div>' +
    '</details>' +
    field('Notes', '<textarea class="hp-textarea" data-rf="note" aria-label="Notes" maxlength="1000" placeholder="Energy, niggles, what went well…">' + esc(state.note) + '</textarea>');
}
export const adviceHtml = r => cautionList(checkInAdvice(r));
export function wireReadinessForm(ctx, state, onChange){
  const preview = ()=>{
    const p = $('[data-rf="preview"]', ctx), waiting = nextQuestion(state);
    if(!p) return;
    if(waiting === 'feel' || waiting === 'freshness'){ p.innerHTML = '<span class="quiet">Two taps set the day. Skip them and you get the full session.</span>'; return; }
    const band = getReadinessScale(Object.assign({}, state, {logged:true}));
    const says = '<b>You get ' + readinessEffectText(band) + '.</b>';
    p.innerHTML = (changesDay({ readinessScale: band }) || band.upper ? caution(says) : says) + adviceHtml(state);
  };
  const changed = ()=>{ preview(); if(onChange) onChange(); };
  wireSteppers(ctx, state, changed);
  const box = $('[data-rf="questions"]', ctx);
  const wireQuestions = ()=> $$('[data-q]', box).forEach(btn=>{
    btn.onclick = (e)=>{
      e.stopPropagation();
      const { q, v } = btn.dataset;
      state[q] = q === 'feel' || q === 'freshness' ? Number(v) : v;
      // A follow-up that no longer applies loses its answer.
      const more = followUps(state);
      Object.keys(more).forEach(k=>{ if(!more[k]) state[k] = null; });
      const play = watch(ctx);
      box.innerHTML = questionsHtml(state);
      wireQuestions();
      const again = $('[data-q="' + q + '"][data-v="' + v + '"]', box);
      if(again) again.focus({ preventScroll:true });
      changed();
      play();
    };
  });
  wireQuestions();
  const note = $('[data-rf="note"]', ctx);
  if(note){
    note.oninput = (e)=>{ state.note = e.target.value.slice(0, 1000); if(onChange) onChange(); };
    // Keep the text box above the on-screen keyboard.
    note.addEventListener('focus', ()=>{ setTimeout(()=>{ try { glideTo(note, 'center'); } catch(e){} }, 150); });
  }
  preview();
}
// Saves the form, or says which tap is missing and returns false. `redraw` runs once it is
// saved. One sore spot or pain today then opens the injury limits, unless some are set.
export async function saveCheckIn(dateStr, state, redraw){
  const missing = nextQuestion(state);
  if(missing){ toast(QUESTIONS[missing].need, 'warn'); return false; }
  await logCheckIn(dateStr, state);
  toast('Check-in saved.', 'success');
  await redraw();
  if(dateStr === todayStr && opensLimits(state) && !limitsActive()){
    openLimitsEditor('Today\'s check-in is saved. If this may last past today, mark what hurts here and the plan works around it until you clear it. If it\'s only for today, tap Cancel.');
  }
  return true;
}

// ---------- render: readiness modal (week view) ----------
export function renderReadinessModal(){
  const modal = $('#hp-readiness-modal');
  const dateStr = openReadinessDate;
  if(!dateStr) return;
  const state = readinessState(readinessCache[dateStr]);
  const body = $('#hp-readiness-body');
  $('#hp-readiness-date').textContent = parseISODate(dateStr).toLocaleDateString(undefined,{weekday:'long', month:'long', day:'numeric'});
  body.innerHTML = readinessFormHtml(state) +
    '<div class="hp-readiness-note" style="margin:8px 0 12px;">With no check-in you get the full session.</div>';
  wireReadinessForm(body, state, null);

  const close = ()=>{ modal.classList.remove('open'); setOpenReadinessDate(null); };
  $('#hp-readiness-save').onclick = async (e)=>{
    e.stopPropagation();
    await saveCheckIn(dateStr, state, async ()=>{ close(); await rerenderActive(); });
  };
  $('#hp-readiness-clear').onclick = async (e)=>{
    e.stopPropagation();
    await clearReadiness(dateStr);
    close();
    await rerenderActive();
  };
  $('#hp-readiness-cancel').onclick = (e)=>{ e.stopPropagation(); close(); };
  modal.onclick = (e)=>{ if(e.target === modal) close(); };
  modal.classList.add('open');
}
