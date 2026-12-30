// The sheet behind an exercise's name: how to do it, what it is for, what to swap it for, and what to
// do if it hurts. Today and Plan open it, and each redraw of theirs brings an open one up to date.
import { COLORS, findCategory, findExercise } from '../data.js';
import { esc } from '../util.js';
import { overridesCache, saveSwap, todayStr } from '../storage/state.js';
import { isJump, isStepShut, sameJumpSlot } from '../engine/build.js';
import { noHardThrows, swapFitsCheckIn, takesNoSwap } from '../engine/check-in.js';
import { onDay } from '../engine/equipment.js';
import { isNearHardDay } from '../engine/hard-days.js';
import { LANDING_CAT, sameLandingSlot } from '../engine/landing.js';
import { catsFor, catsForPlan, exerciseBlocked, howToSteps, isAboveStage, isBuild, limits } from '../engine/limits.js';
import { samePart, SESSION_WARM_UP } from '../engine/practice.js';
import { extraSwaps } from '../engine/speed.js';
import { isSharp, isTopUp } from '../engine/taper.js';
import { ARM_CARE, THROWING_CAT } from '../engine/throwing.js';
import { doseDay } from '../engine/week.js';
import { isOrderOnly, offPath, splitDose } from './day-words.js';
import { $, $$ } from './dom.js';
import { icon, pillarName } from './icons.js';
import { skipExerciseNamed } from './limits.js';
import { watch } from './motion.js';
import { notesOf, SETTLES } from './parts-list.js';
import { activePanel } from './panels.js';
import { restStartHtml, startRest } from './rest-timer.js';
import { dropSheet, openSheet } from './sheet.js';
import { effortTip, rowFacts } from './workout-rows.js';

// ---------- swaps ----------
// The other exercises of a row's kind. A plain lift standing in for an Advanced lift-and-jump
// pair, or a lift from before the lifting steps, is of a kind no longer planned, so it comes from the bank.
function swapList(d, r, live){
  const cat = (live ? catsForPlan : catsFor)(r.color, d.openSteps, d.lifts).find(c=>c.key === r.catKey);
  if(r.catKey === ARM_CARE) return [];   // all three are on the day already
  if(isSharp(r.slotKey) || isTopUp(r.slotKey)) return [];   // nothing else fits so close to an event
  if(takesNoSwap(r)) return [];
  if(cat) return cat.list.concat(cat.replaced.filter(ex=>!live || !exerciseBlocked(ex)));
  const bank = findCategory(r.color, r.catKey);
  if(isJump(r)) return bank.list.filter(ex=>sameJumpSlot(ex.id, r.baseExId) && (!live || !exerciseBlocked(ex)));
  return bank && !bank.tier && r.color === 'orange' ? bank.list.filter(ex=>!live || !exerciseBlocked(ex)) : [];
}
// Whether the player swapped this row, and the swap is what it shows. A saved one that doesn't fit the day isn't.
const isPlayerSwap = (d, r) => r.ex.id !== r.baseExId && (overridesCache[d.dateStr] || {})[r.slotKey] === r.ex.id;
// Whether *Back to planned* would bring the planned exercise back. A limit or a check-in since the swap can rule it out,
// and the day would then have something else in its place, or nothing.
const plannedFits = (d, r) => onDay(d.dateStr, ()=>{
  const ex = findExercise(r.baseExId);
  return !!ex && (r.checked || d.dateStr < todayStr || (!exerciseBlocked(ex) && !isAboveStage(ex, findCategory(r.color, r.catKey)) && !(isBuild() && isStepShut(ex, d.openSteps)) && swapFitsCheckIn(d, r, ex)));
});
// The dose the day would give it in this row, after the check-in, the limits and a lighter week.
const doseOf = (d, r, rows, ex) => rowFacts(d, doseDay(rows.map(x=>x.slotKey === r.slotKey ? Object.assign({}, r, { ex }) : x), d).find(x=>x.slotKey === r.slotKey)).shownVol;
// What a row can be swapped for, as [{ ex, dose }]. The planned exercise of a swapped row isn't one of them: *Back to planned* brings it back.
export const swapChoices = (d, r, rows) => onDay(d.dateStr, ()=>{
  const live = d.dateStr >= todayStr, planned = isPlayerSwap(d, r) ? r.baseExId : null;
  return swapList(d, r, live).filter(ex=>r.catKey === LANDING_CAT ? sameLandingSlot(ex.id, r.baseExId) : r.catKey !== SESSION_WARM_UP || samePart(ex.id, r.baseExId))
    .concat(extraSwaps(r, rows, d.dateStr).filter(ex=>!live || !exerciseBlocked(ex)))
    .filter(ex=>(!live || swapFitsCheckIn(d, r, ex)) && ex.id !== r.ex.id && ex.id !== planned).map(ex=>({ ex, dose: doseOf(d, r, rows, ex) }));
});
// Why something the player may look for isn't in the list.
const missingSwaps = (d, r) => [isNearHardDay(d) && r.color === 'skill' ? 'Hard cuts, jumps and layouts aren\'t offered next to a hard day.' : '',
  r.catKey === THROWING_CAT && (!d.hardThrows || noHardThrows(d)) ? 'Hard throwing isn\'t offered today.' : ''].filter(Boolean).join(' ');

// ---------- what it holds ----------
const spokenDose = vol => { const { big, unit, rest } = splitDose(vol); return [[big, unit].filter(Boolean).join(' '), rest].filter(Boolean).join(', '); };
// The name and the dose stay in sight while the rest scrolls.
const headHtml = (r, facts) => '<div><h2 class="title-s" id="exercise-name" tabindex="-1">' + esc(r.ex.name) + '</h2>' + amountHtml(facts) + '</div>' +
  '<button type="button" class="round" data-way-out aria-label="Close">' + icon('x') + '</button>';
export function amountHtml(facts){
  const { big, unit, rest } = splitDose(facts.shownVol);
  return '<div class="sheet-dose">' + (big || unit ? '<span class="number">' + esc(big) + (unit ? '<small>' + esc(unit) + '</small>' : '') + '</span>' : '') +
    [rest, facts.trimmedFrom ? 'trimmed from ' + spokenDose(facts.trimmedFrom) : ''].filter(Boolean).map(t=>'<span class="quiet">' + esc(t) + '</span>').join('') + '</div>';
}
const swappedHtml = (d, r) => (isPlayerSwap(d, r) ? '<div class="sheet-swapped"><span>Instead of ' + esc((findExercise(r.baseExId) || { name: 'an exercise the app no longer has' }).name) + (plannedFits(d, r) ? '</span><button type="button" class="link plain" data-swap-back>Back to planned</button>' : ', which doesn\'t fit ' + (d.dateStr === todayStr ? 'today' : 'this day') + '</span>') + '</div>' : '');
function aboutHtml(r){
  const note = r.orderNote || '', inSight = offPath(note), order = inSight && !isOrderOnly(inSight) ? note.replace(inSight, '').trim() : note;
  return '<section><h3 class="heading">What it\'s for</h3><p>' + pillarName(r.color, COLORS[r.color].label + '.') + ' ' + esc(r.ex.ben) + (r.advanced ? ' <span class="tag">Advanced</span>' : '') + '</p>' + (order ? '<p>' + esc(order) + '</p>' : '') + '</section>';
}
function swapsHtml(d, r, rows, { live }){
  const choices = swapChoices(d, r, rows), missing = live ? missingSwaps(d, r) : '';
  return '<section class="sheet-swaps"><h3 class="heading">' + (r.checked ? 'Did something else?' : 'Swap it for') + '</h3>' +
    (choices.length ? '<div class="list">' + choices.map(({ ex, dose })=>'<button type="button" class="row tap" data-swap="' + ex.id + '" data-part="swap ' + ex.id + '"><span class="main"><b>' + esc(ex.name) + '</b><span class="quiet">' + esc(spokenDose(dose)) + '</span></span>' + icon('arrows-exchange', 's') + '</button>').join('') + '</div>'
      : '<p>' + (isPlayerSwap(d, r) ? 'No other swap fits here.' : 'Nothing else fits here.') + '</p>') + (missing ? '<p class="quiet">' + missing + '</p>' : '') + '</section>';
}
// Always in sight, below what scrolls.
const hurtsHtml = r => { const skipped = limits().skipEx.indexOf(r.ex.id) >= 0; return '<div class="sheet-foot"><h3 class="heading">This hurts' + (skipped ? '<span class="quiet">You skip this one from now on</span>' : '') + '</h3>' +
  (skipped ? '' : '<button type="button" class="button plain" data-skip="' + r.ex.id + '">Skip it from now on</button>') + '<button type="button" class="button plain" data-open-limits>Set limits</button></div>'; };
// `rest` adds the rest timer, for a row that has none of its own on the screen behind.
export const exerciseSheetHtml = (d, rows, r, { rest } = {}) => onDay(d.dateStr, ()=>{
  const facts = rowFacts(d, r), { live, soreSpot } = facts, steps = howToSteps(r.ex, live, soreSpot, d.back), notes = notesOf(d, r, facts).map(n=>n.html(n.text)).join('') + effortTip(d, r, facts), timer = rest && live ? restStartHtml(r.ex, r.color) : '';
  return '<div class="sheet-head" data-part="exercise" data-is="' + r.ex.id + '">' + headHtml(r, facts) + '</div><div class="sheet-body" tabindex="0">' + swappedHtml(d, r) +
    (notes ? '<div class="sheet-notes">' + notes + '</div>' : '') +
    (steps.length ? '<section><h3 class="heading">How to do it</h3><ol class="steps">' + steps.map(s=>'<li>' + esc(s) + '</li>').join('') + '</ol></section>' : '') +
    (timer ? '<div class="acts">' + timer + '</div>' : '') + swapsHtml(d, r, rows, facts) + aboutHtml(r) + '</div>' + (live ? hurtsHtml(r) : '');
});

// ---------- opening it, and keeping it up to date ----------
let openRow = null;   // { d, rows, r, redraw, rest, html } while it is open
const sheetBox = () => $('#exercise-sheet'), sheetInner = () => $('#exercise-sheet > div');
// A tap in the first half second after the list changes does nothing, so it can't land on an exercise that has only just
// come under the finger: after a swap, or a change on another device.
export const exerciseKey = (d, r) => d.dateStr + ' ' + r.slotKey;
function drawSheet(moves){
  const { d, rows, r, rest } = openRow, html = exerciseSheetHtml(d, rows, r, { rest });
  if(openRow.html === html) return;
  if(moves) openRow.settlesAt = Date.now() + SETTLES;
  const play = moves ? watch(sheetInner()) : null, focused = moves && sheetInner().contains(document.activeElement), at = moves ? $('.sheet-body', sheetInner()).scrollTop : 0;
  openRow.html = html;
  sheetInner().innerHTML = html;
  $('.sheet-body', sheetInner()).scrollTop = at;
  // What the keyboard was on has gone with the old page.
  if(focused) $('#exercise-name').focus({ preventScroll: true });
  if(play) play();
}
// `swaps` opens it at what the exercise can be swapped for.
export function openExercise(d, rows, r, redraw, { rest, swaps } = {}){
  openRow = { d, rows, r, redraw, rest };
  drawSheet(false);
  sheetInner().onclick = sheetTaps;
  const key = exerciseKey(d, r);
  openSheet(sheetBox(), ()=>$$('.screen.active [data-exercise]').find(el=>el.dataset.exercise === key), ()=>{ openRow = null; });
  const list = swaps && $('.sheet-swaps', sheetInner());
  if(list) $('.sheet-body', sheetInner()).scrollTop = list.offsetTop - $('.sheet-body', sheetInner()).offsetTop;
}
// After a redraw behind it, such as after a swap, a change on another device or midnight. `days` is every day that is
// on the screen now, as { d, rows }. A sheet whose exercise isn't on it any more closes.
// `panel` is the screen that was drawn: one that isn't in sight, such as after an Undo, says nothing about the sheet.
export function refreshExercise(panel, days, redraw){
  if(!openRow || activePanel() !== panel) return;
  const day = days.find(x=>x.d.dateStr === openRow.d.dateStr), r = day && day.rows.find(x=>x.slotKey === openRow.r.slotKey);
  if(!r){ dropSheet(); return; }
  Object.assign(openRow, day, { r, redraw });
  drawSheet(true);
}
async function swapTo(exId){
  const { d, r, redraw } = openRow;
  // The redraw drops a weight typed but not saved: it was for the other exercise.
  await saveSwap(d.dateStr, r, exId);
  await redraw();
  if(!openRow) return;
  // Its name and how-to are at the top.
  $('.sheet-body', sheetInner()).scrollTop = 0;
  $('#exercise-name').focus({ preventScroll: true });
}
async function sheetTaps(e){
  const at = sel => e.target.closest && e.target.closest(sel);
  if(openRow && Date.now() < openRow.settlesAt && at('[data-swap], [data-swap-back], [data-skip]')) return;
  const swap = at('[data-swap]'), skip = at('[data-skip]'), rest = at('[data-rest]');
  if(swap) await swapTo(swap.dataset.swap);
  else if(at('[data-swap-back]')) await swapTo(null);
  else if(rest){ dropSheet(); startRest(Number(rest.dataset.rest), rest.dataset.restLabel || ''); }
  else if(skip){ dropSheet(); await skipExerciseNamed(skip.dataset.skip); }
  else if(at('[data-open-limits]')) dropSheet();   // js/ui/limits.js opens them
}
