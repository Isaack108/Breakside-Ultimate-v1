// The words on Today: the day's name and the line under it, an exercise's dose split into a big
// number and what goes with it, which notes stay in sight, and what the main button does next.
import { TRAINABLE, estMinutes } from '../data.js';
import { addDays, daysBetween, parseISODate } from '../util.js';
import { todayStr } from '../storage/state.js';
import { sessionOn } from '../engine/calendar.js';
import { equipmentNeeded, hasGym, needsField, onDay } from '../engine/equipment.js';
import { isEasyScale } from '../engine/readiness.js';
import { THROWING_CAT } from '../engine/throwing.js';
import { asksForWork, isBeforeSession, kindOfDay, restComesFirst, sessionOver, workLeft } from './day-end.js';

// ---------- the day ----------
const rowsOf = (rows, color) => rows.filter(r=>r.color === color);
function pillarDay(rows){
  const speed = rowsOf(rows, 'red').length > 0, strength = rowsOf(rows, 'orange').length > 0;
  if(speed || strength) return speed && strength ? 'Speed and strength' : speed ? 'Speed day' : 'Strength day';
  const cardio = rowsOf(rows, 'blue'), skill = rowsOf(rows, 'skill');
  if(cardio.length && estMinutes(cardio) >= estMinutes(skill)) return 'Conditioning day';
  return skill.every(r=>r.catKey === THROWING_CAT) ? 'Throwing day' : 'Skills day';
}
const NAMES = { off: 'Day off', recovery: 'Recovery day', rest: 'Rest day', taper: 'Resting up', pickup: 'Pickup day', easy: 'Easy day' };
export function dayTitle(d, rows){
  const kind = kindOfDay(d);
  if(kind === 'event') return !d.status.event.type || d.status.event.type === 'Other' ? 'Event day' : d.status.event.type;
  if(kind === 'session') return d.session === 'game' ? 'Game day' : 'Practice day';
  if(NAMES[kind]) return NAMES[kind];
  return rows.some(r=>TRAINABLE.indexOf(r.color) >= 0) ? pillarDay(rows) : 'Injury prevention';
}
// "Practice is tomorrow." for a session in the next three days, or ''.
const SOON = 3;
function nextSession(dateStr){
  for(let i = 1; i <= SOON; i++){
    const date = addDays(dateStr, i), session = sessionOn(date);
    if(session) return (session === 'game' ? 'Your game is ' : 'Practice is ') + (i === 1 && dateStr === todayStr ? 'tomorrow' : parseISODate(date).toLocaleDateString(undefined, { weekday:'long' })) + '.';
  }
  return '';
}
// What the day asks for, in `strong` and the words after it: how long, where, and around what. `resting` is
// an Easy day the player chose to rest on.
const lineOf = (strong, rest = '') => ({ strong, rest });
const minutesOf = parts => estMinutes(parts.flatMap(p=>p.rows));
const inDays = n => n + (n === 1 ? ' day' : ' days');
export function dayLine(d, rows, parts, resting){
  const kind = kindOfDay(d), { event, daysOut } = d.status;
  if(restComesFirst(d)) return lineOf(resting ? 'Resting today.' : 'Rest comes first.', ' Read the notes below.');
  if(resting) return lineOf('Resting today.', ' This counts.');
  if(kind === 'event') return lineOf(event.name + '.', event.end > event.start ? ' Day ' + (daysBetween(event.start, d.dateStr) + 1) + ' of ' + (daysBetween(event.start, event.end) + 1) + '.' : '');
  if(kind === 'off') return lineOf('Nothing is planned.', rows.length ? ' The work here is optional.' : '');
  if(kind === 'recovery') return lineOf('This counts.', event ? ' You are recovering from ' + event.name + '.' : '');
  if(kind === 'rest') return lineOf('This counts.');
  if(kind === 'session') return isEasyScale(d.readinessScale.scale) ? lineOf('') : aroundSession(d, parts);
  if(!rows.length) return lineOf('');
  if(kind === 'easy') return lineOf('About ' + minutesOf(parts.filter(p=>!p.optional || p.key === 'mobility')) + ' min of easy work, or rest.', ' Both count.');
  if(kind === 'taper') return lineOf(inDays(daysOut) + ' to ' + event.name + '.', ' About ' + minutesOf(parts.filter(p=>!p.optional)) + ' min, with no lifts or hard work, so you arrive fresh.');
  const field = rows.some(r=>needsField(r.ex)), gym = rows.some(r=>(r.color === 'orange' || r.color === 'blue') && equipmentNeeded(r.ex)) && onDay(d.dateStr, hasGym);
  return { strong: 'About ' + estMinutes(rows) + ' min', rest: (field && gym ? ', on the field and in the gym' : field ? ' on the field' : gym ? ' in the gym' : '') + '.' + (nextSession(d.dateStr) ? ' ' + nextSession(d.dateStr) : '') };
}

function aroundSession(d, parts){
  const name = d.session === 'game' ? 'the game' : 'practice', own = parts.filter(p=>!p.optional), before = own.filter(isBeforeSession), after = own.filter(p=>!isBeforeSession(p));
  return before.length ? lineOf('About ' + minutesOf(before) + ' min before ' + name, after.length ? ' and ' + minutesOf(after) + ' after.' : '.')
    : after.length ? lineOf('About ' + minutesOf(after) + ' min after ' + name + '.') : lineOf('This counts as your session.');
}

// ---------- a dose ----------
const LONGEST_UNIT = 12;   // letters that fit beside the number
const spelled = text => text.replace(/(\d)-(?=\d)/g, '$1–').replace(/(\d)x(?=[\d(])/g, '$1×').replace(/ x(?=\d)/g, ' ×').replace(/(\d)(?=(?:min|m|s|yd)\b)/g, '$1 ').replace(/\/side/g, ' a side');
// "6x10m, 90-120s rest" is a big 6×10, a small "m", and "90–120 s rest" for the line below. Nothing is left out.
export function splitDose(vol){
  const text = String(vol || '').trim(), sets = text.match(/^(\d+x)\((\d+x\d+)([a-z]*)\)(.*)$/);
  const [, big = '', after = ''] = (sets ? sets[1] + sets[2] + sets[3] + sets[4] : text).match(/^(\d+(?:-\d+)?(?:x\d+(?:-\d+)?)*x?)?(.*)$/);
  const cut = after.search(/, |^\(/), unit = (cut < 0 ? after : after.slice(0, cut)).trim(), rest = cut < 0 ? '' : after.slice(cut).replace(/^, /, '').trim();
  const number = spelled(big).replace(/x$/, '×').replace(/(\d)x(?=\d)/g, '$1×'), small = spelled(unit).trim(), fits = small.length <= LONGEST_UNIT;
  return { big: number, unit: fits ? small : '', rest: [fits ? '' : small, spelled(rest)].filter(Boolean).join(', ') };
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
// anything hurts, so only the player's own tick will do.
export const liftsALimit = (d, r) => (r.catKey === 'acceleration' && !!d.back && !!(d.back.hurt || d.back.needsRuns)) || (r.catKey === THROWING_CAT && d.throwStep < 0);
const isGated = (d, p) => p.rows.some(r=>!r.checked && liftsALimit(d, r));
const inWords = p => p.key.indexOf('after') === 0 ? p.name.replace(/^After (?:the )?/, 'after-') + ' work' : p.rows.length > 1 || p.name !== p.rows[0].ex.name ? p.name.charAt(0).toLowerCase() + p.name.slice(1) : p.name;
// What the button offers, or null for none: { does, key, label, next }. `open` is the part that is open.
export function mainAction(d, parts, open){
  if(!asksForWork(d)) return null;
  const todo = workLeft(d, parts), at = todo.findIndex(p=>p.key === open);
  if(!todo.length) return null;
  // Work after a practice or game is named by that until it has begun, and is never opened by finishing the warm-up.
  const waits = p => !!d.session && !isBeforeSession(p) && !sessionOver(d, parts);
  // Said right above the button, because a tired player reads only that.
  const wait = p => waits(p) ? { wait: 'After ' + (d.session === 'game' ? 'the game' : 'practice') + ', not before' } : {};
  if(at < 0) return { ...wait(todo[0]), does: 'open', key: todo[0].key, label: waits(todo[0]) ? 'Start after-' + (d.session === 'game' ? 'game' : 'practice') + ' work' :
    (parts.some(p=>p.done && (!p.optional || p.key === 'mobility')) ? 'Resume: ' : 'Start ') + (isBeforeSession(todo[0]) ? 'warm-up' : inWords(todo[0])) };
  const now = todo[at], after = todo[at + 1] || todo.find((p, i)=>i < at && !isGated(d, p)) || null, next = after && isBeforeSession(now) !== isBeforeSession(after) ? null : after;
  if(!isGated(d, now)) return { ...wait(now), does: 'tick', key: now.key, label: 'Mark ' + (now.rows[0].color === 'orange' ? 'all sets of ' : '') + (isBeforeSession(now) ? 'warm-up' : inWords(now)) + ' done', next: next && next.key };
  return next && { does: 'open', key: next.key, label: 'Next: ' + inWords(next) };
}
