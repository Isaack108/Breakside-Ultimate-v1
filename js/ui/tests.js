// The landing check and fitness tests on screen: the gate's progress, past results, when to
// test, and the form.
import { addDays, esc, mondayOf } from '../util.js';
import { loadDateStatus, readinessCache, saveTests, tests, todayStr } from '../storage/state.js';
import {
  BOX_DRILLS, boxOpen, CHECK_DRILLS, drillsResult, dueNote, isTestDay, JUDGES, landingResult, LANDING_SESSIONS_REQUIRED, lastCheck, makeResult, ready,
  resultToday, testsClosed, testsDue, tierGateStatus
} from '../engine/fitness-tests.js';
import { BUILD_STEPS, JUMP_SESSIONS_REQUIRED, nextStep, openSteps, stepsWait } from '../engine/build.js';
import { isAdvanced, isBuild, legsLimited } from '../engine/limits.js';
import { BUILD_WEEKS_REQUIRED } from '../engine/scoring.js';
import { loadWeekData } from '../engine/week.js';
import { renderBank } from './bank.js';
import { $, $$, toast } from './dom.js';
import { banner, icon } from './icons.js';
import { rerenderActive } from './panels.js';
import { stepperHtml, wireSteppers } from './steppers.js';

// ---------- the gate and the tests, in words ----------
export function gateRowsHtml(gate){
  const cell = (k, v, met) => '<div class="hp-kv"><div class="k">' + k + '</div><div class="v' + (met ? ' hp-good' : '') + '">' + (met ? icon('check', 's') : '') + '<span>' + v + '</span></div></div>';
  const check = landingResult(gate.last);
  return cell('Trained weeks', gate.prog.gateWeeks + ' / ' + gate.weeksNeeded, gate.prog.gateWeeks >= gate.weeksNeeded) +
    (gate.stage === 'advanced' ? cell('Of them in Build', gate.prog.buildWeeks + ' / ' + BUILD_WEEKS_REQUIRED, gate.prog.buildWeeks >= BUILD_WEEKS_REQUIRED) : '') +
    cell('Lifting sessions', gate.lifts + ' / ' + gate.liftsNeeded, gate.liftsMet) +
    cell('Landing sessions', gate.landings + ' / ' + LANDING_SESSIONS_REQUIRED, gate.sessionsMet) +
    (gate.stage === 'advanced' && !isAdvanced() ? cell('One-leg jump days, last 6 weeks', gate.jumps + ' / ' + JUMP_SESSIONS_REQUIRED, gate.jumpsMet) : '') +
    cell('Landing check', !check.check ? 'Not done' : check.check === 'unclean' ? 'Not clean yet' : check.box === 'clean' ? 'Clean, with box' : 'Clean', check.check === 'clean');
}
export function gateNote(gate){
  const stage = gate.stage === 'advanced' ? 'Advanced' : 'Build';
  if(ready(gate) && gate.checkMet) return 'You have everything for ' + stage + '. It starts ' + (gate.last.date === todayStr ? 'tomorrow' : 'next time your data has synced') + '.';
  if(legsLimited()) return 'Not yet in ' + stage + '. The landing check waits while a limit is set on your legs, or a leg exercise is skipped.';
  return 'Not yet in ' + stage + '. ' + (ready(gate) ? 'What is left is a ' + (gate.clean ? 'new ' : '') + 'clean landing check' + (stage === 'Advanced' ? ', with the two box drills.' : '.')
    : stage === 'Advanced' ? (gate.weeksMet && gate.liftsMet && gate.sessionsMet ? 'What is left is ' + JUMP_SESSIONS_REQUIRED + ' days with Build\'s one-leg jumps in six weeks. They need a day with no hard practice or game on either side. ' : '') +
      'The landing check\'s two box drills open once you have the weeks, lifting and landing sessions, and jumps.' : 'It also needs a clean landing check.');
}
// What Build has added so far, and what comes next.
export function buildStepsHtml(){
  if(!isBuild()) return '';
  if(stepsWait(addDays(todayStr, 1))) return '<div class="hp-sub">Nothing new joins the plan until your landing check is clean and you have done four landing sessions.</div>';
  const open = openSteps(todayStr), next = nextStep(todayStr);
  return '<ul class="hp-step-list">' + BUILD_STEPS.map(s=>'<li class="' + (open.indexOf(s.key) >= 0 ? 'hp-good">' + icon('check', 's') + '<span><span class="sr-only">Started: </span>' : 'quiet">' + icon('lock', 's') + '<span>') + esc(s.label.charAt(0).toUpperCase() + s.label.slice(1)) +
      (s === next ? (open.indexOf(s.key) >= 0 ? ' — new now' : ' — next') : '') + '</span></li>').join('') + '</ul>' +
    '<div class="hp-sub">One new kind of work at most joins each week, once you have done the one before. None starts in the five days before a tournament' + (next && next.key === 'fast' ? '. Faster flying sprints also need two relaxed flying sessions in the last six weeks' : '') + '.</div>';
}
const landingText = t => { const r = landingResult(t); return !r.check ? '—' : r.check === 'unclean' ? 'Not yet' : r.box === 'clean' ? 'Clean + box' : 'Clean'; };
export function testsTableHtml(){
  const rows = tests.filter(t=>t.sprint || t.jump || landingResult(t).check).sort((a, b)=>b.date.localeCompare(a.date)).slice(0, 6);
  if(!rows.length) return '<div class="hp-sub">Nothing logged yet.</div>';
  return '<table class="hp-mini-table"><tr><th>Date</th><th>10 m</th><th>Broad jump</th><th>Landings</th></tr>' + rows.map(t=>
    '<tr><td class="mono">' + esc(t.date) + '</td><td class="mono">' + (t.sprint ? Number(t.sprint).toFixed(2) + ' s' : '—') + '</td><td class="mono">' +
      (t.jump ? esc(Number(t.jump)) + ' in' : '—') + '</td><td>' + landingText(t) + '</td></tr>').join('') + '</table>' +
    (rows.length > 1 ? '<div class="hp-sub">Changes under about 5% are probably noise.</div>' : '');
}
async function todaysPlan(){
  // Kept, in case the day changes while this loads. Two weeks ahead, to name the next clear day.
  const today = todayStr;
  for(let i = 1; i <= 15; i++) await loadDateStatus(addDays(today, i));
  return (await loadWeekData(mondayOf(today))).week.days.find(d=>d.dateStr === today);
}
export async function showTestsWhen(el){
  const d = await todaysPlan(), box = $('#hp-tests-when', el);
  if(!box) return;
  const due = testsDue(), closed = testsClosed(d);
  box.innerHTML = [dueNote(due), closed || (due ? (isTestDay(d) ? 'Today is a good day for it.' : 'Today will say when it is a good day: a speed day at full size.') : '')].filter(Boolean).map(esc).join(' ');
}

// The card on Today, on a good day for what is due.
export const testDayHtml = d => !isTestDay(d) ? '' : '<div class="hp-ref-card"><h3>Good day to test</h3><div class="hp-sub" style="margin-top:0">' + esc(dueNote(testsDue())) +
  (readinessCache[todayStr] && readinessCache[todayStr].logged ? '' : ' Check in first: test only if you feel fresh.') + ' Warm up as planned, then do it in place of today\'s sprints, jumps and landing drills, and tick those.</div>' +
  '<div class="hp-btn-row"><button class="hp-btn primary" id="hp-dv-tests">Open the landing check and tests</button></div></div>';

// ---------- render: the landing check and tests ----------
export async function openTests(){
  renderTestForm(testsClosed(await todaysPlan()), resultToday());
  $('#hp-test-modal').classList.add('open');
}
const SPRINT_HOW = 'Three sprints from a standing start on flat grass or turf, with 2–3 minutes between. Log the best. Time it from slow-motion video or a timing app: a stopwatch is too rough over 10 m.';
const JUMP_HOW = 'Three jumps off both feet, with a minute between, each landed and held. Measure from your toes to the back of your heels, and log the best.';
// When the form is closed, a result logged earlier today can be corrected, but not added to.
function renderTestForm(closed, old){
  const openedOn = todayStr, fixing = !!closed && !!old;
  const modal = $('#hp-test-modal'), body = $('#hp-test-body'), saveBtn = $('#hp-test-save');
  const landing = (old && old.landing) || {}, canBox = boxOpen(), before = lastCheck(addDays(todayStr, -1));
  const state = { sprint: old ? old.sprint : null, jump: old ? old.jump : null };
  const answers = Object.assign({}, landing.drills), box = Object.assign({}, landing.box);
  let by = landing.by || null;
  const close = ()=> modal.classList.remove('open');
  $('#hp-test-cancel').onclick = close;
  modal.onclick = (e)=>{ if(e.target === modal) close(); };
  saveBtn.style.display = closed && !fixing ? 'none' : '';
  if(closed && !fixing){ body.innerHTML = banner('info', esc(closed)); return; }

  const drill = (x, group) => '<div class="hp-field"><div class="hp-readiness-label">' + x.name + (x.legs ? ', each leg' : '') + '</div><div class="hp-readiness-note" style="margin:0 0 8px">' + x.how + '</div>' +
    '<div class="hp-readiness-buttons" role="radiogroup" aria-label="' + x.name + '">' + [['true', 'Clean'], ['false', 'Not clean']].map(([v, label])=>
      '<button type="button" role="radio" class="hp-readiness-btn-option" data-group="' + group + '" data-drill="' + x.key + '" data-v="' + v + '">' + label + '</button>').join('') + '</div></div>';
  // What is on the form: everything, or only what was logged.
  const asks = (drills, logged) => fixing ? drills.filter(x=>logged && logged[x.key] !== undefined) : drills;
  const five = asks(CHECK_DRILLS, landing.drills), boxes = asks(BOX_DRILLS, landing.box), hide = logged => fixing && !logged ? ' style="display:none"' : '';
  body.innerHTML = (fixing ? banner('info', esc(closed) + ' You can still correct what you logged today.') : '') +
    '<p class="hp-lim-intro"' + hide(false) + '>After your warm-up, while fresh. Leave out anything you don\'t do today.</p>' +
    '<div' + hide(five.length) + '><div class="hp-lim-group">Landing check</div>' +
    '<p class="hp-lim-intro"><b>Clean means three landings in a row,</b> on each leg where it says so: quiet, knees over your toes, and held for 3 seconds. Have someone watch, or film it in slow motion from the front and the side. The video stays on your phone. If one isn\'t clean, mark it and stop there.</p>' +
    five.map(x=>drill(x, 'five')).join('') + '</div>' +
    '<div id="hp-test-box">' + '<div class="hp-lim-group">Box drills, for Advanced</div>' +
      '<p class="hp-lim-intro">Use something sturdy, and measure it. A stair is often 15 to 18 cm, and a bench is usually too high.</p>' + boxes.map(x=>drill(x, 'box')).join('') + '</div>' +
    '<div class="hp-field" id="hp-test-by"><div class="hp-readiness-label">Who judged the landings?</div><div class="hp-readiness-buttons stack" role="group" aria-label="Who judged the landings?">' +
      JUDGES.map(j=>'<button type="button" class="hp-readiness-btn-option" data-by="' + j.key + '">' + j.label + '</button>').join('') + '</div>' +
      '<div class="hp-readiness-note">Someone else is a better judge than you are.</div></div>' +
    '<div' + hide(old && old.sprint) + '><div class="hp-lim-group">10 m sprint</div>' +
    '<div class="hp-field"><div class="hp-readiness-note" style="margin:0 0 8px">' + SPRINT_HOW + '</div>' + stepperHtml('sprint', state.sprint, {step:0.01, min:1.3, max:4, digits:2, def:2, sub:'sec', aria:'10 metre sprint, seconds'}) + '</div></div>' +
    '<div' + hide(old && old.jump) + '><div class="hp-lim-group">Broad jump for distance</div>' +
    '<div class="hp-field" id="hp-test-jump"><div class="hp-readiness-note" style="margin:0 0 8px">' + JUMP_HOW + '</div>' + stepperHtml('jump', state.jump, {step:1, min:20, max:150, def:84, sub:'in', aria:'Broad jump, inches'}) + '</div>' +
    '<div class="hp-readiness-note" id="hp-test-nojump">Opens once your landing check is clean.</div></div>';
  wireSteppers(body, state);

  const given = ()=> Object.keys(answers).length || Object.keys(box).length;
  const result = ()=> landingResult({ landing: { drills: answers, box: boxShown() ? box : null } });
  const boxShown = ()=> canBox && boxes.length > 0 && drillsResult(CHECK_DRILLS, answers) === 'clean';
  const jumpOpen = ()=> (given() ? result().check : landingResult(before).check) === 'clean';
  const paint = ()=>{
    $$('[data-drill]', body).forEach(b=>{
      const on = String((b.dataset.group === 'box' ? box : answers)[b.dataset.drill]) === b.dataset.v;
      b.classList.toggle('selected', on); b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    $$('[data-by]', body).forEach(b=> b.classList.toggle('selected', b.dataset.by === by));
    $('#hp-test-box', body).style.display = boxShown() ? '' : 'none';
    $('#hp-test-by', body).style.display = given() ? '' : 'none';
    $('#hp-test-jump', body).style.display = jumpOpen() ? '' : 'none';
    $('#hp-test-nojump', body).style.display = jumpOpen() ? 'none' : '';
  };
  $$('[data-drill]', body).forEach(b=>{ b.onclick = ()=>{
    const set = b.dataset.group === 'box' ? box : answers, v = b.dataset.v === 'true';
    if(set[b.dataset.drill] === v) delete set[b.dataset.drill]; else set[b.dataset.drill] = v;
    paint();
  }; });
  $$('[data-by]', body).forEach(b=>{ b.onclick = ()=>{ by = b.dataset.by; paint(); }; });
  paint();

  saveBtn.onclick = async ()=>{
    if(todayStr !== openedOn){ close(); toast('A new day has started. Open the form again.', 'warn'); return; }
    const boxGiven = boxShown() && Object.keys(box).length > 0;
    if(given() && (!result().check || (boxGiven && !result().box))){ toast('Answer every landing drill, or clear them all. One that wasn\'t clean is enough to stop there.', 'warn'); return; }
    if(given() && !by){ toast('Say who judged the landings.', 'warn'); return; }
    const jump = jumpOpen() ? state.jump : null;
    if(!given() && !state.sprint && !jump && !old){ toast('Nothing to save yet.', 'warn'); return; }
    const entry = makeResult(old, { sprint: state.sprint, jump, landing: given() ? { by, drills: answers, box: boxGiven ? box : null } : null });
    // By id: a sync may have replaced the list while the form was open.
    const at = tests.findIndex(t=>old && t.id === old.id);
    if(at >= 0) tests.splice(at, 1);
    tests.push(entry);
    await saveTests();
    close();
    renderBank();
    await rerenderActive();
    const saved = landingResult(entry), next = tierGateStatus();
    toast(saved.check === 'unclean' ? 'Saved. Landings stay low and on two feet for two weeks, then check again. Harder jumps wait until it is clean.'
      : !isAdvanced() && ready(next) && next.checkMet ? 'Clean. ' + (next.stage === 'advanced' ? 'Advanced' : 'Build') + ' starts tomorrow.' : 'Results saved.', 'success', 8000);
  };
}
