// Scoring: test results, the gate to the Advanced tier, and how much of the
// prescribed work was done.
import { addDays, daysBetween, mondayOf, weekDates } from '../util.js';
import { activities, compliance, saveSettings, settings, tests, todayStr } from '../storage/state.js';
import { historyMode } from '../storage/sync.js';
import { getEventPhase } from './calendar.js';
import { isAdvanced } from './limits.js';

export function latestTest(){
  if(!tests.length) return null;
  return tests.slice().sort((a,b)=> b.date.localeCompare(a.date))[0];
}
// The shuttle target is yours to set, but only up to 75 s: a self-set 120 s
// target let the conditioning test pass without testing anything.
export const TEST_TARGETS = { relStrength: 1.5, jumpRatio: 1.2, shuttleMax: 75 };
export function evaluateTest(t){
  const out = {};
  const bw = t ? Number(t.bw) : 0;
  const oneRm = t ? Number(t.oneRm) : 0;
  const rel = (bw && oneRm) ? oneRm / bw : null;
  out.relStrength = {
    name: 'Relative strength (squat or trap-bar e1RM ÷ bodyweight)',
    value: rel ? rel.toFixed(2) + 'x' : null,
    target: '>= ' + TEST_TARGETS.relStrength + 'x',
    pass: rel != null && rel >= TEST_TARGETS.relStrength
  };
  const jump = t ? Number(t.jump) : 0;
  const ht = t ? Number(t.height) : 0;
  const jr = (jump && ht) ? jump / ht : null;
  out.jump = {
    name: 'Standing broad jump ÷ height',
    value: jr ? jr.toFixed(2) + 'x' : null,
    target: '>= ' + TEST_TARGETS.jumpRatio + 'x',
    pass: jr != null && jr >= TEST_TARGETS.jumpRatio
  };
  const land = t ? (!!t.landA && !!t.landB && !!t.landC) : false;
  out.landing = {
    name: 'Landing mechanics (quiet, no valgus, 3s stable stick)',
    value: t ? (land ? 'all three' : 'incomplete') : null,
    target: 'all three',
    pass: land
  };
  const sh = t ? Number(t.shuttle) : 0;
  const shT = Math.min(TEST_TARGETS.shuttleMax,
    t ? (Number(t.shuttleTarget) || Number(settings.shuttleTarget)) : Number(settings.shuttleTarget));
  out.conditioning = {
    name: '300-yard shuttle',
    value: sh ? sh.toFixed(1) + 's' : null,
    target: '<= ' + shT + 's',
    pass: !!sh && sh <= shT
  };
  return out;
}
// ---------- trained weeks ----------
// Taper and recovery days owe nothing, because resting then is the plan. `win` keeps a day
// excused after its tournament is deleted; asking the calendar excuses one added later.
const inTournamentWindow = (d, c) => !!c.win || !!getEventPhase(d);
// What a past day counts as, for every screen and rule. The saved score stays as the version
// before trained weeks would write it, because two signed-in devices on different versions
// would otherwise keep overwriting each other.
export function scoreOn(d){
  const c = compliance[d];
  if(!c) return null;
  return c.status === 'missed' && inTournamentWindow(d, c) ? Object.assign({}, c, { p:0, d:0, status:'none', op:0, od:0 }) : c;
}
// A day scored before trained weeks existed has no counts for speed and Prevention.
const hasWorkCounts = c => c.vp !== undefined;
// The work a trained week is judged on, as [done, owed]. An outside lift excuses only that
// day's lifts. A practice in a taper still owes its warm-up; the tournament's own days owe
// nothing, even if they were set as games first.
function workOn(d, c){
  const phase = getEventPhase(d);
  const owes = c.status === 'played' ? !phase || phase.phase !== 'event' : !inTournamentWindow(d, c);
  const pair = (done, planned) => [done || 0, owes ? planned || 0 : done || 0];
  return { lifts: c.lift ? [0, 0] : pair(c.od, c.op), speed: pair(c.sd, c.sp), prevention: pair(c.vd, c.vp) };
}
const sumPairs = pairs => pairs.reduce((s, [a, b])=> [s[0] + a, s[1] + b], [0, 0]);
// Time only counts when it was trained: 75% of the week's lifts, speed and Prevention, at
// least half of each, on two days or more, with a lift or speed exercise among them.
export const FOUNDATION_WEEKS_REQUIRED = 16;
export const TRAINED_WEEK = { share: 0.75, shareOfEach: 0.5, days: 2 };
const DAY_COMPLETE = 0.8, OLD_WEEK_FLOOR = 0.8;
// Whether a finished week counts, or null when it had nothing to do. A week with a day from
// before trained weeks keeps the rule it had: 80% of everything.
function weekTrained(mondayStr){
  const days = weekDates(mondayStr).filter(d=>compliance[d] && (compliance[d].p || compliance[d].vp));
  if(!days.length) return null;
  if(!days.every(d=>hasWorkCounts(compliance[d]))){
    const [done, planned] = sumPairs(days.map(d=>[compliance[d].d, compliance[d].p]));
    return done / planned >= OLD_WEEK_FLOOR;
  }
  const work = days.map(d=>workOn(d, compliance[d]));
  const each = ['lifts', 'speed', 'prevention'].map(k=>sumPairs(work.map(w=>w[k])));
  const [done, owed] = sumPairs(each);
  if(!owed) return null;
  const trainedDays = work.filter(w=>w.lifts[0] + w.speed[0] + w.prevention[0] > 0).length;
  return done / owed >= TRAINED_WEEK.share && each.every(([a, b])=> !b || a / b >= TRAINED_WEEK.shareOfEach) &&
    trainedDays >= TRAINED_WEEK.days && each[0][0] + each[1][0] > 0;
}
// Weeks that are over and started before that Monday, which is this week's unless given.
export function foundationProgress(before){
  const first = mondayOf(settings.foundationStart), end = before && before < mondayOf(todayStr) ? before : mondayOf(todayStr);
  const mondays = Array.from(new Set(Object.keys(compliance).map(mondayOf))).filter(m => m >= first && m < end);
  const verdicts = mondays.map(weekTrained).filter(v => v !== null), adherent = verdicts.filter(Boolean).length;
  return { weeksLogged: verdicts.length, adherentWeeks: adherent, timeMet: adherent >= FOUNDATION_WEEKS_REQUIRED };
}
// Finished weeks of training before the week a date is in, so what it decides cannot change
// partway through a week. A started or finished day keeps the number it had (`weeks` in its plan).
export const weeksTrainedBefore = dateStr => foundationProgress(mondayOf(dateStr)).adherentWeeks;
// Days with at least half of their accelerations, or of their landing drills, done.
export function sessionsDone(){
  const scores = Object.values(compliance);
  return { accelerations: scores.filter(c=>c.acc).length, landings: scores.filter(c=>c.land).length };
}
// Lifting days before the week a date is in, counting those with at least half the
// lifts ticked. Like the weeks above, it never changes partway through a week.
export function liftSessionsBefore(dateStr){
  const monday = mondayOf(dateStr);
  return Object.keys(compliance).filter(d=>d < monday && compliance[d].op > 0 && (compliance[d].od || 0) / compliance[d].op >= 0.5).length;
}
export function tierGateStatus(){
  const prog = foundationProgress();
  const t = latestTest();
  const ev = evaluateTest(t);
  const keys = ['relStrength','jump','landing','conditioning'];
  const failing = keys.filter(k => !ev[k].pass);
  const retestDue = t ? addDays(t.date, 35) : null;
  const retestOverdue = t ? (todayStr > addDays(t.date, 42)) : false;
  return {
    prog, test: t, ev, failing,
    testsPass: t != null && failing.length === 0,
    eligible: prog.timeMet && t != null && failing.length === 0,
    retestDue, retestOverdue
  };
}
export async function maybeAutoUnlockTier(){
  if(isAdvanced() || historyMode() !== 'save') return false;
  const g = tierGateStatus();
  if(g.eligible){
    settings.tier = 'advanced';
    settings.tierUnlockedAt = todayStr;
    await saveSettings();
    return true;
  }
  return false;
}

// ---------- compliance / missed-session detection ----------
// An unchecked prescribed day that was never explicitly marked off used to have
// zero downstream effect: checklistCache only fed the progress ring. Past days
// now get a compliance snapshot, which feeds recovery-week detection and a
// rolling volume nudge so the generator stops assuming full prior compliance.
export function activityOnDate(dateStr){
  return activities.find(a => a.date === dateStr) || null;
}
// An activity you called a lift. Its type is free text, or the watch's own word for it.
export const isLiftActivity = a => /lifting|\blifts?\b|\bweights?\b|weight ?training|strength|\bgym\b/i.test(a.type || '');
function complianceStatus(prescribed, done, isOff, dateStr){
  if(isOff) return 'off';
  if(!prescribed) return 'none';
  if(done / prescribed >= DAY_COMPLETE) return 'complete';
  if(done > 0) return 'partial';
  // Nothing checked. A synced/logged activity that day is evidence the session
  // happened and just was not ticked off, so it is not counted as missed.
  if(activityOnDate(dateStr)) return 'external';
  return 'missed';
}
// The checklist is date-keyed, so the last two weeks can be scored even if the
// app was not opened for a while. Dates from before the migration only ever had
// six unambiguous days of checks, so nothing older than that gets re-scored.
export const SNAPSHOT_WINDOW = 13;
export function canSnapshot(dateStr){
  if(dateStr >= todayStr) return false;
  const age = daysBetween(dateStr, todayStr);
  if(age <= 0 || age > SNAPSHOT_WINDOW || dateStr < settings.foundationStart) return false;
  const since = settings.checklistDateKeyedSince;
  return !since || dateStr >= addDays(since, -6);
}
export let compliancePendingSave = false;
export function setCompliancePendingSave(on){ compliancePendingSave = on; }
// `extra.played` marks a Medium-or-harder game or practice day: the session
// itself is the day's work, so it scores as done in full ("played") and the
// optional recovery rows cannot turn it into a missed session. A casual
// Chill/Light pickup day is still scored on its prescribed work. `op`/`od`
// (lift exercises prescribed/done) are what the strength wave reads.
// An Easy day only offers easy work (`extra.easy`), so with nothing ticked it is not
// scored: resting when you feel that bad is not a missed session.
// The other fields are what a trained week counts: speed (`sp`/`sd`) and Prevention
// (`vp`/`vd`) exercises prescribed/done, and, only when true, an acceleration or landing
// session done (`acc`, `land`), lifts done outside the app (`lift`) and a tournament window
// (`win`). A day first scored before those existed never gets them, so its week keeps its verdict.
export function snapshotCompliance(dateStr, prescribed, done, isOff, source, extra){
  if(!canSnapshot(dateStr)) return;
  // A tournament or tryout day is the hardest training of the block. Logging it
  // as a missed session because the auto-added mobility work went unticked
  // would invert the signal it is supposed to carry, so event days are not
  // scored at all.
  if(source === 'event') return;
  // Days scored before plans were frozen keep the score they had: re-scoring
  // them against a plan rebuilt by today's rules would rewrite history again.
  if(settings.plansSince && dateStr < settings.plansSince && compliance[dateStr]) return;
  const x = extra || {};
  const played = !!x.played && !isOff;
  const status = played ? 'played' : complianceStatus(prescribed, done, isOff, dateStr);
  const rested = x.easy && !done && !played && !isOff;
  const rec = rested ? { p: 0, d: 0, status: 'none', op: 0, od: 0 }
    : { p: prescribed, d: played ? prescribed : done, status, op: x.op || 0, od: x.od || 0 };
  const prev = compliance[dateStr];
  if(!prev || hasWorkCounts(prev)){
    ['sp', 'sd', 'vp', 'vd'].forEach(k=>{ rec[k] = isOff ? 0 : x[k] || 0; });
    if(x.acc) rec.acc = true;
    if(x.land) rec.land = true;
    if(rec.op > 0 && !rec.od && activities.some(a=>a.date === dateStr && isLiftActivity(a))) rec.lift = true;
    if(source === 'taper' || source === 'recovery') rec.win = true;
  }
  const keys = Object.keys(rec);
  if(prev && keys.length === Object.keys(prev).length && keys.every(k=>prev[k] === rec[k])) return;
  compliance[dateStr] = rec;
  compliancePendingSave = true;
}
export function missedInWindow(days){
  const cutoff = addDays(todayStr, -days);
  return Object.keys(compliance).filter(d => d >= cutoff && d < todayStr && scoreOn(d).status === 'missed').length;
}
// How much of the work a trained week counts was done. Days logged as an outside activity are
// left out, and days from before those counts existed go by everything they had.
export function adherenceInWindow(days){
  const cutoff = addDays(todayStr, -days);
  const [done, owed] = sumPairs(Object.keys(compliance).filter(d => d >= cutoff && d < todayStr && compliance[d].status !== 'external').map(d=>{
    const c = scoreOn(d);
    return hasWorkCounts(c) ? sumPairs(Object.values(workOn(d, c))) : [c.d || 0, c.p || 0];
  }));
  return owed ? done / owed : null;
}
// A rolling missed-session count trims volume rather than letting the generator
// keep prescribing against an assumption of full compliance.
export function missedLoadMultiplier(){
  const m = missedInWindow(14);
  if(m >= 4) return { mult: 0.85, missed: m, label: 'trimmed 15%' };
  if(m >= 2) return { mult: 0.93, missed: m, label: 'trimmed 7%' };
  return { mult: 1.0, missed: m, label: null };
}
