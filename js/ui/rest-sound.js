// The sound at the end of a rest, and the page in You where it is chosen.
//
// 'always' plays a sound file, the only thing the owner's iPhone was ever heard to play, also on silent. It stops another
// app's music for good: Safari gives the phone's sound back when the file ends, but never tells the other app that it may go
// on, and a page can't. 'over' plays the file but asks Safari to mix it with music, which silent mutes. 'off' has no sound,
// and the whole screen says Go instead. Web Audio alone stayed mute on that phone, so it is only a second way.
// See docs/decisions.md.
//
// No page can hear whether a phone really made a sound. So each sound has two ways, and the test in You lets the player
// go on to the other one.
import { metaGet, metaSet } from '../storage/local.js';
import { $, $$ } from './dom.js';
import { coverScreen } from './motion.js';

// Kept on this phone only, as the buzz is. The name of the second is new, so that a choice to mix from an earlier try, which was mute, counts for nothing.
const CHOICES = [['always', 'Always play, even on silent (stops music)'], ['over', 'Mix with my music (quiet on silent)'], ['off', 'No beep, the whole screen says Go']];
export const restSound = () => { const said = metaGet('restSound', 'always'); return CHOICES.some(([key])=>key === said) ? said : 'always'; };
export const restSoundWords = () => ({ always: 'Always play', over: 'Mix with my music', off: 'No beep' })[restSound()];
// 'rolling' has the file running muted before the rest ends, and 'file' starts it at the end, which left a second without
// music before the beep. 'mixing' is the file over music, and 'tones' is Web Audio.
const WAYS = { always: ['rolling', 'file'], over: ['mixing', 'tones'], off: [''] };
const wayNumber = () => (metaGet('restSoundTry', {}) || {})[restSound()] === 1 ? 1 : 0;
const wayNow = () => WAYS[restSound()][wayNumber()];
function setWay(n){ metaSet('restSoundTry', Object.assign({}, metaGet('restSoundTry', {}), { [restSound()]: n })); unlocked = false; }

// Three beeps, the last one higher and longer: [start, length] in seconds, then the pitch.
const BEEPS = [[0.02, 0.2, 880], [0.32, 0.2, 880], [0.62, 0.5, 1175]], LASTS = 1.14, LOUD = 0.8;
// How Safari treats this page's sound: 'ambient' mixes with other apps, and 'auto' lets a file take over. Left alone
// unless it has to change, as in the version that was heard.
const sessionType = type => { try { const s = navigator.audioSession; if(s && s.type !== type) s.type = type; } catch(e){} };

// ---------- as a file ----------
const RATE = 16000;   // samples a second, one byte each
// The beeps, with this many seconds of silence before them.
function beepFile(lead){
  const n = Math.round(RATE * (lead + LASTS)), bytes = new Uint8Array(44 + n), view = new DataView(bytes.buffer), text = (at, s) => { for(let i = 0; i < s.length; i++) bytes[at + i] = s.charCodeAt(i); };
  text(0, 'RIFF'); view.setUint32(4, 36 + n, true); text(8, 'WAVEfmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE, true); view.setUint16(32, 1, true); view.setUint16(34, 8, true); text(36, 'data'); view.setUint32(40, n, true);
  bytes.fill(128, 44);
  BEEPS.forEach(([from, length, pitch])=>{
    for(let i = 0; i < length * RATE; i++){
      const t = i / RATE, edge = Math.min(1, t / 0.01, (length - t) / 0.03);   // in and out softly, or it clicks
      bytes[44 + Math.round((lead + from) * RATE) + i] = 128 + Math.round(127 * LOUD * edge * Math.sin(2 * Math.PI * pitch * t));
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
  if(lead !== LEAD) return;
  clip.removeAttribute('src'); clip.load();
  lead = null;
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
// ---------- as Web Audio ----------
const WAKES = 300;   // ms. A late beep would come in the next set
let audioCtx = null, stale = false;   // `stale` once the player was in another app: an iPhone can leave an old one mute
function openContext(){
  const AC = window.AudioContext || window.webkitAudioContext;
  if(!AC) return;
  if(stale && audioCtx){ try { audioCtx.close(); } catch(e){} audioCtx = null; }
  stale = false;
  if(!audioCtx) audioCtx = new AC();
  if(audioCtx.state !== 'running') audioCtx.resume();
}
function beep(){
  const t0 = audioCtx.currentTime;
  BEEPS.forEach(([from, length, pitch])=>{
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain(), at = t0 + from;
    osc.type = 'sine'; osc.frequency.value = pitch;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(LOUD, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(at); osc.stop(at + length + 0.02);
  });
}
const pauseFor = ms => new Promise(done=>setTimeout(done, ms));
async function playTones(){
  if(!audioCtx) return false;
  if(audioCtx.state !== 'running') await Promise.race([audioCtx.resume(), pauseFor(WAKES)]);
  // Asked of one that still sleeps, the beeps would wait in it and play in the next set.
  if(audioCtx.state !== 'running') return false;
  beep();
  return true;
}
// A new one may only start in a tap, so the next one anywhere brings it.
document.addEventListener('visibilitychange', ()=>{
  if(document.visibilityState !== 'visible' || !audioCtx) return;
  stale = true;
  document.addEventListener('click', primeSound, { once: true, capture: true });
});

// ---------- both ----------
// For every tap that starts a rest or goes on with one. Call it in the tap itself, before anything that waits.
export function primeSound(){
  const way = wayNow();
  if(!way) return;
  try {
    sessionType(way === 'mixing' ? 'ambient' : 'auto');
    if(way === 'tones') openContext(); else unlockClip();
  } catch(e){}
}
// Resolves to whether the phone let it through. It can't tell a phone on silent.
export async function playSound(){
  const way = wayNow();
  if(!way) return false;
  try {
    return way === 'tones' ? await playTones() : way === 'rolling' ? await turnUp() : await playClip();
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
  '<p class="quiet">Training with music? Pick one of the last two. On an iPhone, music that a beep has stopped doesn\'t start again by itself. No alert comes while the phone is locked. For this phone only.</p></div>'; };
export function wireRestSound(ctx, redraw){
  const box = $('#rest-sound', ctx), button = $('#rest-sound-test', box), said = $('#rest-sound-said', box), other = $('#rest-sound-other', box);
  $$('[data-sound]', box).forEach(b=>{ b.onclick = ()=>{ metaSet('restSound', b.dataset.sound); hushSound(); unlocked = false; primeSound(); redraw(); }; });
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
    $('p', other).textContent = (restSound() === 'over' ? 'Not on silent, and heard nothing?' : number ? 'Heard nothing?' : 'Heard nothing, or not all of it?') + ' That was way ' + (number + 1) + ' of 2.';
    $('.button', other).textContent = 'Try way ' + (2 - number);
    $('.button', other).onclick = ()=>{ setWay(1 - number); test(); };
  };
  button.onclick = test;
}
