// The exercise library, behind the avatar: filters, search and how-tos for the whole bank.
import { COLOR_ORDER, COLORS, EXERCISES, findExercise } from '../data.js';
import { esc, mondayOf } from '../util.js';
import { settings, todayStr } from '../storage/state.js';
import { equipmentNeeded, hasGym, lacksEquipment } from '../engine/equipment.js';
import { bankDate, doseLift, hasAdvancedLifts, isFirstLift, LIFT_KINDS, liftingStep, onBarbells } from '../engine/lifting.js';
import { easedAreas, isAdvanced, limitBlocks, limits, STAGES } from '../engine/limits.js';
import { throwWeeksBefore } from '../engine/goals.js';
import { isShuttle } from '../engine/repeat-sprints.js';
import { weeksTrainedBefore } from '../engine/scoring.js';
import { doseThrow, stepAfter } from '../engine/throwing.js';
import { volFor } from '../engine/volume.js';
import { $, $$, toast } from './dom.js';
import { icon, pillarName } from './icons.js';
import { saveLimits, skipExerciseNamed } from './limits.js';
import { fold } from './motion.js';
import { howHtml } from './workout-rows.js';

// ---------- render: exercise bank ----------
let activeFilters = new Set(Object.keys(COLORS));
let searchTerm = '';
// Exercises whose how-to is expanded; kept across re-renders so typing in the
// search box does not collapse what you are reading.
const openHowIds = new Set();

// The sets and reps shown for an exercise: what you would do today.
const bankVol = ex => volFor(doseThrow(doseLift(ex, bankDate(ex)), stepAfter(throwWeeksBefore(mondayOf(todayStr), weeksTrainedBefore(todayStr)))));

export function renderFilterRow(){
  const el = $('#hp-filter-row');
  el.innerHTML = '';
  COLOR_ORDER.forEach(c=>{
    const chip = document.createElement('button');
    chip.type = 'button';
    const on = activeFilters.has(c);
    chip.className = 'hp-filter-chip' + (on ? ' on' : '');
    chip.setAttribute('aria-pressed', String(on));
    chip.innerHTML = icon('check', 's') + pillarName(c);
    chip.onclick = ()=>{
      if(activeFilters.has(c)) activeFilters.delete(c); else activeFilters.add(c);
      renderFilterRow(); renderBank();
    };
    el.appendChild(chip);
  });
}

// The bank shows work from later stages even while it is locked, marked as such — the
// point of the stages is that you can see what you are working toward.
const stageBadge = (tier, locked) => ' <span class="hp-adv-badge">' + (locked ? icon('lock', 's') : '') + (tier === 'build' ? 'Build' : 'Advanced') + '</span>';
export function renderBank(){
  const el = $('#hp-bank-content');
  el.innerHTML = '';
  const step = liftingStep(todayStr), waits = (cat, ex) => LIFT_KINDS.indexOf(cat.key) >= 0 && !onBarbells(step) && !isFirstLift(ex.id);
  // Core lifts and carries are planned only with Advanced's lifting.
  // Without a full gym everyone has the first lifts.
  const needsGym = (c, ex) => !hasGym() && c === 'orange' && !isFirstLift(ex.id), leftOut = (c, ex) => lacksEquipment(ex) || needsGym(c, ex);
  const advancedOnly = cat => !hasAdvancedLifts() && (hasGym() || !isAdvanced()) && (cat.key === 'core_power' || cat.key === 'carry_finisher');
  const isLocked = x => !!x.tier && STAGES.indexOf(x.tier) > STAGES.indexOf(settings.tier);
  COLOR_ORDER.forEach(c=>{
    if(!activeFilters.has(c)) return;
    // The lifts come first by kind, and each one shows once.
    const seen = new Set(), isKind = cat => LIFT_KINDS.indexOf(cat.key) >= 0;
    const categories = EXERCISES[c].filter(isKind).concat(EXERCISES[c].filter(cat=>!isKind(cat))).map(cat=>Object.assign({}, cat, {
      list: cat.list.filter(ex => !isShuttle(ex.id) && !seen.has(ex.id) && seen.add(ex.id)).filter(ex => !searchTerm || ex.name.toLowerCase().includes(searchTerm) || ex.ben.toLowerCase().includes(searchTerm))
    })).filter(cat=>cat.list.length);
    if(!categories.length) return;
    const group = document.createElement('div');
    group.className = 'hp-bank-group';
    group.innerHTML =
      '<div class="hp-bank-title">' + pillarName(c, COLORS[c].label + ' — ' + COLORS[c].desc, 'l') + '</div>' +
      categories.map(cat=>{
        const later = advancedOnly(cat), catLocked = isLocked(cat) || later;
        return '<div class="hp-bank-cat">' +
          '<div class="hp-bank-cat-title">' + esc(cat.label) +
            (cat.tier || later ? stageBadge(cat.tier || 'advanced', catLocked) : '') +
          '</div>' +
          '<table class="hp-bank-table">' +
            cat.list.map(ex=>{
              const locked = catLocked || isLocked(ex) || waits(cat, ex);
              const open = openHowIds.has(ex.id);
              return '<tr class="hp-bank-ex' + (locked?' locked':'') + (open?' open':'') + '" data-how-id="' + ex.id + '"><td>' +
                '<button type="button" class="hp-how-toggle" aria-expanded="' + open + '" aria-controls="hp-how-' + ex.id + '">' +
                  '<span class="hp-how-caret">' + icon('chevron-right', 's') + '</span><span>' + esc(ex.name) +
                  (ex.tier && !cat.tier ? stageBadge(ex.tier, locked) : '') + (waits(cat, ex) && !leftOut(c, ex) ? ' <span class="hp-adv-badge">' + icon('lock', 's') + 'Barbell step</span>' : '') +
                  (leftOut(c, ex) ? ' <span class="hp-lim-badge skip">' + icon('x', 's') + (needsGym(c, ex) || equipmentNeeded(ex) === 'gym' ? 'Needs a gym' : 'Needs dumbbells') + '</span>' : limitBlocks(ex) ? ' <span class="hp-lim-badge skip">' + icon('x', 's') + 'Skipped</span>' : easedAreas(ex).length && cat.key !== 'warm_up' ? ' <span class="hp-lim-badge easy">' + icon('trending-down', 's') + 'Lighter</span>' : '') +
                '</span></button>' +
                '</td><td class="vol">' + esc(bankVol(ex)) + '</td><td class="ben">' + esc(ex.ben) + '</td></tr>' +
                '<tr class="hp-how-row" id="hp-how-' + ex.id + '"' + (open ? '' : ' hidden') + '><td colspan="3"><div>' + howHtml(ex, true) +
                  (limits().skipEx.indexOf(ex.id) >= 0 ? '<button type="button" class="hp-preset-btn" data-bank-skip="' + ex.id + '">Skipped: bring it back</button>'
                    : leftOut(c, ex) ? '<div class="hp-swap-hint">Left out because of what you have to train with. You can change that under Equipment.</div>'
                    : limitBlocks(ex) ? '<div class="hp-swap-hint">Left out while your injury limits are on.</div>'
                    : '<button type="button" class="hp-preset-btn" data-bank-skip="' + ex.id + '">This hurts: skip it from now on</button>') +
                '</div></td></tr>';
            }).join('') +
          '</table>' +
        '</div>';
      }).join('');
    el.appendChild(group);
  });
  // Tap anywhere on an exercise row to show or hide how to do it.
  $$('.hp-bank-ex', el).forEach(tr=>{
    tr.onclick = ()=>{
      const id = tr.dataset.howId;
      const open = !openHowIds.has(id);
      if(open) openHowIds.add(id); else openHowIds.delete(id);
      tr.classList.toggle('open', open);
      tr.querySelector('.hp-how-toggle').setAttribute('aria-expanded', String(open));
      const howRow = el.querySelector('#hp-how-' + id);
      if(howRow) foldRow(howRow, open);
    };
  });
  $$('[data-bank-skip]', el).forEach(b=>{
    b.onclick = async (ev)=>{
      ev.stopPropagation();
      const id = b.dataset.bankSkip, L = limits();
      if(L.skipEx.indexOf(id) < 0){ await skipExerciseNamed(id); return; }
      await saveLimits(Object.assign({}, L, { skipEx: L.skipEx.filter(x=>x !== id) }));
      const ex = findExercise(id);
      toast((ex ? ex.name : 'That exercise') + ' is back in your plans.', 'success');
    };
  });
  if(!el.children.length){
    el.innerHTML = '<div class="hp-sub">No exercises match.</div>';
  }
}

// A table row has no height of its own to change, so what is in it opens and closes.
function foldRow(row, open){
  const box = $('td > div', row);
  if(open) fold(box, ()=>{ row.hidden = false; });
  else fold(box, ()=>{ box.style.display = 'none'; }, ()=>{ row.hidden = true; box.style.display = ''; });
}

$('#hp-search').oninput = (e)=>{ searchTerm = e.target.value.toLowerCase(); renderBank(); };
