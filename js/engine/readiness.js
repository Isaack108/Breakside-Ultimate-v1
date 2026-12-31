// Turns a daily check-in into how much of the session to do, and looks back over
// recent ones.
import { addDays } from '../util.js';
import { DEFAULT_READINESS, planCache, readinessCache } from '../storage/state.js';

// ---------- what a check-in makes of the day ----------
// Two answers decide: how you feel and how sore you are, 1-5 with 5 best. Nothing from a
// watch does, because its scores are unpublished formulas and how a player feels tracks
// training better. A day with no check-in is a full one: no data is not bad data.
// Lighter and Easy also take exercises out, and so does one sore spot: see check-in.js.
const LIGHTER = 0.67, EASY = 0.4;
const DAY_BANDS = [
  { scale:1.0, label:'Full' },
  { scale:LIGHTER, label:'Lighter' },
  { scale:EASY, label:'Easy' }
];
function bandAt(scale, spot, upper = false){
  const band = DAY_BANDS.find(b=>b.scale === scale) || DAY_BANDS[0];
  return Object.assign({}, band, { spot, upper });
}
export const isLighterScale = scale => scale <= LIGHTER && scale > EASY;
export const isEasyScale = scale => scale <= EASY;
export const isTrimmed = d => d.readinessScale.scale <= LIGHTER;
export const hasSoreSpot = d => !!d.readinessScale.spot;
// One sore spot above the hip, which could be the throwing arm: no hard throwing or arm care.
export const hasUpperSpot = d => !!d.readinessScale.upper;
// Whether the check-in changes the day at all, and whether it takes sprints out of it.
export const changesDay = d => isTrimmed(d) || hasSoreSpot(d);
// The first days back after time away or illness are Lighter or Easy, unless the check-in
// already makes them lower (see time-away.js).
export function lowerBand(band, level){
  const scale = level === 'easy' ? EASY : LIGHTER;
  return band.scale <= scale ? band : Object.assign(bandAt(scale, band.spot, band.upper), { source:'back', note:'' });
}
// A day that is over keeps the level it had, whatever its check-in says now.
export function settledScale(plan, band){
  const spot = !!plan.spot, upper = !!plan.upper;
  return band.scale === plan.scale && band.spot === spot && band.upper === upper ? band
    : Object.assign(bandAt(plan.scale, spot, upper), plan.back && plan.back.level && plan.scale < band.scale ? { source:'back', note:'' } : { source:'settled', note:'This day is over, so it keeps the plan it had.' });
}
// An answer from 1 to 5, or null. Check-ins from before the two-tap form have words here.
export const rating = v => typeof v === 'number' && v >= 1 && v <= 5 ? v : null;
const answers = r => ({ feel: rating(r.feel), freshness: rating(r.freshness) });
// The ten answers as the player picks them, worst first, and a check-in in one line: "Low, sore in one spot, pain".
export const FEEL_WORDS = ['Awful', 'Low', 'Okay', 'Good', 'Great'], SORE_WORDS = ['Very sore', 'Sore', 'A bit', 'Barely', 'Not sore'];
export function answersInWords(r){
  const { feel, freshness } = answers(r), sore = (SORE_WORDS[freshness - 1] || '').toLowerCase();
  const spot = asksWhere(r) && (r.soreWhere === 'leg' || r.soreWhere === 'upper') ? ' in one spot' : '';
  return [FEEL_WORDS[feel - 1], sore && (/sore$/.test(sore) ? sore : sore + ' sore') + spot, saidPain(r) ? 'pain' : saidIll(r) ? 'ill' : ''].filter(Boolean).join(', ');
}
const asksWhere = r => { const { freshness } = answers(r); return freshness !== null && freshness <= 3; };
const asksCause = r => { const { feel, freshness } = answers(r); return feel === 1 || freshness === 1; };
export function getReadinessScale(readiness){
  const r = readiness || DEFAULT_READINESS;
  if(!r.logged) return Object.assign(bandAt(1.0, false), { source:'default', note:'No check-in logged — full session as planned.' });
  const { feel, freshness } = answers(r);
  const easy = feel === 1 || freshness === 1 || (feel === 2 && freshness === 2), lighter = feel === 2 || freshness === 2;
  const said = answersInWords(r).toLowerCase();
  const spotIn = where => asksWhere(r) && r.soreWhere === where;
  return Object.assign(bandAt(easy ? EASY : lighter ? LIGHTER : 1.0, spotIn('leg'), spotIn('upper')), {
    source:'answers',
    note: said ? 'You said: ' + said + '.' : 'No answers logged — full session as planned.'
  });
}
// The next question the form still needs answered, or null when it can be saved.
export function nextQuestion(r){
  const { feel, freshness } = answers(r);
  return feel === null ? 'feel' : freshness === null ? 'freshness' : asksWhere(r) && !r.soreWhere ? 'soreWhere' : asksCause(r) && !r.cause ? 'cause' : null;
}
export const followUps = r => ({ soreWhere: asksWhere(r), cause: asksCause(r) });
// One sore spot or pain may last longer than today, which is what injury limits are for.
export const opensLimits = r => (asksWhere(r) && (r.soreWhere === 'leg' || r.soreWhere === 'upper')) || (asksCause(r) && r.cause === 'pain');
// Answers after which fast running waits until accelerations have gone well again.
export const saidPain = r => !!r && asksCause(r) && r.cause === 'pain';
export const saidIll = r => !!r && asksCause(r) && r.cause === 'ill';
export const holdsBackSprints = r => (asksWhere(r) && r.soreWhere === 'leg') || saidPain(r) || saidIll(r);
// What to do about pain or illness, from change 5 of the change plan. A clinician has to
// check this wording before v1.0.
const PAIN_ADVICE = [
  'Hit your head, or might have a concussion? No training until a clinician has cleared you.',
  'A pulled or strained muscle: no top speed, jumps or hard cuts until walking, jogging and then accelerations are pain-free.'
];
const ILL_ADVICE = [
  'Fever: no training until it is gone, not even the easy work here.',
  'Chest pain, or unusually breathless? No training until a clinician has cleared you.'
];
export const adviceFor = cause => cause === 'pain' ? PAIN_ADVICE.concat(ILL_ADVICE[1]) : cause === 'ill' ? ILL_ADVICE : [];
export const checkInAdvice = r => asksCause(r) ? adviceFor(r.cause) : [];

// ---------- someone who is always a bit sore ----------
// Four weeks back from any Monday: what lowWeeksBefore reads and the Athlete tab charts.
export const CHECK_IN_HISTORY_DAYS = 28;
// How many weeks running, up to three, have started with at least half of the 14 days
// before them Lighter or Easy. Counted on the Monday, so it never changes midweek.
const LOW_DAYS_WINDOW = 14, LOW_DAYS_LIMIT = 7, LOW_WEEKS_MAX = 3;
export function lowWeeksBefore(mondayStr){
  let weeks = 0;
  for(; weeks < LOW_WEEKS_MAX; weeks++){
    let low = 0;
    for(let i = 1; i <= LOW_DAYS_WINDOW; i++){
      const date = addDays(mondayStr, -7 * weeks - i);
      if(getReadinessScale(readinessCache[date]).scale <= LIGHTER) low++;
    }
    if(low < LOW_DAYS_LIMIT) break;
  }
  return weeks;
}
export function lowWeeksNote(weeks){
  if(!weeks) return '';
  return 'At least half of the last 14 days were Lighter or Easy, so conditioning is halved this week.' + (weeks < LOW_WEEKS_MAX ? '' : ' This is the third week running.');
}
// What to do about it, once it has gone on for long enough.
export const lowWeeksAdvice = weeks => (weeks || 0) < LOW_WEEKS_MAX ? '' : 'If you still feel sore or run down, see a clinician.';
// Build-up runs stand in for speed after two speed days in a row were trimmed or lost to a
// sore spot.
export const BUILD_UPS = 'r23';
export const SPEED_DAYS_LOST = 2;
const hasBuildUps = plan => plan.rows.some(r=>r.exId === BUILD_UPS);
// How many of the latest speed days in a row were trimmed, going into a day. Pass the
// count so far and the day; build-ups or an untrimmed speed day start it again. Each half of a
// split speed day counts as half.
export function speedDaysLost(lost, { red, trimmed, plan, half }){
  if(red > 0) return trimmed ? lost + (half ? 0.5 : 1) : 0;
  return plan && hasBuildUps(plan) && !trimmed ? 0 : lost;
}
const SPEED_LOOKBACK_DAYS = 21;
export function speedDaysLostBefore(mondayStr){
  let lost = 0;
  for(let i = SPEED_LOOKBACK_DAYS; i >= 1; i--){
    const date = addDays(mondayStr, -i), plan = planCache[date];
    if(!plan) continue;
    const readinessScale = plan.scale === undefined ? getReadinessScale(readinessCache[date]) : plan;
    lost = speedDaysLost(lost, { red: plan.counts.red || 0, trimmed: changesDay({ readinessScale }), plan, half: plan.speedPart });
  }
  return lost;
}
