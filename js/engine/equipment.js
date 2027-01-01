// What a player has to train with: a full gym, dumbbells only, or no gym, and what a single day
// lacks. It takes exercises out of plans and swaps the way a limit does (see exerciseBlocked in
// limits.js). The rules are in docs/training-principles.md ("Equipment" and "Substitutions").
import { EXERCISES, findExercise } from '../data.js';
import { addDays, daysBetween, isDate, isObj, mondayOf } from '../util.js';
import { dateStatusCache, settings } from '../storage/state.js';

export const FULL_GYM = 'gym';
const DUMBBELLS = 'dumbbells';
export const EQUIPMENT = [{ key: FULL_GYM, label:'Full gym' }, { key: DUMBBELLS, label:'Dumbbells only' }, { key:'none', label:'No gym' }];
// What each exercise needs. Every other one needs no more than a floor, a field, a disc, cones, a
// partner, a chair or a backpack. tests/equipment.test.js lists those too, so a new one is decided on.
const NEEDS = {
  [FULL_GYM]: ['o1', 'o2', 'o3', 'o31', 'o6', 'o8', 'o29', 'o10', 'o11', 'o12', 'o13', 'o16', 'o20', 'o21',
    'r11', 'r12', 'r3', 'r13', 'r14', 'r20', 'r21', 'r22', 'b5', 'b6', 'b10', 'g7', 'g9', 'g11', 'g22', 'g29'],
  [DUMBBELLS]: ['o4', 'o5', 'o7', 'o9', 'o14', 'o15', 'o22', 'o25', 'o28']
};
export const equipmentNeeded = ex => NEEDS[FULL_GYM].indexOf(ex.id) >= 0 ? FULL_GYM : NEEDS[DUMBBELLS].indexOf(ex.id) >= 0 ? DUMBBELLS : '';
// What needs a field. Landing drills don't: they take a few metres.
const FIELD_CONDITIONING = ['rsa', 'shuttle_conditioning', 'game_specific', 'game_sim_rsa'];
const FIELD_WORK = EXERCISES.red.concat(EXERCISES.skill, EXERCISES.blue.filter(c=>FIELD_CONDITIONING.indexOf(c.key) >= 0)).flatMap(c=>c.list.map(ex=>ex.id));
export const needsField = ex => FIELD_WORK.indexOf(ex.id) >= 0;
// Where equipment takes out all of a kind that has work without it elsewhere: a tempo run for the
// bike, and the arm care that needs no band.
const STAND_INS = { b5:'b3', b6:'b3', g29:'g32' };

// The saved choice: `since` is the day it changed, and `was` the choice before it, for a change
// taken back the same day. Without a gym, `gone` is the day it went and `before` the time away
// before that. With one, `gone` and `back` are the last time away that counts, if any.
const isGymBreak = x => isObj(x) && isDate(x.gone) && isDate(x.back) && x.gone <= x.back;
const gymBreakOf = x => isGymBreak(x) ? { gone: x.gone, back: x.back } : null;
export function equipmentEntry(raw = settings.equipment){
  const e = isObj(raw) ? raw : {}, was = isObj(e.was) ? e.was : null;
  if(!EQUIPMENT.some(x=>x.key === e.has) || !isDate(e.since)) return { has: FULL_GYM };
  if(e.has === FULL_GYM) return Object.assign({ has: FULL_GYM, since: e.since, was }, gymBreakOf(e));
  return isDate(e.gone) && e.gone <= e.since ? { has: e.has, since: e.since, gone: e.gone, before: gymBreakOf(e.before), was } : { has: FULL_GYM };
}
// ---------- a day without a gym or a field ----------
// What the player said a day lacks: `gear` is what there is instead of a gym, `noLifts` moves its
// lift to another day, and `noField` its field work.
export const GEAR = EQUIPMENT.map(x=>x.key).filter(k=>k !== FULL_GYM);
export function lacksOn(dateStr){
  const { gear, noField, noLifts } = dateStatusCache[dateStr] || {};
  return { gear: GEAR.indexOf(gear) >= 0 ? gear : null, noField: noField === true, noLifts: noLifts === true };
}
// Runs `fn` as if asked on that day, so everything below knows what the day lacks. `fn` can't wait.
// `asGym` leaves out its missing gym, to see what the day would have had.
const NOTHING_LACKING = { gear: null, noField: false };
let lacking = NOTHING_LACKING;
export function onDay(dateStr, fn, asGym){
  const outer = lacking;
  lacking = asGym ? Object.assign(lacksOn(dateStr), { gear: null }) : lacksOn(dateStr);
  try { return fn(); } finally { lacking = outer; }
}
// The lesser of what the player has and what the day has.
const hasNow = () => { const { has } = equipmentEntry(), { gear } = lacking; return !gear || has === 'none' ? has : gear; };
export const hasGym = () => hasNow() === FULL_GYM;
// Whether only the day lacks a gym.
export const gymGoneToday = () => !!lacking.gear && equipmentEntry().has === FULL_GYM;
export function lacksEquipment(ex){
  if(!ex) return false;
  if(lacking.noField && needsField(ex)) return true;
  const has = hasNow(), needs = has === FULL_GYM ? '' : equipmentNeeded(ex);
  return needs === FULL_GYM || (needs === DUMBBELLS && has !== DUMBBELLS);
}
// A list of exercises with those stand-ins in it.
export function withStandIns(list){
  return list.map(ex=>STAND_INS[ex.id] && lacksEquipment(ex) ? findExercise(STAND_INS[ex.id]) : ex).filter((ex, i, all)=>all.indexOf(ex) === i);
}
export const bikeStandIn = cat => !!cat && cat.key === 'alt_modality' && cat.list.some(ex=>ex.id === STAND_INS.b5);

// ---------- barbells after a time without a gym ----------
const SHORT_BREAK_DAYS = 7;     // away for less, nothing changes
const GYM_RESTART_DAYS = 28;    // away this long, barbells start again from their first weeks
// The first Monday barbells may be back, or null when no time away counts.
export function gymBackFrom(){
  const { has, back } = equipmentEntry();
  return has !== FULL_GYM || !back ? null : back === mondayOf(back) ? back : addDays(mondayOf(back), 7);
}
// The day the gym came back, for the same time away.
export const gymBackOn = () => gymBackFrom() && equipmentEntry().back;
// How long the gym has been gone, or was.
export const daysWithoutGym = today => { const e = equipmentEntry(); return !e.gone ? 0 : daysBetween(e.gone, e.back || today); };
export const isLongBreak = days => days >= GYM_RESTART_DAYS;
// That Monday, if barbells start again there.
export const barbellsRestart = () => gymBackFrom() && isLongBreak(daysWithoutGym()) ? gymBackFrom() : null;
// Whether a week is one without a gym, or the rest of the week it came back in.
export function weekWithoutGym(monday){
  const e = equipmentEntry();
  return !!e.gone && monday >= mondayOf(e.gone) && (e.has !== FULL_GYM || monday < gymBackFrom());
}
// The entry after a choice. A choice taken back the same day leaves things as they were.
// `barbellsSince` says whether there was a barbell session from a day on: without one, a
// return to the gym doesn't end the time away.
export function equipmentAfter(has, today, barbellsSince){
  const now = equipmentEntry(), start = now.since === today ? equipmentEntry(now.was) : now, was = Object.assign({}, start);
  delete was.was;
  if(has === start.has) return start.since ? start : null;
  const next = { has, since: today, was: start.since ? was : null };
  if(start.has === FULL_GYM){
    const before = gymBreakOf(start), goesOn = before && !barbellsSince(before.back);
    // A device can be on an earlier day than the one that saved this, after travelling west.
    return Object.assign(next, { gone: goesOn && before.gone < today ? before.gone : today, before });
  }
  if(has !== FULL_GYM) return Object.assign(next, { gone: start.gone < today ? start.gone : today, before: start.before });
  return Object.assign(next, start.gone <= today && daysBetween(start.gone, today) >= SHORT_BREAK_DAYS ? { gone: start.gone, back: today } : start.before);
}
