// The sound at the end of a rest, and the page in You where it is chosen.
//
// An iPhone on silent mutes what a page makes with Web Audio, and plays a sound file, as it plays a video. A sound file
// also stops another app's music for as long as it lasts, which Web Audio doesn't. So the choice is the player's:
// 'always' is a file, 'mixed' is Web Audio, and 'off' is neither. No page can tell whether a phone is on silent.
import { metaGet, metaSet } from '../storage/local.js';
import { $, $$ } from './dom.js';

// Kept on this phone only, as the buzz is.
const CHOICES = [['always', 'Always, even on silent'], ['mixed', 'Only when the phone isn\'t on silent'], ['off', 'No sound']];
export const restSound = () => { const said = metaGet('restSound', 'always'); return CHOICES.some(([key])=>key === said) ? said : 'always'; };
export const restSoundWords = () => ({ always: 'Always', mixed: 'Not on silent', off: 'Off' })[restSound()];

// Three beeps, the last one higher and longer: [start, length] in seconds, then the pitch.
const BEEPS = [[0.02, 0.2, 880], [0.32, 0.2, 880], [0.62, 0.5, 1175]], LASTS = 1.2, LOUD = 0.8;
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
// file muted, which stops nobody's music, and it may then play by itself when the rest ends.
function unlockClip(){
  if(!clip){ clip = new Audio(URL.createObjectURL(beepFile())); clip.preload = 'auto'; }
  if(unlocked || !clip.paused) return;
  clip.muted = true; wanted = false;
  const ready = ()=>{ if(wanted) return; clip.pause(); clip.currentTime = 0; clip.muted = false; };
  clip.play().then(()=>{ ready(); unlocked = true; }, ready);
}
// ---------- as Web Audio ----------
let audioCtx = null;
function openContext(){
  const AC = window.AudioContext || window.webkitAudioContext;
  if(!AC) return;
  if(!audioCtx) audioCtx = new AC();
  if(audioCtx.state !== 'running') audioCtx.resume();
}
function beep(){
  if(!audioCtx) return;
  if(audioCtx.state !== 'running') audioCtx.resume();
  const t0 = audioCtx.currentTime;
  BEEPS.forEach(([from, length, pitch])=>{
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain(), at = t0 + from;
    osc.type = 'sine'; osc.frequency.value = pitch;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(LOUD / 2, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(at); osc.stop(at + length + 0.02);
  });
}
// ---------- both ----------
// For every tap that starts a rest or goes on with one.
export function primeSound(){
  const wants = restSound();
  if(wants === 'off') return;
  try { openContext(); } catch(e){}
  if(wants !== 'always') return;
  // It is only the spare here, and asleep it can't keep another app's music from starting again after the file.
  try { unlockClip(); if(audioCtx) audioCtx.suspend(); } catch(e){}
}
const tryBeep = ()=>{ try { openContext(); beep(); } catch(e){} };
export function playSound(){
  const wants = restSound();
  if(wants === 'off') return;
  if(wants === 'mixed' || !clip){ tryBeep(); return; }
  try {
    wanted = true; clip.muted = false; clip.currentTime = 0;
    // Turned down by the browser after all: the other way may still be heard.
    clip.play().catch(tryBeep);
  } catch(e){ tryBeep(); }
}

// ---------- the page in You ----------
export const restSoundHtml = () => '<div id="rest-sound"><p>What you hear when a rest between sets ends, while the app is open.</p>' +
  '<div class="choices stack">' + CHOICES.map(([key, words])=>'<button type="button" class="choice" data-sound="' + key + '" aria-pressed="' + (restSound() === key) + '">' + words + '</button>').join('') + '</div>' +
  '<p><button type="button" class="button" id="rest-sound-try"' + (restSound() === 'off' ? ' disabled' : '') + '>Hear it</button></p>' +
  '<p class="quiet">With <i>Always</i>, music from another app stops for about a second. If it doesn\'t start again by itself, choose the second one. No sound plays while the phone is locked. For this phone only.</p></div>';
export function wireRestSound(ctx, redraw){
  const box = $('#rest-sound', ctx);
  $$('[data-sound]', box).forEach(b=>{ b.onclick = ()=>{ metaSet('restSound', b.dataset.sound); primeSound(); redraw(); }; });
  // A tap can play it at once, so this doesn't show whether it is unlocked for later.
  $('#rest-sound-try', box).onclick = ()=>{ if(restSound() !== 'mixed' && !clip) clip = new Audio(URL.createObjectURL(beepFile())); playSound(); };
}
