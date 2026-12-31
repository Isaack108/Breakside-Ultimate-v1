// The week view, with the panel that sets the week's games and practices.
import { COLOR_ORDER, COLORS, GAME_LEVELS, SEASON_PHASES, TRAINABLE } from '../data.js';
import { addDays, dayOfWeekName, esc, formatShort, mondayOf, parseISODate, weekDates } from '../util.js';
import {
  dateStatusCache, events, loadDateStatus, readinessCache,
  saveEvents, todayStr
} from '../storage/state.js';
import { getEffectiveStatus } from '../engine/calendar.js';
import { practiceNotes } from '../engine/check-in.js';
import { goalLimits, goalOn, GOALS } from '../engine/goals.js';
import { tookHardNote } from '../engine/hard-days.js';
import { LAST_LIFT_DAY } from '../engine/taper.js';
import { effortDrops, onBarbells } from '../engine/lifting.js';
import { changesDay, hasUpperSpot, lowWeeksAdvice, lowWeeksNote } from '../engine/readiness.js';
import { seasonNow } from '../engine/season.js';
import { throwsWait, tookThrowsNote } from '../engine/throwing.js';
import { readinessEffectText } from '../engine/volume.js';
import { annotateRows, changeDay, loadWeekData } from '../engine/week.js';
import { $, $$, choose, root, toast } from './dom.js';
import { celebrate, restComesFirst } from './day-end.js';
import { dayStateButton, dayStateHtml, openDayState, wireDayStates } from './day-state.js';
import { refreshExercise } from './exercise-sheet.js';
import { banner, caution, icon, levelMark, pillarIcon, remark } from './icons.js';
import { fold, glideTo, watch } from './motion.js';
import { activePanel, showTab } from './panels.js';
import { checkRest } from './player.js';
import { adviceHtml, openCheckIn } from './readiness.js';
import { inSeasonNote, postSeasonNote, seasonSource } from './season.js';
import { isSwapped, openSubstitute } from './substitute.js';
import { returnHtml } from './time-away.js';
import { showDay } from './today.js';
import {
  openDay, setOpenDay, setOpenLoadSlotKey,
  setWeekAnchor, weekAnchor
} from './view.js';
import {
  dayChipsHtml, dayNoteText, exerciseRowsHtml, wireExerciseRows
} from './workout-rows.js';

let setupOpen = false;
function showSetup(){
  $('#hp-setup-card').classList.toggle('open', setupOpen);
  $('#hp-setup-head').setAttribute('aria-expanded', String(setupOpen));
}

// ---------- render: game setup panel ----------
function renderGameSetup(dates){
  $('#hp-week-nav-label').textContent = formatShort(dates[0]) + ' – ' + formatShort(dates[6]);

  const rowsEl = $('#hp-games-rows');
  rowsEl.innerHTML = dates.map(dateStr=>{
    // A taper or recovery day can still have a practice or game; only the event itself is fixed.
    const status = getEffectiveStatus(dateStr), label = dayOfWeekName(dateStr).slice(0,3) + ' ' + parseISODate(dateStr).getDate();
    return '<div class="hp-games-row"><div class="hp-games-day">' + label + '</div>' + dayStateHtml(dateStr) +
      (status.source !== 'manual' ? '<div class="hp-day-state-note" style="width:100%">' + esc(status.chipLabel) + '</div>' : '') + '</div>';
  }).join('');
  wireDayStates(rowsEl, renderDays);

  $('#hp-scale-key').innerHTML = GAME_LEVELS.slice(1).map(gl=>'<span>' + levelMark(gl.level) + gl.abbr + ' — ' + gl.label + '</span>').join('');

  const presets = [
    { name:'Standard Week', type:'manual', map:{Tuesday:{ level:3 }, Sunday:{ level:4, kind:'game' }} },
    { name:'Tournament Weekend', type:'event', eventName:'Weekend Tournament', eventType:'Tournament', prepDays:3, recoveryDays:1, extraMap:{Tuesday:{ level:3 }} },
    { name:'Academic / Pickup Week', type:'manual', map:{Saturday:{ level:2 }} }
  ];
  $('#hp-presets').innerHTML = presets.map((p,i)=>'<button class="hp-preset-btn" data-preset="'+i+'">'+p.name+'</button>').join('');
  // Scoped to the preset row: other buttons share the class (Back to today, the
  // rest-timer lengths) and must not pick up a preset by position.
  $$('.hp-preset-btn', $('#hp-presets')).forEach((btn,i)=>{
    btn.onclick = async ()=>{
      const p = presets[i];
      if(p.type === 'manual'){
        // A day you marked off stays off unless the preset puts a game on it.
        for(const dateStr of dates){
          const set = p.map[dayOfWeekName(dateStr)];
          await changeDay(dateStr, set ? Object.assign({ off: false }, set) : { level: 0 });
        }
      } else if(p.type === 'event'){
        const satDate = dates.find(d=>dayOfWeekName(d)==='Saturday');
        const sunDate = dates.find(d=>dayOfWeekName(d)==='Sunday');
        // Tapping the preset twice used to add the same tournament twice.
        if(events.some(ev=>ev.start === satDate && ev.end === sunDate)){
          toast('This weekend already has a tournament. Edit or delete it under Month.', 'warn');
          return;
        }
        events.push({ id:'ev_'+Date.now(), name:p.eventName, type:p.eventType, start:satDate, end:sunDate,
          prepDays:p.prepDays, recoveryDays:p.recoveryDays, pointLength:null });
        await saveEvents();
        if(p.extraMap){
          for(const dateStr of dates){
            const wd = dayOfWeekName(dateStr);
            if(p.extraMap[wd]) await changeDay(dateStr, Object.assign({ off: false }, p.extraMap[wd]));
          }
        }
      }
      renderDays();
    };
  });

  $('#hp-repeat').innerHTML = '<div class="hp-repeat-label">Same practices every week? Copy this week\'s games and practices forward:</div>' +
    '<button class="hp-preset-btn" data-repeat="4">Next 4 weeks</button><button class="hp-preset-btn" data-repeat="8">Next 8 weeks</button>';
  $$('[data-repeat]', $('#hp-repeat')).forEach(btn=>{
    btn.onclick = ()=> repeatWeekSchedule(dates, Number(btn.dataset.repeat));
  });

  showSetup();
}

// Copies each day's game or practice setting to the same weekday in the weeks
// that follow, so a regular schedule is entered once. Only days still ahead
// are written (a finished day keeps the plan it was scored on), a day you
// marked off there stays off, and tournaments are left alone: their windows
// override the day either way. Add keeps one-off games already entered on the
// other days; Replace clears them, for when the regular schedule itself
// changed. Nothing stays tied to a weekday: any single day can still change.
async function repeatWeekSchedule(dates, weeks){
  for(const dateStr of dates) await loadDateStatus(dateStr);
  const sets = dates.map(dateStr=>{ const { level, kind } = dateStatusCache[dateStr] || {}; return { level: level || 0, kind: level ? kind : undefined }; });
  const summary = dates.map((dateStr, i)=> sets[i].level ? dayOfWeekName(dateStr).slice(0,3) + ' ' + GAME_LEVELS[sets[i].level].abbr + (sets[i].kind === 'game' ? ' game' : ' practice') : null).filter(Boolean);
  if(!summary.length){ toast('This week has no games or practices set to copy.', 'warn'); return; }
  const first = addDays(dates[0], 7), last = addDays(dates[6], 7 * weeks);
  const mode = await choose('Repeat for the next ' + weeks + ' weeks?',
    '<p>Copies <b>' + esc(summary.join(', ')) + '</b> to the same days from ' + formatShort(first) + ' to ' + formatShort(last) + '.</p>' +
    '<p><b>Add</b> keeps games you already entered on other days. <b>Replace</b> also clears them, for when your regular schedule changed.</p>' +
    '<p>Days you marked off stay off, tournaments are left alone, and you can still change any single day afterwards.</p>',
    [{label:'Add', value:'add', cls:'save'}, {label:'Replace', value:'replace', cls:'confirm'}, {label:'Cancel', value:null, cls:'cancel'}]);
  if(!mode) return;
  let written = 0;
  for(let w = 1; w <= weeks; w++){
    for(let i = 0; i < 7; i++){
      const target = addDays(dates[i], 7 * w);
      if(target <= todayStr) continue;
      if(!sets[i].level && mode === 'add') continue;
      const cur = await loadDateStatus(target);
      if((cur.level || 0) === sets[i].level && cur.kind === sets[i].kind) continue;
      await changeDay(target, sets[i]);
      written++;
    }
  }
  toast(written ? 'Schedule copied to the next ' + weeks + ' weeks.' : 'Those weeks already match this one.', 'success');
  renderDays();
}
$('#hp-setup-head').onclick = ()=>{ setupOpen = !setupOpen; fold($('#hp-setup-body'), showSetup); };
$('#hp-week-prev').onclick = ()=>{ setWeekAnchor(addDays(weekAnchor, -7)); renderDays(); };
$('#hp-week-next').onclick = ()=>{ setWeekAnchor(addDays(weekAnchor, 7)); renderDays(); };

// Players on the first lifts, and everyone in-season, keep their effort and only do less.
function deloadBannerHtml(){
  return banner('info', '<b>Lighter week</b> — ' + (effortDrops(weekAnchor)
    ? 'lifts stop with 3-4 reps left, with about half the sets of lifts, sprints, jumps and conditioning. '
    : 'about half the sets of lifts, sprints, jumps and conditioning. Keep your usual weights and effort, and just do less. ') +
    'Every exercise stays, and so do throwing and prevention in full. This is when your body adapts, so add nothing.');
}

// How much of each kind the week has, in exercises.
function plannedText(rowsByDate){
  const rows = Object.values(rowsByDate).flat();
  const planned = TRAINABLE.map(c=>[c, rows.filter(r=>r.color === c).length]).filter(([, n])=>n);
  return planned.length ? 'Exercises this week: ' + planned.map(([c, n])=>COLORS[c].label + ' ' + n).join(' · ') + '.' : '';
}

// ---------- render: week view ----------
let drawnWeek = null;   // the week on screen, so that another one slides in from its side
export async function renderDays(){
  const el = $('#hp-days');
  const { dates, week, rowsByDate } = await loadWeekData(weekAnchor);

  const { days, unplaced, targets, heavyWeek,
    openDayCount, offDayRatio, offDayCount, missedDays, missedInfo, phase, progWeek, deload, taperFor } = week;

  const play = watch($('#plan-week'), drawnWeek && drawnWeek !== dates[0] ? (dates[0] > drawnWeek ? 1 : -1) : 0);
  drawnWeek = dates[0];
  el.innerHTML = '';

  const post = phase === 'postseason', isRecoveryWeek = offDayRatio > 0.4 && !post && !deload;
  const phaseLabel = SEASON_PHASES[phase].label;
  const season = seasonNow(weekAnchor), seasonSrc = seasonSource(season.why);

  const goal = GOALS.find(g=>g.key === goalOn(dates[0])), free = days.filter(d=>d.isRest && !d.status.isOff);
  $('#hp-week-explain').innerHTML =
    '<b>' + (goalLimits(dates[0]) ? goal.label + ' goal · ' : '') + phaseLabel + seasonSrc + ' · week ' + progWeek + '/4' + (deload ? ' · lighter week' : '') + '</b><br>' +
    (post ? 'One light lift and up to two easy aerobic sessions, and short injury prevention work.' : plannedText(rowsByDate) + ' Hard practices and games leave less speed work, and all of them less conditioning. ' +
    (taperFor ? 'You are resting up for an event, so both are smaller; ' : week.minLifts > 0 && targets.redTarget > 0 ? 'At least ' + week.minLifts + ' lift' + (week.minLifts===1?'':'s') + ' and one speed session are kept every week' + (days.some(d=>d.speedPart) ? ', and this week the speed session is split over two short days; ' : '; ')
      : week.minLifts > 0 ? 'At least ' + week.minLifts + ' lift' + (week.minLifts===1?' is':'s are') + ' kept every week (your limits leave no speed work); '
      : targets.redTarget > 0 ? 'One speed session is kept every week (your limits leave no lifting); ' : '') +
    (free.length > 1 ? 'rest days: ' + free.map(d=>d.day.slice(0,3)).join(', ') + '.' : week.restDay ? 'rest day: ' + week.restDay.day + '.' : 'rest: a day you marked off.')) +
    (isRecoveryWeek ? ' <b>Recovery week detected.</b>' : '');

  let phaseBanner = '';
  if(deload){
    phaseBanner += deloadBannerHtml();
  }
  if(phase === 'inseason'){
    phaseBanner += banner('info', inSeasonNote(season, onBarbells(days[0].lifts) && days[0].lifts !== 'advanced'));
  }
  if(taperFor) phaseBanner += banner('info', '<b>Resting up for ' + esc(taperFor.name) + '</b> — about half the sets at the same weight and speed, and practices are the conditioning. ' +
    'Lifts stop ' + LAST_LIFT_DAY + ' days before. Ask your captain to shorten practice, and don\'t add sessions.');
  if(post) phaseBanner += banner('info', postSeasonNote());
  if(missedInfo.missed >= 2 && !post && !deload){
    phaseBanner += banner('info', '<b>' + missedInfo.missed + ' missed sessions, counting this week and the two before it</b> — ' +
      (missedInfo.cut ? 'this week is smaller, so you don\'t jump back into work you haven\'t built up to. '
        : 'this week stays the same size, but missing more can make it smaller. ') +
      'If you did train, tick that day late. If you meant to rest, mark it off.');
  }
  if(week.lowWeeks) phaseBanner += banner('info', lowWeeksNote(week.lowWeeks)) + (lowWeeksAdvice(week.lowWeeks) ? banner('caution', lowWeeksAdvice(week.lowWeeks)) : '');
  $('#hp-phase-banner').innerHTML = phaseBanner;

  const unplacedTotal = unplaced.orange + unplaced.red + unplaced.blue + unplaced.skill;
  if(isRecoveryWeek){
    const recoveryPhrase = offDayRatio > 0.6 ? 'Aggressive recovery/reentry' : 'Moderate recovery';
    $('#hp-heavy-warning').innerHTML = banner('good', '<b>' + recoveryPhrase + ' week</b> — ' + offDayCount + ' day(s) off' +
      (missedDays.length ? ' plus ' + missedDays.length + ' missed session(s) counted at half weight' : '') +
      ', so this week is smaller to ease back in.' +
      (unplacedTotal>0 ? ' Some work still did not fit safely — quality over quantity this week.' : ''));
  } else if(heavyWeek && !post && openDayCount >= 4){
    $('#hp-heavy-warning').innerHTML = banner('info', '<b>Some work was left out</b> — ' +
      'fitting it in would have meant stacking hard days (lifting the day before sprints or back-to-back lifts), an oversized session or a third conditioning day. ' +
      'Your minimum lifts and speed session are kept; fresher sessions beat a little extra work.');
  } else if(heavyWeek && !post){
    $('#hp-heavy-warning').innerHTML = banner('info', '<b>Heavy game week</b> — only ' + openDayCount + ' day' +
      (openDayCount===1?'':'s') + ' left with no game/practice/event on it.' +
      (unplacedTotal>0 ? ' Some work did not fit and was left out; the lifts and speed work that fit are kept short and placed as far from your games as the week allows.' : '') +
      ' Do less this week — recovery matters more right now than finishing everything.');
  } else {
    $('#hp-heavy-warning').innerHTML = '';
  }

  let totalTasks = 0, totalDone = 0;
  const colorTally = {}, colorDone = {};
  Object.keys(COLORS).forEach(c=>{ colorTally[c]=0; colorDone[c]=0; });

  days.forEach((d)=>{
    const isToday = d.dateStr === todayStr;
    const dateLabel = d.day.slice(0,3) + ' ' + parseISODate(d.dateStr).getDate();
    const rows = rowsByDate[d.dateStr] || [];

    const dayEl = document.createElement('div');
    dayEl.className = 'hp-day'
      + (isToday ? ' today' : '')
      + (openDay===d.dateStr ? ' open' : '')
      + (d.status.isOff ? ' status-off' : '');
    dayEl.dataset.date = d.dateStr;

    const tally = annotateRows(d, rows);
    rows.forEach(r=>{
      totalTasks++; colorTally[r.color]++;
      if(r.checked){ totalDone++; colorDone[r.color]++; }
    });

    const pct = tally.total ? Math.round(100*tally.done/tally.total) : 0;
    const note = dayNoteText(d);
    const readinessLogged = !!(readinessCache[d.dateStr] && readinessCache[d.dateStr].logged), advice = readinessLogged ? adviceHtml(readinessCache[d.dateStr]) : '';
    const hasSubstitution = isSwapped(d.dateStr);

    dayEl.innerHTML =
      '<div class="hp-day-head">' +
        '<div class="hp-day-name">' + dateLabel + (isToday ? '<span class="now">Today</span>' : '') + '</div>' +
        '<div class="hp-day-pct" data-count="' + d.dateStr + '">' + (tally.total ? pct+'%' : '') + '</div>' +
        '<div class="hp-day-caret turns">' + icon('chevron-right') + '</div>' +
        '<div class="hp-day-chips">' + dayChipsHtml(d, true) + '</div>' +
        '<div class="hp-status-btns">' +
          '<button class="hp-readiness-btn' + (readinessLogged?' logged':'') + '" id="check-in-' + d.dateStr + '" data-role="readiness" title="Check-in: how you feel and how sore you are" aria-label="' + (readinessLogged ? 'Edit check-in' : 'Log check-in') + ' for ' + dateLabel + '">' + icon(readinessLogged ? 'check' : 'activity') + '</button>' +
          '<button class="hp-status-btn' + (hasSubstitution?' substituted':'') + '" data-role="substitute-day" title="No gym, no field, or something hurts? Change this day" aria-label="No gym, no field, or something hurts? Change ' + dateLabel + '">' + icon('arrows-exchange') + '</button>' +
          dayStateButton(d.dateStr, dateLabel) +
        '</div>' +
      '</div>' +
      // When not to train. Today's shows on a closed day too: the check-in's sheet closes with the last answer.
      (isToday && advice ? '<div class="hp-day-advice">' + advice + '</div>' : '') +
      '<div class="hp-day-body" data-fold="' + d.dateStr + '">' +
        (isToday ? '' : advice) +
        (note ? '<div class="hp-day-note">' + esc(note) + '</div>' : '') +
        (changesDay(d) || hasUpperSpot(d) ? remark((d.readinessScale.source === 'back' ? 'This is ' : 'The check-in made this ') +
          readinessEffectText(d.readinessScale) + '. ' + esc(d.readinessScale.note)) : '') +
        returnHtml(d.back) +
        practiceNotes(d, d.dateStr === todayStr && restComesFirst(d)).map(n=>(n.safety ? caution : remark)('<b>' + [n.does, n.more].filter(Boolean).join(' ') + '</b>')).join('') +
        (tookHardNote(d) ? remark(tookHardNote(d)) : '') +
        (tookThrowsNote(d) ? (throwsWait(d) ? caution : remark)(tookThrowsNote(d)) : '') +
        exerciseRowsHtml(d, rows) +
        '<button class="hp-link-btn" data-role="open-day">Open this day</button>' +
      '</div>';

    dayEl.querySelector('[data-role="substitute-day"]').onclick = (ev)=>{
      ev.stopPropagation();
      openSubstitute(d);
    };
    dayEl.querySelector('[data-role="day-state"]').onclick = (ev)=>{ ev.stopPropagation(); openDayState(d.dateStr, renderDays); };
    dayEl.querySelector('[data-role="readiness"]').onclick = (ev)=>{
      ev.stopPropagation();
      // Same rule as the Today tab: a check-in describes a morning that has happened.
      if(d.dateStr > todayStr){ toast('Check-in opens on the day.', 'warn'); return; }
      openCheckIn(d.dateStr);
    };
    dayEl.querySelector('[data-role="open-day"]').onclick = (ev)=>{
      ev.stopPropagation();
      showDay(d.dateStr);
    };
    dayEl.querySelector('.hp-day-head').onclick = ()=>{
      setOpenDay((openDay===d.dateStr) ? null : d.dateStr);
      setOpenLoadSlotKey(null);
      renderDays();
    };
    wireExerciseRows(dayEl, d, rows, renderDays);

    el.appendChild(dayEl);
  });

  refreshExercise('week', days.map(d=>({ d, rows: rowsByDate[d.dateStr] })), renderDays);

  const overallPct = totalTasks ? Math.round(100*totalDone/totalTasks) : 0;
  const circumference = 150.8;
  $('#hp-ring-fg').setAttribute('stroke-dashoffset', circumference - (circumference*overallPct/100));
  $('#hp-ring-pct').textContent = overallPct + '%';

  $('#hp-week-sub').textContent = totalDone + ' of ' + totalTasks + ' exercises done'
    + (unplacedTotal ? ' · some work did not fit safely' : '');

  $('#hp-color-tally').innerHTML = COLOR_ORDER.map(c=>
    '<div class="hp-tally-item">' + pillarIcon(c) +
    '<div class="hp-tally-num" data-count="' + c + '">' + colorDone[c] + '/' + colorTally[c] + '</div></div>').join('');

  renderGameSetup(dates);
  updateTodayJump();
  const today = days.find(d=>d.dateStr === todayStr);
  if(today) celebrate(el, today, rowsByDate[todayStr]);
  play();
  await checkRest();
}
export function scrollToToday(smooth){
  const target = root.querySelector('.hp-day[data-date="' + todayStr + '"]');
  if(!target) return;
  if(smooth) glideTo(target); else target.scrollIntoView();
}
export function updateTodayJump(){
  const btn = $('#hp-today-jump');
  const todayShown = weekDates(weekAnchor).indexOf(todayStr) >= 0;
  btn.classList.toggle('show', activePanel() === 'week' && todayShown);
}
$('#hp-today-jump').onclick = async ()=>{
  if(weekDates(weekAnchor).indexOf(todayStr) < 0){
    setWeekAnchor(mondayOf(todayStr));
    await renderDays();
  }
  if(openDay !== todayStr){ setOpenDay(todayStr); await renderDays(); }
  scrollToToday(true);
};
