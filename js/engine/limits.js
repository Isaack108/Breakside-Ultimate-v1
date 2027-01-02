// Which exercises you can be given: your stage, and what an injury or limit rules out.
import { EASY_WARM_UP_STEP, EXERCISES, findCategory, findExercise, HOW_TO, STRAIGHT_WARM_UP_STEP } from '../data.js';
import { isDate, isObj } from '../util.js';
import { settings, todayStr } from '../storage/state.js';
import { hasGym, lacksEquipment, withStandIns } from './equipment.js';
import { FULL_SPEED_CUTS, isJumpId, openSteps, SHARP_TURNS } from './build.js';
import { isSprintRepeat } from './repeat-sprints.js';
import { isFirstLift, LIFT_KINDS, liftHurtsToo, liftingStep, onBarbells, standInLifts } from './lifting.js';

// ---------- stages (Foundation -> Build -> Advanced) ----------
export const STAGES = ['foundation', 'build', 'advanced'];
export function isAdvanced(){ return settings.tier === 'advanced'; }
export function isBuild(){ return settings.tier === 'build'; }
// The stage a day was built in, for one that is started or finished, or the stage now.
export const stageOf = d => d.plan && d.plan.tier ? d.plan.tier : settings.tier;
// Whether an exercise belongs to a later stage than yours, or than the one given.
export function isAboveStage(ex, cat, stage = settings.tier){
  const tier = ex.tier || (cat && cat.tier);
  return !!tier && stage !== 'advanced' && !(tier === 'build' && stage === 'build');
}

// Categories and exercises tagged with a tier stay hidden until its gate is passed, so
// the generator cannot prescribe depth-jump contrast work to somebody without a landing
// base. Exercises marked `swapOnly` are left out too: they are only ever offered as a swap
// (see extraSwaps in speed.js) or added by a rule, as is all of a `placed` category.
// In Build that also takes a step: `steps` is those open on the day being planned, or today's
// (see build.js). Lifts go by steps of their own: `lifts` is the day's, or today's (see lifting.js).
export function catsFor(color, steps, lifts){
  if(color === 'orange' && (lifts = lifts || liftingStep(todayStr)) !== 'advanced') return LIFT_KINDS.map(key=>findCategory(color, key))
    .map(cat=>Object.assign({}, cat, { list: cat.list.filter(ex=>onBarbells(lifts) || isFirstLift(ex.id)), replaced: [] }));
  const adv = isAdvanced(), open = x => !x.tier || adv || (x.tier === 'build' && isBuild() && (steps = steps || openSteps(todayStr)).indexOf(x.step) >= 0);
  let cats = EXERCISES[color]
    .filter(cat => !cat.placed && open(cat))
    .map(cat => {
      const list = withStandIns(cat.list.filter(ex => open(ex) && !ex.swapOnly));
      // One that replaces another takes its place in the rotation, and the other becomes a swap.
      const better = ex => list.find(x=>x.replaces === ex.id && !exerciseBlocked(x));
      return Object.assign({}, cat, { list: list.filter(ex=>!ex.replaces).map(ex=>better(ex) || ex), replaced: list.filter(better) });
    })
    .filter(cat => cat.list.length);
  if(!adv) return cats;
  if(color === 'orange' && (limitsActive() || !hasGym())){
    const instead = standInLifts(cats);
    cats = cats.map(cat=>instead[cat.key] ? Object.assign({}, cat, { list: instead[cat.key], replaced: [] }) : cat);
  }
  // An advanced category with `supersedes` REPLACES the foundation block it
  // stands in for, in that block's own slot — a heavy-squat-to-broad-jump
  // contrast complex is how you do your squat block at this tier, not an
  // extra block bolted onto the end of the session. Without this, unlocking
  // the tier would quietly inflate every full session by a category. With limits that rule
  // out all of it, the plain block stays.
  const superseded = {};
  cats.forEach(cat=>{ if(cat.supersedes && cat.list.some(ex=>!exerciseBlocked(ex))) superseded[cat.supersedes] = cat; });
  const out = [];
  cats.forEach(cat=>{
    if(cat.supersedes) return;               // placed into its target's slot below
    if(superseded[cat.key]) out.push(superseded[cat.key]);
    else out.push(cat);
  });
  return out;
}
// ---------- injuries & limits ----------
// Not an injury list: you mark what hurts by what it stops you doing. Each
// area is Full, Easier or Skip. Easier drops the exercises that load the area
// hardest and trims sets and minutes on the rest; Skip drops everything that
// uses it. Single exercises can also be skipped by name ("this hurts").
export const LIMIT_AREAS = [
  { key:'speed',    group:'Running & jumping', label:'Top-speed sprinting',     hint:'flying sprints, accelerations, sled sprints, full-speed cuts, 5-10-5s, repeat sprints and the sprints in disc drills',
    foundationHint:'accelerations, falling starts, flying sprints and the sprints in disc drills',
    buildHint:'accelerations, falling starts, flying sprints, full-speed cuts, 5-10-5s, repeat sprints and the sprints in disc drills' },
  { key:'cutting',  group:'Running & jumping', label:'Short sprints & cutting', hint:'acceleration, cuts, stops, agility' },
  { key:'jumping',  group:'Running & jumping', label:'Jumping & landing',       hint:'landing drills, bounds, skying for the disc, layouts, calf raises' },
  { key:'running',  group:'Running & jumping', label:'Running conditioning',    hint:'tempo, repeat sprints, small-sided games, long runs',
    foundationHint:'tempo, small-sided games, long runs', buildHint:'tempo, repeat sprints, small-sided games, long runs' },
  { key:'groin',    group:'Running & jumping', label:'Groin & inner thigh',     hint:'Copenhagen planks, cuts and sideways moves, all-out sprints, layouts' },
  { key:'squat',    group:'Lifting',           label:'Squats & lunges',         hint:'knee-dominant leg lifts, all-out bike work' },
  { key:'hinge',    group:'Lifting',           label:'Deadlifts & hamstrings',  hint:'hinges, Romanian deadlifts, Nordics, lower back, repeat sprints',
    foundationHint:'hinges, Romanian deadlifts, Nordics, lower back, flying sprints', buildHint:'hinges, Romanian deadlifts, Nordics, lower back, flying sprints, repeat sprints' },
  { key:'push',     group:'Lifting',           label:'Pushing',                 hint:'presses, hard throwing, arm care: chest and shoulders' },
  { key:'pull',     group:'Lifting',           label:'Pulling & grip',          hint:'rows, pull-ups, carries, hard throwing, arm care: back, arms, hands' },
  { key:'core',     group:'Lifting',           label:'Core & rotation',         hint:'chops, rotational throws, anti-rotation' },
  { key:'throwing', group:'Disc',              label:'Throwing',                hint:'every throwing drill, and arm care' },
  { key:'catching', group:'Disc',              label:'Catching & layouts',      hint:'catching, contested disc, diving' }
];
export const LIMIT_LEVELS = [{ key:'full', label:'Full' }, { key:'easy', label:'Easier' }, { key:'skip', label:'Skip' }];
// What each exercise asks of those areas: 1 uses it, 2 loads it hard.
// Exercises not listed (mobility, breathing, balance, easy bike) are safe under every limit.
// The gym warm-up is one of them: its how-to says to leave out whatever hurts.
// Accelerations count as speed too: a player with a pulled hamstring picks "Top-speed
// sprinting", so it has to take out every sprint, including those inside skill drills.
// The groin covers whatever cuts, turns, shuffles, sprints or dives. Two are left out on
// purpose: stops at moderate speed (r7), and the field warm-up (g15), which eases instead.
// There is no shoulder area, so hard throwing and arm care count as pushing and pulling too.
const LIMIT_TAGS = {
  o1:{hinge:2, squat:1, pull:1}, o2:{squat:2}, o3:{squat:2, hinge:1}, o4:{squat:2}, o5:{hinge:1}, o6:{squat:1}, o7:{squat:2},
  o8:{pull:2}, o9:{pull:1}, o10:{push:2}, o11:{push:1}, o12:{core:1}, o13:{core:2}, o16:{core:2}, o14:{pull:2, core:1}, o15:{pull:1, core:1},
  o23:{squat:1}, o24:{squat:2}, o25:{hinge:2, pull:1}, o26:{hinge:1}, o27:{push:1}, o28:{push:2}, o29:{pull:2}, o30:{pull:1, hinge:1}, o31:{hinge:2, pull:1},
  o20:{squat:2, jumping:2}, o21:{hinge:2, jumping:2, pull:1}, o22:{squat:2, jumping:2},
  r15:{cutting:1, speed:1, groin:1}, r16:{cutting:1, speed:1, groin:1}, r23:{speed:1, groin:1}, r1:{speed:2, groin:1}, r2:{speed:2, groin:1}, r11:{cutting:1, speed:1, groin:1}, r12:{speed:2, groin:1}, r24:{speed:2, cutting:1, groin:1, hinge:2},
  r25:{speed:2, cutting:1, groin:1, hinge:2}, r26:{speed:2, cutting:1, groin:1, hinge:2}, r27:{jumping:2}, r28:{jumping:2}, r29:{jumping:2}, r30:{jumping:2, cutting:1, groin:2}, r31:{cutting:2, speed:1, groin:2},
  r3:{jumping:2}, r4:{jumping:2}, r5:{jumping:2}, r6:{jumping:1}, r7:{cutting:2}, r8:{jumping:1, cutting:1, groin:2}, r9:{cutting:2, speed:1, groin:2}, r10:{cutting:2, groin:2},
  r20:{jumping:2, cutting:1, speed:1, groin:1}, r21:{cutting:1, squat:1, speed:1, groin:1}, r22:{jumping:2, speed:2, groin:1}, r13:{jumping:2}, r14:{jumping:2},
  b1:{running:2, speed:2, hinge:2, cutting:2, groin:2}, b8:{running:2, cutting:2, groin:2}, b2:{running:2, cutting:1, groin:1}, b9:{running:2, cutting:1, groin:1}, b4:{running:1}, b3:{running:1},
  b5:{squat:1}, b6:{pull:1, squat:1}, b7:{running:2, cutting:2, throwing:1, catching:1, groin:2}, b23:{running:2, cutting:1, groin:1}, b20:{running:2, speed:2, cutting:1, groin:1}, b21:{running:2, cutting:2, groin:2}, b22:{running:2, speed:2, cutting:1, groin:1},
  s1:{throwing:2, push:2, pull:2}, s2:{throwing:2, push:2, pull:2}, s3:{throwing:1}, s4:{throwing:1}, s5:{throwing:2, push:2, pull:2}, s16:{throwing:2, push:2, pull:2}, s19:{throwing:1},
  s6:{cutting:1, catching:1, speed:1, groin:1}, s7:{cutting:2, groin:2}, s8:{cutting:1, speed:1, groin:1}, s9:{cutting:1, groin:1}, s17:{cutting:2, catching:1, groin:2},
  s10:{catching:2, jumping:2, groin:1}, s11:{jumping:2, catching:1}, s12:{catching:1}, s13:{catching:1}, s18:{catching:2, cutting:1, jumping:2, groin:1},
  s14:{running:1, throwing:1, catching:1, speed:1, groin:1}, s15:{cutting:1, groin:1},
  g1:{hinge:2}, g2:{groin:2}, g9:{core:1}, g14:{jumping:1}, g15:{running:1, cutting:1},
  g17:{jumping:1}, g18:{jumping:1}, g19:{jumping:2}, g20:{jumping:2, cutting:1, groin:1}, g21:{jumping:1}, g22:{jumping:1},
  g29:{push:1, pull:1, throwing:1}, g30:{push:1, pull:1, throwing:1}, g31:{pull:1, throwing:1}, g32:{push:1, pull:1, throwing:1},
  g23:{running:1}, g26:{cutting:1, groin:1}, g27:{speed:1, running:1, groin:1}, g28:{running:1}
};
// What the editor says an area covers, at your stage.
export const limitHint = area => (isBuild() && area.buildHint) || (!isAdvanced() && area.foundationHint) || area.hint;
// Sets and minutes left on an exercise eased by a limit: about two-thirds.
export const EASE_SCALE = 0.67;
export function normalizeLimits(raw){
  const L = isObj(raw) ? raw : {};
  const areas = {};
  if(isObj(L.areas)) LIMIT_AREAS.forEach(a=>{ if(L.areas[a.key] === 'easy' || L.areas[a.key] === 'skip') areas[a.key] = L.areas[a.key]; });
  const skipEx = Array.isArray(L.skipEx) ? L.skipEx.filter(id=> typeof id === 'string' && findExercise(id)).filter((id, i, arr)=> arr.indexOf(id) === i) : [];
  const out = { areas, skipEx, note: typeof L.note === 'string' ? L.note.slice(0, 80) : '' };
  if(isDate(L.since)) out.since = L.since;
  return out;
}
// Whether a change gives back work for the legs: an area is limited less, or an exercise
// is no longer skipped.
const ARM_AREAS = ['throwing', 'push', 'pull'];
const LEG_AREAS = ['speed', 'cutting', 'jumping', 'running', 'groin', 'squat', 'hinge'];
function givesBack(before, after, areas, exAreas){
  const rank = L => a => ({ skip:2, easy:1 })[L.areas[a]] || 0;
  return areas.some(a=>rank(after)(a) < rank(before)(a)) ||
    before.skipEx.some(id=>after.skipEx.indexOf(id) < 0 && loadsAny({ id }, exAreas));
}
// Whether a change limits an area more or skips another exercise.
export const limitsMore = (before, after) => givesBack(after, before, LIMIT_AREAS.map(a=>a.key), []) || after.skipEx.some(id=>before.skipEx.indexOf(id) < 0);
export const givesLegsBack = (before, after) => givesBack(before, after, LEG_AREAS, LEG_AREAS);
// The same for the throwing arm.
export const givesArmBack = (before, after) => givesBack(before, after, ARM_AREAS, ['throwing']);
let limitsMemo = null;
export function limits(){
  if(!limitsMemo || limitsMemo.src !== settings.limits) limitsMemo = { src: settings.limits, val: normalizeLimits(settings.limits) };
  return limitsMemo.val;
}
const limitLevel = (area, L) => (L || limits()).areas[area] || 'full';
export const hasAnyLimit = L => Object.keys(L.areas).length > 0 || L.skipEx.length > 0;
export function limitsActive(){ return hasAnyLimit(limits()); }
// Whether a limit, or an exercise skipped by name, touches the legs.
export const legsLimited = () => LEG_AREAS.some(a=>limits().areas[a]) || limits().skipEx.some(id=>loadsAny({ id }, LEG_AREAS));
// Skipping one exercise with "This hurts" also takes out others that would hurt the same way:
// one hard throw all of them, one top-speed sprint or Build jump all of its kind, a landing drill
// every hard jump, full-speed cuts the sharper turns, and any sprint both of those. Lifts have a rule in lifting.js.
const isLandingDrill = id => findCategory('prevention', 'landing').list.some(x=>x.id === id);
const isTopSpeed = ex => loadsHard(ex, ['speed']);
const isShortSprint = id => findCategory('red', 'acceleration').list.some(x=>x.id === id);
// Anything that loads jumping hard, and the broad jumps, sideways bounds and box-outs that end in a jump.
const OTHER_JUMPS = ['r6', 'r8', 's12'];
export const isHardJump = ex => loadsHard(ex, ['jumping']) || OTHER_JUMPS.indexOf(ex.id) >= 0;
const hurtsToo = (ex, id) => (loadsHard(ex, ['throwing']) && loadsHard({ id }, ['throwing'])) ||
  (isTopSpeed(ex) && isTopSpeed({ id })) || (isJumpId(ex.id) && isJumpId(id)) ||
  (isHardJump(ex) && !isLandingDrill(ex.id) && isLandingDrill(id)) || (ex.id === SHARP_TURNS && id === FULL_SPEED_CUTS) ||
  (([FULL_SPEED_CUTS, SHARP_TURNS].indexOf(ex.id) >= 0 || isSprintRepeat(ex.id)) && (isShortSprint(id) || isTopSpeed({ id }))) || liftHurtsToo(ex.id, id);
// Whether your limits, or what you have to train with, take an exercise out of the plan.
export const exerciseBlocked = ex => lacksEquipment(ex) || limitBlocks(ex);
// The limits alone.
export function limitBlocks(ex, L){
  if(!ex) return false;
  L = L || limits();
  if(L.skipEx.some(id=>id === ex.id || hurtsToo(ex, id))) return true;
  const tags = LIMIT_TAGS[ex.id];
  if(!tags) return false;
  return Object.keys(tags).some(a=>{ const lv = limitLevel(a, L); return lv === 'skip' || (lv === 'easy' && tags[a] >= 2); });
}
// Whether an exercise loads any of these areas hard.
export const loadsHard = (ex, areas) => areas.some(a=> (LIMIT_TAGS[ex.id] || {})[a] === 2);
// Whether an exercise loads any of these areas at all.
export const loadsAny = (ex, areas) => areas.some(a=> !!(LIMIT_TAGS[ex.id] || {})[a]);
// What every sprint's card says. A sprint is anything that loads top speed, hard running
// such as shuttles and small-sided games.
export const sprintNote = ex => loadsAny(ex, ['speed']) || loadsHard(ex, ['running'])
  ? 'Stop at any grab or tightness. Don\'t test it.' : '';
// The Easier areas an exercise uses lightly: it stays, with less volume.
export function easedAreas(ex, L){
  const tags = ex && LIMIT_TAGS[ex.id];
  if(!tags) return [];
  return LIMIT_AREAS.filter(a=> tags[a.key] === 1 && limitLevel(a.key, L) === 'easy');
}
// With top speed or the groin skipped, or a sore spot logged today, at either tier, the
// field warm-up ends in easy runs instead of build-ups to 80-90%, so it still warms you
// up. With the groin skipped, or a sore spot, it also leaves out the sideways running.
export const FIELD_WARM_UP = 'g15';
const isSkipped = area => limitLevel(area) === 'skip';
const warmUpIsEasy = (ex, soreSpot, back) => ex.id === FIELD_WARM_UP && (soreSpot || isSkipped('speed') || isSkipped('groin') || (!!back && !back.flying));
const nothingSideways = (soreSpot, back) => soreSpot || isSkipped('groin') || (!!back && back.hurt);
// The same in a few words, for the card: a player who knows the warm-up won't open its how-to.
export function warmUpNote(ex, soreSpot, back){
  if(!warmUpIsEasy(ex, soreSpot, back)) return '';
  return (soreSpot ? 'For your sore spot' : warmUpIsEasy(ex) ? 'For your limit' : back.post ? 'After the season' : 'While you ease back') + ': easy running under 70%, no build-ups' + (nothingSideways(soreSpot, back) ? ' and nothing sideways' : '');
}
// How to do an exercise. `live` is false for past days, which keep what they had.
export function howToSteps(ex, live, soreSpot, back){
  const steps = HOW_TO[ex.id] || [];
  if(!live || !warmUpIsEasy(ex, soreSpot, back)) return steps;
  return [nothingSideways(soreSpot, back) ? STRAIGHT_WARM_UP_STEP : steps[0]].concat(steps.slice(1, -1), EASY_WARM_UP_STEP);
}
// The bank as the planner sees it: your limits applied, empty categories gone.
export function catsForPlan(color, steps, lifts){
  return catsFor(color, steps, lifts).map(cat=>Object.assign({}, cat, { list: cat.list.filter(ex=>!exerciseBlocked(ex)) })).filter(cat=>cat.list.length);
}
// Timed work under an Easier limit or on a Lighter day keeps about two-thirds of the
// minutes, and a set of throws two-thirds of the throws.
export function trimMinutes(vol, scale){
  return String(vol).replace(/^(\d+)(?:-(\d+))?(\s*(?:min|throws)\b)/, (m, a, b, unit)=>{
    const lo = Math.max(1, Math.round(Number(a) * scale));
    const hi = b != null ? Math.max(lo, Math.round(Number(b) * scale)) : null;
    return lo + (hi != null && hi !== lo ? '-' + hi : '') + unit;
  });
}
