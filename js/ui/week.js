// The week view, with the panel that sets the week's games and practices.
import { COLOR_ORDER, COLORS, GAME_LEVELS, SEASON_PHASES } from '../data.js';
import { addDays, dayOfWeekName, esc, formatShort, mondayOf, parseISODate, weekDates } from '../util.js';
import {
  dateStatusCache, daySubstitutions, events, isDayLocked, loadDateStatus, readinessCache,
  saveDateStatus, saveEvents, todayStr
} from '../storage/state.js';
import { getEffectiveStatus, levelSet } from '../engine/calendar.js';
import { practiceAdvice } from '../engine/check-in.js';
import { goalLimits, goalOn, GOALS } from '../engine/goals.js';
import { tookHardNote } from '../engine/hard-days.js';
import { LAST_LIFT_DAY } from '../engine/taper.js';
import { effortDrops, onBarbells } from '../engine/lifting.js';
import { changesDay, hasUpperSpot, lowWeeksNote } from '../engine/readiness.js';
import { scoreOn } from '../engine/scoring.js';
import { seasonNow } from '../engine/season.js';
import { tookThrowsNote } from '../engine/throwing.js';
import { returnNotes } from '../engine/time-away.js';
import { readinessEffectText } from '../engine/volume.js';
import { annotateRows, loadWeekData, setDayLevel } from '../engine/week.js';
import { $, $$, choose, root, toast } from './dom.js';
import { limitsBannerHtml } from './limits.js';
import { showPanel } from './panels.js';
import { renderReadinessModal } from './readiness.js';
import { inSeasonNote, postSeasonNote, seasonSource } from './season.js';
import { renderSubstituteModal } from './substitute.js';
import {
  openDay, setDayViewDate, setOpenDay, setOpenLoadSlotKey, setOpenReadinessDate, setOpenSubstituteDate,
  setOpenSwapSlotKey, setWeekAnchor, weekAnchor
} from './view.js';
import {
  dayChipsHtml, dayNoteText, exerciseRowsHtml, toggleDayLock, toggleDayOff, wireExerciseRows
} from './workout-rows.js';

let setupOpen = false;

// ---------- render: game setup panel ----------
function renderGameSetup(dates){
  $('#hp-week-nav-label').textContent = formatShort(dates[0]) + ' – ' + formatShort(dates[6]);

  const rowsEl = $('#hp-games-rows');
  rowsEl.innerHTML = dates.map(dateStr=>{
    const status = getEffectiveStatus(dateStr);
    // A taper or recovery day can still have a practice; only the event itself is fixed.
    const isEvent = status.source === 'event', inWindow = !isEvent && status.source !== 'manual';
    const current = status.isOff ? -1 : levelSet(dateStr);
    const btns = GAME_LEVELS.map(gl=>{
      const on = !isEvent && current === gl.level;
      return '<button class="hp-level-btn' + (on?' on':'') + '" style="' + (on?('background:'+gl.hex+';border-color:'+gl.hex+';'):'') +
        '" data-date="' + dateStr + '" data-level="' + gl.level + '" ' +
        (isEvent?'disabled title="Controlled by an event — edit it in the Calendar tab"':'') + '>' + gl.abbr + '</button>';
    }).join('');
    const label = dayOfWeekName(dateStr).slice(0,3) + ' ' + parseISODate(dateStr).getDate();
    return '<div class="hp-games-row"><div class="hp-games-day">' + label + '</div><div class="hp-level-btns">' + btns + '</div>' +
      (isEvent || inWindow?'<div style="font-family:\'JetBrains Mono\'; font-size:11px; color:var(--ink-dim); width:100%;">' + esc(status.chipLabel) + '</div>':'') + '</div>';
  }).join('');

  $$('.hp-level-btn', rowsEl).forEach(btn=>{
    if(btn.disabled) return;
    btn.onclick = async ()=>{
      await setDayLevel(btn.dataset.date, parseInt(btn.dataset.level,10));
      renderDays();
    };
  });

  $('#hp-scale-key').innerHTML = GAME_LEVELS.map(gl=>'<span><span class="hp-scale-dot" style="background:'+gl.hex+'"></span>'+gl.abbr+' — '+gl.label+'</span>').join('');

  const presets = [
    { name:'Standard Week', type:'manual', map:{Tuesday:3, Sunday:4} },
    { name:'Tournament Weekend', type:'event', eventName:'Weekend Tournament', eventType:'Tournament', prepDays:3, recoveryDays:1, extraMap:{Tuesday:3} },
    { name:'Academic / Pickup Week', type:'manual', map:{Saturday:2} }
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
          const lvl = p.map[dayOfWeekName(dateStr)] || 0;
          const wasOff = !!(dateStatusCache[dateStr] && dateStatusCache[dateStr].off);
          if(lvl) await setDayLevel(dateStr, lvl);
          else await saveDateStatus(dateStr, {level: 0, off: wasOff});
        }
      } else if(p.type === 'event'){
        const satDate = dates.find(d=>dayOfWeekName(d)==='Saturday');
        const sunDate = dates.find(d=>dayOfWeekName(d)==='Sunday');
        // Tapping the preset twice used to add the same tournament twice.
        if(events.some(ev=>ev.start === satDate && ev.end === sunDate)){
          toast('This weekend already has a tournament. Edit or delete it in the Calendar tab.', 'warn');
          return;
        }
        events.push({ id:'ev_'+Date.now(), name:p.eventName, type:p.eventType, start:satDate, end:sunDate,
          prepDays:p.prepDays, recoveryDays:p.recoveryDays, pointLength:null });
        await saveEvents();
        if(p.extraMap){
          for(const dateStr of dates){
            const wd = dayOfWeekName(dateStr);
            if(p.extraMap[wd]) await setDayLevel(dateStr, p.extraMap[wd]);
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

  $('#hp-setup-card').classList.toggle('open', setupOpen);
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
  const levels = dates.map(dateStr=> (dateStatusCache[dateStr] || {}).level || 0);
  const summary = dates.map((dateStr, i)=> levels[i] ? dayOfWeekName(dateStr).slice(0,3) + ' ' + GAME_LEVELS[levels[i]].abbr : null).filter(Boolean);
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
      if(!levels[i] && mode === 'add') continue;
      const cur = await loadDateStatus(target);
      if((cur.level || 0) === levels[i]) continue;
      await saveDateStatus(target, {level: levels[i], off: !!cur.off});
      written++;
    }
  }
  toast(written ? 'Schedule copied to the next ' + weeks + ' weeks.' : 'Those weeks already match this one.', 'success');
  renderDays();
}
$('#hp-setup-head').onclick = ()=>{ setupOpen = !setupOpen; $('#hp-setup-card').classList.toggle('open', setupOpen); };
$('#hp-week-prev').onclick = ()=>{ setWeekAnchor(addDays(weekAnchor, -7)); renderDays(); };
$('#hp-week-next').onclick = ()=>{ setWeekAnchor(addDays(weekAnchor, 7)); renderDays(); };

// Players on the first lifts, and everyone in-season, keep their effort and only do less.
function deloadBannerHtml(){
  return '<div class="hp-info-banner"><b>Deload week</b> — ' + (effortDrops(weekAnchor)
    ? 'RPE drops to 6-7 on lifts, with about half the sets of lifts, sprints, jumps and conditioning. '
    : 'about half the sets of lifts, sprints, jumps and conditioning. Keep your usual weights and effort, and just do less. ') +
    'Every exercise stays, and so do throwing and prevention in full. This is when your body adapts, so add nothing.</div>';
}

// ---------- render: week view ----------
export async function renderDays(){
  const el = $('#hp-days');
  const { dates, week, rowsByDate } = await loadWeekData(weekAnchor);

  const { days, unplaced, targets, totalGameLoad, highIntensityCount, heavyWeek,
    openDayCount, offDayRatio, offDayCount, missedDays, missedInfo, phase, progWeek, deload, taperFor } = week;

  el.innerHTML = '';

  const post = phase === 'postseason', isRecoveryWeek = offDayRatio > 0.4 && !post && !deload;
  const phaseLabel = SEASON_PHASES[phase].label;
  const season = seasonNow(weekAnchor), seasonSrc = seasonSource(season.why);

  const goal = GOALS.find(g=>g.key === goalOn(dates[0])), free = days.filter(d=>d.isRest && !d.status.isOff);
  $('#hp-week-explain').innerHTML =
    '<b>' + (goalLimits(dates[0]) ? goal.label + ' goal · ' : '') + phaseLabel + seasonSrc + ' · progression week ' + progWeek + '/4' + (deload ? ' · deload' : '') + '</b><br>' +
    (post ? 'One light lift and up to two easy aerobic sessions, and short prevention work.' : 'Targets — Orange ' + targets.orangeTarget + ' · Red ' + targets.redTarget + ' · Blue ' + targets.blueTarget +
    ' · Skill ' + targets.skillTarget + ' units. Red is set by ' + highIntensityCount + ' high-intensity game' +
    (highIntensityCount===1?'':'s') + '; Blue scales inversely to ' + totalGameLoad + ' game-load points. ' +
    (taperFor ? 'This is a taper week, so both are smaller; ' : week.minLifts > 0 && targets.redTarget > 0 ? 'At least ' + week.minLifts + ' lift' + (week.minLifts===1?'':'s') + ' and one speed session are kept every week' + (days.some(d=>d.speedPart) ? ', and this week the speed session is split over two short days; ' : '; ')
      : week.minLifts > 0 ? 'At least ' + week.minLifts + ' lift' + (week.minLifts===1?' is':'s are') + ' kept every week (your limits leave no speed work); '
      : targets.redTarget > 0 ? 'One speed session is kept every week (your limits leave no lifting); ' : '') +
    (free.length > 1 ? 'rest days: ' + free.map(d=>d.day.slice(0,3)).join(', ') + '.' : week.restDay ? 'rest day: ' + week.restDay.day + '.' : 'rest: a day you marked off.')) +
    (isRecoveryWeek ? ' <b style="color:var(--green)">Recovery week detected.</b>' : '');

  let phaseBanner = '';
  if(deload){
    phaseBanner += deloadBannerHtml();
  }
  if(phase === 'inseason'){
    phaseBanner += '<div class="hp-info-banner">' + inSeasonNote(season, onBarbells(days[0].lifts) && days[0].lifts !== 'advanced') + '</div>';
  }
  if(taperFor) phaseBanner += '<div class="hp-info-banner"><b>Taper for ' + esc(taperFor.name) + '</b> — about half the sets at the same weight and speed, and practices are the conditioning. ' +
    'Lifts stop ' + LAST_LIFT_DAY + ' days before. Ask your captain to shorten practice, and don\'t add sessions.</div>';
  if(post) phaseBanner += '<div class="hp-info-banner">' + postSeasonNote() + '</div>';
  if(missedInfo.missed >= 2 && !post && !deload){
    phaseBanner += '<div class="hp-warning-banner"><b>' + missedInfo.missed + ' missed sessions, counting this week and the two before it</b> — ' +
      (missedInfo.cut ? 'the week\'s targets are ' + missedInfo.cut + ' unit' + (missedInfo.cut===1?'':'s') + ' lower, rather than assuming you absorbed the work you did not do. '
        : 'the week\'s targets stay the same, but missing more can lower them. ') +
      'If you did train, tick that day late. If you meant to rest, mark it off.</div>';
  }
  if(week.lowWeeks) phaseBanner += '<div class="hp-warning-banner">' + lowWeeksNote(week.lowWeeks) + '</div>';
  $('#hp-phase-banner').innerHTML = limitsBannerHtml() + phaseBanner;

  const unplacedTotal = unplaced.orange + unplaced.red + unplaced.blue + unplaced.skill;
  if(isRecoveryWeek){
    const recoveryPhrase = offDayRatio > 0.6 ? 'Aggressive recovery/reentry' : 'Moderate recovery';
    $('#hp-heavy-warning').innerHTML = '<div class="hp-warning-banner" style="background:rgba(76,154,106,0.15); border-color:var(--green);">' +
      '<b style="color:var(--green);">' + recoveryPhrase + ' week</b> — ' + offDayCount + ' day(s) off' +
      (missedDays.length ? ' plus ' + missedDays.length + ' missed session(s) counted at half weight' : '') +
      ', so targets are scaled down to ease back in.' +
      (unplacedTotal>0 ? ' ' + unplacedTotal + ' unit(s) still could not fit safely — quality over quantity this week.' : '') + '</div>';
  } else if(heavyWeek && !post && openDayCount >= 4){
    $('#hp-heavy-warning').innerHTML = '<div class="hp-info-banner"><b>' + unplacedTotal + ' unit' + (unplacedTotal===1?'':'s') + ' trimmed</b> — ' +
      'fitting them would have meant stacking hard days (lifting the day before sprints or back-to-back lifts), an oversized session or a third conditioning day. ' +
      'Your minimum lifts and speed session are kept; fresher sessions beat a little extra volume.</div>';
  } else if(heavyWeek && !post){
    $('#hp-heavy-warning').innerHTML = '<div class="hp-warning-banner"><b>Heavy game week</b> — only ' + openDayCount + ' day' +
      (openDayCount===1?'':'s') + ' left with no game/practice/event on it.' +
      (unplacedTotal>0 ? ' ' + unplacedTotal + ' training unit(s) did not fit and were trimmed; the lifts and speed work that fit are kept short and placed as far from your games as the week allows.' : '') +
      ' Treat this as a lighter week — recovery matters more right now than hitting every target.</div>';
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
    const comp = scoreOn(d.dateStr);

    const dayEl = document.createElement('div');
    dayEl.className = 'hp-day'
      + (isToday ? ' today' : '')
      + (openDay===d.dateStr ? ' open' : '')
      + (d.status.isOff ? ' status-off' : '')
      + (comp && comp.status === 'missed' ? ' missed' : '');
    dayEl.dataset.date = d.dateStr;

    const tally = annotateRows(d, rows);
    rows.forEach(r=>{
      totalTasks++; colorTally[r.color]++;
      if(r.checked){ totalDone++; colorDone[r.color]++; }
    });

    const pct = tally.total ? Math.round(100*tally.done/tally.total) : 0;
    const note = dayNoteText(d);
    const readinessLogged = !!(readinessCache[d.dateStr] && readinessCache[d.dateStr].logged);
    const isLocked = isDayLocked(d.dateStr);
    const hasSubstitution = daySubstitutions[d.dateStr] !== undefined;

    dayEl.innerHTML =
      '<div class="hp-day-head">' +
        '<div class="hp-day-name">' + dateLabel + '</div>' +
        '<div class="hp-day-pct">' + (tally.total ? pct+'%' : '') + '</div>' +
        '<div class="hp-day-caret">›</div>' +
        '<div class="hp-day-chips">' + dayChipsHtml(d, true) + '</div>' +
        '<div class="hp-status-btns">' +
          '<button class="hp-readiness-btn' + (readinessLogged?' logged':'') + '" data-role="readiness" title="Check-in: how you feel and how sore you are" aria-label="' + (readinessLogged ? 'Edit check-in' : 'Log check-in') + ' for ' + dateLabel + '">' + (readinessLogged?'✓':'○') + '</button>' +
          '<button class="hp-status-btn' + (hasSubstitution?' substituted':'') + '" data-role="substitute-day" title="Substitute this day (no gym, no field)" aria-label="Substitute ' + dateLabel + '">&#8646;</button>' +
          '<button class="hp-status-btn' + (isLocked?' locked':'') + '"' + (d.status.isOff ? ' disabled' : '') + ' data-role="lock-day" title="Lock this day so it will not recalculate" aria-label="' + (isLocked ? 'Unlock ' : 'Lock ') + dateLabel + '">' + (isLocked?'🔒':'🔓') + '</button>' +
          '<button class="hp-status-btn' + (d.status.isOff?' on-off':'') + '" data-role="mark-off" title="Mark day off" aria-label="' + (d.status.isOff ? 'Unmark day off, ' : 'Mark day off, ') + dateLabel + '">✕</button>' +
        '</div>' +
      '</div>' +
      '<div class="hp-day-body">' +
        (note ? '<div class="hp-day-note">' + esc(note) + '</div>' : '') +
        (changesDay(d) || hasUpperSpot(d) ? '<div class="hp-day-note" style="color:' + d.readinessScale.color + '">' + (d.readinessScale.source === 'back' ? 'This is ' : 'The check-in made this ') +
          readinessEffectText(d.readinessScale) + '. ' + esc(d.readinessScale.note) + '</div>' : '') +
        returnNotes(d.back).map(n=>'<div class="hp-day-note">' + esc(n) + '</div>').join('') +
        (practiceAdvice(d) ? '<div class="hp-day-note"><b>' + practiceAdvice(d) + '</b></div>' : '') +
        (tookHardNote(d) ? '<div class="hp-day-note">' + tookHardNote(d) + '</div>' : '') +
        (tookThrowsNote(d) ? '<div class="hp-day-note">' + tookThrowsNote(d) + '</div>' : '') +
        exerciseRowsHtml(d, rows) +
        '<button class="hp-link-btn" data-role="open-day">Open in Today view ›</button>' +
      '</div>';

    dayEl.querySelector('[data-role="mark-off"]').onclick = async (ev)=>{
      ev.stopPropagation();
      await toggleDayOff(d.dateStr);
      renderDays();
    };
    dayEl.querySelector('[data-role="substitute-day"]').onclick = (ev)=>{
      ev.stopPropagation();
      setOpenSubstituteDate(d.dateStr);
      renderSubstituteModal(d);
    };
    dayEl.querySelector('[data-role="lock-day"]').onclick = async (ev)=>{
      ev.stopPropagation();
      await toggleDayLock(d, rows);
      renderDays();
    };
    dayEl.querySelector('[data-role="readiness"]').onclick = (ev)=>{
      ev.stopPropagation();
      // Same rule as the Today tab: a check-in describes a morning that has happened.
      if(d.dateStr > todayStr){ toast('Check-in opens on the day.', 'warn'); return; }
      setOpenReadinessDate(d.dateStr);
      renderReadinessModal();
    };
    dayEl.querySelector('[data-role="open-day"]').onclick = (ev)=>{
      ev.stopPropagation();
      setDayViewDate(d.dateStr);
      showPanel('day');
    };
    dayEl.querySelector('.hp-day-head').onclick = ()=>{
      setOpenDay((openDay===d.dateStr) ? null : d.dateStr);
      setOpenSwapSlotKey(null); setOpenLoadSlotKey(null);
      renderDays();
    };
    wireExerciseRows(dayEl, d, rows, renderDays);

    el.appendChild(dayEl);
  });

  const overallPct = totalTasks ? Math.round(100*totalDone/totalTasks) : 0;
  const circumference = 150.8;
  $('#hp-ring-fg').setAttribute('stroke-dashoffset', circumference - (circumference*overallPct/100));
  $('#hp-ring-pct').textContent = overallPct + '%';

  $('#hp-week-sub').textContent = totalDone + ' of ' + totalTasks + ' exercises done'
    + (unplacedTotal ? ' · ' + unplacedTotal + ' units could not fit safely' : '');

  $('#hp-color-tally').innerHTML = COLOR_ORDER.map(c=>
    '<div class="hp-tally-item"><div class="hp-tally-dot" style="background:' + COLORS[c].hex + '"></div>' +
    '<div class="hp-tally-num">' + colorDone[c] + '/' + colorTally[c] + '</div></div>').join('');

  renderGameSetup(dates);
  updateTodayJump();
}
export function scrollToToday(smooth){
  const target = root.querySelector('.hp-day[data-date="' + todayStr + '"]');
  if(!target) return;
  try { target.scrollIntoView({behavior: smooth ? 'smooth' : 'auto', block:'start'}); }
  catch(e){ target.scrollIntoView(); }
}
export function updateTodayJump(){
  const btn = $('#hp-today-jump');
  const weekPanelActive = $('#panel-week').classList.contains('active');
  const todayShown = weekDates(weekAnchor).indexOf(todayStr) >= 0;
  btn.classList.toggle('show', weekPanelActive && todayShown);
}
$('#hp-today-jump').onclick = async ()=>{
  if(weekDates(weekAnchor).indexOf(todayStr) < 0){
    setWeekAnchor(mondayOf(todayStr));
    await renderDays();
  }
  if(openDay !== todayStr){ setOpenDay(todayStr); await renderDays(); }
  scrollToToday(true);
};
