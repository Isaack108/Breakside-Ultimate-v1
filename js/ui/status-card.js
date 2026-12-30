// What is going on with the player today, in one card: a row for the check-in, one for each thing that changed the
// day, and one for the injury limits. Every row looks the same (icon, name, short value, arrow) and opens a sheet.
// Any screen that shows how the player or a day is doing uses these rows. What a player must do stays outside the
// card, in sight: see caution in icons.js and whyLine in why.js.
import { esc } from '../util.js';
import { metaGet, metaSet } from '../storage/local.js';
import { DEFAULT_READINESS, readinessCache, todayStr } from '../storage/state.js';
import { tookHardNote } from '../engine/hard-days.js';
import { limitsActive } from '../engine/limits.js';
import { changesDay, hasSoreSpot, hasUpperSpot, isEasyScale, isTrimmed, lowWeeksNote } from '../engine/readiness.js';
import { throwsWait, tookThrowsNote } from '../engine/throwing.js';
import { readinessEffectText } from '../engine/volume.js';
import { restComesFirst } from './day-end.js';
import { $, ignoreNextTap } from './dom.js';
import { icon } from './icons.js';
import { limitCount } from './limits.js';
import { updateTabBadge } from './panels.js';
import { openCheckIn, shortCheckIn } from './readiness.js';
import { keepReasons } from './why.js';

// ---------- the check-in ----------
// *Cancel* on a day without one is remembered on this device, for that day.
const askSkipped = () => metaGet('checkInSkipped', null) === todayStr;
// For the dot on the Today tab.
export const wantsCheckIn = () => !(readinessCache[todayStr] || {}).logged && !askSkipped();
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
function changeRow(key, label, value, title, paras, mark = 'trending-down'){
  keepReasons(key, title, paras);
  return { key, mark, label, value, opens: 'data-why="' + key + '"' };
}
const sentences = text => text.split(/(?<=[.?]) (?=[A-Z])/);
// Why the day is smaller: what the check-in or easing back leaves out, and what it goes by.
function easedRow(d, label){
  const { note, source } = d.readinessScale, [kind, ...effects] = readinessEffectText(d.readinessScale).split('. ');
  const spot = isTrimmed(d) ? '' : hasSoreSpot(d) ? 'Around your sore spot' : 'Easy throwing only', easy = isEasyScale(d.readinessScale.scale);
  // Not "Easy day": an Easy day's title says so already, and under "Practice day" it would sound like another day.
  // With "no training until the fever is gone" above it, it can't promise easy work.
  const value = d.dateStr === todayStr && restComesFirst(d) ? 'Rest first' : spot || (easy ? 'Only easy work' : 'Lighter day');
  return changeRow('eased', label, value, spot || (easy ? 'Easy day' : 'Lighter day'), [isTrimmed(d) ? '' : 'You get ' + kind + '.', ...effects.map(s=>s.replace(/\.?$/, '.')), ...(source === 'back' ? ['You are easing back, so the first days are smaller.'] : [note]),
    source === 'answers' && d.dateStr >= todayStr && !restComesFirst(d) ? 'Your answers decide this. Change them, and the day changes with them.' : '']);
}
// `low` is how many low weeks this one follows.
function changeRows(d, stored, low){
  const label = d.dateStr === todayStr ? 'Today' : 'This day', eased = changesDay(d) || hasUpperSpot(d);
  return [eased ? easedRow(d, label) : null,
    // A finished day whose check-in was changed afterwards.
    !eased && stored.logged && d.readinessScale.source === 'settled' ? changeRow('settled', label, 'Kept as planned', 'Kept as planned', [d.readinessScale.note], 'lock') : null,
    low ? changeRow('low-weeks', 'Conditioning', 'Less this week', 'Less conditioning this week', sentences(lowWeeksNote(low))) : null,
    tookHardNote(d) ? changeRow('hard', d.tookLate ? 'Tournament soon' : 'Speed', d.tookLate ? 'Less work' : 'Nothing hard', d.tookLate ? 'Less work before the tournament' : 'No hard sprints, cuts or jumps', [tookHardNote(d)]) : null,
    tookThrowsNote(d) && !throwsWait(d) ? changeRow('throws', 'Throwing', d.throwsOff === 'post' ? 'None' : 'Easier', d.throwsOff === 'post' ? 'No throwing' : 'Easier throws', [tookThrowsNote(d)]) : null];
}
// The limits are for today on, so the row is on today only.
function injuryRow(d){
  if(d.dateStr !== todayStr || !limitsActive()) return null;
  const n = limitCount();
  return { key: 'injury', mark: 'bandage', label: 'Injury', value: n + ' limit' + (n === 1 ? '' : 's'), opens: 'data-open-limits' };
}
export const statusRows = (d, stored, low) => [checkInRow(d, stored || DEFAULT_READINESS), ...changeRows(d, stored || DEFAULT_READINESS, low), injuryRow(d)].filter(Boolean);

// The reasons are wired by wireWhys, and the limits open themselves (js/ui/limits.js).
export function wireStatusCard(el, dateStr){
  const row = $('[data-check-in]', el);
  if(row) row.onclick = e=>{ ignoreNextTap(e); openCheckIn(dateStr); };
}
