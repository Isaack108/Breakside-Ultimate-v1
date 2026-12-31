// The card on Today that asks what kept the player away, and says how the plan eases them back.
import { esc } from '../util.js';
import { saveSettings, settings, todayStr } from '../storage/state.js';
import { liftingStep } from '../engine/lifting.js';
import { limitsActive } from '../engine/limits.js';
import { adviceFor } from '../engine/readiness.js';
import { returnProgress, returnWaits, returnNotes, tickedToday, timeAwayToday } from '../engine/time-away.js';
import { $, $$, ignoreNextTap, offerUndo } from './dom.js';
import { caution, cautionList, remark } from './icons.js';
import { openLimitsEditor } from './limits.js';
import { glideTo } from './motion.js';
import { activePanel, rerenderActive } from './panels.js';
import { showDay } from './today.js';
import { dayViewDate } from './view.js';

const REASONS = [
  { value:'trained', label:'I kept training, with sprints and heavy lifts every week' },
  { value:'partly', label:'I kept training, but not both every week' },
  { value:'rested', label:'Rest, travel or life' },
  { value:'ill', label:'I was ill' },
  { value:'injured', label:'I was injured' }
];
// Asked only when the app can't tell. `days` is the shortest time in each answer.
const LENGTHS = [{ days:0, label:'Under 5 days' }, { days:5, label:'5 to 13 days' }, { days:14, label:'2 to 3 weeks' },
  { days:28, label:'4 to 7 weeks' }, { days:56, label:'8 weeks or more' }];
const ANSWERS_KEPT = 20;
// The reason given on Today's card that still needs a length, or null.
let asking = null, askingOn = null;
const openQuestion = value => { asking = value; askingOn = todayStr; };

// The earlier answer that a new one corrects: it still eases the plan, and no new gap has started.
const earlierAnswer = ({ ask, answeredOn }) => !ask && answeredOn && answeredOn < todayStr ? answeredOn : null;
// A length is on record already with a gap, or a return whose cause is only now being given. One the player gave is asked
// again, in case that is what was wrong.
export function needsLength(why){
  if(why === 'trained') return false;
  const known = timeAwayToday(), all = settings.timeAway || {};
  const gave = (all[todayStr] || {}).asked || ((why === 'rested' || why === 'partly') && (all[earlierAnswer(known)] || {}).asked);
  return !!gave || !(known.away || (known.back && known.back.weeks));
}
// `days` is the time away the player gave, or null when it is on record. Saying rest corrects
// an earlier answer in place; illness and injury add to it, so neither can be lost.
export async function saveTimeAway(why, days){
  const earlier = why === 'rested' || why === 'partly' ? earlierAnswer(timeAwayToday()) : null, all = settings.timeAway || {};
  const kept = Object.fromEntries(Object.entries(all).filter(([date])=>date !== todayStr).sort().slice(-ANSWERS_KEPT));
  const length = days === null ? {} : { days, asked: true };
  if(earlier) kept[earlier] = Object.assign({}, all[earlier], { why }, length);
  else kept[todayStr] = Object.assign({ why }, length, tickedToday());
  settings.timeAway = kept;
  await saveSettings();
  return all;
}
// Puts back only the answers that differ, so one from another device since stays. `before` and `after` are all of them,
// before and after the answer.
export async function undoTimeAway(before, after){
  const all = Object.assign({}, settings.timeAway);
  new Set(Object.keys(before).concat(Object.keys(after))).forEach(date=>{
    if(JSON.stringify(before[date]) === JSON.stringify(after[date])) return;
    if(before[date]) all[date] = before[date]; else delete all[date];
  });
  settings.timeAway = all;
  await saveSettings();
}
async function showAwayCard(){
  if(activePanel() !== 'day' || dayViewDate !== todayStr) await showDay(todayStr); else await rerenderActive();
  const card = $('#hp-away-card');
  if(card) glideTo(card, 'nearest');
}
// The sheet was closed before it had a length for `why`, so Today asks for it.
export function askOnToday(why){ openQuestion(why); return showAwayCard(); }
export async function answerTimeAway(why, days){
  const before = await saveTimeAway(why, days), after = settings.timeAway;
  let dropLimits = null;
  openQuestion(null);
  // What to do when ill or hurt is on Today, and mustn't be missed.
  if(adviceFor(why === 'injured' ? 'pain' : why).length) await showAwayCard(); else await rerenderActive();
  offerUndo('Answer saved', async ()=>{
    await undoTimeAway(before, after);
    if(dropLimits) dropLimits();
    await rerenderActive();
    $('#hp-said').textContent = 'Undone.';
  });
  if(why === 'injured' && !limitsActive()) dropLimits = openLimitsEditor('Mark what hurts here and the plan works around it until you clear it. If nothing does any more, tap Cancel.');
}
const awayAnswersHtml = (list, key, label) => '<div class="choices stack" role="group" aria-label="' + label + '">' + list.map(o=>'<button type="button" class="choice" data-' + key + '="' +
  (o.value === undefined ? o.days : o.value) + '">' + esc(o.label) + '</button>').join('') + '</div>';
const WHY_ASK = 'What kept you away?', LONG_ASK = 'How long were you away?';
const questionHtml = why => why ? awayAnswersHtml(LENGTHS, 'away-days', LONG_ASK) : awayAnswersHtml(REASONS, 'away-why', WHY_ASK);
// For the change-day sheet. `why` is the reason that still needs a length.
export const awayQuestionsHtml = why => '<h3 class="heading" id="away-ask" tabindex="-1">' + (why ? LONG_ASK : WHY_ASK) + '</h3>' + questionHtml(why) + (why ? '<button type="button" class="button plain" data-away-back>Change my answer</button>' : '');
// How far along easing back is, and what has to wait.
export const returnHtml = back => returnProgress(back).map(n=>remark(esc(n))).join('') + returnWaits(back).map(n=>caution(esc(n))).join('');
const adviceList = why => cautionList(adviceFor(why === 'injured' ? 'pain' : why));

// Only waiting for a landing check isn't easing back.
const onlyCheck = back => !!back && back.hard && back.top && !back.level;

export function timeAwayCardHtml(){
  const { ask, away, back, loading } = timeAwayToday();
  if(loading) return '';
  const notes = returnNotes(back), today = (settings.timeAway || {})[todayStr];
  if(askingOn !== todayStr) asking = null;
  const cancel = '<button type="button" class="hp-link-btn" data-away-cancel>Cancel</button>';
  if(asking) return '<div class="hp-ref-card" id="hp-away-card"><h3>' + LONG_ASK + '</h3>' + questionHtml(asking) + cancel + '</div>';
  if(ask) return '<div class="hp-ref-card" id="hp-away-card"><h3>' + WHY_ASK + '</h3>' +
    '<div class="hp-sub" style="margin-top:0">' + (away && !(today && today.asked) ? 'Nothing has been ticked for ' + away + ' days. ' : '') + 'Your answer sets how the plan eases you back. Tick what you do and this won\'t ask.' +
      (away >= 14 && ['light', 'steady', 'heavy', 'advanced'].indexOf(liftingStep(todayStr)) >= 0 ? ' Whatever you answer, the lifting wave starts again at week 1.' : '') +
      '</div>' + (notes.length ? (returnWaits(back).length ? caution : remark)('Until you answer: ' + esc(notes.join(' '))) : '') +
    questionHtml(null) + '</div>';
  if(!notes.length && !(today && adviceList(today.why))) return '';
  const checkOnly = !today && onlyCheck(back);
  return '<div class="hp-ref-card" id="hp-away-card"><h3>' + (checkOnly ? 'Landing check' : 'Easing back') + '</h3>' + returnHtml(back) +
    (today ? adviceList(today.why) : '') + (checkOnly ? '' : '<button type="button" class="hp-link-btn" id="away-change" data-away-open>Change what kept you away</button>') + '</div>';
}
// What the row in the change-day sheet says beside it, or null without one: while the history loads the length would come out
// wrong, and Today's card may be asking the same.
export function awayRowIn(){
  const { ask, back, loading } = timeAwayToday();
  return loading || ask || (asking && askingOn === todayStr) ? null : { value: returnNotes(back).length && !onlyCheck(back) ? 'Easing back' : '' };
}
// `change` opens the change-day sheet at this question.
export function wireTimeAway(el, redraw, change){
  const on = (sel, act) => $$(sel, el).forEach(b=>{ b.onclick = e=>{ ignoreNextTap(e); return act(b); }; });
  on('[data-away-open]', change);
  on('[data-away-why]', b=>{ const why = b.dataset.awayWhy; if(!needsLength(why)) return answerTimeAway(why, null); openQuestion(why); return redraw(); });
  on('[data-away-days]', b=>answerTimeAway(asking, Number(b.dataset.awayDays)));
  on('[data-away-cancel]', ()=>{ openQuestion(null); return redraw(); });
}
