// How hard to lift, in words a player can use. The planner's labels ("RPE 7-8") are read by its
// own code, so they stay there and are only turned into words here. RPE counts reps left from
// 10, so 7-8 is the same as stopping with 2-3 reps left.
import { FIXED_AMOUNT, PAIRS } from '../engine/lifting.js';
import { readinessRpeCap } from '../engine/volume.js';

const onLift = ex => ex && PAIRS[ex.id] ? ' on the lift' : '';
// Carries and throws have no reps to stop short of.
const noReps = ex => !!ex && FIXED_AMOUNT.indexOf(ex.id) >= 0;
const reps = n => n + (n === '1' ? ' rep' : ' reps');

// `scale` under 1 is a day, or a limit, that takes work out. Only that lower effort is given then.
export function effortText(target, scale = 1, ex = null){
  if(scale < 1){
    const most = Number(readinessRpeCap(target.label, scale).match(/\d+/)[0]);
    return noReps(ex) ? 'no more than ' + most + ' out of 10 for effort' : 'stop with at least ' + reps(String(10 - most)) + ' left' + onLift(ex);
  }
  const [low, high] = target.label.match(/\d+/g).map(Number);
  return noReps(ex) ? 'about ' + low + '-' + high + ' out of 10 for effort' : 'stop with ' + (10 - high) + '-' + reps(String(10 - low)) + ' left' + onLift(ex);
}
// What the planner adds to a target, such as "(heavy)", unless it only counts the reps left again.
export const effortNote = target => /reps left/.test(target.desc) ? '' : target.desc;
// What the number in the log means.
export const HOW_HARD = 'How hard: 10 is nothing left, 9 is one more rep, 8 is two more.';
