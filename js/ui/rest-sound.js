// The sound at the end of a rest, and the page in You where it is chosen.
//
// 'always' plays a sound file, the only thing the owner's iPhone was ever heard to play, also on silent. It stops another
// app's music, and an iPhone doesn't start that again. 'over' plays the same file, but asks Safari to mix it with music,
// which silent mutes. Web Audio alone stayed mute on that phone, so it is only a second way. See docs/decisions.md.
//
// No page can hear whether a phone really made a sound. So each choice has two ways, and the test in You lets the player
// go on to the other one.
import { metaGet, metaSet } from '../storage/local.js';
import { $, $$ } from './dom.js';

// Kept on this phone only, as the buzz is. The name of the second is new, so that a choice to mix from an earlier try, which was mute, counts for nothing.
const CHOICES = [['always', 'Always play, even on silent (stops music)'], ['over', 'Mix with my music (quiet on silent)'], ['off', 'No sound']];
export const restSound = () => { const said = metaGet('restSound', 'always'); return CHOICES.some(([key])=>key === said) ? said : 'always'; };
export const restSoundWords = () => ({ always: 'Always play', over: 'Mix with my music', off: 'No sound' })[restSound()];
// 'file' stays muted until the end. 'primed' is the very first version, which the owner heard: it is unmuted in the tap,
// which can stop the music there and then. 'mixing' is the file over music, and 'tones' is Web Audio.
const WAYS = { always: ['file', 'primed'], over: ['mixing', 'tones'], off: [''] };
const wayNumber = () => (metaGet('restSoundWay', {}) || {})[restSound()] === 1 ? 1 : 0;
const wayNow = () => WAYS[restSound()][wayNumber()];
function setWay(n){ metaSet('restSoundWay', Object.assign({}, metaGet('restSoundWay', {}), { [restSound()]: n })); unlocked = false; }

// Three beeps, the last one higher and longer: [start, length] in seconds, then the pitch.
const BEEPS = [[0.02, 0.2, 880], [0.32, 0.2, 880], [0.62, 0.5, 1175]], LASTS = 1.2, LOUD = 0.8;
// How Safari treats this page's sound: 'ambient' mixes with other apps, and 'auto' lets a file take over. Left alone
// unless it has to change, as in the version that was heard.
const sessionType = type => { try { const s = navigator.audioSession; if(s && s.type !== type) s.type = type; } catch(e){} };

// ---------- as a file ----------
const RATE = 16000;   // samples a second, one byte each
function beepFile(){
  const n = Math.round(RATE * LASTS), bytes = new Uint8Array(44 + n), view = new DataView(bytes.buffer), text = (at, s) => { for(let i = 0; i < s.length; i++) bytes[at + i] = s.charCodeAt(i); };
  text(0, 'RIFF'); view.setUint32(4, 36 + n, true); text(8, 'WAVEfmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE, true); view.setUint16(32, 1, true); view.setUint16(34, 8, true); text(36, 'data'); view.setUint32(40, n, true);
  bytes.fill(128, 44);
  BEEPS.forEach(([from, length, pitch])=>{
    for(let i = 0; i < length * RATE; i++){
      const t = i / RATE, edge = Math.min(1, t / 0.01, (length - t) / 0.03);   // in and out softly, or it clicks
      bytes[44 + Math.round(from * RATE) + i] = 128 + Math.round(127 * LOUD * edge * Math.sin(2 * Math.PI * pitch * t));
    }
  });
  return new Blob([bytes], { type: 'audio/wav' });
}
let clip = null, unlocked = false, wanted = false;   // `wanted` once the rest has ended, so a late unlock doesn't cut it off
// Browsers only allow sound after a tap, and Safari asks for one on each sound. So the tap that starts the rest plays the
// file muted and stops it again, and it may then play by itself when the rest ends. Turning the sound on in the tap is
// what stopped the music and let a blip out, so that waits for the end, and it is off again after it.
function unlockClip(){
  if(!clip){
    clip = new Audio(URL.createObjectURL(beepFile())); clip.preload = 'auto';
    clip.onended = ()=>{ if(wayNow() !== 'primed') clip.muted = true; };
  }
  // One that the phone held back at the end of the last rest mustn't come in the next set.
  if(wanted && !clip.paused && !clip.currentTime){ clip.pause(); if(wayNow() !== 'primed') clip.muted = true; }
  if(unlocked || !clip.paused) return;
  clip.muted = true; wanted = false;
  const ready = ()=>{ if(wanted) return; clip.pause(); clip.currentTime = 0; if(wayNow() === 'primed') clip.muted = false; };
  clip.play().then(()=>{ ready(); unlocked = true; }, ready);
}
async function playClip(){
  if(!clip) return false;   // nothing was tapped since the page loaded
  wanted = true; clip.muted = false; clip.currentTime = 0;
  await clip.play();
  return true;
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
    if(way === 'tones' || way === 'primed') openContext();
    if(way === 'tones') return;
    unlockClip();
    // Only a spare for the file here, as it was then.
    if(way === 'primed' && audioCtx) audioCtx.suspend();
  } catch(e){}
}
// Resolves to whether the phone let it through. It can't tell a phone on silent.
export async function playSound(){
  const way = wayNow();
  if(!way) return false;
  try {
    return way === 'tones' ? await playTones() : await playClip();
  } catch(e){
    unlocked = false;   // the next tap asks again
    return way === 'primed' ? playTones().catch(()=>false) : false;
  }
}

// ---------- the page in You ----------
const TEST_AFTER = 3000, GIVES_UP = 2000;   // ms. Late enough that it plays without the tap, as after a rest
export const restSoundHtml = () => '<div id="rest-sound"><p>What you hear when a rest ends, while the app is open.</p>' +
  '<div class="choices stack">' + CHOICES.map(([key, words])=>'<button type="button" class="choice" data-sound="' + key + '" aria-pressed="' + (restSound() === key) + '">' + words + '</button>').join('') + '</div>' +
  (restSound() === 'off' ? '' : '<div class="acts"><button type="button" class="button" id="rest-sound-test">Test rest sound</button><span class="quiet" id="rest-sound-said" role="status"></span></div>' +
  '<div id="rest-sound-other" hidden><p></p><div class="acts"><button type="button" class="button"></button></div></div>') +
  '<p class="quiet">An iPhone can\'t do both. If the beep stops your music, start the music again yourself. No sound plays while the phone is locked. For this phone only.</p></div>';
export function wireRestSound(ctx, redraw){
  const box = $('#rest-sound', ctx), button = $('#rest-sound-test', box), said = $('#rest-sound-said', box), other = $('#rest-sound-other', box);
  $$('[data-sound]', box).forEach(b=>{ b.onclick = ()=>{ metaSet('restSound', b.dataset.sound); unlocked = false; primeSound(); redraw(); }; });
  if(!button) return;
  // The same as a real rest: made ready by the tap, and played later without one.
  const test = async ()=>{
    primeSound();
    button.disabled = true; other.hidden = true;
    said.textContent = 'It plays in 3 seconds.';
    const number = wayNumber();
    await pauseFor(TEST_AFTER);
    const played = await Promise.race([playSound(), pauseFor(GIVES_UP).then(()=>false)]);
    button.disabled = false; other.hidden = false;
    said.textContent = played ? 'It played.' : 'Your phone blocked it.';
    $('p', other).textContent = (restSound() === 'over' ? 'Not on silent, and heard nothing?' : 'Heard nothing?') + ' That was way ' + (number + 1) + ' of 2.';
    $('.button', other).textContent = 'Try way ' + (2 - number);
    $('.button', other).onclick = ()=>{ setWay(1 - number); test(); };
  };
  button.onclick = test;
}
