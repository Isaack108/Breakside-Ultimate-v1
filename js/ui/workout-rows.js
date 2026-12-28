// One day's exercises: the rows with their ticks, swaps, how-tos and logged sets, and
// the chips and notes about the day. Shared by the Today and week views.
import { COLOR_ORDER, COLORS, estMinutes, findCategory, TRAINABLE } from '../data.js';
import { esc } from '../util.js';
import {
  checklistCache, freezeDay, isDayLocked, logSet, overloadLog,
  overridesCache, saveSwap, setLogged, todayStr
} from '../storage/state.js';
import { doseTurns, isJump, sameJumpSlot } from '../engine/build.js';
import { playsOn, restingUp, sessionOn } from '../engine/calendar.js';
import { noHardThrows, swapFitsCheckIn } from '../engine/check-in.js';
import { onDay } from '../engine/equipment.js';
import { isHardWork, isNearHardDay } from '../engine/hard-days.js';
import { LANDING_CAT, sameLandingSlot } from '../engine/landing.js';
import { doseLift, LIFT_KINDS, liftLogDefaults, liftTarget, PAIRS, startWeight } from '../engine/lifting.js';
import {
  catsFor, catsForPlan, EASE_SCALE, easedAreas, exerciseBlocked, howToSteps, sprintNote, stageOf, trimMinutes, warmUpNote
} from '../engine/limits.js';
import { isStopOrCut, tierLabel } from '../engine/planner.js';
import { BALANCE_PART, doseNordic, HAMSTRING_CAT, samePart, SESSION_WARM_UP } from '../engine/practice.js';
import { BUILD_UPS, changesDay, hasSoreSpot, isEasyScale, isLighterScale, isTrimmed } from '../engine/readiness.js';
import { activityOnDate, scoreOn } from '../engine/scoring.js';
import { extraSwaps } from '../engine/speed.js';
import { deloadNote, isSharp, isTopUp, setShare, showsDeload, taperNote } from '../engine/taper.js';
import { ARM_CARE, doseThrow, THROWING_CAT, throwNote } from '../engine/throwing.js';
import { adjustVolForReadiness, epley1RM, volFor } from '../engine/volume.js';
import { tickRows } from '../engine/week.js';
import { dayEndHtml, kindOfDay, nextUp, restComesFirst, tapped } from './day-end.js';
import { $, $$, toast } from './dom.js';
import { effortNote, effortText, HOW_HARD } from './effort.js';
import { buzz, feelTap } from './haptics.js';
import { caution, dayMark, icon, pillarIcon, pillarName } from './icons.js';
import { skipExerciseNamed } from './limits.js';
import { restStartHtml, startRest } from './rest-timer.js';
import { stepperHtml, wireSteppers } from './steppers.js';
import { openLoadSlotKey, openSwapSlotKey, setOpenLoadSlotKey, setOpenSwapSlotKey } from './view.js';

// The HOW_TO cues as a numbered list. The bank passes withBenefit so phones,
// which hide the bank's "what it's for" column, still see it when expanded.
export function howHtml(ex, withBenefit, live = true, soreSpot = false, back = null){
  const steps = howToSteps(ex, live, soreSpot, back);
  if(!steps.length) return '';
  return '<div class="hp-how">' +
    (withBenefit ? '<div class="hp-how-ben">' + esc(ex.ben) + '</div>' : '') +
    '<div class="hp-how-label">How to do it</div>' +
    '<ol class="hp-how-steps">' + steps.map(s=>'<li>' + esc(s) + '</li>').join('') + '</ol>' +
  '</div>';
}

// Chips and summaries describe what is actually prescribed: the number of
// exercises per pillar. The old unit-based labels called 4–6 strength units
// "Full Session+" although they produce the same six exercises as three.
export const exerciseCount = n => n + ' exercise' + (n === 1 ? '' : 's');
function pillarCount(d, color){ return d.rows ? d.rows.filter(r=>r.color === color).length : d.counts[color] || 0; }
// How much a check-in, time away or a limit takes out of a lift. Under 1, the effort drops too.
const effortScale = (d, ex) => Math.min(d.readinessScale ? d.readinessScale.scale : 1, d.back ? d.back.share : 1, ex && d.dateStr >= todayStr && easedAreas(ex).length ? EASE_SCALE : 1);
// The day's lifting effort, or '' when a limit makes one lift easier than another: the rows then say it.
function dayEffort(d){
  const lifts = (d.rows || []).filter(r=>r.color === 'orange').map(r=>r.ex), pair = lifts.find(ex=>PAIRS[ex.id]);
  const scales = new Set(lifts.map(ex=>effortScale(d, ex)));
  return scales.size > 1 ? '' : effortText(liftTarget(d, pair), scales.size ? Array.from(scales)[0] : effortScale(d));
}
// One sprint exercise at full effort. Not for a day made smaller, or one of stops and cuts.
const lowSpeed = (d, n) => n === 1 && !isTrimmed(d) && !d.back && !(d.rows && d.rows.some(r=>r.color === 'red' && (isStopOrCut(r.catKey) || r.ex.id === BUILD_UPS)));
const chip = (text, mark = '', kind = '') => '<div class="hp-chip' + (kind ? ' ' + kind : '') + '">' + mark + '<span>' + text + '</span></div>';
export const dayChipsHtml = (d, withTime) => onDay(d.dateStr, ()=>chipsHtml(d, withTime));
function chipsHtml(d, withTime){
  const comp = scoreOn(d.dateStr);
  let html = '';
  if(d.status.isOff){
    html += chip('Day off', dayMark(d.status));
  } else if(d.status.chipLabel){
    html += chip(esc(d.status.chipLabel), dayMark(d.status));
  }
  if(d.isRest && !d.status.isOff) html += chip('Rest day', icon('zzz', 's'));
  COLOR_ORDER.forEach(color=>{
    const n = pillarCount(d, color);
    if(n <= 0) return;
    const c = COLORS[color];
    const sizeText = (d.rows ? exerciseCount(n) : tierLabel(n)) + (color==='red' && lowSpeed(d, n) ? ' (low volume, still max effort)' : '');
    const effort = color === 'orange' ? dayEffort(d) : '';
    html += chip(pillarName(color, c.label + ' · ' + sizeText + (effort ? ' · ' + effort : '')));
  });
  // Game and practice days leave it out: the game is the session.
  if(withTime && d.rows && d.rows.length && d.cls !== 'blocked' && !d.status.isOff && !d.isRest){
    html += chip('~' + estMinutes(d.rows) + ' min');
  }
  if(changesDay(d)){
    html += chip([isTrimmed(d) ? (d.readinessScale.source === 'back' ? 'Back: ' : 'Readiness: ') + d.readinessScale.label : '', hasSoreSpot(d) ? 'Sore spot' : ''].filter(Boolean).join(' · '), icon('alert-triangle', 's'));
  }
  return html + easingChips(d) + resultChips(d, comp);
}
function easingChips(d){
  let html = '';
  if(d.taper && !d.status.isOff) html += chip(esc(restingUp(d.taper.event, d.taper.daysOut)), icon('trending-down', 's'));
  if(showsDeload(d) && !d.status.isOff && !d.isRest) html += chip('Lighter week · half the sets', icon('trending-down', 's'));
  if(d.back && d.back.weeks) html += chip('Easing back · ' + Math.round(d.back.share * 100) + '%', icon('trending-down', 's'));
  if(d.back && d.back.post) html += chip('Post-season');
  return html;
}
// How the day went, once it has.
function resultChips(d, comp = scoreOn(d.dateStr)){
  let html = '';
  if(comp && comp.status === 'missed') html += chip('Missed', icon('x', 's'), 'bad');
  if(comp && comp.status === 'played') html += chip('Played', icon('check', 's'), 'good');
  if(comp && comp.status === 'external') html += chip('Logged externally', icon('check', 's'), 'good');
  else if(activityOnDate(d.dateStr)) html += chip('Activity synced', icon('check', 's'), 'good');
  return html;
}

// What Today says about the day besides its name and its parts, or ''.
export const dayFactsHtml = d => onDay(d.dateStr, ()=>{
  const kind = kindOfDay(d), red = (d.rows || []).filter(r=>r.color === 'red');
  // Left out where the day's name and line, or the practice on its path, already say it.
  const said = ['off', 'event', 'recovery', 'taper', 'pickup'].indexOf(kind) >= 0 || (kind === 'session' && d.status.source === 'manual');
  return (d.status.chipLabel && (!said || restComesFirst(d)) ? chip(esc(d.status.chipLabel), dayMark(d.status)) : '') +
    (lowSpeed(d, red.length) ? chip('Low volume, still max effort') : '') + easingChips(d) +
    (isDayLocked(d.dateStr) ? chip('Workout kept', icon('lock', 's')) : '') + resultChips(d);
});

export function dayNoteText(d){
  if(d.status.isOff) return 'Day off — no training or games scheduled.';
  return [windowNote(d), lacksNote(d), d.isRest ? '' : taperNote(d) || deloadNote(d)].filter(Boolean).join(' ') || null;
}
// What the day is without, if the player said so (see substitute.js).
const LIFT_AFTER = 'A short lift is added after it because no better day was free this week.';
const PICKUP = 'The pickup is not the whole workout, so the work below still counts.', PLAY_LATER = 'Do the sprints, landings, jumps and hard cuts before you play, while you are fresh.';
const isWorkFirst = d => (d.rows || []).some(r=>r.color === 'red' || r.catKey === LANDING_CAT || (TRAINABLE.indexOf(r.color) >= 0 && isHardWork(r.ex)));
// The part of it that Today's name, line and path don't show, or ''. On an Easy day a pickup is only for walking through.
export function dayKeptNote(d){
  const kind = kindOfDay(d);
  if(kind === 'off') return '';
  return [kind === 'session' && d.counts.orange > 0 && (d.rows || []).some(r=>r.color === 'orange') ? LIFT_AFTER.replace('it', d.session === 'game' ? 'the game' : 'practice') : '',
    d.cls === 'semi' && !isEasyScale(d.readinessScale.scale) && (d.rows || []).length ? PICKUP + (isWorkFirst(d) ? ' ' + PLAY_LATER : '') : '', lacksNote(d), d.isRest ? '' : taperNote(d) || deloadNote(d)].filter(Boolean).join(' ');
}
const lacksNote = d => [d.noField ? 'No field: no sprints, hard cuts, games or disc work here.' : '',
  d.noLifts ? 'No lift here: it is on another day if a safe one was free.' : '',
  d.gear ? 'No gym: ' + (d.gear === 'none' ? 'nothing here needs equipment.' : 'nothing here needs more than dumbbells.') : ''].filter(Boolean).join(' ');
function windowNote(d){
  const rows = d.rows || [], warmUp = rows.some(r=>r.catKey === SESSION_WARM_UP && r.ex.id !== BALANCE_PART);
  const nordics = rows.some(r=>r.catKey === HAMSTRING_CAT);
  if(d.status.note) return d.status.note + (d.status.source === 'event' ? (warmUp ? ' Start with the warm-up below.' : '')
    : !playsOn(d.dateStr) ? '' : ' There is a ' + sessionOn(d.dateStr) + ' on this day' + (warmUp ? ': do the short warm-up below first' + (nordics ? ', and the Nordics and Copenhagens after.' : '.') : '.'));
  if(d.isRest) return 'Rest day — no training. Recovery is part of the plan. If a game comes up, set it and the week re-plans around it.';
  if(d.cls==='blocked') return (d.session === 'game' ? 'Game' : d.session === 'practice' ? 'Practice' : 'Game or practice') + ' day — it counts as your session. ' +
    (warmUp ? 'Do the warm-up below first' + (nordics ? ', and the Nordics and Copenhagens after it ends' : '') +
        (rows.some(r=>r.catKey === 'ankle_calf') ? '. The ankle work can follow; the Recovery work is optional.' : '. The Recovery work is optional.')
      : pillarCount(d, 'prevention') ? 'Do the injury prevention work below; the Recovery work is optional.' : 'The Recovery work below is optional.') +
    (d.counts.orange > 0 ? ' ' + LIFT_AFTER : '');
  if(d.cls==='semi') return 'Casual pickup day — ' + PICKUP.replace('The', 'the') + (isWorkFirst(d) ? ' ' + PLAY_LATER : '');
  return null;
}

export function daySummaryText(d){
  if(d.status.isOff) return 'Day off';
  if(d.isRest) return 'Rest day';
  const parts = [];
  if(d.status.chipLabel) parts.push(d.status.chipLabel);
  COLOR_ORDER.forEach(c=>{
    const n = pillarCount(d, c);
    if(n > 0) parts.push(COLORS[c].label + ' ' + (d.rows ? exerciseCount(n) : tierLabel(n).toLowerCase()));
  });
  return parts.join(' · ') || 'Rest';
}

// The other exercises of a row's kind. A plain lift standing in for an Advanced lift-and-jump
// pair, or a lift from before the lifting steps, is of a kind no longer planned, so it comes from the bank.
function swapList(d, r, live){
  const cat = (live ? catsForPlan : catsFor)(r.color, d.openSteps, d.lifts).find(c=>c.key === r.catKey);
  if(r.catKey === ARM_CARE) return [];   // all three are on the day already
  if(isSharp(r.slotKey) || isTopUp(r.slotKey)) return [];   // nothing else fits so close to an event
  if(cat) return cat.list.concat(cat.replaced.filter(ex=>!live || !exerciseBlocked(ex)));
  const bank = findCategory(r.color, r.catKey);
  if(isJump(r)) return bank.list.filter(ex=>sameJumpSlot(ex.id, r.baseExId) && (!live || !exerciseBlocked(ex)));
  return bank && !bank.tier && r.color === 'orange' ? bank.list.filter(ex=>!live || !exerciseBlocked(ex)) : [];
}
// Which way to do it and how hard: full-strength, because it keeps players safe.
export const tip = html => '<div class="hp-ex-tip">' + html + '</div>';
const isStepLift = r => LIFT_KINDS.indexOf(r.catKey) >= 0;
// What a day gives each exercise: its dose after the check-in and the limits, its notes, and what was logged.
// The check-in trims sets on any day, frozen or not: a frozen plan stores
// the exercises, not their sets, so skipping the trim on frozen days put the
// full volume back after the first tick. Injury limits apply from today on.
export function rowFacts(d, r){
  const live = d.dateStr >= todayStr;
  const readinessScale = d.readinessScale ? d.readinessScale.scale : 1, soreSpot = !!d.readinessScale && hasSoreSpot(d);
  const baseVol = volFor(r.ex);
  const eased = live && r.catKey !== 'warm_up' ? easedAreas(r.ex) : [];
  const share = TRAINABLE.indexOf(r.color) >= 0 ? setShare(d, r) : 1;
  const setScale = Math.min(TRAINABLE.indexOf(r.color) >= 0 || r.catKey === LANDING_CAT ? readinessScale : 1, share, eased.length ? EASE_SCALE : 1);
  let shownVol = setScale < 1 ? adjustVolForReadiness(baseVol, setScale) : baseVol;
  // A Lighter day also shortens timed conditioning and skill work.
  const timed = r.color === 'blue' || r.color === 'skill';
  const minutes = Math.min(eased.length || (isLighterScale(readinessScale) && timed) ? EASE_SCALE : 1, timed ? share : 1);
  if(minutes < 1) shownVol = trimMinutes(shownVol, minutes);
  return { live, soreSpot, shownVol, trimmedFrom: shownVol !== baseVol ? String(baseVol).split(',')[0] : '', easedFor: eased.map(a=>a.label.toLowerCase()).join(', '),
    warmUp: live ? warmUpNote(r.ex, soreSpot, d.back) : '', stop: live ? sprintNote(r.ex) : '', stopThrow: live ? throwNote(r.ex) : '', effortCut: effortScale(d, r.ex),
    logRec: setLogged(d.dateStr, r.slotKey, r.ex.id), prevLog: lastLoadFor(r.ex.id, d.dateStr), loggable: r.color === 'orange' };
}
export const effortTip = (d, r, { effortCut }) => r.rpeTarget ? tip(effortCut < 1 ? '<b>' + (d.dateStr === todayStr ? 'Today' : 'This day') + ':</b> ' + effortText(r.rpeTarget, effortCut, r.ex)
  : '<b>' + (d.phase === 'inseason' && (d.lifts === 'steady' || d.lifts === 'light') ? 'In-season' : 'Week ' + r.progWeek) + ':</b> ' + effortText(r.rpeTarget, 1, r.ex) + ' ' + effortNote(r.rpeTarget)) : '';
export const loggedHtml = ({ logRec, prevLog }) => logRec ? '<div class="hp-load-prev logged">Logged: ' + logRec.w + ' x ' + logRec.reps + ', how hard ' + logRec.rpe +
    (epley1RM(logRec.w, logRec.reps, logRec.rpe) ? ' · estimated best ' + epley1RM(logRec.w, logRec.reps, logRec.rpe) : '') + '</div>'
  : prevLog ? '<div class="hp-load-prev">Last time: ' + prevLog.w + ' x ' + prevLog.reps + ', how hard ' + prevLog.rpe + '</div>' : '';
// How to do an exercise, its rest timer, what to swap it for, and what to do if it hurts.
export function howPanelInner(d, r, rows, { live, soreSpot }){
  const overrides = overridesCache[d.dateStr] || {}, near = live && isNearHardDay(d);
  const extras = extraSwaps(r, rows, d.dateStr).filter(ex=>!live || (!exerciseBlocked(ex) && swapFitsCheckIn(d, r, ex)));
  return howHtml(r.ex, false, live, soreSpot, d.back) +
    restStartHtml(r.ex, r.color) +
    '<div class="hp-how-label">Swap exercise</div>' +
    '<select data-role="swap-select" aria-label="Swap exercise">' +
      '<option value="">— Auto' + (isStepLift(r) ? '' : ' (rotates weekly)') + ' —</option>' +
      swapList(d, r, live).filter(ex=>!live || swapFitsCheckIn(d, r, ex)).filter(ex=>r.catKey === LANDING_CAT ? sameLandingSlot(ex.id, r.baseExId) : r.catKey !== SESSION_WARM_UP || samePart(ex.id, r.baseExId))
        .concat(extras).map(ex=>
        '<option value="' + ex.id + '" ' + (overrides[r.slotKey]===ex.id ? 'selected':'') + '>' + esc(ex.name) + ' — ' + esc(isJump(r) ? r.ex.vol : volFor(doseTurns(doseThrow(doseNordic(doseLift(ex, d), d), d.throwStep), stageOf(d)))) + '</option>').join('') +
    '</select>' +
    '<div class="hp-swap-hint">' + (extras.length ? (r.catKey === ARM_CARE ? 'One that needs no band is listed too.' : 'Runs that need no group or equipment are listed too.') : 'Same movement pattern (' + esc(r.catLabel) + ') only.') + (near && r.color === 'skill' ? ' Hard cuts, jumps and layouts aren\'t offered next to a hard day.' : '') +
      (live && r.catKey === THROWING_CAT && (!d.hardThrows || noHardThrows(d)) ? ' Hard throwing isn\'t offered today.' : '') + ' Set back to Auto ' + (isStepLift(r) ? 'for the planned lift' : 'to let it rotate') + '.</div>' +
    (live ? '<div class="hp-how-label" style="margin-top:12px">Injured or sore?</div>' +
      '<div class="hp-rest-start"><button type="button" class="hp-preset-btn" data-skip-ex="' + r.ex.id + '">This hurts: skip it from now on</button>' +
      '<button type="button" class="hp-link-btn" style="padding:0" data-open-limits>More limits</button></div>' : '');
}
export function logPanelInner(d, r, { logRec, prevLog }){
  const logDef = liftLogDefaults(d);
  return '<div class="hp-swap-hint" style="margin:0 0 8px;">What you actually lifted, so you can see it go up over the weeks. ' + HOW_HARD + '</div>' +
    '<div class="hp-load-grid">' +
      stepperHtml('w', logRec ? logRec.w : (prevLog ? prevLog.w : null), {step:5, min:0, max:800, def: prevLog ? prevLog.w : startWeight(r.ex.id), sub:'weight'}) +
      stepperHtml('reps', logRec ? logRec.reps : (prevLog ? prevLog.reps : logDef.reps), {step:1, min:1, max:30, def:logDef.reps, sub:'reps'}) +
      stepperHtml('rpe', logRec ? logRec.rpe : (prevLog ? prevLog.rpe : logDef.rpe), {step:0.5, min:5, max:10, digits:1, def:logDef.rpe, sub:'how hard'}) +
    '</div>' +
    '<div class="hp-btn-row"><button class="hp-btn primary" data-role="load-save">Save set</button>' +
      (logRec ? '<button class="hp-btn danger" data-role="load-clear">Delete</button>' : '') + '</div>';
}
export const exerciseRowsHtml = (d, rows) => onDay(d.dateStr, ()=>rowsHtml(d, rows));
function rowsHtml(d, rows){
  const next = nextUp(d, rows);
  return rows.map(r=>{
    const facts = rowFacts(d, r), { shownVol, trimmedFrom, logRec, loggable } = facts;
    const key = d.dateStr + ' ' + r.slotKey, isNext = r.slotKey === next;
    return '<div data-part="' + key + '" data-is="' + r.ex.id + '" data-ticked="' + !!r.checked + '">' +
      '<div class="hp-ex-row" data-slotkey="' + r.slotKey + '" data-date="' + d.dateStr + '" data-color="' + r.color + '" data-catkey="' + r.catKey + '" data-exid="' + r.ex.id + '">' +
        '<div class="hp-checkbox' + (r.checked?' checked':'') + (isNext ? ' next' : '') + '"' + (isNext ? ' data-next="' + key + '"' : '') + ' data-role="check" role="checkbox" tabindex="0" aria-label="' + esc(r.ex.name) + ' done" aria-checked="' + (r.checked?'true':'false') + '">' + icon('check', 's') + '</div>' +
        '<div class="hp-ex-info" data-role="info">' +
          '<div class="hp-ex-cat">' + pillarIcon(r.color, 's') + esc(r.catLabel) +
            (r.advanced ? '<span class="hp-adv-badge">Advanced</span>' : '') + '</div>' +
          '<div class="hp-ex-name' + (r.checked?' done':'') + '">' +
            (r.orderIndex ? '<span class="hp-ex-num">' + r.orderIndex + '</span>' : '') +
            (r.checked ? '<span class="struck">' + esc(r.ex.name) + '</span>' : esc(r.ex.name)) + '</div>' +
          '<div class="hp-ex-meta"><span class="hp-ex-dose">' + esc(shownVol) + (trimmedFrom ? ' (trimmed from ' + esc(trimmedFrom) + ')' : '') + '</span> · ' + esc(r.ex.ben) + '</div>' +
          (r.orderNote ? tip(r.orderNote) : '') +
          (facts.easedFor ? caution('Lighter for your limit: ' + esc(facts.easedFor)) : '') +
          (facts.warmUp ? caution(facts.warmUp) : '') +
          (facts.stop ? tip(esc(facts.stop)) : '') +
          (facts.stopThrow ? tip(esc(facts.stopThrow)) : '') +
          effortTip(d, r, facts) + loggedHtml(facts) +
        '</div>' +
        '<div class="hp-ex-btns">' +
          '<button class="hp-swap-btn" data-role="swap" title="How to do it, rest timer, or swap it" aria-label="How to do ' + esc(r.ex.name) + ', rest timer, or swap it">' + icon('arrows-exchange') + '</button>' +
          (loggable ? '<button class="hp-log-btn' + (logRec?' has-log':'') + '" data-role="log" title="Log the weight, reps and how hard it was" aria-label="Log the weight used for ' + esc(r.ex.name) + '">' + icon('pencil') + '</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="hp-swap-panel" data-fold="how ' + key + '" data-swap-panel="' + r.slotKey + '" style="display:' + (openSwapSlotKey===r.slotKey ? 'block':'none') + '">' + howPanelInner(d, r, rows, facts) + '</div>' +
      (loggable ? '<div class="hp-load-panel" data-fold="log ' + key + '" data-load-panel="' + r.slotKey + '" data-exid="' + r.ex.id + '" style="display:' + (openLoadSlotKey===r.slotKey ? 'block':'none') + '">' + logPanelInner(d, r, facts) + '</div>' : '') +
    '</div>';
  }).join('') + dayEndHtml(d, rows) || '<div class="hp-sub" style="margin-top:0">No standalone tasks today.</div>';
}

export function wireExerciseRows(container, d, rows, rerender){
  const dateStr = d.dateStr;
  $$('.hp-ex-row', container).forEach(row=>{
    const slotKey = row.dataset.slotkey;
    const chk = row.querySelector('[data-role="check"]');
    chk.onkeydown = (ev)=>{ if(ev.key === ' ' || ev.key === 'Enter'){ ev.preventDefault(); chk.click(); } };
    chk.onclick = async (ev)=>{
      ev.stopPropagation();
      const on = !(checklistCache[dateStr] || new Set()).has(slotKey);
      buzz('tick');
      if(on) tapped(d, rows);
      await tickRows(d, rows, rows.filter(r=>r.slotKey === slotKey), on);
      rerender();
    };
    feelTap(chk);
    const togglePanel = (ev)=>{
      ev.stopPropagation();
      setOpenSwapSlotKey((openSwapSlotKey === slotKey) ? null : slotKey);
      setOpenLoadSlotKey(null);
      rerender();
    };
    row.querySelector('[data-role="info"]').onclick = togglePanel;
    row.querySelector('[data-role="swap"]').onclick = togglePanel;
    const logBtn = row.querySelector('[data-role="log"]');
    if(logBtn) logBtn.onclick = (ev)=>{
      ev.stopPropagation();
      setOpenLoadSlotKey((openLoadSlotKey === slotKey) ? null : slotKey);
      setOpenSwapSlotKey(null);
      rerender();
    };
  });
  wirePanels(container, d, rows, rerender);
}
// A weight that was changed and not saved yet, and how to save it. Ticking its part on Today does that.
let typed = null;
export async function saveTypedSet(){
  const save = typed;
  typed = null;
  if(save) await save();
}
// The taps inside the how-to and log panels.
export function wirePanels(container, d, rows, rerender){
  const dateStr = d.dateStr;
  typed = null;
  // The first tick or logged set freezes the day, so a schedule change made
  // mid-workout cannot rewrite the session you are in the middle of.
  const markStarted = ()=> freezeDay(d, rows, 'started');
  $$('[data-rest]', container).forEach(b=>{
    b.onclick = (ev)=>{ ev.stopPropagation(); startRest(Number(b.dataset.rest), b.dataset.restLabel || ''); };
  });
  $$('[data-skip-ex]', container).forEach(b=>{
    b.onclick = (ev)=>{ ev.stopPropagation(); skipExerciseNamed(b.dataset.skipEx); };
  });

  $$('[data-role="swap-select"]', container).forEach(sel=>{
    sel.onchange = async (ev)=>{
      ev.stopPropagation();
      const slotKey = sel.closest('[data-swap-panel]').dataset.swapPanel;
      await saveSwap(dateStr, rows.find(r=>r.slotKey === slotKey), sel.value || null);
      rerender();
    };
    sel.onclick = (ev)=> ev.stopPropagation();
  });

  $$('[data-load-panel]', container).forEach(panel=>{
    const slotKey = panel.dataset.loadPanel;
    if(slotKey !== openLoadSlotKey && panel.dataset.shown === undefined) return;
    const exId = panel.dataset.exid, existing = setLogged(dateStr, slotKey, exId);
    const prev = lastLoadFor(exId, dateStr);
    const logDef = liftLogDefaults(d);
    const state = {
      w: existing ? existing.w : (prev ? prev.w : null),
      reps: existing ? existing.reps : (prev ? prev.reps : logDef.reps),
      rpe: existing ? existing.rpe : (prev ? prev.rpe : logDef.rpe)
    };
    panel.onclick = (ev)=> ev.stopPropagation();
    const saveBtn = panel.querySelector('[data-role="load-save"]');
    // Only once there is a weight, so that a tap that saves nothing isn't felt as one that did.
    const ready = ()=>{ if(saveBtn && state.w != null && !$('.tap-switch', saveBtn)) feelTap(saveBtn); };
    const save = async ()=>{
      if(state.w == null) return false;
      if(state.reps == null) state.reps = logDef.reps;
      await markStarted();
      await logSet(dateStr, slotKey, exId, { w: Number(state.w), reps: Number(state.reps), rpe: Number(state.rpe == null ? logDef.rpe : state.rpe) });
      return true;
    };
    wireSteppers(panel, state, ()=>{ typed = save; ready(); });
    ready();
    if(saveBtn) saveBtn.onclick = async (ev)=>{
      ev.stopPropagation();
      if(!await save()){ toast('Enter the weight you used first (tap + or −).', 'warn'); return; }
      buzz('set');
      setOpenLoadSlotKey(null);
      toast('Set logged.', 'success');
      rerender();
    };
    const clearBtn = panel.querySelector('[data-role="load-clear"]');
    if(clearBtn) clearBtn.onclick = async (ev)=>{
      ev.stopPropagation();
      await logSet(dateStr, slotKey, exId, null);
      setOpenLoadSlotKey(null);
      rerender();
    };
  });
}

function lastLoadFor(exId, beforeDate){
  if(!exId) return null;
  const dates = Object.keys(overloadLog).filter(d=>d < beforeDate).sort().reverse();
  for(const d of dates){
    const slots = overloadLog[d];
    for(const k of Object.keys(slots)){
      if(slots[k].exId === exId) return Object.assign({date:d}, slots[k]);
    }
  }
  return null;
}
