// Finding elements on the page, toasts and the choice dialog.
import { esc } from '../util.js';
import { icon } from './icons.js';
import { leave, tappedThrough } from './motion.js';

export const root = document.getElementById('husky-root');
export const $ = (sel, ctx) => (ctx||root).querySelector(sel);
export const $$ = (sel, ctx) => Array.from((ctx||root).querySelectorAll(sel));

// The second tap of a double tap does nothing, when the first one put something else under the finger: one in the
// same spot, this soon after. Call it from the click that opens or closes something.
const DOUBLE_TAP = 350, SAME_SPOT = 24;   // ms, px
// A click from the keyboard has no place, and no count of its own.
const isTap = e => e.detail > 0;
let firstTap = null;
export function ignoreNextTap(e){
  // Its press too, or the keyboard would move to what is under the finger now.
  if(!firstTap) ['mousedown', 'click'].forEach(type=>document.addEventListener(type, second=>{
    if(!isTap(firstTap) || !isTap(second) || second.timeStamp - firstTap.timeStamp >= DOUBLE_TAP || Math.hypot(second.clientX - firstTap.clientX, second.clientY - firstTap.clientY) > SAME_SPOT) return;
    second.preventDefault();
    second.stopImmediatePropagation();
  }, true));
  // Copied now: a test's clock gives an event its time only once it is read.
  firstTap = { detail: e.detail, timeStamp: e.timeStamp, clientX: e.clientX, clientY: e.clientY };
}
// Gives the keyboard back to what opened a sheet. A redraw may have replaced it, so it is found by its id.
export function focusBack(opener){
  const at = opener && (opener.isConnected ? opener : opener.id && document.getElementById(opener.id));
  if(at) at.focus({ preventScroll:true });
}

// Whether the keyboard is on nothing, because a redraw or a closed page took away what it was on.
export const lostFocus = () => { const at = document.activeElement; return !at || at === document.body || !at.getClientRects().length; };

// ---------- toasts & choice dialog ----------
const recentToasts = {}, TOAST_ICONS = { success: 'check', warn: 'info-circle', error: 'alert-circle' };
// Returns what takes it away, for a newer one that replaces it.
export function toast(msg, kind, ms, onTap){
  const text = String(msg);
  const now = Date.now();
  if(recentToasts[text] && now - recentToasts[text] < 3000) return;
  recentToasts[text] = now;
  const box = $('#hp-toasts');
  if(!box) return;
  const t = document.createElement('div');
  t.className = 'hp-toast ' + (kind || 'info');
  t.innerHTML = icon(TOAST_ICONS[kind] || 'info-circle') + '<span>' + esc(text) + '</span>';
  const remove = ()=>{ delete recentToasts[text]; if(t.parentNode) leave(t); };
  // Under the celebration nobody can see what they take back.
  t.onclick = e=>{ if(e && tappedThrough(e)) return; remove(); if(onTap) onTap(); };
  if(onTap){ t.tabIndex = 0; t.setAttribute('role', 'button'); t.onkeydown = e=>{ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); t.onclick(); } }; }
  box.appendChild(t);
  setTimeout(remove, ms || (kind === 'error' ? 7000 : 3500));
  return remove;
}
// A message that takes a change back. Only the last change can be undone, so a newer one replaces it.
const UNDO_FOR = 8000;   // ms
let dropOffer = null;
// Also for a change that offers nothing: the message on the screen is about an older one.
export function dropUndo(){ if(dropOffer) dropOffer(); dropOffer = null; }
export function offerUndo(said, undo){
  dropUndo();
  dropOffer = toast(said + '. Tap here to undo.', 'success', UNDO_FOR, undo);
}
export function choose(title, bodyHtml, options){
  return new Promise(resolve=>{
    const m = $('#hp-choice-modal'), from = document.activeElement;
    $('#hp-choice-title').textContent = title;
    $('#hp-choice-body').innerHTML = bodyHtml;
    $('#hp-choice-foot').innerHTML = options.map((o,i)=>
      '<button type="button" data-i="' + i + '" class="' + (o.cls || '') + '">' + esc(o.label) + '</button>').join('');
    $$('#hp-choice-foot button').forEach(b=>{
      b.onclick = ()=>{
        m.classList.remove('open');
        // The keyboard goes back to the button that asked. Not to a field, which would open the phone's own keyboard.
        if(from && from.isConnected && from.matches('button, [role="checkbox"]')) from.focus({ preventScroll: true });
        resolve(options[Number(b.dataset.i)].value);
      };
    });
    m.classList.add('open');
  });
}
