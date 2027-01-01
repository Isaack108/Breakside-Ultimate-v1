// Plan's week: how it is and why, and its seven days along the flight path. A day opens its page (today.js), and the main
// button opens the games and practices (edit-week.js). The words come from week-words.js.
import { addDays, esc, mondayOf } from '../util.js';
import {
  checklistCache, isDayLocked, loadDayPlan, overridesCache, planCache, readinessCache, saveDayChecklist, saveDayOverrides, settings, todayStr, unfreezeDay
} from '../storage/state.js';
import { practiceNotes } from '../engine/check-in.js';
import { adviceFor, checkInAdvice, lowWeeksAdvice } from '../engine/readiness.js';
import { throwsWait, tookThrowsNote } from '../engine/throwing.js';
import { returnWaits } from '../engine/time-away.js';
import { annotateRows, loadWeekData } from '../engine/week.js';
import { hasStopped, restComesFirst } from './day-end.js';
import { daySizeHtml } from './day-level.js';
import { $, $$, ignoreNextTap, toast } from './dom.js';
import { caution, cautionList, icon, pillarIcon } from './icons.js';
import { watch } from './motion.js';
import { openPage } from './panels.js';
import { checkRest } from './player.js';
import { dropSheet, openSheet } from './sheet.js';
import { statusCardHtml, weekRows } from './status-card.js';
import { setWeekAnchor, weekAnchor } from './view.js';
import { dayInWords, nextWorkDay, weekLevel, weekName, weekSpan, weekTally } from './week-words.js';
import { wireWhys } from './why.js';

// A pillar's name when it isn't an icon's.
const PILLAR_MARKS = ['red', 'orange', 'blue', 'skill', 'prevention', 'green'];
// With `opens` false it is only to look at: setup shows the week before there is a Plan to go to.
export function weekDayHtml(d, rows, ifBetter, opens = true){
  const w = dayInWords(d, rows, ifBetter), id = 'week-' + d.dateStr;
  const mark = w.done ? icon('check') : PILLAR_MARKS.indexOf(w.mark) >= 0 ? pillarIcon(w.mark) : icon(w.mark, 's');
  const badges = (w.limited ? icon('bandage', 's') + '<span class="sr-only">Within your injury limits</span>' : '') + (w.kept ? icon('lock', 's') + '<span class="sr-only">Workout kept</span>' : '');
  return '<li class="stop' + (w.passed ? ' done' : '') + (w.today ? ' today' : '') + '" data-part="' + id + '" data-ticked="' + w.done + '" data-is="' + esc(w.title + w.says) + '" data-dose="' + w.big + '">' +
    '<div class="line"><span class="node' + (w.done ? ' full' : '') + '">' + mark + '</span>' +
    (opens ? '<button type="button" class="line-open" id="' + id + '" data-day="' + d.dateStr + '">' : '<div class="line-open">') + '<span class="line-name"><span class="quiet">' + (w.today ? '<span class="now">Today</span> ' : '') + esc(w.when) + '</span>' +
      '<b>' + esc(w.title) + badges + '</b>' + (w.says ? '<span class="quiet">' + esc(w.says) + '</span>' : '') + '</span>' +
      (w.big ? '<span class="number">' + w.big + '<small>' + esc(w.unit) + '</small></span>' : '') + (opens ? '</button>' : '</div>') + '</div></li>';
}
const tallyHtml = tally => '<div class="tally"><span class="quiet">Exercises done</span>' + tally.map(({ color, done, total })=>'<span>' + pillarIcon(color, 's') + '<b><span data-count="' + color + '">' + done + '</span>/' + total + '</b><span class="sr-only"> done</span></span>').join('') + '</div>';

// What someone must do, or not do, today: the same as Today says, and in sight here too.
function adviceToday(d, stored){
  // Someone can be ill and hurt. The two lists share lines, which show once.
  const { why } = (settings.timeAway || {})[todayStr] || {}, advice = [checkInAdvice(stored), hasStopped(d) ? adviceFor('pain') : [], adviceFor(why === 'injured' ? 'pain' : why)].flat();
  return cautionList(Array.from(new Set(advice))) +
    practiceNotes(d, restComesFirst(d)).filter(n=>n.safety).map(n=>caution('<b>' + esc([n.does, n.more].filter(Boolean).join(' ')) + '</b>')).join('') +
    returnWaits(d.back).map(n=>caution(esc(n))).join('') + (tookThrowsNote(d) && throwsWait(d) ? caution(tookThrowsNote(d)) : '');
}

// The first day with work after one that someone ill or hurt should rest on. From a Sunday that is in the week after it.
async function lookFirst({ days }, rowsByDate){
  if(days[6].dateStr <= todayStr || days[0].dateStr > addDays(todayStr, 7)) return null;
  const own = await loadWeekData(mondayOf(todayStr)), now = own.week.days.find(d=>d.dateStr === todayStr);
  if(!restComesFirst(now) && !hasStopped(now)) return null;
  return days[0].dateStr > todayStr && nextWorkDay(own.week.days, own.rowsByDate) ? null : nextWorkDay(days, rowsByDate);
}

let drawnWeek = null;   // the week on screen, so that another one slides in from its side
export async function renderDays(){
  const el = $('#plan-week'), monday = weekAnchor;
  const { dates, week, rowsByDate } = await loadWeekData(monday);
  const { days } = week, now = days.find(d=>d.dateStr === todayStr);
  days.forEach(d=>annotateRows(d, rowsByDate[d.dateStr] || []));
  const level = weekLevel(week), low = dates[6] >= todayStr ? week.lowWeeks : 0, stored = readinessCache[todayStr] || {};
  const unwell = !!now && (restComesFirst(now) || hasStopped(now)), ifBetter = await lookFirst(week, rowsByDate);
  if(monday !== weekAnchor) return;   // another one was asked for meanwhile
  const advice = (now ? adviceToday(now, stored) : '') + (lowWeeksAdvice(low) ? caution('<b>' + lowWeeksAdvice(low) + '</b>') : '');

  const advised = advice ? '<div class="day-safety' + (unwell ? ' urgent' : '') + '">' + advice + '</div>' : '';
  const play = watch(el, drawnWeek && drawnWeek !== monday ? (monday > drawnWeek ? 1 : -1) : 0);
  drawnWeek = monday;
  el.innerHTML = '<div class="pager"><button type="button" class="round" id="week-before" aria-label="Previous week">' + icon('chevron-left') + '</button>' +
      '<button type="button" class="round" id="week-after" aria-label="Next week">' + icon('chevron-right') + '</button><b>' + weekSpan(dates) + '</b>' +
      (now ? '' : '<button type="button" class="link" id="week-now">This week</button>') +
      '<button type="button" class="round" id="week-more" aria-label="More" aria-haspopup="dialog">' + icon('dots') + '</button></div>' +
    '<div class="day" data-turn="week"><div class="week-head"><h3 class="title-l" data-part="title">' + weekName(monday) + '</h3>' +
      // For someone ill or hurt it comes first, and nothing about catching up.
      (unwell ? advised : '') +
      '<div>' + daySizeHtml({ strong: '', rest: level.says }, { words: level.words, paras: level.paras }, 'week-level') + (level.does && !unwell ? '<p class="does">' + esc(level.does) + '</p>' : '') + '</div>' +
      (unwell ? '' : advised) +
      tallyHtml(weekTally(Object.values(rowsByDate).flat())) +
      statusCardHtml(weekRows(dates, low)) + '</div>' +
      '<ol class="stops week">' + days.map(d=>weekDayHtml(d, rowsByDate[d.dateStr] || [], d.dateStr === ifBetter)).join('') + '</ol></div>' +
    '<div class="dock"><button type="button" class="button main" id="week-edit">Edit games and practices</button></div>';

  // From the one that was asked for last, which a quick second tap finds not drawn yet.
  const go = to => ()=>{ setWeekAnchor(to()); return renderDays(); };
  $('#week-before', el).onclick = go(()=>addDays(weekAnchor, -7));
  $('#week-after', el).onclick = go(()=>addDays(weekAnchor, 7));
  if(!now) $('#week-now', el).onclick = go(()=>mondayOf(todayStr));
  $('#week-more', el).onclick = e=>{ ignoreNextTap(e); openMenu(dates); };
  $('#week-edit', el).onclick = ()=> openPage('edit-week', monday);
  $$('[data-day]', el).forEach(b=>{ b.onclick = ()=> openPage('date', b.dataset.day); });
  wireWhys(el);
  play();
  await checkRest();
}

// ---------- the menu ----------
// One thing nobody needs often, which can't be undone: it says what goes before it does it.
const menuHtml = asks => '<div class="sheet-head"><div><h2 class="title-s" id="week-menu-title" tabindex="-1">' + (asks ? 'Clear this week\'s ticks?' : 'More') + '</h2></div>' +
    '<button type="button" class="round" data-way-out aria-label="Close">' + icon('x') + '</button></div>' +
  (asks ? '<div class="sheet-body" tabindex="0"><p>Everything ticked in the seven days on screen is unticked, and swapped exercises go back. Weights you logged stay. A past day\'s result can change. This can\'t be undone.</p></div>' +
    '<div class="sheet-foot"><button type="button" class="button" id="week-clear">Clear the ticks</button><button type="button" class="button" data-way-out>Keep them</button></div>'
  : '<div class="sheet-body" tabindex="0"><button type="button" class="row tap" id="week-ask"><b class="main">Clear this week\'s ticks</b>' + icon('chevron-right', 's') + '</button></div>');
function openMenu(dates){
  const box = $('#week-menu').firstElementChild;
  box.innerHTML = menuHtml(false);
  $('#week-ask', box).onclick = e=>{
    ignoreNextTap(e);
    box.innerHTML = menuHtml(true);
    $('#week-menu-title', box).focus({ preventScroll: true });
    $('#week-clear', box).onclick = async again=>{
      ignoreNextTap(again);
      dropSheet();
      await clearTicks(dates);
      await renderDays();
      toast('Ticks cleared.', 'success');
    };
  };
  openSheet($('#week-menu'), ()=>$('#week-more'), ()=>{});
}
export async function clearTicks(dates){
  for(const dateStr of dates){
    checklistCache[dateStr] = new Set();
    overridesCache[dateStr] = {};
    await saveDayChecklist(dateStr);
    await saveDayOverrides(dateStr);
    // Today and later were frozen only because something was ticked; with the
    // ticks gone they can re-plan again. Finished days stay as they were.
    await loadDayPlan(dateStr);
    // One trained while it was locked, and unlocked since, still says 'locked'.
    if(dateStr >= todayStr && planCache[dateStr] && planCache[dateStr].why !== 'past' && !isDayLocked(dateStr)) await unfreezeDay(dateStr);
  }
}
