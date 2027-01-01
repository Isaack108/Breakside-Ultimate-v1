// The streak, at the end of Today and the top of Progress: how many weeks in a row are on plan, this week filling in, and the
// question that comes first when it is on hold, which only Today asks. The rules are in js/engine/streak.js. What fills the screen for a new week is here too.
import { formatShort, mondayOf, parseISODate } from '../util.js';
import { saveSettings, settings, todayStr } from '../storage/state.js';
import { readOnce, streakHold, streakNow, thisWeek } from '../engine/streak.js';
import { DISC_FLIGHT } from './day-end.js';
import { $, $$, ignoreNextTap } from './dom.js';
import { icon } from './icons.js';
import { glideTo } from './motion.js';
import { showTab } from './panels.js';
import { answerSpell, reasonsHtml } from './time-away.js';
import { keepReasons } from './why.js';

const weeksWord = n => n === 1 ? 'week' : 'weeks';
export const COUNTS = ['A week is on plan when you do about three-quarters of its work, or miss no more than one training day. Extra work adds nothing.',
  'Rest days, Easy days, days off and tournaments never count against it. Nor do days you were ill, hurt or away, once the app knows: say so in Change today.'];
// What each day came to. A missed day and one still to come look the same, because nothing here tells anyone off.
const DAY_WORDS = { done: 'done', played: 'practice or game', free: 'nothing planned', excused: 'doesn\'t count', missed: 'not done', ahead: 'to come' };
const isFull = day => !!day.state && day.state !== 'missed' && day.state !== 'ahead';
const dayName = (dateStr, weekday) => parseISODate(dateStr).toLocaleDateString(undefined, { weekday });

const dotHtml = day => {
  const full = isFull(day), isToday = day.dateStr === todayStr;
  return '<li class="' + [full ? 'full' : '', isToday ? 'today' : ''].filter(Boolean).join(' ') + '" data-part="week-' + day.dateStr + '" data-ticked="' + full + '"><span class="tick" aria-hidden="true">' + (full ? icon('check', 's') : '') + '</span>' +
    '<span class="quiet" aria-hidden="true">' + dayName(day.dateStr, 'narrow') + '</span><span class="sr-only">' + dayName(day.dateStr, 'long') + (isToday ? ', today' : '') + (day.state ? ': ' + DAY_WORDS[day.state] : '') + '</span></li>';
};
let openFor = null;   // the day whose question is open
const INFO = '<button type="button" class="round" data-why="weeks" aria-haspopup="dialog" aria-label="What counts as a week on plan">' + icon('info-circle') + '</button>';
const heldHtml = (held, asksHere) => {
  const back = held.on && held.on !== todayStr ? formatShort(held.on) : '', open = asksHere && held.why === 'spell' && openFor === held.on, promise = held.back === false ? 'and your weeks count from there.' : 'and your count is back.';
  return '<div class="weeks-count"><div><h3 class="title-s">Weeks on plan</h3><b class="weeks-held">On hold</b></div>' + INFO + '</div>' +
    (open ? '<h4 class="heading" id="weeks-question" tabindex="-1">What kept you away' + (back ? ' before ' + back : '') + '?</h4><p>Answer, ' + promise + '</p>' + reasonsHtml() + '<button type="button" class="link" data-weeks-cancel>Cancel</button>' :
      '<p>' + (held.why === 'ask' ? 'Say what kept you away, ' : (back ? 'You came back on ' + back + ' after a few days with nothing ticked.' : 'Nothing was ticked for a few days.') + ' Say why, ') + promise + '</p><button type="button" class="button" data-weeks-ask>Answer</button>');
};
// All of it at once, because it reads the whole history: once for each time Today is drawn. `data` is this week, from
// loadWeekData. Null while the history loads.
export const readWeeks = data => readOnce(()=>{
  const count = streakNow(data);
  return count === null ? null : { count, held: streakHold(), week: thisWeek(data), monday: data.dates[0] };
});
// `unwell` is someone who is ill or hurt today, and `asksHere` is off in Progress.
export function weeksHtml(weeks, unwell, asksHere = true){
  if(!weeks) return '';
  const { count, held, week } = weeks;
  keepReasons('weeks', 'Weeks on plan', COUNTS);
  return '<section class="weeks" data-part="weeks" aria-label="Weeks on plan">' + (held ? heldHtml(held, asksHere) :
    '<div class="weeks-count"><b class="weeks-number" data-count="weeks">' + count + '</b><span class="weeks-words">' + weeksWord(count) + '<br>on plan</span>' +
      INFO + '</div>' +
    '<ol class="week-dots" aria-label="This week">' + week.days.map(dotHtml).join('') + '</ol>' +
    (unwell ? '<p>Days you are ill or hurt never count against this.</p>' : '')) + '</section>';
}
export function wireWeeks(el, weeks, redraw){
  const held = weeks && weeks.held, on = (sel, act)=>$$(sel, el).forEach(b=>{ b.onclick = e=>{ ignoreNextTap(e); return act(b); }; });
  if(!held) return;
  on('[data-weeks-ask]', async ()=>{
    if(held.why === 'ask'){ const card = $('#hp-away-card'), title = $('#away-title'); if(card) glideTo(card, 'nearest'); if(title) title.focus({ preventScroll: true }); return; }
    openFor = held.on;
    await redraw();
    const question = $('#weeks-question');
    if(question){ question.focus({ preventScroll: true }); glideTo(question.parentElement, 'nearest'); }
  });
  on('[data-weeks-cancel]', ()=>{ openFor = null; return redraw(); });
  on('[data-spell-why]', b=>{ openFor = null; return answerSpell(b.dataset.spellWhy, held); });
}
// The question, from Progress. Today opens it, or has it open already.
export async function answerOnToday(){
  await showTab('day');
  const ask = $('#panel-day [data-weeks-ask]'), open = $('#weeks-question');
  if(ask) ask.click(); else if(open){ open.focus({ preventScroll: true }); glideTo(open.parentElement, 'nearest'); }
}

// ---------- a new week on plan ----------
// The week is on plan, and nobody has seen it celebrated yet, on this device or another.
const isNewWeek = w => w.monday === mondayOf(todayStr) && settings.weekCelebrated !== w.monday && !w.held && w.week.onPlan;
// What comes after the day's finish, or null. Nothing is saved until it is on the screen.
export const newWeek = weeks => weeks && isNewWeek(weeks) ? { html: newWeekHtml(weeks.count), words: weeks.count + ' ' + weeksWord(weeks.count) + ' on plan.', shown: async ()=>{ settings.weekCelebrated = weeks.monday; await saveSettings(); } } : null;
// Fills the screen after the day's own finish. The disc and its curves stay where they were.
function newWeekHtml(n){
  const digits = String(n).length;
  return DISC_FLIGHT + '<span class="week-mark"></span><span class="day-end-number' + (digits > 1 ? digits > 2 ? ' three' : ' two' : '') + '">' + n + '</span>' +
    '<span class="day-end-words">' + weeksWord(n) + '<br>on plan</span><p>Well played this week.</p>';
}
