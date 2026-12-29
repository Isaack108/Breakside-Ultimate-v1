// The lifting steps: which lifts a day has, their sets, reps and effort, and when each step
// starts. Foundation and Build have four lifts a session, first with light weights and then with
// barbells. Advanced has its own, once the steps are done, except in-season. The rules are in
// docs/training-principles.md ("The lifting steps").
import { EXERCISES, findCategory, findExercise } from '../data.js';
import { addDays, isDate, mondayOf, weekDates } from '../util.js';
import { checklistCache, compliance, didOn, events, overridesCache, planCache, saveSettings, settings, todayStr } from '../storage/state.js';
import { historyMode } from '../storage/sync.js';
import { getEventPhase, taperOn } from './calendar.js';
import { barbellsRestart, equipmentAfter, gymBackFrom, gymGoneToday, gymBackOn, hasGym, weekWithoutGym } from './equipment.js';
import { inDeload, weekBeforeTaper } from './taper.js';
import { activeSeasonPhase, isPostDay, turnedInSeason } from './season.js';
import { hasGoal } from './goals.js';
import { exerciseBlocked, isAdvanced, legsLimited } from './limits.js';
import { getProgressionWeek, getRPETargetForWeek, progressionCycle } from './progression.js';
import { changesDay } from './readiness.js';
import { liftSessionsBefore } from './scoring.js';
import { easingBackNow } from './time-away.js';
import { readinessRpeCap } from './volume.js';

// ---------- the lifts ----------
const SQUAT = 'lift_squat', HINGE = 'lift_hinge', PUSH = 'lift_push', PULL = 'lift_pull';
export const LIFT_KINDS = [SQUAT, HINGE, PUSH, PULL];
// Two sessions that alternate within a week, for each half of the steps.
const FIRST_LIFTS = [
  { [SQUAT]:'o23', [HINGE]:'o25', [PUSH]:'o27', [PULL]:'o9' },
  { [SQUAT]:'o24', [HINGE]:'o1', [PUSH]:'o28', [PULL]:'o29' }
];
const BARBELL_LIFTS = [
  { [SQUAT]:'o2', [HINGE]:'o31', [PUSH]:'o10', [PULL]:'o8' },
  { [SQUAT]:'o4', [HINGE]:'o1', [PUSH]:'o28', [PULL]:'o9' }
];
const TRAP_BAR = 'o1';
// What a beginner may do: the first lifts and their swaps.
const EASY_LIFTS = ['o23', 'o24', 'o26', 'o25', TRAP_BAR, 'o27', 'o28', 'o30', 'o9', 'o29'];
export const isFirstLift = id => EASY_LIFTS.indexOf(id) >= 0;
export const liftKindOf = id => LIFT_KINDS.find(key=>findCategory('orange', key).list.some(ex=>ex.id === id)) || null;
// Players already in Advanced when the steps came keep its lifts. Everyone else,
// anyone who has answered about barbells included, goes through the steps.
// So does anyone back in a gym after a month or more without one.
const beforeSteps = () => isAdvanced() && !settings.liftsByStep && settings.barbellsFrom === undefined && !barbellsRestart();
// Advanced's lift-and-jump pairs, by the kind of lift in them.
export const PAIRS = { o20: SQUAT, o21: HINGE, o22: SQUAT };
// What takes over in Advanced's own plan when limits leave none of a kind: the first lifts of it
// that are still allowed, by the category they go in.
export function standInLifts(cats){
  const gone = kind => !cats.some(c=>c.list.some(ex=>(PAIRS[ex.id] || liftKindOf(ex.id)) === kind && !exerciseBlocked(ex)));
  const legs = [SQUAT, HINGE].filter(gone), out = {};
  const put = (key, kind) => { const list = findCategory('orange', kind).list.filter(ex=>isFirstLift(ex.id) && !exerciseBlocked(ex)); if(list.length) out[key] = list; };
  if(legs.length) put('unilateral', legs[legs.length - 1]);
  if(legs.length > 1) put('squat_hinge', legs[0]);
  if(gone(PUSH)) put('upper_push', PUSH);
  if(gone(PULL)) put('upper_pull', PULL);
  return out;
}
const OWN_LIFTS = EXERCISES.orange.filter(c=>!c.placed).flatMap(c=>c.list).map(ex=>ex.id);
const isStandIn = id => !!liftKindOf(id) && OWN_LIFTS.indexOf(id) < 0;
// Skipping a lift with "This hurts" takes out those that would hurt the same way: the harder
// ones after a first lift, and every barbell lift of the kind after one of those. A pair also
// takes out the other pairs, because its jumps may be what hurt.
export function liftHurtsToo(id, hurtId){
  if(PAIRS[hurtId] && PAIRS[id]) return true;
  const kind = PAIRS[hurtId] || liftKindOf(hurtId);
  if(!kind || (PAIRS[id] || liftKindOf(id)) !== kind) return false;
  if(PAIRS[id]) return true;
  const list = findCategory('orange', kind).list.map(ex=>ex.id);
  return isFirstLift(hurtId) ? list.indexOf(id) > list.indexOf(hurtId) : !isFirstLift(id) || id === TRAP_BAR;
}

// ---------- the steps ----------
const FIRST_LIFT_SESSIONS = 4;            // before the step up from 2 sets to 3
export const BARBELL_SESSIONS = 8;        // before the app offers barbells
const LEARNING_WEEKS = 4, STEP_WEEKS = 8; // weeks with barbell lifts: the easy ones, and all before RPE 8-9
const STEP_SESSIONS = 12;                 // days with them before RPE 8-9, for someone who has chosen a training goal
const ASK_AGAIN_DAYS = 14;
export const NO_BARBELLS = 'never';
const EVENT_CLEAR = 7;                    // days without a tournament after the first barbell week
const LEFT = { easy:'(stop with 3-4 reps left)', steady:'(stop with 2-3 reps left)', heavy:'(stop with 1-2 reps left)' };
const NEVER_FAIL = ' Never lift to failure.';
const LIFT_STEPS = {
  first: { sets:2, reps:'8', bodyweight:'6-12', label:'RPE 6-7', desc:LEFT.easy, note:'Pick a weight you could lift 11 or 12 times.' + NEVER_FAIL },
  later: { sets:3, reps:'6-10', bodyweight:'8-15', label:'RPE 7-8', desc:LEFT.steady, note:'Add weight once every set reaches 10 reps.' + NEVER_FAIL },
  learn: { sets:3, reps:'8', bodyweight:'8-15', label:'RPE 6-7', desc:LEFT.easy, note:'Start light: the empty bar is enough at first. Add a little only while every rep stays clean.' + NEVER_FAIL },
  light: { sets:3, reps:'8', heavyReps:'6', bodyweight:'8-15', label:'RPE 6-7', desc:LEFT.easy, note:'A light week for lifts: keep the reps crisp.' + NEVER_FAIL },
  steady: { sets:3, reps:'8', heavyReps:'6', bodyweight:'8-15', label:'RPE 7-8', desc:LEFT.steady, note:'Add a little weight when every set feels clean with 3 reps left.' + NEVER_FAIL },
  heavy: { sets:3, reps:'8', heavyReps:'6', bodyweight:'8-15', label:'RPE 8-9', desc:LEFT.heavy, note:'The heavy week. Use safety pins or a spotter.' + NEVER_FAIL }
};
// How much is asked for: the first lifts, barbells, then Advanced's lifting.
const levelOf = step => step === 'advanced' ? 2 : step === 'first' || step === 'later' ? 0 : 1;
export const onBarbells = step => levelOf(step) > 0;

export const allSessions = () => liftSessionsBefore(addDays(todayStr, 7));
// The Monday barbells were agreed from, or null. Someone who trained in Advanced before these
// steps existed has been on them since, unless they chose to go back. A month or more without a
// gym starts them again from the return.
export function barbellsAgreed(){
  const from = agreedFrom(), again = barbellsRestart();
  return from && again && again > from ? again : from;
}
function agreedFrom(){
  if(settings.barbellsFrom !== undefined || settings.liftsByStep) return isDate(settings.barbellsFrom) ? settings.barbellsFrom : null;
  const spells = (settings.advancedBefore || []).map(x=>x.from).concat(isAdvanced() ? settings.tierUnlockedAt || [] : []).filter(isDate).sort();
  return spells.length && allSessions() >= BARBELL_SESSIONS ? mondayOf(spells[0]) : null;
}
// The slot of a barbell squat or hinge, or of the lifts Advanced has in their place.
const LEG_SLOT = /:orange:(lift_squat|lift_hinge|squat_hinge|unilateral|contrast_complex):\d+(:first)?$/;
const FIRST_SLOT = ':first';
const standsIn = (kind, id) => (kind === SQUAT || kind === HINGE) && isFirstLift(id) && id !== TRAP_BAR;
export const liftSlot = (day, kind, id, step) => day + ':orange:' + kind + ':0' + (onBarbells(step) && !standsIn(kind, id) ? '' : FIRST_SLOT);
// What was done or swapped in counts, not what was planned.
const barbellsTicked = date => Array.from(checklistCache[date] || []).some(k=>{
  const swap = didOn(date, k) || (overridesCache[date] || {})[k], first = k.endsWith(FIRST_SLOT);
  if(!LEG_SLOT.test(k)) return false;
  // The trap bar is a first lift too, so in a first lift's slot it says nothing about barbells.
  return !swap ? !first : first ? !isFirstLift(swap) : !standsIn(liftKindOf(swap) || SQUAT, swap);
});
// A day with at least half its lifts done, a barbell squat or hinge among them. Without the
// day's ticks the score is all there is.
function barbellDay(date){
  const c = compliance[date];
  return !!c && c.op > 0 && (c.od || 0) / c.op >= 0.5 && (!(checklistCache[date] || new Set()).size || barbellsTicked(date));
}
// The days with barbell lifts before a Monday, and the Mondays of their weeks.
const barbellDays = (from, monday) => Object.keys(compliance).filter(d=>d >= from && d < monday && barbellDay(d));
const barbellWeeks = (from, monday) => Array.from(new Set(barbellDays(from, monday).map(mondayOf))).sort();
const barbellsBegun = from => Object.keys(compliance).some(d=>d >= from && barbellDay(d)) || Object.keys(checklistCache).some(d=>d >= from && barbellsTicked(d));
// Whether a week is too close to a tournament to start something new.
const eventIn = monday => weekDates(monday).some(d=>getEventPhase(d) || taperOn(d));
const startsNearEvent = monday => eventIn(monday) ||
  events.some(ev=>ev.start > addDays(monday, 6) && ev.start <= addDays(monday, 6 + EVENT_CLEAR));
// What else holds barbells back until the first session with them is done. A limit on the legs
// also holds them for the rest of the week it was cleared in, and so does easing back, or a day
// this week that already had the first lifts: barbells start on a Monday.
const notReadyFor = monday => legsLimited() || isPostDay(monday) || easingBackNow(monday) || (isDate(settings.legLimitsOn) && mondayOf(settings.legLimitsOn) === monday) ||
  weekDates(monday).some(d=>d <= todayStr && planCache[d] && planCache[d].lifts && !onBarbells(planCache[d].lifts));
export function barbellsStart(){
  const agreed = barbellsAgreed(), now = mondayOf(todayStr), back = gymBackFrom();
  if(!agreed || barbellsBegun(agreed)) return agreed && back ? returnStart() : agreed;
  const from = back && back > agreed ? back : agreed;
  let monday = from < now ? now : from;
  while(startsNearEvent(monday) || (monday === now && notReadyFor(now))) monday = addDays(monday, 7);
  return monday;
}
// The step a week is on. It never changes partway through one, except that a new limit or
// tournament holds back barbells that haven't been started, and that turning in-season starts at
// once. Advanced's first week with the season's lifts is light, because they are new.
export function liftingStep(dateStr){
  const step = stepEarned(dateStr);
  return step === 'advanced' && steadySeason(mondayOf(dateStr)) ? lastLifts(mondayOf(dateStr)) === SEASON ? seasonStep(dateStr) : 'light' : step;
}
// In-season, everyone past the first barbell weeks has the same heavy session every week. A week
// that turned in-season partway through keeps a light week's effort.
const seasonStep = dateStr => { const wave = getProgressionWeek(dateStr); return wave !== 2 && wave !== 3 && turnedInSeason(mondayOf(dateStr)) ? 'light' : 'steady'; };
// Whether Advanced's week had its own lifts or the season's, from what was ticked: adding or
// deleting an event can change the phase a past week seems to have had. Null if nothing was.
const OWN = 'own', SEASON = 'season';
const byPhase = monday => ['inseason', 'postseason'].indexOf(activeSeasonPhase(monday)) >= 0 ? SEASON : OWN;
const liftTicks = monday => weekDates(monday).flatMap(d=>Array.from(checklistCache[d] || [])).filter(k=>k.indexOf(':orange:') > 0);
function liftsHad(monday){
  const ticks = liftTicks(monday);
  if(ticks.length) return ticks[ticks.length - 1].indexOf(':orange:lift_') > 0 ? SEASON : OWN;
  // A week still to come goes by what it is planned with.
  return monday < mondayOf(todayStr) ? null : activeSeasonPhase(monday) === 'postseason' || steadySeason(monday) ? SEASON : OWN;
}
const WEEKS_LOOKED_BACK = 26;
function lastLifts(monday){
  for(let i = 1; i <= WEEKS_LOOKED_BACK; i++){ const had = liftsHad(addDays(monday, -7 * i)); if(had) return had; }
  return byPhase(addDays(monday, -7));
}
// How many weeks Advanced has had its own lifts since the season's, up to the 2 that build up to
// RPE 8-9. For its pairs, only weeks with one ticked: the return after a season holds them back.
const BUILD_UP_WEEKS = 2;
const PAIR_SLOT = /:contrast_complex:\d+$/;   // the plain lift in a pair's place has a slot of its own
function weeksOnOwnLifts(monday, pair){
  for(let i = 1, weeks = 0; i <= WEEKS_LOOKED_BACK && weeks < BUILD_UP_WEEKS; i++){
    const had = liftsHad(addDays(monday, -7 * i));
    if(had === SEASON) return weeks;
    if(pair ? liftTicks(addDays(monday, -7 * i)).some(k=>PAIR_SLOT.test(k)) : had) weeks++;
  }
  return BUILD_UP_WEEKS;
}
// Advanced keeps the lifts it had when a main event's taper began, even if the season starts in it.
function steadySeason(monday){
  const before = weekBeforeTaper(monday);
  return activeSeasonPhase(monday) === 'inseason' && (!before || lastLifts(addDays(before, 7)) === SEASON);
}
// Whether a player has Advanced's lifts in the rest of the year.
export const hasAdvancedLifts = () => stepEarned(todayStr) === 'advanced';
// Without a gym that is the first lifts. Back in one, barbells start light, and the week after isn't heavy.
function stepEarned(dateStr){
  const monday = mondayOf(dateStr);
  if(weekWithoutGym(monday) || gymGoneToday()) return firstLiftStep(dateStr);
  const step = stepInGym(dateStr), back = levelOf(step) && gymBackFrom();
  if(!back || barbellsRestart() || monday < back) return step;
  const start = returnStart();
  return monday < start ? firstLiftStep(dateStr) : monday === start && step !== 'learn' ? 'light' : monday === addDays(start, 7) && step === 'heavy' ? 'steady' : step;
}
// The week barbells come back in after one to four weeks without a gym: the one that has the first
// session with them, or the next that has no tournament or taper in it and nothing else holding them back.
function returnStart(){
  const on = gymBackOn(), done = Object.keys(compliance).filter(d=>d >= on && barbellDay(d)).concat(Object.keys(checklistCache).filter(d=>d >= on && barbellsTicked(d))).sort()[0];
  if(done) return mondayOf(done);
  const now = mondayOf(todayStr);
  let monday = gymBackFrom() < now ? now : gymBackFrom();
  while(eventIn(monday) || (monday === now && notReadyFor(now))) monday = addDays(monday, 7);
  return monday;
}
const firstLiftStep = dateStr => liftSessionsBefore(dateStr) < FIRST_LIFT_SESSIONS ? 'first' : 'later';
function stepInGym(dateStr){
  if(beforeSteps()) return 'advanced';
  const monday = mondayOf(dateStr), from = barbellsAgreed(), begun = !!from && barbellsBegun(from);
  if(!from || monday < from || (!begun && (startsNearEvent(monday) || notReadyFor(monday)))) return firstLiftStep(dateStr);
  const weeks = barbellWeeks(from, monday);
  if(weeks.length < LEARNING_WEEKS) return 'learn';
  // One whole wave at RPE 8 at most comes before RPE 8-9, and before Advanced's lifts.
  const wave = getProgressionWeek(dateStr), finished = weeks.length >= STEP_WEEKS && (!hasGoal(monday) || barbellDays(from, monday).length >= STEP_SESSIONS) &&
    weeks.slice(LEARNING_WEEKS).some(m=>getProgressionWeek(m) === 3 && progressionCycle(m) < progressionCycle(monday));
  if(isAdvanced() && finished) return 'advanced';
  const light = wave !== 2 && wave !== 3;
  if(activeSeasonPhase(monday) === 'inseason') return seasonStep(dateStr);
  return light ? 'light' : wave === 3 && finished ? 'heavy' : 'steady';
}
// The step a week's lifts are planned with. After a season they are light: 2 sets for someone
// on the first lifts, and the four barbell lifts for everyone else, with none of Advanced's jumps.
export function planLifts(dateStr){
  const step = liftingStep(dateStr);
  return !isPostDay(dateStr) || step === 'learn' ? step : levelOf(step) ? 'light' : 'first';
}
// The step a stored day was built with. Plans from before the steps only know their stage.
export const storedStep = (plan, dateStr) => plan.lifts || (!plan.tier ? stepEarned(dateStr) : plan.tier === 'advanced' ? 'advanced'
  : liftSessionsBefore(dateStr) < FIRST_LIFT_SESSIONS ? 'first' : 'later');
// Whether a started or locked day still has harder lifts to do than its player is on now.
export function liftsTooHard(plan, dateStr){
  // Without a gym they change one by one, as with a limit, so the day can have them back.
  if(!hasGym() && !isPostDay(dateStr)) return false;
  if(dateStr < todayStr || levelOf(storedStep(plan, dateStr)) <= levelOf(planLifts(dateStr))) return false;
  const ticked = checklistCache[dateStr] || new Set(), left = plan.rows.filter(r=>r.color === 'orange' && !ticked.has(r.slotKey));
  // The season is no reason to change the lifts halfway through a session.
  if(storedStep(plan, dateStr) === 'advanced' && stepEarned(dateStr) === 'advanced' && !isPostDay(dateStr)) return left.length > 0 && left.length === plan.rows.filter(r=>r.color === 'orange').length;
  return left.length > 0;
}
// The step for a stored day's doses: easier than when it was locked, if the wave has slipped since.
const EFFORT = { first:0, later:1, learn:0, light:0, steady:1, heavy:2 };
export function stepForStored(plan, dateStr){
  const was = storedStep(plan, dateStr), now = dateStr < todayStr ? was : planLifts(dateStr);
  // Without a gym they are never heavy, and nothing is learned with a bar.
  if(!hasGym() && dateStr >= todayStr && (was === 'heavy' || was === 'learn')) return was === 'heavy' ? 'steady' : firstLiftStep(dateStr);
  return levelOf(now) === levelOf(was) && EFFORT[now] < EFFORT[was] ? now : was;
}
const stepOn = d => d.lifts || planLifts(d.dateStr);

// ---------- the question ----------
// Why barbells can't be agreed today, or ''.
export function barbellsClosed(){
  if(!hasGym()) return 'Barbells need a full gym.';
  const done = allSessions();
  if(done < BARBELL_SESSIONS) return 'Barbells come after ' + BARBELL_SESSIONS + ' lifting sessions. You have done ' + done + '.';
  if(legsLimited()) return 'Barbells wait while a limit is set on your legs, or a leg exercise is skipped.';
  if(isPostDay(todayStr)) return 'Barbells wait until your easy weeks are over and you have eased back in.';
  return easingBackNow() ? 'Barbells wait until you have eased back in.' : '';
}
export const canChooseBarbells = () => !barbellsAgreed() && !hasAdvancedLifts();
// Whether Today asks. Not on a day a check-in has cut back.
export const barbellsDue = d => historyMode() !== 'wait' && !changesDay(d) && canChooseBarbells() && settings.barbellsAsked !== NO_BARBELLS &&
  !(isDate(settings.barbellsAsked) && settings.barbellsAsked > todayStr) && !barbellsClosed();
// Saves the answer: 'yes', 'later', 'never', or 'back' to the first lifts, which asks again later.
export async function answerBarbells(answer){
  settings.barbellsFrom = answer === 'yes' ? addDays(mondayOf(todayStr), 7) : null;
  settings.barbellsAsked = answer === 'yes' ? null : answer === 'never' ? NO_BARBELLS : addDays(todayStr, ASK_AGAIN_DAYS);
  await saveSettings();
}
// Saves what the player has to train with. A restart of barbells that was still under way stays.
export async function changeEquipment(has){
  const next = equipmentAfter(has, todayStr, date=>barbellsBegun(date)), from = barbellsRestart() && barbellsAgreed();
  if(from && has !== 'gym'){ settings.barbellsFrom = from; settings.liftsByStep = true; }
  settings.equipment = next;
  await saveSettings();
}
// When Advanced starts, its lifts wait for the steps. The weeks of an earlier spell in it count.
export function liftByStep(){
  if(settings.liftsByStep) return;
  settings.barbellsFrom = barbellsAgreed();
  settings.liftsByStep = true;
}

// ---------- a day's lifts ----------
// Which kinds a day of that size has. The week's only lift has all four, or its squat and
// hinge if the day is tiny. Otherwise the week's days share them out: `had` is what it has so far.
export function liftKindsFor(units, only, had, fits){
  const can = keys => keys.filter(fits);
  if(units >= 3 || (only && units === 2)) return can(LIFT_KINDS);
  if(only) return can([SQUAT, HINGE]).length ? can([SQUAT, HINGE]) : can([PUSH, PULL]);
  if(units === 2) return can([SQUAT, HINGE]).concat(can(had.has(PUSH) ? [PULL, PUSH] : [PUSH, PULL]).slice(0, 1));
  return can((had.has(SQUAT) && !had.has(HINGE) ? [HINGE, SQUAT] : [SQUAT, HINGE]).concat(PUSH, PULL)).slice(0, 1);
}
// How many lifts that comes to, for the room left on a day.
export const liftCount = (units, only, kinds) => units <= 0 ? 0 : Math.min(kinds, units >= 3 || (only && units === 2) ? 4 : units === 2 ? 3 : only ? 2 : 1);
// The lift of a kind for the week's first session (`lift` 0) or second (1), as limits leave it. One
// they take out gives way to a first lift, never to another barbell lift.
// In-season both sessions have the same barbell lifts, so that none is new to the legs in the
// weeks with room for a second one.
export function pickLift(kind, lift, step, phase){
  const barbells = onBarbells(step), noTrapBar = settings.barbellsAsked === NO_BARBELLS;
  const session = barbells && phase === 'inseason' ? 0 : lift % 2;
  // Advanced had no barbell Romanian deadlift before the steps, but it has the trap bar.
  const wanted = barbells && kind === HINGE && beforeSteps() ? TRAP_BAR : (barbells ? BARBELL_LIFTS : FIRST_LIFTS)[session][kind], firsts = [FIRST_LIFTS[session][kind], FIRST_LIFTS[1 - session][kind]];
  const order = [wanted].concat(firsts, findCategory('orange', kind).list.map(ex=>ex.id).filter(isFirstLift));
  return order.filter(id=>barbells || !noTrapBar || id !== TRAP_BAR).map(findExercise).find(ex=>!exerciseBlocked(ex)) || null;
}

// ---------- the dose ----------
const DOSED_LIFTS = EXERCISES.orange.filter(c=>!c.tier).flatMap(c=>c.list).map(ex=>ex.id);
// The med-ball throw and the carries keep their reps or distance: throws stay fast, and a
// carry has no reps to count. A finished day from before the steps may have them.
export const FIXED_AMOUNT = ['o16', 'o14', 'o15'];
// These get harder with reps, then with a harder version, because there is no weight to add.
const BODYWEIGHT_NOTES = {
  o26: 'Too hard? Use both feet. 15 is easy? Put your shoulders on a bench or sofa, then hold a loaded backpack on your hips.',
  o27: 'Too hard? Put your hands on a bench or table. 15 is easy? Raise your feet or wear a loaded backpack.'
};
export const isBodyweight = id => !!BODYWEIGHT_NOTES[id];
const isHeavyLift = id => [SQUAT, HINGE].indexOf(liftKindOf(id)) >= 0 && (!isFirstLift(id) || id === TRAP_BAR);
// The exercise with its dose for that day. Advanced's lifts, and anything else, come back as they were.
export function doseLift(ex, d){
  const step = LIFT_STEPS[DOSED_LIFTS.indexOf(ex.id) < 0 ? 'advanced' : stepOn(d) === 'advanced' && isStandIn(ex.id) ? 'steady' : stepOn(d)];
  if(!step) return ex;
  const [, bankSets, amount, extra] = ex.vol.match(/^(\d+)x([^,]+)(.*)$/);   // "4x6/side, 3010"
  const side = amount.endsWith('/side') ? '/side' : '';
  const reps = BODYWEIGHT_NOTES[ex.id] ? step.bodyweight : (step.heavyReps && isHeavyLift(ex.id) && step.heavyReps) || step.reps;
  return Object.assign({}, ex, {
    vol: step.sets + 'x' + (FIXED_AMOUNT.indexOf(ex.id) >= 0 ? amount : reps + side) + extra,
    timeShare: step.sets / Number(bankSets)
  });
}
// While easing back after time away, in place of the note about adding weight.
const returnLiftNote = d => (d.taperShare || 1) < 1 && !(d.back && d.back.weeks) ? 'Resting up: the weight you used last time, fewer sets, and add nothing.' : inDeload(d) ? 'A lighter week: the weight you used last time or a little less, fewer sets, and add nothing.' + NEVER_FAIL : d.back && d.back.post ? 'An easy week: stop with at least 4 reps left, and add no weight.' : !d.back || !d.back.weeks ? '' :
  'Easing back: lift less than last time, stop with at least ' + (10 - Number(readinessRpeCap(LIFT_STEPS[stepOn(d)].label, d.back.share).slice(4))) + ' reps left, and add no weight this week.';
// Puts the day's dose on its lifts, and says on the first one how to pick the weight.
export function doseLifts(rows, d){
  const step = LIFT_STEPS[stepOn(d)];
  if(!step) return rows.map(r=>r.color === 'orange' && isStandIn(r.ex.id) ? Object.assign({}, r, { ex: doseLift(r.ex, d), orderNote: BODYWEIGHT_NOTES[r.ex.id] || r.orderNote }) : r);
  const dosed = r => r.color === 'orange' && DOSED_LIFTS.indexOf(r.ex.id) >= 0;
  const first = rows.find(r=>dosed(r) && FIXED_AMOUNT.indexOf(r.ex.id) < 0 && !BODYWEIGHT_NOTES[r.ex.id]);
  return rows.map(r=>dosed(r) ? Object.assign({}, r, { ex: doseLift(r.ex, d), orderNote: r === first ? returnLiftNote(d) || step.note : BODYWEIGHT_NOTES[r.ex.id] || r.orderNote }) : r);
}
const TAPER_KEEPS = ['first', 'later', 'learn'];
// The effort to aim for on a day's lifts, or on one of them.
export function liftTarget(d, ex){
  const step = LIFT_STEPS[stepOn(d)];
  // A taper keeps the weight and cuts the sets, whichever week the wave is in.
  if((d.taperShare || 1) < 1) return { label: step && TAPER_KEEPS.indexOf(stepOn(d)) >= 0 ? step.label : 'RPE 7-8', desc: '(same weight as last time, fewer sets)' };
  if(!step){
    const wave = getProgressionWeek(d.dateStr), week = Math.min(weeksOnOwnLifts(mondayOf(d.dateStr), !!ex && !!PAIRS[ex.id]) + 1, ex && isStandIn(ex.id) ? 2 : 3);
    return week < wave && wave < 4 ? Object.assign(getRPETargetForWeek(week), { desc: ex && isStandIn(ex.id) ? LEFT[week === 1 ? 'easy' : 'steady'] : '(building back up to these lifts)' }) : wave === 4 && !d.deload ? Object.assign(getRPETargetForWeek(4), { desc:'(light week)' }) : getRPETargetForWeek(wave);
  }
  return { label: step.label, desc: ex && FIXED_AMOUNT.indexOf(ex.id) >= 0 ? '' : step.desc };
}
// Where the log form starts when you have never logged that lift.
export const liftLogDefaults = d => stepOn(d) === 'advanced' ? { reps:5, rpe:8 } : { reps:8, rpe:7 };
const START_WEIGHTS = { o23:25, o24:0, o25:40, o26:0, o27:0, o28:30, o29:60, o30:15, o9:25, o31:45, o2:45, o4:20, o10:40, o8:0 };   // lb
export const startWeight = id => START_WEIGHTS[id] === undefined ? 95 : START_WEIGHTS[id];
// The bank shows a barbell lift with the dose it starts with.
export const bankDate = ex => Object.assign({ dateStr: todayStr }, liftKindOf(ex.id) && !isFirstLift(ex.id) && !onBarbells(liftingStep(todayStr)) ? { lifts:'learn' } : {});
// Whether week 4 lowers the effort, for the banner on a deload.
export const effortDrops = dateStr => ['advanced', 'light'].indexOf(liftingStep(dateStr)) >= 0;
