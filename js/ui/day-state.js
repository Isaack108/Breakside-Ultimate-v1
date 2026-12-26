// The control that says what kind of day it is: training, a practice, a game or a day off. The
// Calendar and This Week's setup show it in place. Today and the week list open it in a dialog.
import { GAME_LEVELS } from '../data.js';
import { esc, mondayOf, parseISODate } from '../util.js';
import { dateStatusCache, isDayLocked, lockDay, todayStr, unlockDay } from '../storage/state.js';
import { dayState, getEffectiveStatus } from '../engine/calendar.js';
import { changeDay, loadWeekData } from '../engine/week.js';
import { $, $$ } from './dom.js';

const DAY_STATES = [['training', 'Training'], ['practice', 'Practice'], ['game', 'Game'], ['off', 'Day off']];
const LEAST_LEVEL = { practice: 1, game: 3 }, FIRST_LEVEL = { practice: 3, game: 4 };
// The last level each day had as a practice and as a game, so trying the other one doesn't lose it.
const triedLevels = {};
const levelNow = dateStr => (dateStatusCache[dateStr] || {}).level || 0;
function levelFor(dateStr, state){
  const { level, kind } = dateStatusCache[dateStr] || {}, tried = (triedLevels[dateStr] || {})[state];
  return level && (kind === 'game' ? 'game' : 'practice') === state ? level : tried || FIRST_LEVEL[state];
}
function changeFor(dateStr, state){
  if(state === 'off') return { off: true };
  if(state === 'training') return { level: 0, off: false };
  return { level: levelFor(dateStr, state), kind: state, off: false };
}
const canKeep = dateStr => isDayLocked(dateStr) || (dateStr >= todayStr && dayState(dateStr) !== 'off' && dayState(dateStr) !== 'event');

export function dayStateLabel(dateStr){
  const state = dayState(dateStr);
  if(state === 'event') return 'Event day';
  const name = DAY_STATES.find(s=>s[0] === state)[1];
  return state === 'practice' || state === 'game' ? name + ' · ' + GAME_LEVELS[levelNow(dateStr)].abbr : name;
}
// `withKeep` adds the switch that keeps the day's workout as it is, and what the choice means.
export function dayStateHtml(dateStr, withKeep){
  const state = dayState(dateStr), pick = (attr, on, hex, label) => '<button type="button" class="hp-level-btn' + (on ? ' on' : '') + '" ' + attr +
    ' aria-pressed="' + on + '"' + (on ? ' style="background:' + hex + ';border-color:' + hex + '"' : '') + '>' + label + '</button>';
  const level = levelNow(dateStr), playing = state === 'practice' || state === 'game';
  const locked = isDayLocked(dateStr);
  return '<div class="hp-day-state" data-state-date="' + dateStr + '">' +
    (state === 'event' ? '' : '<div class="hp-level-btns" role="group" aria-label="What kind of day">' +
      DAY_STATES.map(([key, name])=>pick('data-state="' + key + '"', key === state, playing ? GAME_LEVELS[level].hex : key === 'off' ? 'var(--ink-dim)' : 'var(--accent)', name)).join('') + '</div>') +
    (playing ? '<div class="hp-level-btns" role="group" aria-label="How hard">' +
      GAME_LEVELS.filter(gl=>gl.level >= LEAST_LEVEL[state]).map(gl=>pick('data-level="' + gl.level + '"', gl.level === level, gl.hex, gl.abbr)).join('') + '</div>' +
      (withKeep ? '<div class="hp-day-state-note">' + esc(GAME_LEVELS[level].label) + '</div>' : '') : '') +
    (withKeep && state === 'training' ? '<div class="hp-day-state-note">Planned for you around your games and practices.</div>' : '') +
    // The window still decides what a taper or recovery day holds.
    (withKeep && state === 'off' && getEffectiveStatus(dateStr).source !== 'manual' ? '<div class="hp-day-state-note">Hard work is already off near a tournament. This also takes out any short sprints. The easy work left is optional, and skipping it never counts as missed.</div>' : '') +
    (withKeep && canKeep(dateStr) ? '<label class="hp-day-keep"><input type="checkbox" data-role="keep-day"' + (locked ? ' checked' : '') + '> <span><b>Keep this workout</b><br>' +
      'It stays exactly as it is, even if the rest of the week changes.</span></label>' : '') + '</div>';
}
// Every control inside `box`. `done` redraws the screen after a change.
export function wireDayStates(box, done){
  $$('.hp-day-state', box).forEach(el=>{
    // What the screen shows. The day itself may have changed since, by a quick first tap or on another device.
    const dateStr = el.dataset.stateDate, drawn = dayState(dateStr);
    const after = async selector => {
      await done();
      const same = $('.hp-day-state[data-state-date="' + dateStr + '"] ' + selector, box);
      if(same) same.focus();
    };
    const change = async (to, selector) => {
      if(levelNow(dateStr)) triedLevels[dateStr] = Object.assign({}, triedLevels[dateStr], { [(dateStatusCache[dateStr].kind || 'practice')]: levelNow(dateStr) });
      await changeDay(dateStr, to);
      await after(selector);
    };
    $$('[data-state]', el).forEach(btn=>{
      btn.onclick = ()=> change(changeFor(dateStr, btn.dataset.state), '[data-state="' + btn.dataset.state + '"]');
    });
    $$('[data-level]', el).forEach(btn=>{
      btn.onclick = ()=> change({ level: Number(btn.dataset.level), kind: drawn, off: false }, '[data-level="' + btn.dataset.level + '"]');
    });
    const keep = $('[data-role="keep-day"]', el);
    if(keep) keep.onchange = async ()=>{ await keepDay(dateStr, keep.checked); await after('[data-role="keep-day"]'); };
  });
}
async function keepDay(dateStr, on){
  if(!on) return unlockDay(dateStr);
  const { week, rowsByDate } = await loadWeekData(mondayOf(dateStr));
  await lockDay(dateStr, week.days.find(d=>d.dateStr === dateStr), rowsByDate[dateStr] || []);
}

// The button for a day header, and the dialog it opens.
let drawDialog = null;
// Redraws the dialog, if it is open, after the day changed some other way.
export const refreshDayState = () => { if(drawDialog) drawDialog(); };
export function dayStateButton(dateStr, label){
  const locked = isDayLocked(dateStr), text = dayStateLabel(dateStr);
  return '<button type="button" class="hp-state-btn' + (locked ? ' locked' : '') + '" data-role="day-state" aria-label="' + esc(label + ': ' + text + (locked ? ', workout kept' : '')) + '. Change">' +
    esc(text) + (locked ? ' 🔒' : '') + ' ▾</button>';
}
export function openDayState(dateStr, done){
  const modal = $('#hp-day-state-modal'), body = $('#hp-day-state-body'), opener = document.activeElement;
  $('#hp-day-state-title').textContent = parseISODate(dateStr).toLocaleDateString(undefined, { weekday:'long', month:'long', day:'numeric' });
  const draw = ()=>{
    body.innerHTML = (dayState(dateStr) === 'event' ? '<div class="hp-day-state-note">' + esc(getEffectiveStatus(dateStr).note) + ' Edit or delete the event in the Calendar tab to change this.</div>' : '') +
      dayStateHtml(dateStr, true);
    wireDayStates(body, async ()=>{ await done(); refreshDayState(); });
  };
  const close = ()=>{
    modal.classList.remove('open');
    drawDialog = null;
    const shown = $('.hp-panel.active'), button = opener && opener.isConnected ? opener : $('[data-date="' + dateStr + '"] [data-role="day-state"]', shown) || $('[data-role="day-state"]', shown);
    if(button) button.focus();
  };
  $('#hp-day-state-done').onclick = close;
  modal.onclick = e=>{ if(e.target === modal) close(); };
  modal.onkeydown = e=>{ if(e.key === 'Escape') close(); };
  drawDialog = draw;
  draw();
  modal.classList.add('open');
  $('#hp-day-state-done').focus();
}
