// The rest timer between sets: how long to rest, the bar on screen, the player's big disc, and how its end is told: a
// sound (rest-sound.js), a long buzz where the phone can, the screen lighting up, and Go until the next set is done.
import { esc } from '../util.js';
import { metaGet, metaSet } from '../storage/local.js';
import { volFor } from '../engine/volume.js';
import { keepAwake } from './awake.js';
import { $ } from './dom.js';
import { coverScreen, flash, moving } from './motion.js';
import { hushSound, playSound, primeSound, restSound, ROLLS, rollSound } from './rest-sound.js';

// ---------- rest timer ----------
// Rest between sets, read from the prescription where it says ("90s rest",
// "90-120s rest", "2 min rest", "3-5min rest", "full rest"), otherwise a default for the kind
// of work: heavy compound lifts 3 min, speed and power 2 min (quality needs
// near-full recovery), accessory lifts 90 s, conditioning and skill 1 min,
// Prevention and Recovery 30 s, but Nordics 90 s and Copenhagens 60 s. A range starts in the middle; +30 s on the timer covers the rest.
export const MAIN_LIFTS = ['o1','o2','o3','o20','o21'];
const BARBELL_RDL = 'o31';   // rests as long, but its weights aren't a squat or trap-bar pull
const SLOW_AND_HARD = { g1: 90, g2: 60 };   // Nordics, and Copenhagens
export function restSecondsFor(ex, color){
  const v = String(volFor(ex) || '').toLowerCase();
  let m;
  if((m = v.match(/(\d+)\s*-\s*(\d+)\s*min\w*\s*rest/))) return Math.round((Number(m[1]) + Number(m[2])) / 2 * 60);
  if((m = v.match(/(\d+(?:\.\d+)?)\s*min\w*\s*rest/))) return Math.round(Number(m[1]) * 60);
  if((m = v.match(/(\d+)\s*-\s*(\d+)\s*s(?:ec\w*)?\s*rest/))) return Math.round((Number(m[1]) + Number(m[2])) / 2);
  if((m = v.match(/(\d+)\s*s(?:ec\w*)?\s*rest/))) return Number(m[1]);
  if(v.indexOf('full rest') >= 0) return color === 'orange' ? 180 : 120;
  if(v.indexOf('walk-back') >= 0) return 45;
  if(color === 'orange') return MAIN_LIFTS.indexOf(ex.id) >= 0 || ex.id === BARBELL_RDL ? 180 : 90;
  if(SLOW_AND_HARD[ex.id]) return SLOW_AND_HARD[ex.id];
  return { red:120, blue:60, skill:60, prevention:30, green:30 }[color] || 60;
}
// Timed work ("30-40 min Z2", "10-12 min") and work/rest intervals with the
// rest built in ("8x20s/10s") have no sets to rest between.
function isTimedBlock(ex){
  const v = String(volFor(ex) || '').toLowerCase();
  return (/^\s*\d+(\s*-\s*\d+)?\s*min\b/.test(v) && v.indexOf('rest') < 0) || /\d+s\s*\/\s*\d+s\b/.test(v);
}
const fmtClock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
// The button that starts it, wherever it doesn't start by itself. The timer's own buttons make it longer or end it.
export function restStartHtml(ex, color){
  if(isTimedBlock(ex)) return '';
  const button = (secs, words) => '<button type="button" class="button" data-rest="' + secs + '" data-rest-label="' + esc(ex.name) + '">' + words + ' ' + fmtClock(secs) + '</button>';
  // Repeat sprints rest longer between sets than between sprints, so both are offered.
  const between = String(volFor(ex) || '').match(/s rest, (\d+) min between sets/);
  return button(restSecondsFor(ex, color), 'Rest') + (between ? button(Number(between[1]) * 60, 'Between sets') : '');
}

// One timer at a time, outside the re-rendered views, so ticking a box or
// switching tabs does not reset it. While it runs it keeps the screen awake
// where the browser allows it (HTTPS or the installed app), so the countdown
// stays in view and the end beep can play; at zero it beeps and vibrates.
// It goes by the clock, and is kept on the device, so a phone that slept or a reload doesn't lose it.
const LONG_BUZZ = [400, 150, 400, 150, 600];   // ms. Felt through a pocket, and nothing like the small buzz of a tick
const LOOKS = 250;   // ms between two looks at the clock
const DISC = 50.27;   // around the circle that fills the disc
let restTimer = null;   // { endAt, total, label, of, enough, done, doneAt }. `enough` is after enough sets of a range, when nothing calls for another. `of` is the exercise in the player it was started for, by its restKey (player-sets.js)
let restTick = null;
export function startRest(secs, label, of = null, enough = false){
  hushSound();
  primeSound();
  runRest({ endAt: Date.now() + secs * 1000, total: secs, label: label || '', of, enough, done:false, doneAt:0 });
}
function runRest(timer){
  restTimer = timer;
  metaSet('rest', timer);
  if(!restTick) restTick = setInterval(paintRest, LOOKS);
  keepAwake('rest', true);
  paintRest();
}
export function addRest(){
  if(!restTimer || restTimer.done) return;
  hushSound();
  primeSound();
  runRest(Object.assign(restTimer, { rolled: false, endAt: restTimer.endAt + 30000, total: restTimer.total + 30 }));
}
// Whether the player is resting between the sets of this exercise.
export const restIsOf = () => restTimer && restTimer.of;
export const isRestBetween = of => !!restTimer && !restTimer.done && restTimer.of === of && restTimer.endAt > Date.now();
export const endRestOf = of => { if(restTimer && restTimer.of === of) stopRest(); };
// True for half a second, so that a second tap on Stop doesn't reach what was under it.
export let restJustClosed = false;
export function stopRest(){
  if(!restTimer) return;
  hushSound();
  restTimer = null;
  metaSet('rest', null);
  restJustClosed = true;
  setTimeout(()=>{ restJustClosed = false; }, 500);
  if(restTick){ clearInterval(restTick); restTick = null; }
  keepAwake('rest', false);
  paintRest();
}
// The player's own disc, big, with the time in it. It starts as it is now, and paintRest keeps it going.
const leftOf = timer => Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
// The disc empties without a break, or once a second with the number when nothing may move.
const shareOf = timer => Math.min(1, (moving() ? Math.max(0, timer.endAt - Date.now()) / 1000 : leftOf(timer)) / timer.total);
// Once it is over the disc is whole again, in full teal, and says so instead of the time.
export const restOverHtml = words => '<div class="rest-big over"><span>' + words + '</span></div>';
export const restDiscHtml = () => '<div class="rest-big" role="timer" aria-label="Rest">' +
  '<svg viewBox="0 0 240 240" aria-hidden="true"><circle class="rim" cx="120" cy="120" r="118"/><circle class="left" id="rest-big-left" pathLength="1" cx="120" cy="120" r="97" style="stroke-dashoffset:' + (restTimer ? shareOf(restTimer) - 1 : 0) + '"/><circle class="groove" cx="120" cy="120" r="104"/><circle class="groove" cx="120" cy="120" r="92"/></svg>' +
  '<span id="rest-big-time">' + (restTimer ? fmtClock(leftOf(restTimer)) : '') + '</span></div>';
// What the player says about the end of a rest it started: whether the exercise is still `wanted`, whether to be `quiet`,
// and whether it has `shown` the end itself, by going on to the next set.
let player = { wanted: async () => true, quiet: () => false, shown: () => false };
export function whenRestEnds(says){ player = says; }
const overWord = timer => timer.enough ? 'Rested' : 'Go';
const overLabel = timer => timer.enough ? timer.label : timer.label ? timer.label + ', next set' : 'Next set';
async function endRest(timer){
  timer.ending = true;
  const wanted = !timer.of || await player.wanted(timer.of).catch(()=>true);
  if(restTimer !== timer) return;
  timer.ending = false;
  if(!wanted){ stopRest(); return; }
  if(leftOf(timer) > 0) return;   // +30 s came first
  timer.done = true; timer.doneAt = Date.now();
  // Only alert on time: a phone that slept through the end just shows Go.
  if(Date.now() - timer.endAt < 3000 && !(timer.of && player.quiet())){
    playSound();
    try { if(navigator.vibrate) navigator.vibrate(LONG_BUZZ); } catch(e){}
    if(restSound() === 'off') coverScreen(overWord(timer), overLabel(timer)); else flash();
  } else hushSound();
  keepAwake('rest', false);
  metaSet('rest', null);
  if(timer.of && player.shown()) stopRest(); else paintRest();
}
export function paintRest(){
  const bar = $('#hp-rest-bar');
  if(!bar) return;
  if(!restTimer){ bar.classList.remove('show', 'done'); return; }
  const left = leftOf(restTimer), ms = restTimer.endAt - Date.now();
  // The beep is made ready ahead, and the end isn't left to the next look.
  if(ms <= ROLLS && ms > 0 && !restTimer.done && !restTimer.rolled){ restTimer.rolled = true; rollSound(restTimer.endAt); }
  if(ms > 0 && ms < LOOKS) setTimeout(paintRest, ms);
  if(left === 0 && !restTimer.done){ if(!restTimer.ending) endRest(restTimer); return; }
  // A finished timer clears itself if nobody closes it.
  if(restTimer.done && Date.now() - restTimer.doneAt > 30000){ stopRest(); return; }
  bar.classList.add('show');
  bar.classList.toggle('done', restTimer.done);
  $('#hp-rest-time').textContent = restTimer.done ? overWord(restTimer) : fmtClock(left);
  $('#hp-rest-label').textContent = restTimer.done ? overLabel(restTimer) : restTimer.label;
  $('#hp-rest-fill').style.strokeDashoffset = restTimer.done ? 0 : DISC * (shareOf(restTimer) - 1);
  $('#hp-rest-stop').textContent = restTimer.done ? 'Close' : 'Stop';
  const big = $('#rest-big-time');
  if(!big) return;
  if(big.textContent !== fmtClock(left)) big.textContent = fmtClock(left);
  $('#rest-big-left').style.strokeDashoffset = shareOf(restTimer) - 1;
}
$('#hp-rest-add').onclick = ()=>{ if(restTimer && restTimer.done) startRest(30, restTimer.label, restTimer.of, restTimer.enough); else addRest(); };
$('#hp-rest-stop').onclick = stopRest;
document.addEventListener('visibilitychange', ()=>{ if(restTimer) paintRest(); });
// One that was running when the app was closed.
const keptRest = metaGet('rest', null);
if(keptRest && keptRest.endAt > Date.now()){
  runRest(keptRest);
  // Any tap will do for the sound at its end.
  document.addEventListener('click', primeSound, { once: true, capture: true });
}
