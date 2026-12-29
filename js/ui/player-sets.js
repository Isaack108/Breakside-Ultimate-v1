// Work the player does set by set: how many sets a dose has, how many are done, and what the page shows for them, for
// the rest between them, and for the weight afterwards. js/ui/player.js draws the page and handles its taps.
import { isBodyweight } from '../engine/lifting.js';
import { HAMSTRING_CAT } from '../engine/practice.js';
import { metaGet, metaSet } from '../storage/local.js';
import { todayStr } from '../storage/state.js';
import { splitDose } from './day-words.js';
import { HOW_HARD } from './effort.js';
import { restDiscHtml } from './rest-timer.js';
import { hasDraft, logBoxesHtml } from './workout-rows.js';

// ---------- the sets of a dose ----------
// Lifts, Nordics and Copenhagens, and the sprints and jumps with a full rest. A dose in reps, as cuts have, or with a
// walk back for a rest is done in one go, and so is everything else.
const inSets = (r, amount) => r.color === 'orange' || r.catKey === HAMSTRING_CAT || (r.color === 'red' && amount.indexOf('walk-back') < 0);
// "4-6x10m, 4 min rest" is { least: 4, most: 6, amount: "10 m" }. Null for work without sets.
export function setsIn(r, vol){
  const [, least, most, rest] = String(vol || '').match(/^(\d+)(?:-(\d+))?x(.*)$/) || [];
  if(!least || !inSets(r, rest)) return null;
  const pair = rest.match(/^\(([^)]*)\)/), { big, unit } = splitDose(rest);
  return { least: Number(least), most: Number(most || least), amount: pair ? pair[1] : [big, unit || (big ? 'reps' : '')].filter(Boolean).join(' ') };
}

// ---------- how many are done ----------
// On this device and for today only. The tick is what says that an exercise is done, so its count goes with it.
// By place and exercise, so that a swap starts again and going back doesn't.
export const setsKey = r => r.slotKey + ' ' + r.ex.id;
const countsToday = () => { const said = metaGet('setsToday', null); return said && said.on === todayStr ? said.done || {} : {}; };
// A rest is also for one day.
export const restKey = r => todayStr + ' ' + setsKey(r);
export const countOf = r => countsToday()[setsKey(r)] || 0;
export function saveCount(r, n){
  const done = Object.assign({}, countsToday());
  if(n > 0) done[setsKey(r)] = n; else delete done[setsKey(r)];
  metaSet('setsToday', Object.keys(done).length ? { on: todayStr, done } : null);
}
// The sets of an exercise with how many are done. A check-in or a limit can leave fewer than that.
export function setsNow(d, r, vol){
  const sets = setsIn(r, vol);
  return sets && Object.assign(sets, { done: r.checked ? sets.most : d.dateStr === todayStr ? Math.min(countOf(r), sets.most) : 0 });
}
// "1 of 3 sets done", for Today and the whole workout, or ''.
export function setsSoFar(d, r, vol){
  const sets = r.checked ? null : setsNow(d, r, vol);
  return sets && sets.done ? sets.done + ' of ' + sets.most + ' sets done' : '';
}
// A range has enough at its low end. The player can stop there.
export const isEnough = sets => !!sets && sets.done >= sets.least && sets.done < sets.most;
export const hasBegun = (d, rows) => d.dateStr === todayStr && rows.some(r=>!r.checked && countOf(r) > 0);

// ---------- what the page shows ----------
const nextSet = ({ least, most, done }) => 'Set ' + (done + 1) + ' of ' + (done < least && least < most ? least + ' to ' + most : most) + (done >= least ? ', only if you are still fresh' : '');
export function marksHtml({ least, most, done }){
  return '<div class="set-marks" role="img" aria-label="' + done + ' of ' + most + (most === 1 ? ' set' : ' sets') + ' done">' +
    Array.from({ length: most }, (_, i)=>'<span class="set-mark' + (i >= least ? ' extra' : '') + (i === done ? ' next' : '') + '"><i data-bar="set ' + i + '" style="width:' + (i < done ? 100 : 0) + '%"></i></span>').join('') + '</div>';
}
// Under the dose. One set needs no counting.
export const setsHtml = sets => sets.most === 1 ? '' : '<div class="player-sets" data-part="sets">' + (sets.done < sets.most ? '<b>' + nextSet(sets) + '</b>' : '') + marksHtml(sets) + '</div>';
// The disc, with what comes after it.
export const restHtml = sets => '<div class="player-rest" data-part="rest">' + restDiscHtml() + '</div>' +
  '<div class="player-sets" data-part="sets"><b>Next: ' + nextSet(sets).replace('Set', 'set') + '</b>' + (sets.amount ? '<span>' + sets.amount + '</span>' : '') + marksHtml(sets) + '</div>';

// ---------- the weight ----------
// Whether to ask about it once the sets are done: not twice. Push-ups have none, unless the player has logged one.
export const asksWeight = (d, r, { loggable, logRec, prevLog }) => loggable && (hasDraft(d, r) || (!logRec && (!isBodyweight(r.ex.id) || !!prevLog)));
export const logHtml = (d, r, facts, sets) => (sets ? '<div class="player-sets" data-part="sets"><b>' + sets.done + ' of ' + sets.most + (sets.most === 1 ? ' set' : ' sets') + ' done</b>' + marksHtml(sets) + '</div>' : '') +
  '<div class="player-log" data-part="log" data-load-panel="' + r.slotKey + '" data-exid="' + r.ex.id + '" data-shown data-saver="#player-done"><h3 class="heading">What did you lift?</h3>' +
  logBoxesHtml(d, r, facts) + '<p>' + HOW_HARD + ' If the sets had different weights, save the heaviest.</p></div>';
