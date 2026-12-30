// Work the player does set by set: how many sets a dose has, how many are done, and what the page shows for them, for
// the rest between them, and for the weight afterwards. js/ui/player.js draws the page and handles its taps.
import { isBodyweight } from '../engine/lifting.js';
import { HAMSTRING_CAT } from '../engine/practice.js';
import { todayStr } from '../storage/state.js';
import { countOf, exerciseToday } from './day-end.js';
import { splitDose } from './day-words.js';
import { HOW_HARD } from './effort.js';
import { restDiscHtml, restOverHtml } from './rest-timer.js';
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
// js/ui/day-end.js counts them. A rest is for one exercise on one day.
export const restKey = r => todayStr + ' ' + exerciseToday(r);
// The sets of an exercise with how many are done. A check-in or a limit can leave fewer than that.
export function setsNow(d, r, vol){
  const sets = setsIn(r, vol);
  return sets && Object.assign(sets, { done: r.checked ? sets.most : d.dateStr === todayStr ? Math.min(countOf(r), sets.most) : 0, ticked: !!r.checked });
}
// "1 of 3 sets done", for Today and the whole workout, or ''.
export function setsSoFar(d, r, vol){
  const sets = r.checked ? null : setsNow(d, r, vol);
  return sets && sets.done ? sets.done + ' of ' + sets.most + ' sets done' : '';
}
// A range has enough at its low end. The player can stop there.
export const isEnough = sets => !!sets && sets.done >= sets.least && sets.done < sets.most;

// ---------- what the page shows ----------
const nextSet = ({ least, most, done }) => 'Set ' + (done + 1) + ' of ' + (done < least && least < most ? least + ' to ' + most : most) + (done >= least ? ', only if you are still fresh' : '');
export function marksHtml({ least, most, done }){
  return '<div class="set-marks" role="img" aria-label="' + done + ' of ' + most + (most === 1 ? ' set' : ' sets') + ' done">' +
    Array.from({ length: most }, (_, i)=>'<span class="set-mark' + (i >= least ? ' extra' : '') + (i === done ? ' next' : '') + '"><i data-bar="set ' + i + '" style="width:' + (i < done ? 100 : 0) + '%"></i></span>').join('') + '</div>';
}
// Under the dose. One set needs no counting, and a range that is ticked doesn't say how many were done.
export const setsHtml = sets => sets.most === 1 || (sets.ticked && sets.least < sets.most) ? '' : '<div class="player-sets" data-part="sets">' + (sets.done < sets.most ? '<b>' + nextSet(sets) + '</b>' : '') + marksHtml(sets) + '</div>';
// The disc, with what comes after it. `over` once the time is up: it stays until the next set is done, for a player who
// looks at the phone later. After enough sets of a range nothing says Go, because another one is only for fresh legs.
export const restHtml = (sets, over) => '<div class="player-rest" data-part="rest">' + (over ? restOverHtml(isEnough(sets) ? 'Rested' : 'Go') :
    restDiscHtml()) + '</div>' +
  '<div class="player-sets" data-part="sets"><b>' + (over ? nextSet(sets) : 'Next: ' + nextSet(sets).replace('Set', 'set')) + '</b>' + (sets.amount ? '<span>' + sets.amount + '</span>' : '') + marksHtml(sets) + '</div>';

// ---------- the weight ----------
// Whether to ask about it once the sets are done: not twice. Push-ups have none, unless the player has logged one.
export const asksWeight = (d, r, { loggable, logRec, prevLog }) => loggable && (hasDraft(d, r) || (!logRec && (!isBodyweight(r.ex.id) || !!prevLog)));
export const logHtml = (d, r, facts, sets) => (sets ? '<div class="player-sets" data-part="sets"><b>' + sets.done + ' of ' + sets.most + (sets.most === 1 ? ' set' : ' sets') + ' done</b>' + marksHtml(sets) + '</div>' : '') +
  '<div class="player-log" data-part="log" data-load-panel="' + r.slotKey + '" data-exid="' + r.ex.id + '" data-shown data-saver="#player-done"><h3 class="heading">What did you lift?</h3>' +
  logBoxesHtml(d, r, facts) + '<p>' + HOW_HARD + ' If the sets had different weights, save the heaviest.</p></div>';
