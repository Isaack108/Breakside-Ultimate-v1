// What *Change today* opens, from the last row of the status card: everything that changes the day, in one sheet. The
// change-day sheet of the screen map (PR 15) takes its place.
import { limitsActive } from '../engine/limits.js';
import { todayStr } from '../storage/state.js';
import { dayStateButton, openDayState } from './day-state.js';
import { $, ignoreNextTap } from './dom.js';
import { feelTap } from './haptics.js';
import { icon } from './icons.js';
import { glideTo } from './motion.js';
import { dropSheet, openSheet } from './sheet.js';
import { isSwapped, openSubstitute } from './substitute.js';
import { timeAwayLinkHtml, wireTimeAway } from './time-away.js';

const row = (words, button) => '<div class="row"><span class="main">' + words + '</span>' + button + '</div>';
export const changeWords = dateStr => 'Change ' + (dateStr === todayStr ? 'today' : 'this day');
export function changeSheetHtml(d, canMarkAll){
  const { dateStr } = d, away = dateStr === todayStr ? timeAwayLinkHtml() : '';
  return '<div class="sheet-head"><div><h2 class="title-s" id="change-title" tabindex="-1">' + changeWords(dateStr) + '</h2></div>' +
      '<button type="button" class="round" data-way-out aria-label="Close">' + icon('x') + '</button></div>' +
    '<div class="sheet-body" tabindex="0"><div class="changes">' +
      (canMarkAll ? row('Did all of it already?', '<button type="button" class="button" id="day-all">Mark all done</button>') : '') +
      row('No gym or no field?', '<button type="button" class="button" data-role="substitute-day">' + (isSwapped(dateStr) ? icon('check', 's') + 'Swapped' : 'Swap') + '</button>') +
      row('Rest, practice or game?', dayStateButton(dateStr, 'This day')) +
      (limitsActive() ? '' : row('Injured or hurting?', '<button type="button" class="button" data-open-limits>Set limits</button>')) +
      (away ? row('Been away, ill or hurt?', away) : '') + '</div></div>';
}
// The open one, so that a redraw of the day behind it fills it again.
let now = null;
export const refreshChange = (d, canMarkAll, acts) => { if(!now) return; if(now !== d.dateStr) dropSheet(); else fill(d, canMarkAll, acts); };
// `acts` is { redraw, markAll }. Every choice closes the sheet first, and most open one of their own.
function fill(d, canMarkAll, { redraw, markAll }){
  const box = $('#change-sheet').firstElementChild;
  box.innerHTML = changeSheetHtml(d, canMarkAll);
  const on = (selector, act) => { const b = $(selector, box); if(b) b.onclick = e=>{ ignoreNextTap(e); dropSheet(); if(act) return act(); }; };
  on('#day-all', markAll);
  feelTap($('#day-all', box));
  on('[data-role="substitute-day"]', ()=>openSubstitute(d));
  on('[data-role="day-state"]', ()=>openDayState(d.dateStr, redraw));
  on('[data-open-limits]');   // the editor opens itself (limits.js)
  // Its question is near the top of the day.
  wireTimeAway(box, async ()=>{ dropSheet(); await redraw(); const card = $('#hp-away-card'); if(card) glideTo(card); });
}
export function openChange(d, canMarkAll, acts){
  fill(d, canMarkAll, acts);
  now = d.dateStr;
  openSheet($('#change-sheet'), ()=>$('#status-change'), ()=>{ now = null; });
}
