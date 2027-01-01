// Training goals: Competitive, Regular or Light, which is how much a week holds and never which
// exercises a player is ready for. Moving up adds sessions one step at a time. The rules are in
// docs/training-principles.md ("Training goals").
import { addDays, isDate, isObj, mondayOf, weekDates } from '../util.js';
import { checklistCache, compliance, overloadLog, planCache, saveSettings, scoresFrom, settings, todayStr, UNFINISHED } from '../storage/state.js';
import { historyMode } from '../storage/sync.js';
import { getEventPhase, taperOn } from './calendar.js';
import { deloadsUntil } from './deload.js';
import { limits, limitsActive } from './limits.js';
import { lowWeeksBefore } from './readiness.js';
import { tournamentIn, trainedWeeksIn } from './scoring.js';
import { isPostWeek } from './season.js';
import { easedWeeks, isAway, standings } from './time-away.js';

// The most a week holds at each step up to Competitive, which has none of these limits. `busy` is how
// many days with a practice, game or tournament leave no conditioning. Light's second lift, outside the season,
// is a short one: 5 units are a session of 3 and one of 2 (see liftKindsFor in lifting.js).
const GOAL_STEPS = [
  { lifts: 2, liftUnits: 5, inSeasonLifts: 1, blueUnits: 1, busy: 1, easy: true },    // Light
  { lifts: 2, inSeasonLifts: 1, blueUnits: 1, busy: 1, easy: true },
  { lifts: 2, inSeasonLifts: 1, blueUnits: 3, busy: 2, skillUnits: 2, skillDays: 1 },   // Regular
  { lifts: 2, inSeasonLifts: 2, blueUnits: 3, busy: 2 }
];
const NO_LIMITS = GOAL_STEPS.length;
export const GOALS = [
  { key: 'competitive', label: 'Competitive', step: NO_LIMITS },
  { key: 'regular', label: 'Regular', step: 2 },
  { key: 'light', label: 'Light', step: 0 }
];
const stepOfGoal = key => (GOALS.find(g=>g.key === key) || GOALS[0]).step;

// ---------- which step a week is on ----------
// Two settings, so that a device that was offline can't undo the player's choice when it writes down a
// week. `goalPicks` is each choice and the Monday it starts. `goalSteps` has each change of step, the
// last week written down (`noted`) and the choices it was worked out from (`of`). Nothing is saved
// until a player chooses.
const datedList = (items, ok) => (Array.isArray(items) ? items : []).filter(x=>isObj(x) && isDate(x.from) && ok(x));
const goalPicks = () => datedList(settings.goalPicks, x=>GOALS.some(o=>o.key === x.goal));
// What is written down, as far as it was worked out from the choices as they are now.
function goalNotes(){
  const picks = goalPicks(), g = settings.goalSteps;
  if(!picks.length) return null;
  const known = isObj(g) && isDate(g.noted) ? g : { steps: [], noted: picks[0].from, of: [] }, of = datedList(known.of, ()=>true);
  const n = [...picks, ...of].findIndex((_, k)=>{ const a = picks[k] || {}, b = of[k] || {}; return a.from !== b.from || a.goal !== b.goal; });
  const changed = n < 0 ? null : [picks[n], of[n]].filter(Boolean).map(x=>x.from).sort()[0] || null;
  const until = changed && changed <= known.noted ? addDays(changed, -7) : known.noted;
  return { picks, steps: datedList(known.steps, x=>x.step >= 0 && x.step <= NO_LIMITS && x.from <= until), noted: until };
}
const lastBy = (items, monday) => items.filter(x=>x.from <= monday).pop();
export const goalOn = monday => (lastBy(goalPicks(), monday) || { goal: GOALS[0].key }).goal;
export const hasGoal = monday => !!lastBy(goalPicks(), monday);
// The choice that hasn't started yet, or null.
export const nextGoal = () => goalPicks().find(x=>x.from > mondayOf(todayStr)) || null;

// What a goal left free: a week on fewer sessions than Competitive, as far as is written down.
export const goalLeavesFree = monday => hasGoal(monday) && (lastBy((goalNotes() || { steps: [] }).steps, monday) || { step: NO_LIMITS }).step < NO_LIMITS;

const LIMIT_WAITS = 28;   // days a step waits for an injury limit. One kept for good must not hold a player back
// Easing back and deloads come from walking the whole history, so both are worked out once for a run of weeks.
const walks = last => {
  let eased, deloads;
  return { eased: monday => (eased = eased || easedWeeks()).has(monday), deload: monday => (deloads = deloads || deloadsUntil(last)).indexOf(monday) >= 0 };
};
// Why a week can't have one more step, or '': what the week holds, how the player is as it starts, and
// whether they have trained since the last step. Weeks to come count as trained.
function stepWaits(monday, since, walk){
  const now = mondayOf(todayStr), before = addDays(monday, -7), phases = weekDates(monday).map(d=>(getEventPhase(d) || {}).phase);
  const trained = before >= now || trainedWeeksIn(before, monday) > 0;
  if(weekDates(monday).some(taperOn) || phases.includes('taper') || phases.includes('event')) return 'a tournament to pass';
  if(phases.includes('recovery') && !trained) return 'the days after a tournament to pass';
  if(isPostWeek(monday)) return 'the easy weeks after your season to pass';
  if(monday <= addDays(now, 7) && limitsActive()){
    const set = [limits().since, settings.limitsRaisedOn].filter(isDate).sort().pop();
    if(!set || addDays(set, LIMIT_WAITS) > monday) return 'your injury limits to be cleared, or four weeks with the same ones';
  }
  if(lowWeeksBefore(monday) > 0) return 'fewer low check-ins';
  if(walk.eased(monday)) return 'you to finish easing back';
  if(monday <= now){
    const st = standings([monday])[monday];
    if(st && (st.ill || st.hurt)) return 'you to be well again';
    if(st && isAway(st)) return 'you to be back';
  }
  if(walk.deload(monday)) return 'a lighter week to pass';
  return trained || (tournamentIn(weekDates(before)) && (!since || trainedWeeksIn(since, monday) > 0)) ? '' : 'a week you trained';
}
function goalStepAfter(step, monday, since, walk){
  const wanted = stepOfGoal(goalOn(monday));
  return step >= wanted ? wanted : stepWaits(monday, since, walk) ? step : step + 1;
}
// The steps up to a week, with what isn't written down yet worked out.
function goalStepsUntil(monday){
  const g = goalNotes();
  if(!g) return [];
  const steps = g.steps.slice(), walk = walks(monday);
  for(let m = addDays(g.noted, 7); m <= monday; m = addDays(m, 7)){
    const last = steps[steps.length - 1] || { step: NO_LIMITS }, step = goalStepAfter(last.step, m, last.from, walk);
    if(step !== last.step) steps.push({ from: m, step });
  }
  return steps;
}
const goalStepOn = monday => (lastBy(goalStepsUntil(monday), monday) || { step: NO_LIMITS }).step;
// Writes the steps down as their weeks start, so that a late tick or a new event can't change one
// partway through.
export async function noteGoalSteps(){
  const g = goalNotes(), now = mondayOf(todayStr);
  if(!g || g.noted >= now || historyMode() !== 'save') return;
  settings.goalSteps = { steps: goalStepsUntil(now), noted: now, of: g.picks };
  await saveSettings();
}

// ---------- choosing ----------
// A choice starts today if this is a Monday with nothing done yet, or the player is new.
const startedToday = () => (checklistCache[todayStr] || new Set()).size > 0 || Object.keys(overloadLog[todayStr] || {}).length > 0;
export const goalStarts = () => {
  const now = mondayOf(todayStr);
  return !startedToday() && (todayStr === now || scoresFrom === UNFINISHED || (historyMode() !== 'wait' && !Object.keys(compliance).length)) ? now : addDays(now, 7);
};
export async function chooseGoal(key){
  const from = goalStarts(), picks = goalPicks().filter(x=>x.from < from);
  if((picks[picks.length - 1] || { goal: GOALS[0].key }).goal !== key) picks.push({ from, goal: key });
  settings.goalPicks = picks;
  await saveSettings();
  await noteGoalSteps();
}

// ---------- what it means for a week ----------
// The limits for a week, or null for all of Competitive.
export function goalLimits(monday, inSeason){
  const step = goalStepOn(monday), s = GOAL_STEPS[step];
  return s ? { step, lifts: inSeason ? s.inSeasonLifts : s.lifts, liftUnits: s.liftUnits || 99, blueUnits: s.blueUnits, busy: s.busy, easy: !!s.easy, skillUnits: s.easy ? 1 : s.skillUnits || 99, skillDays: s.easy ? 1 : s.skillDays || 99 } : null;
}
// Trained weeks as throwing counts them. Light has no hard throwing, so only the weeks since the last
// spell of it do.
export function throwWeeksBefore(monday, weeks){
  const had = goalStepsUntil(monday).filter(x=>x.from <= monday), last = had.map(x=>!!(GOAL_STEPS[x.step] || {}).easy).lastIndexOf(true);
  return last < 0 ? weeks : had[last + 1] ? Math.min(weeks, trainedWeeksIn(had[last + 1].from, monday)) : 0;
}
// A finished day that a version without goals planned in full. Nothing on it was ticked, so it is
// planned again for the goal the player had: its rest would otherwise count as missed.
export const plannedWithoutGoal = date => {
  const plan = planCache[date];
  return !!plan && plan.why === 'past' && plan.goal === undefined && !(checklistCache[date] || new Set()).size;
};
// Moving up, for the goal's card: how many steps are left, when the next comes and what it waits for,
// or null.
export function goalProgress(){
  const now = mondayOf(todayStr), next = addDays(now, 7), last = addDays(now, 84), steps = goalStepsUntil(last);
  const step = (lastBy(steps, now) || { step: NO_LIMITS }).step, left = stepOfGoal(goalOn(now)) - step;
  if(left <= 0) return null;
  const ahead = (steps.find(x=>x.from > now) || { from: null }).from;
  return { left, next: ahead, waits: ahead === next ? '' : stepWaits(next, null, walks(next)) };
}
