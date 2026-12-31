// One day's exercises: the rows with their ticks and logged sets, and
// the chips and notes about the day. Shared by the Today and week views.
import { TRAINABLE } from '../data.js';
import { esc } from '../util.js';
import { freezeDay, logSet, overloadLog, setLogged, todayStr } from '../storage/state.js';
import { restingUp } from '../engine/calendar.js';
import { onDay } from '../engine/equipment.js';
import { isHardWork } from '../engine/hard-days.js';
import { LANDING_CAT } from '../engine/landing.js';
import { LIFT_KINDS, liftLogDefaults, liftTarget, PAIRS, startWeight } from '../engine/lifting.js';
import { EASE_SCALE, easedAreas, howToSteps, sprintNote, trimMinutes, warmUpNote } from '../engine/limits.js';
import { isStopOrCut } from '../engine/planner.js';
import { BUILD_UPS, hasSoreSpot, isEasyScale, isLighterScale, isTrimmed } from '../engine/readiness.js';
import { activityOnDate, scoreOn } from '../engine/scoring.js';
import { deloadNote, setShare, showsDeload, taperNote } from '../engine/taper.js';
import { throwNote } from '../engine/throwing.js';
import { adjustVolForReadiness, epley1RM, volFor } from '../engine/volume.js';
import { kindOfDay, restComesFirst } from './day-end.js';
import { $, $$, toast } from './dom.js';
import { effortNote, effortText, HOW_HARD } from './effort.js';
import { buzz, feelTap } from './haptics.js';
import { dayMark, icon } from './icons.js';
import { startRest } from './rest-timer.js';
import { stepperHtml, wireSteppers } from './steppers.js';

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
  return (d.status.chipLabel && (!said || (kind !== 'session' && restComesFirst(d))) ? chip(esc(d.status.chipLabel), dayMark(d.status)) : '') +
    (lowSpeed(d, red.length) ? chip('Low volume, still max effort') : '') + easingChips(d) + resultChips(d);
});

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
// The three boxes, with what was typed, logged or lifted last time in them.
export function logBoxesHtml(d, r, { logRec, prevLog }){
  const logDef = liftLogDefaults(d), now = draftFor(d.dateStr, r.slotKey, r.ex.id) || logRec || prevLog;
  return '<div class="hp-load-grid">' +
      stepperHtml('w', now ? now.w : null, {step:5, min:0, max:800, def: prevLog ? prevLog.w : startWeight(r.ex.id), sub:'weight'}) +
      stepperHtml('reps', now ? now.reps : logDef.reps, {step:1, min:1, max:30, def:logDef.reps, sub:'reps'}) +
      stepperHtml('rpe', now ? now.rpe : logDef.rpe, {step:0.5, min:5, max:10, digits:1, def:logDef.rpe, sub:'how hard'}) +
    '</div>';
}
export function logPanelInner(d, r, facts){
  return '<div class="hp-swap-hint" style="margin:0 0 8px;">What you actually lifted, so you can see it go up over the weeks. ' + HOW_HARD + '</div>' + logBoxesHtml(d, r, facts) +
    '<div class="acts"><button type="button" class="button" data-role="load-save">Save weight</button>' +
      (facts.logRec ? '<button type="button" class="button" data-role="load-clear">Delete</button>' : '') + '</div>';
}
// A weight that was changed and not saved yet, and how to save it. Ticking its exercise does that. Until
// then it is a draft: a look at another page or a redraw keeps it, and another exercise in its place doesn't get it.
let typed = null;   // { slotKey, save }
let draft = null;   // { id, w, reps, rpe }
let boxes = null;   // how to save the boxes of the player's page, changed or not
export const hasDraft = (d, r) => !!draftFor(d.dateStr, r.slotKey, r.ex.id);
export const dropDraft = () => { typed = draft = null; };
// Saves them. Resolves to what takes the set back, or false without a weight.
export const saveBoxes = async () => boxes ? boxes() : false;
const draftFor = (dateStr, slotKey, exId) => draft && draft.id === [dateStr, slotKey, exId].join(' ') ? draft : null;
// `rows` are the ones being ticked: a weight typed for another lift stays a draft. Resolves to what takes the set back.
export async function saveTypedSet(rows){
  const now = typed;
  if(!now || !rows.some(r=>r.slotKey === now.slotKey)) return null;
  typed = null;
  return now.save();
}
// The taps inside an open part and a log panel.
export function wirePanels(container, d, rows, rerender){
  const dateStr = d.dateStr;
  typed = boxes = null;
  // The first tick or logged set freezes the day, so a schedule change made
  // mid-workout cannot rewrite the session you are in the middle of.
  const markStarted = ()=> freezeDay(d, rows, 'started');
  $$('[data-rest]', container).forEach(b=>{
    b.onclick = (ev)=>{ ev.stopPropagation(); startRest(Number(b.dataset.rest), b.dataset.restLabel || ''); };
  });
  $$('[data-load-panel]', container).forEach(panel=>{
    const slotKey = panel.dataset.loadPanel;
    const exId = panel.dataset.exid, existing = setLogged(dateStr, slotKey, exId);
    const prev = lastLoadFor(exId, dateStr);
    const logDef = liftLogDefaults(d), kept = draftFor(dateStr, slotKey, exId), from = kept || existing || prev || { w: null, reps: logDef.reps, rpe: logDef.rpe };
    const state = { w: from.w, reps: from.reps, rpe: from.rpe };
    panel.onclick = (ev)=> ev.stopPropagation();
    const saveBtn = panel.querySelector('[data-role="load-save"]');
    // Only once there is a weight, so that a tap that saves nothing isn't felt as one that did.
    const saver = saveBtn || (panel.dataset.saver && $(panel.dataset.saver)), ready = ()=>{ if(saver && state.w != null && !$('.tap-switch', saver)) feelTap(saver); };
    const save = async ()=>{
      if(state.w == null) return false;
      if(state.reps == null) state.reps = logDef.reps;
      const was = draft;
      typed = draft = null;
      await markStarted();
      await logSet(dateStr, slotKey, exId, { w: Number(state.w), reps: Number(state.reps), rpe: Number(state.rpe == null ? logDef.rpe : state.rpe) });
      return async ()=>{ await logSet(dateStr, slotKey, exId, existing || null); draft = was; };
    };
    if(panel.dataset.saver) boxes = save;
    wireSteppers(panel, state, ()=>{ typed = { slotKey, save }; draft = Object.assign({ id: [dateStr, slotKey, exId].join(' ') }, state); ready(); });
    if(kept) typed = { slotKey, save };
    ready();
    if(saveBtn) saveBtn.onclick = async (ev)=>{
      ev.stopPropagation();
      if(!await save()){ toast('Enter the weight you used first (tap + or −).', 'warn'); return; }
      buzz('set');
      toast('Set logged.', 'success');
      rerender();
    };
    const clearBtn = panel.querySelector('[data-role="load-clear"]');
    if(clearBtn) clearBtn.onclick = async (ev)=>{
      ev.stopPropagation();
      draft = null;
      await logSet(dateStr, slotKey, exId, null);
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
