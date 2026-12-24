// Turns a daily check-in into how much of the session to do, and looks back over
// recent ones.
import { addDays } from '../util.js';
import { DEFAULT_READINESS, planCache, readinessCache } from '../storage/state.js';

// ---------- readiness scaling ----------
// Built around what a Garmin Forerunner 55 actually records: Body Battery,
// sleep hours, resting heart rate, all-day stress and post-run recovery time.
// It has no Sleep Score, HRV Status or Training Readiness, so nothing here
// depends on them.
// Body Battery (the watch's own HR / stress / sleep / activity composite) is
// the primary signal when logged; sleep hours and soreness are the fallback.
// Critically: an unlogged day scales to FULL. No data is not bad data — the old
// formula silently scaled every unlogged day to 67% of target.
export const RHR_BASELINE_DAYS = 28;
export const RHR_MIN_SAMPLES = 5;
export const RHR_ELEVATED_BPM = 5;
const SHORT_SLEEP_HOURS = 6;
// Garmin's own Body Battery reserve zones (Forerunner 55 manual).
export function bodyBatteryZone(bb){ return bb >= 76 ? 'high' : bb >= 51 ? 'medium' : bb >= 26 ? 'low' : 'very low'; }
// Garmin's stress zones: 0–25 rest, 26–50 low, 51–75 medium, 76–100 high.
export function stressZone(s){ return s >= 76 ? 'high' : s >= 51 ? 'medium' : s >= 26 ? 'low' : 'rest'; }
// Median of the resting HRs logged over the previous four weeks — the median
// shrugs off one sick or badly slept day that an average would chase.
export function restingHrBaseline(dateStr){
  if(!dateStr) return null;
  const vals = [];
  for(let i = 1; i <= RHR_BASELINE_DAYS; i++){
    const r = readinessCache[addDays(dateStr, -i)];
    if(r && r.logged && r.restingHr != null && r.restingHr !== '') vals.push(Number(r.restingHr));
  }
  if(vals.length < RHR_MIN_SAMPLES) return null;
  vals.sort((a,b)=>a-b);
  return vals[Math.floor(vals.length / 2)];
}
// What a check-in makes of the day. Lighter and Easy also take exercises out: see
// engine/check-in.js. The 85% level goes when the two-tap check-in arrives (PR 7 of
// the change plan).
const LIGHTER = 0.67, EASY = 0.4;
const DAY_BANDS = [
  { scale:1.0, label:'Full', color:'#4C9A6A' },
  { scale:0.85, label:'Trimmed', color:'#E08A34' },
  { scale:LIGHTER, label:'Lighter', color:'#E08A34' },
  { scale:EASY, label:'Easy', color:'#C6413E' }
];
const bandAt = scale => Object.assign({}, DAY_BANDS.find(b=>b.scale === scale) || DAY_BANDS[0]);
export const isLighterScale = scale => scale <= LIGHTER && scale > EASY;
export const isEasyScale = scale => scale <= EASY;
export const isTrimmed = d => d.readinessScale.scale <= LIGHTER;
// A day that is over keeps the level it had, whatever its check-in says now.
export function settledScale(scale, band){
  return band.scale === scale ? band
    : Object.assign(bandAt(scale), { source:'settled', note:'The check-in was changed after the day was over, so the day keeps what it had.' });
}
export function getReadinessScale(readiness, dateStr){
  const r = readiness || DEFAULT_READINESS;
  if(!r.logged) return Object.assign(bandAt(1.0), { source:'default', note:'No check-in logged — full session as prescribed.' });

  let band;
  if(r.bodyBattery != null && r.bodyBattery !== ''){
    const bb = Number(r.bodyBattery);
    band = bandAt(bb >= 65 ? 1.0 : bb >= 45 ? 0.85 : bb >= 30 ? LIGHTER : EASY);
    band.source = 'bodyBattery';
    band.note = 'Body Battery ' + bb + ' (Garmin: ' + bodyBatteryZone(bb) + ' reserve) — primary readiness signal.';
  } else {
    // Recalibrated against realistic ranges: 7h sleep with soreness 3 (an
    // ordinary day) scores as Full, which the old formula did not.
    const score = Number(r.sleep) - Number(r.soreness) * 0.5;
    band = bandAt(score >= 5.0 ? 1.0 : score >= 3.5 ? 0.85 : score >= 2.0 ? LIGHTER : EASY);
    band.source = 'sleepSoreness';
    band.note = r.sleep + 'h sleep, soreness ' + r.soreness + '/10.';
  }
  // Every trigger is named in the note, even when an earlier one already
  // brought the day lower, so the explanation never hides a warning sign.
  const cap = (scale, why) => {
    band = Object.assign({}, band, band.scale > scale ? bandAt(scale) : {}, { note: band.note + ' ' + why });
  };
  if(r.feel === 'off') cap(LIGHTER, 'You logged "off today" (caps the day at 67%).');
  // Short sleep is an injury-risk signal on its own, even when Body Battery
  // recharged well from a quiet day.
  if(band.source === 'bodyBattery' && Number(r.sleep) < SHORT_SLEEP_HOURS) cap(0.85, 'Under ' + SHORT_SLEEP_HOURS + 'h of sleep.');
  // A resting HR well above your own baseline is the classic early sign of
  // accumulated fatigue or oncoming illness.
  const base = restingHrBaseline(dateStr);
  if(base != null && r.restingHr != null && r.restingHr !== '' && Number(r.restingHr) >= base + RHR_ELEVATED_BPM){
    cap(0.85, 'Resting HR ' + r.restingHr + ' is ' + (Number(r.restingHr) - base) + ' bpm above your usual ' + base + '.');
  }
  // Stress and recovery time are already folded into Body Battery, so they
  // inform rather than scale.
  if(r.recoveryHours != null && r.recoveryHours !== '' && Number(r.recoveryHours) >= 24){
    band = Object.assign({}, band, { note: band.note + ' Watch shows ' + r.recoveryHours + 'h recovery left — keep hard sets at the low end of the RPE range.' });
  }
  if(r.avgStress != null && r.avgStress !== '' && Number(r.avgStress) >= 51){
    band = Object.assign({}, band, { note: band.note + ' Yesterday\'s stress averaged ' + r.avgStress + ' (' + stressZone(Number(r.avgStress)) + ').' });
  }
  return band;
}

// ---------- someone who is always a bit sore ----------
// How many weeks running, up to three, have started with at least half of the 14 days
// before them Lighter or Easy. Counted on the Monday, so it never changes midweek.
const LOW_DAYS_WINDOW = 14, LOW_DAYS_LIMIT = 7, LOW_WEEKS_MAX = 3;
export function lowWeeksBefore(mondayStr){
  let weeks = 0;
  for(; weeks < LOW_WEEKS_MAX; weeks++){
    let low = 0;
    for(let i = 1; i <= LOW_DAYS_WINDOW; i++){
      const date = addDays(mondayStr, -7 * weeks - i);
      if(getReadinessScale(readinessCache[date], date).scale <= LIGHTER) low++;
    }
    if(low < LOW_DAYS_LIMIT) break;
  }
  return weeks;
}
export function lowWeeksNote(weeks){
  if(!weeks) return '';
  return 'At least half of the last 14 days were Lighter or Easy, so conditioning is halved this week.' + (weeks < LOW_WEEKS_MAX ? ''
    : ' This is the third week running. If you still feel sore or run down, see a clinician.');
}
// Build-up runs stand in for speed after two speed days in a row were trimmed.
export const BUILD_UPS = 'r23';
export const SPEED_DAYS_LOST = 2;
const hasBuildUps = plan => plan.rows.some(r=>r.exId === BUILD_UPS);
// How many of the latest speed days in a row were trimmed, going into a day. Pass the
// count so far and the day; build-ups or an untrimmed speed day start it again.
export function speedDaysLost(lost, { red, trimmed, plan }){
  if(red > 0) return trimmed ? lost + 1 : 0;
  return plan && hasBuildUps(plan) && !trimmed ? 0 : lost;
}
export const SPEED_LOOKBACK_DAYS = 21;
export function speedDaysLostBefore(mondayStr){
  let lost = 0;
  for(let i = SPEED_LOOKBACK_DAYS; i >= 1; i--){
    const date = addDays(mondayStr, -i), plan = planCache[date];
    if(!plan) continue;
    const scale = plan.scale === undefined ? getReadinessScale(readinessCache[date], date).scale : plan.scale;
    lost = speedDaysLost(lost, { red: plan.counts.red || 0, trimmed: scale <= LIGHTER, plan });
  }
  return lost;
}
