// Everything the app remembers: today's date, settings, games, events, check-ins,
// ticks, frozen plans and logs, with the functions that load and save each one.
import { ORDERED_DAYS } from '../data.js';
import { addDays, dayOfWeekName, isDate, isObj, toISODate } from '../util.js';
import { allLocalKeys, dropStravaCopies, hasClaudeStorage, isStravaKey, metaGet, metaSet, safeParse, storageAPI } from './local.js';

// Both move forward when the app is left open past midnight (rollOverToNewDay).
export let todayDate = new Date();
export let todayStr = toISODate(todayDate);
export function setToday(date){ todayDate = date; todayStr = toISODate(date); }

// ---------- state ----------
export let checklistCache = {};   // dateStr -> Set of slotKeys
export let overridesCache = {};   // dateStr -> { slotKey: exerciseId }
export let dateStatusCache = {};  // dateStr -> {level, kind, off, removed, lowOn, was, kept, keptWeek, beside, locked} manual per-date settings, persistent (the last four only on a day marked off, see changeDay in engine/week.js)
export let events = [];           // [{id, name, type, start, end, prepDays, recoveryDays, pointLength, main, taperDays}], see engine/calendar.js
export let readinessCache = {};   // dateStr -> check-in (see DEFAULT_READINESS)
export let hurtDays = new Set();   // dateStrs, see saveHurt
export let compliance = {};       // dateStr -> {p:prescribed, d:done, status, op/od: lift exercises prescribed/done, ...} (see snapshotCompliance)
export let planCache = {};        // dateStr -> frozen prescription (see freezeDay) or null
export let overloadLog = {};      // dateStr -> { slotKey: {exId, w, reps, rpe} }
export let tests = [];            // [{id, date, bw, height, sprint, jump, season, landing:{by, drills, box}, landA, landB, landC}], see engine/fitness-tests.js
export let activities = [];       // [{id, date, type, min, hr, kcal, source, name}]
export let progressionStart = null;
// The first day that can count against a new player, as long as `foundationStart` can't say it: UNFINISHED until setup is
// done, and then the day it was, until the server has confirmed that the account has no training. '' for everyone else.
export const UNFINISHED = '9999-12-31';
export let scoresFrom = '';
let lockedDays = {};
export let lockedDayPrescriptions = {};
export let daySubstitutions = {};
// Worked out by engine/progression.js from the state above; cleared when that changes.
export let progPauseMemo = {};
export let progWeekMemo = {};
export function clearProgressionMemo(){ progPauseMemo = {}; progWeekMemo = {}; }

// Other modules can read these but not reassign them, so they do it through here.
export function setEvents(list){ events = list; }
export function setScoresFrom(dateStr){ scoresFrom = dateStr; }
export function setActivities(list){ activities = list; }
export function resetDayCaches(){ checklistCache = {}; overridesCache = {}; dateStatusCache = {}; readinessCache = {}; planCache = {}; }

const DEFAULT_SETTINGS = {
  seasonPhase: 'auto',
  tier: 'foundation',
  tierUnlockedAt: null,     // Advanced's; `buildSince` is Build's, and `buildBefore` and `advancedBefore` list earlier spells
  tierManualOverride: false,
  foundationStart: null,
  bodyweight: 165,
  height: 70,
  avgPointLength: 90,       // measured on-field stints run about two minutes; 45 s undershot
  restDay: 'auto',          // 'auto' or a weekday name; a game on that day always wins
  checklistDateKeyedSince: null
};
export let settings = Object.assign({}, DEFAULT_SETTINGS);

// A check-in. `feel` and `freshness` are 1-5 with 5 best, so freshness 5 is not sore at
// all. `soreWhere` is 'all', 'leg' (one spot in the hip, leg or foot) or 'upper' (one spot
// anywhere else), and `cause` is 'neither', 'pain' or 'ill'. The watch's numbers after
// them are only charted. Nothing is filled in, so a blank never looks like an answer.
export const DEFAULT_READINESS = { logged:false, feel:null, freshness:null, soreWhere:null, cause:null,
  watchScore:null, sleep:null, hrv:null, restingHr:null, avgStress:null, sessionRpe:null, note:'' };

// A device on the previous version writes Strava's keys back empty, so empty ones go with the next
// save, or the two devices would take turns.
function dropStravaKeys(){
  const keys = Object.keys(settings).filter(isStravaKey), inUse = keys.some(k=>settings[k]);
  keys.forEach(k=>{ delete settings[k]; });
  return inUse;
}
export async function loadSettings(){
  const r = await storageAPI.get('settings2');
  settings = Object.assign({}, DEFAULT_SETTINGS, safeParse(r, {}, 'settings2', isObj));
  dropStravaCopies();   // after reading, which keeps a copy of settings it can't read
  const hadKeys = dropStravaKeys(), isNew = !isDate(settings.foundationStart);
  if(isNew) settings.foundationStart = todayStr;
  if(isNew || hadKeys) await saveSettings();
}
export async function saveSettings(){ await storageAPI.set('settings2', JSON.stringify(settings)); }

export async function loadDayChecklist(dateStr){
  const res = await storageAPI.get('check:' + dateStr);
  checklistCache[dateStr] = new Set(safeParse(res, [], 'check:' + dateStr, Array.isArray));
}
export async function saveDayChecklist(dateStr){
  await storageAPI.set('check:' + dateStr, JSON.stringify(Array.from(checklistCache[dateStr] || [])));
}
export async function loadDayOverrides(dateStr){
  const res = await storageAPI.get('swap:' + dateStr);
  overridesCache[dateStr] = safeParse(res, {}, 'swap:' + dateStr, isObj);
}
export async function saveDayOverrides(dateStr){
  await storageAPI.set('swap:' + dateStr, JSON.stringify(overridesCache[dateStr] || {}));
}
// A day's prescription is frozen once the day is in the past, or once anything
// on it has been ticked or logged, so later changes (a tournament added, next
// week's games entered, the tier unlocked) re-plan only the days still ahead.
// Before, every render rebuilt every day from current settings: finished days
// were rewritten and scored against work nobody saw, and a workout already in
// progress could change under you. Rows keep the default exercise, not a
// swap, so swaps stay separate and can still be reset to Auto. The tier is kept
// because it sets how much of each lift the day had (see engine/lifting.js).
// `counts` and `rows` are the day at full size, whatever the check-in said, so the
// week always counts the whole day as used and nothing taken out is owed again. The
// check-in is applied on top (see engine/check-in.js) for as long as the day lasts.
// Once it is over, `scale` keeps the check-in's level, `spot` or `upper` that
// a sore spot was logged (below or above the hip), `back` how it was eased after time away (see time-away.js), and `shown` the
// exercises left, if any went, so editing that check-in later changes nothing.
// Version 1 plans hold what was left after the check-in, and are shown as they are.
// `did` is the exercise each tick was for, by slot, so a limit, swap or check-in changed later never
// credits another one. `whole` is the rows as they were before injury limits, on a day still ahead that
// they changed; a row standing in for one of those has its slot as `from` (see limitLiveDays in engine/week.js). `not` is a saved swap the day didn't use.
const isPlan = p => isObj(p) && isObj(p.counts) && Array.isArray(p.rows);
export async function loadDayPlan(dateStr){
  if(planCache[dateStr] !== undefined) return planCache[dateStr];
  const res = await storageAPI.get('plan:' + dateStr);
  planCache[dateStr] = safeParse(res, null, 'plan:' + dateStr, isPlan);
  return planCache[dateStr];
}
// Prevention is stored as green, the color it had before it was split from Recovery: the
// version before the split can't start with a color it doesn't know, and another signed-in
// device may still be on it. Build's jumps are too: as red ones they would count toward a
// trained week in the version before them, but not in this one. Whoever reads a row takes
// the color from its category.
export const storedRows = rows => rows.map(r=>({ slotKey:r.slotKey, exId:r.baseExId || r.ex.id, color:r.color === 'prevention' || r.catKey === 'build_jumps' ? 'green' : r.color, catKey:r.catKey,
  occurrence:r.occurrence, orderRank:r.orderRank, orderIndex:r.orderIndex, ...(r.from && r.from !== r.slotKey ? { from:r.from } : {}), ...(r.not ? { not:r.not } : {}) }));
const finished = (d, rows) => Object.assign({ scale: d.readinessScale ? d.readinessScale.scale : 1 },
  d.readinessScale && d.readinessScale.spot ? { spot: true } : {}, d.readinessScale && d.readinessScale.upper ? { upper: true } : {},
  d.back ? { back: d.back } : {}, d.fullRows && d.fullRows !== rows ? { shown: storedRows(rows) } : {});
// Whether the check-in still applies to a day, rather than being settled.
export const planIsOpen = plan => !plan || (plan.v >= 2 && plan.scale === undefined);
// How far throwing had built up is kept only for a day that has some.
const throwsOn = plan => plan.rows.some(r=>r.catKey === 'throwing_power');
// Settles a day that was started or locked, once it is over.
export async function finishDay(d, rows){
  const plan = planCache[d.dateStr];
  if(!plan || plan.preview || !planIsOpen(plan)) return;
  Object.assign(plan, finished(d, rows));
  if(plan.flying && d.flying) plan.flying = d.flying;   // may be fewer than when it was locked
  if(d.landingSmall) plan.landingSmall = true;
  if(throwsOn(plan)) plan.throwStep = d.throwStep;
  if((d.taperShare || 1) < 1) plan.taper = d.taperShare; else delete plan.taper;
  if(d.deload) plan.deload = true; else delete plan.deload;
  delete plan.whole;
  await storageAPI.set('plan:' + d.dateStr, JSON.stringify(plan));
}
// `preview` keeps the plan in memory only, while the player's newest history is
// still on its way (see historyMode in sync.js); a real freeze replaces it.
export async function freezeDay(d, rows, why, preview){
  if(!d || d.status.isOff) return;
  const stored = planCache[d.dateStr];
  if(stored && !stored.preview){
    // A day stored with harder lifts, or a heavier week, than it shows: what is ticked was the easier one.
    if(why !== 'started' || !stored.lifts && !d.newLifts || stored.lifts === d.lifts) return;
    if(d.newLifts){
      stored.rows = storedRows(d.fullRows || rows);
      if(stored.whole) stored.whole = withLiftsOf(stored.whole, stored.rows);
    }
    stored.lifts = d.lifts;
    await storageAPI.set('plan:' + d.dateStr, JSON.stringify(stored));
    return;
  }
  const plan = planFor(d, rows, why);
  planCache[d.dateStr] = plan;
  if(preview){ plan.preview = true; return; }
  await storageAPI.set('plan:' + d.dateStr, JSON.stringify(plan));
}
// The prescription to store for a day.
export function planFor(d, rows, why){
  const plan = { v:2, why, tier: settings.tier, counts: Object.assign({}, d.planned || d.counts), prehab: (d.prehab || []).slice(), rest: !!d.isRest,
    rows: storedRows(d.fullRows || rows) };
  // The trained weeks its doses came from, its lifting step, what the warm-up is for, how many Nordics,
  // flying sprints and jumps, and whether its landings are the small dose, so nothing later rewords the day.
  if(d.weeks !== undefined) plan.weeks = d.weeks;
  ['sprintWeeks', 'landingWeeks'].forEach(k=>{ if(d[k] !== undefined && d[k] !== d.weeks) plan[k] = d[k]; });
  if(d.lifts && plan.rows.some(r=>r.color === 'orange')) plan.lifts = d.lifts;
  if(d.session) plan.session = d.session;
  if(d.nordicSets) plan.nordicSets = d.nordicSets;
  if(d.groinSets && d.groinSets !== d.nordicSets) plan.groinSets = d.groinSets;
  if(d.nordicShort) plan.nordicShort = true;
  if(d.flying) plan.flying = d.flying;
  if(d.speedPart) plan.speedPart = d.speedPart;
  if(d.jumps) plan.jumps = d.jumps;
  if(d.landingSmall) plan.landingSmall = true;
  if(throwsOn(plan)) plan.throwStep = d.throwStep;
  if((d.taperShare || 1) < 1) plan.taper = d.taperShare;
  if(d.deload) plan.deload = true;
  if(d.goal !== undefined) plan.goal = d.goal;   // the step up to Competitive it was planned on (see engine/goals.js)
  if(d.free) plan.free = true;                    // a rest day only because the goal left it empty
  if(why === 'past') Object.assign(plan, finished(d, rows));
  else if(d.gymRows && JSON.stringify(d.gymRows) !== JSON.stringify(plan.rows)) plan.whole = d.gymRows;   // on a day without a gym
  return plan;
}
// Planned rows with the lifts of others in place of their own, for when the player is on easier ones now.
export function withLiftsOf(whole, rows){
  const isLift = r => r.color === 'orange', at = whole.findIndex(isLift);
  return at < 0 ? whole : whole.slice(0, at).concat(rows.filter(isLift), whole.slice(at).filter(r=>!isLift(r)));
}
export const savePlan = dateStr => storageAPI.set('plan:' + dateStr, JSON.stringify(planCache[dateStr]));
// Ticks or unticks exercises, on a day already stored. `done` is what was done in each slot, or null.
export async function saveTicks(dateStr, done){
  const plan = planCache[dateStr], set = checklistCache[dateStr] || (checklistCache[dateStr] = new Set());
  Object.keys(done).forEach(slotKey=>{ if(done[slotKey]) set.add(slotKey); else set.delete(slotKey); });
  if(plan){
    plan.did = Object.assign({}, plan.did, done);
    Object.keys(plan.did).forEach(k=>{ if(!plan.did[k]) delete plan.did[k]; });
    if(!plan.preview) await savePlan(dateStr);
  }
  await saveDayChecklist(dateStr);
}
// Saves the player's swap for a row, or null for the planned exercise. On a row already ticked, it is what was done.
export async function saveSwap(dateStr, row, exId){
  const swaps = overridesCache[dateStr] || (overridesCache[dateStr] = {}), plan = planCache[dateStr];
  if(exId) swaps[row.slotKey] = exId; else delete swaps[row.slotKey];
  await saveDayOverrides(dateStr);
  if(plan) plan.rows.concat(plan.shown || []).forEach(r=>{ if(r.slotKey === row.slotKey) delete r.not; });
  if(didOn(dateStr, row.slotKey)) await saveTicks(dateStr, { [row.slotKey]: exId || row.baseExId });
  else if(plan && !plan.preview) await savePlan(dateStr);
}
// The exercise a ticked slot was ticked for. Nothing for one ticked in an older version.
export const didOn = (dateStr, slotKey) => (checklistCache[dateStr] || new Set()).has(slotKey) && ((planCache[dateStr] || {}).did || {})[slotKey] || null;
// Forgets results that were only worked out for the screen, before scoring for real.
export async function dropPreviews(){
  Object.keys(planCache).forEach(d=>{ if(planCache[d] && planCache[d].preview) delete planCache[d]; });
  clearProgressionMemo();
  await loadCompliance();
}
export async function unfreezeDay(dateStr){
  if(!planCache[dateStr]) return;
  planCache[dateStr] = null;
  await storageAPI.remove('plan:' + dateStr);
}
// The checklist used to be keyed by weekday name and never cleared, so last
// Monday's ticks showed up on every Monday. One-time move onto real dates: each
// weekday's ticks go to its most recent past occurrence (the only date they can
// honestly describe); swaps also carry forward to the upcoming occurrence.
export async function migrateWeekdayChecklists(){
  if(settings.checklistDateKeyedSince) return;
  const legacy = {};
  for(const wd of ORDERED_DAYS){
    const p = await storageAPI.get('progress:' + wd);
    const o = await storageAPI.get('overrides:' + wd);
    if(!p && !o) continue;
    legacy[wd] = { progress: p ? p.value : null, overrides: o ? o.value : null };
    const checks = safeParse(p, [], 'progress:' + wd, Array.isArray);
    const swaps = safeParse(o, {}, 'overrides:' + wd, isObj);
    let past = todayStr;
    while(dayOfWeekName(past) !== wd) past = addDays(past, -1);
    if(checks.length) await storageAPI.set('check:' + past, JSON.stringify(checks));
    if(Object.keys(swaps).length){
      await storageAPI.set('swap:' + past, JSON.stringify(swaps));
      if(past !== todayStr) await storageAPI.set('swap:' + addDays(past, 7), JSON.stringify(swaps));
    }
  }
  if(!hasClaudeStorage && Object.keys(legacy).length){
    metaSet('legacy_weekday_checklists', legacy);
    for(const wd of Object.keys(legacy)){ await storageAPI.remove('progress:' + wd); await storageAPI.remove('overrides:' + wd); }
  }
  settings.checklistDateKeyedSince = todayStr;
  await saveSettings();
}
export async function loadDateStatus(dateStr){
  if(dateStatusCache[dateStr] !== undefined) return dateStatusCache[dateStr];
  const res = await storageAPI.get('daystatus2:' + dateStr);
  const val = safeParse(res, {level:0, off:false}, 'daystatus2:' + dateStr, isObj);
  dateStatusCache[dateStr] = val;
  return val;
}
export async function saveDateStatus(dateStr, val){
  const prev = dateStatusCache[dateStr] || {level:0, off:false};
  dateStatusCache[dateStr] = val;
  clearProgressionMemo();
  await storageAPI.set('daystatus2:' + dateStr, JSON.stringify(val));
  // Changing a day's own game or day-off setting is an explicit edit of that
  // day, so its frozen plan gives way and the day is rebuilt from the new setting.
  if((prev.level || 0) !== (val.level || 0) || prev.kind !== val.kind || !!prev.off !== !!val.off){
    await loadDayPlan(dateStr);
    await unfreezeDay(dateStr);
    await dropLock(dateStr);
  }
}
// Saves a changed day whole: its status, its swap or null, and the workout it goes back to, or null to
// plan it again (see changeDay in engine/week.js).
export async function saveDay(dateStr, status, swap, plan, locked){
  dateStatusCache[dateStr] = status;
  clearProgressionMemo();
  if(swap || daySubstitutions[dateStr]){
    if(swap) daySubstitutions[dateStr] = swap; else delete daySubstitutions[dateStr];
    await saveDaySubstitutions();
  }
  await storageAPI.set('daystatus2:' + dateStr, JSON.stringify(status));
  if(plan){ planCache[dateStr] = plan; await savePlan(dateStr); } else await unfreezeDay(dateStr);
  if(locked) await setLock(dateStr, plan.counts); else await dropLock(dateStr);
}
// Saves what a new check-in takes out of a day already changed.
export async function saveRemoved(dateStr, lowOn, removed){
  const swap = daySubstitutions[dateStr], status = Object.assign({}, dateStatusCache[dateStr]);
  delete status.lowOn; delete status.removed;
  if(lowOn) status.lowOn = lowOn;
  if(swap){ daySubstitutions[dateStr] = Object.assign({}, swap, { removed: removed || {} }); await saveDaySubstitutions(); }
  else if(removed) status.removed = removed;
  await saveDateStatus(dateStr, status);
}
// What a low check-in took out of a day before it was swapped, marked off or given another level.
export const removedOn = dateStr => (daySubstitutions[dateStr] || dateStatusCache[dateStr] || {}).removed || null;
export async function loadEvents(){
  const res = await storageAPI.get('events');
  events = safeParse(res, [], 'events', Array.isArray).filter(e => isObj(e) && isDate(e.start) && isDate(e.end));
}
export async function saveEvents(){
  clearProgressionMemo();
  await storageAPI.set('events', JSON.stringify(events));
}
// Readiness defaults are NOT treated as a log. An unlogged day returns
// {logged:false}, which getReadinessScale reads as "no data" (full training),
// and which keeps the check-in button showing as un-logged.
export async function loadReadiness(dateStr){
  if(readinessCache[dateStr] !== undefined) return readinessCache[dateStr];
  const res = await storageAPI.get('readiness:' + dateStr);
  const stored = safeParse(res, null, 'readiness:' + dateStr, isObj);
  const val = stored ? Object.assign({}, DEFAULT_READINESS, stored, {logged: stored.logged !== false}) : Object.assign({}, DEFAULT_READINESS);
  readinessCache[dateStr] = val;
  return val;
}
// `repeats` marks repeat sprints a low check-in took out (see logCheckIn in engine/week.js). It
// outlasts a change of answers, and does nothing while they leave the day at full size.
export async function saveReadiness(dateStr, val){
  const note = String(val.note || '').trim().slice(0, 1000);
  readinessCache[dateStr] = Object.assign({}, DEFAULT_READINESS, val, {note, logged:true}, (readinessCache[dateStr] || {}).repeats ? {repeats:true} : {});
  await storageAPI.set('readiness:' + dateStr, JSON.stringify(readinessCache[dateStr]));
}
// Undoes a first check-in: its answers go, and numbers, notes and effort stay for the next one.
export async function takeBackReadiness(dateStr){
  const { watchScore, sleep, hrv, restingHr, avgStress, sessionRpe, note } = Object.assign({}, DEFAULT_READINESS, readinessCache[dateStr]);
  readinessCache[dateStr] = Object.assign({}, DEFAULT_READINESS, { watchScore, sleep, hrv, restingHr, avgStress, sessionRpe, note });
  await storageAPI.set('readiness:' + dateStr, JSON.stringify(readinessCache[dateStr]));
}
// The days something was skipped or stopped because it hurt, or a limit was set (see engine/streak.js). Each is a key of its own: in the
// check-in, a skip on a device with no signal could undo an ill or pain check-in from another one, and in a list of all
// of them, two devices could lose a day.
export function loadHurtDays(){ hurtDays = new Set(allLocalKeys().filter(k=>k.indexOf('hurt:') === 0).map(k=>k.slice(5)).filter(isDate)); }
export async function saveHurt(dateStr, on){
  if(hurtDays.has(dateStr) === on) return;
  // Only the device that said it takes it back: another one may have meant it.
  if(!on && metaGet('hurtFrom', null) !== dateStr) return;
  metaSet('hurtFrom', on ? dateStr : null);
  if(on){ hurtDays.add(dateStr); await storageAPI.set('hurt:' + dateStr, 'true'); }
  else { hurtDays.delete(dateStr); await storageAPI.remove('hurt:' + dateStr); }
}
export async function clearReadiness(dateStr){
  readinessCache[dateStr] = Object.assign({}, DEFAULT_READINESS);
  await storageAPI.set('readiness:' + dateStr, JSON.stringify(readinessCache[dateStr]));
}
export async function saveProgressionStart(dateStr){
  progressionStart = dateStr;
  clearProgressionMemo();
  await storageAPI.set('progressionStart', progressionStart);
}
export async function loadProgressionStart(){
  const res = await storageAPI.get('progressionStart');
  const valid = !!(res && isDate(res.value));
  progressionStart = valid ? res.value : todayStr;
  if(!valid) await storageAPI.set('progressionStart', progressionStart);
  return progressionStart;
}
export async function loadLockedDays(){
  const res = await storageAPI.get('lockedDays');
  lockedDays = safeParse(res, {}, 'lockedDays', isObj);
  const res2 = await storageAPI.get('lockedDayPrescriptions');
  lockedDayPrescriptions = safeParse(res2, {}, 'lockedDayPrescriptions', isObj);
}
async function saveLockedDays(){
  await storageAPI.set('lockedDays', JSON.stringify(lockedDays));
  await storageAPI.set('lockedDayPrescriptions', JSON.stringify(lockedDayPrescriptions));
}
export async function loadDaySubstitutions(){
  const res = await storageAPI.get('daySubstitutions');
  daySubstitutions = safeParse(res, {}, 'daySubstitutions', isObj);
}
async function saveDaySubstitutions(){
  await storageAPI.set('daySubstitutions', JSON.stringify(daySubstitutions));
}
// Locking stores the day's exact exercises (a frozen plan), not just its
// counts, so a locked day keeps the same workout as well as the same size.
// The counts are for the version before this one, which still reads them.
export async function lockDay(dateStr, dayInfo, rows){
  if(dayInfo.status.isOff) return;
  await setLock(dateStr, dayInfo.planned || dayInfo.counts);
  await freezeDay(dayInfo, rows, 'locked');
}
async function setLock(dateStr, counts){
  lockedDays[dateStr] = true;
  lockedDayPrescriptions[dateStr] = {
    orange: counts.orange || 0,
    red: counts.red || 0,
    blue: counts.blue || 0,
    skill: counts.skill || 0,
    green: counts.green || 0
  };
  await saveLockedDays();
}
async function dropLock(dateStr){
  if(!lockedDays[dateStr] && !lockedDayPrescriptions[dateStr]) return;
  delete lockedDays[dateStr];
  delete lockedDayPrescriptions[dateStr];
  await saveLockedDays();
}
// Whether anything on a day is ticked or has a logged set.
// A slot's logged set, if it was for this exercise. One for another exercise there, such as one a limit
// has replaced since, is kept under a key of its own.
export const setLogged = (dateStr, slotKey, exId) => { const log = overloadLog[dateStr] || {}, own = log[slotKey]; return own && own.exId === exId ? own : log[slotKey + '=' + exId] || null; };
export async function logSet(dateStr, slotKey, exId, set){
  const log = overloadLog[dateStr] || (overloadLog[dateStr] = {}), own = log[slotKey];
  if(own && own.exId !== exId) log[slotKey + '=' + own.exId] = own;
  delete log[slotKey + '=' + exId];
  if(set) log[slotKey] = Object.assign({ exId }, set);
  else if(!own || own.exId === exId) delete log[slotKey];
  await saveOverload();
}
export const dayStarted = dateStr => (checklistCache[dateStr] || new Set()).size > 0 || Object.keys(overloadLog[dateStr] || {}).length > 0;
// Unlocking releases only a plan the lock itself froze, on a day still ahead with nothing done;
// a day that is past or already started stays as it was.
export async function unlockDay(dateStr){
  await dropLock(dateStr);
  if(planCache[dateStr] && planCache[dateStr].why === 'locked' && dateStr >= todayStr && !dayStarted(dateStr)) await unfreezeDay(dateStr);
}
// Only with a stored workout: without one there is nothing to keep, and the day is still planned.
export function isDayLocked(dateStr){ return lockedDays[dateStr] === true && !!planCache[dateStr]; }

// Compliance, overload, tests and activities are each ONE stored document
// keyed by date, rather than one record per date — a 16-week adherence gate
// needs to read the whole history at once, and 70+ storage reads on load
// is not a reasonable way to do that.
export const RETAIN_DAYS = 400;
function pruneByDate(obj){
  const cutoff = addDays(todayStr, -RETAIN_DAYS);
  Object.keys(obj).forEach(k=>{ if(k < cutoff) delete obj[k]; });
}
export async function loadCompliance(){
  const r = await storageAPI.get('compliance');
  compliance = safeParse(r, {}, 'compliance', isObj);
  Object.keys(compliance).forEach(k=>{ if(!isObj(compliance[k])) delete compliance[k]; });
  pruneByDate(compliance);
}
export async function saveCompliance(){ await storageAPI.set('compliance', JSON.stringify(compliance)); }
export async function loadOverload(){
  const r = await storageAPI.get('overload');
  overloadLog = safeParse(r, {}, 'overload', isObj);
  Object.keys(overloadLog).forEach(k=>{ if(!isObj(overloadLog[k])) delete overloadLog[k]; });
  pruneByDate(overloadLog);
}
// What you log shows whether you were away, which the strength wave reads.
export async function saveOverload(){
  clearProgressionMemo();
  await storageAPI.set('overload', JSON.stringify(overloadLog));
}
export async function loadTests(){
  const r = await storageAPI.get('tests');
  tests = safeParse(r, [], 'tests', Array.isArray).filter(t => isObj(t) && isDate(t.date));
}
export async function saveTests(){ await storageAPI.set('tests', JSON.stringify(tests)); }
export async function loadActivities(){
  const r = await storageAPI.get('activities');
  activities = safeParse(r, [], 'activities', Array.isArray).filter(a => isObj(a) && isDate(a.date));
  if(activities.length > 250) activities = activities.slice(-250);
}
export async function saveActivities(){
  clearProgressionMemo();
  await storageAPI.set('activities', JSON.stringify(activities));
}
