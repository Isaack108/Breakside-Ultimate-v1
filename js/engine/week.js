// Turns a planned week into exercises, and loads a week ready to show. Loading a
// week scores and freezes its past days, so it can write to storage.
import { COLOR_ORDER, colorOfCategory, findCategory, findExercise, TRAINABLE } from '../data.js';
import { addDays, mondayOf, weekDates } from '../util.js';
import {
  checklistCache, clearProgressionMemo, compliance, dateStatusCache, dayStarted, daySubstitutions, didOn, finishDay, freezeDay, isDayLocked, loadDateStatus, loadDayChecklist, loadDayOverrides,
  loadDayPlan, loadReadiness, overloadLog, overridesCache, planCache, planFor, planIsOpen, readinessCache, removedOn, saveCompliance, saveDateStatus,
  saveDay, savePlan, saveReadiness, saveRemoved, saveTicks, setLogged, settings, storedRows, todayStr, withLiftsOf
} from '../storage/state.js';
import { historyMode } from '../storage/sync.js';
import { doseJumps, isJump, isStepShut, JUMPS_CAT, jumpsFor, sameJumpSlot } from './build.js';
import { getEffectiveStatus, getEventPhase, levelSet, playsOn } from './calendar.js';
import { goalLimits, plannedWithoutGoal } from './goals.js';
import { GAMES_AROUND } from './season.js';
import { applyCheckIn, countsLeft, isHeld, stillRemoved, removedUnits } from './check-in.js';
import { clearOfHardDays, leftForTaper } from './hard-days.js';
import { doseLanding, hasShortBlock, LANDING_CAT, landingDrills, sameLandingSlot, weekIndex } from './landing.js';
import { bikeStandIn, GEAR, hasGym, lacksOn, needsField, onDay } from './equipment.js';
import { doseLifts, LIFT_KINDS, liftKindOf, liftKindsFor, liftSlot, liftTarget, pickLift, planLifts } from './lifting.js';
import { catsForPlan, exerciseBlocked, isAboveStage, isBuild, limitsActive, STAGES } from './limits.js';
import {
  blueTemplate, buildQueue, computeCustomWeek, getExerciseOrderForSession, makeRow, pickExercise,
  SKILL_ROTATION, speedQueue, withOccurrence
} from './planner.js';
import { partsOf } from './parts.js';
import { BALANCE_PART, doseSession, HAMSTRING_CAT, isBeforeLandings, samePart, SESSION_WARM_UP, warmUpParts } from './practice.js';
import { getProgressionWeek, progressionCycle } from './progression.js';
import { doseRepeats } from './repeat-sprints.js';
import { BUILD_UPS, changesDay, CHECK_IN_HISTORY_DAYS, getReadinessScale, hasUpperSpot, isEasyScale } from './readiness.js';
import {
  canSnapshot, compliancePendingSave, setCompliancePendingSave, SNAPSHOT_WINDOW, snapshotCompliance
} from './scoring.js';
import { checkFlying, doseSpeed, findSwap, FLYING_HISTORY_DAYS, isFlying } from './speed.js';
import { ARM_CARE, doseThrowing, HARD_SLOT, HARD_THROW_GAP, isHardThrow, pickThrow, THROWING_CAT } from './throwing.js';
import { doseTopUp, isSharp, isTopUp, setShare, SHARP_RUN, SHARP_SLOT, TOP_UP, TOP_UP_SLOT, weekBeforeTaper } from './taper.js';
import { firstRuns, TEST_SLOT } from './time-away.js';

// A stored row's color: Prevention is stored as green (see storedRows in state.js).
const storedColor = p => colorOfCategory(p.catKey) || p.color;
// The exercise a stored row was planned with.
const plannedExercise = p => findExercise(p.exId) || { id: p.exId, name: 'Exercise no longer in the bank', vol: '', ben: '' };

const STAGE_SLOT = ':stage', RUN_SLOT = ':run';
const isLift = catKey => LIFT_KINDS.indexOf(catKey) >= 0;

// In a return from time away and a taper, training takes less time as well (see estMinutes in data.js).
const easeTimes = (rows, d) => rows.map(r=>TRAINABLE.indexOf(r.color) < 0 || setShare(d, r) === 1 ? r
  : Object.assign({}, r, { ex: Object.assign({}, r.ex, { timeShare: (r.ex.timeShare || 1) * setShare(d, r) }) }));

// Each exercise's sets, reps and note for that day, before any check-in.
export const doseDay = (rows, d) => easeTimes(doseTopUp(doseRepeats(doseLifts(doseSpeed(doseThrowing(doseSession(doseJumps(doseLanding(rows, d), d), d), d), d), d), d)), d);

// ---------- build the week's exercise rows ----------
// Rows are built once for the whole week so exercise rotation stays consistent
// across days, then displayed in the session's CNS/energy-system order so the
// numbering on screen matches the order they should actually be performed in.
// `asGym` builds a day without a gym as if it had one.
function buildWeekRows(days, asGym){
  // Such a day keeps those rows once it is stored, so it can have them back (see planFor in state.js).
  if(!asGym && days.some(d=>d.gear && !d.plan)){
    const normal = days.map(d=>Object.assign({}, d, d.plan ? {} : { lifts: d.gymLifts }));
    buildWeekRows(normal, true);
    days.forEach((d, i)=>{ if(d.gear && !d.plan) d.gymRows = storedRows(normal[i].fullRows); });
  }
  const categoryUsage = {};
  const out = {};
  // A lift moved off an Easy day (see planner.js) keeps its exercises, so the day it
  // left does not use up a turn.
  const countUse = (d, color, catKey)=>{
    if(color === 'orange' && d.liftMoved) return;
    categoryUsage[color + ':' + catKey] = (categoryUsage[color + ':' + catKey] || 0) + 1;
  };
  // Rotation is seeded by the week being built, not the week on screen, so the
  // Today view and the week view always agree on which exercise a slot gets.
  // Lifts are seeded by the strength wave instead, so the same lifts run for a
  // whole 4-week wave: the app's own check (week 3 heavier than week 1 at the
  // same RPE) needs the same exercise both weeks. They change with each wave.
  const seedMonday = days.length ? mondayOf(days[0].dateStr) : todayStr;
  // A long taper keeps the exercises of the week before it, so nothing in it is new.
  const rotation = weekBeforeTaper(seedMonday) || seedMonday;
  const weekSeed = parseInt(rotation.replace(/-/g,''), 10) || 0;
  const liftSeed = progressionCycle(rotation);
  // Session templates start one step further along each week, so over a few
  // weeks every conditioning and skill template gets its turn.
  // weekIndex counts days, because a clock change makes a week an hour longer or shorter. The
  // number added keeps the turns where they were when weeks were counted from 1970.
  const weekNo = weekIndex(seedMonday) + 2818;
  let blueSession = weekNo, skillSession = weekNo;
  // One step along per landing day, starting one further each week.
  let landingTurn = weekIndex(seedMonday);
  // Days with easier throwing so far, which take turns.
  let easyThrows = 0;
  // Foundation's and Build's lifts: one squat, hinge, push and pull, from two sessions that
  // take turns within the week. `kept` is the kinds a started day has already.
  const onlyLift = days.filter(d=>d.counts.orange > 0 && !d.liftMoved).length < 2, kindsHad = new Set();
  let liftDays = 0;
  const countLifts = (d, rows)=>{
    const lifts = rows.filter(r=>r.color === 'orange');
    if(d.liftMoved || !lifts.length) return;
    lifts.forEach(r=>kindsHad.add(liftKindOf(r.baseExId)));
    liftDays++;
  };
  const liftRows = (d, kept)=>{
    const pick = kind => pickLift(kind, liftDays, d.lifts, d.phase), cats = catsForPlan('orange', d.openSteps, d.lifts);
    return liftKindsFor(d.counts.orange, onlyLift, kindsHad, pick).filter(kind=>kept.indexOf(kind) < 0).map(kind=>{
      const cat = cats.find(c=>c.key === kind), ex = pick(kind), slotKey = liftSlot(d.day, kind, ex.id, d.lifts), order = LIFT_KINDS.indexOf(kind);
      return makeRow('orange', cat, findSwap(cat, (overridesCache[d.dateStr] || {})[slotKey]) || ex, ex, slotKey, 0, order, null);
    }).map((r, i)=>Object.assign(r, { orderIndex: i + 1 }));
  };
  // The day at full size is kept (it is what gets frozen), and shown with the check-in applied.
  const finishRows = (d, rows)=>{
    const swaps = overridesCache[d.dateStr] || {}, noteUnused = r=>{ if(swaps[r.slotKey] && swaps[r.slotKey] !== r.ex.id) r.not = swaps[r.slotKey]; };
    rows.forEach(noteUnused);
    // Hard work next to a hard day never joins a new plan. A day that was already started or
    // locked keeps its plan, and what no longer fits is taken out on top of it.
    const clear = clearOfHardDays(d, rows);
    d.fullRows = doseDay(d.plan ? rows : clear, d);
    const cleared = !!d.plan && clear !== rows, gone = cleared ? rows.filter(r=>clear.indexOf(r) < 0) : [];
    d.tookThrows = gone.some(r=>isHardThrow(r.ex));
    d.tookLate = gone.some(r=>leftForTaper(d, r));
    d.tookHard = gone.some(r=>!isHardThrow(r.ex) && !leftForTaper(d, r));
    d.planned = d.counts;
    out[d.dateStr] = checkFlying(d, applyCheckIn(d, cleared ? doseDay(clear, d) : d.fullRows));
    out[d.dateStr].forEach(noteUnused);
    d.counts = countsLeft(d, out[d.dateStr]);
  };
  const buildDay = d=>{
    const wd = d.day, sessionParts = warmUpParts(d);
    const overrides = overridesCache[d.dateStr] || {};
    const rows = [];
    const choose = (cat, slotKey, usageIndex, seed)=>{
      const defaultEx = cat.key === THROWING_CAT ? pickThrow(d, cat, weekIndex(seedMonday), easyThrows) : pickExercise(cat, usageIndex, seed);
      const swapped = findSwap(cat, overrides[slotKey]);
      return { defaultEx, exercise: swapped && !exerciseBlocked(swapped) ? swapped : defaultEx };
    };
    // A frozen day shows exactly the exercises it was built with, plus any swap.
    // From today on, injury limits still apply: a skipped exercise is swapped for
    // one that fits in the same category, or dropped if none does. So is one from a stage
    // you have gone back from, unless it is ticked. Finished days stay exactly as they were scored.
    if(d.plan){
      const live = d.dateStr >= todayStr, ticked = checklistCache[d.dateStr] || new Set();
      let liftsAt = -1;
      d.plan.rows.forEach(p=>{
        const color = storedColor(p);
        // Back on the first lifts, or down from Advanced's: what isn't ticked is planned again below.
        if(color === 'orange' && d.newLifts){
          if(liftsAt < 0) liftsAt = rows.length;
          if(!ticked.has(p.slotKey)) return;
        }
        let cat = findCategory(color, p.catKey);
        const baseEx = plannedExercise(p);
        const done = findExercise(didOn(d.dateStr, p.slotKey));
        let exercise = done || findSwap(cat, !live && p.not === overrides[p.slotKey] ? null : overrides[p.slotKey]) || baseEx;
        const held = isHeld(d.dateStr, p.slotKey);
        // What was ticked for is what the day had, unless it is only a swap of it.
        let planned = done && done.id !== overrides[p.slotKey] ? done : baseEx;
        // A swap saved in a later stage gives way to what was planned, on finished days too.
        const stage = live ? undefined : d.plan.tier || 'advanced';
        if(!done && exercise !== baseEx && isAboveStage(exercise, cat, stage) && !isAboveStage(baseEx, cat, stage)) exercise = baseEx;
        // So does one a limit rules out now, if the planned one is still allowed.
        if(live && !held && exercise !== baseEx && exerciseBlocked(exercise) && !exerciseBlocked(baseEx) && !isAboveStage(baseEx, cat) && !(isBuild() && isStepShut(baseEx, d.openSteps))) exercise = baseEx;
        const above = live && !ticked.has(p.slotKey) && (isAboveStage(exercise, cat) ||
          // From Advanced to Build, Build's own work needs its step open too, and so does work an undone limit gives back.
          ((d.plan.tier === 'advanced' || p.back) && isBuild() && isStepShut(exercise, d.openSteps)));
        let slotKey = p.slotKey;
        if(above || (live && !held && exerciseBlocked(exercise))){
          const own = catsForPlan(color, d.openSteps, d.lifts), same = own.find(c=>c.key === p.catKey);
          // A lift-and-jump pair becomes the plain lift.
          const plain = !same && cat && cat.supersedes ? own.find(c=>c.key === cat.supersedes) : null;
          if(above && cat.placed) return;
          // With no field a tempo run replaces games and repeat sprints.
          const run = d.noField && color === 'blue' && needsField(exercise) ? own.find(c=>c.key === 'tempo') : null;
          if(plain || run) cat = plain || run;
          // The plain lift that stands in for a lift-and-jump pair is of a kind Advanced no longer plans.
          const fits = run || same || plain || (cat && cat.placed ? cat : null) || (cat && color === 'orange' ? { list: cat.list.filter(x=>!exerciseBlocked(x) && !isAboveStage(x, cat)) } : null);
          const used = d.plan.rows.map(q=>q.exId).concat(rows.map(r=>r.ex.id));
          // A landing drill, a jump or a warm-up part only gives way to the other one in its slot,
          // and flying sprints to nothing: the rest of their category is all-out sprints.
          const alt = isSharp(p.slotKey) || isTopUp(p.slotKey) ? null : isLift(p.catKey) ? pickLift(p.catKey, liftDays, d.lifts, d.phase) : fits && !isFlying(p.exId) ? fits.list.find(x=>p.catKey === LANDING_CAT ? sameLandingSlot(x.id, p.exId)
            : p.catKey === JUMPS_CAT ? sameJumpSlot(x.id, p.exId) && !exerciseBlocked(x)
            : p.catKey === SESSION_WARM_UP ? samePart(x.id, p.exId) : used.indexOf(x.id) < 0) : null;
          if(!alt) return;
          // The swap becomes the day's planned exercise, so it is what the day
          // keeps once it is over.
          exercise = alt; planned = alt;
          // A lift already ticked keeps its slot, and with it the tick.
          if(run) slotKey += RUN_SLOT;
          if(isLift(p.catKey) && !ticked.has(slotKey)) slotKey = liftSlot(d.day, p.catKey, alt.id, d.lifts);
          // One from a stage you have left gives its stand-in a slot of its own, so that a tick never
          // counts as the harder exercise.
          if(above){
            slotKey += STAGE_SLOT;
            const swap = findSwap(cat, overrides[slotKey]);
            if(swap && !isAboveStage(swap, cat) && !exerciseBlocked(swap)) exercise = swap;
          }
        }
        countUse(d, color, p.catKey);
        if(p.catKey === THROWING_CAT && !isHardThrow(planned)) easyThrows++;
        rows.push(Object.assign(makeRow(color, cat, exercise, planned, slotKey, p.occurrence, p.orderRank, p.orderIndex), { from: p.from || p.slotKey }));
      });
      if(d.newLifts){
        const done = rows.filter(r=>r.color === 'orange').map(r=>liftKindOf(r.ex.id) || (r.catKey === 'contrast_complex' ? r.baseExId === 'o21' ? 'lift_hinge' : 'lift_squat' : ''));
        rows.splice(liftsAt, 0, ...liftRows(d, done));
      }
      countLifts(d, rows);
      if(d.plan.rows.some(p=>p.color === 'blue')) blueSession++;
      if(d.plan.rows.some(p=>p.color === 'skill')) skillSession++;
      if(d.landing) landingTurn++;
      finishRows(d, rows);
      // A day that is over shows what its check-in left.
      if(d.plan.shown){
        out[d.dateStr] = d.plan.shown.map(p=>{
          const kept = d.fullRows.find(r=>r.slotKey === p.slotKey);
          if(kept) return kept;
          const color = storedColor(p), cat = findCategory(color, p.catKey), baseEx = plannedExercise(p);
          return makeRow(color, cat, findExercise(didOn(d.dateStr, p.slotKey)) || findSwap(cat, p.not === overrides[p.slotKey] ? null : overrides[p.slotKey]) || baseEx, baseEx, p.slotKey, p.occurrence, p.orderRank, p.orderIndex);
        });
        d.counts = countsLeft(d, out[d.dateStr]);
      }
      return;
    }
    COLOR_ORDER.forEach(color=>{
      let categories = catsForPlan(color, d.openSteps, d.lifts);
      if(color === 'orange' && d.lifts !== 'advanced'){
        if(d.counts.orange > 0) rows.push(...liftRows(d, []));
        countLifts(d, rows);
        return;
      }
      // The Nordic and ankle blocks the week put on this day (see computeCustomWeek).
      // The warm-up and landing drills are added below, because they come first.
      if(color === 'prevention'){
        (d.prehab || []).map(k=>categories.find(c=>c.key === k)).filter(Boolean).forEach((cat, order)=>{
          const full = findCategory(color, cat.key);
          cat.list.forEach(ex=>{
            if(ex.id === 'g13' && sessionParts.some(x=>x.part.id === BALANCE_PART)) return;   // balance is in the warm-up
            if((d.newPrehab || []).indexOf(ex.id) >= 0) return;   // never first in a taper
            // Slots keep the exercise's place in the full block, so a limit that
            // drops one exercise does not move the other's tick onto it.
            const i = full.list.indexOf(ex);
            const slotKey = wd + ':' + color + ':' + cat.key + ':' + i;
            const swap = findSwap(cat, overrides[slotKey]), exercise = swap && !exerciseBlocked(swap) ? swap : ex;
            rows.push(makeRow(color, cat, exercise, ex, slotKey, i, order, order + 1));
          });
        });
        return;
      }
      const n = d.counts[color];
      if(n <= 0) return;
      const built = [];
      if(d.topUp && color === 'blue'){
        const cat = findCategory('blue', 'game_specific'), ex = findExercise(TOP_UP);
        rows.push(makeRow('blue', cat, ex, ex, wd + ':blue:' + cat.key + TOP_UP_SLOT, 0, 0, null));
        return;
      }
      if(color === 'blue'){
        // One conditioning session from the phase template: the hard drill
        // first, then the easy aerobic piece. When a day that already holds a
        // lift or a speed session only has room for one drill, it gets short
        // tempo work, not another hard drill or a 40-minute run.
        const find = k => categories.find(c=>c.key === k) || categories.find(c=>c.supersedes === k);
        const easy = c => c.key === 'tempo' || c.key === 'aerobic_base';
        // With no bike its tempo run stands in, or small-sided games beside another tempo run.
        const planned = blueTemplate(d, blueSession);
        // With no field that is tempo in place of games and repeat sprints, and never twice.
        const template = !d.noField ? planned : planned.map(k=>k === 'aerobic_base' || (k === 'alt_modality' && !bikeStandIn(find(k))) ? k : 'tempo').filter((k, i, keys)=>keys.indexOf(k) === i);
        const again = bikeStandIn(find('alt_modality')) && template.indexOf('tempo') >= 0;
        let session = template.map(k=>again && k === 'alt_modality' ? 'game_specific' : k).map(k=>find(k) || (k === 'game_sim_rsa' ? find('alt_modality') : null)).filter(Boolean);
        blueSession++;
        // Limits can empty a template (no running): the low-impact work fills in.
        if(!session.length) session = [find('alt_modality') || find('aerobic_base') || categories[0]].filter(Boolean);
        const afterHard = !!(d.prev && !d.prev.isOff && d.prev.meta && d.prev.meta.blocksHeavy);
        if(n === 1 && d.phase !== 'postseason' && (d.counts.orange > 0 || d.counts.red > 0)) session = [find('tempo') || session.find(easy) || session[0]];
        else if(afterHard) session = [find('aerobic_base') || find('tempo') || session[0]];
        else if(n === 1) session = session.slice(0, 1);
        session = session.filter(Boolean);   // a swapped day can ask for conditioning when limits leave none
        session.forEach((cat, i)=>{
          const slotKey = wd + ':blue:' + cat.key + ':0';
          const usageKey = 'blue:' + cat.key;
          const usageIndex = categoryUsage[usageKey] || 0;
          categoryUsage[usageKey] = usageIndex + 1;
          const pick = choose(cat, slotKey, usageIndex, weekSeed);
          const row = makeRow('blue', cat, pick.exercise, pick.defaultEx, slotKey, 0, i, i + 1);
          // A run swapped in from outside the category is not the hard part.
          const swappedIn = cat.list.indexOf(pick.exercise) < 0 && cat.key !== 'game_specific';
          row.orderNote = session.length > 1 && !swappedIn ? (easy(cat) ? 'Easy pace to finish' : 'Do first (the hard part)') : null;
          built.push(row);
        });
        built.forEach(r=>rows.push(r));
        return;
      }
      if(color === 'skill'){
        const rotation = SKILL_ROTATION[skillSession % SKILL_ROTATION.length];
        skillSession++;
        const lead = categories.filter(c=>c.key === 'throwing_power');
        const picked = rotation.map(k=>categories.find(c=>c.key === k)).filter(Boolean);
        categories = lead.concat(picked, categories.filter(c=>lead.indexOf(c) < 0 && picked.indexOf(c) < 0));
      }
      const topSpeed = color === 'red' && d.flying ? findCategory('red', 'top_speed') : null;
      const orderKeys = getExerciseOrderForSession(color, topSpeed && categories.every(c=>c.key !== topSpeed.key) ? categories.concat(topSpeed) : categories);
      if(categories.length){
        // One exercise per category. With injury limits a pillar can lose
        // categories, and topping the session back up from what is left gave
        // doubles like Back Squat and Front Squat on one day; a shorter session
        // is the point. (Without limits no plan repeats a category anyway.)
        withOccurrence(color === 'red' ? speedQueue(d, categories) : buildQueue(n, categories, color)).filter(item=> item.occurrence === 0).forEach(item=>{
          const slotKey = wd + ':' + color + ':' + item.cat.key + ':' + item.occurrence + (item.cat.key === THROWING_CAT && d.hardThrows ? HARD_SLOT : '');
          const usageKey = color + ':' + item.cat.key;
          const usageIndex = color === 'red' && d.speedPart ? 0 : categoryUsage[usageKey] || 0;   // both halves have the same sprints
          countUse(d, color, item.cat.key);
          const pick = choose(item.cat, slotKey, usageIndex, color === 'orange' ? liftSeed : weekSeed);
          if(!pick.defaultEx) return;
          if(item.cat.key === THROWING_CAT && !isHardThrow(pick.defaultEx)) easyThrows++;
          const catOrder = orderKeys.indexOf(item.cat.key);
          built.push(makeRow(color, item.cat, pick.exercise, pick.defaultEx, slotKey, item.occurrence,
            catOrder < 0 ? 99 : catOrder, catOrder >= 0 ? catOrder + 1 : null));
        });
      }
      if(topSpeed){
        // A slot of its own, so a swap saved while in Advanced can't take it.
        const ex = findExercise(d.flyingEx), order = orderKeys.indexOf('top_speed');
        built.push(makeRow('red', topSpeed, ex, ex, wd + ':red:top_speed:flying', 0, order, order + 1));
      }
      built.sort((a,b)=> a.orderRank - b.orderRank || a.occurrence - b.occurrence);
      built.forEach(r=>rows.push(r));
    });
    if(d.buildUps){
      const cat = findCategory('red', 'acceleration'), ex = findExercise(BUILD_UPS);
      rows.unshift(makeRow('red', cat, ex, ex, wd + ':red:acceleration:build-ups', 0, -1, null));
    }
    if(d.sharp){
      const cat = findCategory('red', 'acceleration'), ex = findExercise(SHARP_RUN), fly = d.flying ? findExercise(d.flyingEx) : null;
      rows.unshift(makeRow('red', cat, ex, ex, wd + ':red:' + cat.key + SHARP_SLOT, 0, 0, null));
      if(fly) rows.splice(1, 0, makeRow('red', findCategory('red', 'top_speed'), fly, fly, wd + ':red:top_speed:flying', 0, 1, null));
    }
    if(d.firstRuns){
      const cat = findCategory('red', 'acceleration'), ex = firstRuns();
      rows.unshift(makeRow('red', cat, ex, ex, wd + ':red' + TEST_SLOT, 0, -1, null));
    }
    // The landing block comes before everything but the warm-up, while legs are fresh.
    let landings = [], jumps = [];
    if(d.landing){
      const cat = findCategory('prevention', LANDING_CAT);
      const turn = landingTurn++;
      landings = landingDrills(turn, hasShortBlock(d)).map(({ slot, drill })=>{
        const slotKey = wd + ':prevention:' + LANDING_CAT + ':' + slot;
        const swap = catsForPlan('prevention').find(c=>c.key === LANDING_CAT).list.find(x=>x.id === overrides[slotKey]);
        return makeRow('prevention', cat, swap || drill, drill, slotKey, slot, -1, null);
      });
      // Build's harder jumps follow them (see build.js).
      if(d.jumps) jumps = jumpsFor(turn, d).map(({ slot, jump })=>{
        const slotKey = wd + ':red:' + JUMPS_CAT + ':' + slot, swap = findExercise(overrides[slotKey]);
        return makeRow('red', findCategory('red', JUMPS_CAT), swap && sameJumpSlot(swap.id, jump.id) && !exerciseBlocked(swap) ? swap : jump, jump, slotKey, slot, -1, null);
      });
    }
    const warm = findCategory('prevention', 'warm_up');
    const warmOk = warm ? warm.list.filter(ex=>!exerciseBlocked(ex)) : [];
    const warmUpRow = base => {
      const slotKey = wd + ':prevention:warm_up:0', swap = warmOk.find(x=>x.id === overrides[slotKey]);
      return makeRow('prevention', warm, swap || base, base, slotKey, 0, -1, null);
    };
    // A practice or game has a warm-up of its own, in parts, with any landings between
    // balance and the cuts. A lift after practice still opens with the gym warm-up.
    if(d.session){
      const lift = rows.findIndex(r=>r.color === 'orange');
      if(lift >= 0 && warmOk.indexOf(warm.list[1]) >= 0) rows.splice(lift, 0, warmUpRow(warm.list[1]));
      const cat = findCategory('prevention', SESSION_WARM_UP);
      const parts = sessionParts.map(({ slot, part })=>{
        const slotKey = wd + ':prevention:' + SESSION_WARM_UP + ':' + slot;
        const swap = cat.list.find(x=>x.id === overrides[slotKey]);
        return { slot, row: makeRow('prevention', cat, swap && samePart(swap.id, part.id) && !exerciseBlocked(swap) ? swap : part, part, slotKey, slot, -1, null) };
      });
      rows.unshift(...parts.filter(x=>isBeforeLandings(x.slot)).map(x=>x.row), ...landings, ...parts.filter(x=>!isBeforeLandings(x.slot)).map(x=>x.row));
      finishRows(d, rows);
      return;
    }
    rows.unshift(...landings, ...jumps);
    // Every training day opens with a warm-up: on the field for speed,
    // conditioning or disc work, in the gym for a lift-only day. Structured
    // warm-ups are among the best-supported injury-prevention habits.
    // With running or cutting skipped, the gym warm-up stands in for the field one.
    // A pickup or light practice is running too, so it opens with the field warm-up even
    // when it is all the day has.
    const pickup = !d.status.isOff && levelSet(d.dateStr) > 0;
    if(warmOk.length && (pickup || rows.some(r=>TRAINABLE.indexOf(r.color) >= 0 || r.catKey === LANDING_CAT))){
      const onField = pickup || d.landing || rows.some(r=>r.color === 'red' || r.color === 'blue' || r.color === 'skill');
      const want = warm.list[onField ? 0 : 1] || warm.list[0];
      rows.unshift(warmUpRow(warmOk.indexOf(want) >= 0 ? want : warmOk[0]));
    }
    finishRows(d, rows);
  };
  days.forEach(d=>onDay(d.dateStr, ()=>buildDay(d), asGym));
  return out;
}
// Added around a practice. They count toward a trained week but not in the day's own score.
const AROUND_PRACTICE = [SESSION_WARM_UP, LANDING_CAT, HAMSTRING_CAT];
// Whether at least half of a day's accelerations or landing drills were done. Build-up runs
// stand in for accelerations but aren't as fast.
function sessionDone(rows, catKey, isDone){
  const drills = rows.filter(r=>r.catKey === catKey && r.ex.id !== BUILD_UPS);
  return drills.length > 0 && drills.filter(isDone).length / drills.length >= 0.5;
}
function countDone(dateStr, rows){
  const checked = checklistCache[dateStr] || new Set();
  return rows.reduce((s,r)=> s + (checked.has(r.slotKey) ? 1 : 0), 0);
}
// What a day's rows count as in its score (see snapshotCompliance).
export function dayCounts(d, all){
  // A practice is the day's work, even one that a taper or recovery window hides.
  const played = !d.status.isOff && playsOn(d.dateStr);
  // It scores in full, so what goes around it is left out of the day's own score.
  const rows = all.filter(r=>!played || AROUND_PRACTICE.indexOf(r.catKey) < 0);
  const easy = isEasyScale(d.readinessScale.scale), isDone = r=>(checklistCache[d.dateStr] || new Set()).has(r.slotKey);
  // The Prevention an Easy day offers is only there to keep you moving, so it counts neither way.
  // Nor do arm care, which is unproven, and Build's jumps. The version before it can't count it, and two signed-in
  // devices that disagree on a score would keep overwriting each other.
  const lifts = rows.filter(r=>r.color === 'orange'), speed = all.filter(r=>r.color === 'red' && !isJump(r)), prevention = easy ? [] : all.filter(r=>r.color === 'prevention' && r.catKey !== ARM_CARE);
  return { p: rows.length, d: countDone(d.dateStr, rows), played, easy, op: lifts.length, od: countDone(d.dateStr, lifts), sp: speed.length, sd: countDone(d.dateStr, speed),
    vp: prevention.length, vd: countDone(d.dateStr, prevention),
    acc: sessionDone(all, 'acceleration', isDone), land: sessionDone(all, LANDING_CAT, isDone) };
}

// ---------- week data (shared by the week view and the Today view) ----------
// Preloads the week plus its flanking days (what lets buffering see across a
// week boundary), computes it, snapshots compliance for finished days, freezes
// them, then recomputes so the missed-session signal feeds this week's
// targets instead of arriving a render too late.
// Past days are scored only once the player's history has loaded, and the result
// is saved only once the server has confirmed it is the newest (see historyMode).
// Otherwise a device unused for weeks would mark them missed over the real results.
export async function loadWeekData(mondayStr){
  const dates = weekDates(mondayStr);
  // Games and practices in the surrounding weeks, for the days either side.
  for(let i = -GAMES_AROUND.before; i <= GAMES_AROUND.after; i++) await loadDateStatus(addDays(mondayStr, i));
  const toPreload = [addDays(dates[0], -1)].concat(dates).concat([addDays(dates[6], 1)]);
  for(const dateStr of toPreload) await loadReadiness(dateStr);
  // Four weeks of earlier check-ins show whether low days keep coming (see lowWeeksBefore).
  for(let i = 2; i <= CHECK_IN_HISTORY_DAYS + 1; i++) await loadReadiness(addDays(dates[0], -i));
  for(const dateStr of dates){
    if(!checklistCache[dateStr]) await loadDayChecklist(dateStr);
    if(!overridesCache[dateStr]) await loadDayOverrides(dateStr);
    await loadDayPlan(dateStr);
  }
  // The days either side: a landing block on one keeps landings off its neighbour, and hard
  // throwing keeps it off the next few days.
  for(let i = 1; i < HARD_THROW_GAP; i++) for(const date of [addDays(dates[0], -i), addDays(dates[6], i)]){
    await loadDayPlan(date);
    if(!overridesCache[date]) await loadDayOverrides(date);
    if(!checklistCache[date]) await loadDayChecklist(date);
  }
  // Six weeks of earlier plans and ticks show whether recent speed days were trimmed, and how
  // many flying sprint sessions were done.
  for(let i = 1; i <= FLYING_HISTORY_DAYS; i++){
    const date = addDays(dates[0], -i);
    await loadDayPlan(date);
    if(!overridesCache[date]) await loadDayOverrides(date);
    if(!checklistCache[date]) await loadDayChecklist(date);
  }
  const mode = historyMode();
  // Finished days that a version without training goals planned in full are planned again.
  if(mode !== 'wait' && goalLimits(mondayStr)) dates.forEach(d=>{ if(canSnapshot(d) && plannedWithoutGoal(d)) planCache[d] = null; });
  let week = computeCustomWeek(dates);
  let rowsByDate = buildWeekRows(week.days);
  if(mode !== 'wait') week.days.forEach(d=>{
    // On the previous version an older event's long taper hides a day off, so its score stands.
    const early = d.status.isOff && (getEventPhase(d.dateStr) || {}).phase === 'taper', { p, d: done, ...counts } = dayCounts(d, rowsByDate[d.dateStr] || []);
    if(!(early && compliance[d.dateStr])) snapshotCompliance(d.dateStr, p, done, d.status.isOff, (getEventPhase(d.dateStr) || { phase: d.status.source }).phase, counts);
  });
  // Finished days inside the scoring window are frozen exactly as they were
  // scored, so nothing later can rewrite them.
  let froze = false;
  for(const d of week.days){
    if(mode !== 'wait' && canSnapshot(d.dateStr) && !planCache[d.dateStr] && !d.status.isOff){
      await freezeDay(d, rowsByDate[d.dateStr] || [], 'past', mode === 'preview');
      froze = true;
    } else if(mode === 'save' && canSnapshot(d.dateStr) && !d.status.isOff) await finishDay(d, rowsByDate[d.dateStr] || []);
  }
  if(compliancePendingSave || froze){
    if(compliancePendingSave){
      setCompliancePendingSave(false);
      clearProgressionMemo();
      if(mode === 'save') await saveCompliance();
    }
    week = computeCustomWeek(dates);
    rowsByDate = buildWeekRows(week.days);
  }
  week.days.forEach(d=>{ d.rows = rowsByDate[d.dateStr] || []; });
  return { dates, week, rowsByDate };
}

// Missed-session detection cannot depend on the user happening to navigate to
// the week a skipped day lives in. Recent weeks are scored on load, oldest
// first so their missed-session signal feeds the newer weeks' targets.
// Saves a check-in. If it takes out the day's repeat sprints, that is written down now, so
// changing another day later doesn't bring them back there (see placeRepeats). The same goes for
// a speed day, with which half it was, or 0 for a whole one (see cutShort in speed-split.js). If the
// day has lost its speed since an earlier low check-in, what that one wrote down still holds.
// On a day already marked off it goes by the workout the day had, so the order doesn't matter.
export async function logCheckIn(dateStr, state){
  const status = await loadDateStatus(dateStr), mark = markOf(status);
  const had = status.lowOn || (getEffectiveStatus(dateStr).isOff && status.kept ? Object.assign({}, mark, { kept: status.kept, keptWeek: status.keptWeek }) : null);
  const dayNow = async () => {
    const { week } = await loadWeekData(mondayOf(dateStr));
    return had ? dayAs(dateStr, markOf(had), null, had.kept, had.keptWeek) : week.days.find(x=>x.dateStr === dateStr);
  };
  // Read first, because the answers can change what the rest of the week allows.
  const before = await dayNow(), low = changesDay({ readinessScale: getReadinessScale(Object.assign({}, state, { logged:true })) });
  const speedPart = (before.planned || {}).red > 0 ? before.speedPart || 0 : changesDay(before) ? (readinessCache[dateStr] || {}).speedPart : undefined;
  await saveReadiness(dateStr, Object.assign({}, state, low && speedPart !== undefined ? { speedPart } : {}));
  const after = await dayNow();
  if(had){
    const out = takenOut(after), whole = status.off || daySubstitutions[dateStr];
    await saveRemoved(dateStr, isLow(after) ? had : status.lowOn, whole ? out : stillRemoved(out, takenOut(dayAs(dateStr, mark, null, planCache[dateStr] || null))));
  }
  if(readinessCache[dateStr].repeats || !removedUnits(after).repeats) return;
  await saveReadiness(dateStr, Object.assign({}, readinessCache[dateStr], { repeats:true }));
}
// What a low check-in, or a first day back, takes out of a day. It stays gone when the day is
// marked off: only the rest may move.
const isLow = d => changesDay(d) || hasUpperSpot(d), takenOut = d => isLow(d) ? removedUnits(d) : null;
// What the player set a day as: its level, `kind` when it is a game rather than a practice, and
// whether it has no field or no lifts.
const markOf = ({ level, kind, noField, noLifts }) => Object.assign({ level: level || 0 }, level && kind === 'game' ? { kind } : {}, noField ? { noField: true } : {}, noLifts ? { noLifts: true } : {});
// What there is instead of a gym stays with the day, whatever it is set as.
const withGear = (mark, { gear }) => Object.assign({}, mark, gear ? { gear } : {});
// How a day would look with another `mark`, swap or stored workout, and the check-in it has now. `asOf`
// is what its week had left to place when it had that workout. Nothing is saved, and nothing here
// waits, so the rest of the app never sees the day that way.
function dayAs(dateStr, mark, swap, plan, asOf){
  const status = dateStatusCache[dateStr], stored = planCache[dateStr], swapped = daySubstitutions[dateStr], dates = weekDates(mondayOf(dateStr));
  const open = plan && Object.assign({}, plan, { v:2 });
  if(open) ['scale', 'spot', 'upper', 'back', 'shown'].forEach(k=>{ delete open[k]; });
  clearProgressionMemo();
  dateStatusCache[dateStr] = withGear(Object.assign({}, mark, { off:false }), status || {});
  planCache[dateStr] = open;
  if(swap) daySubstitutions[dateStr] = Object.assign({}, swap, { removed: null }); else delete daySubstitutions[dateStr];
  try {
    const days = computeCustomWeek(dates).days, rows = buildWeekRows(days), d = days.find(x=>x.dateStr === dateStr);
    d.rows = rows[dateStr] || [];
    return Object.assign(d, asOf);
  } finally {
    dateStatusCache[dateStr] = status;
    planCache[dateStr] = stored;
    if(swapped) daySubstitutions[dateStr] = swapped; else delete daySubstitutions[dateStr];
    clearProgressionMemo();
  }
}
// Changes what kind of day it is. `to` has any of `level` (with `kind` for a game), `off`,
// `swap` (null clears it), `noField` and `noLifts`. A new level clears those two.
// One change at a time, so a second quick tap goes by what the first one left.
let changing = Promise.resolve();
export function changeDay(dateStr, to){
  return inTurn(()=>makeChange(dateStr, to));
}
function inTurn(fn){
  const work = changing.then(fn);
  changing = work.catch(()=>{});
  return work;
}
// Says what there is instead of a gym on a day, or null for the gym after all. Only that day changes.
export const setGear = (dateStr, gear) => inTurn(async ()=>{
  const status = Object.assign({}, await loadDateStatus(dateStr)), plan = await loadDayPlan(dateStr);
  delete status.gear;
  if(GEAR.indexOf(gear) >= 0) status.gear = gear;
  await saveDateStatus(dateStr, status);
  if(!plan) return;
  await loadDayChecklist(dateStr);
  // The gym's lifts come back at their own effort, unless some were done without it.
  if(!status.gear && plan.whole && plan.lifts && !plan.rows.some(r=>r.color === 'orange' && checklistCache[dateStr].has(r.slotKey))) plan.lifts = planLifts(dateStr);
  await limitLiveDays([mondayOf(dateStr)]);
});
// Undoes that, and letting a kept workout go: the day gets back the workout it had stored, or none. `was` has what it had.
export const putBack = (dateStr, { gear, plan, locked }) => inTurn(async ()=>{
  const status = Object.assign({}, await loadDateStatus(dateStr));
  delete status.gear;
  await saveDay(dateStr, withGear(status, { gear }), daySubstitutions[dateStr] || null, plan, locked);
  await limitLiveDays([mondayOf(dateStr)]);   // a limit may have come since
});
// Whether anything but the warm-up is ticked, a check-in's stand-in too, or has a logged set. Then what a day lacks only takes work off it: planning
// it again would ask for the whole session on another day.
export async function dayBegun(dateStr){
  await loadDayPlan(dateStr);
  if(!checklistCache[dateStr]) await loadDayChecklist(dateStr);
  return isDayBegun(dateStr);
}
// The same for a day that is loaded, such as one on the screen.
export function isDayBegun(dateStr){
  const plan = planCache[dateStr];
  return Object.values(overloadLog[dateStr] || {}).some(Boolean) || (!!plan && plan.rows.some(r=>r.catKey !== 'warm_up' && r.catKey !== SESSION_WARM_UP && isHeld(dateStr, r.slotKey)));
}
// A workout that was started, locked or finished belongs to the mark and swap the day had then. The
// day's status keeps it: as `kept` while the day is off, or in `was` while it has another mark or
// swap. So a wrong tap put right brings the day back as it was. Any other day is planned again, and one
// marked off keeps its workout (`why` is 'open') only for a check-in logged later.
// What a low check-in took out of a day before it was changed is never owed later. `lowOn` is the
// workout the day had when the check-in applied, so any number of changes, or a later check-in, go by
// that one and not by what the day held in between.
const lowTook = (dateStr, low) => takenOut(dayAs(dateStr, markOf(low), null, low.kept, low.keptWeek));
const kindOf = ({ level, kind, noField, noLifts }, swap) => level + (kind || '') + (noField ? ':field' : '') + (noLifts ? ':lifts' : '') + (swap ? ':' + swap.substituteColor : '');
async function makeChange(dateStr, to){
  const status = await loadDateStatus(dateStr), wasSwap = daySubstitutions[dateStr] || null, wasMark = markOf(status), wasOff = !!status.off;
  const { off, swap } = Object.assign({ off: wasOff, swap: wasSwap }, to), set = 'level' in to ? markOf(to) : wasMark;
  const sameLevel = set.level === wasMark.level && set.kind === wasMark.kind, mark = markOf(Object.assign({}, sameLevel ? wasMark : set, to));
  const from = kindOf(wasMark, wasSwap), kind = kindOf(mark, swap), same = kind === from;
  if(same && off === wasOff) return;
  // A day begun keeps its workout, less what it can't do now.
  if(dateStr >= todayStr && !off && !wasOff && swap === wasSwap && sameLevel && await dayBegun(dateStr)){
    const next = Object.assign({}, status, mark);
    ['noField', 'noLifts'].forEach(k=>{ if(!mark[k]) delete next[k]; });
    if(!planCache[dateStr]){   // only sets were logged
      const { week, rowsByDate } = await loadWeekData(mondayOf(dateStr));
      await freezeDay(week.days.find(x=>x.dateStr === dateStr), rowsByDate[dateStr] || [], 'started');
    }
    await saveDateStatus(dateStr, next);
    return limitLiveDays([mondayOf(dateStr)]);
  }
  // Copying a schedule forward changes many days that have nothing on them yet.
  if(dateStr > addDays(todayStr, 7) && !off && !wasOff && !swap && !wasSwap && !status.was && !status.lowOn && !status.removed && !await loadDayPlan(dateStr)) return saveDateStatus(dateStr, withGear(Object.assign({}, mark, { off }), status));

  const { week } = await loadWeekData(mondayOf(dateStr)), d = week.days.find(x=>x.dateStr === dateStr);
  // A past day's plan worked out only for the screen isn't the player's history, so it isn't kept.
  // On a day off, a stored one came since, such as from another device that ticked the day offline.
  const stored = planCache[dateStr] && !planCache[dateStr].preview ? planCache[dateStr] : null;
  const now = { keptWeek: { unplaced: Object.assign({}, d.unplaced), asked: Object.assign({}, d.asked), over: Object.assign({}, d.over) },
    beside: BESIDE.map(n=>strainOn(addDays(dateStr, n), week.days)) };
  let workout = null;
  if(wasOff && status.kept){
    const { kept, keptWeek, beside, locked } = status;
    workout = Object.assign({ kept: stored || kept, keptWeek, beside }, locked ? { locked } : {});
  } else {
    const kept = stored || (dateStr >= todayStr && !d.status.isOff ? planFor(d, d.rows, 'open') : null);
    if(kept) workout = Object.assign({ kept }, now, isDayLocked(dateStr) ? { locked: true } : {});
  }
  const was = Object.assign({}, status.was);
  if(!same && workout && workout.kept.why !== 'open') was[from] = workout;
  const back = same ? workout : was[kind] || null;
  delete was[kind];

  let plan = null;
  const planned = off ? null : dayAs(dateStr, mark, swap, null);
  if(back && !off){
    const { kept } = back, unticked = kept.why === 'started' && dateStr >= todayStr && !dayStarted(dateStr);
    if((same && stored) || (kept.why !== 'open' && !unticked && fitsAgain(planned, back, week.days))) plan = kept;
  }
  // Once the day is back as it was when it was checked in low, it is whole again, with the check-in on top.
  let { lowOn } = status;
  // The same goes for a check-in still to come, on a day swapped or without a field or lifts.
  if(!lowOn && workout && !wasSwap && (isLow(d) || (!same && (swap || mark.noField || mark.noLifts)))) lowOn = Object.assign({}, wasMark, { kept: workout.kept,
    // How much of an Easy day's only lift had moved can't be worked out again once the week has changed.
    keptWeek: Object.assign({}, workout.keptWeek, !wasOff && isEasyScale(d.readinessScale.scale) ? { liftMoved: d.liftMoved || 0 } : {}) });
  if(lowOn && !off && !swap && kindOf(mark) === kindOf(markOf(lowOn))) lowOn = undefined;
  // Older versions saved only what was gone.
  const out = lowOn ? lowTook(dateStr, lowOn) : !status.lowOn && isLow(d) ? removedOn(dateStr) : null;
  const gone = off || swap ? out : stillRemoved(out, takenOut(plan ? dayAs(dateStr, mark, null, plan, back.keptWeek) : planned));
  const next = Object.assign(withGear(mark, status), { off }, off && back, lowOn && { lowOn });
  if(Object.keys(was).length) next.was = was;
  if(!swap && gone) next.removed = gone;
  await saveDay(dateStr, next, swap && Object.assign({}, swap, { removed: gone || {} }), plan, !!plan && !!back.locked);
  // Limits, or a stage gone back from, that came while it was another kind of day.
  if(plan && dateStr >= todayStr) await (STAGES.indexOf(plan.tier) > STAGES.indexOf(settings.tier) ? refreezeLiveDays(dateStr) : limitLiveDays([mondayOf(dateStr)]));
}
// The sprints and lifts on a day next to one marked off. `storedOnly` leaves out what may still move,
// and what was missed.
const BESIDE = [-1, 1], wasMissed = date => date < todayStr && (compliance[date] || {}).status === 'missed';
function strainOn(date, days, storedOnly){
  const d = days.find(x=>x.dateStr === date), plan = planCache[date];
  const counts = storedOnly || !d ? !getEffectiveStatus(date).isOff && plan && !(storedOnly && wasMissed(date)) ? plan.counts : {} : d.planned;
  return ['red', 'orange'].filter(c=>counts[c] > 0);
}
// Whether a day can have its workout back after being marked off or changed. What is finished or
// ticked is what happened, so it always can. Otherwise not if its sprints, lifts or conditioning are now stored on another day and
// both would be more than the week asks for, or if a day next to it has since got sprints or a lift.
function fitsAgain(d, { kept, beside }, days){
  const ticked = checklistCache[d.dateStr] || new Set(), logged = overloadLog[d.dateStr] || {}, kinds = ['red', 'orange', 'blue'];
  if(!planIsOpen(kept) || kept.rows.some(r=>kinds.indexOf(r.color) >= 0 && (ticked.has(r.slotKey) || logged[r.slotKey] || setLogged(d.dateStr, r.slotKey, r.exId)))) return true;
  if((kept.counts.red || kept.counts.orange) && BESIDE.some((n, i)=>strainOn(addDays(d.dateStr, n), days, true).some(c=>beside[i].indexOf(c) < 0))) return false;
  return kinds.every(c=>{
    const elsewhere = days.reduce((sum, x)=>sum + (x.dateStr !== d.dateStr && x.plan && !wasMissed(x.dateStr) ? x.counts[c] : 0), 0);
    return !kept.counts[c] || !elsewhere || kept.counts[c] + elsewhere <= d.asked[c];
  });
}
export async function snapshotRecentWeeks(){
  const mondays = [];
  [addDays(todayStr, -SNAPSHOT_WINDOW), addDays(todayStr, -7), todayStr].forEach(d=>{
    const m = mondayOf(d);
    if(mondays.indexOf(m) < 0) mondays.push(m);
  });
  for(const m of mondays){
    if(weekDates(m).some(canSnapshot)) await loadWeekData(m);
  }
}

// Marks what is ticked and counts it, for the day and for each of its parts.
export function annotateRows(d, rows){
  const checked = checklistCache[d.dateStr] || new Set();
  let done = 0;
  rows.forEach(r=>{
    r.checked = checked.has(r.slotKey);
    if(r.checked) done++;
    r.progWeek = r.color==='orange' ? getProgressionWeek(d.dateStr) : null;
    r.rpeTarget = r.progWeek ? liftTarget(d, r.ex) : null;
  });
  return { total: rows.length, done, parts: partsOf(d, rows) };
}

// Ticks exercises, or takes ticks back. The first tick stores the day.
export async function tickRows(d, rows, picked, on){
  await freezeDay(d, rows, 'started');
  await saveTicks(d.dateStr, Object.fromEntries(picked.map(r=>[r.slotKey, on ? r.ex.id : null])));
  // Taking a tick back brings in the stand-in while a limit or the player's stage rules the exercise
  // out, and the original once none does. The day has to hold it.
  const { gear, noField } = lacksOn(d.dateStr);
  if(!on || limitsActive() || !hasGym() || gear || noField || (planCache[d.dateStr] || {}).whole) await limitLiveDays([mondayOf(d.dateStr)]);
}

const DAYS_LOCKED_AHEAD = 28;
// The Mondays of the weeks with a started or locked day from today on.
async function liveMondays(){
  for(let i = 0; i < DAYS_LOCKED_AHEAD; i++) await loadDayPlan(addDays(todayStr, i));
  return Object.keys(planCache).filter(ds=> ds >= todayStr && planCache[ds]).map(mondayOf)
    .filter((m, i, arr)=> arr.indexOf(m) === i).sort();
}
// Started and locked days from today on take changed injury limits into their stored plan
// (exercises swapped within their category, dropped, or brought back), so once such a day is
// over it keeps what you could actually do. Each time they are worked out from the day's whole
// plan. A stand-in already ticked or logged stays.
export async function limitLiveDays(mondays){
  for(const m of mondays || await liveMondays()){
    await loadWeekData(m);
    const live = weekDates(m).filter(ds=>ds >= todayStr && planCache[ds]), was = {}, whole = {};
    live.forEach(ds=>{
      const plan = planCache[ds], swaps = overridesCache[ds] || {};
      was[ds] = JSON.stringify(plan);
      whole[ds] = plan.whole || plan.rows;
      const stays = r => isHeld(ds, r.slotKey) || setLogged(ds, r.slotKey, r.exId) || (swaps[r.slotKey] && setLogged(ds, r.slotKey, swaps[r.slotKey]));
      plan.rows = whole[ds].map(w=>{
        const now = plan.rows.find(r=>(r.from || r.slotKey) === w.slotKey), same = now && now.slotKey === w.slotKey && now.exId === w.exId;
        return same ? w : now && stays(now) ? Object.assign({}, now, { from: w.slotKey }) : Object.assign({}, w, { back:true });
      });
    });
    const { week } = await loadWeekData(m);
    for(const d of week.days.filter(x=>live.indexOf(x.dateStr) >= 0 && x.plan)){
      const plan = d.plan;
      plan.rows = storedRows(d.fullRows);
      if(d.newLifts) plan.lifts = d.lifts;
      plan.whole = d.newLifts ? withLiftsOf(whole[d.dateStr], plan.rows) : whole[d.dateStr];
      if(JSON.stringify(plan.whole) === JSON.stringify(plan.rows)) delete plan.whole;
      if(JSON.stringify(plan) !== was[d.dateStr]) await savePlan(d.dateStr);
    }
  }
}
// The same days take a stage, or the first lifts, that you have gone back to. Their whole plan goes, because
// undoing a limit must not bring the harder work back. `only` is the one day to do it for.
export async function refreezeLiveDays(only){
  for(const m of only ? [mondayOf(only)] : await liveMondays()){
    const data = await loadWeekData(m);
    for(const d of data.week.days){
      const plan = planCache[d.dateStr];
      if(!plan || d.dateStr < todayStr || (only && d.dateStr !== only)) continue;
      planCache[d.dateStr] = null;   // freezeDay only writes a day that is not already frozen
      await freezeDay(d, data.rowsByDate[d.dateStr] || [], plan.why);
      if(!plan.did || !planCache[d.dateStr]) continue;
      planCache[d.dateStr].did = plan.did;
      await savePlan(d.dateStr);
    }
  }
}
