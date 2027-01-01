// The Progress tab: whether the training is working. Weeks on plan and the training score first, then a row for each page
// behind it, with its number and a small line. The pages are in progress-pages.js. It is for reading, so it has no main button.
import { esc, formatShort, mondayOf } from '../util.js';
import { tests, todayStr } from '../storage/state.js';
import { historyMode } from '../storage/sync.js';
import { landingResult, tierGateStatus } from '../engine/fitness-tests.js';
import { loadWeekData } from '../engine/week.js';
import { sparkHtml } from './chart.js';
import { checkInLines } from './check-in-chart.js';
import { hasStopped, restComesFirst } from './day-end.js';
import { $, $$ } from './dom.js';
import { icon } from './icons.js';
import { watch } from './motion.js';
import { activePanel, openPage } from './panels.js';
import { bestMainLift, historyDays, HISTORY_SHOWN, isProgressPage, liftTrends, scoreLine, stageNow, stageSparkHtml, WAITING } from './progress-pages.js';
import { testLine } from './tests.js';
import { answerOnToday, readWeeks, weeksHtml } from './weeks-on-plan.js';
import { wireWhys } from './why.js';

// Drawn before the player's history had loaded, so it has to be drawn again once it has.
let drawnWaiting = false;
export const noteWaiting = () => { drawnWaiting = historyMode() === 'wait'; };
export const progressWaits = () => drawnWaiting && historyMode() !== 'wait' && (activePanel() === 'progress' || isProgressPage(activePanel()));

// ---------- the rows ----------
// `value` is a number with its `unit`, or `word` one word.
const trendRowHtml = ({ id, title, sub, spark = '', value, unit, word }) => '<button type="button" class="row tap trend" id="progress-' + id + '" data-part="' + id + '"><span class="main"><b>' + title + '</b><span class="quiet">' + esc(sub) + '</span></span>' + spark +
  (value != null ? '<b class="number"><span data-count="' + id + '">' + esc(value) + '</span><small>' + unit + '</small></b>' : word ? '<b class="word">' + esc(word) + '</b>' : '') + icon('chevron-right', 's') + '</button>';
function liftsRow(){
  const lifts = liftTrends(), lift = bestMainLift(lifts) || lifts[0];
  return lift ? { sub: lift.name, spark: sparkHtml(lift.line), value: lift.best.v, unit: 'est. one rep' } : { sub: 'None logged yet' };
}
function testsRow(){
  const key = ['sprint', 'jump'].find(k=>testLine(k).points.length), check = tests.filter(t=>landingResult(t).check).length;
  if(!key) return { sub: check ? 'Landing check done' : 'None done yet' };
  const line = testLine(key), last = line.points[line.points.length - 1];
  return { sub: key === 'sprint' ? '10 m sprint' : 'Broad jump', spark: sparkHtml(line), value: last.say, unit: key === 'sprint' ? 'seconds' : 'inches' };
}
function stageRow(){
  const gate = tierGateStatus(), { name, last } = stageNow();
  return { sub: last ? 'The last stage' : Math.min(gate.prog.gateWeeks, gate.weeksNeeded) + ' of ' + gate.weeksNeeded + ' weeks', spark: stageSparkHtml(), word: name };
}
function checkInsRow(){
  const feel = checkInLines(todayStr).find(l=>l.m.key === 'feel'), last = feel && feel.points[feel.points.length - 1];
  return last ? { sub: 'How you felt', spark: sparkHtml(feel, 1), word: last.say } : { sub: 'None in the last four weeks' };
}
function historyRow(){
  const days = historyDays(), done = days.filter(d=>d.full).length;
  return { sub: 'Last four weeks', spark: days.some(d=>d.state) ? daysSparkHtml(days) : '', value: done, unit: done === 1 ? 'day done' : 'days done' };
}
// Four weeks of days, a week to a line, with the done ones filled.
const daysSparkHtml = days => '<svg class="spark day-spark" viewBox="0 0 72 30" aria-hidden="true">' + days.slice(-HISTORY_SHOWN).map((d, i)=>'<rect' + (d.full ? ' class="full"' : '') + ' x="' + (1 + i % 7 * 10.2) + '" y="' + (1 + Math.floor(i / 7) * 7.5) + '" width="8" height="5.5" rx="2"/>').join('') + '</svg>';

function scoreHtml(held){
  const line = scoreLine(), last = line && line.points[line.points.length - 1];
  const says = !line ? WAITING : held ? 'It waits for the same answer.' : !last ? 'It starts after your first full week.' : '';
  return '<button type="button" class="score" id="progress-score" data-part="score"><span class="score-head"><span class="main"><b class="title-s">Training score</b>' + (says ? '<span class="quiet">' + says + '</span>' : '<span class="quiet">How much of your plan you did</span>') + '</span>' +
      (says ? '' : '<b class="score-number"><span data-count="score">' + last.v + '</span><small>out of 100</small></b>') + icon('chevron-right', 's') + '</span>' +
    (says || line.points.length < 2 ? '' : sparkHtml(line, Infinity, true) + '<span class="chart-foot"><span>' + formatShort(line.from) + '</span><span>' + formatShort(line.to) + '</span></span>') + '</button>';
}

// ---------- the tab ----------
export async function renderProgress(){
  const el = $('#panel-progress'), monday = mondayOf(todayStr);
  if(!el.childElementCount) el.innerHTML = '<h2 class="sr-only">Progress</h2>';
  const data = await loadWeekData(monday), d = data.week.days.find(x=>x.dateStr === todayStr);
  if(activePanel() !== 'progress' || monday !== mondayOf(todayStr)) return;   // another page was asked for meanwhile, or a new week began
  noteWaiting();
  const weeks = readWeeks(data), play = watch(el), rows = { lifts: ['Lifts', liftsRow], tests: ['Tests', testsRow], stage: ['Your stage', stageRow], 'check-ins': ['Check-ins', checkInsRow], history: ['History', historyRow] };
  el.innerHTML = '<h2 class="sr-only">Progress</h2>' + weeksHtml(weeks, restComesFirst(d) || hasStopped(d), false) + scoreHtml(weeks && weeks.held) +
    '<div class="trends">' + Object.entries(rows).map(([id, [title, row]])=>trendRowHtml({ id, title, ...row() })).join('') + '</div>';
  $$('button[id^="progress-"]', el).forEach(b=>{ b.onclick = ()=>openPage(b.id.slice('progress-'.length)); });
  $$('[data-weeks-ask]', el).forEach(b=>{ b.onclick = answerOnToday; });
  wireWhys(el);
  play();
}
