// The sound at the end of a rest, and the page in You where it is chosen. Starting a rest makes no sound, and takes
// nothing from another app's music: only the end is told.
//
// An iPhone can't mix with music and also play on silent (tried by the owner, and in WebKit's source: see
// docs/decisions.md), so the choice is the player's. 'mixed' is Web Audio, which plays over music and may be mute on
// silent. 'loud' is a sound file, which is the other way around. 'off' is neither.
import { metaGet, metaSet } from '../storage/local.js';
import { $, $$ } from './dom.js';

// Kept on this phone only, as the buzz is.
const CHOICES = [['mixed', 'Mix with my music'], ['loud', 'Always play, even on silent (stops music)'], ['off', 'No sound']];
export const restSound = () => { const said = metaGet('restSound', 'mixed'); return CHOICES.some(([key])=>key === said) ? said : 'mixed'; };
export const restSoundWords = () => ({ mixed: 'Mix with my music', loud: 'Always play', off: 'No sound' })[restSound()];

// Three beeps, the last one higher and longer: [start, length] in seconds, then the pitch.
const BEEPS = [[0.02, 0.2, 880], [0.32, 0.2, 880], [0.62, 0.5, 1175]], LASTS = 1.2, LOUD = 0.8;
// How Safari treats this page's sound: 'ambient' mixes with other apps, and 'auto' lets a sound file take over.
const sessionType = type => { try { if(navigator.audioSession) navigator.audioSession.type = type; } catch(e){} };

// ---------- over music ----------
// One audio context for each rest, made by the tap that starts it, because browsers only allow sound after a tap. It is
// silent until the beep, and gone after it: an iPhone can leave an old one mute.
let audioCtx = null, unused = null;   // `unused` counts down after a tap that may start no rest
function openContext(){
  const AC = window.AudioContext || window.webkitAudioContext;
  if(!AC) return;
  sessionType('ambient');   // before there is a context, or an iPhone could stop the music for it
  if(!audioCtx) audioCtx = new AC();
  if(audioCtx.state !== 'running') audioCtx.resume();
}
// 'auto' first: Safari only lets go of the phone's sound while the page asks for nothing special. With no context and no
// file playing, it takes nothing either.
function dropContext(){
  stopUnused();
  if(!audioCtx) return;
  const old = audioCtx;
  audioCtx = null;
  if(!filePlayed) sessionType('auto');   // after the file it could take over again, even when it is over
  try { old.close(); } catch(e){}
}
const stopUnused = ()=>{ clearTimeout(unused); unused = null; };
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
// After a few seconds in another app, an iPhone can keep a mixing page mute (seen by others on iOS 27.2). A new context
// mends it, but may only start in a tap. So the next tap anywhere brings one, and until then the old one is asked to go on.
function renewAtTap(){
  if(!resting || ending) return;
  if(audioCtx) dropContext();
  primeSound();
}
function onReturn(){
  if(!resting || restSound() !== 'mixed') return;
  if(audioCtx) audioCtx.resume();
  document.addEventListener('click', renewAtTap, { once: true, capture: true });
}
document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState === 'visible') onReturn(); });

// ---------- on silent too, as a file ----------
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
let clip = null, filePlayed = false;
// Loading it in a tap is enough for Safari to let it play by itself later. It was played muted here once, and turning the
// sound back on stopped the music and let a blip out at the start of the rest.
function unlockClip(){
  if(clip) return;
  clip = new Audio(URL.createObjectURL(beepFile()));
  clip.load();
}

// ---------- both ----------
let resting = false, ending = null;   // `ending` is the beep that is playing
const WAKES = 300;   // ms. A late beep would come in the next set
const UNUSED = 5000;   // ms. A tap that started no rest after all
// For every tap that starts a rest or goes on with one. Makes no sound.
export function primeSound(){
  const wants = restSound();
  if(wants === 'off') return;
  try {
    if(wants === 'loud'){ dropContext(); unlockClip(); return; }
    openContext();
    stopUnused();
    if(!resting) unused = setTimeout(dropContext, UNUSED);
  } catch(e){}
}
// Between startRest and stopRest (rest-timer.js).
export function holdSound(on){
  resting = on;
  if(on) stopUnused(); else if(!ending) dropContext();
}
const pauseFor = ms => new Promise(done=>setTimeout(done, ms));
// Resolves to whether the phone let it through. It can't tell a phone on silent. `trying` leaves a running rest alone.
export async function playSound(trying = false){
  const wants = restSound();
  if(!trying) resting = false;
  if(wants === 'off'){ dropContext(); return false; }
  try {
    if(wants === 'loud'){
      dropContext();
      sessionType('auto');
      if(!clip) return false;
      filePlayed = true;
      clip.currentTime = 0;
      await clip.play();
      return true;
    }
    if(!audioCtx) return false;   // nothing was tapped since the page loaded
    const used = audioCtx, mine = ending = {};
    stopUnused();
    if(used.state !== 'running') await Promise.race([used.resume(), pauseFor(WAKES)]);
    // Beeps asked of a context that sleeps would wait in it, and play at the start of the next rest.
    const awake = used === audioCtx && used.state === 'running' && (trying || !resting), from = used.currentTime;
    if(awake){ beep(); await pauseFor(LASTS * 1000 + 300); }
    const heard = awake && used.currentTime > from;   // its clock stands still when the phone holds it back
    // Only the last beep tidies up, or it would cut that one off.
    if(ending === mine){ ending = null; if(used === audioCtx && (!heard || (!resting && !unused))) dropContext(); }
    return heard;
  } catch(e){ return false; }
}

// ---------- the page in You ----------
const TRY_AFTER = 3000;   // ms. Long enough to hear that the music goes on
export const restSoundHtml = () => '<div id="rest-sound"><p>What you hear when a rest ends, while the app is open. Starting a rest makes no sound.</p>' +
  '<div class="choices stack">' + CHOICES.map(([key, words])=>'<button type="button" class="choice" data-sound="' + key + '" aria-pressed="' + (restSound() === key) + '">' + words + '</button>').join('') + '</div>' +
  '<p><button type="button" class="button" id="rest-sound-try"' + (restSound() === 'off' ? ' disabled' : '') + '>Try it</button> <span class="quiet" id="rest-sound-said" role="status"></span></p>' +
  '<p class="quiet">Mixed with music, it may stay quiet while an iPhone is on silent. An iPhone can\'t do both, or turn your music down for it. If you leave the app during a rest, tap the screen once when you are back. No sound plays while the phone is locked. For this phone only.</p></div>';
export function wireRestSound(ctx, redraw){
  const box = $('#rest-sound', ctx);
  $$('[data-sound]', box).forEach(b=>{ b.onclick = ()=>{ metaSet('restSound', b.dataset.sound); primeSound(); redraw(); }; });
  // The same way as a real rest: ready at the tap, and heard later without one.
  const button = $('#rest-sound-try', box), said = $('#rest-sound-said', box);
  button.onclick = ()=>{
    primeSound();
    button.disabled = true;
    said.textContent = 'It beeps in 3 seconds.';
    setTimeout(()=>{ playSound(true).then(yes=>{ button.disabled = false; said.textContent = yes ? 'That was it.' : 'Your phone held it back. Try it again.'; }); }, TRY_AFTER);
  };
}
