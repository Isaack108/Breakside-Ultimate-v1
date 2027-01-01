// The words on Today: the day's name and the line under it, an exercise's dose split into a big
// number and what goes with it, which notes stay in sight, and what the main button does next.
import { TRAINABLE, estMinutes } from '../data.js';
import { daysBetween } from '../util.js';
import { equipmentNeeded, FULL_GYM, hasGym, needsField, onDay } from '../engine/equipment.js';
import { isEasyScale } from '../engine/readiness.js';
import { THROWING_CAT } from '../engine/throwing.js';
import { asksForWork, hasBegun, hasStopped, isBeforeSession, kindOfDay, nextOf, restComesFirst, sessionOver, tickedIn, workLeft } from './day-end.js';

// ---------- the day ----------
const rowsOf = (rows, color) => rows.filter(r=>r.color === color);
// The pillars a training day is named after.
export function leadPillars(rows){
  const hard = ['red', 'orange'].filter(color=>rowsOf(rows, color).length), cardio = rowsOf(rows, 'blue');
  return hard.length ? hard : cardio.length && estMinutes(cardio) >= estMinutes(rowsOf(rows, 'skill')) ? ['blue'] : ['skill'];
}
function pillarDay(rows){
  const lead = leadPillars(rows);
  if(lead.length > 1) return 'Speed and strength';
  if(lead[0] !== 'skill') return { red: 'Speed day', orange: 'Strength day', blue: 'Conditioning day' }[lead[0]];
  return rowsOf(rows, 'skill').every(r=>r.catKey === THROWING_CAT) ? 'Throwing day' : 'Skills day';
}
const NAMES = { off: 'Day off', recovery: 'Recovery day', rest: 'Rest day', taper: 'Resting up', pickup: 'Pickup day', easy: 'Easy day' };
export function dayTitle(d, rows){
  const kind = kindOfDay(d);
  if(kind === 'event') return !d.status.event.type || d.status.event.type === 'Other' ? 'Event day' : d.status.event.type;
  if(kind === 'session') return d.session === 'game' ? 'Game day' : 'Practice day';
  if(NAMES[kind]) return NAMES[kind];
  return rows.some(r=>TRAINABLE.indexOf(r.color) >= 0) ? pillarDay(rows) : 'Injury prevention';
}
// The same once it is finished.
export function finishedTitle(d, rows){
  const { event } = d.status;
  return kindOfDay(d) === 'event' && event.end > event.start ? 'Day ' + dayOfEvent(d) + ' done' : kindOfDay(d) === 'taper' ? 'Done for today' : dayTitle(d, rows) + ' done';
}
const dayOfEvent = d => daysBetween(d.status.event.start, d.dateStr) + 1;
// Where the day's work is done: "Field", "Gym", "Field and gym", or '' when anywhere will do. The team's own session is on
// a field, and a sled or a box to jump from is in a gym.
function whereOf(d, rows){
  const field = !!d.session || kindOfDay(d) === 'pickup' || rows.some(r=>needsField(r.ex)), gym = rows.some(r=>['orange', 'blue'].indexOf(r.color) >= 0 ? equipmentNeeded(r.ex) : r.color === 'red' && equipmentNeeded(r.ex) === FULL_GYM) && onDay(d.dateStr, hasGym);
  return field && gym ? 'Field and gym' : field ? 'Field' : gym ? 'Gym' : '';
}
// What the day asks for: its length or its one fact in `strong`, and what goes under it in `rest`. Under a length that is
// only where to do it (the owner, 2027-01-01): anything else a day has to say goes in dayKeptNote, or in a row of the
// card. How much of the plan it is stands beside the first (day-level.js). `resting` is an Easy day the player chose to
// rest on.
const lineOf = (strong, rest = '') => ({ strong, rest });
const minutesOf = parts => estMinutes(parts.flatMap(p=>p.rows)), about = parts => 'About ' + minutesOf(parts) + ' min';
const savedWords = n => !n ? '' : n === 1 ? 'You did 1 exercise, and it is saved.' : 'You did ' + n + ' exercises, and they are saved.';
export function dayLine(d, rows, parts, resting){
  const kind = kindOfDay(d), { event } = d.status;
  if(hasStopped(d)) return lineOf('You stopped for today', savedWords(tickedIn(rows)));
  if(restComesFirst(d)) return lineOf(resting ? 'Resting today' : '', 'See below when it is safe to train again.');
  if(resting) return lineOf('Resting today', 'It won\'t count as missed.');
  if(kind === 'event') return lineOf(event.name, event.end > event.start ? 'Day ' + dayOfEvent(d) + ' of ' + (daysBetween(event.start, event.end) + 1) + '.' : '');
  if(kind === 'off') return lineOf('Nothing is planned', rows.length ? 'The work below is optional.' : '');
  if(kind === 'recovery') return lineOf('Rest is part of your plan', event ? 'You are recovering from ' + event.name + '.' : '');
  if(kind === 'rest') return lineOf('Rest is part of your plan');
  if(kind === 'session') return isEasyScale(d.readinessScale.scale) ? lineOf('') : aroundSession(d, parts);
  if(!rows.length) return lineOf('');
  const counted = kind === 'easy' ? parts.filter(p=>!p.optional || p.key === 'mobility') : kind === 'taper' ? parts.filter(p=>!p.optional) : parts;
  return lineOf(about(counted), whereOf(d, counted.flatMap(p=>p.rows)));
}
// The minutes are the app's work, and the session itself isn't in them.
function aroundSession(d, parts){
  const own = parts.filter(p=>!p.optional);
  return own.length ? lineOf(about(own), whereOf(d, own.flatMap(p=>p.rows))) : lineOf((d.session === 'game' ? 'The game' : 'Practice') + ' is your training for the day');
}

// ---------- a dose ----------
const LONGEST_UNIT = 14;   // letters that fit under the number
const spelled = text => text.replace(/(\d)-(?=\d)/g, '$1–').replace(/(\d)x(?=[\d(])/g, '$1×').replace(/ x(?=\d)/g, ' ×').replace(/(\d)(?=(?:min|m|s|yd)\b)/g, '$1 ').replace(/\/side/g, ' a side');
// "6x10m, 90-120s rest" is a big 6×10, a small "m", and "90–120 s rest" for the line below. Nothing is left out, and a
// dose without a unit gets one, so that every row has the same two: "2x8" is 2×8 reps, and "4-6x" is 4–6 sets.
export function splitDose(vol){
  const text = String(vol || '').trim(), sets = text.match(/^(\d+x)\((\d+x\d+)([a-z]*)\)(.*)$/);
  const [, big = '', after = ''] = (sets ? sets[1] + sets[2] + sets[3] + sets[4] : text).match(/^(\d+(?:-\d+)?(?:x\d+(?:-\d+)?)*x?)?(.*)$/);
  const cut = after.search(/, |^\(/), unit = (cut < 0 ? after : after.slice(0, cut)).trim(), rest = cut < 0 ? '' : after.slice(cut).replace(/^, /, '').trim();
  const number = spelled(big).replace(/(\d)x(?=\d)/g, '$1×'), small = spelled(unit).trim().replace(/^s\b/, 'sec').replace(/^a side$/, number.includes('×') ? 'reps a side' : 'a side'), fits = small.length <= LONGEST_UNIT, onlySets = /x$/.test(number);
  return { big: number.replace(/x$/, ''), unit: onlySets ? 'sets' : fits && small ? small : number.includes('×') ? 'reps' : '', rest: [fits && !onlySets ? '' : small, spelled(rest)].filter(Boolean).join(', ') };
}

// ---------- notes ----------
// Sentences that only say when in the day an exercise comes, or how the plan moves on. They wait inside
// the part. Any other sentence keeps the whole note in sight, so one nobody thought of is never hidden.
const ORDER_ONLY = [/^Do (?:first|second|third|last)(?: \([^)]*\))?$/, /^Easy pace to finish$/, /^Right after the warm-up, while fresh$/, /^Film /, /^Too hard\? /, /^15 is easy\? /,
  /^Accelerations only for now$/, /^Relaxed flying sprints come after \d+ trained weeks? and \d+ acceleration sessions?$/];
export const isOrderOnly = note => note.split(/\. /).every(s=>ORDER_ONLY.some(re=>re.test(s.replace(/\.$/, ''))));

// What is left of a note without what the path shows by its order: that the warm-up comes before the practice, and
// what to do before a tournament's later games, which has a stop of its own.
export const offPath = note => note.replace(/^Before (?:practice|the game|your first game)(?:\. ?|$)/, '').replace(/^Before each later game: .*$/, '');

// ---------- the main button ----------
// Ticking these brings back work that a safety rule holds back: all-out sprints, jumps and hard cuts after
// an injury or a long break, and hard throwing after a sore arm. Their notes say to leave them unticked if
// anything hurts, so the player asks before it ticks them.
export const liftsALimit = (d, r) => (r.catKey === 'acceleration' && !!d.back && !!(d.back.hurt || d.back.needsRuns)) || (r.catKey === THROWING_CAT && d.throwStep < 0);
export const inWords = p => p.key.indexOf('after') === 0 ? p.name.replace(/^After (?:the )?/, 'after-') + ' work' : p.rows.length > 1 || p.name !== p.rows[0].ex.name ? p.name.charAt(0).toLowerCase() + p.name.slice(1) : p.name;
// What the button offers, or null for none: { label, wait }. It opens the player, and never ticks anything. Its words say
// only whether the work is to start or to resume: the ring on the list says with what.
export function mainAction(d, parts){
  const next = asksForWork(d) ? nextOf(d, workLeft(d, parts)) : null;
  if(!next) return null;
  // Work after a practice or game is named by that until it has begun, and is never opened by finishing the warm-up.
  if(d.session && !isBeforeSession(next) && !sessionOver(d, parts)){
    const game = d.session === 'game';
    // Said right above the button, because a tired player reads only that.
    return { label: 'Start after-' + (game ? 'game' : 'practice') + ' work', wait: 'After ' + (game ? 'the game' : 'practice') + ', not before' };
  }
  return { label: (parts.some(p=>(p.done || p.rows.some(r=>hasBegun(d, r))) && (!p.optional || p.key === 'mobility')) ? 'Resume ' : 'Start ') + (isBeforeSession(next) ? 'warm-up' : kindOfDay(d) === 'easy' ? 'easy work' : 'workout') };
}
