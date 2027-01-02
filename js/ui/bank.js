// The exercise library, in You: every exercise by pillar and kind, a search, and a sheet with how to do each one. Its page
// is drawn when it opens, and again when something on it changes.
import { COLOR_ORDER, COLORS, EXERCISES, findExercise } from '../data.js';
import { esc, mondayOf } from '../util.js';
import { settings, todayStr } from '../storage/state.js';
import { isStepShut, openSteps } from '../engine/build.js';
import { equipmentNeeded, hasGym, lacksEquipment } from '../engine/equipment.js';
import { bankDate, doseLift, hasAdvancedLifts, isFirstLift, LIFT_KINDS, liftingStep, onBarbells } from '../engine/lifting.js';
import { easedAreas, howToSteps, isAdvanced, isBuild, limitBlocks, limits, sprintNote, STAGES, warmUpNote } from '../engine/limits.js';
import { throwWeeksBefore } from '../engine/goals.js';
import { isShuttle } from '../engine/repeat-sprints.js';
import { weeksTrainedBefore } from '../engine/scoring.js';
import { FLYING, FLYING_NEEDS } from '../engine/speed.js';
import { doseThrow, isThrowTooSoon, stepAfter, throwNote } from '../engine/throwing.js';
import { volFor } from '../engine/volume.js';
import { $, $$, lostFocus, toast } from './dom.js';
import { amountHtml } from './exercise-sheet.js';
import { caution, icon, pillarName, remark } from './icons.js';
import { saveLimits, skipExerciseNamed } from './limits.js';
import { watch } from './motion.js';
import { doseHtml, stopNote } from './parts-list.js';
import { dropSheet, openSheet } from './sheet.js';

// ---------- what it holds ----------
// The sets and reps shown for an exercise: what you would do today.
const throwWeeks = () => throwWeeksBefore(mondayOf(todayStr), weeksTrainedBefore(todayStr));
const bankVol = ex => volFor(doseThrow(doseLift(ex, bankDate(ex)), stepAfter(throwWeeks())));
const isLiftKind = cat => LIFT_KINDS.indexOf(cat.key) >= 0;
// A pillar's kinds, the lifts first, with each exercise once. Shuttles are no longer planned, so they aren't here.
export function libraryKinds(color){
  const seen = new Set();
  return EXERCISES[color].filter(isLiftKind).concat(EXERCISES[color].filter(cat=>!isLiftKind(cat)))
    .map(cat=>({ cat, list: cat.list.filter(ex=>!isShuttle(ex.id) && !seen.has(ex.id) && seen.add(ex.id)) })).filter(k=>k.list.length);
}
// An exercise with its pillar and its kind there, or undefined.
const inLibrary = id => COLOR_ORDER.flatMap(color=>libraryKinds(color).flatMap(({ cat, list })=>list.map(ex=>({ color, cat, ex })))).find(x=>x.ex.id === id);

// Why the plan leaves an exercise out, or gives less of it, as { row, why }: a few words for its row, and a sentence for its
// sheet, or '' where that says it anyway. What the player can change comes first, and the row shows only the first.
export function libraryStates({ color, cat, ex }){
  const isNotYet = x => !!x.tier && STAGES.indexOf(x.tier) > STAGES.indexOf(settings.tier), states = [];
  // Core lifts and carries are planned only with Advanced's lifting. Without a full gym everyone has the first lifts.
  const needsGym = !hasGym() && color === 'orange' && !isFirstLift(ex.id), leftOut = lacksEquipment(ex) || needsGym;
  const withAdvanced = !hasAdvancedLifts() && (cat.key === 'core_power' || cat.key === 'carry_finisher' || cat.key === 'contrast_complex');
  const stage = isNotYet(ex) ? ex.tier : isNotYet(cat) ? cat.tier : withAdvanced && !isAdvanced() ? 'advanced' : '', stageName = stage === 'build' ? 'Build' : 'Advanced';
  const isOut = limitBlocks(ex);
  if(limits().skipEx.indexOf(ex.id) >= 0) states.push({ row: 'You skip this one', why: '' });   // the bottom of its sheet says it
  else if(isOut) states.push({ row: 'Left out by your limits', why: 'Your injury limits leave it out.' });
  if(leftOut){ const gym = needsGym || equipmentNeeded(ex) === 'gym'; states.push({ row: gym ? 'Only with a full gym' : 'Needs dumbbells', why: (gym ? 'Your plan has it only with a full gym' : 'It needs dumbbells') + '. You can change what you have under Equipment, in You.' }); }
  if(stage) states.push({ row: 'Comes with ' + stageName, why: 'Your plan adds it in ' + stageName + ', once you have the base for it.' });
  else if(!leftOut && withAdvanced) states.push({ row: 'Comes after barbells', why: 'Your plan adds it with the rest of Advanced\'s lifts, after at least eight weeks with barbells.' });
  else if(isBuild() && isStepShut(ex, openSteps(todayStr))) states.push({ row: 'Not in your plan now', why: 'Build adds its harder work one kind at a time, and only while it fits your season. This one is not in your plan now.' });
  else if(isThrowTooSoon(ex, throwWeeks()) || (ex.id === FLYING && weeksTrainedBefore(todayStr) < FLYING_NEEDS.weeks)) states.push({ row: 'Comes in a few weeks', why: 'Your plan adds it after four trained weeks, once you have built up to it.' });
  else if(!leftOut && isLiftKind(cat) && !onBarbells(liftingStep(todayStr)) && !isFirstLift(ex.id)) states.push({ row: 'Comes with barbells', why: 'Your plan adds it with barbells, after the first lifts.' });
  if(!isOut && easedAreas(ex).length && cat.key !== 'warm_up') states.push({ row: 'Lighter for your limits', why: 'Lighter for your limits: your day has less of it than the usual amount here.' });
  return states;
}

// ---------- the page ----------
// Words that players search for and no line here has, by kind or exercise: gym shorthand and older names too.
const ALSO = { core_power: 'core abs', carry_finisher: 'core', core_stability_iso: 'core abs', landing: 'plyometrics', s2: 'flick',
  o5: 'rdl', o25: 'rdl db', o31: 'rdl', o9: 'db', o10: 'db', r11: 'resisted bodyweight', b4: 'z2 zone 2', b10: 'z2 zone 2', b8: 'suicide', b21: 'simulation', b22: 'back-to-back simulation', g4: 'cars banded mobility', g9: 'isometric' };
const openPillars = new Set();   // kept until the app is closed
const searchBox = () => $('#library-search');
const countWords = n => n + (n === 1 ? ' exercise' : ' exercises');
function libraryRow(x){
  const state = libraryStates(x)[0];
  return '<button type="button" class="row tap" id="library-' + x.ex.id + '" data-library="' + x.ex.id + '" aria-haspopup="dialog"><span class="main"><b>' + esc(x.ex.name) + '</b>' + (state ? '<span class="quiet">' + state.row + '</span>' : '') + '</span>' + doseHtml(bankVol(x.ex)) + '</button>';
}
function pillarRowHtml(color){
  const kinds = libraryKinds(color), open = openPillars.has(color), count = kinds.reduce((n, k)=>n + k.list.length, 0);
  return '<section class="opens' + (open ? ' open' : '') + '" data-part="library-' + color + '"><button type="button" class="row tap" id="library-' + color + '" data-opens-pillar="' + color + '" aria-expanded="' + open + '">' +
      '<span class="main"><b>' + pillarName(color) + '</b><span class="quiet">' + COLORS[color].desc + '</span></span><b class="number">' + count + '<small>exercises</small></b><span class="turns">' + icon('chevron-right', 's') + '</span></button>' +
    '<div class="opens-body" data-fold="library-' + color + '">' + kinds.map(({ cat, list })=>'<div class="list"><h3 class="quiet">' + esc(cat.label) + '</h3>' + list.map(ex=>libraryRow({ color, cat, ex })).join('') + '</div>').join('') + '</div></section>';
}
// What it finds: every word typed is in the name, in what it is for, or in the name of its kind or pillar.
export function librarySearch(typed){
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  return COLOR_ORDER.map(color=>({ color, found: libraryKinds(color).flatMap(({ cat, list })=>list.filter(ex=>{
    const text = [ex.name, ex.ben, cat.label, COLORS[color].label, ALSO[cat.key], ALSO[ex.id]].join(' ').toLowerCase();
    return words.every(w=>text.includes(w));
  }).map(ex=>({ color, cat, ex }))) })).filter(x=>x.found.length);
}
export function libraryHtml(typed = ''){
  if(!typed.trim()) return COLOR_ORDER.map(pillarRowHtml).join('');
  return librarySearch(typed).map(({ color, found })=>'<section class="list"><h3>' + pillarName(color) + '</h3>' + found.map(libraryRow).join('') + '</section>').join('');
}
export function renderLibrary(){
  const el = $('#library-list'), typed = searchBox().value, at = document.activeElement, had = at && el.contains(at) ? at.id : '';
  const play = typed.trim() ? ()=>{} : watch(el), n = librarySearch(typed).reduce((sum, x)=>sum + x.found.length, 0);
  el.innerHTML = libraryHtml(typed);
  $('#library-count').textContent = !typed.trim() ? '' : n ? countWords(n) : 'No exercise matches. Try one word, such as "hamstring" or "cut".';
  $$('[data-opens-pillar]', el).forEach(b=>{ b.onclick = ()=>{ const color = b.dataset.opensPillar; if(!openPillars.delete(color)) openPillars.add(color); renderLibrary(); }; });
  $$('[data-library]', el).forEach(b=>{ b.onclick = ()=>openLibrarySheet(b.dataset.library); });
  play();
  if(had && lostFocus() && $('#' + had)) $('#' + had).focus({ preventScroll: true });
  refreshLibrarySheet();
}
searchBox().oninput = renderLibrary;

// ---------- an exercise's sheet ----------
// The one that Today opens, without what belongs to a day: no swaps and no rest timer.
export function librarySheetHtml(id){
  const x = inLibrary(id), { ex, color, cat } = x, steps = howToSteps(ex, true), skipped = limits().skipEx.indexOf(id) >= 0, warmUp = warmUpNote(ex);
  const notes = [stopNote(sprintNote(ex)), stopNote(throwNote(ex))].filter(Boolean).map(n=>n.html(n.text)).join('') + (warmUp ? caution(esc(warmUp)) : '') + libraryStates(x).filter(s=>s.why).map(s=>remark(s.why)).join('') +
    (ex.id === 'g15' ? remark('Some days have an easier version. Do the one your day shows.') : '');
  const foot = lacksEquipment(ex) && !skipped ? '' : '<div class="sheet-foot"><h3 class="heading">This hurts' + (skipped ? '<span class="quiet">You skip this one from now on</span>' : '') + '</h3>' +
    (skipped ? '<button type="button" class="button plain" data-bring-back="' + id + '">Bring it back</button>' : limitBlocks(ex) ? '' : '<button type="button" class="button plain" data-skip="' + id + '">Skip it from now on</button>') +
    '<button type="button" class="button plain" data-open-limits>Set limits</button></div>';
  return '<div class="sheet-head"><div><h2 class="title-s" id="exercise-name" tabindex="-1">' + esc(ex.name) + '</h2>' + amountHtml({ shownVol: bankVol(ex) }) + '</div><button type="button" class="round" data-way-out aria-label="Close">' + icon('x') + '</button></div>' +
    '<div class="sheet-body" tabindex="0">' + (notes ? '<div class="sheet-notes">' + notes + '</div>' : '') +
      (steps.length ? '<section><h3 class="heading">How to do it</h3><ol class="steps">' + steps.map(s=>'<li>' + esc(s) + '</li>').join('') + '</ol></section>' : '') +
      '<section><h3 class="heading">What it\'s for</h3><p>' + pillarName(color, COLORS[color].label + '.') + ' ' + esc(ex.ben) + '</p></section></div>' + foot;
}
let librarySheet = null;   // { id, html } while it is open
function openLibrarySheet(id){
  const box = $('#exercise-sheet'), inner = box.firstElementChild;
  librarySheet = { id, html: librarySheetHtml(id) };
  inner.innerHTML = librarySheet.html;
  inner.onclick = librarySheetTaps;
  openSheet(box, ()=>$('#library-' + id), ()=>{ librarySheet = null; });
}
// Another device or a new day changed what it says. It closes, so that no tap lands on a button that has just changed.
function refreshLibrarySheet(){
  if(librarySheet && librarySheetHtml(librarySheet.id) !== librarySheet.html) dropSheet();
}
async function librarySheetTaps(e){
  const at = sel => e.target.closest && e.target.closest(sel), skip = at('[data-skip]'), back = at('[data-bring-back]');
  if(skip){ dropSheet(); await skipExerciseNamed(skip.dataset.skip); }
  else if(back){ dropSheet(); await bringBack(back.dataset.bringBack); }
  else if(at('[data-open-limits]')) dropSheet();   // js/ui/limits.js opens them
}
async function bringBack(id){
  const L = limits(), ex = findExercise(id);
  await saveLimits(Object.assign({}, L, { skipEx: L.skipEx.filter(x=>x !== id) }));
  toast(limitBlocks(ex) ? ex.name + ' is no longer skipped by itself, but your other limits still leave it out.' : 'You no longer skip ' + ex.name + '.', 'success');
}
