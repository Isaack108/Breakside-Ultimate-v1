// A small buzz on ticks, saved sets and a finished day, where the phone can do it. Nothing
// depends on it: the screen always says the same thing.
//
// Android gets lengths and patterns. An iPhone has no way to ask for a buzz, but its on/off
// switch ticks when a finger taps it, so an invisible one lies over the button and passes the
// tap on (docs/roadmap.md#haptics). Checked in Safari's code, not promised by Apple.
import { metaGet, metaSet } from '../storage/local.js';
import { $ } from './dom.js';

const BUZZES = { tick: 15, set: 25, done: [20, 60, 45] };
const hasSwitch = () => !!window.HTMLInputElement && 'switch' in window.HTMLInputElement.prototype && navigator.maxTouchPoints > 0;
// Firefox on Android says it can, and does nothing.
const canVibrate = () => !!navigator.vibrate && navigator.maxTouchPoints > 0 && !/Firefox\//.test(navigator.userAgent);

// Kept on this phone only: another one may feel different, or have none.
export const wantsBuzz = () => metaGet('tapBuzz', true) !== false;
export function buzz(kind){
  if(!wantsBuzz() || !canVibrate()) return;
  try { navigator.vibrate(BUZZES[kind]); } catch(e){}
}

const SWIPE = 10;   // px a finger may move and still have tapped
// Lays the iPhone's switch over a button. The tap goes on to the button itself.
export function feelTap(button){
  if(!button || !hasSwitch() || !wantsBuzz()) return;
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.setAttribute('switch', '');
  box.setAttribute('aria-hidden', 'true');
  box.tabIndex = -1;
  box.className = 'tap-switch';
  // The switch claims the touch, so it could take the start of a swipe for a tap.
  let from = null, swiped = false;
  box.addEventListener('touchstart', e=>{ from = e.touches[0]; swiped = false; }, { passive: true });
  box.addEventListener('touchmove', e=>{ const at = e.touches[0]; if(from && Math.hypot(at.clientX - from.clientX, at.clientY - from.clientY) > SWIPE) swiped = true; }, { passive: true });
  box.addEventListener('touchcancel', ()=>{ swiped = true; });
  box.addEventListener('click', e=>{ if(swiped){ swiped = false; e.preventDefault(); e.stopPropagation(); } });
  button.appendChild(box);
}

// The page in You, only on a phone that can do it.
export const canBuzz = () => hasSwitch() || canVibrate();
export function buzzCardHtml(){
  if(!canBuzz()) return '';
  const choice = (on, text) => '<button type="button" class="choice" id="buzz-' + (on ? 'on' : 'off') + '" data-buzz="' + (on ? 'on' : 'off') + '" aria-pressed="' + (wantsBuzz() === on) + '">' + text + '</button>';
  return '<div id="tap-buzz"><p>A small buzz when you tick an exercise, save a set or finish a day.</p>' +
    '<div class="choices">' + choice(true, 'On') + choice(false, 'Off') + '</div>' +
    '<p class="quiet">' + (canVibrate() ? 'With <i>Off</i>, the rest timer still buzzes when it ends. ' : '') + 'For this phone only.</p></div>';
}
export function wireBuzzCard(ctx, redraw){
  const card = $('#tap-buzz', ctx);
  if(card) card.querySelectorAll('[data-buzz]').forEach(b=>{ b.onclick = ()=>{ metaSet('tapBuzz', b.dataset.buzz === 'on'); buzz('tick'); redraw(); }; });
}
