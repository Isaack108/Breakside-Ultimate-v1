// The change-day sheet: what is different about a day, all of it in one place. It opens from *Change today*, the last row of
// the status card, and from a day in Plan. Each row opens in place to its answers. One answer saves, closes the sheet and can
// be undone. What a day offers comes from substitute.js, day-state.js and time-away.js.
import { GAME_LEVELS } from '../data.js';
import { esc, mondayOf, parseISODate } from '../util.js';
import { checklistCache, dateStatusCache, daySubstitutions, isDayLocked, overloadLog, planCache, todayStr } from '../storage/state.js';
import { dayState, getEffectiveStatus } from '../engine/calendar.js';
import { lacksOn } from '../engine/equipment.js';
import { limitsActive } from '../engine/limits.js';
import { changeDay, isDayBegun, loadWeekData, putBack } from '../engine/week.js';
import { canKeep, changeFor, DAY_STATES, dayStateLabel, keepDay, LEAST_LEVEL, levelNow, setDayState } from './day-state.js';
import { $, dropUndo, ignoreNextTap, offerUndo, toast } from './dom.js';
import { feelTap } from './haptics.js';
import { icon, levelMark, pillarIcon } from './icons.js';
import { limitCount, openLimitsEditor } from './limits.js';
import { glideTo, watch } from './motion.js';
import { activePanel, openPage, rerenderActive } from './panels.js';
import { SETTLES } from './parts-list.js';
import { openCheckIn } from './readiness.js';
import { dropSheet, openSheet } from './sheet.js';
import { insteadChoices, lacksInWords, swapInWords, withoutChoices } from './substitute.js';
import { answerTimeAway, askOnToday, awayRowIn, awayQuestionsHtml, needsLength } from './time-away.js';

export const changeWords = dateStr => 'Change ' + (dateStr === todayStr ? 'today' : 'this day');
const askWords = dateStr => dateStr === todayStr ? 'What\'s different today?' :
  'What ' + (dateStr < todayStr ? 'was' : 'is') + ' different on ' + parseISODate(dateStr).toLocaleDateString(undefined, { weekday:'long', month:'long', day:'numeric' }) + '?';

// ---------- the rows ----------
const note = text => text ? '<p class="quiet">' + esc(text) + '</p>' : '';
// `mark` is an icon before the words, which say the same.
const pickHtml = ({ key, label, desc, on, mark, opens }) => '<button type="button" class="choice" id="pick-' + key + '" data-pick="' + key + '"' + (opens ? ' aria-haspopup="dialog"' : ' aria-pressed="' + !!on + '"') + '>' + (mark ? '<span aria-hidden="true">' + mark + '</span>' : '') +
  '<span><b>' + esc(label) + '</b>' + (desc ? '<span class="quiet">' + esc(desc) + '</span>' : '') + '</span></button>';
const stackHtml = (list, label) => '<div class="choices stack" role="group" aria-label="' + esc(label) + '">' + list.map(pickHtml).join('') + '</div>';
const undoable = o => Object.assign({}, o, o.on ? { desc: o.desc + '. Tap again to take it back' } : {});
const BEGUN = 'You have started this day, so what you did stays.', MOVED = ' Work that moved to another day stays there.';

function gearRow(d){
  const { gym, field } = withoutChoices(d), all = gym.concat(field), { noField, noLifts } = lacksOn(d.dateStr);
  if(!all.length) return null;
  const label = !field.length ? 'No gym' : gym.length ? 'No gym or no field' : 'No field';
  return { key: 'gear', mark: 'map-pin', label, value: lacksInWords(d.dateStr), picks: all,
    html: stackHtml(all.map(undoable), label) + note(isDayBegun(d.dateStr) ? BEGUN + (noField || noLifts ? MOVED : '') : '') };
}
const PAIN_WHY = 'Mark what hurts, and the plan works around it from today until you clear it.';
// Limits are for today on, whatever day this is, so every day has the way to them.
function hurtsRow({ dateStr }){
  const n = limitsActive() ? limitCount() : 0;
  const picks = [{ key: 'sore-today', label: 'Just today', opens: 'check-in', desc: 'Say in the check-in how sore you are. From "A bit" on, it asks where' },
    { key: 'limits', label: 'Until it is better', opens: 'limits', desc: n ? 'Change your injury limits' : 'Set injury limits, and the plan works around it from today on' }].slice(dateStr === todayStr ? 0 : 1);
  return { key: 'hurts', mark: 'bandage', label: 'Something hurts', value: n ? n + ' limit' + (n === 1 ? '' : 's') : '', picks, html: stackHtml(picks, 'How long for?') };
}
function awayRow({ dateStr }, why){
  const away = dateStr === todayStr && awayRowIn();
  return away ? { key: 'away', mark: 'history', label: 'Been away, ill or hurt', value: away.value, html: awayQuestionsHtml(why) } : null;
}
const PLAYING = 'The session is your training, so there is nothing to swap. Not playing? Change the kind of day above.';
// `asks` is right after it was made a practice or a game, which is saved already.
function kindRow({ dateStr }, asks){
  const state = dayState(dateStr), row = { key: 'kind', mark: 'calendar', label: 'Kind of day' };
  if(state === 'event'){
    const { event } = getEffectiveStatus(dateStr);
    return Object.assign(row, { value: event.type, html: note(event.name + ' is on this day.') + '<button type="button" class="button" id="change-event" data-event="' + esc(event.id) + '">Open the event</button>' });
  }
  const playing = state === 'practice' || state === 'game', level = levelNow(dateStr);
  // The window still decides what a taper or recovery day holds.
  const says = state === 'off' && getEffectiveStatus(dateStr).source !== 'manual' ? 'Hard work is already off near a tournament. This also takes out any short sprints. The easy work left is optional, and skipping it never counts as missed.' :
    state === 'training' ? 'Planned for you around your games and practices.' : '';
  return Object.assign(row, { value: dayStateLabel(dateStr), html: '<div class="choices four" role="group" aria-label="What kind of day">' +
      DAY_STATES.map(([key, label])=>'<button type="button" class="choice" id="pick-' + key + '" data-state="' + key + '" aria-pressed="' + (key === state) + '">' + label + '</button>').join('') + '</div>' +
    (playing ? '<h3 class="heading" id="how-hard">How hard?</h3>' + (asks ? '<p class="saved" role="status">Saved as ' + GAME_LEVELS[level].abbr + '. Tap another to change it.</p>' : '') + '<div class="choices stack" role="group" aria-labelledby="how-hard">' +
      GAME_LEVELS.filter(gl=>gl.level >= LEAST_LEVEL[state]).map(gl=>'<button type="button" class="choice" id="pick-level-' + gl.level + '" data-level="' + gl.level + '" aria-pressed="' + (gl.level === level) + '">' + levelMark(gl.level) +
        '<span><b>' + gl.abbr + '</b><span class="quiet">' + esc(gl.label) + '</span></span></button>').join('') + '</div>' + (dateStr >= todayStr ? note(PLAYING) : '') : note(says)) });
}
function insteadRow(d){
  const picks = insteadChoices(d);
  return picks.length ? { key: 'instead', mark: 'arrows-exchange', label: 'Something else instead', value: swapInWords(d.dateStr), picks,
    html: note('Swap the day\'s main work. What comes off is planned on another day if one is safe.') + stackHtml(picks.map(o=>Object.assign(undoable(o), { mark: pillarIcon(o.color) })), 'Something else instead') } : null;
}
// Only those that apply to the day. `why` is the reason for time away that still needs a length.
export const rowsToChange = (d, why = null, asks = false) => [gearRow(d), hurtsRow(d), awayRow(d, why), kindRow(d, asks), insteadRow(d)].filter(Boolean);

const changeRowHtml = ({ key, mark, label, value, html }, open) => '<div class="change' + (open ? ' open' : '') + '" data-part="change-' + key + '">' +
  '<button type="button" class="row tap" id="change-' + key + '" data-row="' + key + '" aria-expanded="' + open + '" aria-controls="change-' + key + '-answers">' + icon(mark) + '<b class="main">' + label + '</b>' +
    (value ? '<span class="quiet">' + esc(value) + '</span>' : '') + '<span class="turns">' + icon('chevron-right', 's') + '</span></button>' +
  '<div class="change-answers" id="change-' + key + '-answers" data-fold="change-' + key + '">' + html + '</div></div>';
const keepHtml = dateStr => canKeep(dateStr) ? '<div class="change" data-part="change-keep"><button type="button" class="row tap" id="change-keep" role="checkbox" aria-checked="' + isDayLocked(dateStr) + '">' + icon('lock') +
  '<span class="main"><b>Keep this workout</b><span class="quiet">It stays exactly as it is, even if the rest of the week changes</span></span><span class="tick">' + icon('check', 's') + '</span></button></div>' : '';
export function changeSheetHtml(d, { open = null, only = null, why = null, canMarkAll = false, was = null } = {}){
  const { dateStr } = d;
  return '<div class="sheet-head"><div><h2 class="title-s" id="change-title" tabindex="-1">' + changeWords(dateStr) + '</h2><p class="quiet">' + askWords(dateStr) + '</p></div>' +
      '<button type="button" class="round" data-way-out aria-label="Close">' + icon('x') + '</button></div>' +
    '<div class="sheet-body changes" tabindex="0">' + rowsToChange(d, why, !!was).filter(r=>!only || r.key === only).map(r=>changeRowHtml(r, r.key === open)).join('') + (only ? '' : keepHtml(dateStr)) + '</div>' +
    // Beside a question that is half answered it would look like the way to finish it.
    (canMarkAll && !was ? '<div class="sheet-foot changes-foot"><span>Did all of it already?</span><button type="button" class="button" id="day-all">Mark all done</button></div>' : '');
}

// ---------- undo ----------
const sorted = set => JSON.stringify([...(set || [])].sort());
const ticksOn = dateStr => sorted(checklistCache[dateStr]) + JSON.stringify(overloadLog[dateStr] || {});
// Everything about a day that an answer here can change.
export function dayAsItIs(dateStr){
  const { level = 0, kind, noField = false, noLifts = false, off = false, gear = null } = dateStatusCache[dateStr] || {}, plan = planCache[dateStr];
  return { mark: { level, kind, noField, noLifts }, off, gear, swap: daySubstitutions[dateStr] || null, locked: isDayLocked(dateStr), plan: plan && !plan.preview ? JSON.parse(JSON.stringify(plan)) : null, ticks: ticksOn(dateStr) };
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export function isDayAs(dateStr, was){
  const now = dayAsItIs(dateStr);
  return ['mark', 'off', 'gear', 'swap', 'locked'].every(k=>same(now[k], was[k]));
}
// Puts back only what differs from `was`. `left` is the day as the answer left it. Once something was ticked, or the day was
// changed again, here or on another device, it stays as it is: false.
export async function undoDay(dateStr, was, left){
  await loadWeekData(mondayOf(dateStr));   // it may not be on the screen any more
  const now = dayAsItIs(dateStr), to = Object.assign({}, same(now.mark, was.mark) ? {} : was.mark, now.off === was.off ? {} : { off: was.off }, same(now.swap, was.swap) ? {} : { swap: was.swap });
  if(now.ticks !== left.ticks || !isDayAs(dateStr, left)) return false;
  if(Object.keys(to).length) await changeDay(dateStr, to);
  // The workout as it was stored: planned again, it could be another one, or have heavier lifts.
  else if(now.gear !== was.gear || now.locked !== was.locked) await putBack(dateStr, was);
  return isDayAs(dateStr, was);
}
function offerBack(dateStr, said, was){
  const left = dayAsItIs(dateStr);
  offerUndo(said, async ()=>{
    const undone = await undoDay(dateStr, was, left);
    await rerenderActive();
    if(undone) $('#hp-said').textContent = 'Undone.'; else toast('This day has changed since, so it stays as it is.', 'warn');
  });
}

// ---------- the sheet ----------
// { d, open, only, why, canMarkAll, markAll, was, shownOn, html, settlesAt }. `was` is the day before *Practice* or *Game*, while it still asks how hard, and
// `saving` while that is on its way.
let now = null, busy = false;
const changeBox = () => $('#change-sheet').firstElementChild;
function drawChange(moves){
  const html = changeSheetHtml(now.d, now), box = changeBox();
  if(now.html === html) return;
  const play = moves ? watch(box) : null, at = moves ? $('.sheet-body', box).scrollTop : 0;
  now.html = html;
  box.innerHTML = html;
  $('.sheet-body', box).scrollTop = at;
  feelTap($('#day-all', box));
  if(play) play();
}
// Brings what a tap opened into view, if it isn't all there.
function showAll(el){
  const body = $('.sheet-body', changeBox());
  if(el && body && el.getBoundingClientRect().bottom > body.getBoundingClientRect().bottom) glideTo(el, 'nearest');
}
// A redraw of the day behind it, such as after a change on another device, fills it again. It closes when its day is over or not
// on the screen any more. `days` is every day that is, and `more` what else to know about them.
export function refreshChange(panel, days, more){
  if(!now || activePanel() !== panel) return;
  const d = days.find(x=>x.dateStr === now.d.dateStr);
  if(!d || now.shownOn !== todayStr){ dropSheet(); return; }
  const before = now.html;
  Object.assign(now, { d }, more);
  drawChange(true);
  if(!busy && before !== now.html) now.settlesAt = Date.now() + SETTLES;
}
// `from` is the id of the button that opens it, `at` the row to open it at, and `only` the one row it has.
export function openChange(d, from, { at = null, only = null, canMarkAll = false, markAll } = {}){
  now = { d, open: at, only, why: null, canMarkAll, markAll, was: null, shownOn: todayStr, html: '', settlesAt: 0 };
  drawChange(false);
  changeBox().onclick = changeTaps;
  openSheet($('#change-sheet'), ()=>document.getElementById(from), ()=>{
    const { d: { dateStr }, was, why, saving, shownOn } = now;
    now = null;
    if(why && shownOn === todayStr) askOnToday(why);   // or being ill or hurt would be forgotten
    if(was && !saving && !isDayAs(dateStr, was)) offerBack(dateStr, dayStateLabel(dateStr), was);
  });
  if(at) glideTo($('#change-' + at), 'nearest');
}
// Saves with the sheet closed. `said` is what the message says, once it is saved.
async function give(said, apply){
  const { dateStr } = now.d, was = now.was || dayAsItIs(dateStr);
  now.was = null;
  dropSheet();
  await apply();
  await rerenderActive();
  if(!isDayAs(dateStr, was)) offerBack(dateStr, said(), was);
}
async function setKind(state){
  const { dateStr } = now.d;
  if(state === dayState(dateStr)) return;
  if(state !== 'practice' && state !== 'game') return give(()=>dayStateLabel(dateStr), ()=>setDayState(dateStr, changeFor(dateStr, state)));
  const mine = now, was = now.was = now.was || dayAsItIs(dateStr);
  dropUndo();
  mine.saving = true;
  await setDayState(dateStr, changeFor(dateStr, state));
  await rerenderActive();
  mine.saving = false;
  if(now !== mine) offerBack(dateStr, dayStateLabel(dateStr), was);   // closed before it was saved
  else showAll($('#change-kind-answers', changeBox()));
}
async function setKept(){
  const { dateStr } = now.d, was = dayAsItIs(dateStr);
  dropUndo();
  await keepDay(dateStr, !was.locked);
  await rerenderActive();
  if(was.locked) offerBack(dateStr, 'The workout can change again', was);
}
async function setAway(why, days){
  if(!why || (days === null && needsLength(why))){ now.why = why; drawChange(true); showAll($('#change-away-answers', changeBox())); $('#away-ask', changeBox()).focus({ preventScroll: true }); return; }
  now.why = null;
  dropSheet();
  await answerTimeAway(why, days);
}
function toggleRow(key){
  now.open = now.open === key ? null : key;
  drawChange(true);
  if(now.open) showAll($('#change-' + key + '-answers', changeBox()));
}
async function changeTaps(e){
  const at = sel => e.target.closest && e.target.closest(sel), row = at('[data-row]'), pick = at('[data-pick]'), state = at('[data-state]'), level = at('[data-level]'), why = at('[data-away-why]'), event = at('[data-event]'), days = at('[data-away-days]'), back = at('[data-away-back]');
  if(!now || busy || !(row || pick || state || level || why || event || days || back || at('#change-keep, #day-all'))) return;
  if(!row && Date.now() < now.settlesAt) return;   // it moved under the finger
  ignoreNextTap(e);
  busy = true;
  try {
    const { d, markAll } = now;
    if(row) toggleRow(row.dataset.row);
    else if(event){ dropSheet(); openPage('event', null, event.dataset.event); }
    else if(state) await setKind(state.dataset.state);
    else if(level) await give(()=>dayStateLabel(d.dateStr), ()=>setDayState(d.dateStr, { level: Number(level.dataset.level), kind: dayState(d.dateStr), off: false }));
    else if(why) await setAway(why.dataset.awayWhy, null);
    else if(back) await setAway(null, null);
    else if(days) await setAway(now.why, Number(days.dataset.awayDays));
    else if(at('#day-all')){ dropSheet(); await markAll(); }
    else if(!pick) await setKept();
    else {
      const o = rowsToChange(d).flatMap(r=>r.picks || []).find(x=>x.key === pick.dataset.pick);
      if(!o) return;
      if(o.opens){ dropSheet(); if(o.opens === 'limits') openLimitsEditor(PAIN_WHY); else openCheckIn(d.dateStr); }
      else await give(()=>o.on ? o.label + ' is off' : o.label, o.on ? o.off : o.apply);
    }
  } finally { busy = false; }
}
