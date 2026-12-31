// What a check-in takes out of a day, hardest work first, and what it puts there instead.
// A Lighter day keeps easy sprints, landings and a shorter session; an Easy day keeps only
// mobility, balance and easy throwing. One sore spot in the hip, leg or foot takes out
// every sprint, jump and cut, on top of either or on a full day. The week is planned and
// stored at full size and this is applied on top, so removed work counts as used and
// never comes back, and correcting the check-in brings the day back as it was.
import { findCategory, findExercise, TRAINABLE } from '../data.js';
import { checklistCache, didOn, overridesCache, planIsOpen, todayStr } from '../storage/state.js';
import { isJump } from './build.js';
import { levelSet } from './calendar.js';
import { CLEAR_SLOT, HARD_AREAS, isHardWork, isNearHardDay, tooHardNearby, tooManyJumps } from './hard-days.js';
import { LANDING_CAT } from './landing.js';
import { catsForPlan, exerciseBlocked, FIELD_WARM_UP, isAdvanced, isHardJump, loadsAny, loadsHard } from './limits.js';
import { makeRow } from './planner.js';
import { BALANCE_PART, HAMSTRING_CAT, SESSION_WARM_UP } from './practice.js';
import { isSharp, isTopUp, TAPER_GAME, TAPER_PRACTICE } from './taper.js';
import { BUILD_UPS, changesDay, hasSoreSpot, hasUpperSpot, isEasyScale, isLighterScale, isTrimmed } from './readiness.js';
import { isSprintRepeat } from './repeat-sprints.js';
import { ONE_LEG_SLOT } from './scoring.js';
import { findSwap, FLYING, isFlying } from './speed.js';
import { ARM_CARE, isHardThrow, throwFits, THROWING_CAT } from './throwing.js';
import { returnPracticeNote, TEST_SLOT } from './time-away.js';

const tooHard = ex => loadsHard(ex, HARD_AREAS);
// Any sprint, jump or cut, however easy. The field warm-up stays and is eased instead.
const badForSpot = ex => ex.id !== FIELD_WARM_UP && loadsAny(ex, HARD_AREAS);
export const ANKLE_CAT = 'ankle_calf', MOBILITY_CAT = 'mobility_joint';
const BALANCE = 'g13', CALF_RAISE = 'g14', EASY_THROWING = 's19';
const reactiveJump = ex => loadsHard(ex, ['jumping']);
// After a landing check that wasn't clean, every hard jump waits.
const waitsForCheck = (ex, back) => back.low ? isHardJump(ex) : back.noJumps && reactiveJump(ex);
const PLANNED_CUTS = 'g26', BUILD_UP_PART = 'g27', EASY_RUNS_PART = 'g28';
// Work put in by the check-in has slots of its own, so its ticks never land on the
// exercise it stood in for. A sore spot rules out more than a low day does, so its
// stand-ins have their own slot and a tick keeps its exercise if the answers change.
const EASIER_SLOT = ':easier', SORE_SLOT = ':sore', BACK_SLOT = ':back', ARM_SLOT = ':arm', OFFERED_SLOT = ':easy';
const STAND_IN_SLOTS = [EASIER_SLOT, SORE_SLOT, BACK_SLOT], ALL_SLOTS = STAND_IN_SLOTS.concat(ARM_SLOT, OFFERED_SLOT);
// Whether a stored row, or the easier exercise that stood in for it that day, is ticked.
export const isHeld = (dateStr, slotKey) => { const ticked = checklistCache[dateStr] || new Set(); return ['', CLEAR_SLOT].concat(ALL_SLOTS).some(s=>ticked.has(slotKey + s)); };

const isWarmUp = r => r.catKey === 'warm_up';
// Speed, lifts, conditioning and skill, as opposed to Prevention and Recovery.
const isTraining = r => TRAINABLE.indexOf(r.color) >= 0;
function staysOnLighter(r){
  if(r.color === 'red') return r.catKey === 'acceleration' && r.ex.id !== BUILD_UPS;
  return r.catKey !== HAMSTRING_CAT;
}
// What easing back leaves in (see time-away.js), and the exercises something easier stands in for.
function staysInReturn(r, back){
  if(r.color === 'red'){
    if(r.catKey === 'acceleration') return r.ex.id !== BUILD_UPS || back.top;
    if(r.catKey === 'top_speed') return r.baseExId === FLYING ? back.flying : back.top;
    return back.hard && !waitsForCheck(r.ex, back);
  }
  if(back.noOneLeg && r.slotKey.endsWith(ONE_LEG_SLOT)) return false;
  return !back.hurt || (r.catKey !== LANDING_CAT && r.ex.id !== PLANNED_CUTS);
}
// Work the easy weeks after a season leave out, even on a day locked before them.
const restsAfterSeason = r => r.color === 'red' || r.color === 'skill' || r.catKey === LANDING_CAT;
const tooSoon = (r, back) => r.color !== 'red' && ((!back.hard && isHardWork(r.ex)) || (!back.top && isSprintRepeat(r.ex.id)) || (waitsForCheck(r.ex, back) && (back.low || r.advanced)));
const staysOnEasy = r => r.catKey !== ARM_CARE && !isTraining(r) && !isWarmUp(r) && (r.catKey !== SESSION_WARM_UP || r.ex.id === BALANCE_PART) && r.catKey !== LANDING_CAT && r.catKey !== HAMSTRING_CAT && r.ex.id !== CALF_RAISE;

const tooHardFor = slot => slot === SORE_SLOT ? badForSpot : slot === BACK_SLOT ? isHardWork : tooHard;
// The easier exercise that stands in for a hard one: another of its kind, the plain
// lift behind an Advanced lift-and-jump pair, or an easy run for conditioning, unless
// the day already has one. Null when nothing fits. `tooHardNow` is what the day can't have,
// and the planned exercise comes back if only a swap was too hard.
// `done` is the exercise it was already ticked for, which it stays. If that was a swap, Auto goes back to the one planned.
export function easierRow(r, rows, overrides, slot, tooHardNow, done){
  const out = tooHardNow || tooHardFor(slot);
  const from = findCategory(r.color, r.catKey);
  if(!from) return null;
  const isEasyRun = key => key === 'tempo' || key === 'aerobic_base';
  const keys = [from.key].concat(from.supersedes || [], r.color === 'blue' && !rows.some(x=>isEasyRun(x.catKey)) ? ['tempo', 'aerobic_base'] : []);
  if(done){
    const cat = keys.map(key=>findCategory(r.color, key)).find(c=>c && findSwap(c, done)) || from, ex = findExercise(done);
    const auto = overrides[r.slotKey + slot] === done && easierRow(r, rows, {}, slot, tooHardNow);
    return Object.assign({}, r, makeRow(r.color, cat, ex, auto ? auto.ex : ex, r.slotKey + slot, r.occurrence, r.orderRank, r.orderIndex), r.color === 'blue' ? { orderNote: null } : {});
  }
  const turn = Math.max(0, from.list.findIndex(ex=>ex.id === r.baseExId));
  for(const key of keys){
    const cat = findCategory(r.color, key);
    if(!cat) continue;
    const fits = cat.list.filter(ex=> !out(ex) && !ex.swapOnly && (isAdvanced() || !ex.tier) && !exerciseBlocked(ex) && !rows.some(x=>x.ex.id === ex.id));
    if(!fits.length) continue;
    const slotKey = r.slotKey + slot, planned = (tooHardNow && fits.find(ex=>ex.id === r.baseExId)) || fits[turn % fits.length];
    const swapped = findSwap(cat, overrides[slotKey]);
    return Object.assign({}, r, makeRow(r.color, cat, swapped && !out(swapped) && !exerciseBlocked(swapped) ? swapped : planned, planned, slotKey, r.occurrence, r.orderRank, r.orderIndex),
      r.color === 'blue' ? { orderNote: null } : {});
  }
  return null;
}
// Mobility, balance and easy throwing for an Easy day, or one a sore spot emptied. A day
// in a tournament window only has its throwing made easy.
function offeredRows(d, rows, overrides){
  const open = (d.cls === 'open' || d.cls === 'semi') && !d.isRest;
  const mobility = catsForPlan('green').find(c=>c.key === MOBILITY_CAT);
  const offer = (color, key, ex) => {
    const cat = findCategory(color, key), slotKey = [d.day, color, key].join(':') + OFFERED_SLOT, done = findExercise(didOn(d.dateStr, slotKey));
    if(done) return makeRow(color, cat, done, ex && overrides[slotKey] === done.id && !exerciseBlocked(ex) ? ex : done, slotKey, 0, 0, null);
    if(!ex || exerciseBlocked(ex)) return null;
    const swapped = color !== 'skill' ? findSwap(cat, overrides[slotKey]) : null;
    return makeRow(color, cat, swapped && !exerciseBlocked(swapped) ? swapped : ex, ex, slotKey, 0, 0, null);
  };
  return [
    { wanted: open && !rows.some(r=>r.catKey === MOBILITY_CAT), row: offer('green', MOBILITY_CAT, mobility && mobility.list[d.idx % mobility.list.length]) },
    { wanted: open && !rows.some(r=>r.ex.id === BALANCE), row: offer('prevention', ANKLE_CAT, findExercise(BALANCE)) },
    { wanted: !(d.back && d.back.post) && (open || rows.some(r=>r.color === 'skill')) && !rows.some(r=>r.ex.id === EASY_THROWING), row: offer('skill', 'throwing_power', findExercise(EASY_THROWING)) }
  ].filter(x=>x.row);
}

const loadsThrowing = ex => loadsAny(ex, ['throwing']);
// Easy throwing in place of hard throws, or of any on a day with a sore arm. The other
// throwing drills would be easier but have far more throws.
const easyThrowingRow = (r, ticked) => !ticked && exerciseBlocked(findExercise(EASY_THROWING)) ? null
  : makeRow(r.color, findCategory(r.color, r.catKey), findExercise(EASY_THROWING), findExercise(EASY_THROWING), r.slotKey + ARM_SLOT, r.occurrence, r.orderRank, r.orderIndex);
// Easy runs in a practice warm-up, in place of its build-ups to 90%.
const easyRunsRow = r => makeRow(r.color, findCategory(r.color, r.catKey), findExercise(EASY_RUNS_PART), findExercise(EASY_RUNS_PART), r.slotKey, r.occurrence, r.orderRank, r.orderIndex);
// The day's exercises once the check-in and any easing back have been applied. Whatever is already ticked
// stays, in every case. Returns the same list when nothing changes.
export function applyCheckIn(d, rows){
  const scale = d.readinessScale.scale, easy = isEasyScale(scale), lighter = isLighterScale(scale), spot = hasSoreSpot(d), upper = hasUpperSpot(d), back = d.back;
  const ticked = checklistCache[d.dateStr] || new Set(), overrides = overridesCache[d.dateStr] || {};
  if(d.status.isOff || !planIsOpen(d.plan)) return rows;
  if(!easy && !lighter && !spot && !upper && !back && !Array.from(ticked).some(k=>ALL_SLOTS.some(s=>k.endsWith(s)))) return rows;
  let out = [];
  rows.forEach(r=>{
    if(ticked.has(r.slotKey)){ out.push(r); return; }
    if(back && back.post && restsAfterSeason(r) && !ALL_SLOTS.some(s=>ticked.has(r.slotKey + s))) return;
    if(ticked.has(r.slotKey + ARM_SLOT) || (!easy && isTraining(r) && ((lighter && isHardThrow(r.ex)) || (upper && loadsThrowing(r.ex))))){
      const stand = r.catKey === THROWING_CAT ? easyThrowingRow(r, ticked.has(r.slotKey + ARM_SLOT)) : easierRow(r, rows.concat(out), overrides, ARM_SLOT, ex=>loadsThrowing(ex) || tooHardNearby(ex) || (!!back && waitsForCheck(ex, back)), didOn(d.dateStr, r.slotKey + ARM_SLOT));
      if(stand) out.push(stand);
      return;
    }
    if(upper && r.catKey === ARM_CARE) return;
    const stays = (easy ? staysOnEasy(r) : lighter ? staysOnLighter(r) : !spot || r.catKey !== HAMSTRING_CAT) && (!back || staysInReturn(r, back));
    const soon = !!back && tooSoon(r, back), hard = soon || (spot ? badForSpot(r.ex) : lighter && tooHard(r.ex));
    if(isTopUp(r.slotKey) && hard) return;   // every stand-in is more running
    const slot = STAND_IN_SLOTS.find(s=>ticked.has(r.slotKey + s)) || (!easy && stays && hard && isTraining(r) ? spot ? SORE_SLOT : soon ? BACK_SLOT : EASIER_SLOT : null);
    if(slot){
      const stand = easierRow(r, rows.concat(out), overrides, slot, back && back.low ? ex=>isHardJump(ex) || tooHardFor(slot)(ex) : undefined, didOn(d.dateStr, r.slotKey + slot));
      if(stand) out.push(stand);
    } else if(stays && !(spot && hard)) out.push(back && !back.flying && r.ex.id === BUILD_UP_PART ? easyRunsRow(r) : r);
  });
  const training = out.some(r=>isTraining(r) || r.catKey === LANDING_CAT);
  const emptied = spot && !training && rows.some(isTraining);
  const offered = offeredRows(d, easy ? out.concat(rows.filter(r=>r.color === 'skill')) : out, overrides)
    .filter(x=> ((easy || emptied) && x.wanted) || ticked.has(x.row.slotKey)).map(x=>x.row);
  // Nothing left to warm up for, unless there is a pickup.
  if(easy || (!training && d.cls !== 'semi')) out = out.filter(r=>!isWarmUp(r) || ticked.has(r.slotKey));
  // Mobility first on an Easy day: it is the warm-up.
  const first = r => (easy || emptied) && r.catKey === MOBILITY_CAT && !ticked.has(r.slotKey) ? 0 : 1;
  return out.concat(offered).sort((a, b)=> first(a) - first(b));
}
// How many units the exercises left on a day stand for. Prevention, flying sprints and
// Build's jumps have none.
export function countsLeft(d, rows){
  if(rows === d.fullRows) return d.planned;
  const count = (list, c) => list.filter(r=>r.color === c && !isFlying(r.baseExId) && !isJump(r)).length;
  const left = {};
  Object.keys(d.planned).forEach(c=>{
    const n = count(rows, c);
    left[c] = n === count(d.fullRows, c) ? d.planned[c] : Math.min(n, Math.max(1, d.planned[c]));
  });
  return left;
}
// What the check-in took out of a day, for when that day is then swapped for something
// else (see ui/substitute.js) or marked off or given another level (see changeDay): only what was left
// is planned on another day. Units of the same kind that never fitted the week go too,
// or they would fill the space. `asked` is what the week asked for then, because it can't ask for
// more of the same kind afterwards, and `over` is explained in computeCustomWeek.
export function removedUnits(d){
  const out = {};
  if(changesDay(d)) TRAINABLE.forEach(c=>{
    const gone = d.planned[c] - d.counts[c];
    if(gone <= 0) return;
    out[c] = gone - (c === 'orange' && d.liftMoved || 0) + d.unplaced[c] + d.over[c];
    out.asked = Object.assign({ [c]: d.asked[c] }, out.asked);
    out.over = Object.assign({ [c]: d.over[c] }, out.over);
  });
  if(noHardThrows(d)){
    if(d.hardThrows) out.throws = true;
    if(d.prehab.indexOf(ARM_CARE) >= 0 && !(d.rows || []).some(r=>r.catKey === ARM_CARE)) out.armCare = true;
  }
  if(d.jumps && !(d.rows || []).some(isJump)) out.jumps = true;
  const gone = is => (d.fullRows || []).some(r=>is(r.slotKey)) && !(d.rows || []).some(r=>is(r.slotKey));
  const repeats = (d.fullRows || []).filter(r=>isSprintRepeat(r.ex.id) || isSprintRepeat(r.baseExId));
  if(repeats.length && !(d.rows || []).some(r=>repeats.some(x=>x.slotKey === r.slotKey))) out.repeats = true;
  if(gone(isSharp)) out.sharp = true;
  if(gone(isTopUp)) out.topUp = true;
  // Says so when it was the first day back, because the check-in alone wouldn't explain it.
  if(d.readinessScale.source === 'back') out.back = true;
  return out;
}
// What a low check-in took out of a day before it was changed, less what it takes (`now`) out of the
// day as it is planned today.
export function stillRemoved(a, now){
  if(!a || !now) return a;
  const out = {}, units = (r, c) => (r[c] || 0) - (r.over && r.over[c] || 0);
  TRAINABLE.forEach(c=>{
    const n = units(a, c) - units(now, c);
    if(n <= 0) return;
    out[c] = n;
    out.over = Object.assign({ [c]: 0 }, out.over);
    if(a.asked && c in a.asked) out.asked = Object.assign({ [c]: a.asked[c] }, out.asked);
  });
  ['throws', 'armCare', 'jumps', 'repeats', 'sharp', 'topUp'].forEach(k=>{ if(a[k] && !now[k]) out[k] = true; });
  if(!Object.keys(out).length) return null;
  if(a.back) out.back = true;
  return out;
}
// Whether a check-in rules out hard throwing.
export const noHardThrows = d => isTrimmed(d) || hasUpperSpot(d);
// Rows that hold one exercise whatever is swapped in: easy throwing in place of harder, and the first runs back.
export const takesNoSwap = r => r.slotKey.endsWith(TEST_SLOT) || (r.catKey === THROWING_CAT && [ARM_SLOT, OFFERED_SLOT].some(s=>r.slotKey.endsWith(s)));
// Whether a row may be swapped to an exercise today.
export function swapFitsCheckIn(d, r, ex){
  if(r.baseExId === BUILD_UPS || isTopUp(r.slotKey)) return false;
  const scale = d.readinessScale.scale;
  if(hasSoreSpot(d) && badForSpot(ex)) return false;
  if(isHardThrow(ex) && (!throwFits(d, ex) || noHardThrows(d))) return false;
  if(isTraining(r) && hasUpperSpot(d) && loadsThrowing(ex)) return false;
  if((isTraining(r) && isNearHardDay(d) && tooHardNearby(ex)) || tooManyJumps(d, r, ex)) return false;
  if(d.back && r.catKey !== LANDING_CAT && ((!d.back.hard && isHardWork(ex)) || waitsForCheck(ex, d.back))) return false;
  if(isEasyScale(scale)) return !isTraining(r) && !tooHard(ex) && ex.id !== CALF_RAISE;   // it would leave the day (see staysOnEasy)
  return !isLighterScale(scale) || !tooHard(ex);
}
// What to do at a practice or game after a low check-in, with a sore spot, while easing back or before a tournament:
// { does, more, why, safety } for each. `does` always shows. `more` helps with it and `why` is the reason, and on Today
// both are behind a tap. For someone ill or in pain (`unwell`), staying home is part of what always shows.
export function practiceNotes(d, unwell){
  const low = lowDayNote(d, unwell), tapers = !d.status.isOff && planIsOpen(d.plan) && d.session && d.status.source !== 'event' && (d.taper || d.status.source === 'taper');
  return [low, tapers ? { does: d.session === 'game' ? TAPER_GAME : TAPER_PRACTICE, more: '', why: 'You are resting up for a tournament, so that you arrive fresh.' } : null].filter(Boolean);
}
// The same as one text, without the reasons.
export const practiceAdvice = d => practiceNotes(d).map(n=>[n.does, n.more].filter(Boolean).join(' ')).join(' ');
export const sessionName = d => (d.session === 'game' ? 'Game' : d.session ? 'Practice' : 'Pickup') + (d.dateStr === todayStr ? ' today' : '');
const HUCKS = 'o hucks or pulls. Stop throwing if your shoulder or elbow hurts.';
function lowDayNote(d, unwell){
  if((!changesDay(d) && !hasUpperSpot(d) && !d.back) || d.status.isOff) return null;
  if(d.status.source !== 'event' && !levelSet(d.dateStr)) return null;
  const note = legsNote(d, unwell), name = sessionName(d) + ': ';
  if(!hasUpperSpot(d)) return note && Object.assign({ safety: true }, note, { does: name + note.does + '.' });
  const why = 'Full-effort throws load a sore arm the most.';
  return note ? { safety: true, does: name + note.does + '. N' + HUCKS, more: note.more, why: note.why + ' ' + why } : { safety: true, does: name + 'n' + HUCKS, more: '', why };
}
function legsNote(d, unwell){
  if(isEasyScale(d.readinessScale.scale)) return { does: 'throw and walk through only' + (unwell ? ', or stay home' : ''), more: unwell ? '' : 'Staying home is fine too.',
    why: 'An Easy day leaves out sprints, jumps and cuts, and a practice or game is full of them.' };
  if(!hasSoreSpot(d) && returnPracticeNote(d.back)) return returnPracticeNote(d.back);
  if(!changesDay(d)) return null;
  return hasSoreSpot(d)
    ? { does: 'throw and walk through only, with no sprinting, jumping or cutting', more: 'Tell your captain.', why: 'Those load the spot that hurts, so your plan leaves them out too.' }
    : { does: 'warm up fully, sit out about a third, and no layouts', more: 'Tell your captain.', why: 'That keeps it close to the size of a Lighter day. A layout is a hard landing.' };
}
