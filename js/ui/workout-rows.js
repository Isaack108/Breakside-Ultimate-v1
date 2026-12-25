// One day's exercises: the rows with their ticks, swaps, how-tos and logged sets, and
// the chips and notes about the day. Shared by the Today and week views.
import { COLOR_ORDER, COLORS, estMinutes, findCategory, TRAINABLE } from '../data.js';
import { esc, mondayOf } from '../util.js';
import {
  checklistCache, dateStatusCache, freezeDay, isDayLocked, lockDay, overloadLog,
  overridesCache, saveDateStatus, saveDayChecklist, saveDayOverrides, saveOverload, todayStr, unlockDay
} from '../storage/state.js';
import { doseTurns, isJump, sameJumpSlot } from '../engine/build.js';
import { sessionOn } from '../engine/calendar.js';
import { noHardThrows, removedUnits, swapFitsCheckIn } from '../engine/check-in.js';
import { isHardWork, isNearHardDay } from '../engine/hard-days.js';
import { LANDING_CAT, sameLandingSlot } from '../engine/landing.js';
import { doseLift, LIFT_KINDS, liftLogDefaults, liftTarget, startWeight } from '../engine/lifting.js';
import {
  catsFor, catsForPlan, EASE_SCALE, easedAreas, exerciseBlocked, howToSteps, sprintNote, stageOf, trimMinutes, warmUpNote
} from '../engine/limits.js';
import { isStopOrCut, tierLabel } from '../engine/planner.js';
import { BALANCE_PART, doseNordic, HAMSTRING_CAT, samePart, SESSION_WARM_UP } from '../engine/practice.js';
import { BUILD_UPS, changesDay, hasSoreSpot, hasUpperSpot, isLighterScale, isTrimmed } from '../engine/readiness.js';
import { activityOnDate, scoreOn } from '../engine/scoring.js';
import { extraSwaps, isFlying } from '../engine/speed.js';
import { deloadNote, isSharp, isTopUp, setShare, showsDeload, taperNote } from '../engine/taper.js';
import { ARM_CARE, doseThrow, isHardThrow, THROWING_CAT, throwNote } from '../engine/throwing.js';
import { adjustVolForReadiness, epley1RM, readinessRpeCap, volFor } from '../engine/volume.js';
import { loadWeekData } from '../engine/week.js';
import { $$, toast } from './dom.js';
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
export function dayChipsHtml(d, withTime){
  const comp = scoreOn(d.dateStr);
  let html = '';
  if(d.status.isOff){
    html += '<div class="hp-chip offchip">Day Off</div>';
  } else if(d.status.chipLabel){
    html += '<div class="hp-chip ' + d.status.chipClass + '"' + (d.status.chipClass === 'game' ? ' style="background:' + d.status.chipHex + '"' : '') + '>' + esc(d.status.chipLabel) + '</div>';
  }
  if(d.isRest && !d.status.isOff) html += '<div class="hp-chip offchip">Rest day</div>';
  COLOR_ORDER.forEach(color=>{
    const n = pillarCount(d, color);
    if(n <= 0) return;
    const c = COLORS[color];
    const sizeText = (d.rows ? exerciseCount(n) : tierLabel(n)) + (color==='red' && n===1 && !isTrimmed(d) && !d.back && !(d.rows && d.rows.some(r=>r.color === 'red' && (isStopOrCut(r.catKey) || r.ex.id === BUILD_UPS))) ? ' (low volume, still max effort)' : '');
    const rpeTarget = color==='orange' ? liftTarget(d, ((d.rows || []).find(r=>r.catKey === 'contrast_complex') || {}).ex) : null;
    html += '<div class="hp-chip" style="background:' + c.dim + '; color:' + c.hex + '">' + c.label + ' · ' + sizeText +
      (rpeTarget ? ' · ' + (d.back && (d.back.weeks || d.back.post) ? readinessRpeCap(rpeTarget.label, d.back.share) + ' max' : rpeTarget.label) : '') + '</div>';
  });
  // Game and practice days leave it out: the game is the session.
  if(withTime && d.rows && d.rows.length && d.cls !== 'blocked' && !d.status.isOff && !d.isRest){
    html += '<div class="hp-chip timechip">~' + estMinutes(d.rows) + ' min</div>';
  }
  if(changesDay(d)){
    html += '<div class="hp-chip readychip" style="color:' + d.readinessScale.color + '">' +
      [isTrimmed(d) ? (d.readinessScale.source === 'back' ? 'Back: ' : 'Readiness: ') + d.readinessScale.label : '', hasSoreSpot(d) ? 'Sore spot' : ''].filter(Boolean).join(' · ') + '</div>';
  }
  if(d.taper && !d.status.isOff) html += '<div class="hp-chip taper">Taper (' + d.taper.daysOut + 'd to ' + esc(d.taper.event.name) + ')</div>';
  if(showsDeload(d) && !d.status.isOff && !d.isRest) html += '<div class="hp-chip taper">Deload · half the sets</div>';
  if(d.back && d.back.weeks) html += '<div class="hp-chip readychip">Easing back · ' + Math.round(d.back.share * 100) + '%</div>';
  if(d.back && d.back.post) html += '<div class="hp-chip readychip">Post-season</div>';
  if(comp && comp.status === 'missed') html += '<div class="hp-chip missedchip">Missed</div>';
  if(comp && comp.status === 'played') html += '<div class="hp-chip verifiedchip">Played</div>';
  if(comp && comp.status === 'external') html += '<div class="hp-chip verifiedchip">Logged externally</div>';
  else if(activityOnDate(d.dateStr)) html += '<div class="hp-chip verifiedchip">Activity synced</div>';
  return html;
}

export function dayNoteText(d){
  if(d.status.isOff) return 'Day off — no training or games scheduled.';
  return [windowNote(d), d.isRest ? '' : taperNote(d) || deloadNote(d)].filter(Boolean).join(' ') || null;
}
function windowNote(d){
  const rows = d.rows || [], warmUp = rows.some(r=>r.catKey === SESSION_WARM_UP && r.ex.id !== BALANCE_PART);
  const nordics = rows.some(r=>r.catKey === HAMSTRING_CAT);
  if(d.status.note) return d.status.note + (d.status.source === 'event' ? (warmUp ? ' Start with the warm-up below.' : '')
    : sessionOn(d.dateStr) !== 'practice' ? '' : ' There is a practice on this day' + (warmUp ? ': do the short warm-up below first' + (nordics ? ', and the Nordics and Copenhagens after.' : '.') : '.'));
  if(d.isRest) return 'Rest day — no training. Recovery is part of the plan. If a game comes up, set it and the week re-plans around it.';
  if(d.cls==='blocked') return 'Game or practice day — it counts as your session. ' +
    (warmUp ? 'Do the warm-up below first' + (nordics ? ', and the Nordics and Copenhagens after it ends' : '') +
        (rows.some(r=>r.catKey === 'ankle_calf') ? '. The ankle work can follow; the Recovery work is optional.' : '. The Recovery work is optional.')
      : pillarCount(d, 'prevention') ? 'Do the Prevention work below; the Recovery work is optional.' : 'The Recovery work below is optional.') +
    (d.counts.orange > 0 ? ' A short lift is added after it because no better day was free this week.' : '');
  if(d.cls==='semi') return 'Casual pickup day — the pickup is not the whole workout, so the work below still counts.' +
    (rows.some(r=>r.color === 'red' || r.catKey === LANDING_CAT || (TRAINABLE.indexOf(r.color) >= 0 && isHardWork(r.ex))) ? ' Do the sprints, landings, jumps and hard cuts before you play, while you are fresh.' : '');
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
const isStepLift = r => LIFT_KINDS.indexOf(r.catKey) >= 0;
export function exerciseRowsHtml(d, rows){
  const overrides = overridesCache[d.dateStr] || {};
  // The check-in trims sets on any day, frozen or not: a frozen plan stores
  // the exercises, not their sets, so skipping the trim on frozen days put the
  // full volume back after the first tick. Injury limits apply from today on.
  const live = d.dateStr >= todayStr;
  const readinessScale = d.readinessScale ? d.readinessScale.scale : 1, soreSpot = !!d.readinessScale && hasSoreSpot(d);
  // After time away and in a taper, training is cut to a share of the sets (landings have a dose of their own).
  const backShare = d.back ? d.back.share : 1;
  const logDef = liftLogDefaults(d), near = live && isNearHardDay(d);
  return rows.map(r=>{
    const baseVol = volFor(r.ex);
    const eased = live && r.catKey !== 'warm_up' ? easedAreas(r.ex) : [];
    const share = TRAINABLE.indexOf(r.color) >= 0 ? setShare(d, r) : 1;
    const setScale = Math.min(TRAINABLE.indexOf(r.color) >= 0 || r.catKey === LANDING_CAT ? readinessScale : 1, share, eased.length ? EASE_SCALE : 1);
    let shownVol = setScale < 1 ? adjustVolForReadiness(baseVol, setScale) : baseVol;
    // A Lighter day also shortens timed conditioning and skill work.
    const timed = r.color === 'blue' || r.color === 'skill';
    const minutes = Math.min(eased.length || (isLighterScale(readinessScale) && timed) ? EASE_SCALE : 1, timed ? share : 1);
    if(minutes < 1) shownVol = trimMinutes(shownVol, minutes);
    const rpeScale = Math.min(readinessScale, backShare, eased.length ? EASE_SCALE : 1);
    const logRec = (overloadLog[d.dateStr] || {})[r.slotKey];
    const prevLog = lastLoadFor(r.ex.id, d.dateStr);
    const loggable = r.color === 'orange';
    const extras = extraSwaps(r, rows, d.dateStr).filter(ex=>!live || (!exerciseBlocked(ex) && swapFitsCheckIn(d, r, ex)));
    return '<div>' +
      '<div class="hp-ex-row" data-slotkey="' + r.slotKey + '" data-date="' + d.dateStr + '" data-color="' + r.color + '" data-catkey="' + r.catKey + '" data-exid="' + r.ex.id + '">' +
        '<div class="hp-ex-color-tab" style="background:' + COLORS[r.color].hex + '"></div>' +
        '<div class="hp-checkbox' + (r.checked?' checked':'') + '" data-role="check" role="checkbox" tabindex="0" aria-label="' + esc(r.ex.name) + ' done" aria-checked="' + (r.checked?'true':'false') + '"></div>' +
        '<div class="hp-ex-info" data-role="info">' +
          '<div class="hp-ex-cat">' + esc(r.catLabel) +
            (r.advanced ? '<span class="hp-adv-badge">ADV</span>' : '') + '</div>' +
          '<div class="hp-ex-name' + (r.checked?' done':'') + '">' +
            (r.orderIndex ? '<span style="display:inline-block; width:20px; height:20px; background:' + COLORS[r.color].hex +
              '; color:#0d1410; border-radius:50%; text-align:center; line-height:20px; font-size:11px; font-weight:700; margin-right:6px; font-family:\'JetBrains Mono\';">' + r.orderIndex + '</span>' : '') +
            esc(r.ex.name) + '</div>' +
          '<div class="hp-ex-meta">' + esc(shownVol) + (shownVol !== baseVol ? ' (trimmed from ' + esc(String(baseVol).split(',')[0]) + ')' : '') + ' · ' + esc(r.ex.ben) + '</div>' +
          (r.orderNote ? '<div class="hp-ex-order-note">' + r.orderNote + '</div>' : '') +
          (eased.length ? '<div class="hp-ex-limit">Lighter for your limit: ' + esc(eased.map(a=>a.label.toLowerCase()).join(', ')) + '</div>' : '') +
          (live && warmUpNote(r.ex, soreSpot, d.back) ? '<div class="hp-ex-limit">' + warmUpNote(r.ex, soreSpot, d.back) + '</div>' : '') +
          (live && sprintNote(r.ex) ? '<div class="hp-ex-order-note">' + esc(sprintNote(r.ex)) + '</div>' : '') +
          (live && throwNote(r.ex) ? '<div class="hp-ex-order-note">' + esc(throwNote(r.ex)) + '</div>' : '') +
          (r.rpeTarget ? '<div style="color:var(--orange); font-family:\'JetBrains Mono\'; font-size:11px; margin-top:3px;"><b>' + (d.phase === 'inseason' && (d.lifts === 'steady' || d.lifts === 'light') ? 'In-season' : 'Week ' + r.progWeek) + ':</b> ' + r.rpeTarget.label + ' ' + r.rpeTarget.desc +
            (rpeScale < 1 ? ' · <b>today: ' + readinessRpeCap(r.rpeTarget.label, rpeScale) + ' max</b>' : '') + '</div>' : '') +
          (logRec ? '<div class="hp-load-prev">Logged: ' + logRec.w + ' x ' + logRec.reps + ' @ RPE ' + logRec.rpe +
            (epley1RM(logRec.w, logRec.reps, logRec.rpe) ? ' · e1RM ' + epley1RM(logRec.w, logRec.reps, logRec.rpe) : '') + '</div>'
            : (prevLog ? '<div class="hp-load-prev" style="color:var(--ink-dim)">Last time: ' + prevLog.w + ' x ' + prevLog.reps + ' @ RPE ' + prevLog.rpe + '</div>' : '')) +
        '</div>' +
        '<div class="hp-ex-btns">' +
          '<button class="hp-swap-btn" data-role="swap" title="How to do it, rest timer, or swap it" aria-label="How to do ' + esc(r.ex.name) + ', rest timer, or swap it">&#8646;</button>' +
          (loggable ? '<button class="hp-log-btn' + (logRec?' has-log':'') + '" data-role="log" title="Log weight / reps / RPE actually used" aria-label="Log the weight used for ' + esc(r.ex.name) + '">&#9638;</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="hp-swap-panel" data-swap-panel="' + r.slotKey + '" style="display:' + (openSwapSlotKey===r.slotKey ? 'block':'none') + '">' +
        howHtml(r.ex, false, live, soreSpot, d.back) +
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
          '<button type="button" class="hp-link-btn" style="padding:0" data-open-limits>More limits ›</button></div>' : '') +
      '</div>' +
      (loggable ? '<div class="hp-load-panel" data-load-panel="' + r.slotKey + '" style="display:' + (openLoadSlotKey===r.slotKey ? 'block':'none') + '">' +
        '<div class="hp-swap-hint" style="margin:0 0 8px;">What you actually lifted — verifies the wave is progressing, not just displaying a target.</div>' +
        '<div class="hp-load-grid">' +
          stepperHtml('w', logRec ? logRec.w : (prevLog ? prevLog.w : null), {step:5, min:0, max:800, def: prevLog ? prevLog.w : startWeight(r.ex.id), sub:'weight'}) +
          stepperHtml('reps', logRec ? logRec.reps : (prevLog ? prevLog.reps : logDef.reps), {step:1, min:1, max:30, def:logDef.reps, sub:'reps'}) +
          stepperHtml('rpe', logRec ? logRec.rpe : (prevLog ? prevLog.rpe : logDef.rpe), {step:0.5, min:5, max:10, digits:1, def:logDef.rpe, sub:'RPE'}) +
        '</div>' +
        '<div class="hp-btn-row"><button class="hp-btn primary" data-role="load-save">Save set</button>' +
          (logRec ? '<button class="hp-btn danger" data-role="load-clear">Delete</button>' : '') + '</div>' +
      '</div>' : '') +
    '</div>';
  }).join('') || '<div style="color:var(--ink-dim); font-size:12.5px; padding:8px 0;">No standalone tasks today.</div>';
}

export function wireExerciseRows(container, d, rows, rerender){
  const dateStr = d.dateStr;
  // The first tick or logged set freezes the day, so a schedule change made
  // mid-workout cannot rewrite the session you are in the middle of.
  const markStarted = ()=> freezeDay(d, rows, 'started');
  $$('.hp-ex-row', container).forEach(row=>{
    const slotKey = row.dataset.slotkey;
    const chk = row.querySelector('[data-role="check"]');
    chk.onkeydown = (ev)=>{ if(ev.key === ' ' || ev.key === 'Enter'){ ev.preventDefault(); chk.click(); } };
    chk.onclick = async (ev)=>{
      ev.stopPropagation();
      await markStarted();
      const set = checklistCache[dateStr] || (checklistCache[dateStr] = new Set());
      if(set.has(slotKey)) set.delete(slotKey);
      else set.add(slotKey);
      await saveDayChecklist(dateStr);
      rerender();
    };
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
      const ovr = overridesCache[dateStr] || (overridesCache[dateStr] = {});
      if(sel.value) ovr[slotKey] = sel.value;
      else delete ovr[slotKey];
      await saveDayOverrides(dateStr);
      rerender();
    };
    sel.onclick = (ev)=> ev.stopPropagation();
  });

  $$('[data-load-panel]', container).forEach(panel=>{
    const slotKey = panel.dataset.loadPanel;
    if(slotKey !== openLoadSlotKey) return;
    const row = $$('.hp-ex-row', container).find(r=>r.dataset.slotkey === slotKey);
    const exId = row ? row.dataset.exid : null;
    const existing = (overloadLog[dateStr] || {})[slotKey];
    const prev = lastLoadFor(exId, dateStr);
    const logDef = liftLogDefaults(d);
    const state = {
      w: existing ? existing.w : (prev ? prev.w : null),
      reps: existing ? existing.reps : (prev ? prev.reps : logDef.reps),
      rpe: existing ? existing.rpe : (prev ? prev.rpe : logDef.rpe)
    };
    panel.onclick = (ev)=> ev.stopPropagation();
    wireSteppers(panel, state);
    const saveBtn = panel.querySelector('[data-role="load-save"]');
    if(saveBtn) saveBtn.onclick = async (ev)=>{
      ev.stopPropagation();
      if(state.w == null){ toast('Enter the weight you used first (tap + or −).', 'warn'); return; }
      if(state.reps == null) state.reps = logDef.reps;
      await markStarted();
      if(!overloadLog[dateStr]) overloadLog[dateStr] = {};
      overloadLog[dateStr][slotKey] = { exId, w: Number(state.w), reps: Number(state.reps), rpe: Number(state.rpe == null ? logDef.rpe : state.rpe) };
      await saveOverload();
      setOpenLoadSlotKey(null);
      toast('Set logged.', 'success');
      rerender();
    };
    const clearBtn = panel.querySelector('[data-role="load-clear"]');
    if(clearBtn) clearBtn.onclick = async (ev)=>{
      ev.stopPropagation();
      if(overloadLog[dateStr]) delete overloadLog[dateStr][slotKey];
      await saveOverload();
      setOpenLoadSlotKey(null);
      rerender();
    };
  });
}

export async function toggleDayOff(dateStr){
  const current = dateStatusCache[dateStr] || {level:0, off:false};
  const status = {level: current.level, off: !current.off};
  // What a low check-in, or a first day back, took out of the day stays gone; only the rest may move.
  if(status.off){
    const { week } = await loadWeekData(mondayOf(dateStr)), d = week.days.find(x=>x.dateStr === dateStr);
    if(changesDay(d) || hasUpperSpot(d)) status.removed = removedUnits(d);
  }
  await saveDateStatus(dateStr, status);
}
export async function toggleDayLock(d, rows){
  if(isDayLocked(d.dateStr)) await unlockDay(d.dateStr);
  else await lockDay(d.dateStr, d, rows);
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
