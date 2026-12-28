// The fitness tests, the landing check and the gates to Build and Advanced: what a result means, when
// the next one is due, and when it is safe to take. The rules are in
// docs/training-principles.md ("The gates to Build and Advanced" and "Fitness tests").
import { addDays, daysBetween, formatShort } from '../util.js';
import { compliance, events, saveSettings, settings, tests, todayStr } from '../storage/state.js';
import { historyMode } from '../storage/sync.js';
import { checkedSinceLeaving, JUMP_SESSIONS_REQUIRED, jumpSessions } from './build.js';
import { getEffectiveStatus, getEventPhase, taperOn } from './calendar.js';
import { activeSeasonPhase, isPostDay } from './season.js';
import { isHardDay, isNearHardDay } from './hard-days.js';
import { liftByStep } from './lifting.js';
import { isAdvanced, isBuild, legsLimited } from './limits.js';
import { changesDay, hasUpperSpot } from './readiness.js';
import { ADVANCED_LIFTS_REQUIRED, ADVANCED_WEEKS_REQUIRED, BUILD_LIFTS_REQUIRED, BUILD_WEEKS_REQUIRED, foundationProgress, liftsDone, sessionsDone } from './scoring.js';
import { inMainTaper } from './taper.js';
import { afterSeason, timeAwayToday } from './time-away.js';
import { refreezeLiveDays } from './week.js';

// ---------- the landing check ----------
// `legs` marks a drill done on each leg.
export const CHECK_DRILLS = [
  { key:'snap', name:'Snap-down', how:'Stand tall on your toes, arms overhead. Drop fast into a quarter squat and freeze.' },
  { key:'broad', name:'Broad jump', how:'Jump forward off both feet, only as far as you can control, and land on both.' },
  { key:'hop', name:'One-leg hop', legs:true, how:'Hop a short way forward and land on the same leg.' },
  { key:'bound', name:'Sideways bound', legs:true, how:'Push off one leg and land about half a metre to the side on the other.' },
  { key:'stop', name:'Three-step stop', how:'Run in at moderate speed and stop within three steps, hips low.' }
];
// Only for the step to Advanced, and only after five clean drills: nothing before it has drops.
export const BOX_DRILLS = [
  { key:'box2', name:'Step off 30 cm', how:'Step off, without jumping up, and land on both feet. No higher than 30 cm.' },
  { key:'box1', name:'Step off 15 cm', legs:true, how:'Step off and land on one leg. No higher than 15 cm.' }
];
export const JUDGES = [
  { key:'partner', label:'Someone who watched me' },
  { key:'video-other', label:'Someone else, from slow-motion video' },
  { key:'video-me', label:'Me, from slow-motion video' }
];
const RETEST_DAYS = 14, LOW_LANDING_SESSIONS = 2;
// What a set of answers comes to: 'unclean' as soon as one drill wasn't, 'clean' once all
// were, or null while some are still to do.
export function drillsResult(drills, answers){
  const given = drills.map(x=>(answers || {})[x.key]);
  return given.some(v=>v === false) ? 'unclean' : given.every(v=>v === true) ? 'clean' : null;
}
export function landingResult(t){
  const l = (t && t.landing) || {}, box = drillsResult(BOX_DRILLS, l.box), five = drillsResult(CHECK_DRILLS, l.drills);
  return { check: five === 'clean' && box === 'unclean' ? 'unclean' : five, box: five === 'clean' ? box : null };
}
// The last landing check up to a date. If two devices logged one on the same day, one that
// wasn't clean counts.
export function lastCheck(date){
  const rank = t => t.date + (landingResult(t).check === 'unclean' ? '1' : '0');
  return tests.filter(t=>t.date <= date && landingResult(t).check).sort((a, b)=> rank(a).localeCompare(rank(b))).pop() || null;
}
export function uncleanCheck(date){
  const last = lastCheck(date);
  return last && landingResult(last).check === 'unclean' ? last : null;
}
export const retestOn = check => addDays(check.date, RETEST_DAYS);
// What the plan goes by. A clean check gives jumps back the day after, so a pass never adds
// work to the day it was logged on, and one that wasn't takes them out at once.
export const uncleanFor = date => uncleanCheck(date) || uncleanCheck(addDays(date, -1));
// Landings change the day after, either way.
export const landingsKeptSmall = date => !!uncleanCheck(addDays(date, -1));
// Whether Foundation's one-leg landings are out, from the day after an unclean check until
// two weeks and two landing sessions later. A week from now, the sessions are taken as done.
export function oneLegLandingsOff(date){
  const check = uncleanCheck(addDays(date, -1));
  if(!check) return false;
  if(date < retestOn(check)) return true;
  if(date >= addDays(todayStr, 7)) return false;
  return Object.keys(compliance).filter(d=>d > check.date && d < date && compliance[d].land).length < LOW_LANDING_SESSIONS;
}
// Whether the box drills were clean since a date and before another. A check from before they existed was judged
// on three points, and only a clean one set all three.
export const checkCleanSince = (from, before) => tests.some(t=>t.date >= from && t.date < before && landingResult(t).check === 'clean');
export const boxCleanSince = (from, before) => tests.some(t=>t.date >= from && t.date < before && t.landA && t.landB && t.landC);

// ---------- the gates to Build and Advanced ----------
export const LANDING_SESSIONS_REQUIRED = 12;
const latest = spells => spells.map(x=>x.to).sort().pop();
// What a stage asks for and how far that has got. Going back a stage asks for a new check,
// or opening the app again would undo it.
export function gateTo(stage){
  const advanced = stage === 'advanced', prog = foundationProgress(), landings = sessionsDone().landings;
  const weeksNeeded = advanced ? ADVANCED_WEEKS_REQUIRED : BUILD_WEEKS_REQUIRED, sessionsMet = landings >= LANDING_SESSIONS_REQUIRED;
  const weeksMet = prog.gateWeeks >= weeksNeeded && (!advanced || prog.buildWeeks >= BUILD_WEEKS_REQUIRED);
  const last = lastCheck(todayStr), result = landingResult(last), left = latest((settings.advancedBefore || []).concat(advanced ? [] : settings.buildBefore || []));
  const clean = result.check === 'clean' && (!advanced || result.box === 'clean');
  const jumps = jumpSessions(), lifts = liftsDone(), liftsNeeded = advanced ? ADVANCED_LIFTS_REQUIRED : BUILD_LIFTS_REQUIRED;
  return { stage, prog, weeksNeeded, weeksMet, lifts, liftsNeeded, liftsMet: lifts >= liftsNeeded, landings, sessionsMet, jumps, jumpsMet: !advanced || jumps >= JUMP_SESSIONS_REQUIRED, last, clean, checkMet: clean && !(left && last.date <= left) };
}
// Weeks in Build may have had none of its jumps, so Advanced asks for some.
export const ready = gate => gate.weeksMet && gate.liftsMet && gate.sessionsMet && gate.jumpsMet;
// The way to the next stage. In Advanced, the one just passed.
export const tierGateStatus = () => gateTo(isAdvanced() || isBuild() ? 'advanced' : 'build');
// The box drills are open only to someone the weeks and sessions have made ready for them.
export const boxOpen = () => isAdvanced() || (isBuild() && ready(tierGateStatus()));

// Starts the next stage the day after the check, so passing never replaces the workout under
// way and a mistake can still be corrected. After a season it waits until the player is back to full training. The override used to give Advanced; whoever used
// it and hasn't met the gate since moves to Build. Gives the stage that started, or false.
export async function maybeAutoUnlockTier(){
  if(historyMode() !== 'save') return false;
  if(isAdvanced()){
    if(!settings.tierManualOverride) return false;
    const gate = gateTo('advanced');
    if(gate.weeksMet && gate.sessionsMet && gate.clean){ settings.tierManualOverride = false; await saveSettings(); return false; }
    await goBackTo('build');
    return 'build-instead';
  }
  const gate = tierGateStatus();
  if(!ready(gate) || !gate.checkMet || gate.last.date >= todayStr || afterSeason() || inMainTaper(todayStr)) return false;
  if(gate.stage === 'advanced'){ liftByStep(); settings.tierUnlockedAt = todayStr; }
  else settings.buildSince = todayStr;
  settings.tier = gate.stage;
  settings.tierManualOverride = false;
  await saveSettings();
  return gate.stage;
}
// Skips the weeks and sessions, not the landing check: see stepsWait in build.js.
export async function overrideToBuild(){
  settings.tier = 'build';
  settings.buildSince = todayStr;
  settings.tierManualOverride = true;
  await saveSettings();
}
export async function goBackTo(stage){
  const from = settings.tierUnlockedAt || todayStr;
  if(isAdvanced()) settings.advancedBefore = (settings.advancedBefore || []).concat({ from, to: todayStr });
  const since = settings.buildSince || (isAdvanced() ? from : todayStr);
  if(stage === 'foundation') settings.buildBefore = (settings.buildBefore || []).concat({ from: since, to: todayStr });
  settings.buildSince = stage === 'foundation' ? null : since;
  settings.tier = stage;
  settings.tierManualOverride = false;
  await saveSettings();
  await refreezeLiveDays();
}

// ---------- results ----------
// Results from before the sprint and the landing drills only have a broad jump to show.
const newResults = () => tests.filter(t=>t.sprint || landingResult(t).check).sort((a, b)=>a.date.localeCompare(b.date));
export const resultToday = () => tests.find(t=>t.date === todayStr && (t.sprint || t.landing || t.season)) || null;
// The entry to save. The version before this one copies `bw` and `height` into settings, and
// lets reactive jumps back after a long break when all three `land` marks are there.
export function makeResult(old, { sprint, jump, landing }){
  const boxClean = landingResult({ landing }).box === 'clean';
  return Object.assign({ id: 't_' + Date.now() }, old, { date: todayStr, bw: settings.bodyweight, height: settings.height, season: activeSeasonPhase(todayStr),
    sprint: sprint || null, jump: jump || null, landing: landing || null, landA: boxClean, landB: boxClean, landC: boxClean });
}

// ---------- when ----------
export const FIRST_TEST_WEEKS = 4;
const NEW_SEASON_DAYS = 56, LONGEST_GAP_DAYS = 112, EVENT_CLEAR_DAYS = 7, CLEAR_DAY_SEARCH = 14;
const earlyWeeks = () => isAdvanced() || isBuild() ? null : foundationProgress().gateWeeks;
const isEarly = () => !lastCheck(todayStr) && earlyWeeks() !== null && earlyWeeks() < FIRST_TEST_WEEKS;
const waitsToReturn = back => !!back && (!!back.level || back.weeks > 0 || back.hurt || back.wait || (back.noJumps && todayStr < back.checkFrom && (lastCheck(todayStr) || {}).date !== todayStr));
const nearEvent = date => !!getEventPhase(date) || !!taperOn(date) || events.some(ev=>ev.start > date && daysBetween(date, ev.start) <= EVENT_CLEAR_DAYS);
// The next day with no hard day beside it and no tournament near.
export function nextClearDay(){
  for(let i = 1; i <= CLEAR_DAY_SEARCH; i++){
    const date = addDays(todayStr, i), status = getEffectiveStatus(date);
    if(!status.isOff && !nearEvent(date) && ![-1, 0, 1].some(n=>isHardDay(getEffectiveStatus(addDays(date, n))))) return date;
  }
  return null;
}
// Why no test or landing check should be taken today, or ''. `d` is today in the week's plan.
// Easing back is read from the player's history: a rest day's plan doesn't have it.
export function testsClosed(d){
  if(historyMode() === 'wait') return 'Your training history is still loading.';
  if(isEarly()) return 'Tests open after ' + FIRST_TEST_WEEKS + ' trained weeks with sprints and landings. You have ' + earlyWeeks() + '.';
  if(legsLimited()) return 'Tests wait while a limit is set on your legs, or a leg exercise is skipped.';
  if(d.status.isOff) return 'Today is marked off.';
  if(changesDay(d) || hasUpperSpot(d)) return 'Not today: your check-in changed the day. Test when you feel fresh.';
  const check = uncleanCheck(todayStr);
  if(check && check.date < todayStr && todayStr < retestOn(check)) return 'Your last landing check wasn\'t clean. Retest from ' + formatShort(retestOn(check)) + '.';
  if(isPostDay(todayStr)) return 'Tests wait until your easy weeks are over and you have eased back in.';
  if(waitsToReturn(timeAwayToday().back) || d.justBack) return 'Tests wait until you have eased back in.';
  if(nearEvent(todayStr)) return 'No tests in the ' + EVENT_CLEAR_DAYS + ' days before a tournament or while you rest up for it, or until you have recovered from it.';
  if(isNearHardDay(d)){
    const clear = nextClearDay();
    return 'Not on or next to a hard practice or game: tired legs land badly. ' + (clear ? 'Your next clear day is ' + formatShort(clear) + '.' : 'You have no clear day in the next two weeks. Skip a practice to make one.');
  }
  return '';
}
// What is due, or null: 'retest', 'build', 'box', 'back', 'first' or 'season'.
export function testsDue(){
  if(isEarly() || isPostDay(todayStr)) return null;
  const back = timeAwayToday().back;
  const check = lastCheck(todayStr), since = t => daysBetween(t.date, todayStr);
  if(uncleanCheck(todayStr)) return todayStr >= retestOn(check) ? 'retest' : null;
  if(back && back.noJumps && !back.passed) return todayStr >= back.checkFrom ? 'back' : null;
  const gate = tierGateStatus();
  if(!isAdvanced() && !gate.checkMet && (!check || since(check) >= RETEST_DAYS)){
    if(ready(gate)) return gate.stage === 'advanced' ? 'box' : 'build';
    if(isBuild() && !checkedSinceLeaving(addDays(todayStr, 1))) return 'build';
  }
  const last = newResults().pop();
  if(!last || !check) return 'first';
  return since(last) >= LONGEST_GAP_DAYS || (since(last) >= NEW_SEASON_DAYS && last.season && last.season !== activeSeasonPhase(todayStr)) ? 'season' : null;
}
const DUE_NOTES = {
  first: 'Your first landing check and tests are due.',
  season: 'It is time to repeat your landing check and tests.',
  retest: 'Your landing retest is due.',
  build: 'A clean landing check is what is left before Build\'s harder work.',
  box: 'You have the weeks and sessions for Advanced. The landing check, box drills included, is what is left.',
  back: 'The landing check that brings back harder jumps is due.'
};
export const dueNote = due => DUE_NOTES[due] || '';
// Whether today is the day to take what is due: a speed day at full size.
export const isTestDay = d => d.dateStr === todayStr && d.counts.red > 0 && !!testsDue() && !testsClosed(d);
