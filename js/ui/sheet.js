// Sheets that rise over the screen: opening them, and every way out. A sheet closes with a swipe down, a tap outside,
// Escape, a button with data-way-out, or the phone's Back. What one holds is up to who opens it.
//   openSheet   most of them, one at a time
//   raise       the check-in and the limits, which decide for themselves whether they may close
//   choose      a question, over whatever is open
import { esc } from '../util.js';
import { $, $$, ignoreNextTap } from './dom.js';
import { dragDown } from './motion.js';
import { sheetClosed, sheetOpened } from './panels.js';

// ---------- what lies on top ----------
const raised = [];   // { el, out }, the top one last
const wired = new WeakSet();
const wayOut = () => { if(raised.length) raised[raised.length - 1].out(); };
// Only the top one can be reached, with a finger, the keyboard or a screen reader. Each screen is told itself: when only the
// box around them was, Chrome sometimes went on ignoring taps on a screen that slid in after the sheet had closed.
const reachTop = () => {
  const top = raised[raised.length - 1];
  $$('.wrap > :not(main), .screen, .rest-bar, .sheet').forEach(x=>{ x.inert = !!top && x !== top.el; });
};
document.addEventListener('keydown', e=>{ if(e.key === 'Escape') wayOut(); });

// `el` is a .sheet with a .sheet-head and a .sheet-body, and a title that can have focus. `out` is what every way out
// but the phone's Back runs: tell panels.js about that one with sheetOpened.
export function raise(el, out){
  // A question is last in the page, so nothing can lie over it: a sheet that opens meanwhile goes under it.
  const asks = raised.length && raised[raised.length - 1].el === $('#question-sheet');
  raised.splice(asks ? raised.length - 1 : raised.length, 0, { el, out });
  if(!wired.has(el)){
    wired.add(el);
    dragDown(el.firstElementChild, ()=>$('.sheet-body', el), wayOut);
    el.addEventListener('click', e=>{ if(e.target === el || (e.target.closest && e.target.closest('[data-way-out]'))) wayOut(); });
  }
  $('.sheet-body', el).scrollTop = 0;
  el.classList.add('open');
  reachTop();
  if(!asks) $('[tabindex="-1"]', el).focus({ preventScroll: true });
}
export function lower(el){
  const at = raised.findIndex(x=>x.el === el);
  if(at >= 0) raised.splice(at, 1);
  el.classList.remove('open');
  reachTop();
}
// Whether one is open that the player is saying something in: a check-in, limits, or the answer to a question.
export const isSayingSo = () => raised.some(x=>['check-in-sheet', 'limits-sheet', 'question-sheet'].indexOf(x.el.id) >= 0);

// ---------- most sheets ----------
let shut = null;   // closes the open one
// `opener` finds what to give the keyboard back to, because a redraw may have replaced it. `closed` runs after.
export function openSheet(el, opener, closed){
  if(shut) dropSheet();
  const leave = ()=>{
    shut = null;
    lower(el);
    const at = opener();
    if(at) at.focus({ preventScroll: true });
    closed();
  };
  shut = leave;
  raise(el, dropSheet);
  sheetOpened(leave);
}
export function dropSheet(){
  if(!shut) return;
  const out = shut;
  out();
  sheetClosed(out);
}

// ---------- questions ----------
let lastQuestion = Promise.resolve(), lastTap = null;
document.addEventListener('click', e=>{ lastTap = e; }, true);
// Resolves to the `value` of the option that was tapped. The one with `out: true` changes nothing, and is what a swipe, a tap
// outside, Escape and Back answer. Without one the question stays until it is answered. `cls` is "do" for the main button,
// "plain" for an outline, or nothing. Sync can ask while another question is open, so each waits for the one before it.
export function choose(title, bodyHtml, options){
  const from = document.activeElement;
  lastQuestion = lastQuestion.then(()=>askNow(title, bodyHtml, options, from));
  return lastQuestion;
}
const askNow = (title, bodyHtml, options, from) => new Promise(resolve=>{
  const el = $('#question-sheet'), out = options.find(o=>o.out);
  // Its buttons come up where the one that asked was, and the second tap of a double tap is no answer.
  if(lastTap) ignoreNextTap(lastTap);
  $('#question-title').textContent = title;
  $('#question-body').innerHTML = bodyHtml;
  $('#question-foot').innerHTML = options.map((o, i)=>'<button type="button" class="button' + (o.cls ? ' ' + o.cls : '') + '" data-i="' + i + '">' + esc(o.label) + '</button>').join('');
  el.classList.toggle('stays', !out);
  const close = ()=>{
    lower(el);
    // The keyboard goes back to what asked. Not to a field, which would open the phone's own keyboard.
    if(from && from.isConnected && !from.matches('input, textarea')) from.focus({ preventScroll: true });
  };
  const answer = o => { close(); sheetClosed(back); resolve(o.value); };
  const back = ()=>{ if(!out){ sheetOpened(back); return; } close(); resolve(out.value); };   // the phone's Back
  $$('#question-foot button').forEach(b=>{ b.onclick = ()=>answer(options[Number(b.dataset.i)]); });
  raise(el, ()=>{ if(out) answer(out); });
  // A long one scrolls, and the keyboard has to get there.
  const body = $('#question-body');
  body.tabIndex = body.scrollHeight > body.clientHeight ? 0 : -1;
  sheetOpened(back);
});
