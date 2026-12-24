// Scoring: test results, the gate to the Advanced tier, and how much of the
// prescribed work was done.
import { addDays, daysBetween, mondayOf } from '../util.js';
import { activities, compliance, saveSettings, settings, tests, todayStr } from '../storage/state.js';
import { historyMode } from '../storage/sync.js';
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
// Adherence gate: only weeks where >=80% of prescribed work was completed
// advance the 10-week clock. Weeks below that do not count — the point of the
// time requirement is time actually trained, not time elapsed.
export const FOUNDATION_WEEKS_REQUIRED = 10;
const ADHERENCE_FLOOR = 0.8;
function weeklyComplianceRollup(){
  const byWeek = {};
  Object.keys(compliance).forEach(d=>{
    const c = compliance[d];
    if(!c || !c.p) return;
    const m = mondayOf(d);
    if(!byWeek[m]) byWeek[m] = {p:0, d:0, missed:0};
    byWeek[m].p += c.p;
    byWeek[m].d += c.d;
    if(c.status === 'missed') byWeek[m].missed++;
  });
  return byWeek;
}
// `before` counts only the weeks that started earlier than that Monday.
export function foundationProgress(before){
  const byWeek = weeklyComplianceRollup();
  const weeks = Object.keys(byWeek).filter(m => m >= mondayOf(settings.foundationStart) && (!before || m < before)).sort();
  let adherent = 0;
  weeks.forEach(m=>{ if(byWeek[m].d / byWeek[m].p >= ADHERENCE_FLOOR) adherent++; });
  return { weeksLogged: weeks.length, adherentWeeks: adherent, timeMet: adherent >= FOUNDATION_WEEKS_REQUIRED };
}
// Finished weeks of training before the week a date is in. What it decides cannot
// change partway through a week, and a finished day keeps what it had.
export const weeksTrainedBefore = dateStr => foundationProgress(mondayOf(dateStr)).adherentWeeks;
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
function complianceStatus(prescribed, done, isOff, dateStr){
  if(isOff) return 'off';
  if(!prescribed) return 'none';
  if(done / prescribed >= ADHERENCE_FLOOR) return 'complete';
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
  if(prev && prev.p === rec.p && prev.d === rec.d && prev.status === rec.status && prev.op === rec.op && prev.od === rec.od) return;
  compliance[dateStr] = rec;
  compliancePendingSave = true;
}
export function missedInWindow(days){
  const cutoff = addDays(todayStr, -days);
  return Object.keys(compliance).filter(d => d >= cutoff && d < todayStr && compliance[d].status === 'missed').length;
}
export function adherenceInWindow(days){
  const cutoff = addDays(todayStr, -days);
  let p = 0, dn = 0;
  Object.keys(compliance).forEach(d=>{
    if(d < cutoff || d >= todayStr) return;
    const c = compliance[d];
    if(!c.p) return;
    p += c.p; dn += c.d;
  });
  return p ? dn / p : null;
}
// A rolling missed-session count trims volume rather than letting the generator
// keep prescribing against an assumption of full compliance.
export function missedLoadMultiplier(){
  const m = missedInWindow(14);
  if(m >= 4) return { mult: 0.85, missed: m, label: 'trimmed 15%' };
  if(m >= 2) return { mult: 0.93, missed: m, label: 'trimmed 7%' };
  return { mult: 1.0, missed: m, label: null };
}
