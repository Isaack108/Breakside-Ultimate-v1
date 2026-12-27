// Builds the week: how many units of each kind of work, and on which days.
import { findExercise, SEASON_PHASES, TRAINABLE } from '../data.js';
import { addDays, dayOfWeekName, daysBetween, mondayOf } from '../util.js';
import {
  checklistCache, daySubstitutions, DEFAULT_READINESS, events,
  planCache, planIsOpen, readinessCache, removedOn, settings, todayStr
} from '../storage/state.js';
import { canPlanJumps, JUMP_DAYS, jumpDoseFor, openStepsOn, tickedJumps } from './build.js';
import { isDeloadWeek } from './deload.js';
import { dayClass, getEffectiveStatus, isMainEvent, sessionOn, sessionSet, taperLength, taperOn } from './calendar.js';
import { goalLimits } from './goals.js';
import { accelerationsFit, isDayAfterHard, isHardDay, isNearHardDay, isTicked, liftsTicked, speedLostToHardDay } from './hard-days.js';
import { hasLanding, landingDaysPerWeek, landingDrills, landsSmall } from './landing.js';
import { lacksOn, onDay } from './equipment.js';
import { liftCount, liftsTooHard, onBarbells, planLifts, stepForStored } from './lifting.js';
import { catsForPlan, exerciseBlocked, isAdvanced } from './limits.js';
import { COPENHAGEN, HAMSTRING_CAT, NORDIC, nordicSetsFor } from './practice.js';
import { getProgressionWeek } from './progression.js';
import {
  BUILD_UPS, changesDay, getReadinessScale, hasSoreSpot, hasUpperSpot, isEasyScale, isTrimmed, lowerBand, lowWeeksBefore, settledScale, SPEED_DAYS_LOST, speedDaysLost,
  speedDaysLostBefore
} from './readiness.js';
import { canRepeat, canSprintTired, firstTooClose, hasRepeats, repeatsBeside, tickedRepeats } from './repeat-sprints.js';
import { activeSeasonPhase, isPostDay } from './season.js';
import { canSnapshot, missedLoadMultiplier, prehabWeeksBefore, progressBefore, scoreOn } from './scoring.js';
import { flyingFor, halveFlying, isFlying, sharpFlying, sprintsLately } from './speed.js';
import { clearForHalf, cutShort, halfCategories, halfUnits, otherHalf, readyToSplit, weekCanSplit } from './speed-split.js';
import { hasTopUp, isSharp, LAST_LIFT_DAY, SHARP_ONLY_DAYS, SHARP_RUN, sharpComing, sharpDay, sharpFirst, TAPER_SHARE, TOP_UP, topUpDays } from './taper.js';
import { ARM_CARE, HARD_THROW_GAP, isHardThrow, nearTournament, plansHardThrows, throwFits, THROWING_CAT, throwStepFor, tickedHardThrows } from './throwing.js';
import { assumeDone, checksOn, firstRuns, isExplained, isJustBack, returnOn, standings } from './time-away.js';

// ---------- session-building engine ----------
// Blue's categories are NOT complementary — RSA, aerobic tempo and
// game-specific work train competing energy systems, so a Blue session caps at
// 2 categories instead of pulling every one the way Orange/Red/Recovery do.
const SESSION_CATEGORY_CAP = { orange: 99, red: 99, blue: 2, green: 99, skill: 3 };
// Conditioning sessions by season phase. The week's first Blue day takes the
// first template, the second the next, and so on. Each session holds at most
// one hard interval drill, paired with an easy aerobic piece, so the week mixes
// energy systems instead of stacking sprint work. Off-season builds the
// aerobic base; pre-season adds small-sided games; in-season, practices already
// supply those.
const BLUE_TEMPLATES = {
  offseason: [['aerobic_base'], ['game_specific', 'tempo'], ['alt_modality', 'tempo']],
  preseason: [['game_specific', 'tempo'], ['game_specific'], ['alt_modality', 'tempo']],
  inseason:  [['tempo'], ['alt_modality']],
  postseason: [['aerobic_base']]
};
// Light's one session: easy running or riding, and small-sided games.
const EASY_TEMPLATES = [['aerobic_base'], ['game_specific']];
// On the one day a week that has repeat sprints (see placeRepeats).
const REPEATS_TEMPLATE = ['rsa', 'tempo'], REPEATS_UNITS = 2;
// The conditioning for the nth session. In-season, Advanced has intervals as long as its points
// in place of the bike, on days clear enough for sprints.
export function blueTemplate(d, n){
  if(d.repeats) return REPEATS_TEMPLATE;
  if(d.easyBlue && d.phase !== 'postseason') return EASY_TEMPLATES[n % EASY_TEMPLATES.length];
  const byPhase = BLUE_TEMPLATES[d.phase] || BLUE_TEMPLATES.offseason, session = byPhase[n % byPhase.length];
  return d.phase === 'inseason' && isAdvanced() && d.sprintsFit ? session.map(k=>k === 'alt_modality' ? 'game_sim_rsa' : k) : session;
}
// Skill sessions always lead with throwing; the other blocks rotate through
// the week so footwork, contested-disc work and disc-in-hand conditioning all
// get turns. Before, disc-in-hand conditioning could never appear.
export const SKILL_ROTATION = [['footwork_cutting', 'contested_disc'], ['contested_disc', 'disc_conditioning'], ['footwork_cutting', 'disc_conditioning']];

export function buildQueue(n, categories, colorKey){
  const cap = Math.min(categories.length, SESSION_CATEGORY_CAP[colorKey] || 99);
  const total = cap;
  if(n<=0 || !total) return [];
  if(n===1) return [categories[0]];
  if(n===2) return categories.slice(0, Math.min(3, total));
  const queue = categories.slice(0, total);
  let extra = n - queue.length;
  let i = 0;
  while(extra > 0){ queue.push(categories[i % total]); i++; extra--; }
  return queue;
}
// Speed's part of a day. A half has all of its own exercises, however few units it is.
export const speedQueue = (d, categories) => d.speedPart ? halfCategories(d, categories) : buildQueue(d.counts.red, categories, 'red');
export function withOccurrence(queue){
  const seen = {};
  return queue.map(cat=>{
    seen[cat.key] = (seen[cat.key]||0) + 1;
    return { cat, occurrence: seen[cat.key]-1 };
  });
}
export function pickExercise(cat, usageIndex, seed){
  const list = cat.list;
  const idx = ((seed || 0) + usageIndex) % list.length;
  return list[idx];
}
export function tierLabel(n){
  if(n<=0) return '';
  if(n===1) return 'Touch';
  if(n===2) return 'Moderate';
  if(n===3) return 'Full Session';
  return 'Full Session+';
}
export function getExerciseOrderForSession(color, categories){
  if(color === 'red'){
    const order = ['acceleration', 'contrast_reactive', 'top_speed', 'deceleration', 'multidirectional_cod'];
    return categories.map(c=>c.key).sort((a,b)=> order.indexOf(a) - order.indexOf(b));
  }
  if(color === 'blue'){
    const order = ['rsa', 'game_sim_rsa', 'shuttle_conditioning', 'alt_modality', 'game_specific', 'tempo', 'aerobic_base'];
    return categories.map(c=>c.key).sort((a,b)=> order.indexOf(a) - order.indexOf(b));
  }
  if(color === 'skill'){
    // Technical, highest-precision work first while the CNS is fresh; the
    // fatiguing disc-conditioning block goes last.
    const order = ['throwing_power', 'footwork_cutting', 'contested_disc', 'disc_conditioning'];
    return categories.map(c=>c.key).sort((a,b)=> order.indexOf(a) - order.indexOf(b));
  }
  return categories.map(c=>c.key);
}
// Stops and planned cuts, which can be all that a limit leaves of a speed day. They are
// not max-effort work (in Foundation they are done at moderate speed).
export const isStopOrCut = catKey => catKey === 'deceleration' || catKey === 'multidirectional_cod';
export function getOrderNote(color, catKey, orderIndex){
  if(color === 'red' && orderIndex === 0 && isStopOrCut(catKey)) return 'Do first (while fresh)';
  if(color === 'red' && orderIndex === 0) return 'Do first (the fastest work, while fresh)';
  if(color === 'red' && orderIndex === 1) return 'Do second (while fresh)';
  if(color === 'blue' && orderIndex === 0) return 'Do first (peak power)';
  if(color === 'blue' && orderIndex === 1) return 'Do second (while fresh)';
  if(color === 'skill' && orderIndex === 0) return 'Do first (technical quality)';
  if(color === 'skill' && catKey === 'disc_conditioning') return 'Do last (fatiguing)';
  return null;
}

// One exercise on a day, as the screens and the stored plan know it.
export const makeRow = (color, cat, exercise, baseEx, slotKey, occurrence, orderRank, orderIndex) => ({
  ex: exercise, baseExId: baseEx.id, color, slotKey, catLabel: cat ? cat.label : '', catKey: cat ? cat.key : '',
  advanced: !!((cat && cat.tier === 'advanced') || exercise.tier === 'advanced'),
  orderRank, orderIndex, orderNote: orderIndex ? getOrderNote(color, cat ? cat.key : '', orderIndex - 1) : null,
  occurrence
});

// ---------- dynamic weekly generator ----------
// Reads the displayed week's game/practice/event intensities and builds the rest
// of the week around them. Buffering checks look at the *actual* calendar day
// before/after each date — including across the displayed week's boundaries —
// so a Sunday game correctly protects the following Monday's lift.
const LOAD_WEIGHT = { green:1, blue:1, orange:1, red:1, skill:0.5 };
const MAX_DAILY_UNITS = 7;
// One lifting or max-speed session tops out around five blocks and one
// conditioning session around three; past that, quality drops.
const ORANGE_SESSION_MAX = 5;
const RED_SESSION_MAX = 5;
const BLUE_SESSION_MAX = 3;
const BLUE_DAYS_MAX = 2;
const REENTRY_SESSION_MAX = 3;
const REENTRY_DAY_LOAD = 4;
// Placement costs used when choosing the week's rest, sprint and lifting days.
// Distance from hard sessions (games and hard practices) comes first: lifting
// the day before one costs more than the day after, and lifting on the same
// day, after the session, is the last resort. A lift or speed session below
// the week's minimum costs more than any single awkward placement, so a
// crowded week keeps its strength and speed work instead of dropping it:
// before, two hard practices and a game a week left no lift at all, all season.
const PLACE_PENALTY = {
  unplacedUnit: 3,          // volume that does not fit is trimmed, not crammed
  missedLift: 20,           // per lift below the week's minimum
  missedSpeed: 14,
  missedShortLift: 13,      // Light's second lift, which comes after the speed day
  shortLiftLeft: 3,         // the same once the first is done: with its 2 units, as much as a full one
  singleLiftDay: 3,         // lifting twice a week beats one long session
  backToBackLift: 6,
  liftDayBeforeSprint: 6,   // sprinting on legs sore from yesterday's lift
  liftDayAfterSprint: 3,
  busyDayBeforeHalf: 4,     // a short speed day is best after the rest day
  sandwich: 4,              // lift / sprint / lift
  sprintWithLift: 2,        // one long high day: sprint first, then lift
  liftBeforeHard: 10,       // heavy legs at tomorrow's game or practice
  liftAfterHard: 3,
  liftBetweenHard: 6,       // on top of both, for a day with a hard session either side
  liftOnHardDay: 12,        // after practice, only when nothing else fits
  noLastLift: 6,            // no lift 5-7 days before a main event, when a day is free for it
  sprintAfterHard: 5,
  sprintOnPickupDay: 7,     // the pickup is already running; sprints go elsewhere when they can
  restOnCleanDay: 3,        // a day clear of hard sessions is a good training day
  restAfterHard: 1,
  restBeforeHard: 0.5
};
// The squeezed placements above are kept short.
const SHARED_DAY_RED_MAX = 2;     // speed and a lift on the same day
const SHARED_DAY_ORANGE_MAX = 2;
const HARD_DAY_ORANGE_MAX = 2;    // a lift after a game or practice
const AFTER_HARD_RED_MAX = 1;     // accelerations only, the day after one
const ONE_LIFT_ORANGE_MAX = 3;    // one session: a main event's last week, or an in-season week with a tournament
const TOURNAMENT_NEAR = 3;        // days before a tournament that count as its week
const PICKUP_RED_MAX = 2;         // before a pickup, which is running too
// The week's minimum number of lifts: two while building, one in-season,
// since one heavy session a week is enough to hold strength.
const MIN_LIFTS = { offseason: 2, preseason: 2, inseason: 1, postseason: 1 };
// All that the easy weeks after a season hold: one light lift with a squat, a hinge, a push and a
// pull, and up to two easy aerobic sessions.
const POST_LIFTS = 2, POST_AEROBIC = 2;
// Up to two days marked off a week are ordinary rest, not a recovery week.
const PLANNED_REST_ALLOWANCE = 2;
// Weekly prehab. The hamstring/groin block is a Nordic plus a Copenhagen, the
// ankle block a balance reach plus calf raises. They are placed by the week,
// not by the day, so the dose is steady and never lands right before a hard
// session. In-season, one Nordic session is enough in a week with this many
// Medium-or-harder practices, games or tournament days.
const PREHAB_PER_WEEK = {
  hamstring: { offseason: 2, preseason: 2, inseason: 2, postseason: 1 },
  ankle:     { offseason: 2, preseason: 2, inseason: 2, postseason: 2 },
  arm:       { offseason: 2, preseason: 2, inseason: 2, postseason: 2 }
};
const BUSY_WEEK_SESSIONS = 2;
// Days a tournament needs clear of Nordics, and between one Nordic session and the next.
const FREE_DAY = 8;          // Nordics on a day a goal leaves free, only if a day in use won't do
const BEFORE_REPEATS = 20;   // a Nordic session the day before repeat sprints, only if no other day will do
const NORDICS_BEFORE_EVENT = 2, LIFTS_BEFORE_EVENT = 2, PREHAB_GAP = 2;
// A prehab block is only added to a day with room for it, so a lift day does
// not end up at a dozen exercises. A pickup day's budget is lower because the
// pickup itself comes on top.
// Arm care is three short exercises, so it may go a little over.
const LEAST_LANDING_DAYS = 2;
const DAY_EXERCISE_BUDGET = { normal: 10, pickup: 8 }, ARM_CARE_OVER = 2, LONG_DAY = 7, LANDING_DRILLS = 4;

export function computeCustomWeek(dates){
  const { adherentWeeks: weeks, sprintWeeks, landingWeeks } = progressBefore(dates[0]), prehabWeeks = prehabWeeksBefore(dates[0]);
  const prehabSets = done => nordicSetsFor(Math.min(weeks, done));
  const info = dates.map((dateStr, idx)=>{
    const status = getEffectiveStatus(dateStr);
    const cls = dayClass(status);
    const readiness = readinessCache[dateStr] || DEFAULT_READINESS;
    const band = getReadinessScale(readiness), kept = planCache[dateStr];
    const readinessScale = !status.isOff && kept && kept.scale !== undefined ? settledScale(kept, band) : band;
    const comp = scoreOn(dateStr);
    return { dateStr, day: dayOfWeekName(dateStr), idx, status, cls,
      counts:{green:0, blue:0, orange:0, red:0, skill:0}, readiness, readinessScale, comp, prehab: [], landing: false,
      session: status.isOff ? null : sessionOn(dateStr), weeks, sprintWeeks, landingWeeks,
      nordicSets: prehabSets(prehabWeeks.nordic), groinSets: prehabSets(prehabWeeks.copenhagen) };
  });

  info.forEach(d=>{
    if(d.cls==='blocked') d.counts.green = d.status.meta.green || 0;
    if(d.cls==='semi') d.counts.green = 1;
  });

  const openDays = info.filter(d=>d.cls==='open');
  const activeInfo = info.filter(d=>d.cls!=='off');
  const totalGameLoad = activeInfo.reduce((s,d)=>s+d.status.level,0);
  const highIntensityCount = activeInfo.filter(d=>d.status.level>=4).length;

  // Recovery-week detection. Missed sessions earn partial credit toward the
  // same signal days off feed: a week where half the prescribed work silently
  // did not happen is a de-facto lighter week, and pretending otherwise is how
  // the next week gets built on a false baseline. Up to two days marked off
  // are ordinary rest and do not count; before, marking three rest days off
  // (as the README suggests) made every week a "recovery week".
  const totalDays = info.length;
  const offDayCount = info.filter(d=>d.status.isOff).length;
  const missedDays = info.filter(d=>d.comp && d.comp.status === 'missed');
  const effectiveOffRatio = (Math.max(0, offDayCount - PLANNED_REST_ALLOWANCE) + 0.5 * missedDays.length) / totalDays;

  let redMultiplier = 1.0, blueMultiplier = 1.0, orangeMultiplier = 1.0, skillMultiplier = 1.0;
  if(effectiveOffRatio > 0.6){
    redMultiplier = 0.5; blueMultiplier = 0.5; orangeMultiplier = 0.7; skillMultiplier = 0.75;
  } else if(effectiveOffRatio > 0.4){
    redMultiplier = 0.75; blueMultiplier = 0.75; orangeMultiplier = 0.85; skillMultiplier = 0.9;
  }

  // Season phase and the rolling missed-session nudge fold into the same target math.
  const phase = activeSeasonPhase(dates[0]), post = phase === 'postseason';
  const seasonMult = SEASON_PHASES[phase].mult;
  const progWeek = getProgressionWeek(dates[0]);
  const steps = openStepsOn(dates);
  const lifts = planLifts(dates[0]);
  info.forEach((d, i)=>{ d.phase = phase; d.openSteps = steps[i]; Object.assign(d, lacksOn(d.dateStr)); d.lifts = d.gear ? onDay(d.dateStr, ()=>planLifts(dates[0])) : lifts; d.gymLifts = lifts; d.taper = post ? null : taperOn(d.dateStr); d.taperShare = d.taper ? TAPER_SHARE : 1;
    // The sharpening sprints are only for someone who has been sprinting.
    d.canSharpen = !post && !d.noField && !exerciseBlocked(findExercise(SHARP_RUN)) && sprintsLately(d.dateStr);
    // Nordics and Copenhagens never start, or gain a set, in a long taper.
    const tapersFor = post ? null : d.taper ? d.taper.event : d.status.source === 'taper' && isMainEvent(d.status.event) ? d.status.event : null;
    if(tapersFor){
      const before = prehabWeeksBefore(mondayOf(addDays(tapersFor.start, -taperLength(tapersFor))));
      d.nordicSets = Math.min(d.nordicSets, prehabSets(before.nordic)); d.groinSets = Math.min(d.groinSets, prehabSets(before.copenhagen));
      d.newPrehab = [before.nordic ? null : NORDIC, before.copenhagen ? null : COPENHAGEN].filter(Boolean);
    }
  });
  const taperWeek = info.some(d=>d.taper);
  // A deload is planned at full size, and then each exercise has about half its sets (see setShare in
  // taper.js). Nothing else shrinks it, so no exercise goes.
  const deload = isDeloadWeek(dates[0]);
  info.forEach(d=>{ d.deload = deload; });
  // What the player's training goal leaves out, or null.
  const goal = goalLimits(dates[0], phase === 'inseason');
  if(goal) info.forEach(d=>{ d.goal = goal.step; d.easyBlue = d.easyThrows = goal.easy; });
  const missedInfo = missedLoadMultiplier(dates[0]);
  if(deload) redMultiplier = blueMultiplier = orangeMultiplier = skillMultiplier = missedInfo.mult = 1;
  // Someone whose check-ins are low half the time gets half the extra conditioning.
  const lowWeeks = lowWeeksBefore(dates[0]);
  info.forEach(d=>{ d.prev = adjacentStatus(d.dateStr, -1); d.next = adjacentStatus(d.dateStr, 1); d.liftsClosed = !canLift(d); });
  // In-season, a second barbell session is only for weeks without a tournament day or one of the
  // days right before one, however short its taper is.
  const oneLift = (!!goal && goal.lifts === 1) || phase === 'inseason' && onBarbells(lifts) && events.some(ev=>ev.start <= addDays(dates[6], TOURNAMENT_NEAR) && ev.end >= dates[0]);

  // How much the week asks for of each kind, once `missedMult` has taken its share for missed sessions.
  // `capped` is off only to work out `over`, below.
  function weekTargets(missedMult, capped = true){
    const baseRed = highIntensityCount>=2 ? 3 : (highIntensityCount===1 ? 4 : 5);
    const baseOrange = 6;
    // Three-plus competitive games is already a big repeated-sprint week; extra
    // conditioning on top only adds fatigue.
    const baseBlue = totalGameLoad>=10 ? 1 : totalGameLoad>=7 ? 2 : (totalGameLoad>=4 ? 4 : 6);
    const baseSkill = 4;

    // The season can't ask for more than a week holds, or that extra would take the cuts instead.
    const applyAll = (base, key, mult, floor, most) => Math.max(floor, Math.round(Math.min(capped && most || 99, base * (seasonMult[key] || 1)) * mult * missedMult));
    let redTarget = applyAll(baseRed, 'red', redMultiplier, 1, RED_SESSION_MAX);
    let orangeTarget = applyAll(baseOrange, 'orange', orangeMultiplier, 2);
    let blueTarget = applyAll(baseBlue, 'blue', blueMultiplier, 1, BLUE_SESSION_MAX * BLUE_DAYS_MAX);
    let skillTarget = applyAll(baseSkill, 'skill', skillMultiplier, 1);
    if(post){ redTarget = skillTarget = 0; orangeTarget = POST_LIFTS; blueTarget = Math.min(POST_AEROBIC, baseBlue); }
    // A pillar your injury limits leave empty (every exercise in it skipped)
    // gets no target, so the week is not planned around a session with nothing in it.
    if(!catsForPlan('red').length) redTarget = 0;
    if(!catsForPlan('orange', undefined, lifts).length) orangeTarget = 0;
    if(!catsForPlan('blue').length) blueTarget = 0;
    if(!catsForPlan('skill').length) skillTarget = 0;
    if(lowWeeks && blueTarget && !deload) blueTarget = Math.max(1, Math.round(blueTarget / 2));

    // A week with a long taper's early days is planned smaller, so what the taper leaves out isn't
    // called trimmed: no conditioning, short throwing, and one lift at most once lifts are about to stop.
    if(taperWeek){
      const trains = d => d.cls === 'open' || d.cls === 'semi', normal = info.filter(d=>!d.taper && d.status.source === 'manual').length;
      const lifting = info.some(d=>trains(d) && canLift(d));
      if(!lifting) orangeTarget = 0;
      else if(info.some(d=>d.taper && d.taper.daysOut < LAST_LIFT_DAY)) orangeTarget = Math.min(orangeTarget, ONE_LIFT_ORANGE_MAX);
      if(!info.some(d=>trains(d) && canSprint(d))) redTarget = 0;
      blueTarget = Math.round(blueTarget * normal / 7);
      skillTarget = Math.round(skillTarget * (normal + info.filter(d=>d.taper).length * TAPER_SHARE) / 7);
    }
    if(oneLift) orangeTarget = Math.min(orangeTarget, ONE_LIFT_ORANGE_MAX);
    // The goal comes last, as the most a week holds, so that it never adds to another cut.
    if(goal){
      orangeTarget = Math.min(orangeTarget, goal.liftUnits);
      blueTarget = info.filter(d=>sessionSet(d.dateStr)).length >= goal.busy ? 0 : Math.min(blueTarget, goal.blueUnits);
      skillTarget = Math.min(skillTarget, goal.skillUnits);
    }
    return { redTarget, orangeTarget, blueTarget, skillTarget };
  }
  const targetsRequested = weekTargets(missedInfo.mult), withoutCut = weekTargets(1);
  // The units that missed sessions took off. Often none, because small cuts round away.
  missedInfo.cut = Object.keys(withoutCut).reduce((sum, k)=>sum + withoutCut[k] - targetsRequested[k], 0);
  let { redTarget, orangeTarget, blueTarget, skillTarget } = targetsRequested;
  // Without the cap, pre-season asks for a unit more of each. The first low check-in of a week to
  // take some out saves that unit too, as before the cap, so an older version doesn't plan it again.
  const uncapped = weekTargets(missedInfo.mult, false), over = { orange: 0, skill: 0, red: uncapped.redTarget - redTarget, blue: uncapped.blueTarget - blueTarget };

  // Frozen days (past, started or locked) keep their stored prescription and
  // exact exercises. Their units come off the week's targets, so the rest of the
  // week is built around what is already fixed. Substituted days swap color.
  const substitutedDaysList = [], removals = [];
  info.forEach(d=>{
    const subst = daySubstitutions[d.dateStr];
    const plan = d.status.isOff ? null : planCache[d.dateStr];
    if(plan){
      const p = plan.counts;
      d.counts = { orange:p.orange||0, red:p.red||0, blue:p.blue||0, skill:p.skill||0, green:p.green||0 };
      d.fixed = true;
      d.speedPart = plan.speedPart || 0;
      // A finished day is a taper day only if it was one then.
      if(!planIsOpen(plan)){ d.taperShare = plan.taper || 1; if(!plan.taper) d.taper = null; d.deload = !!plan.deload; }
      d.plan = plan; d.newLifts = onDay(d.dateStr, ()=>liftsTooHard(plan, d.dateStr)); if(!d.newLifts) d.lifts = onDay(d.dateStr, ()=>stepForStored(plan, d.dateStr)); d.prehab = (plan.prehab || []).slice(); d.landing = hasLanding(plan); d.jumps = plan.jumps || null; d.isRest = !!plan.rest; d.free = !!plan.free;
      d.session = plan.session || null; d.nordicSets = plan.nordicSets || 0; d.groinSets = plan.groinSets || d.nordicSets; d.nordicShort = !!plan.nordicShort; d.landingSmall = !!plan.landingSmall;
      // Plans saved before `weeks` was kept go by the weeks trained as they stand now.
      if(plan.weeks !== undefined){
        d.weeks = plan.weeks;
        ['sprintWeeks', 'landingWeeks'].forEach(k=>{ d[k] = plan[k] === undefined ? plan.weeks : plan[k]; });
      }
      d.speedGone = speedLostToHardDay(d);
      if(!d.speedGone) redTarget = Math.max(0, redTarget - d.counts.red);
      d.liftsGone = d.liftsClosed && planIsOpen(plan) && !liftsTicked(d);
      if(!d.liftsGone) orangeTarget = Math.max(0, orangeTarget - d.counts.orange);
      blueTarget = Math.max(0, blueTarget - d.counts.blue);
      skillTarget = Math.max(0, skillTarget - d.counts.skill);
    } else if(subst){
      // The substituted day is excluded from the allocation pools below, but the
      // week's target is deliberately NOT reduced: swapping a day away because
      // you have no gym is a reason to lift somewhere else that week, not a
      // reason to lose the session. If no safe day exists the units surface as
      // unplaced in the warning banner instead of disappearing silently.
      substitutedDaysList.push({dateStr: d.dateStr, subst});
      // A lift swapped in is one of the week's lifts, so the others are placed around it.
      if(subst.substituteColor === 'orange' && !d.status.isOff){
        d.liftSwapped = true;
        d.counts.orange = subst.substituteUnits || 3;
        orangeTarget = Math.max(0, orangeTarget - d.counts.orange);
      }
    }
    // What a low check-in had already taken out of a day before it was swapped, marked off or
    // given another level is not owed, though.
    const removed = removedOn(d.dateStr);
    if(removed && (changesDay(d) || removed.back)) removals.push(removed);
  });
  // Takes what low check-ins removed off what is still to be placed. If the week asks for more now
  // than it did then, that isn't owed either.
  function lessRemoved(color, left){
    const all = removals.filter(x=>x[color]);
    if(!all.length) return left;
    const now = asked[color];
    asked[color] = Math.min(now, ...all.map(x=>x.asked ? x.asked[color] : now));
    // Older versions didn't write down which one has the extra unit, but only the first of a week does.
    const extra = all.reduce((sum, x)=>sum + (x.over ? x.over[color] : 0), 0) + (all.some(x=>!x.over) ? over[color] : 0);
    over[color] = 0;
    return Math.max(0, left - (now - asked[color]) - all.reduce((sum, x)=>sum + x[color], 0) + extra);
  }
  const asked = { red: targetsRequested.redTarget, orange: targetsRequested.orangeTarget, blue: targetsRequested.blueTarget, skill: targetsRequested.skillTarget };
  redTarget = lessRemoved('red', redTarget);
  orangeTarget = lessRemoved('orange', orangeTarget);
  blueTarget = lessRemoved('blue', blueTarget);
  skillTarget = lessRemoved('skill', skillTarget);

  // The halves of a split speed day that are already done, started, locked or cut short by a low
  // check-in. Only the other half is still to be placed, and only while the week allows two. What
  // a low check-in cut short stays on its own day, a whole speed day too.
  const canSplit = weekCanSplit(info, { units: targetsRequested.redTarget, phase, smaller: !!goal || deload || lowWeeks > 0 || redMultiplier < 1 });
  // Low, marked off or changed, or started with no speed left on it: the day's speed is used up.
  const lowSpeed = info.filter(d=>!(d.fixed && d.counts.red > 0) && cutShort(d) !== undefined).map(d=>({ d, part: cutShort(d), here: !d.fixed && !d.status.isOff && !daySubstitutions[d.dateStr] }));
  const lowWhole = (lowSpeed.find(x=>x.here && !x.part) || { d: null }).d, lowHalves = lowSpeed.filter(x=>x.here && x.part);
  const speedFixed = info.filter(d=>d.fixed && d.counts.red > 0 && !d.speedGone);
  const started = speedFixed.some(d=>!d.speedPart) ? [] : speedFixed.map(d=>({ d, part: d.speedPart })).concat(lowSpeed.filter(x=>x.part));
  const halvesLeft = !started.length ? 0 : lowHalves.length + (canSplit && started.every(x=>x.part === started[0].part) ? 1 : 0);
  if(started.length) redTarget = lowHalves.concat(halvesLeft > lowHalves.length ? { part: otherHalf(started[0].part) } : []).reduce((s, x)=>s + halfUnits(targetsRequested.redTarget, x.part), 0);
  else if(lowSpeed.some(x=>x.here ? !canSprint(x.d) : redTarget === targetsRequested.redTarget)) redTarget = 0;

  // Whether a lift swapped in here could be one of the week's lifts: those done, started or kept leave
  // one to place, and none of them is next door. One that was missed doesn't close the week.
  const liftSet = d => d.counts.orange > 0 && (d.liftSwapped || (d.fixed && !d.liftsGone && (d.dateStr >= todayStr || liftsTicked(d))));
  const nextWeeks = date => info.some(d=>d.dateStr === date) ? false : ((planCache[date] || {}).counts || {}).orange > 0;
  info.forEach(d=>{
    const others = info.filter(x=>x !== d && liftSet(x));
    d.liftFits = others.length < (oneLift || targetsRequested.orangeTarget < 4 ? 1 : 2) && targetsRequested.orangeTarget > 0 &&
      ![-1, 1].some(n=>others.some(x=>x.idx === d.idx + n) || nextWeeks(addDays(d.dateStr, n)));
  });
  if(oneLift && info.some(liftSet)) orangeTarget = 0;

  const unplaced = {orange:0, red:0, blue:0, skill:0};
  const totalLoad = d => Object.keys(d.counts).reduce((s,k)=> s + d.counts[k] * (LOAD_WEIGHT[k]||1), 0);

  function adjacentStatus(dateStr, offset){
    const neighborDate = addDays(dateStr, offset);
    const idx = info.findIndex(d=>d.dateStr===neighborDate);
    const st = idx >= 0 ? info[idx].status : getEffectiveStatus(neighborDate);
    return { meta: st.meta, isOff: st.isOff, source: st.source };
  }
  function hard(status){ return isHardDay(status); }
  function isEventWindow(s){ return s.source === 'event' || s.source === 'taper' || s.source === 'recovery'; }
  // A game or hard practice you entered yourself, as opposed to a tournament window.
  function isSessionDay(d){ return d.cls === 'blocked' && d.status.source === 'manual'; }
  const isLeagueGame = d => d.session === 'game' && d.status.source !== 'event';   // one the player set
  const isFixed = d => !!d.fixed || !!daySubstitutions[d.dateStr];
  // In the week that holds today, a past day the app can never score (from
  // before you started using it) is history, not a place to put new work.
  // Past days inside the scoring window keep being planned as part of the
  // week, then freeze, so a day you did not open the app for still has its
  // workout to tick late.
  const weekHasToday = dates.indexOf(todayStr) >= 0;
  const unavailable = d => isFixed(d) || (weekHasToday && d.dateStr < todayStr && !canSnapshot(d.dateStr));

  // A competitive game is itself a hard repeated-sprint session, so no extra
  // conditioning the day before (that day is for staying fresh). The day after
  // can take conditioning only as easy aerobic work (buildWeekRows makes it
  // Zone 2), which helps recovery and builds the base for late points.
  function blueClearOfGames(d){ return !hard(d.next); }
  // First training day after two or more days off: a normal session, not a
  // maximal one, while the body re-adapts.
  function isReentryDay(d){
    return adjacentStatus(d.dateStr, -1).isOff && adjacentStatus(d.dateStr, -2).isOff;
  }
  const dayLoadCap = d => isReentryDay(d) ? REENTRY_DAY_LOAD : MAX_DAILY_UNITS;
  const hasOn = (offset, d, color) => { const n = info[d.idx + offset]; return !!n && n.counts[color] > 0; };
  // Advanced tier runs a second allocation ruleset: dedicated single-quality
  // days rather than blended sessions. Conditioning and skill stop sharing a
  // day with max-CNS or heavy strength work when there is any alternative.
  function isSafeForBlue(d){
    if(!isAdvanced()) return true;
    return d.counts.red === 0 && d.counts.orange === 0;
  }
  // On a day with a full lift or speed session (or both), extra conditioning
  // or skill is kept to a one-block touch so the day stays one session long.
  const heavyDay = d => d.counts.orange >= 3 || d.counts.red >= 3 || !!d.speedPart || (d.counts.orange > 0 && d.counts.red > 0);
  function isSafeForSkill(d){
    // Throwing is low-CNS and belongs near game days; layout/contested work is
    // the part that needs a buffer, which the taper note calls out.
    if(isAdvanced()) return d.counts.red === 0;
    return true;
  }
  function neighborConflictCount(d, colorKey){
    const prev = info[d.idx-1], next = info[d.idx+1];
    let c = 0;
    if(prev && prev.counts[colorKey]>0) c++;
    if(next && next.counts[colorKey]>0) c++;
    return c;
  }
  function allocateBlocks(target, colorKey, safeFn, pool, opts){
    opts = opts || {};
    const maxDaySplit = opts.maxDaySplit || 2;
    const avoidAdjacentTo = opts.avoidAdjacentTo || [];
    const hardSafety = opts.hardSafety !== false;
    const blockMax = opts.blockMax || 3;
    const dayMaxOf = d => opts.dayMaxFn ? opts.dayMaxFn(d) : (opts.dayMax || 99);
    const extraPenalty = opts.extraPenalty || (()=>0);
    let remaining = target, guard = 0, daysUsed = 0;
    while(remaining>0 && guard<20){
      guard++;
      let blockSize = Math.min(blockMax, remaining);
      const w = LOAD_WEIGHT[colorKey] || 1;
      const underCap = d => (totalLoad(d) + blockSize * w) <= dayLoadCap(d) && d.counts[colorKey] + blockSize <= dayMaxOf(d);
      const findCandidates = ()=>{
        let c = pool.filter(safeFn).filter(underCap).filter(d=>d.counts[colorKey]===0);
        if(!c.length) c = pool.filter(safeFn).filter(underCap);
        if(!c.length && !hardSafety) c = pool.filter(underCap);
        return c;
      };
      let candidates = findCandidates();
      // A full block may not fit anywhere while a one-block touch still does
      // (a heavy day takes one block of throwing, not two).
      if(!candidates.length && blockSize > 1){ blockSize = 1; candidates = findCandidates(); }
      if(!candidates.length) break;
      const scored = candidates.map(d=>{
        let penalty = neighborConflictCount(d, colorKey) * 5 + extraPenalty(d);
        avoidAdjacentTo.forEach(ck=>{
          if(d.counts[ck] > 0) penalty += 4;
          penalty += neighborConflictCount(d, ck) * 3;
        });
        return { d, penalty, load: totalLoad(d) };
      });
      scored.sort((a,b)=> a.penalty-b.penalty || a.load-b.load || a.d.idx-b.d.idx);
      const chosen = scored[0].d;
      daysUsed++;
      const capRoom = Math.min(Math.floor((dayLoadCap(chosen) - totalLoad(chosen)) / w), dayMaxOf(chosen) - chosen.counts[colorKey]);
      if(daysUsed >= maxDaySplit){
        const place = Math.max(0, Math.min(remaining, capRoom));
        chosen.counts[colorKey] += place;
        remaining -= place;
        break;
      } else {
        chosen.counts[colorKey] += blockSize;
        remaining -= blockSize;
      }
    }
    return remaining;
  }

  // Days that can take speed or strength: open and pickup days, plus game or
  // practice days as a last-resort home for a short lift after the session.
  const trainPool = info.filter(d=>!unavailable(d) && (d.cls === 'open' || d.cls === 'semi' || isSessionDay(d)));
  // Max-speed work never goes on a hard day, the day before one, the first day
  // back after time off, or the day after a tournament window: fatigued
  // hamstrings sprinting is the classic strain setup. The day after a game or
  // practice you entered is allowed for accelerations, when no clearer day is free.
  function canSprint(d){
    if(d.noField || isSessionDay(d) || isReentryDay(d) || repeatsBeside(d.dateStr)) return false;
    if(!d.next.isOff && d.next.meta.buffersRed) return false;
    if(!d.prev.isOff && d.prev.meta.buffersRed && isEventWindow(d.prev)) return false;
    // In a main event's last week the short sprints 2 or 3 days out are the only ones, also for
    // someone who can't have those, such as after a sore leg.
    if(d.taper && isMainEvent(d.taper.event) && d.taper.daysOut < SHARP_ONLY_DAYS && sharpComing(d.taper.event)) return false;
    return true;
  }
  // No lifting on the day either side of a tournament or tryout day itself;
  // the taper and recovery windows are already off-limits. Nor in the 48 hours before one,
  // however short its taper, or in the last days of a long taper.
  function canLift(d){
    if(d.noLifts) return false;
    const toEvent = daysToNextEvent(d);
    if((toEvent !== null && toEvent <= LIFTS_BEFORE_EVENT) || (d.taper && d.taper.daysOut < LAST_LIFT_DAY)) return false;
    return !(hard(d.next) && d.next.source === 'event') && !(hard(d.prev) && d.prev.source === 'event');
  }
  function liftCost(d){
    const before = !d.next.isOff && (d.next.meta.buffersOrange || d.next.meta.buffersOrangeEve);
    const after = !d.prev.isOff && d.prev.meta.buffersOrange;
    let c = isSessionDay(d) ? PLACE_PENALTY.liftOnHardDay : 0;
    if(before) c += PLACE_PENALTY.liftBeforeHard;
    if(after) c += PLACE_PENALTY.liftAfterHard;
    if(before && hard(d.prev)) c += PLACE_PENALTY.liftBetweenHard;
    // Monday is a long taper's last chance to lift, so Sunday leaves it free.
    if(d.idx === 6 && d.taper && d.taper.daysOut > LAST_LIFT_DAY) c += PLACE_PENALTY.backToBackLift;
    return c;
  }
  function sprintCost(d){
    return (hard(d.prev) ? PLACE_PENALTY.sprintAfterHard : 0) + (d.cls === 'semi' ? PLACE_PENALTY.sprintOnPickupDay : 0);
  }
  function restCost(d){
    const before = hard(d.next), after = hard(d.prev);
    if(before && after) return 0;
    if(before) return PLACE_PENALTY.restBeforeHard;
    if(after) return PLACE_PENALTY.restAfterHard;
    return PLACE_PENALTY.restOnCleanDay;
  }

  // One day a week stays free of training. A day marked off already counts,
  // as does a fixed day that held no work. Otherwise the search below picks
  // it, or uses your chosen weekday when that day is free: a game on that day
  // always wins, and the rest day moves.
  // A day a training goal left empty isn't it, or the week would fill the rest day once one had passed.
  const hasRest = info.some(d=>d.status.isOff || (d.fixed && !d.free && (d.isRest || (totalLoad(d) === 0 && !(d.plan && d.plan.rows.length)))));
  const restCandidates = hasRest ? [] : info.filter(d=>d.cls === 'open' && !unavailable(d));
  const preferredRest = settings.restDay && settings.restDay !== 'auto' ? restCandidates.find(d=>d.day === settings.restDay) : null;
  const restOptions = preferredRest ? [preferredRest] : (restCandidates.length ? restCandidates : [null]);

  // Whether the week has Light's short second lift.
  const shortSecond = !!goal && goal.liftUnits < 99 && goal.lifts === 2 && targetsRequested.orangeTarget >= 4;
  const minLifts = orangeTarget > 0 ? Math.min(MIN_LIFTS[phase] || 1, goal ? goal.lifts : 2, orangeTarget >= 4 ? 2 : 1) : 0;
  // Shares `total` units across days with the given caps, as evenly as the caps allow.
  function splitUnits(total, caps){
    const amts = caps.map(()=>0);
    let left = total;
    caps.forEach((c, i)=>{ const give = Math.min(c, Math.ceil(left / (caps.length - i))); amts[i] = give; left -= give; });
    caps.forEach((c, i)=>{ const add = Math.min(left, c - amts[i]); amts[i] += add; left -= add; });
    return amts;
  }

  // The rest day, the Red day and the Orange days are placed together: every
  // combination of a rest day, one Red day and one or two Orange days is scored
  // and the best kept (a few hundred options). Placing them one after another
  // let the first claim the slot the next needed.
  // `split` tries two short speed days (see speed-split.js). It returns whether it placed them.
  function placeRestRedAndOrange(split){
    const room = d => Math.max(0, Math.min(Math.floor(dayLoadCap(d) - totalLoad(d)), isReentryDay(d) ? REENTRY_SESSION_MAX : 99));
    // The day after a hard day only has accelerations, so it is used only when no clearer
    // day is free. Speed is never split: a day that already has some is the week's speed day,
    // unless it is one half of a pair.
    const fixedRed = info.filter(d=>d.fixed && d.counts.red > 0 && !d.speedGone);
    const canRun = catsForPlan('red').some(c=>c.key === 'acceleration');
    const speedDays = redTarget > 0 && !fixedRed.length ? trainPool.filter(d=>canSprint(d) && room(d) > 0 && (!lowWhole || d === lowWhole)) : [];
    const orangeDays = orangeTarget > 0 ? trainPool.filter(canLift) : [];
    const fixedOrange = info.filter(d=>(d.fixed || d.liftSwapped) && d.counts.orange > 0 && !d.liftsGone);
    const isLastLift = d => !!d.taper && isMainEvent(d.taper.event) && d.taper.daysOut <= LAST_LIFT_DAY + 2;
    const wantsLastLift = orangeDays.some(isLastLift) && !fixedOrange.some(isLastLift);
    const orangeOptions = [[]];
    orangeDays.forEach((a, i)=>{
      orangeOptions.push([a]);
      if(orangeTarget >= 4 && !info.some(d=>d.liftSwapped)) orangeDays.slice(i+1).forEach(b=>orangeOptions.push([a, b]));
    });
    // Each option is the days that would have speed: none, one, or the halves of a split.
    const whole = days => [[]].concat(days.map(d=>[{ d, part: 0 }]));
    const half = (d, part) => ({ d, part, units: halfUnits(targetsRequested.redTarget, part) });
    const halfFits = x => trainPool.indexOf(x.d) >= 0 && canSprint(x.d) && clearForHalf(x.d) && room(x.d) >= x.units;
    const apart = (a, b) => Math.abs(daysBetween(a.dateStr, b.dateStr)) >= 2;
    const liftOn = (date, opt) => fixedOrange.concat(opt).some(o=>o.dateStr === date);
    // With `than`, only plans that lift as much, on as many days and no closer to hard days or to each other.
    const search = (options, than)=>{
      let best = null;
      restOptions.forEach(rest=>{
        options.forEach(speed=>{
          const r = speed.length ? speed[0].d : null, halves = !!r && !!speed[0].part;
          if(speed.some(x=>x.d === rest)) return;
          orangeOptions.forEach(opt=>{
            if(rest && opt.indexOf(rest) >= 0) return;
            const shared = !!r && opt.indexOf(r) >= 0;
            // Never on or after a lift. Nor is there one on Sunday, because next week's speed day is often Monday.
            const sunday = opt.some(o=>o.idx === 6);
            if(halves && (sunday || speed.some(x=>[0, -1].some(n=>liftOn(addDays(x.d.dateStr, n), opt))))) return;
            let redCap = RED_SESSION_MAX;
            if(r && hard(r.prev)) redCap = Math.min(redCap, AFTER_HARD_RED_MAX);
            if(r && r.cls === 'semi') redCap = Math.min(redCap, PICKUP_RED_MAX);
            if(shared) redCap = Math.min(redCap, SHARED_DAY_RED_MAX);
            const redPlaced = halves ? speed.reduce((s, x)=>s + x.units, 0) : r ? Math.max(0, Math.min(redTarget, room(r), redCap)) : 0;
            const caps = opt.map(o=>{
              let cap = Math.min(ORANGE_SESSION_MAX, room(o) - (o === r ? redPlaced : 0));
              if(isSessionDay(o)) cap = Math.min(cap, HARD_DAY_ORANGE_MAX);
              if(o === r) cap = Math.min(cap, SHARED_DAY_ORANGE_MAX);
              return Math.max(0, cap);
            });
            const amts = splitUnits(orangeTarget, caps);
            const liftDays = opt.filter((o, i)=>amts[i] > 0);
            const orangePlaced = amts.reduce((s,x)=>s+x, 0);
            const lifts = fixedOrange.length + liftDays.length;
            let score = PLACE_PENALTY.unplacedUnit * ((redTarget - redPlaced) + (orangeTarget - orangePlaced));
            if(lifts < minLifts) score += shortSecond && lifts === 1 ? PLACE_PENALTY.missedShortLift : PLACE_PENALTY.missedLift * (minLifts - lifts);
            if(redTarget > 0 && !fixedRed.length && !redPlaced) score += PLACE_PENALTY.missedSpeed;
            // That lift never takes the place of the speed day.
            if(shortSecond && lifts > 1 && speedDays.length && !redPlaced) score += PLACE_PENALTY.missedLift;
            if(shortSecond && lifts === 1 && fixedOrange.length && orangeTarget > 0) score += PLACE_PENALTY.shortLiftLeft;
            if(liftDays.length === 1 && !fixedOrange.length && orangeTarget >= 4) score += PLACE_PENALTY.singleLiftDay * (started.length ? 2 : 1);
            if(rest) score += restCost(rest);
            // A short speed day after a hard one is still the week's speed session, so its size
            // doesn't count against it.
            if(redPlaced) score += sprintCost(r) - (isDayAfterHard(r) && redPlaced < redTarget ? PLACE_PENALTY.unplacedUnit : 0);
            // Once a half is done the week keeps to the plan it was in: two lifts, and none on Sunday.
            if(started.length && sunday) score += PLACE_PENALTY.liftBeforeHard;
            let strain = liftDays.reduce((s, o)=>s + liftCost(o), 0);
            if(wantsLastLift && !liftDays.some(isLastLift)) score += PLACE_PENALTY.noLastLift;
            if(redPlaced && liftDays.indexOf(r) >= 0) score += PLACE_PENALTY.sprintWithLift;
            const reds = fixedRed.concat(redPlaced ? speed.map(x=>x.d) : []);
            const oranges = fixedOrange.concat(liftDays);
            oranges.forEach((a, i)=> oranges.slice(i+1).forEach(b=>{
              if(Math.abs(daysBetween(a.dateStr, b.dateStr)) === 1) strain += PLACE_PENALTY.backToBackLift;
            }));
            if(than && (orangePlaced < than.orangePlaced || lifts < than.lifts || strain > than.strain)) return;
            score += strain;
            if(halves) speed.forEach(x=>{ const y = info[x.d.idx - 1]; if(y && y !== rest && y.cls !== 'off') score += PLACE_PENALTY.busyDayBeforeHalf; });
            reds.forEach(rd=>{
              let before = false, after = false;
              oranges.forEach(o=>{
                const g = daysBetween(o.dateStr, rd.dateStr);
                if(g === 1){ score += PLACE_PENALTY.liftDayBeforeSprint; before = true; }
                if(g === -1){ score += PLACE_PENALTY.liftDayAfterSprint; after = true; }
              });
              if(before && after) score += PLACE_PENALTY.sandwich;
            });
            // Ties go to the earlier sprint day, then the earlier lifts, then the earlier rest day.
            const tie = (started.length ? 0 : r ? r.idx : 9) * 100 + opt.reduce((s,o)=>s + o.idx, 0) + (rest ? rest.idx : 9) / 10;
            if(!best || score < best.score - 1e-9 || (Math.abs(score - best.score) < 1e-9 && tie < best.tie)){
              best = { score, tie, rest, r, speed, redPlaced, opt, amts, orangePlaced, lifts, strain };
            }
          });
        });
      });
      return best;
    };
    let best;
    if(started.length){
      // A half that is low stays where it is, and the other goes on any day clear of it, or nowhere.
      const low = lowHalves.map(x=>half(x.d, x.part)).filter(halfFits), had = started.map(x=>x.d);
      const others = halvesLeft > low.length ? info.map(d=>half(d, otherHalf(started[0].part))).filter(x=>halfFits(x) && had.every(d=>apart(d, x.d))) : [];
      best = (low.length ? search([low]) : null) || search([[]]);
      const both = split && others.length ? search(others.map(x=>low.concat(x)), best) : null;
      if(split && !both) return false;
      best = both || best;
    } else {
      best = search(whole(speedDays.filter(d=>!isDayAfterHard(d))));
      if(!best.redPlaced && canRun && speedDays.some(isDayAfterHard)) best = search(whole(speedDays.filter(isDayAfterHard)));
      if(split){
        const firsts = speedDays.map(d=>half(d, 1)).filter(halfFits), pairs = [];
        firsts.forEach(a=>speedDays.map(d=>half(d, 2)).forEach(b=>{ if(b.d.idx - a.d.idx >= 2 && halfFits(b)) pairs.push([a, b]); }));
        // One lift day a week leaves nowhere to move it after an Easy check-in.
        const two = pairs.length && best.lifts !== 1 ? search(pairs, best) : null;
        if(!two) return false;
        best = two;
      }
    }
    if(best.rest) best.rest.isRest = true;
    best.speed.forEach(x=>{ x.d.counts.red += x.part ? x.units : best.redPlaced; x.d.speedPart = x.part; });
    best.opt.forEach((d, i)=>{ d.counts.orange += best.amts[i]; });
    unplaced.red = started.length ? 0 : redTarget - best.redPlaced;   // a half that goes is left out on purpose
    unplaced.orange = orangeTarget - best.amts.reduce((s,x)=>s+x, 0);
    return true;
  }

  // Conditioning and skill fill the easier days: open and pickup days that are
  // not the rest day. Conditioning also stays off pickup days (the pickup is
  // the running) and off the one long day that holds both sprints and a lift;
  // these are pool rules, so the fallback below cannot override them.
  let lightPool;
  function placeBlueAndSkill(){
    lightPool = info.filter(d=>!unavailable(d) && !d.isRest && (d.cls === 'open' || d.cls === 'semi'));
    const bluePool = lightPool.filter(d=>!d.taper && blueClearOfGames(d) && d.cls !== 'semi' && !(d.counts.red > 0 && d.counts.orange > 0));
    // Days already started or locked count toward the week's two, so it never grows a third. One
    // that conditioning was swapped into doesn't, or ticking it would take another away.
    const blueDays = (goal ? 1 : BLUE_DAYS_MAX) - info.filter(d=>d.fixed && d.counts.blue > 0 && !daySubstitutions[d.dateStr]).length;
    unplaced.blue = blueDays <= 0 ? blueTarget : allocateBlocks(blueTarget, 'blue', isSafeForBlue, bluePool, {maxDaySplit: blueDays, blockMax: post ? 1 : undefined, hardSafety:false,
      dayMaxFn: d => heavyDay(d) ? 1 : BLUE_SESSION_MAX,
      // Conditioning the day before sprints blunts the sprints; after them on the
      // same day (a high/low "high" day) is the lesser cost.
      extraPenalty: d => (hasOn(1, d, 'red') ? 5 : 0) + (d.counts.red > 0 ? 2 : 0) + (hasOn(-1, d, 'red') ? 2 : 0) + (hard(d.prev) ? 3 : 0)});
    // Skill work is the cheapest quality to fit — low CNS cost, no equipment —
    // so it spreads across up to three days and can share pickup days.
    const skillDays = goal ? goal.skillDays - info.filter(d=>d.fixed && d.counts.skill > 0 && !daySubstitutions[d.dateStr]).length : 3;
    // Light's easy throwing goes with another session.
    const skillPool = lightPool.filter(d=>!d.noField && (!(goal && goal.easy) || TRAINABLE.some(k=>d.counts[k] > 0)));
    unplaced.skill = skillDays <= 0 ? skillTarget : allocateBlocks(skillTarget, 'skill', isSafeForSkill, skillPool, {maxDaySplit: Math.min(3, skillDays), blockMax:2, avoidAdjacentTo:[], hardSafety:false,
      dayMaxFn: d => (d.counts.red > 0 && d.counts.orange > 0) ? (goal && goal.easy ? 1 : 0) : heavyDay(d) || d.taper ? 1 : d.cls === 'semi' ? 2 : 3});
  }
  // The second short speed day is kept only if no conditioning or disc work is lost for it, or
  // moves onto a speed day, and no conditioning moves onto a lift day.
  function placeTraining(){
    const take = () => ({ unplaced: Object.assign({}, unplaced), days: info.map(d=>({ counts: Object.assign({}, d.counts), isRest: !!d.isRest, speedPart: d.speedPart || 0 })) });
    const put = kept => { Object.assign(unplaced, kept.unplaced); info.forEach((d, i)=>{ Object.assign(d, kept.days[i], { counts: Object.assign({}, kept.days[i].counts) }); }); };
    const place = split => placeRestRedAndOrange(split) && (placeBlueAndSkill(), true);
    const total = of => info.reduce((s, d)=>s + of(d.counts), 0);
    // Conditioning drills are counted too, because a day has two at most.
    const costs = () => [unplaced.blue, unplaced.skill, total(c=>c.red > 0 ? c.blue : 0), total(c=>c.red > 0 ? c.skill : 0), total(c=>c.orange > 0 ? c.blue : 0), -total(c=>Math.min(2, c.blue))];
    const empty = take();
    place(false);
    if(started.length ? halvesLeft === lowHalves.length : !canSplit || lowSpeed.length || redTarget < targetsRequested.redTarget || !readyToSplit(dates[0])) return;
    const one = take(), before = costs();
    put(empty);
    if(!place(true) || costs().some((cost, i)=>cost > before[i])) put(one);
  }
  placeTraining();
  // A sore spot, pain or illness since the last accelerations: a half still to come has only those.
  // On a day already started or locked the rest is taken out later (see clearOfHardDays).
  info.forEach(d=>{
    if(!d.speedPart || (d.fixed && !planIsOpen(d.plan)) || sprintsLately(d.dateStr)) return;
    d.speedEased = true;
    if(!d.fixed) d.counts.red = 1;
  });

  // A main taper without a practice has one short running session instead.
  const topUpDay = info.some(d=>d.plan && hasTopUp(d.plan)) ? null : topUpDays(info.filter(d=>lightPool.indexOf(d) >= 0 && d.taper && !d.noField && !d.counts.blue && !hard(d.next) && !exerciseBlocked(findExercise(TOP_UP))))[0];
  if(topUpDay){ topUpDay.topUp = true; topUpDay.counts.blue = 1; }
  // What has no safe day in a taper is left out on purpose.
  if(taperWeek) Object.keys(unplaced).forEach(k=>{ unplaced[k] = 0; });

  // Taper days keep a short throwing touch. They are blocked days, so they
  // never got any skill work, although their note has always said throwing
  // stays in. Taper and recovery windows stay at a touch.
  // A low check-in goes by what didn't fit (see removedUnits). The week says less was trimmed,
  // because this throwing makes up for some of it.
  info.forEach(d=>{ d.unplaced = Object.assign({}, unplaced); d.asked = asked; d.over = over; });
  const trimmed = Object.assign({}, unplaced);
  // One session is all a goal asks for, however short the day it is on.
  if(goal){
    const has = c => info.some(d=>d.counts[c] > 0);
    if(goal.lifts === 1 && has('orange')) trimmed.orange = 0;
    if(has('blue')) trimmed.blue = 0;
    if(goal.skillDays === 1) trimmed.skill = 0;
  }
  info.forEach(d=>{
    if(unavailable(d)) return;
    if(d.status.source === 'taper' && d.counts.skill === 0 && !post && !d.noField){ d.counts.skill = 1; trimmed.skill = Math.max(0, trimmed.skill - 1); }
    if((d.status.source === 'taper' || d.status.source === 'recovery') && d.counts.skill > 1) d.counts.skill = 1;
  });

  substitutedDaysList.forEach(({dateStr, subst})=>{
    const d = info.find(x=>x.dateStr === dateStr);
    if(d){
      d.counts[subst.originalColor] = 0;
      d.counts[subst.substituteColor] = d.taper && subst.substituteColor === 'skill' ? 1 : (subst.substituteUnits || 3);
    }
  });

  // Easing back after time away, illness or injury: what each day may hold, given the days
  // before it. A day that is over keeps what it had, one that was never started is left as it
  // was planned, and days still to come are planned as if training goes on.
  function placeReturn(){
    const planned = d => d.plan ? d.plan.rows.some(r=>r.catKey === 'acceleration' && r.exId !== BUILD_UPS && (accelerationsFit(d) || isTicked(d, r)))
      : d.counts.red > 0 && catsForPlan('red').some(c=>c.key === 'acceleration');
    const accelerates = d => !(d.back && d.back.post) && (!!d.firstRuns || (planned(d) && !d.status.isOff && !isEasyScale(d.readinessScale.scale) && !hasSoreSpot(d)));
    const known = standings(dates), st = known[todayStr];
    for(let date = todayStr; date < dates[0]; date = addDays(date, 1)) assumeDone(st, date, { trains:true, accelerates:!isPostDay(date) });
    info.forEach(d=>{
      const over = d.dateStr < todayStr;
      if(d.plan && !planIsOpen(d.plan)) d.back = d.plan.back || null;
      else if(d.status.isOff || d.isRest) d.back = null;
      else if(over && !d.plan && !(known[d.dateStr] && isExplained(known[d.dateStr]))) d.back = checksOn(known[d.dateStr] || st, d.dateStr);
      else d.back = returnOn(over ? known[d.dateStr] || st : st, d.dateStr, d.session !== null);
      if(d.topUp && d.back){ d.topUp = false; d.counts.blue = 0; }
      d.justBack = isJustBack(over ? known[d.dateStr] || st : st, d.dateStr);
      if(d.back && d.back.level && planIsOpen(d.plan)) d.readinessScale = lowerBand(d.readinessScale, d.back.level);
      if(d.back && d.back.weeks) ['nordicSets', 'groinSets'].forEach(k=>{ d[k] = Math.min(d[k], d.back.week + 1); });
      if(d.back && d.back.post && planIsOpen(d.plan)){ d.nordicShort = true; d.nordicSets = d.groinSets = 1; }
      // A week whose practices leave no room for speed work still gets a few short
      // accelerations, or the wait for them could never end.
      if(!over && d.back && d.back.needsRuns && firstRuns() && !d.plan && !d.noField && !info.some(x=>x.idx >= d.idx && accelerates(x)) &&
        !isEasyScale(d.readinessScale.scale) && !hasSoreSpot(d) && ['event', 'recovery'].indexOf(d.status.source) < 0) d.firstRuns = true;
      if(!over) assumeDone(st, d.dateStr, { trains: !d.status.isOff && !d.isRest && (d.session !== null || totalLoad(d) > 0 || !!d.firstRuns), accelerates: accelerates(d) });
    });
  }
  placeReturn();

  // Three short sprints 3 days before an event, or 2. They take no units and stand clear of
  // practices and speed days (see sharpDay in taper.js).
  function speedNextDoor(d){
    return repeatsBeside(d.dateStr) || [-1, 1].some(n=>{ const x = info[d.idx + n], counts = x ? x.counts : (planCache[addDays(d.dateStr, n)] || {}).counts; return !!counts && counts.red > 0; });
  }
  function placeSharp(){
    const done = [];
    info.forEach(d=>{
      if(!d.plan || !d.plan.rows.some(r=>isSharp(r.slotKey))) return;
      d.sharp = true;
      d.sharpOff = !sharpDay(d.dateStr) || speedNextDoor(d);
      if(!d.sharpOff) done.push(d.status.event);
    });
    const open = info.filter(d=>!unavailable(d) && sharpDay(d.dateStr) && d.canSharpen && !d.firstRuns && !speedNextDoor(d) && !(d.back && (d.back.needsRuns || d.back.post)));
    sharpFirst(open).forEach(d=>{
      // Two events can share their days.
      if(done.indexOf(d.status.event) >= 0 || [-1, 1].some(n=>(info[d.idx + n] || {}).sharp && !info[d.idx + n].sharpOff)) return;
      d.sharp = true;
      done.push(d.status.event);
    });
  }
  placeSharp();

  // An Easy day has no lifting. If that was the week's only lift, it goes to a later open
  // day that is safe for it, or is dropped if there is none. Everything else a low
  // check-in takes out is gone: see engine/check-in.js.
  function daysToNextEvent(d){
    let best = null;
    events.forEach(ev=>{ const g = daysBetween(d.dateStr, ev.start); if(g > 0 && (best === null || g < best)) best = g; });
    return best;
  }
  function moveOnlyLift(){
    const lifts = info.filter(d=>d.counts.orange > 0);
    const from = lifts[0];
    if(lifts.length !== 1 || !isEasyScale(from.readinessScale.scale) || (from.plan && !(from.plan.v >= 2))) return;
    const ticked = checklistCache[from.dateStr];
    if(from.plan && ticked && from.plan.rows.some(r=>r.color === 'orange' && ticked.has(r.slotKey))) return;
    // Next to a full block of other work, the lift is kept short.
    const units = d => Math.min(from.counts.orange, Math.floor(dayLoadCap(d) - totalLoad(d)),
      d.counts.blue > 0 || d.counts.skill > 1 ? SHARED_DAY_ORANGE_MAX : ORANGE_SESSION_MAX);
    const cost = d => liftCost(d) + PLACE_PENALTY.unplacedUnit * (from.counts.orange - units(d)) +
      (hasOn(1, d, 'red') ? PLACE_PENALTY.liftDayBeforeSprint : 0) + (hasOn(-1, d, 'red') ? PLACE_PENALTY.liftDayAfterSprint : 0);
    const to = info.filter(d=>{
      const toEvent = daysToNextEvent(d);
      return d.idx > from.idx && d.cls === 'open' && !unavailable(d) && !d.isRest && !d.counts.red && !isTrimmed(d) &&
        canLift(d) && !hard(d.next) && !(toEvent !== null && toEvent <= 2) && units(d) > 0;
    }).sort((a,b)=> cost(a) - cost(b) || a.idx - b.idx)[0];
    if(!to) return;
    to.counts.orange = units(to);
    from.liftMoved = to.counts.orange;
  }
  moveOnlyLift();

  if(!goal) openDays.forEach(d=>{ if(!unavailable(d) && !d.isRest && totalLoad(d)===0) d.counts.green = 1; });
  // Whether a day has something on it already, for a goal that leaves days free.
  const inUse = d => !goal || totalLoad(d) > 0 || !!d.session || d.landing || d.prehab.length > 0 || !!d.sharp || !!d.firstRuns;

  // Weekly prehab. The hamstring/groin block goes on up to two days, after practice
  // first and then on lift days without sprints. It is never on the rest day, a
  // Lighter, Easy or sore-spot day, a game or recovery day, the day before a hard
  // session, or within two days of a tournament: the soreness it causes is the
  // wrong thing to carry into one. A taper day only has it after a practice. The
  // ankle block is low-fatigue and spreads onto other days. Blocks already on
  // fixed days count toward the week.
  // How many exercises a day will show, counted the way buildWeekRows builds them.
  // Conditioning is one or two drills (see BLUE_TEMPLATES), and a training day
  // opens with a warm-up. The landing block and the parts of a practice warm-up are left
  // out: they are a few short drills, and counting them pushed Nordics out of busy weeks.
  const prehabSize = k => (catsForPlan('prevention').find(c=>c.key === k) || {list:[]}).list.length;
  const onlyLift = d => !info.some(x=>x !== d && x.counts.orange > 0 && !x.liftMoved);
  const plannedExercises = d => Object.keys(d.counts).reduce((sum, c)=> sum + (d.counts[c] <= 0 ? 0
      : c === 'blue' ? Math.min(2, d.counts.blue)
      : c === 'orange' && d.lifts !== 'advanced' ? liftCount(d.counts.orange, onlyLift(d), catsForPlan(c, undefined, d.lifts).length)
      : c === 'red' ? speedQueue(d, catsForPlan(c)).length
      : buildQueue(d.counts[c], catsForPlan(c), c).length), 0) +
    d.prehab.reduce((sum, k)=> sum + prehabSize(k), 0) +
    (TRAINABLE.some(k=>d.counts[k] > 0) || d.cls === 'semi' ? 1 : 0);
  // The landing block, and in Build the harder jumps after it: the speed day first, then the earliest practices, then
  // the earliest other field days, never next to another landing day. Extra days are
  // never a lift-only day (landings want grass or turf), a pickup, a practice close to a
  // tournament, or the week's first or last day, where they could end up next to the
  // neighbouring week's. Too few landing days allows the exceptions below. Jumps go only on open days clear of hard days, up to two of them,
  // and then there is no third landing day.
  function placeLanding(){
    if(post || !landingDrills(0).length) return;
    const taken = info.filter(d=>d.landing).map(d=>d.dateStr);
    // Jumps a low check-in took out aren't owed.
    const jumpsGone = d => { const r = removedFrom(d); return !!r && !!r.jumps && (changesDay(d) || !!r.back); };
    let jumpDays = info.filter(d=>d.jumps || (!d.fixed && jumpsGone(d))).length;
    const roomLeft = () => (jumpDays >= JUMP_DAYS ? JUMP_DAYS : landingDaysPerWeek(landingWeeks, info.some(landsSmall))) - taken.length;
    const jumpsFit = d => jumpDays < JUMP_DAYS && canPlanJumps(d) && !d.noField && !d.repeats && d.cls === 'open' && (d.counts.red > 0 || !(d.counts.orange > 0)) && !isNearHardDay(d) && !isReentryDay(d);
    const nextDoor = [addDays(dates[0], -1), addDays(dates[6], 1)].filter(ds=>hasLanding(planCache[ds]) || tickedJumps(ds));
    const add = days => days.forEach(d=>{
      if(roomLeft() <= 0 || unavailable(d) || taken.concat(nextDoor).some(t=>Math.abs(daysBetween(t, d.dateStr)) < 2)) return;
      d.landing = true;
      taken.push(d.dateStr);
      if(!jumpsFit(d)) return;
      d.jumps = jumpDoseFor(d);
      jumpDays++;
    });
    // Jumps already done keep their turn, even if their day has been planned again or marked off.
    info.filter(d=>!d.jumps && tickedJumps(d.dateStr)).forEach(d=>{
      if(!unavailable(d) && jumpsFit(d)){ d.landing = true; d.jumps = jumpDoseFor(d); }
      if(taken.indexOf(d.dateStr) < 0) taken.push(d.dateStr);
      if(d.fixed || !jumpsGone(d)) jumpDays++;
    });
    add(info.filter(d=>d.counts.red > 0));
    const midweek = info.filter(d=>d.idx > 0 && d.idx < 6);
    const extra = midweek.filter(d=>d.cls === 'open' && !d.isRest && (d.counts.skill > 0 || d.counts.blue > 0));
    extra.forEach(d=>{ if(jumpsFit(d)) add([d]); });
    add(midweek.filter(d=>isSessionDay(d) && !isLeagueGame(d)));
    add(extra.filter(d=>!(d.counts.orange > 0)));   // a lift day is long enough already
    add(extra);
    // A goal with few sessions can leave one landing day. The second has a day of its own if it must.
    if(goal && taken.length < LEAST_LANDING_DAYS) [d=>inUse(d), ()=>true].forEach(fits=>{
      midweek.filter(d=>d.cls === 'open' && !d.isRest && fits(d)).forEach(d=>{ if(taken.length < LEAST_LANDING_DAYS) add([d]); });
    });
    // So can games, which leave landings to the other days: any open day will do, a lift day last. The
    // week's first and last day come after the others, and never both: every week often has the same
    // schedule, so this week's Sunday says what the one before Monday will hold.
    if(info.some(isLeagueGame)) [midweek, info.filter(d=>midweek.indexOf(d) < 0)].forEach((days, ends)=>{
      const usable = days.filter(d=>d.cls === 'open' && !d.isRest && (goal || inUse(d)));
      [d=>!(d.counts.orange > 0), ()=>true].forEach(fits=>usable.filter(fits).forEach(d=>{
        if(taken.length < LEAST_LANDING_DAYS && !(ends && info[6 - d.idx].landing)) add([d]);
      }));
    });
  }
  // What a low check-in took out of a day before it was swapped, marked off or given another level.
  const removedFrom = d => removedOn(d.dateStr);
  placeRepeats();
  placeLanding();
  // Repeat sprints take over one conditioning day a week before the season, two days from any
  // speed day or hard day. When no day is clear, speed day wins and there are none. Nothing that
  // takes them out, a low check-in or a change of plan, gives them to another day.
  function placeRepeats(){
    const speedOn = d => d.counts.red > 0 || d.sharp || d.firstRuns;
    const speedBeside = d => [-1, 1].some(n=>{
      const x = info[d.idx + n], plan = x ? null : planCache[addDays(d.dateStr, n)];
      return x ? speedOn(x) : !!plan && (plan.counts.red > 0 || plan.rows.some(r=>isSharp(r.slotKey)));
    });
    // Two speed days cut short in a row: build-up runs come first.
    let lost = speedDaysLostBefore(dates[0]), tooManyLost = lost >= SPEED_DAYS_LOST;
    info.forEach(d=>{ lost = speedDaysLost(lost, { red: d.counts.red, trimmed: changesDay(d), plan: d.plan, half: d.speedPart }); tooManyLost = tooManyLost || lost >= SPEED_DAYS_LOST; });
    const clear = d => !d.status.isOff && !d.taper && !speedOn(d) && !speedBeside(d) && !isNearHardDay(d) && !isReentryDay(d) && !tooManyLost && canSprintTired(d);
    // Never on Sunday, because next week's speed day is often Monday.
    // The day a low check-in took them from stays the only one that could have them.
    const lowOn = d => !!(readinessCache[d.dateStr] || {}).repeats && changesDay(d);
    const removed = info.some(d=>{ const r = removedFrom(d); return lowOn(d) || (!!r && !!r.repeats && (changesDay(d) || !!r.back)); });
    info.forEach(d=>{
      if(d.plan){
        d.repeats = hasRepeats(d.plan);
        d.repeatsOff = !clear(d) || (d.repeats && firstTooClose(d));
      } else d.sprintsFit = d.idx < 6 && !d.noField && !unavailable(d) && (!removed || lowOn(d)) && clear(d);
    });
    if(lowWeeks || blueMultiplier < 1 || info.some(d=>d.repeats || tickedRepeats(d.dateStr))) return;
    // Best with no lift the day before.
    const day = info.filter(d=>d.sprintsFit && d.cls === 'open' && !d.isRest && d.counts.blue >= REPEATS_UNITS && !d.counts.orange && canRepeat(d))
      .sort((a, b)=>(hasOn(-1, a, 'orange') ? 1 : 0) - (hasOn(-1, b, 'orange') ? 1 : 0) || b.idx - a.idx)[0];
    if(day) day.repeats = true;
  }
  // One day a week has hard throwing, and none near a tournament. A day already started keeps
  // its turn, even with nothing ticked.
  const lowForArm = d => isTrimmed(d) || hasUpperSpot(d);
  function placeHardThrows(){
    info.forEach(d=>{
      const now = throwStepFor(d, info), kept = d.plan ? d.plan.throwStep : now;
      d.throwStep = !planIsOpen(d.plan) ? kept : kept === undefined ? now : Math.min(kept, now);
      d.throwsOff = post ? 'post' : nearTournament(d.dateStr) ? 'event' : goal && goal.easy ? 'goal' : d.throwStep < 0 ? 'arm' : null;
    });
    const monday = dates[0], throwing = catsForPlan('skill').find(c=>c.key === THROWING_CAT);
    const taken = [];
    for(let i = 1; i < HARD_THROW_GAP; i++) [addDays(monday, -i), addDays(dates[6], i)].forEach(ds=>{ if(plansHardThrows(ds, planCache[ds]) || tickedHardThrows(ds)) taken.push(ds); });
    const near = d => taken.some(ds=>Math.abs(daysBetween(ds, d.dateStr)) < HARD_THROW_GAP);
    const throwsHard = d => (d.cls === 'open' || d.cls === 'semi') && d.counts.skill > 0 && !d.throwsOff;
    // Ticked hard throwing was done, even if the day has been planned again or marked off since.
    const done = info.filter(d=>tickedHardThrows(d.dateStr)), over = d => !planIsOpen(d.plan);
    const planned = info.filter(d=>d.plan && plansHardThrows(d.dateStr, d.plan));
    let used = done.length > 0 || planned.some(over);
    done.forEach(d=>{ if(!over(d) && throwsHard(d)) d.hardThrows = true; });
    planned.forEach(d=>{
      if(over(d) || d.hardThrows || d.throwsOff) return;
      if(used || near(d)) d.throwsOff = 'week';
      else d.hardThrows = used = true;
    });
    // One that a low check-in took out isn't owed.
    const removed = info.some(d=>{
      const r = removedFrom(d);
      return !!r && r.throws && (lowForArm(d) || r.back);
    });
    if(used || planned.length || removed || !throwing) return;
    // Away from pickups, and from games and practices, where players throw hard anyway.
    const cost = d => (d.cls === 'semi' ? 3 : 0) + (hard(d.next) ? 1 : 0) + (hard(d.prev) ? 1 : 0);
    const day = info.filter(d=>!unavailable(d) || (daySubstitutions[d.dateStr] && !d.fixed)).filter(d=>throwsHard(d) && !d.isRest && !near(d) &&
      throwing.list.some(ex=>isHardThrow(ex) && throwFits({ hardThrows:true, throwStep:d.throwStep }, ex)))
      .sort((a, b)=> cost(a) - cost(b) || a.idx - b.idx)[0];
    if(day) day.hardThrows = true;
  }
  placeHardThrows();
  // Next to a hard day a speed day's landings get the small dose, even once it has started.
  const firstLanding = info.find(d=>d.landing);
  if(firstLanding && firstLanding.dateStr >= todayStr) firstLanding.filming = true;
  info.forEach(d=>{ if(planIsOpen(d.plan)) d.landingSmall = d.landingSmall || (d.landing && d.counts.red > 0 && isNearHardDay(d)); });
  // Days until the next practice, game or tournament day, up to `max`. An empty taper day
  // is not one of them; a practice inside a taper or recovery window is.
  function daysToNextSession(d, max){
    for(let i = 1; i < max; i++) if(sessionOn(addDays(d.dateStr, i))) return i;
    return max;
  }
  const isPractice = d => d.session === 'practice';
  const noOldPrehab = d => !!d.newPrehab && !catsForPlan('prevention').some(c=>c.key === HAMSTRING_CAT && c.list.some(ex=>d.newPrehab.indexOf(ex.id) < 0));
  // Everything about a day that rules Nordics out, apart from the next day's session.
  function canHaveNordics(d){
    const toEvent = daysToNextEvent(d);
    return !unavailable(d) && !d.isRest && !d.status.isOff && !changesDay(d) && !noOldPrehab(d) && !(toEvent !== null && toEvent <= NORDICS_BEFORE_EVENT) &&
      (d.status.source === 'manual' || (d.status.source === 'taper' && (isPractice(d) || isLeagueGame(d))));
  }
  function placePrehab(kind, catKey){
    const blockSize = prehabSize(catKey);
    if(!blockSize) return;   // your limits skip every exercise in the block
    const taken = info.filter(d=>d.prehab.indexOf(catKey) >= 0).map(d=>d.dateStr);
    let need = ((PREHAB_PER_WEEK[kind] || {})[phase] || 0) - taken.length;
    if(kind === 'hamstring'){
      if(phase === 'inseason' && info.filter(d=>!d.status.isOff && sessionOn(d.dateStr)).length >= BUSY_WEEK_SESSIONS) need = Math.min(need, 1 - taken.length);
      // A session on the neighbouring week's nearest day keeps this week's away from it.
      [addDays(dates[0], -1), addDays(dates[6], 1)].forEach(ds=>{
        if(planCache[ds] && (planCache[ds].prehab || []).indexOf(catKey) >= 0) taken.push(ds);
      });
    }
    // Arm care follows throwing on its day, and stays off the day before more of it. It takes no
    // notice of the other blocks or of which day is hard: a low check-in can move those, and
    // arm care it took out would come back on another day.
    const armScore = d => (info[d.idx + 1] && info[d.idx + 1].counts.skill > 0 ? 2 : 0) + (isSessionDay(d) ? 1 : 0) + (besides(d) + (d.landing ? LANDING_DRILLS : 0) > LONG_DAY ? 1 : 0) + (d.counts.red > 0 && d.counts.orange > 0 ? 3 : 0);
    // What a low check-in took out isn't owed.
    if(kind === 'arm') need -= info.filter(d=>{ const r = removedFrom(d); return !!r && r.armCare && (lowForArm(d) || r.back); }).length;
    const besides = d => plannedExercises(d) - (kind === 'arm' ? d.prehab.reduce((sum, k)=> sum + prehabSize(k), 0) : 0);
    const roomFor = d => besides(d) + blockSize <= (d.cls === 'semi' ? DAY_EXERCISE_BUDGET.pickup : DAY_EXERCISE_BUDGET.normal) + (kind === 'arm' ? ARM_CARE_OVER : 0);
    const isClear = d => taken.every(t=>Math.abs(daysBetween(t, d.dateStr)) >= PREHAB_GAP);
    const eligible = info.filter(d=> roomFor(d) && (kind === 'hamstring' ? canHaveNordics(d) && !isLeagueGame(d) && daysToNextSession(d, 2) >= 2
      : inUse(d) && !unavailable(d) && !d.isRest && !d.status.isOff && !isEventWindow(d.status) && !(kind === 'ankle' && isLeagueGame(d))));
    // Practices come first: the one with the most days clear after it, and not the evening
    // before a speed day if another will do.
    const score = d => kind === 'arm' ? armScore(d) : kind === 'hamstring'
      ? (inUse(d) ? 0 : FREE_DAY) + (info[d.idx + 1] && info[d.idx + 1].repeats ? BEFORE_REPEATS : 0) + (isPractice(d) ? -10 - daysToNextSession(d, 5) + (hasOn(1, d, 'red') ? 3 : 0) : (d.counts.orange > 0 ? -3 : 0) + (d.counts.red > 0 ? 2 : 0) + (hard(d.prev) ? -1 : 0))
      : (d.prehab.length ? 2 : 0) + (d.counts.red > 0 || d.counts.skill > 0 ? -1 : 0) + (isSessionDay(d) ? 1 : 0) +
        (d.counts.red > 0 && d.counts.orange > 0 ? 3 : 0);   // keep the long speed + lift day short
    const place = d => { d.prehab.push(catKey); taken.push(d.dateStr); need--; };
    while(need > 0){
      const options = eligible.filter(d=>d.prehab.indexOf(catKey) < 0 && isClear(d));
      if(!options.length) break;
      place(options.sort((a,b)=> score(a) - score(b) || a.idx - b.idx)[0]);
    }
    // A week with no day clear of the next session gets one short set after its last practice, or after its last game.
    if(kind === 'hamstring' && need > 0 && !info.some(d=>d.prehab.indexOf(catKey) >= 0)){
      const last = [isPractice, isLeagueGame].map(is=>info.filter(d=>is(d) && canHaveNordics(d) && isClear(d)).pop()).find(Boolean);
      if(last){ place(last); last.nordicShort = true; }
    }
  }
  placePrehab('hamstring', HAMSTRING_CAT);
  placePrehab('ankle', 'ankle_calf');
  placePrehab('arm', ARM_CARE);   // last, so it moves nothing else

  const heavyWeek = openDays.length <= 1 || (trimmed.orange + trimmed.red + trimmed.blue + trimmed.skill) > 0;

  // Two speed days in a row trimmed or lost to a sore spot: the next training day at full
  // strength gets a few build-up runs, so someone who is always a bit sore still runs fast
  // sometimes.
  function placeBuildUps(){
    let lost = speedDaysLostBefore(dates[0]);
    const allowed = !exerciseBlocked(findExercise(BUILD_UPS));
    info.forEach(d=>{
      if(d.status.isOff) return;
      if(lost >= SPEED_DAYS_LOST && allowed && !d.noField && !d.repeats && !d.counts.red && !changesDay(d) && !(d.back && !d.back.top) && !d.taper && d.cls === 'open' && !d.isRest && !unavailable(d) &&
        !hard(d.next) && !hard(d.prev) && !isReentryDay(d) && TRAINABLE.some(k=>d.counts[k] > 0) &&
        !info.some(x=>x.idx > d.idx && x.speedPart && x.counts.red > 0)){   // the week's other half comes first
        d.buildUps = true;
        lost = 0;
      }
      lost = speedDaysLost(lost, { red: d.counts.red, trimmed: changesDay(d), plan: d.plan, half: d.speedPart });
    });
  }
  placeBuildUps();

  // Flying sprints join a speed day clear of hard days, pickups and other speed days.
  // They take no units, so nothing else moves. A day already started is checked again but
  // never given any or more of them, and one that is over keeps what it had.
  function placeFlying(){
    info.forEach(d=>{
      if(!d.counts.red && !d.sharp) return;
      const before = d.idx ? info[d.idx - 1].counts : (planCache[addDays(d.dateStr, -1)] || {}).counts;
      const fresh = d.cls === 'open' && d.counts.red >= 2 && canSprint(d) && !hard(d.prev) && !(before && before.red > 0);
      const { reps, ex, note } = d.sharp ? sharpFlying(d, isMainEvent(d.status.event || {}) && !d.sharpOff && !sessionOn(addDays(d.dateStr, -1))) : halveFlying(d, flyingFor(d, { fresh, daysToEvent: daysToNextEvent(d) }));
      d.flyingEx = ex;
      const stored = d.plan ? d.plan.flying || 0 : reps, open = planIsOpen(d.plan), shown = d.plan && d.plan.shown;
      d.flying = open && reps ? Math.min(stored, reps) : stored;
      d.flyingOff = open && !reps;
      d.flyingNote = !d.flying || d.flyingOff || (shown && !shown.some(r=>isFlying(r.exId))) ? note : '';
    });
  }
  placeFlying();

  // A day the goal leaves with nothing on it is a rest day, so there is nothing to miss.
  if(goal) openDays.forEach(d=>{ if(!unavailable(d) && !inUse(d) && !d.buildUps && !d.topUp && !d.isRest) d.isRest = d.free = true; });

  // The counts here are the whole day. What a low check-in takes out comes off when the
  // exercises are built (see week.js), so the week is planned as if nothing was removed.
  return { days: info, unplaced: trimmed, targets:targetsRequested, totalGameLoad, highIntensityCount,
    heavyWeek, oneLift, openDayCount: openDays.length, offDayRatio: effectiveOffRatio, offDayCount,
    missedDays, missedInfo, lowWeeks, phase, progWeek, taperFor: (info.map(d=>d.taper).find(Boolean) || { event: null }).event, deload, minLifts,
    restDay: info.find(d=>d.isRest) || null };
}
