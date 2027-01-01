// The landing check and the fitness tests on screen: what they have shown, when to take them, the card on Today and the form.
import { addDays, esc, formatShort, mondayOf } from '../util.js';
import { loadDateStatus, readinessCache, saveTests, tests, todayStr } from '../storage/state.js';
import {
  BOX_DRILLS, boxOpen, CHECK_DRILLS, drillsResult, dueNote, isTestDay, JUDGES, landingResult, lastCheck, makeResult, ready,
  resultToday, testsClosed, testsDue, tierGateStatus
} from '../engine/fitness-tests.js';
import { JUMP_SESSIONS_REQUIRED } from '../engine/build.js';
import { isAdvanced, legsLimited } from '../engine/limits.js';
import { loadWeekData } from '../engine/week.js';
import { renderBank } from './bank.js';
import { lineChartHtml, wireCharts } from './chart.js';
import { saidHurtToday } from './day-end.js';
import { $, $$, toast } from './dom.js';
import { icon, remark } from './icons.js';
import { answersHtml, noticeHtml } from './notices.js';
import { activePanel, goBack, openPage, rerenderActive } from './panels.js';
import { stepperHtml, wireSteppers } from './steppers.js';
import { keepReasons, wireWhys } from './why.js';

// ---------- the gate, in words ----------
export function gateNote(gate){
  const stage = gate.stage === 'advanced' ? 'Advanced' : 'Build';
  if(ready(gate) && gate.checkMet) return 'You have everything for ' + stage + '. It starts ' + (gate.last.date === todayStr ? 'tomorrow' : 'next time your data has synced') + '.';
  if(legsLimited()) return 'Not yet in ' + stage + '. The landing check waits while a limit is set on your legs, or a leg exercise is skipped.';
  const jumps = stage === 'Advanced' && gate.weeksMet && gate.liftsMet && gate.sessionsMet ? 'What is left is ' + JUMP_SESSIONS_REQUIRED + ' days with Build\'s one-leg jumps in six weeks. They need a day with no hard practice or game on either side. ' : '';
  if(gate.checkMet) return 'Your landing check is clean. ' + (jumps.trim() || 'The training is what is left.');
  return 'Not yet in ' + stage + '. ' + (ready(gate) ? 'What is left is a ' + (gate.clean ? 'new ' : '') + 'clean landing check' + (stage === 'Advanced' ? ', with the two box drills.' : '.')
    : stage === 'Advanced' ? jumps +
      'The landing check\'s two box drills open once you have the weeks, lifting and landing sessions, and jumps.' : 'It also needs a clean landing check.');
}

// ---------- when ----------
// Today in the week's plan, with its rows.
export async function planForTests(){
  // Kept, in case the day changes while this loads. Two weeks ahead, to name the next clear day.
  const today = todayStr;
  for(let i = 1; i <= 15; i++) await loadDateStatus(addDays(today, i));
  const data = await loadWeekData(mondayOf(today));
  return { d: data.week.days.find(x=>x.dateStr === today), rows: data.rowsByDate[today] || [] };
}
// Why not today, or ''. What the player was told hurts is known on the screen only.
const HURTS = 'Not today: something hurts. Test when nothing does and you feel fresh.';
export const testsShut = d => testsClosed(d) || (saidHurtToday() ? HURTS : '');
// The tests take the place of the day's sprints, so once those are begun the day has had its speed work.
const speedBegun = rows => rows.some(r=>r.color === 'red' && r.checked);
const isGoodDay = (d, rows) => isTestDay(d) && !testsShut(d) && !speedBegun(rows);
const IN_PLACE = 'in place of that day\'s sprints, jumps and landing drills';
// The card on Today, on a good day for what is due.
export const testDayHtml = (d, rows = []) => !isGoodDay(d, rows) ? '' : noticeHtml('test-day', 'Good day to test', '<p>' + esc(dueNote(testsDue())) +
  (readinessCache[todayStr] && readinessCache[todayStr].logged ? '' : ' Check in first: test only if you feel fresh.') + ' Warm up as planned, then do it in place of today\'s sprints, jumps and landing drills, and tick those.</p>' +
  answersHtml([['data-open-tests', 'Open the landing check and tests']]));
export const openTests = () => openPage('test-form');

// ---------- the page ----------
const landingWords = t => { const r = landingResult(t); return !r.check ? '—' : r.check === 'unclean' ? 'Not clean' : r.box === 'clean' ? 'Clean, with box' : 'Clean'; };
const SHOWN = 6;
const byDate = () => tests.slice().sort((a, b)=>a.date.localeCompare(b.date));
// The chart's points for 'sprint' or 'jump'. One a day: the last that was saved.
export function testLine(key){
  const days = new Map(byDate().filter(t=>Number(t[key])).map(t=>[t.date, Number(t[key])]));
  const points = [...days].map(([date, v])=>({ date, v, say: key === 'sprint' ? v.toFixed(2) : String(v), unit: key === 'sprint' ? 's' : 'in' }));
  return { points, from: points.length ? points[0].date : todayStr, to: todayStr, flip: key === 'sprint' };
}
function testChart(key, label){
  const line = testLine(key), { points } = line, best = points.slice().sort((a, b)=>key === 'sprint' ? a.v - b.v : b.v - a.v)[0];
  return points.length ? lineChartHtml({ key, label, ...line, ends: Array(2).fill(points.length > 1 ? 'Best ' + best.say + ' ' + best.unit : '') }) : '';
}
function resultsHtml(){
  const rows = byDate().reverse().filter(t=>t.sprint || t.jump || landingResult(t).check).slice(0, SHOWN);
  return rows.length < 2 ? '' : '<details class="details"><summary>' + icon('chevron-right', 's') + 'Show all results</summary><div class="table-box" tabindex="0" role="region" aria-label="All results"><table class="table"><tr><th>Date</th><th>10 m</th><th>Broad jump</th><th>Landings</th></tr>' +
    rows.map(t=>'<tr><td>' + formatShort(t.date) + '</td><td>' + (t.sprint ? Number(t.sprint).toFixed(2) + ' s' : '—') + '</td><td>' + (t.jump ? esc(Number(t.jump)) + ' in' : '—') + '</td><td>' + landingWords(t) + '</td></tr>').join('') + '</table></div></details>';
}
export function testsPageHtml({ d, rows }){
  const due = testsDue(), closed = testsShut(d), good = isGoodDay(d, rows), today = resultToday(), check = lastCheck(todayStr), begun = !closed && !today && speedBegun(rows);
  keepReasons('tests', 'What the tests are for', ['The landing check decides when harder jumps are safe. The 10 m sprint and the broad jump only show your progress: they unlock nothing.',
    'Changes under about 5% are probably noise. On both charts, a higher line is better.']);
  const when = closed || (today ? landingResult(today).check === 'unclean' ? 'Logged today. Landings stay low and on two feet until your next check.' : 'Logged today.' : good ? 'Today is a good day for it.' : begun ? 'You have begun today\'s speed work. If that was the tests, log them. If not, wait for the next speed day.' : due ? 'Today will say when it is a good day: a speed day at full size.' : 'Nothing is due, but you can test today.');
  const button = today ? 'Correct today\'s results' : closed ? closed === HURTS ? 'Log a landing that wasn\'t clean' : '' : testDraft && testDraft.on === todayStr && wasAnswered(testDraft) ? 'Go on with the tests' : begun ? 'Log results' : 'Test now';
  return '<div class="page-lead"><p><b>' + esc([dueNote(due), when].filter(Boolean).join(' ')) + '</b></p>' + '<button type="button" class="round" data-why="tests" aria-haspopup="dialog" aria-label="What the tests are for">' + icon('info-circle') + '</button></div>' +
    (closed || begun || today ? '' : '<p>After your warm-up, while fresh, and ' + IN_PLACE + '.</p>') +
    (button && !(good && !today) ? '<div class="acts"><button type="button" class="button" id="tests-open">' + button + '</button></div>' : '') +
    (testChart('sprint', '10 m sprint') + testChart('jump', 'Broad jump') || '<p class="quiet">No sprint or jump logged yet.</p>') +
    '<div class="row"><span class="main"><b>Landing check</b><span class="quiet">' + (check ? formatShort(check.date) : 'Not done yet') + '</span></span>' + (check ? '<b class="word">' + landingWords(check) + '</b>' : '') + '</div>' +
    resultsHtml() +
    (good && !today ? '<div class="dock"><button type="button" class="button main" id="tests-open">' + button + '</button></div>' : '');
}
export function wireTestsPage(el){
  const open = $('#tests-open', el);
  if(open) open.onclick = openTests;
  wireCharts(el);
  wireWhys(el);
}

// ---------- the form ----------
const SPRINT_HOW = 'Three sprints from a standing start on flat grass or turf, with 2–3 minutes between. Log the best. Time it from slow-motion video or a timing app: a stopwatch is too rough over 10 m.';
const JUMP_HOW = 'Three jumps off both feet, with a minute between, each landed and held. Measure from your toes to the back of your heels, and log the best.';
const NUMBERS = ['sprint', 'jump'];
// What was answered since the form was first opened today, by 'drills.snap', 'box.box1', 'by', 'sprint' or 'jump'. The rest is
// what is saved, so another device's answers stay. `seen` is what was saved when it was opened, and `closed` why the tests are
// shut, or ''. Null once it is saved. In memory only.
let testDraft = null;
const savedAnswers = old => {
  const { drills = {}, box = {}, by = null } = (old && old.landing) || {}, out = { by, sprint: old ? old.sprint : null, jump: old ? old.jump : null };
  Object.keys(drills || {}).forEach(k=>{ out['drills.' + k] = drills[k]; });
  Object.keys(box || {}).forEach(k=>{ out['box.' + k] = box[k]; });
  return out;
};
const wasAnswered = draft => Object.keys(draft.touched).some(k=>draft.touched[k] != null);
// The draft for today, with what is saved read again. One from yesterday goes, and the player is told.
export function followTests(closed = ''){
  if(testDraft && testDraft.on !== todayStr){
    if(wasAnswered(testDraft)) toast('A new day has started, so what you typed for the tests is gone.', 'warn', 8000);
    testDraft = null;
  }
  const saved = savedAnswers(resultToday());
  if(!testDraft) testDraft = { on: todayStr, touched: {}, seen: saved };
  testDraft.closed = closed;
  // A landing that another device says was not clean is not put right by an answer given before that arrived.
  Object.keys(saved).filter(k=>saved[k] === false && testDraft.seen[k] !== false).forEach(k=>{ delete testDraft.touched[k]; testDraft.seen[k] = false; });
  return readDraft();
}
// Once the tests are shut, an answer that can't be logged any more is not on the form and holds nothing up.
function readDraft(){
  const { touched, closed } = testDraft, old = resultToday(), form = readTests(touched, old);
  return !closed ? form : readTests(Object.fromEntries(Object.entries(touched).filter(([k])=>k === 'by' || logged(form, k))), old);
}
// What the form holds and what it comes to.
function readTests(touched, old){
  const now = { ...savedAnswers(old), ...touched };
  const group = name => Object.fromEntries(Object.keys(now).filter(k=>k.startsWith(name + '.') && now[k] != null).map(k=>[k.slice(name.length + 1), now[k]]));
  const drills = group('drills'), asksBox = boxOpen() && drillsResult(CHECK_DRILLS, drills) === 'clean', box = asksBox ? group('box') : {};
  const given = Object.keys(drills).length > 0, boxGiven = Object.keys(box).length > 0, result = landingResult({ landing: { drills, box: boxGiven ? box : null } });
  const before = lastCheck(addDays(todayStr, -1));
  return { old, now, touched, drills, box, given, boxGiven, asksBox, result, jumpOpen: (given ? result.check : landingResult(before).check) === 'clean' };
}
// Closed, a result from earlier today can be corrected but not added to. One landing that wasn't clean is always taken: it is
// what takes harder jumps out.
const logged = ({ old, touched, now }, key) => savedAnswers(old)[key] != null || (key in touched && /^(?:drills|box)\./.test(key) && (now[key] === false || !!(old && old.landing)));
const opensForm = (closed, form) => !closed || closed === HURTS || !!form.old || form.result.check === 'unclean';
const shownDrills = (closed, form, group, drills) => closed && closed !== HURTS ? drills.filter(x=>logged(form, group + '.' + x.key)) : drills;

// `late` is a day on which something hurts: the landing that wasn't clean is all that is asked for.
const testDrillHtml = (group, x, late) => '<div class="test-drill" role="group" aria-label="' + x.name + (x.legs ? ', each leg' : '') + '"><h4 class="heading">' + x.name + (x.legs ? ', each leg' : '') + '</h4><p>' + x.how + '</p>' +
  '<div class="choices">' + [['true', 'Clean'], ['false', 'Not clean']].slice(late ? 1 : 0).map(([v, label])=>'<button type="button" class="choice" id="test-' + x.key + '-' + v + '" data-drill="' + group + '.' + x.key + '" data-v="' + v + '" aria-pressed="false">' + label + '</button>').join('') + '</div></div>';
export function testFormHtml(closed, form){
  if(!opensForm(closed, form)) return remark(esc(closed));
  const five = shownDrills(closed, form, 'drills', CHECK_DRILLS), boxes = shownDrills(closed, form, 'box', BOX_DRILLS), asks = key => !closed || logged(form, key);
  const late = (group, x) => closed === HURTS && !logged(form, group + '.' + x.key);
  return (closed ? remark(esc(closed) + (form.old ? ' You can still correct what you logged today.' : ' If a landing wasn\'t clean, mark it: harder jumps then wait.')) :
      '<p><b>After your warm-up, while fresh, and ' + IN_PLACE + '.</b> Leave out anything you don\'t do today.</p>') +
    (five.length ? '<section><h3 class="title-s">Landing check</h3>' +
      '<p>Be honest: it protects your knees. <b>Clean means three landings in a row,</b> on each leg where it says so: quiet, knees over your toes, and held for 3 seconds. Have someone watch, or film it in slow motion from the front and the side. The video stays on your phone. <b>If one isn\'t clean, mark it and stop there.</b></p>' +
      five.map(x=>testDrillHtml('drills', x, late('drills', x))).join('') + '</section>' : '') +
    (boxes.length ? '<section id="test-box" data-part="box"><h3 class="title-s">Box drills, for Advanced</h3><p>Use something sturdy, and measure it. A stair is often 15 to 18 cm, and a bench is usually too high.</p>' + boxes.map(x=>testDrillHtml('box', x, late('box', x))).join('') + '</section>' : '') +
    '<section id="test-by" role="group" aria-labelledby="test-by-title"><h4 class="heading" id="test-by-title">Who judged the landings?</h4><p>Someone else is a better judge than you are.</p><div class="choices stack">' +
      JUDGES.map(j=>'<button type="button" class="choice" id="test-by-' + j.key + '" data-by="' + j.key + '" aria-pressed="false">' + j.label + '</button>').join('') + '</div></section>' +
    (asks('sprint') ? '<section><h3 class="title-s">10 m sprint</h3><p>' + SPRINT_HOW + '</p>' + stepperHtml('sprint', form.now.sprint, {step:0.01, min:1.3, max:4, digits:2, def:2, sub:'sec', aria:'10 metre sprint, seconds'}) + '</section>' : '') +
    (asks('jump') ? '<section><h3 class="title-s">Broad jump</h3><div id="test-jump"><p>' + JUMP_HOW + '</p>' + stepperHtml('jump', form.now.jump, {step:1, min:20, max:150, def:84, sub:'in', aria:'Broad jump, inches'}) + '</div><p class="quiet" id="test-no-jump">Opens once your landing check is clean.</p></section>' : '') +
    '<div class="dock"><button type="button" class="button main" id="test-save">Save results</button></div>';
}
function paintForm(el){
  const form = readDraft();
  $$('[data-drill]', el).forEach(b=>b.setAttribute('aria-pressed', String(String(form.now[b.dataset.drill]) === b.dataset.v)));
  $$('[data-by]', el).forEach(b=>b.setAttribute('aria-pressed', String(b.dataset.by === form.now.by)));
  const show = (id, on) => { const x = $(id, el); if(x) x.hidden = !on; };
  show('#test-box', form.asksBox);
  show('#test-by', form.given);
  show('#test-jump', form.jumpOpen);
  show('#test-no-jump', !form.jumpOpen);
}
export function wireTestForm(el){
  const typed = { ...savedAnswers(resultToday()), ...testDraft.touched }, answerTest = change => { Object.assign(testDraft.touched, change); paintForm(el); };
  $$('[data-drill]', el).forEach(b=>{ b.onclick = ()=>{
    const { drill, v } = b.dataset, now = readTests(testDraft.touched, resultToday()).now[drill];
    answerTest({ [drill]: String(now) === v ? undefined : v === 'true' });
  }; });
  $$('[data-by]', el).forEach(b=>{ b.onclick = ()=>answerTest({ by: b.dataset.by }); });
  // The boxes write what is typed at once, and only what was touched counts as an answer.
  const boxes = {};
  NUMBERS.forEach(k=>Object.defineProperty(boxes, k, { get: ()=>typed[k], set: v=>{ typed[k] = v; testDraft.touched[k] = v; } }));
  wireSteppers(el, boxes);
  const save = $('#test-save', el);
  if(save) save.onclick = saveResults;
  paintForm(el);
}
let savingTests = false;
async function saveResults(){
  if(savingTests) return;
  savingTests = true;
  try {
    const closed = testsShut((await planForTests()).d), yesterday = testDraft && testDraft.on !== todayStr, form = followTests(closed), { old, now, drills, box, given, boxGiven, result } = form;
    // Said already, by followTests.
    if(yesterday){ await rerenderActive(); return; }
    if(!opensForm(closed, form)){ toast(closed, 'warn', 8000); await rerenderActive(); return; }
    if(given && (!result.check || (boxGiven && !result.box))){ toast('Answer every landing drill, or clear them all. One that wasn\'t clean is enough to stop there.', 'warn'); return; }
    if(given && !now.by){ toast('Say who judged the landings.', 'warn'); return; }
    // Clean landings can't be added once the day is closed, and nor can a number.
    const lands = given && (!closed || !!(old && old.landing) || result.check === 'unclean'), keeps = key => !closed || (old && old[key]) ? now[key] : null;
    const sprint = keeps('sprint'), jump = form.jumpOpen ? keeps('jump') : null;
    if(!lands && !sprint && !jump && !old){ toast('Nothing to save yet.', 'warn'); return; }
    const entry = makeResult(old, { sprint, jump, landing: lands ? { by: now.by, drills, box: boxGiven ? box : null } : null });
    // By id: a sync may have replaced the list meanwhile.
    const at = tests.findIndex(t=>old && t.id === old.id);
    if(at >= 0) tests.splice(at, 1);
    tests.push(entry);
    testDraft = null;
    await saveTests();
    renderBank();
    if(activePanel() === 'test-form') goBack();
    const saved = landingResult(entry), next = tierGateStatus();
    toast(saved.check === 'unclean' ? 'Saved. Landings stay low and on two feet for two weeks, then check again. Harder jumps wait until it is clean.'
      : !isAdvanced() && ready(next) && next.checkMet ? 'Clean. ' + (next.stage === 'advanced' ? 'Advanced' : 'Build') + ' starts tomorrow.' : 'Results saved.', 'success', 8000);
  } finally { savingTests = false; }
}
