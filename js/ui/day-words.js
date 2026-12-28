// The words on Today: the day's name and the line under it, an exercise's dose split into a big
// number and what goes with it, which notes stay in sight, and what the main button does next.
import { TRAINABLE, estMinutes } from '../data.js';
import { addDays, parseISODate } from '../util.js';
import { todayStr } from '../storage/state.js';
import { sessionOn } from '../engine/calendar.js';
import { equipmentNeeded, hasGym, needsField, onDay } from '../engine/equipment.js';
import { isEasyScale } from '../engine/readiness.js';
import { THROWING_CAT } from '../engine/throwing.js';
import { isTrainingToday } from './day-end.js';

// ---------- the day ----------
const rowsOf = (rows, color) => rows.filter(r=>r.color === color);
function pillarDay(rows){
  const speed = rowsOf(rows, 'red').length > 0, strength = rowsOf(rows, 'orange').length > 0;
  if(speed || strength) return speed && strength ? 'Speed and strength' : speed ? 'Speed day' : 'Strength day';
  const cardio = rowsOf(rows, 'blue'), skill = rowsOf(rows, 'skill');
  if(cardio.length && estMinutes(cardio) >= estMinutes(skill)) return 'Conditioning day';
  return skill.every(r=>r.catKey === THROWING_CAT) ? 'Throwing day' : 'Skills day';
}
export function dayTitle(d, rows){
  if(d.status.isOff) return 'Day off';
  if(d.status.source === 'event') return 'Event day';
  if(d.session) return d.session === 'game' ? 'Game day' : 'Practice day';
  if(d.cls === 'blocked') return 'Game or practice';
  if(d.isRest) return 'Rest day';
  if(d.cls === 'semi') return 'Pickup day';
  if(rows.some(r=>TRAINABLE.indexOf(r.color) >= 0)) return isEasyScale(d.readinessScale.scale) ? 'Easy day' : pillarDay(rows);
  return isEasyScale(d.readinessScale.scale) ? 'Easy day' : rowsOf(rows, 'prevention').length ? 'Injury prevention' : 'Recovery day';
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
// How long the day takes and where, in `strong` and the words after it. Nothing on a day off, a rest day, or
// one whose practice or game is the session.
export function dayLine(d, rows){
  if(d.status.isOff || d.isRest || d.cls === 'blocked' || !rows.length) return { strong: '', rest: '' };
  const field = rows.some(r=>needsField(r.ex)), gym = rows.some(r=>(r.color === 'orange' || r.color === 'blue') && equipmentNeeded(r.ex)) && onDay(d.dateStr, hasGym);
  return { strong: 'About ' + estMinutes(rows) + ' min', rest: (field && gym ? ', on the field and in the gym' : field ? ' on the field' : gym ? ' in the gym' : '') + '.' + (nextSession(d.dateStr) ? ' ' + nextSession(d.dateStr) : '') };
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

// ---------- the main button ----------
// Ticking these brings back work that a safety rule holds back: all-out sprints, jumps and hard cuts after
// an injury or a long break, and hard throwing after a sore arm. Their notes say to leave them unticked if
// anything hurts, so only the player's own tick will do.
export const liftsALimit = (d, r) => (r.catKey === 'acceleration' && !!d.back && !!(d.back.hurt || d.back.needsRuns)) || (r.catKey === THROWING_CAT && d.throwStep < 0);
const isDone = p => p.done === p.total;
const isGated = (d, p) => p.rows.some(r=>!r.checked && liftsALimit(d, r));
const inWords = p => p.rows.length > 1 || p.name !== p.rows[0].ex.name ? p.name.charAt(0).toLowerCase() + p.name.slice(1) : p.name;
// What the button offers, or null for none: { does, key, label, next }. `open` is the part that is open.
export function mainAction(d, parts, open){
  if(!isTrainingToday(d) || isEasyScale(d.readinessScale.scale)) return null;
  const todo = parts.filter(p=>!p.optional && !isDone(p)), at = todo.findIndex(p=>p.key === open);
  if(!todo.length) return null;
  if(at < 0) return { does: 'open', key: todo[0].key, label: (parts.some(p=>!p.optional && p.done) ? 'Resume: ' : 'Start ') + inWords(todo[0]) };
  const now = todo[at], next = todo[at + 1] || todo.find((p, i)=>i < at && !isGated(d, p)) || null;
  if(!isGated(d, now)) return { does: 'tick', key: now.key, label: 'Mark ' + (now.rows[0].color === 'orange' ? 'all sets of ' : '') + inWords(now) + ' done', next: next && next.key };
  return next && { does: 'open', key: next.key, label: 'Next: ' + inWords(next) };
}
