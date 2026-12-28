// The rest timer between sets: how long to rest, the bar on screen, and the beep.
import { esc } from '../util.js';
import { volFor } from '../engine/volume.js';
import { $ } from './dom.js';
import { moving } from './motion.js';

// ---------- rest timer ----------
// Rest between sets, read from the prescription where it says ("90s rest",
// "90-120s rest", "2 min rest", "3-5min rest", "full rest"), otherwise a default for the kind
// of work: heavy compound lifts 3 min, speed and power 2 min (quality needs
// near-full recovery), accessory lifts 90 s, conditioning and skill 1 min,
// Prevention and Recovery 30 s. A range starts in the middle; +30s on the timer covers the rest.
export const MAIN_LIFTS = ['o1','o2','o3','o20','o21'];
const BARBELL_RDL = 'o31';   // rests as long, but its weights aren't a squat or trap-bar pull
function restSecondsFor(ex, color){
  const v = String(volFor(ex) || '').toLowerCase();
  let m;
  if((m = v.match(/(\d+)\s*-\s*(\d+)\s*min\w*\s*rest/))) return Math.round((Number(m[1]) + Number(m[2])) / 2 * 60);
  if((m = v.match(/(\d+(?:\.\d+)?)\s*min\w*\s*rest/))) return Math.round(Number(m[1]) * 60);
  if((m = v.match(/(\d+)\s*-\s*(\d+)\s*s(?:ec\w*)?\s*rest/))) return Math.round((Number(m[1]) + Number(m[2])) / 2);
  if((m = v.match(/(\d+)\s*s(?:ec\w*)?\s*rest/))) return Number(m[1]);
  if(v.indexOf('full rest') >= 0) return color === 'orange' ? 180 : 120;
  if(v.indexOf('walk-back') >= 0) return 45;
  if(color === 'orange') return MAIN_LIFTS.indexOf(ex.id) >= 0 || ex.id === BARBELL_RDL ? 180 : 90;
  return { red:120, blue:60, skill:60, prevention:30, green:30 }[color] || 60;
}
// Timed work ("30-40 min Z2", "10-12 min") and work/rest intervals with the
// rest built in ("8x20s/10s") have no sets to rest between.
function isTimedBlock(ex){
  const v = String(volFor(ex) || '').toLowerCase();
  return (/^\s*\d+(\s*-\s*\d+)?\s*min\b/.test(v) && v.indexOf('rest') < 0) || /\d+s\s*\/\s*\d+s\b/.test(v);
}
const fmtClock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const REST_CHOICES = [30, 45, 60, 90, 120, 150, 180, 240, 300];
export function restStartHtml(ex, color){
  if(isTimedBlock(ex)) return '';
  const secs = restSecondsFor(ex, color);
  // Repeat sprints rest longer between sets than between sprints, so both are offered.
  const between = String(volFor(ex) || '').match(/s rest, (\d+) min between sets/);
  const alts = between ? [Number(between[1]) * 60] : REST_CHOICES.filter(x=>x !== secs)
    .sort((a,b)=> Math.abs(Math.log(a / secs)) - Math.abs(Math.log(b / secs))).slice(0, 3).sort((a,b)=>a - b);
  const label = esc(ex.name);
  return '<div class="hp-how-label">' + (between ? 'Rest between sprints, then between sets' : 'Rest between sets') + '</div><div class="hp-rest-start">' +
    '<button type="button" class="hp-btn primary" data-rest="' + secs + '" data-rest-label="' + label + '">Start ' + fmtClock(secs) + '</button>' +
    alts.map(x=>'<button type="button" class="hp-preset-btn" data-rest="' + x + '" data-rest-label="' + label + '">' + fmtClock(x) + '</button>').join('') +
    '</div>';
}

// One timer at a time, outside the re-rendered views, so ticking a box or
// switching tabs does not reset it. While it runs it keeps the screen awake
// where the browser allows it (HTTPS or the installed app), so the countdown
// stays in view and the end beep can play; at zero it beeps and vibrates.
const DISC = 50.27;   // around the circle that fills the disc
let restTimer = null;   // { endAt, total, label, done, doneAt }
let restTick = null;
let wakeLock = null;
let audioCtx = null;
async function holdScreenOn(on){
  try {
    if(on){
      if(!wakeLock && navigator.wakeLock && document.visibilityState === 'visible'){
        const lock = await navigator.wakeLock.request('screen');
        wakeLock = lock;
        lock.addEventListener('release', ()=>{ if(wakeLock === lock) wakeLock = null; });
      }
    } else if(wakeLock){
      const lock = wakeLock; wakeLock = null; await lock.release();
    }
  } catch(e){ wakeLock = null; }
}
// Browsers only allow sound after a tap, so the tap that starts the timer
// unlocks it for the beep at the end.
function primeAudio(){
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return;
    if(!audioCtx) audioCtx = new AC();
    if(audioCtx.state === 'suspended') audioCtx.resume();
  } catch(e){}
}
function restBeep(){
  if(!audioCtx) return;
  try {
    const t0 = audioCtx.currentTime + 0.02;
    [0, 0.28, 0.56].forEach(off=>{
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = 'sine'; osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, t0 + off);
      gain.gain.exponentialRampToValueAtTime(0.35, t0 + off + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.2);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(t0 + off); osc.stop(t0 + off + 0.22);
    });
  } catch(e){}
}
export function startRest(secs, label){
  primeAudio();
  restTimer = { endAt: Date.now() + secs * 1000, total: secs, label: label || '', done:false, doneAt:0 };
  if(!restTick) restTick = setInterval(paintRest, 250);
  holdScreenOn(true);
  paintRest();
}
// True for half a second, so that a second tap on Stop doesn't reach what was under it.
export let restJustClosed = false;
function stopRest(){
  restTimer = null;
  restJustClosed = true;
  setTimeout(()=>{ restJustClosed = false; }, 500);
  if(restTick){ clearInterval(restTick); restTick = null; }
  holdScreenOn(false);
  paintRest();
}
function paintRest(){
  const bar = $('#hp-rest-bar');
  if(!bar) return;
  if(!restTimer){ bar.classList.remove('show', 'done'); return; }
  const left = Math.max(0, Math.ceil((restTimer.endAt - Date.now()) / 1000));
  if(left === 0 && !restTimer.done){
    restTimer.done = true; restTimer.doneAt = Date.now();
    // Only alert on time: a phone that slept through the end just shows Go.
    if(Date.now() - restTimer.endAt < 3000){
      restBeep();
      try { if(navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch(e){}
    }
    holdScreenOn(false);
  }
  // A finished timer clears itself if nobody closes it.
  if(restTimer.done && Date.now() - restTimer.doneAt > 30000){ stopRest(); return; }
  bar.classList.add('show');
  bar.classList.toggle('done', restTimer.done);
  $('#hp-rest-time').textContent = restTimer.done ? 'Go' : fmtClock(left);
  $('#hp-rest-label').textContent = restTimer.done ? 'Next set' : restTimer.label;
  // The disc empties without a break, or once a second with the number when nothing may move.
  const share = Math.min(1, (moving() ? Math.max(0, restTimer.endAt - Date.now()) / 1000 : left) / restTimer.total);
  $('#hp-rest-fill').style.strokeDashoffset = restTimer.done ? 0 : DISC * (share - 1);
  $('#hp-rest-stop').textContent = restTimer.done ? 'Close' : 'Stop';
}
$('#hp-rest-add').onclick = ()=>{
  if(!restTimer) return;
  if(restTimer.done){ startRest(30, restTimer.label); return; }
  restTimer.endAt += 30000; restTimer.total += 30;
  paintRest();
};
$('#hp-rest-stop').onclick = stopRest;
// The screen lock is dropped whenever the page is hidden; take it back on return.
document.addEventListener('visibilitychange', ()=>{
  if(!restTimer) return;
  if(document.visibilityState === 'visible' && !restTimer.done) holdScreenOn(true);
  paintRest();
});
