// The sound at the end of a rest, and the page in You where it is chosen.
//
// 'always' plays a sound file, the only thing the owner's iPhone was ever heard to play, also on silent. It stops another
// app's music for good: Safari gives the phone's sound back when the file ends, but never tells the other app that it may go
// on, and a page can't. Mixing with music was tried too, and stopped it all the same. So 'off' asks the phone for no sound at
// all, and the whole screen says Go instead. See docs/decisions.md.
//
// No page can hear whether a phone really made a sound. So the beep has two ways, and the test in You lets the player
// go on to the other one.
import { metaGet, metaSet } from '../storage/local.js';
import { $, $$ } from './dom.js';
import { coverScreen } from './motion.js';

// Kept on this phone only, as the buzz is.
const CHOICES = [['always', 'Beep, even on silent (stops music)'], ['off', 'No beep, the whole screen says Go']];
export const restSound = () => { const said = metaGet('restSound', 'always'); return CHOICES.some(([key])=>key === said) ? said : 'always'; };
export const restSoundWords = () => ({ always: 'Beep', off: 'No beep' })[restSound()];
// 'rolling' has the file running muted before the rest ends, and 'file' starts it at the end, which left a second without
// music before the beep.
const WAYS = { always: ['rolling', 'file'], off: [''] };
const wayNumber = () => (metaGet('restSoundTry', {}) || {})[restSound()] === 1 ? 1 : 0;
const wayNow = () => WAYS[restSound()][wayNumber()];
function setWay(n){ metaSet('restSoundTry', Object.assign({}, metaGet('restSoundTry', {}), { [restSound()]: n })); unlocked = false; }

// Three beeps, the last one higher and longer: [start, length] in seconds, then the pitch. High, because a phone's speaker
// and the ear are both weak lower down.
const BEEPS = [[0.02, 0.2, 1760], [0.32, 0.2, 1760], [0.62, 0.5, 2349]], LASTS = 1.14, FULL = 4;
// As loud as a file can be: a sine pushed until its tops are nearly flat. The phone's own volume does the rest.
const loudWave = turns => Math.tanh(FULL * Math.sin(2 * Math.PI * turns));

// ---------- as a file ----------
const RATE = 32000;   // samples a second, one byte each
// The beeps, with this many seconds of silence before them.
function beepFile(lead){
  const n = Math.round(RATE * (lead + LASTS)), bytes = new Uint8Array(44 + n), view = new DataView(bytes.buffer), text = (at, s) => { for(let i = 0; i < s.length; i++) bytes[at + i] = s.charCodeAt(i); };
  text(0, 'RIFF'); view.setUint32(4, 36 + n, true); text(8, 'WAVEfmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE, true); view.setUint16(32, 1, true); view.setUint16(34, 8, true); text(36, 'data'); view.setUint32(40, n, true);
  bytes.fill(128, 44);
  BEEPS.forEach(([from, length, pitch])=>{
    for(let i = 0; i < length * RATE; i++){
      const t = i / RATE, edge = Math.min(1, t / 0.01, (length - t) / 0.03);   // in and out softly, or it clicks
      bytes[44 + Math.round((lead + from) * RATE) + i] = 128 + Math.round(127 * edge * loudWave(pitch * t));
    }
  });
  return new Blob([bytes], { type: 'audio/wav' });
}
const files = {};   // their addresses, by lead
let clip = null, lead = null, unlocked = false, wanted = false;   // `wanted` once the rest has ended, so a late unlock doesn't cut it off
let rolling = null;   // { beepAt, asked } while the file runs towards the end of a rest. `asked` once its sound is on
function loadClip(){
  if(!clip){ clip = new Audio(); clip.preload = 'auto'; clip.onended = hasPlayed; }
  const next = wayNow() === 'rolling' ? LEAD : 0;
  if(lead === next) return;
  clip.src = files[next] = files[next] || URL.createObjectURL(beepFile(next));
  lead = next;
}
// Off again, so that the next rest leaves music alone. The first way also empties the player, so that the phone's sound is
// given back whole. A player that a tap has unlocked stays unlocked, so the next rest fills it again, with or without a tap.
function hasPlayed(){
  clip.muted = true; rolling = null;
  if(lead === LEAD) emptyClip();
}
function emptyClip(){ clip.removeAttribute('src'); clip.load(); lead = null; }
// Another choice: nothing of the last one may still play, or hold on to the phone's sound.
function dropSound(){
  rolling = null; unlocked = false;
  if(!clip || lead === null) return;
  clip.pause(); clip.muted = true; emptyClip();
}
// Browsers only allow sound after a tap, and Safari asks for one on each sound. So the tap that starts the rest plays the
// file muted and stops it again, and it may then play by itself when the rest ends. Turning the sound on in the tap is
// what stopped the music and let a blip out, so that waits for the end.
function unlockClip(){
  loadClip();
  // One that the phone held back at the end of the last rest mustn't come in the next set.
  if(wanted && !clip.paused && !clip.currentTime){ clip.pause(); clip.muted = true; }
  if(unlocked || !clip.paused) return;
  clip.muted = true; wanted = false;
  const ready = ()=>{ if(wanted) return; clip.pause(); clip.currentTime = 0; };
  clip.play().then(()=>{ ready(); unlocked = true; }, ready);
}
async function playClip(){
  if(!clip) return false;   // nothing was tapped since the page loaded
  loadClip();
  wanted = true; clip.muted = false; clip.currentTime = lead ? lead - HEADSTART : 0;
  await clip.play();
  return true;
}
// ---------- the file, running before it is heard ----------
// Turning the sound on is what stops the music, and a phone can take a second to start a file. So it starts early and
// muted, which leaves the music alone, and the sound comes on this long before the first beep.
export const ROLLS = 2000;   // ms before the end that it starts
const HEADSTART = 0.18, BEEPS_LATE = 0.25, LEAD = ROLLS / 1000 + BEEPS_LATE;   // seconds. The beep comes BEEPS_LATE after the end, which leaves time to look at the day once more
const PEEKS = 20, PEEKS_FOR = 1500;   // ms
export function rollSound(endAt){
  if(wayNow() !== 'rolling' || !clip || !unlocked || !clip.paused) return;
  loadClip();
  const mine = rolling = { beepAt: endAt + BEEPS_LATE * 1000, asked: false };
  wanted = true; clip.muted = true;
  clip.play().then(()=>catchUp(mine), ()=>{ if(rolling === mine) rolling = null; });
}
// However long the phone took to start, the beep comes on time.
async function catchUp(mine){
  await until(()=>clip.currentTime > 0.05, mine);
  if(rolling !== mine || mine.asked) return;
  const behind = LEAD - clip.currentTime - (mine.beepAt - Date.now()) / 1000;
  if(behind > 0.1) clip.currentTime += behind;
}
async function until(is, mine){
  for(const from = Date.now(); !is() && rolling === mine && Date.now() - from < PEEKS_FOR;) await pauseFor(PEEKS);
}
async function turnUp(){
  const mine = rolling;
  if(!mine || clip.paused) return playClip();
  mine.asked = true;
  await until(()=>clip.currentTime >= LEAD - HEADSTART - PEEKS / 2000, mine);
  if(rolling !== mine) return playClip();   // the phone refused to start it early
  // Started so late that some of it is over.
  if(clip.currentTime > LEAD) clip.currentTime = LEAD - HEADSTART;
  clip.muted = false;
  return true;
}
// The rest was stopped, made longer, or isn't asked for. A beep that is on its way goes on.
export function hushSound(){
  if(!rolling || rolling.asked) return;
  rolling = null; wanted = false;
  clip.pause(); clip.currentTime = 0;
}
const pauseFor = ms => new Promise(done=>setTimeout(done, ms));

// ---------- asked for from outside ----------
// For every tap that starts a rest or goes on with one. Call it in the tap itself, before anything that waits.
export function primeSound(){
  try { if(wayNow()) unlockClip(); } catch(e){}
}
// Resolves to whether the phone let it through. It can't tell a phone on silent.
export async function playSound(){
  const way = wayNow();
  if(!way) return false;
  try {
    return way === 'rolling' ? await turnUp() : await playClip();
  } catch(e){
    unlocked = false; rolling = null;   // the next tap asks again
    return false;
  }
}

// ---------- the page in You ----------
const TEST_AFTER = 3000, GIVES_UP = 2000;   // ms. Late enough that it plays without the tap, as after a rest
export const restSoundHtml = () => { const silent = restSound() === 'off'; return '<div id="rest-sound"><p>How the end of a rest is told, while the app is open.</p>' +
  '<div class="choices stack">' + CHOICES.map(([key, words])=>'<button type="button" class="choice" data-sound="' + key + '" aria-pressed="' + (restSound() === key) + '">' + words + '</button>').join('') + '</div>' +
  '<div class="acts"><button type="button" class="button" id="rest-sound-test">Test rest ' + (silent ? 'alert' : 'sound') + '</button><span class="quiet" id="rest-sound-said" role="status"></span></div>' +
  (silent ? '' : '<div id="rest-sound-other" hidden><p></p><div class="acts"><button type="button" class="button"></button></div></div>') +
  '<p class="quiet">Training with music? Pick <i>No beep</i>. An iPhone stops music for a beep and doesn\'t start it again by itself. No alert comes while the phone is locked. For this phone only.</p></div>'; };
export function wireRestSound(ctx, redraw){
  const box = $('#rest-sound', ctx), button = $('#rest-sound-test', box), said = $('#rest-sound-said', box), other = $('#rest-sound-other', box);
  $$('[data-sound]', box).forEach(b=>{ b.onclick = ()=>{ metaSet('restSound', b.dataset.sound); dropSound(); primeSound(); redraw(); }; });
  // The same as a real rest: made ready by the tap, and played later without one.
  const test = async ()=>{
    const silent = restSound() === 'off', number = wayNumber(), endAt = Date.now() + TEST_AFTER;
    primeSound();
    button.disabled = true;
    if(other) other.hidden = true;
    said.textContent = silent ? 'It shows in 3 seconds.' : 'It plays in 3 seconds.';
    await pauseFor(TEST_AFTER - ROLLS);
    rollSound(endAt);
    await pauseFor(endAt - Date.now());
    if(silent) coverScreen('Go', 'Next set');
    const played = silent || await Promise.race([playSound(), pauseFor(GIVES_UP).then(()=>false)]);
    button.disabled = false;
    said.textContent = silent ? 'That was it.' : played ? 'It played.' : 'Your phone blocked it.';
    if(silent) return;
    other.hidden = false;
    $('p', other).textContent = (number ? 'Heard nothing?' : 'Heard nothing, or not all of it?') + ' That was way ' + (number + 1) + ' of 2.';
    $('.button', other).textContent = 'Try way ' + (2 - number);
    $('.button', other).onclick = ()=>{ setWay(1 - number); test(); };
  };
  button.onclick = test;
}
