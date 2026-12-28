// What today shows once everything on it is ticked, and which exercise comes next.
import { limits } from '../engine/limits.js';
import { hasSoreSpot, hasUpperSpot, opensLimits, saidIll, saidPain } from '../engine/readiness.js';
import { readinessCache, settings, todayStr } from '../storage/state.js';
import { $ } from './dom.js';
import { buzz } from './haptics.js';
import { fly, glideTo } from './motion.js';

// Practice and game days are left out: some of their work waits until after it, or is optional,
// and the app can't know whether it has been played.
export const isTrainingToday = d => d.dateStr === todayStr && !d.status.isOff && !d.isRest && d.cls !== 'blocked' && d.cls !== 'semi';
// Today's check-in form, which may hold answers that aren't saved yet.
let form = null;
export function answersSoFar(f){ form = f; }
const toughDay = d => {
  const said = readinessCache[d.dateStr], back = d.back, unsaved = form && form.date === d.dateStr ? form.state : null;
  return (!!unsaved && (opensLimits(unsaved) || saidIll(unsaved))) || saidPain(said) || saidIll(said) || hasSoreSpot(d) || hasUpperSpot(d) ||
    (!!back && !!(back.hurt || back.ill || back.level || back.weeks)) ||
    limits().since === d.dateStr || settings.limitsRaisedOn === d.dateStr;
};
// 'done' is the teal block, 'plain' one line: never a celebration after pain or illness.
export function dayEnd(d, rows){
  if(!isTrainingToday(d) || rows.every(r=>r.color === 'green') || !rows.every(r=>r.checked)) return '';
  return toughDay(d) ? 'plain' : 'done';
}
// The first exercise that isn't ticked. Recovery is optional, so it is never next.
export function nextUp(d, rows){
  const next = isTrainingToday(d) && rows.find(r=>!r.checked && r.color !== 'green');
  return next ? next.slotKey : null;
}

// The disc's trail is drawn in a 320 by 132 space and stretched to the block.
export function dayEndHtml(d, rows){
  const end = dayEnd(d, rows);
  if(!end) return '';
  if(end === 'plain') return '<div class="day-end-plain" data-part="day-end">Day done.</div>';
  return dayEndBlock(rows.length);
}
export function dayEndBlock(done){
  return '<div class="day-end" data-part="day-end">' +
    '<svg class="day-end-trail" viewBox="0 0 320 132" preserveAspectRatio="none" aria-hidden="true"><path d="M0 126C100 126 200 120 284 16L296 38C206 132 100 128 0 128Z"/></svg>' +
    '<span class="day-end-disc" aria-hidden="true"><span><i></i></span></span>' +
    '<span class="day-end-number">' + done + '</span><span class="day-end-words">exercise' + (done === 1 ? '' : 's') + '<br>done</span></div>';
}

const TABS = 80;   // px at the bottom of the screen that the tabs cover
// The disc flies only for the tap that finished the day, on this phone.
let finishedBy = null;
export function tapped(dateStr){ finishedBy = dateStr; $('#hp-said').textContent = ''; }
export function celebrate(box, d, rows){
  if(finishedBy !== d.dateStr) return;
  finishedBy = null;
  const end = dayEnd(d, rows), block = $('[data-part="day-end"]', box);
  if(!block) return;
  $('#hp-said').textContent = end === 'done' ? 'All ' + rows.length + ' done.' : block.textContent;   // for a screen reader
  const at = block.getBoundingClientRect();
  if(at.top < 0 || at.bottom > window.innerHeight - TABS) glideTo(block, 'center');
  if(end !== 'done') return;
  buzz('done');
  fly(block);
}
