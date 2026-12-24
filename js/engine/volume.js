// How much of an exercise to do: conditioning lengths, trims from the check-in, and
// the one-rep-max estimate.
import { settings } from '../storage/state.js';

export function volFor(ex){
  if(!ex.dyn) return ex.vol;
  const p = Math.max(15, Math.min(180, Number(settings.avgPointLength) || 90));
  const rest = Math.round(p * 1.2);
  if(ex.dyn === 'point_repeat') return '6x' + p + 's work / ' + rest + 's rest';
  if(ex.dyn === 'point_shuttle') return '5x' + p + 's shuttle / ' + rest + 's rest';
  if(ex.dyn === 'point_b2b') return '4x(' + p + 's + 25s + ' + p + 's) / ' + (rest * 2) + 's rest';
  return ex.vol;
}

// Epley on reps-to-failure: a set of 5 at RPE 8 left about 2 reps in reserve,
// so it estimates like a 7-rep max. Ignoring RPE understated every set that
// was not taken to failure, which is almost all of them at RPE 6-8.
// On a day trimmed by the check-in, the leading set or rep count comes down:
// "4x5" at 85% shows as "3x5", "4-6x" at 67% as "3-4x". Times and distances
// are left alone, and nothing drops below two sets except on an Easy day.
export function adjustVolForReadiness(vol, scale){
  if(!vol || !(scale < 1)) return vol;
  const cut = n => Math.max(scale <= 0.4 ? 1 : 2, Math.round(n * scale));
  return String(vol).replace(/^(\d+)(?:-(\d+))?(x|\s*reps\b|\s*pulls\b)/, (m, a, b, sep)=>{
    const lo = Number(a), hi = b != null ? Number(b) : null;
    if(lo < 2) return m;
    const nlo = Math.min(lo, cut(lo));
    const nhi = hi != null ? Math.min(hi, Math.max(nlo, cut(hi))) : null;
    return nlo + (nhi != null && nhi !== nlo ? '-' + nhi : '') + sep;
  });
}
// The heaviest RPE to work up to on a trimmed day: the low end of this week's
// range at 85%, no more than 7 at 67%, and 6 for a lift already ticked on an Easy day.
export function readinessRpeCap(rpeLabel, scale){
  const low = Number((String(rpeLabel).match(/RPE (\d+)/) || [])[1]) || 7;
  return 'RPE ' + (scale <= 0.4 ? 6 : scale <= 0.67 ? Math.min(low, 7) : low);
}
export function readinessEffectText(scale){
  if(!(scale < 1)) return 'the full session';
  if(scale > 0.67) return 'one set fewer on the bigger exercises, lifts at the low end of the RPE range';
  if(scale > 0.4) return 'a Lighter day. No top speed, hard jumps or hard cuts, and fewer accelerations. Lifts stop at RPE 7, with conditioning and skill at about two-thirds';
  return 'an Easy day. No speed, jumps, lifts or conditioning, only easy work';
}

export function epley1RM(weight, reps, rpe){
  const w = Number(weight), r = Number(reps);
  if(!w || !r) return null;
  const rir = (rpe == null || rpe === '') ? 0 : Math.max(0, Math.min(5, 10 - Number(rpe)));
  const toFailure = r + rir;
  if(toFailure === 1) return w;
  return Math.round(w * (1 + toFailure / 30));
}
