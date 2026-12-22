// Turns a daily check-in into how much of the session to do.
import { addDays } from '../util.js';
import { DEFAULT_READINESS, readinessCache } from '../storage/state.js';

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
export function getReadinessScale(readiness, dateStr){
  const r = readiness || DEFAULT_READINESS;
  if(!r.logged) return { scale:1.0, label:'Full', color:'#4C9A6A', source:'default', note:'No check-in logged — full session as prescribed.' };

  let band;
  if(r.bodyBattery != null && r.bodyBattery !== ''){
    const bb = Number(r.bodyBattery);
    if(bb >= 65) band = { scale:1.0, label:'Full', color:'#4C9A6A' };
    else if(bb >= 45) band = { scale:0.85, label:'Trimmed', color:'#E08A34' };
    else if(bb >= 30) band = { scale:0.67, label:'Moderate', color:'#E08A34' };
    else band = { scale:0.4, label:'Touch', color:'#C6413E' };
    band.source = 'bodyBattery';
    band.note = 'Body Battery ' + bb + ' (Garmin: ' + bodyBatteryZone(bb) + ' reserve) — primary readiness signal.';
  } else {
    // Recalibrated against realistic ranges: 7h sleep with soreness 3 (an
    // ordinary day) scores as Full, which the old formula did not.
    const score = Number(r.sleep) - Number(r.soreness) * 0.5;
    if(score >= 5.0) band = { scale:1.0, label:'Full', color:'#4C9A6A' };
    else if(score >= 3.5) band = { scale:0.85, label:'Trimmed', color:'#E08A34' };
    else if(score >= 2.0) band = { scale:0.67, label:'Moderate', color:'#E08A34' };
    else band = { scale:0.4, label:'Touch', color:'#C6413E' };
    band.source = 'sleepSoreness';
    band.note = r.sleep + 'h sleep, soreness ' + r.soreness + '/10.';
  }
  // Every trigger is named in the note, even when an earlier one already
  // brought the day lower, so the explanation never hides a warning sign.
  const cap = (scale, label, why) => {
    band = Object.assign({}, band, { note: band.note + ' ' + why });
    if(band.scale > scale) Object.assign(band, { scale, label, color:'#E08A34' });
  };
  if(r.feel === 'off') cap(0.67, 'Moderate', 'You logged "off today" (caps the day at 67%).');
  // Short sleep is an injury-risk signal on its own, even when Body Battery
  // recharged well from a quiet day.
  if(band.source === 'bodyBattery' && Number(r.sleep) < SHORT_SLEEP_HOURS) cap(0.85, 'Trimmed', 'Under ' + SHORT_SLEEP_HOURS + 'h of sleep.');
  // A resting HR well above your own baseline is the classic early sign of
  // accumulated fatigue or oncoming illness.
  const base = restingHrBaseline(dateStr);
  if(base != null && r.restingHr != null && r.restingHr !== '' && Number(r.restingHr) >= base + RHR_ELEVATED_BPM){
    cap(0.85, 'Trimmed', 'Resting HR ' + r.restingHr + ' is ' + (Number(r.restingHr) - base) + ' bpm above your usual ' + base + '.');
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
