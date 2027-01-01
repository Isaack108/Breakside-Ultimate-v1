// The control that says what kind of day it is: training, a practice, a game or a day off. The
// page with a week's games shows it in place. For one day it is a row in the change-day sheet (change-day.js).
import { GAME_LEVELS } from '../data.js';
import { esc, mondayOf } from '../util.js';
import { dateStatusCache, isDayLocked, lockDay, todayStr, unlockDay } from '../storage/state.js';
import { dayState } from '../engine/calendar.js';
import { changeDay, loadWeekData } from '../engine/week.js';
import { $, $$ } from './dom.js';
import { levelMark } from './icons.js';

export const DAY_STATES = [['training', 'Training'], ['practice', 'Practice'], ['game', 'Game'], ['off', 'Day off']];
export const LEAST_LEVEL = { practice: 1, game: 3 };
export const FIRST_LEVEL = { practice: 3, game: 4 };
// The last level each day had as a practice and as a game, so trying the other one doesn't lose it.
const triedLevels = {};
export const levelNow = dateStr => (dateStatusCache[dateStr] || {}).level || 0;
function levelFor(dateStr, state){
  const { level, kind } = dateStatusCache[dateStr] || {}, tried = (triedLevels[dateStr] || {})[state];
  return level && (kind === 'game' ? 'game' : 'practice') === state ? level : tried || FIRST_LEVEL[state];
}
export function changeFor(dateStr, state){
  if(state === 'off') return { off: true };
  if(state === 'training') return { level: 0, off: false };
  return { level: levelFor(dateStr, state), kind: state, off: false };
}
export const canKeep = dateStr => isDayLocked(dateStr) || (dateStr >= todayStr && dayState(dateStr) !== 'off' && dayState(dateStr) !== 'event');

export function dayStateLabel(dateStr){
  const state = dayState(dateStr);
  if(state === 'event') return 'Event day';
  const name = DAY_STATES.find(s=>s[0] === state)[1];
  return state === 'practice' || state === 'game' ? name + ', ' + GAME_LEVELS[levelNow(dateStr)].abbr : name;
}
export async function setDayState(dateStr, to){
  if(levelNow(dateStr)) triedLevels[dateStr] = Object.assign({}, triedLevels[dateStr], { [(dateStatusCache[dateStr].kind || 'practice')]: levelNow(dateStr) });
  await changeDay(dateStr, to);
}
export function dayStateHtml(dateStr){
  const state = dayState(dateStr), pick = (attr, on, label) => '<button type="button" class="choice" ' + attr +
    ' aria-pressed="' + on + '">' + label + '</button>';
  const level = levelNow(dateStr), playing = state === 'practice' || state === 'game';
  return '<div class="hp-day-state" data-state-date="' + dateStr + '">' +
    (state === 'event' ? '' : '<div class="choices four" role="group" aria-label="What kind of day">' +
      DAY_STATES.map(([key, name])=>pick('data-state="' + key + '"', key === state, name)).join('') + '</div>') +
    (playing ? '<div class="choices how-hard' + (state === 'practice' ? ' five' : '') + '" role="group" aria-label="How hard">' +
      GAME_LEVELS.filter(gl=>gl.level >= LEAST_LEVEL[state]).map(gl=>pick('data-level="' + gl.level + '"', gl.level === level, levelMark(gl.level) + gl.abbr)).join('') + '</div>' +
      '<div class="hp-day-state-note">' + esc(GAME_LEVELS[level].label) + '</div>' : '') + '</div>';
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
      await setDayState(dateStr, to);
      await after(selector);
    };
    $$('[data-state]', el).forEach(btn=>{
      btn.onclick = ()=> change(changeFor(dateStr, btn.dataset.state), '[data-state="' + btn.dataset.state + '"]');
    });
    $$('[data-level]', el).forEach(btn=>{
      btn.onclick = ()=> change({ level: Number(btn.dataset.level), kind: drawn, off: false }, '[data-level="' + btn.dataset.level + '"]');
    });
  });
}
export async function keepDay(dateStr, on){
  if(!on) return unlockDay(dateStr);
  const { week, rowsByDate } = await loadWeekData(mondayOf(dateStr));
  await lockDay(dateStr, week.days.find(d=>d.dateStr === dateStr), rowsByDate[dateStr] || []);
}
