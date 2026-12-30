// A sheet that rises over the screen: opening it, and every way out of it. It closes with a swipe
// down, a tap outside, Escape, a button with data-way-out, or the phone's Back. What a sheet holds
// is up to who opens it. The old sheets, with hp-modal, still open and close themselves.
import { $, $$ } from './dom.js';
import { dragDown } from './motion.js';
import { sheetClosed, sheetOpened } from './panels.js';

let shut = null;   // closes the open one
const wired = new WeakSet();
// What is behind a sheet can't be reached with the keyboard or a screen reader.
const behind = () => $$('.hp-wrap, .hp-rest-bar, .hp-today-jump');
const onKey = e=>{ if(e.key === 'Escape' && !$('.hp-modal.open')) dropSheet(); };

// `el` is a .sheet with a .sheet-head and a .sheet-body, and a title that can have focus. `opener` finds
// what to give the keyboard back to, because a redraw may have replaced it. `closed` runs after.
export function openSheet(el, opener, closed){
  if(shut) dropSheet();
  const leave = ()=>{
    shut = null;
    el.classList.remove('open');
    document.removeEventListener('keydown', onKey);
    behind().forEach(x=>{ x.inert = false; });
    const at = opener();
    if(at) at.focus({ preventScroll: true });
    closed();
  };
  shut = leave;
  el.onclick = e=>{ if(e.target === el || (e.target.closest && e.target.closest('[data-way-out]'))) dropSheet(); };
  document.addEventListener('keydown', onKey);
  behind().forEach(x=>{ x.inert = true; });
  if(!wired.has(el)){ wired.add(el); dragDown(el.firstElementChild, ()=>$('.sheet-body', el), dropSheet); }
  $('.sheet-body', el).scrollTop = 0;
  el.classList.add('open');
  $('[tabindex="-1"]', el).focus({ preventScroll: true });
  sheetOpened(leave);
}
export function dropSheet(){
  if(!shut) return;
  const out = shut;
  out();
  sheetClosed(out);
}
