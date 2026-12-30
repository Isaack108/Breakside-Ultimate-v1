// Which pages the player has for a day, which one comes next, and what its button says. A page is one exercise, or
// a group done in one go. js/ui/player.js draws them.
import { howToSteps } from '../engine/limits.js';
import { HAMSTRING_CAT, SESSION_WARM_UP } from '../engine/practice.js';
import { isBeforeSession, isSkippedToday, opensDay, sessionOver, workLeft } from './day-end.js';
import { liftsALimit } from './day-words.js';

// The page a practice or game day ends on, once its warm-up is behind the player.
export const SESSION_NEXT = 'session';
// Nordics and Copenhagens have sets and rest, so each has a page of its own.
const hasOwnPages = p => p.rows.every(r=>r.catKey === HAMSTRING_CAT);
// In the order of the path on Today, with optional work last.
export function pagesOf(d, parts){
  const opens = opensDay(d, parts), own = parts.filter(p=>!p.optional), path = opens ? [opens].concat(own) : own;
  return path.concat(parts.filter(p=>path.indexOf(p) < 0)).flatMap(p=>(hasOwnPages(p) ? p.rows.map(r=>[r]) : [p.rows]).map(rows=>({
    key: rows.length < p.rows.length ? p.key + ' ' + rows[0].slotKey : p.key, part: p, rows, group: rows.length > 1,
    name: rows.length > 1 ? p.name : rows[0].ex.name, optional: p.optional && p !== opens })));
}
export const isPageDone = page => page.rows.every(r=>r.checked);
// What *Done* ticks: what isn't done, but for what the player skipped because it hurts.
export const rowsLeft = (d, page) => page.rows.filter(r=>!r.checked && !isSkippedToday(d, r));
// Work a safety rule waits for. Only the player's own word that nothing hurt ticks it.
export const painRows = (d, page) => rowsLeft(d, page).filter(r=>liftsALimit(d, r));
// The pages on one side of a practice or game, because the ones after it aren't to be done before. All of them on any
// other day, and optional work only at the end. `before` is whether the player is still at the warm-up.
export const legOf = (d, pages, before) => !d.session ? pages : pages.filter(p=>isBeforeSession(p.part) === before);
export function pagesLeft(d, parts){
  const left = workLeft(d, parts);
  return pagesOf(d, parts).filter(page=>left.indexOf(page.part) >= 0 && rowsLeft(d, page).length > 0);
}
// What follows `page`: the next one that isn't done, or else one that was jumped past, or null at the end. Work that has
// to be pain-free isn't asked for again, and a warm-up never leads into the work after a practice.
export function pageAfter(d, parts, page){
  const pages = pagesOf(d, parts), at = pages.findIndex(x=>x.key === page.key), left = pagesLeft(d, parts).map(x=>pages.findIndex(y=>y.key === x.key));
  const i = [left.find(n=>n > at), left.find(n=>n < at && !painRows(d, pages[n]).length)].find(n=>n !== undefined), next = i === undefined ? null : pages[i];
  return d.session && isBeforeSession(page.part) && !(next && isBeforeSession(next.part)) ? SESSION_NEXT : next;
}
// Said above the button, because a tired player reads only that.
export const waitsFor = (d, parts, page) => d.session && !page.optional && !isBeforeSession(page.part) && !sessionOver(d, parts) ? 'After ' + (d.session === 'game' ? 'the game' : 'practice') + ', not before' : '';
// The words of the one main button. `sets` is how many sets the page has and how many are done, or null (see
// player-sets.js), and `asks` whether a question comes before the exercise is finished, about pain or the weight.
export function doneLabel(d, parts, page, sets, asks){
  const next = pageAfter(d, parts, page), others = pagesLeft(d, parts).some(p=>p.key !== page.key);
  if(!rowsLeft(d, page).length) return next ? 'Next' : 'Back to Today';
  if(sets && sets.done < sets.least && sets.done + 1 < sets.most) return 'Set done';
  // The tap that finishes the workout says so.
  if(!asks && !page.optional){
    if(next === SESSION_NEXT) return 'Finish warm-up';
    if(!next && !others) return 'Finish workout';
  }
  if(sets && sets.done >= sets.least) return 'Finish exercise';
  return sets ? 'Set done' : page.group ? 'All done' : 'Done';
}
// A warm-up is a list of things to do, so its steps are the page. Anything else gets the first sentence of its how-to.
export function cuesOf(d, r, { live, soreSpot }){
  const steps = howToSteps(r.ex, live, soreSpot, d.back);
  if(r.catKey === 'warm_up' || r.catKey === SESSION_WARM_UP) return { steps };
  return { cue: ((steps[0] || '').match(/^.*?[.!?](?= [A-Z]|$)/) || [''])[0] };
}
