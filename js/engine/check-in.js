// What a low check-in takes out of a day, hardest work first, and what it puts there
// instead. A Lighter day keeps easy sprints, landings and a shorter session; an Easy day
// keeps only mobility, balance and easy throwing. The week is planned and stored at full
// size and this is applied on top, so removed work counts as used and never comes back,
// and correcting the check-in brings the day back as it was.
import { COLOR_ORDER, findCategory, findExercise, TRAINABLE } from '../data.js';
import { checklistCache, overridesCache, planIsOpen } from '../storage/state.js';
import { LANDING_CAT } from './landing.js';
import { catsForPlan, exerciseBlocked, isAdvanced, loadsHard } from './limits.js';
import { makeRow, PLACED_CATS } from './planner.js';
import { BUILD_UPS, isEasyScale, isLighterScale, isTrimmed } from './readiness.js';
import { findSwap } from './speed.js';

// Top speed, hard cuts and turns, reactive jumps, layouts.
const tooHard = ex => loadsHard(ex, ['speed', 'cutting', 'jumping']);
const HAMSTRING_CAT = 'posterior_chain_prehab', ANKLE_CAT = 'ankle_calf', MOBILITY_CAT = 'mobility_joint';
const BALANCE = 'g13', CALF_RAISE = 'g14', EASY_THROWING = 's19';
// Work put in by the check-in has slots of its own, so its ticks never land on the
// exercise it stood in for.
const EASIER_SLOT = ':easier', OFFERED_SLOT = ':easy';

const isWarmUp = r => r.catKey === 'warm_up';
function staysOnLighter(r){
  if(r.color === 'red') return r.catKey === 'acceleration' && r.ex.id !== BUILD_UPS;
  return r.catKey !== HAMSTRING_CAT;
}
const staysOnEasy = r => r.color === 'green' && !isWarmUp(r) && r.catKey !== LANDING_CAT && r.catKey !== HAMSTRING_CAT && r.ex.id !== CALF_RAISE;

// The easier exercise that stands in for a hard one: another of its kind, the plain
// lift behind an Advanced lift-and-jump pair, or an easy run for conditioning, unless
// the day already has one. Null when nothing fits.
function easierRow(r, rows, overrides){
  const from = findCategory(r.color, r.catKey);
  if(!from) return null;
  const isEasyRun = key => key === 'tempo' || key === 'aerobic_base';
  const keys = [from.key].concat(from.supersedes || [], r.color === 'blue' && !rows.some(x=>isEasyRun(x.catKey)) ? ['tempo', 'aerobic_base'] : []);
  const turn = Math.max(0, from.list.findIndex(ex=>ex.id === r.baseExId));
  for(const key of keys){
    const cat = findCategory(r.color, key);
    if(!cat) continue;
    const fits = cat.list.filter(ex=> !tooHard(ex) && !ex.swapOnly && (isAdvanced() || !ex.tier) && !exerciseBlocked(ex) && !rows.some(x=>x.ex.id === ex.id));
    if(!fits.length) continue;
    const slotKey = r.slotKey + EASIER_SLOT, planned = fits[turn % fits.length];
    const swapped = findSwap(cat, overrides[slotKey]);
    return Object.assign({}, r, makeRow(r.color, cat, swapped && !tooHard(swapped) && !exerciseBlocked(swapped) ? swapped : planned, planned, slotKey, r.occurrence, r.orderRank, r.orderIndex),
      r.color === 'blue' ? { orderNote: null } : {});
  }
  return null;
}
// Mobility, balance and easy throwing for an Easy day. A day in a tournament window
// only has its throwing made easy.
function offeredRows(d, rows, overrides){
  const open = (d.cls === 'open' || d.cls === 'semi') && !d.isRest;
  const mobility = catsForPlan('green').find(c=>c.key === MOBILITY_CAT);
  const offer = (color, key, ex) => {
    if(!ex || exerciseBlocked(ex)) return null;
    const cat = findCategory(color, key), slotKey = [d.day, color, key].join(':') + OFFERED_SLOT;
    const swapped = color === 'green' ? findSwap(cat, overrides[slotKey]) : null;
    return makeRow(color, cat, swapped && !exerciseBlocked(swapped) ? swapped : ex, ex, slotKey, 0, 0, null);
  };
  return [
    { wanted: open && !rows.some(r=>r.catKey === MOBILITY_CAT), row: offer('green', MOBILITY_CAT, mobility && mobility.list[d.idx % mobility.list.length]) },
    { wanted: open && !rows.some(r=>r.ex.id === BALANCE), row: offer('green', ANKLE_CAT, findExercise(BALANCE)) },
    { wanted: open || rows.some(r=>r.color === 'skill'), row: offer('skill', 'throwing_power', findExercise(EASY_THROWING)) }
  ].filter(x=>x.row);
}

// The day's exercises once the check-in has been applied. Whatever is already ticked
// stays, in every case. Returns the same list when nothing changes.
export function applyCheckIn(d, rows){
  const scale = d.readinessScale.scale, easy = isEasyScale(scale), lighter = isLighterScale(scale);
  const ticked = checklistCache[d.dateStr] || new Set(), overrides = overridesCache[d.dateStr] || {};
  if(d.status.isOff || !planIsOpen(d.plan)) return rows;
  if(!easy && !lighter && !Array.from(ticked).some(k=>k.endsWith(EASIER_SLOT) || k.endsWith(OFFERED_SLOT))) return rows;
  let out = [];
  rows.forEach(r=>{
    if(ticked.has(r.slotKey)){ out.push(r); return; }
    const swapped = lighter && staysOnLighter(r) && r.color !== 'green' && tooHard(r.ex);
    if(swapped || ticked.has(r.slotKey + EASIER_SLOT)){
      const stand = easierRow(r, rows.concat(out), overrides);
      if(stand) out.push(stand);
    } else if(easy ? staysOnEasy(r) : !lighter || staysOnLighter(r)) out.push(r);
  });
  const offered = offeredRows(d, easy ? out.concat(rows.filter(r=>r.color === 'skill')) : out, overrides)
    .filter(x=> (easy && x.wanted) || ticked.has(x.row.slotKey)).map(x=>x.row);
  // Nothing left to warm up for.
  const training = out.some(r=>TRAINABLE.indexOf(r.color) >= 0 || r.catKey === LANDING_CAT);
  if(easy || !training) out = out.filter(r=>!isWarmUp(r) || ticked.has(r.slotKey));
  // Mobility first on an Easy day: it is the warm-up.
  const first = r => easy && r.catKey === MOBILITY_CAT && !ticked.has(r.slotKey) ? 0 : 1;
  return out.concat(offered).sort((a, b)=> first(a) - first(b));
}
// How many units the exercises left on a day stand for.
export function countsLeft(d, rows){
  if(rows === d.fullRows) return d.planned;
  const count = (list, c) => list.filter(r=>r.color === c && !PLACED_CATS[r.catKey]).length;
  const left = {};
  COLOR_ORDER.forEach(c=>{
    const n = count(rows, c);
    left[c] = n === count(d.fullRows, c) ? d.planned[c] : Math.min(n, Math.max(1, d.planned[c]));
  });
  return left;
}
// What the check-in took out of a day, for when that day is then swapped for something
// else (see renderSubstituteModal) or marked off (see toggleDayOff): only what was left
// is planned on another day. Units of the same kind that never fitted the week go too,
// or they would fill the space.
export function removedUnits(d){
  const out = {};
  if(isTrimmed(d)) TRAINABLE.forEach(c=>{
    const gone = d.planned[c] - d.counts[c];
    if(gone > 0) out[c] = gone - (c === 'orange' && d.liftMoved || 0) + d.unplaced[c];
  });
  return out;
}
// Whether the swap menu may offer an exercise for a row today.
export function swapFitsCheckIn(d, r, ex){
  if(r.baseExId === BUILD_UPS) return false;
  const scale = d.readinessScale.scale;
  if(isEasyScale(scale)) return r.color === 'green' && !tooHard(ex);
  return !isLighterScale(scale) || !tooHard(ex);
}
// What to do at a practice or game after a low check-in.
export function practiceAdvice(d){
  if(!isTrimmed(d) || d.status.isOff) return '';
  if(d.status.source !== 'event' && !(d.status.source === 'manual' && d.status.level > 0)) return '';
  return isEasyScale(d.readinessScale.scale)
    ? 'Practice or game today: throw and walk through only, or stay home.'
    : 'Practice or game today: warm up fully, tell your captain, sit out about a third, and no layouts.';
}
