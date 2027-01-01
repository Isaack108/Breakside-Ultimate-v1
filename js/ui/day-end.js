// Which part of today comes next, and what it shows once nothing is left.
import { dayState, levelSet } from '../engine/calendar.js';
import { limits, limitsActive } from '../engine/limits.js';
import { partsOf } from '../engine/parts.js';
import { HAMSTRING_CAT } from '../engine/practice.js';
import { hasSoreSpot, hasUpperSpot, isEasyScale, saidIll, saidPain } from '../engine/readiness.js';
import { metaGet, metaSet } from '../storage/local.js';
import { readinessCache, saveHurt, settings, todayStr } from '../storage/state.js';
import { $ } from './dom.js';
import { buzz } from './haptics.js';
import { fillScreen, glideTo } from './motion.js';

const isEasyDay = d => isEasyScale(d.readinessScale.scale);
// A sore spot can leave mobility alone on a day, and there it is the day's work.
const onlyRecovery = d => !!d.rows && !hasSoreSpot(d) && d.rows.every(r=>r.color === 'green');
// What a day is to the player, first match first. `d.session` is a practice, a game or an event's day.
export function kindOfDay(d){
  // Near a tournament the status names its window, even on a day marked off.
  const { source } = d.status, isOff = d.status.isOff || dayState(d.dateStr) === 'off';
  return source === 'event' ? 'event' : isOff ? 'off' : d.session ? 'session' : source === 'recovery' ? 'recovery' : d.isRest && source !== 'taper' ? 'rest' :
    isEasyDay(d) && d.cls !== 'semi' ? 'easy' : source === 'taper' ? 'taper' : d.cls === 'semi' ? 'pickup' : onlyRecovery(d) ? 'recovery' : 'training';
}
// Practice and game days are left out: some of their work waits until after it, or is optional,
// and the app can't know whether it has been played. All the work of the days just before a tournament is here.
export const isTrainingToday = d => d.dateStr === todayStr && ['training', 'easy', 'taper'].indexOf(kindOfDay(d)) >= 0;
// An Easy day for someone ill or hurt. The advice there can be not to train at all, not even the easy
// work, so nothing on the screen may ask for it.
export function restComesFirst(d){
  const said = readinessCache[d.dateStr], away = ((settings.timeAway || {})[d.dateStr] || {}).why;
  return d.dateStr === todayStr && isEasyDay(d) && (saidPain(said) || saidIll(said) || away === 'ill' || away === 'injured' || (!!d.back && !!(d.back.ill || d.back.hurt)));
}
// What the player was told hurts today: { on, skipped, stopped }. Remembered on this device for the day, and changes
// nothing in the plan or the day's score. That there was one is saved for the streak (see saveHurt in state.js).
// *Carry on* after stopping brings the work back, but not the celebration.
const hurtToday = () => { const said = metaGet('hurtToday', null); return said && said.on === todayStr ? said : null; };
const noteHurt = change => { metaSet('hurtToday', Object.assign({ on: todayStr, skipped: [] }, hurtToday(), change)); saveHurt(todayStr, true); };
export const saidHurtToday = () => !!hurtToday();
export const stopForToday = () => noteHurt({ stopped: true });
export const carryOn = () => noteHurt({ stopped: false });
export const hasStopped = d => d.dateStr === todayStr && !!(hurtToday() || {}).stopped;
// By its place and its exercise, so that a swap is asked for.
export const exerciseToday = r => r.slotKey + ' ' + r.ex.id;
export const isSkippedToday = (d, r) => d.dateStr === todayStr && !r.checked && ((hurtToday() || {}).skipped || []).indexOf(exerciseToday(r)) >= 0;
export function skipToday(rows, on = true){
  const ids = rows.map(exerciseToday), skipped = ((hurtToday() || {}).skipped || []).filter(id=>ids.indexOf(id) < 0).concat(on ? ids : []);
  // Taken back at once, it was a mis-tap. A limit set today still says that something hurts.
  if(!skipped.length && (hurtToday() || {}).stopped === undefined){ metaSet('hurtToday', null); if(settings.limitsRaisedOn !== todayStr) saveHurt(todayStr, false); } else noteHurt({ skipped });
}
export const endsPlain = d => {
  const said = readinessCache[d.dateStr], back = d.back;
  return saidPain(said) || saidIll(said) || hasSoreSpot(d) || hasUpperSpot(d) ||
    (!!back && !!(back.hurt || back.ill || back.level || back.weeks)) || (d.dateStr === todayStr && !!hurtToday()) ||
    // Taken away again with none left, it was a mis-tap.
    (limitsActive() && (limits().since === d.dateStr || settings.limitsRaisedOn === d.dateStr));
};

// ---------- sets done ----------
// How many sets of an exercise are done, on this device and for today only, with the one touched last at the end. The
// player drops the count once the exercise is ticked there. A swap starts again, and going back doesn't.
const countsToday = () => { const said = metaGet('setsToday', null); return said && said.on === todayStr ? said.done || {} : {}; };
export const countOf = r => countsToday()[exerciseToday(r)] || 0;
export function saveCount(r, n){
  const done = Object.assign({}, countsToday());
  delete done[exerciseToday(r)];
  if(n > 0) done[exerciseToday(r)] = n;
  metaSet('setsToday', Object.keys(done).length ? { on: todayStr, done } : null);
}
export const hasBegun = (d, r) => d.dateStr === todayStr && !r.checked && !isSkippedToday(d, r) && countOf(r) > 0;
// Where to go on, of these parts or pages: the exercise that was begun last, or else the first one.
export function nextOf(d, items){
  const order = Object.keys(countsToday()), at = x => Math.max(-1, ...x.rows.filter(r=>hasBegun(d, r)).map(r=>order.indexOf(exerciseToday(r))));
  return items.reduce((best, x)=>at(x) > at(best) ? x : best, items[0]) || null;
}

// ---------- what is left ----------
const isPartDone = p => p.done === p.total;
const isAsked = (d, p) => p.rows.some(r=>!r.checked && !isSkippedToday(d, r));
export const isBeforeSession = p => p.key.indexOf('before') === 0;
// Mobility is optional, but it is the warm-up of a day that is only easy work.
export const opensDay = (d, parts) => parts.find(p=>p.key === 'mobility' && (isEasyDay(d) || !parts.some(x=>/^(?:warm-up|landings|before)/.test(x.key)))) || null;
// Whether the practice or game is over: these, a lift's own warm-up among them, are never done before it. Ankles and arm care can be, in the morning.
export const sessionOver = (d, parts) => !!d.session && parts.some(p=>p.rows.some(r=>(r.checked || hasBegun(d, r)) && (r.catKey === HAMSTRING_CAT || r.color === 'orange' || r.catKey === 'warm_up')));
// The parts the app asks for that aren't done or skipped, in order. Recovery never is, nor is mobility once other work has
// started. A practice day near a tournament still has a throwing drill, but the advice there is to add nothing.
export function workLeft(d, parts){
  const first = parts.some(p=>!p.optional && p.done) ? null : opensDay(d, parts), over = sessionOver(d, parts);
  const left = parts.filter(p=>isAsked(d, p) && !p.optional && (!d.session || (isBeforeSession(p) ? !over : p.rows[0].color !== 'skill')));
  return first && isAsked(d, first) ? [first].concat(left) : left;
}
// Whether today asks for work at all: not at rest, nor for someone ill or hurt or who stopped, nor an Easy practice or pickup,
// where the advice is to throw and walk through only, or stay home.
export function asksForWork(d){
  const kind = kindOfDay(d);
  return d.dateStr === todayStr && ['off', 'rest', 'recovery'].indexOf(kind) < 0 && !restComesFirst(d) && !hasStopped(d) && !(isEasyDay(d) && (kind !== 'easy' || levelSet(d.dateStr) > 0));
}
// All the work of a training day is ticked.
function isAllTicked(d, parts){
  const asked = parts.filter(p=>!p.optional), all = asked.length ? asked : [opensDay(d, parts)].filter(Boolean);
  return isTrainingToday(d) && all.length > 0 && all.every(isPartDone);
}
// The work around a practice, game or pickup. A throwing drill is never asked for there.
const aroundIt = parts => parts.filter(p=>!p.optional && p.rows[0].color !== 'skill');
// 'done' is the celebration and the teal block, 'plain' one line: never a celebration after pain or illness, nor for
// playing on a day when the advice was to throw and walk through only. '' while the day isn't finished, or was stopped.
export function dayEnd(d, rows){
  if(hasStopped(d)) return '';
  const parts = partsOf(d, rows);
  if(isAllTicked(d, parts)) return endsPlain(d) ? 'plain' : 'done';
  if(!isDayOver(d, rows)) return '';
  // The rest was skipped because it hurt.
  if(isTrainingToday(d)) return parts.some(p=>!p.optional && p.rows.some(r=>r.checked)) ? 'plain' : '';
  const asked = aroundIt(parts);
  return asked.length && asked.every(isPartDone) && !endsPlain(d) && !isEasyDay(d) ? 'done' : 'plain';
}
// Whether today's workout is over: nothing it asks for is left, and on a practice or game day the work after it is done.
// Then the check-in and *Change today* have done their job. Someone who stopped, or who should rest first, still needs them.
export function isDayOver(d, rows){
  if(d.dateStr !== todayStr || hasStopped(d) || restComesFirst(d)) return false;
  const parts = partsOf(d, rows);
  if(isAllTicked(d, parts)) return true;
  if(isTrainingToday(d)) return rows.some(r=>r.checked) && !workLeft(d, parts).length;
  // The app can't see whether a practice, game or pickup was played. The session effort says so, and so does work that comes
  // after it, unless the work before it was never done: then it may have been ticked before the practice was added.
  const left = aroundIt(parts).filter(p=>isAsked(d, p)), before = parts.filter(isBeforeSession);
  if((d.session || kindOfDay(d) === 'pickup') && (readinessCache[d.dateStr] || {}).sessionRpe != null){
    // An answer alone may be a mis-tap, or from before the practice was added. It never takes the warm-up away.
    return left.every(isBeforeSession) && (!left.length || !before.length || before.some(p=>p.done));
  }
  return sessionOver(d, parts) && !left.length && before.some(p=>p.done);
}

// The warm-up of a practice, game or pickup that was played, when it is all that keeps the day from being done: nobody goes
// back to tick it by itself, so Today asks. [] when there is nothing to ask.
export function untickedWarmUp(d, rows){
  const parts = partsOf(d, rows), warmUp = parts.filter(isBeforeSession), left = aroundIt(parts).filter(p=>isAsked(d, p));
  // Only the answer says so here: lifts ticked in the morning may be from before tonight's practice was added.
  const played = (readinessCache[d.dateStr] || {}).sessionRpe != null;
  return played && !isTrainingToday(d) && asksForWork(d) && !warmUp.some(p=>p.done) && left.length && left.every(isBeforeSession) ? left.flatMap(p=>p.rows.filter(r=>!isSkippedToday(d, r))) : [];
}

// ---------- a finished day ----------
export const tickedIn = rows => rows.filter(r=>r.checked).length;
// What was played, for the teal block, and what the player did there, for a line of words.
const isGames = d => !d.status.event || !d.status.event.type || d.status.event.type === 'Tournament';
const playedName = d => kindOfDay(d) === 'event' ? (isGames(d) ? 'the games' : 'the ' + (d.status.event.type === 'Other' ? 'event' : d.status.event.type.toLowerCase())) : kindOfDay(d) === 'pickup' ? 'pickup' : d.session === 'game' ? 'the game' : d.session ? 'practice' : '';
export function doneLine(d, rows){
  const n = tickedIn(rows), played = playedName(d);
  return 'You ' + [n ? 'did ' + n + ' exercise' + (n === 1 ? '' : 's') : '', played === 'practice' ? 'practiced' : kindOfDay(d) === 'event' && !isGames(d) ? 'were at ' + played : played ? 'played' : ''].filter(Boolean).join(' and ') + '.';
}
// The title says "done", so the block doesn't.
export function dayEndHtml(d, rows){
  const end = dayEnd(d, rows), played = playedName(d);
  if(!end) return '';
  if(end === 'plain') return '<div class="day-end-plain" data-part="day-end">' + doneLine(d, rows) + '</div>';
  return dayEndBlock(tickedIn(rows), played ? 'and ' + played : '');
}
// The disc and its two broad curves, for a screen that is all teal.
export const DISC_FLIGHT = '<svg class="day-end-arcs" viewBox="0 0 320 132" preserveAspectRatio="none" aria-hidden="true"><path d="M0 117C120 115 232 96 279 18L303 18C262 118 130 133 0 133Z"/><path d="M0 98C90 97 190 84 268 26C205 100 100 108 0 107Z"/></svg>' +
  '<span class="day-end-disc" aria-hidden="true"><span><i></i></span></span>';
// The disc's trail is drawn in a 320 by 132 space and stretched to the block.
export function dayEndBlock(done, more = 'done'){
  return '<div class="day-end" data-part="day-end">' +
    '<svg class="day-end-trail" viewBox="0 0 320 132" preserveAspectRatio="none" aria-hidden="true"><path d="M0 126C100 126 200 120 284 16L296 38C206 132 100 128 0 128Z"/></svg>' +
    DISC_FLIGHT +
    '<span class="day-end-number' + (done > 9 ? ' two' : '') + '">' + done + '</span><span class="day-end-words">exercise' + (done === 1 ? '' : 's') + (more ? '<br>' + more : '') + '</span></div>';
}

// *Skip* under *How hard was that?*, remembered on this device for the day.
export const skipEffort = () => metaSet('effortSkipped', todayStr);
export const skippedEffort = () => metaGet('effortSkipped', null) === todayStr;

const TABS = 80;   // px at the bottom of the screen that the tabs cover
// The celebration is only for the tap that finished the day, on this phone. `rows` are as they were before the tap,
// so optional recovery ticked later doesn't bring it again.
let finishedBy = null;
export function tapped(d, rows){ finishedBy = dayEnd(d, rows) ? null : d.dateStr; $('#hp-said').textContent = ''; }
// Fills the screen from the block, over the day's `title`. `week` is what comes after it when the day also puts the week
// on plan: { html, words, shown }. Says whether it was that tap.
export function celebrate(box, d, rows, title, week = null){
  if(finishedBy !== d.dateStr) return false;
  finishedBy = null;
  const end = dayEnd(d, rows), block = $('[data-part="day-end"]', box);
  if(!block || !title) return false;
  $('#hp-said').textContent = title.textContent + '. ' + doneLine(d, rows);   // for a screen reader
  if(end === 'done') buzz('done');
  if(end === 'done'){
    if(fillScreen(dayEndHtml(d, rows), block, title, week) && week) $('#hp-said').textContent += ' ' + week.words;
    return true;
  }
  const at = block.getBoundingClientRect();
  if(at.top < 0 || at.bottom > window.innerHeight - TABS) glideTo(block, 'center');
  return true;
}
