// Injuries and limits on screen: the banner, the editor, and saving a change (which
// also updates plans already frozen for today and later).
import { COLOR_ORDER, findExercise, TRAINABLE } from '../data.js';
import { esc, formatShort, mondayOf } from '../util.js';
import { freezeDay, planCache, saveSettings, settings, todayStr } from '../storage/state.js';
import { BUILD_STEPS, isJumpId } from '../engine/build.js';
import {
  catsFor, easedAreas, exerciseBlocked, givesArmBack, givesLegsBack, hasAnyLimit, isAdvanced, isBuild, LIMIT_AREAS, LIMIT_LEVELS, limitHint, limits,
  limitsActive, normalizeLimits
} from '../engine/limits.js';
import { hasThrown } from '../engine/throwing.js';
import { acceleratedToday } from '../engine/time-away.js';
import { FLYING, isFlying } from '../engine/speed.js';
import { loadWeekData } from '../engine/week.js';
import { renderBank } from './bank.js';
import { $, $$, root, toast } from './dom.js';
import { rerenderActive } from './panels.js';

// ---------- injuries & limits: saving and the editor ----------
export function limitsBannerHtml(){
  if(!limitsActive()) return '';
  const L = limits();
  const parts = LIMIT_AREAS.filter(a=>L.areas[a.key]).map(a=> a.label + ': ' + (L.areas[a.key] === 'skip' ? 'skip' : 'easier'));
  if(L.skipEx.length) parts.push(L.skipEx.length + ' exercise' + (L.skipEx.length === 1 ? '' : 's') + ' skipped');
  return '<div class="hp-limits-banner"><div><b>Working around ' + (L.note ? esc(L.note) : 'an injury') + '</b>' +
    (L.since ? ' <span style="color:var(--ink-dim)">since ' + formatShort(L.since) + '</span>' : '') + '<br>' + esc(parts.join(' · ')) + '</div>' +
    '<button type="button" class="hp-btn" data-open-limits>Edit</button></div>';
}
// Started and locked days from today on take new limits into their stored
// plan too (skipped exercises swapped within their category, or dropped), so
// once such a day is over it keeps what you could actually do.
async function refreezeLiveDays(){
  const mondays = Object.keys(planCache).filter(ds=> ds >= todayStr && planCache[ds]).map(mondayOf)
    .filter((m, i, arr)=> arr.indexOf(m) === i).sort();
  for(const m of mondays){
    const data = await loadWeekData(m);
    for(const d of data.week.days){
      const plan = planCache[d.dateStr];
      if(!plan || d.dateStr < todayStr) continue;
      planCache[d.dateStr] = null;   // freezeDay only writes a day that is not already frozen
      await freezeDay(d, data.rowsByDate[d.dateStr] || [], plan.why);
    }
  }
}
export async function saveLimits(next){
  const wasActive = limitsActive(), before = limits();
  const clean = normalizeLimits(next);
  if(!hasAnyLimit(clean)){ delete clean.since; clean.note = ''; }
  else if(!wasActive || !clean.since) clean.since = todayStr;
  settings.limits = clean;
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
  await refreezeLiveDays();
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
const PILLAR_NAMES = { orange:'lifting', red:'speed work', blue:'conditioning', skill:'skill work' };
function limitsEffectHtml(L){
  const skipped = [], lighter = [];
  let lighterLift = false;
  COLOR_ORDER.forEach(c=> catsFor(c).forEach(cat=> cat.list.forEach(ex=>{
    if(exerciseBlocked(ex, L)) skipped.push(ex.name);
    else if(cat.key !== 'warm_up' && easedAreas(ex, L).length){ lighter.push(ex.name); if(c === 'orange') lighterLift = true; }
  })));
  // Not in a rotation, so the list above misses them.
  const added = isAdvanced() ? [] : [FLYING].concat(isBuild() ? BUILD_STEPS.reduce((all, s)=>all.concat(s.ids), []).filter(id=>isJumpId(id) || isFlying(id)) : []);
  added.map(findExercise).forEach(ex=>{ if(exerciseBlocked(ex, L)) skipped.push(ex.name); });
  if(!skipped.length && !lighter.length) return 'Nothing is limited: you get the full plan.';
  const gone = TRAINABLE.filter(c=> catsFor(c).every(cat=> cat.list.every(ex=>exerciseBlocked(ex, L))));
  return (gone.length ? '<div class="gone"><b class="gone">No ' + gone.map(c=>PILLAR_NAMES[c]).join(' or ') + '</b> is planned while this is set.</div>' : '') +
    (skipped.length ? '<div><b>Left out (' + skipped.length + '):</b> ' + esc(skipped.join(', ')) + '</div>' : '') +
    (lighter.length ? '<div style="margin-top:6px"><b>Lighter (' + lighter.length + '):</b> ' + esc(lighter.join(', ')) + ' — about a third fewer sets or minutes' +
      (lighterLift ? ', lifts capped at RPE 7' : '') + '.</div>' : '');
}
let limitsDraft = null;
let limitsIntro = '';
// `why` is said at the top when something other than a button opens the editor.
export function openLimitsEditor(why){
  limitsIntro = why || '';
  limitsDraft = JSON.parse(JSON.stringify(limits()));
  renderLimitsEditor();
  $('#hp-limits-modal').classList.add('open');
}
function renderLimitsEditor(){
  const L = limitsDraft;
  const body = $('#hp-limits-body');
  let group = '';
  const rows = LIMIT_AREAS.map(a=>{
    const lv = L.areas[a.key] || 'full';
    const head = a.group !== group ? '<div class="hp-lim-group">' + esc(a.group) + '</div>' : '';
    group = a.group;
    return head + '<div class="hp-lim-row"><div class="hp-lim-label">' + esc(a.label) + '<small>' + esc(limitHint(a)) + '</small></div>' +
      '<div class="hp-lim-seg" role="radiogroup" aria-label="' + esc(a.label) + '">' +
      LIMIT_LEVELS.map(l=>'<button type="button" role="radio" class="hp-lim-btn ' + l.key + (lv === l.key ? ' on' : '') +
        '" aria-checked="' + (lv === l.key) + '" data-area="' + a.key + '" data-lv="' + l.key + '">' + l.label + '</button>').join('') +
      '</div></div>';
  }).join('');
  const skipped = L.skipEx.map(findExercise).filter(Boolean);
  body.innerHTML = (limitsIntro ? '<div class="hp-scale-preview" style="margin:0 0 14px; font-size:13px">' + esc(limitsIntro) + '</div>' : '') +
    '<p class="hp-lim-intro">Mark what hurts. <b>Easier</b> drops the exercises that load it hardest and trims sets and minutes on the rest. <b>Skip</b> takes out everything that uses it. The plan changes from today; finished days keep what they had.</p>' +
    '<div class="hp-field"><label for="hp-lim-note">What\'s hurt? (optional)</label>' +
      '<input type="text" id="hp-lim-note" maxlength="80" placeholder="e.g. left heel, right hamstring" value="' + esc(L.note) + '"></div>' +
    rows +
    '<div class="hp-lim-group">Single exercises you skipped</div>' +
    (skipped.length
      ? '<div class="hp-lim-chips">' + skipped.map(ex=>'<span class="hp-lim-chip">' + esc(ex.name) +
          '<button type="button" data-unskip="' + ex.id + '" aria-label="Bring back ' + esc(ex.name) + '">✕</button></span>').join('') + '</div>'
      : '<p class="hp-lim-intro" style="margin:4px 0 0">None. To skip one, tap it in a workout and choose <i>This hurts</i>.</p>') +
    '<div class="hp-lim-effect" id="hp-lim-effect">' + limitsEffectHtml(L) + '</div>' +
    '<p class="hp-lim-intro" style="margin:14px 0 4px">Pain that lasts more than a week or two, keeps getting worse, or changes how you move is worth showing a physio or doctor.</p>';
  $$('[data-area]', body).forEach(b=>{
    b.onclick = ()=>{
      const a = b.dataset.area, lv = b.dataset.lv;
      if(lv === 'full') delete limitsDraft.areas[a]; else limitsDraft.areas[a] = lv;
      $$('[data-area="' + a + '"]', body).forEach(x=>{
        const on = x.dataset.lv === lv;
        x.classList.toggle('on', on);
        x.setAttribute('aria-checked', on ? 'true' : 'false');
      });
      $('#hp-lim-effect', body).innerHTML = limitsEffectHtml(limitsDraft);
    };
  });
  $$('[data-unskip]', body).forEach(b=>{
    b.onclick = ()=>{ limitsDraft.skipEx = limitsDraft.skipEx.filter(id=>id !== b.dataset.unskip); renderLimitsEditor(); };
  });
  $('#hp-lim-note', body).oninput = (e)=>{ limitsDraft.note = e.target.value.slice(0, 80); };
}
$('#hp-limits-save').onclick = async ()=>{
  $('#hp-limits-modal').classList.remove('open');
  const had = limitsActive();
  await saveLimits(limitsDraft);
  toast(limitsActive() ? 'Limits saved. From today the plan works around them.' : had ? 'Limits cleared: back to the full plan.' : 'No limits set.', 'success');
};
$('#hp-limits-clear').onclick = ()=>{ limitsDraft = { areas:{}, skipEx:[], note:'' }; renderLimitsEditor(); };
$('#hp-limits-cancel').onclick = ()=>{ $('#hp-limits-modal').classList.remove('open'); };
$('#hp-limits-modal').onclick = (e)=>{ if(e.target === $('#hp-limits-modal')) $('#hp-limits-modal').classList.remove('open'); };
// Any "Set limits" / "Edit" button anywhere in the app opens the editor.
root.addEventListener('click', (e)=>{
  const t = e.target && e.target.closest ? e.target.closest('[data-open-limits]') : null;
  if(t){ e.preventDefault(); e.stopPropagation(); openLimitsEditor(); }
});
