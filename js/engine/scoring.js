// Scoring: how much of the prescribed work was done, and which weeks and sessions count
// as training.
import { addDays, daysBetween, mondayOf, weekDates } from '../util.js';
import { activities, checklistCache, compliance, readinessCache, settings, todayStr } from '../storage/state.js';
import { getEventPhase } from './calendar.js';
import { oneLegLandingsOff } from './fitness-tests.js';
import { isAdvanced } from './limits.js';
import { getReadinessScale, isEasyScale } from './readiness.js';
import { isPostDay, isPostWeek } from './season.js';

// ---------- trained weeks ----------
// Taper and recovery days owe nothing, because resting then is the plan. `win` keeps a day
// excused after its tournament is deleted; asking the calendar excuses one added later.
export const inTournamentWindow = (d, c) => !!c.win || !!getEventPhase(d);
// Nor do the easy weeks after a season.
const owesNothing = (d, c) => isPostDay(d) || inTournamentWindow(d, c);
// What a past day counts as, for every screen and rule. The saved score stays as the version
// before trained weeks would write it, because two signed-in devices on different versions
// would otherwise keep overwriting each other.
export function scoreOn(d){
  const c = compliance[d];
  if(!c) return null;
  return c.status === 'missed' && owesNothing(d, c) ? Object.assign({}, c, { p:0, d:0, status:'none', op:0, od:0 }) : c;
}
// A day scored before trained weeks existed has no counts for speed and Prevention.
export const hasWorkCounts = c => c.vp !== undefined;
// The work a trained week is judged on, as [done, owed]. An outside lift excuses only that
// day's lifts. A practice in a taper still owes its warm-up; the tournament's own days owe
// nothing, even if they were set as games first.
export function workOn(d, c){
  const phase = getEventPhase(d);
  const owes = !isPostDay(d) && (c.status === 'played' ? !phase || phase.phase !== 'event' : !inTournamentWindow(d, c));
  const pair = (done, planned) => [done || 0, owes ? planned || 0 : done || 0];
  return { lifts: c.lift ? [0, 0] : pair(c.od, c.op), speed: pair(c.sd, c.sp), prevention: pair(c.vd, c.vp) };
}
export const sumPairs = pairs => pairs.reduce((s, [a, b])=> [s[0] + a, s[1] + b], [0, 0]);
// Weeks before Build, and before Advanced: 16 in all, with at least 8 of them in Build.
export const BUILD_WEEKS_REQUIRED = 8;
export const ADVANCED_WEEKS_REQUIRED = 16;
// Time only counts when it was trained: 75% of the week's lifts, speed and Prevention, at
// least half of each, on two days or more, with a lift or speed exercise among them.
export const TRAINED_WEEK = { share: 0.75, shareOfEach: 0.5, days: 2, onRecord: 6 };
// A day nobody scored can't count as trained. Tournament days never have a score, and `win`
// beside one shows it was there, even if it has been deleted since.
export const tournamentIn = dates => dates.some(d=>(compliance[d] && compliance[d].win) || getEventPhase(d));
// `ahead` is the days still to come, for a week that isn't over (see streak.js).
export const onRecord = (dates, ahead = []) => dates.filter(d=>compliance[d] || ahead.includes(d)).length >= TRAINED_WEEK.onRecord || (tournamentIn(dates) &&
  dates.filter(d=>compliance[d] || ahead.includes(d) || compliance[addDays(d, -1)] || compliance[addDays(d, 1)] || getEventPhase(d)).length >= TRAINED_WEEK.onRecord);

// ---------- acceleration and landing sessions ----------
// A landing session needs a one-leg landing, unless an unclean check has taken those out:
// two-foot landings alone don't prepare anyone for harder jumps. Without the day's ticks
// the score's own mark is all there is.
export const ONE_LEG_SLOT = ':prevention:landing:2';
function landedOn(d){
  const ticks = Array.from(checklistCache[d] || []);
  return !!compliance[d] && !!compliance[d].land && (!ticks.length || ticks.some(k=>k.endsWith(ONE_LEG_SLOT)) || oneLegLandingsOff(d));
}
const acceleratedOn = d => !!compliance[d] && !!compliance[d].acc;
// Weeks in Advanced don't need landings: it had no landing drills before Build existed. A week keeps the tier it was trained in, whatever
// the tier is now.
const advancedSpells = () => (settings.advancedBefore || []).concat(isAdvanced() && settings.tierUnlockedAt ? { from: settings.tierUnlockedAt } : []);
const during = (spells, d) => spells.some(x=>d >= x.from && (!x.to || d < x.to));
const wasAdvanced = d => during(advancedSpells(), d);
// Weeks in Advanced count as weeks in Build: they are harder.
const buildSpells = () => advancedSpells().concat(settings.buildBefore || [], settings.buildSince && settings.tier !== 'foundation' ? { from: settings.buildSince } : []);
// Whether a trained week had an acceleration session, or no room for one: none planned, in a
// week with a tournament or this many practices and games. A speed day lost to an Easy or
// sore-spot day is excused once, or an honest check-in would cost the whole week.
const FULL_OF_PRACTICE = 4;
const lowDay = d => { const band = getReadinessScale(readinessCache[d]); return !!band.spot || isEasyScale(band.scale); };
const weekBefore = dates => weekDates(addDays(dates[0], -7));
function hadAccelerations(dates, speedOwed){
  if(dates.some(acceleratedOn)) return true;
  if(speedOwed) return false;
  return tournamentIn(dates) || dates.filter(d=>compliance[d] && compliance[d].status === 'played').length >= FULL_OF_PRACTICE ||
    (dates.some(lowDay) && weekBefore(dates).some(acceleratedOn));
}
// Landing drills are planned every week, except that a tournament or a low day can leave
// none. One such week is excused.
const hadLandings = dates => dates.some(d=>landedOn(d) || wasAdvanced(d)) || ((tournamentIn(dates) || dates.some(lowDay)) && weekBefore(dates).some(landedOn));

const DAY_COMPLETE = 0.8, OLD_WEEK_FLOOR = 0.8;
// Whether a finished week counts, or null when it had nothing to do, and whether it had
// sprints and landings. A week with a day from before trained weeks keeps the rule it had:
// 80% of everything.
function judgeWeek(mondayStr){
  if(isPostWeek(mondayStr)) return null;
  const dates = weekDates(mondayStr), days = dates.filter(d=>compliance[d] && (compliance[d].p || compliance[d].vp));
  if(!days.length) return null;
  if(!days.every(d=>hasWorkCounts(compliance[d]))){
    const [done, planned] = sumPairs(days.map(d=>[compliance[d].d, compliance[d].p])), trained = done / planned >= OLD_WEEK_FLOOR;
    return { trained, sprints: trained, landings: trained };
  }
  const work = days.map(d=>workOn(d, compliance[d]));
  const each = ['lifts', 'speed', 'prevention'].map(k=>sumPairs(work.map(w=>w[k])));
  const [done, owed] = sumPairs(each);
  if(!owed) return null;
  const trainedDays = work.filter(w=>w.lifts[0] + w.speed[0] + w.prevention[0] > 0).length;
  const trained = onRecord(dates) && done / owed >= TRAINED_WEEK.share && each.every(([a, b])=> !b || a / b >= TRAINED_WEEK.shareOfEach) &&
    trainedDays >= TRAINED_WEEK.days && each[0][0] + each[1][0] > 0;
  return { trained, sprints: trained && hadAccelerations(dates, each[1][1]), landings: trained && hadLandings(dates) };
}
// Weeks that are over and started before that Monday, which is this week's unless given.
// Doses grow with the weeks that had the work they are for, and the gate with those that had
// both, or they would add up while a limit or the player leaves the sprints or jumps out.
export function foundationProgress(before){
  const first = mondayOf(settings.foundationStart), end = before && before < mondayOf(todayStr) ? before : mondayOf(todayStr);
  const mondays = Array.from(new Set(Object.keys(compliance).map(mondayOf))).filter(m => m >= first && m < end);
  const spells = buildSpells(), weeks = mondays.map(m=>{ const w = judgeWeek(m); return w && Object.assign(w, { gate: w.sprints && w.landings, build: during(spells, m) }); }).filter(v => v !== null);
  const count = test => weeks.filter(test).length;
  return { weeksLogged: weeks.length, adherentWeeks: count(w=>w.trained), sprintWeeks: count(w=>w.sprints), landingWeeks: count(w=>w.landings),
    gateWeeks: count(w=>w.gate), buildWeeks: count(w=>w.gate && w.build) };
}
// Trained weeks from one Monday up to another.
export const trainedWeeksIn = (from, to) => Array.from(new Set(Object.keys(compliance).filter(d=>d >= from && d < to).map(mondayOf))).filter(m=>(judgeWeek(m) || {}).trained).length;
// Finished weeks of training before the week a date is in, so what it decides cannot change
// partway through a week. A started or finished day keeps the numbers it had (see its plan).
export const progressBefore = dateStr => foundationProgress(mondayOf(dateStr));
export const weeksTrainedBefore = dateStr => progressBefore(dateStr).adherentWeeks;
// Days with at least half of their accelerations, or of their landing drills, done.
export function sessionsDone(){
  const days = Object.keys(compliance);
  return { accelerations: days.filter(acceleratedOn).length, landings: days.filter(landedOn).length };
}
// How many of the last eight weeks had a Nordic, and a Copenhagen. Their sets follow it, so
// they only go up for someone who does them, and start low again after a long break. Weeks
// still to come go by the last eight as they stand now.
const PREHAB_MEMORY_WEEKS = 8, HAMSTRING_SLOT = ':posterior_chain_prehab:';
export function prehabWeeksBefore(dateStr){
  const monday = mondayOf(dateStr < todayStr ? dateStr : todayStr), oldest = addDays(monday, -7 * PREHAB_MEMORY_WEEKS);
  const recent = Object.keys(checklistCache).filter(d=>d >= oldest && d < monday);
  const weeksWith = slot => new Set(recent.filter(d=>Array.from(checklistCache[d]).some(k=>k.endsWith(HAMSTRING_SLOT + slot))).map(mondayOf)).size;
  return { nordic: weeksWith(0), copenhagen: weeksWith(1) };
}
// Lifting days before the week a date is in, counting those with at least half the
// lifts ticked. Like the weeks above, it never changes partway through a week.
const didLifts = c => c.op > 0 && (c.od || 0) / c.op >= 0.5;
export function liftSessionsBefore(dateStr){
  const monday = mondayOf(dateStr);
  return Object.keys(compliance).filter(d=>d < monday && didLifts(compliance[d])).length;
}
// Before Build, and before Advanced: three-quarters of what 8 and 16 weeks of two lifts hold. Weeks
// alone would count the same for someone who lifts half as often.
export const BUILD_LIFTS_REQUIRED = 12, ADVANCED_LIFTS_REQUIRED = 24;
// Lifting days so far, counting a lift logged outside the app on a day that had one.
export const liftsDone = () => Object.keys(compliance).filter(d=>didLifts(compliance[d]) || compliance[d].lift).length;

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
// Whether a lift was logged by hand in place of the day's own.
export const liftedElsewhere = (dateStr, { op, od }) => op > 0 && !od && activities.some(a=>a.date === dateStr && isLiftActivity(a));
function complianceStatus(prescribed, done, isOff, dateStr){
  if(isOff) return 'off';
  if(!prescribed) return 'none';
  if(done / prescribed >= DAY_COMPLETE) return 'complete';
  if(done > 0) return 'partial';
  // Nothing checked. A logged activity that day is evidence the session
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
    if(liftedElsewhere(dateStr, rec)) rec.lift = true;
    if(source === 'taper' || source === 'recovery') rec.win = true;
  }
  const keys = Object.keys(rec);
  if(prev && keys.length === Object.keys(prev).length && keys.every(k=>prev[k] === rec[k])) return;
  compliance[dateStr] = rec;
  compliancePendingSave = true;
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
// Missed sessions trim volume rather than letting the generator keep prescribing against
// an assumption of full compliance. A week counts the ones in it and in the two weeks before
// it. So it looks the same when opened early as on its first morning, and none drops out of the
// count midweek, which would make the rest of the week bigger.
export function missedLoadMultiplier(monday = mondayOf(todayStr)){
  const from = addDays(monday, -14), end = addDays(monday, 7);
  const m = Object.keys(compliance).filter(d => d >= from && d < end && d < todayStr && scoreOn(d).status === 'missed').length;
  if(m >= 4) return { mult: 0.85, missed: m };
  if(m >= 2) return { mult: 0.93, missed: m };
  return { mult: 1.0, missed: m };
}
