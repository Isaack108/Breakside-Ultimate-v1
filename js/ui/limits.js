// Injuries and limits on screen: the editor, and saving a change (which
// also updates plans already frozen for today and later).
import { COLOR_ORDER, findExercise, TRAINABLE } from '../data.js';
import { esc, formatShort } from '../util.js';
import { hurtDays, saveHurt, saveSettings, settings, todayStr } from '../storage/state.js';
import { BUILD_STEPS, isJumpId, REPEATS } from '../engine/build.js';
import {
  catsFor, easedAreas, givesArmBack, givesLegsBack, hasAnyLimit, isAdvanced, isBuild, LIMIT_AREAS, LIMIT_LEVELS, limitBlocks, limitHint, limits,
  limitsActive, limitsMore, normalizeLimits
} from '../engine/limits.js';
import { adviceFor } from '../engine/readiness.js';
import { hasThrown } from '../engine/throwing.js';
import { acceleratedToday } from '../engine/time-away.js';
import { FLYING, isFlying } from '../engine/speed.js';
import { lacksEquipment } from '../engine/equipment.js';
import { limitLiveDays } from '../engine/week.js';
import { renderBank } from './bank.js';
import { saidHurtToday } from './day-end.js';
import { $, $$, focusBack, root, toast } from './dom.js';
import { caution, cautionList, icon, remark } from './icons.js';
import { dragDown, glideTo } from './motion.js';
import { activePanel, rerenderActive, sheetClosed, sheetOpened } from './panels.js';

// ---------- injuries & limits: saving and the editor ----------
export const limitCount = () => { const L = limits(); return Object.keys(L.areas).length + L.skipEx.length; };
// The limits before the first one that saved today as a day that hurt. Back to them the same day, it was a mis-tap.
let beforeHurt = null;
const sameAs = L => JSON.stringify([LIMIT_AREAS.map(a=>L.areas[a.key] || ''), L.skipEx]);
export async function saveLimits(next){
  const wasActive = limitsActive(), before = limits();
  const clean = normalizeLimits(next);
  if(!hasAnyLimit(clean)){ delete clean.since; clean.note = ''; }
  else if(!wasActive || !clean.since) clean.since = todayStr;
  // See stepWaits in goals.js. For the streak it is the day the player said that something hurts.
  if(limitsMore(before, clean)){
    settings.limitsRaisedOn = todayStr;
    if(!hurtDays.has(todayStr)) beforeHurt = { on: todayStr, was: sameAs(before) };
    await saveHurt(todayStr, true);
  } else if(beforeHurt && beforeHurt.on === todayStr && beforeHurt.was === sameAs(clean) && !saidHurtToday()) await saveHurt(todayStr, false);
  settings.limits = clean;
  if(givesLegsBack(before, clean) || givesLegsBack(clean, before)) settings.legLimitsOn = todayStr;   // see openStepsOn in build.js
  // Accelerations come back before any other hard work on the legs does (see time-away.js). A limit undone the day it was set was a mis-tap.
  if(givesLegsBack(before, clean) && before.since !== todayStr) {
    settings.sprintsBackOn = todayStr;
    settings.sprintsBackLate = acceleratedToday();   // ticked before this, so they don't count
  }
  // Hard throwing waits for easy throwing in the same way (see throwing.js).
  if(givesArmBack(before, clean) && before.since !== todayStr){
    settings.armBackOn = todayStr;
    settings.armBackLate = hasThrown(todayStr);
  }
  await saveSettings();
  await limitLiveDays();
  renderBank();
  await rerenderActive();
}
export async function skipExerciseNamed(id){
  const ex = findExercise(id), L = limits();
  if(!ex || L.skipEx.indexOf(id) >= 0) return;
  await saveLimits(Object.assign({}, L, { skipEx: L.skipEx.concat([id]) }));
  toast(ex.name + ' is skipped from now on. Tap here to undo.', 'success', 8000, async ()=>{
    const cur = limits();
    await saveLimits(Object.assign({}, cur, { skipEx: cur.skipEx.filter(x=>x !== id) }));
  });
}
// What the draft limits leave out or lighten, from the bank at your tier.
const PILLAR_NAMES = { orange:'lifting', red:'speed work', blue:'conditioning', skill:'throwing and skills' };
function limitsEffect(L){
  const skipped = [], lighter = [];
  let lighterLift = false;
  COLOR_ORDER.forEach(c=> catsFor(c).forEach(cat=> cat.list.forEach(ex=>{
    if(lacksEquipment(ex)) return;
    if(limitBlocks(ex, L)) skipped.push(ex.name);
    else if(cat.key !== 'warm_up' && easedAreas(ex, L).length){ lighter.push(ex.name); if(c === 'orange') lighterLift = true; }
  })));
  // Not in a rotation, so the list above misses them.
  const added = isAdvanced() ? [] : [FLYING].concat(isBuild() ? BUILD_STEPS.reduce((all, s)=>all.concat(s.ids), []).filter(id=>isJumpId(id) || isFlying(id) || id === REPEATS) : []);
  added.map(findExercise).forEach(ex=>{ if(limitBlocks(ex, L) && skipped.indexOf(ex.name) < 0) skipped.push(ex.name); });
  return { skipped, lighter, lighterLift, gone: TRAINABLE.filter(c=> catsFor(c).every(cat=> cat.list.every(ex=>lacksEquipment(ex) || limitBlocks(ex, L)))) };
}
const NO_LIMIT = 'Nothing is limited: you get the full plan.';
// In the editor: a kind of work that is gone altogether, and behind a tap the names. `open` is whether they show already.
function limitsEffectHtml(L, open = false){
  const { skipped, lighter, lighterLift, gone } = limitsEffect(L);
  if(!skipped.length && !lighter.length) return NO_LIMIT;
  return (gone.length ? remark('<b>No ' + gone.map(c=>PILLAR_NAMES[c]).join(' or ') + '</b> is planned while this is set.') : '') +
    '<details class="details"' + (open ? ' open' : '') + '><summary>' + icon('chevron-right', 's') + 'Which exercises change</summary>' +
    (skipped.length ? '<p><b>Left out (' + skipped.length + '):</b> ' + esc(skipped.join(', ')) + '.</p>' : '') +
    (lighter.length ? '<p><b>Lighter (' + lighter.length + '):</b> ' + esc(lighter.join(', ')) + '. They have about a third fewer sets or minutes' +
      (lighterLift ? ', and lifts stop with at least 3 reps left' : '') + '.</p>' : '') + '</details>';
}
// The same in a line, beside the way to save.
function limitsCountText(L){
  const { skipped, lighter } = limitsEffect(L), exercises = n => n + ' exercise' + (n === 1 ? '' : 's');
  return !skipped.length && !lighter.length ? NO_LIMIT : [skipped.length && exercises(skipped.length) + ' left out', lighter.length && (skipped.length ? lighter.length : exercises(lighter.length)) + ' lighter'].filter(Boolean).join(', ') + '.';
}
let limitsDraft = null, limitsOpener = null;
let limitsIntro = '';
// The check-in may be open under it, and can't be reached until this is closed.
const under = () => $('#hp-readiness-modal');
// `why` is said at the top when something other than a button opens the editor.
// `later` is after the workout, when Today has no other way to the advice about pain.
export function openLimitsEditor(why, later = false){
  limitsIntro = why ? remark(esc(why)) : later ? cautionList(adviceFor('pain')) : '';
  limitsOpener = document.activeElement;
  limitsDraft = JSON.parse(JSON.stringify(limits()));
  renderLimitsEditor();
  $('#hp-limits-body').scrollTop = 0;
  under().inert = true;
  $('#hp-limits-modal').classList.add('open');
  sheetOpened(hideLimits);
  // For undoing the check-in that opened it. What the player has marked by then stays.
  const mine = limitsDraft, blank = JSON.stringify(mine);
  return ()=>{ if(limitsDraft === mine && JSON.stringify(mine) === blank && $('#hp-limits-modal').classList.contains('open')) closeLimits(); };
}
// The phone's Back hides it, like Cancel does.
const hideLimits = () => {
  $('#hp-limits-modal').classList.remove('open');
  under().inert = false;
  focusBack(limitsOpener);
  // The day may have ended or changed under it, and the player waits to close until it is gone.
  if(activePanel() === 'player') rerenderActive();
};
const closeLimits = () => { hideLimits(); sheetClosed(hideLimits); };
// Swiped or tapped away by accident, what was marked would be gone without a word.
const leaveLimits = () => {
  const now = limits(), lost = sameAs(limitsDraft) !== sameAs(now) || limitsDraft.note !== now.note;
  closeLimits();
  if(lost) toast('Your limits were not saved.', 'warn');
};
const effectOpen = () => !!$('#hp-lim-effect details[open]');
function paintLimitsEffect(){
  $('#hp-lim-effect').innerHTML = limitsEffectHtml(limitsDraft, effectOpen());
  const count = $('#limits-count'), words = limitsCountText(limitsDraft);
  count.innerHTML = words === NO_LIMIT ? words : '<button type="button" class="link" id="limits-names">' + words + '</button>';
  // The names are at the end of a long list, so the count leads to them.
  if(words !== NO_LIMIT) $('#limits-names').onclick = ()=>{ const names = $('#hp-lim-effect details'); names.open = true; $('summary', names).focus({ preventScroll: true }); glideTo($('#hp-lim-effect')); };
}
const areaHtml = (a, level) => '<div class="limit-area"><span><b>' + esc(a.label) + '</b><span class="quiet">' + esc(limitHint(a)) + '</span></span>' +
  '<div class="segments" role="radiogroup" aria-label="' + esc(a.label) + '">' + LIMIT_LEVELS.map(l=>'<button type="button" role="radio" class="choice" aria-checked="' + (level === l.key) + '" data-area="' + a.key + '" data-lv="' + l.key + '">' + l.label + '</button>').join('') + '</div></div>';
function renderLimitsEditor(){
  const L = limitsDraft, body = $('#hp-limits-body'), skipped = L.skipEx.map(findExercise).filter(Boolean), groups = [...new Set(LIMIT_AREAS.map(a=>a.group))];
  body.innerHTML = (limitsIntro ? '<div>' + limitsIntro + '</div>' : '') +
    '<div><p>Mark what hurts, not the diagnosis. The plan changes from today, and finished days stay as they were.</p>' +
      '<p><b>Easier</b> drops what loads it hardest and trims the rest. <b>Skip</b> takes out everything that uses it.</p></div>' +
    '<label class="field"><span>What\'s hurt? (optional)</span><input class="input" type="text" id="hp-lim-note" maxlength="80" placeholder="e.g. left heel, right hamstring" value="' + esc(L.note) + '">' +
      (L.since ? '<span class="quiet">Limited since ' + formatShort(L.since) + '</span>' : '') + '</label>' +
    groups.map(g=>'<section><h3 class="heading">' + esc(g) + '</h3>' + LIMIT_AREAS.filter(a=>a.group === g).map(a=>areaHtml(a, L.areas[a.key] || 'full')).join('') + '</section>').join('') +
    '<section><h3 class="heading">Single exercises you skip</h3>' +
      (skipped.length ? skipped.map(ex=>'<div class="row"><b class="main">' + esc(ex.name) + '</b><button type="button" class="round" data-unskip="' + ex.id + '" aria-label="Bring back ' + esc(ex.name) + '">' + icon('x') + '</button></div>').join('')
        : '<p>None. To skip one, open it in a workout: <i>This hurts</i> is at the bottom.</p>') + '</section>' +
    '<div id="hp-lim-effect"></div>' +
    caution('Pain that lasts more than a week or two, keeps getting worse, or changes how you move is worth showing a physio or doctor.');
  paintLimitsEffect();
  $$('[data-area]', body).forEach(b=>{
    b.onclick = ()=>{
      const a = b.dataset.area, lv = b.dataset.lv;
      if(lv === 'full') delete limitsDraft.areas[a]; else limitsDraft.areas[a] = lv;
      $$('[data-area="' + a + '"]', body).forEach(x=> x.setAttribute('aria-checked', String(x.dataset.lv === lv)));
      paintLimitsEffect();
    };
  });
  $$('[data-unskip]', body).forEach(b=>{
    b.onclick = ()=>{ limitsDraft.skipEx = limitsDraft.skipEx.filter(id=>id !== b.dataset.unskip); renderLimitsEditor(); };
  });
  $('#hp-lim-note', body).oninput = (e)=>{ limitsDraft.note = e.target.value.slice(0, 80); };
}
$('#hp-limits-save').onclick = async ()=>{
  closeLimits();
  const had = limitsActive();
  await saveLimits(limitsDraft);
  toast(limitsActive() ? 'Limits saved. From today the plan works around them.' : had ? 'Limits cleared: back to the full plan.' : 'No limits set.', 'success');
};
$('#hp-limits-clear').onclick = ()=>{ limitsDraft = { areas:{}, skipEx:[], note:'' }; renderLimitsEditor(); };
$('#hp-limits-cancel').onclick = closeLimits;
dragDown($('#hp-limits-modal').firstElementChild, ()=>$('#hp-limits-body'), leaveLimits);
$('#hp-limits-modal').onclick = (e)=>{ if(e.target === $('#hp-limits-modal')) leaveLimits(); };
// Any "Set limits" / "Edit" button anywhere in the app opens the editor.
root.addEventListener('click', (e)=>{
  const t = e.target && e.target.closest ? e.target.closest('[data-open-limits]') : null;
  if(t){ e.preventDefault(); e.stopPropagation(); openLimitsEditor('', t.dataset.openLimits === 'later'); }
});
