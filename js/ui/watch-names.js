// Which watch a player has, and what its app calls each number. It changes only the names on the
// boxes and charts, and which boxes there are: no rule reads a watch's numbers. A page in You sets it.
import { addDays, isDate, isObj } from '../util.js';
import { readinessCache, saveSettings, settings, todayStr } from '../storage/state.js';
import { $$ } from './dom.js';

// The numbers a check-in can hold, by the name each is saved under.
const GENERAL_NAMES = { watchScore: 'Watch score', sleep: 'Sleep last night', hrv: 'Overnight HRV', restingHr: 'Resting heart rate', avgStress: 'Average stress' };
export const WATCH_FIELDS = Object.keys(GENERAL_NAMES);
// `names` are the brand's own, where they differ. `lacks` are numbers it doesn't give in our units:
// WHOOP scores stress from 0 to 3, and Oura shows time spent stressed. Checked 2026-12-28; the
// sources are in docs/plans/phase-4-watch-names.md.
const WATCHES = [
  { key: 'garmin', label: 'Garmin', names: { watchScore: 'Body Battery' }, scoreHelp: 'Your number when you woke up. It changes all day.' },
  { key: 'whoop', label: 'WHOOP', names: { watchScore: 'Recovery', sleep: 'Hours of sleep', hrv: 'Heart rate variability' }, lacks: ['avgStress'] },
  { key: 'oura', label: 'Oura', names: { watchScore: 'Readiness', sleep: 'Total sleep', hrv: 'Average HRV' }, lacks: ['avgStress'] },
  { key: 'other', label: 'Other' },
  { key: 'none', label: 'No watch', lacks: WATCH_FIELDS }
];
const watchByKey = key => WATCHES.find(w=>w.key === key);
const NOT_SET = {}, OTHER = watchByKey('other');

export const hasWatchNumbers = r => WATCH_FIELDS.some(k=>r[k] != null);

// ---------- the saved choice ----------
// `is` is the watch, `on` the day it was chosen, and `from` the first day its names apply, or null
// for every day. `was` is `is` and `from` before that day, for a change taken back.
function watchEntry(raw = settings.watch){
  return isObj(raw) && watchByKey(raw.is) ? { is: raw.is, from: isDate(raw.from) ? raw.from : null, on: raw.on, was: isObj(raw.was) && watchByKey(raw.was.is) ? raw.was : null } : null;
}
export async function chooseWatch(key){
  const now = watchEntry(), again = !!now && now.on === todayStr, typed = hasWatchNumbers(readinessCache[todayStr] || {}), tomorrow = addDays(todayStr, 1);
  if(now && now.is === key) return;
  let was = !now ? null : again ? now.was : { is: now.is, from: now.from };
  // Numbers typed in since today's change came from the watch it named, so going back can't name them.
  if(was && again && typed && now.from === todayStr) was = { is: was.is, from: tomorrow };
  // Those from before a change came from the watch before.
  settings.watch = { is: key, from: !was ? null : was.is === key ? was.from : typed ? tomorrow : todayStr, on: todayStr, was };
  await saveSettings();
}
// A day from before a change has numbers from some other watch, so it gets the general names.
function watchOn(dateStr){
  const now = watchEntry();
  return !now ? NOT_SET : now.from && dateStr < now.from ? OTHER : watchByKey(now.is);
}

// ---------- names ----------
const has = (w, key) => (w.lacks || []).indexOf(key) < 0;
const nameIn = (w, key) => has(w, key) && (w.names || {})[key];
// The boxes for a day: what its watch gives, and any number it already has. `r` is its check-in.
export function watchBoxes(r, dateStr){
  const w = watchOn(dateStr);
  return WATCH_FIELDS.filter(k=>has(w, k) || r[k] != null).map(k=>({ key: k, label: nameIn(w, k) || GENERAL_NAMES[k] }));
}
export const watchIsSet = () => !!watchEntry();
export const scoreHelp = dateStr => { const w = watchOn(dateStr); return w.names ? w.scoreHelp || '' : 'Your watch\'s own score from 0 to 100, such as Body Battery, Recovery or Readiness.'; };
// 'Garmin numbers', or 'watch numbers'. Oura makes a ring, so a brand is never called a watch.
export const numbersName = dateStr => { const w = watchOn(dateStr); return (w.names ? w.label : 'watch') + ' numbers'; };
export const startOfLine = text => text.charAt(0).toUpperCase() + text.slice(1);
// The link beside a day's check-in, and the title of the sheet it opens.
export const extrasWords = (r, dateStr) => hasWatchNumbers(r) ? 'Edit ' + numbersName(dateStr) : r.note ? 'Edit note' : watchBoxes(r, dateStr).length ? 'Add ' + numbersName(dateStr) : 'Add note';
export const extrasTitle = (r, dateStr) => watchBoxes(r, dateStr).length ? startOfLine(numbersName(dateStr)) + ' and notes' : 'Notes';
// The brand's name for a chart that starts on a day, or '' for the chart's own.
export const brandName = (key, firstDay) => nameIn(watchOn(firstDay), key) || '';

// ---------- the page in You ----------
export const watchValue = () => { const now = watchEntry(); return now ? watchByKey(now.is).label : 'Not set'; };
function pageLine(){
  const now = watchEntry();
  if(!now) return '';
  const w = watchByKey(now.is), names = WATCH_FIELDS.filter(k=>has(w, k)).map(k=>nameIn(w, k) || GENERAL_NAMES[k]);
  return '<p class="quiet">' + (names.length ? 'Your check-in has room for ' + names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] + '. All of them are optional.'
    : 'Your check-in has only the two questions and a note.') +
    (now.from > todayStr ? ' This starts tomorrow, because today already has numbers.' : '') + '</p>';
}
export function watchPageHtml(){
  const now = watchEntry();
  return '<div class="fields"><p>Your check-in uses the same names as your watch\'s app. You type the numbers in, <i>Progress</i> charts them, and they never change the plan.</p>' +
    '<div class="choices stack" role="group" aria-label="Your watch">' + WATCHES.map(w=>'<button type="button" class="choice" id="watch-' + w.key + '" data-watch="' + w.key + '" aria-pressed="' + (!!now && now.is === w.key) + '">' + w.label + '</button>').join('') + '</div>' +
    pageLine() + '</div>';
}
export function wireWatchPage(el, redraw){
  $$('[data-watch]', el).forEach(b=>{ b.onclick = async ()=>{ await chooseWatch(b.dataset.watch); redraw(); }; });
}
