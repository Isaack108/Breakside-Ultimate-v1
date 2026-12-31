// What is going on with the player today, in one card: a row for the check-in, one for each rule that took some work out,
// one for the injury limits, and last the way to change the day. How much of the plan is left is under the title (day-level.js). Every row looks the same (icon, name, short value, arrow) and opens a sheet.
// Any screen that shows how the player or a day is doing uses these rows. What a player must do stays outside the
// card, in sight: see caution in icons.js and whyLine in why.js.
import { esc } from '../util.js';
import { metaGet, metaSet } from '../storage/local.js';
import { DEFAULT_READINESS, readinessCache, todayStr } from '../storage/state.js';
import { tookHardNote } from '../engine/hard-days.js';
import { limitsActive } from '../engine/limits.js';
import { lowWeeksNote } from '../engine/readiness.js';
import { throwsWait, tookThrowsNote } from '../engine/throwing.js';
import { changeWords } from './change-day.js';
import { $, ignoreNextTap } from './dom.js';
import { icon } from './icons.js';
import { limitCount } from './limits.js';
import { updateTabBadge } from './panels.js';
import { openCheckIn, shortCheckIn } from './readiness.js';
import { changesInWords } from './substitute.js';
import { keepReasons } from './why.js';

// ---------- the check-in ----------
// *Cancel* on a day without one is remembered on this device, for that day.
const askSkipped = () => metaGet('checkInSkipped', null) === todayStr;
// For the dot on the Today tab.
export const wantsCheckIn = () => !(readinessCache[todayStr] || {}).logged && !askSkipped() && overOn !== todayStr;
// The day whose workout is over, as Today last drew it. Its check-in isn't asked for any more.
let overOn = null;
export function noteDayOver(d, over){ if(d.dateStr === todayStr) overOn = over ? todayStr : null; }
export function skipCheckIn(){ metaSet('checkInSkipped', todayStr); updateTabBadge(); }

// ---------- a row ----------
// `opens` is the attribute that says which sheet it opens. With the id, a redraw keeps the keyboard on the row.
const statusRowHtml = ({ key, mark, label, value, opens }) => '<button type="button" class="row tap" id="status-' + key + '" data-part="status-' + key + '" data-is="' + esc(value) + '" ' + opens + ' aria-haspopup="dialog">' +
  icon(mark) + '<b class="main">' + esc(label) + '</b><span class="quiet">' + esc(value) + '</span>' + icon('chevron-right', 's') + '</button>';
export const statusCardHtml = rows => rows.length ? '<div class="panel status">' + rows.map(statusRowHtml).join('') + '</div>' : '';

function checkInRow({ dateStr }, stored){
  if(dateStr > todayStr) return null;   // it opens on the day
  const asks = !stored.logged && dateStr === todayStr;
  return { key: 'check-in', mark: 'activity', label: asks ? 'How do you feel?' : 'Check-in', value: stored.logged ? shortCheckIn(stored) : asks ? 'Check in' : 'None', opens: 'data-check-in' };
}
// One thing that changed the day, with its reasons: `title` and `paras` are what the sheet says.
function changeRow(key, label, value, title, paras){
  keepReasons(key, title, paras);
  return { key, mark: 'trending-down', label, value, opens: 'data-why="' + key + '"' };
}
const sentences = text => text.split(/(?<=[.?]) (?=[A-Z])/);
// `low` is how many low weeks this one follows.
const lowWeeksRow = (low, key = 'low-weeks') => low ? changeRow(key, 'Conditioning', 'Less this week', 'Less conditioning this week', sentences(lowWeeksNote(low))) : null;
function changeRows(d, low){
  return [lowWeeksRow(low),
    tookHardNote(d) ? changeRow('hard', d.tookLate ? 'Tournament soon' : 'Speed', d.tookLate ? 'Less work' : 'Nothing hard', d.tookLate ? 'Less work before the tournament' : 'No hard sprints, cuts or jumps', [tookHardNote(d)]) : null,
    tookThrowsNote(d) && !throwsWait(d) ? changeRow('throws', 'Throwing', d.throwsOff === 'post' ? 'None' : 'Easier', d.throwsOff === 'post' ? 'No throwing' : 'Easier throws', [tookThrowsNote(d)]) : null];
}
// The limits are for today on, so no earlier day has the row.
function injuryRow({ dateStr }, key = 'injury'){
  if(dateStr < todayStr || !limitsActive()) return null;
  const n = limitCount();
  return { key, mark: 'bandage', label: 'Injury', value: n + ' limit' + (n === 1 ? '' : 's'), opens: 'data-open-limits' };
}
const changeDayRow = d => ({ key: 'change', mark: 'calendar', label: changeWords(d.dateStr), value: changesInWords(d.dateStr) || 'Swap, rest', opens: 'data-change' });
// `over` is once the day's workout is done: how the player feels and what to change no longer matter for it.
export const statusRows = (d, stored, low, over) => [over ? null : checkInRow(d, stored || DEFAULT_READINESS), ...changeRows(d, low), injuryRow(d), over ? null : changeDayRow(d)].filter(Boolean);
// For a whole week: only what isn't about one day. A day's rows can be behind it, so these have their own ids.
export const weekRows = (dates, low) => [lowWeeksRow(low, 'week-low'), injuryRow({ dateStr: dates[6] }, 'week-injury')].filter(Boolean);
// For a month: the same row, until its last day is over.
export const monthRows = last => [injuryRow({ dateStr: last }, 'month-injury')].filter(Boolean);
// What is left of it then. A strain often shows up hours later, and a limit protects tomorrow.
export const hurtsLaterHtml = () => '<div class="ask-line"><span class="quiet">Does anything hurt now?</span><button type="button" class="button" id="day-hurts" data-open-limits="later">Set limits</button></div>';

// The reasons are wired by wireWhys, and the limits open themselves (js/ui/limits.js).
export function wireStatusCard(el, dateStr){
  const row = $('[data-check-in]', el);
  if(row) row.onclick = e=>{ ignoreNextTap(e); openCheckIn(dateStr); };
}
