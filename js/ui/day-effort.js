// *How hard was that?* on Today: one number from 1 to 10 for the whole day's training, practice or game included. It is
// saved apart from the check-in, so it never counts as one. No rule of the plan reads it. On a
// practice, game or pickup day it also says that it was played: see isDayOver in day-end.js.
import { DEFAULT_READINESS, readinessCache, todayStr } from '../storage/state.js';
import { storageAPI } from '../storage/local.js';
import { kindOfDay, skipEffort, skippedEffort, tapped } from './day-end.js';
import { $, $$, ignoreNextTap, lostFocus } from './dom.js';
import { buzz, feelTap } from './haptics.js';
import { icon } from './icons.js';
import { tappedThrough } from './motion.js';

const MOST = 10;
export const effortOn = dateStr => { const { sessionRpe } = readinessCache[dateStr] || {}; return sessionRpe == null ? null : sessionRpe; };
function question(d){
  const kind = kindOfDay(d);
  return 'How hard was ' + (kind === 'event' ? 'today' : kind === 'pickup' ? 'pickup' : d.session === 'game' ? 'the game' : d.session ? 'practice' : 'that') + '?';
}
let openOn = null;   // the day whose row was opened by a tap
export const openEffort = dateStr => { openOn = dateStr; };

export async function saveEffort(dateStr, value){
  readinessCache[dateStr] = Object.assign({}, readinessCache[dateStr] || DEFAULT_READINESS, { sessionRpe: value });
  await storageAPI.set('readiness:' + dateStr, JSON.stringify(readinessCache[dateStr]));
}

// *Clear*: today's isn't asked for again. An answer taken back with its number or the practice's circle was more likely a
// mis-tap, so it is asked for once the day is done.
export async function clearEffort(dateStr){
  if(dateStr === todayStr) skipEffort();
  await saveEffort(dateStr, null);
}

// The question asks for itself once nothing is left to do, with a way past it. `ended` is whether the day is.
export const asksItself = (d, ended) => !!ended && d.dateStr === todayStr && effortOn(d.dateStr) === null && !skippedEffort();
// The numbers, in two rows of five. Half steps saved before are on none of them.
const scaleHtml = now => '<div class="scale" role="group" aria-label="1 is easy, 10 is all out">' + Array.from({ length: MOST }, (_, i) =>
  '<button type="button" class="choice" data-effort="' + (i + 1) + '" aria-pressed="' + (now === i + 1) + '" aria-label="' + (i + 1) + ' of ' + MOST + '">' + (i + 1) + '</button>').join('') +
  '</div><div class="scale-ends quiet" aria-hidden="true"><span>1 easy</span><span>10 all out</span></div>';
export function effortHtml(d, ended){
  const now = effortOn(d.dateStr), asks = asksItself(d, ended), open = asks || openOn === d.dateStr, words = question(d);
  const whole = d.session || kindOfDay(d) === 'pickup' ? '<p class="quiet">Count the whole day together.</p>' : '';
  return '<div class="effort">' + (asks ? '<div class="effort-asks"><h3 class="heading" id="day-effort" tabindex="-1">' + words + '</h3><button type="button" class="link" id="effort-skip">Skip</button></div>'
    : '<button type="button" class="row tap" id="day-effort" aria-expanded="' + open + '"><b class="main">' + words + '</b><span class="quiet">' + (now === null ? 'Add' : now + ' of ' + MOST) + '</span>' + icon('chevron-down', 's') + '</button>') +
    '<div class="effort-scale" data-fold="effort"' + (open ? '' : ' style="display:none"') + '>' + whole + scaleHtml(now) +
      (now === null ? '' : '<button type="button" class="link" id="effort-clear">Clear</button>') + '</div></div>';
}
// `rows` are the day's, as they were drawn: an answer can be what finishes the day.
export function wireEffort(el, d, rows, redraw){
  const box = $('.effort', el);
  if(!box) return;
  const line = $('button#day-effort', box), skip = $('#effort-skip', box), clear = $('#effort-clear', box);
  // What was tapped is gone after it, so the keyboard goes to the question's row.
  const done = async (e, act)=>{
    // Under the celebration nobody can see what they answer.
    if(tappedThrough(e)) return;
    ignoreNextTap(e);
    openOn = null;
    await act();
    await redraw();
    if(lostFocus() && $('#day-effort', el)) $('#day-effort', el).focus({ preventScroll: true });
  };
  if(line) line.onclick = async e=>{ if(tappedThrough(e)) return; ignoreNextTap(e); openOn = openOn === d.dateStr ? null : d.dateStr; await redraw(); };
  if(skip) skip.onclick = e=>done(e, skipEffort);
  if(clear) clear.onclick = e=>done(e, ()=>clearEffort(d.dateStr));
  $$('[data-effort]', box).forEach(b=>{
    b.onclick = e=>done(e, async ()=>{
      buzz('tick');
      // The one that is set takes itself back.
      if(b.getAttribute('aria-pressed') === 'true') return saveEffort(d.dateStr, null);
      tapped(d, rows);
      await saveEffort(d.dateStr, Number(b.dataset.effort));
    });
    feelTap(b);
  });
}
