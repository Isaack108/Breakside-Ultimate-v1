// The card on Today that asks what kept the player away, and says how the plan eases them back.
import { esc } from '../util.js';
import { saveSettings, settings, todayStr } from '../storage/state.js';
import { liftingStep } from '../engine/lifting.js';
import { limitsActive } from '../engine/limits.js';
import { adviceFor } from '../engine/readiness.js';
import { returnProgress, returnWaits, returnNotes, tickedToday, timeAwayToday } from '../engine/time-away.js';
import { $, $$ } from './dom.js';
import { caution, cautionList, remark } from './icons.js';
import { openLimitsEditor } from './limits.js';
import { rerenderActive } from './panels.js';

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
// Which question is open: null, 'why', or the reason that still needs a length.
let asking = null, askingOn = null;
const openQuestion = value => { asking = value; askingOn = todayStr; };

// The earlier answer that a new one corrects: it still eases the plan, and no new gap has started.
const earlierAnswer = ({ ask, answeredOn }) => !ask && answeredOn && answeredOn < todayStr ? answeredOn : null;
// `days` is the time away the player gave, or null when it is on record. Saying rest corrects
// an earlier answer in place; illness and injury add to it, so neither can be lost.
async function answerTimeAway(why, days){
  const earlier = why === 'rested' || why === 'partly' ? earlierAnswer(timeAwayToday()) : null, all = settings.timeAway || {};
  const kept = Object.fromEntries(Object.entries(all).filter(([date])=>date !== todayStr).sort().slice(-ANSWERS_KEPT));
  const length = days === null ? {} : { days, asked: true };
  if(earlier) kept[earlier] = Object.assign({}, all[earlier], { why }, length);
  else kept[todayStr] = Object.assign({ why }, length, tickedToday());
  settings.timeAway = kept;
  await saveSettings();
  openQuestion(null);
  await rerenderActive();
  if(why === 'injured' && !limitsActive()){
    openLimitsEditor('Mark what hurts here and the plan works around it until you clear it. If nothing does any more, tap Cancel.');
  }
}
const buttons = (list, key) => '<div class="hp-readiness-buttons stack" role="group">' + list.map(o=>'<button type="button" class="hp-readiness-btn-option" data-' + key + '="' +
  (o.value === undefined ? o.days : o.value) + '">' + esc(o.label) + '</button>').join('') + '</div>';
// How far along easing back is, and what has to wait.
export const returnHtml = back => returnProgress(back).map(n=>remark(esc(n))).join('') + returnWaits(back).map(n=>caution(esc(n))).join('');
const adviceList = why => cautionList(adviceFor(why === 'injured' ? 'pain' : why));

export function timeAwayCardHtml(){
  const { ask, away, back, loading } = timeAwayToday();
  if(loading) return '';
  const notes = returnNotes(back), today = (settings.timeAway || {})[todayStr];
  if(askingOn !== todayStr) asking = null;
  const cancel = '<button type="button" class="hp-link-btn" data-away-cancel>Cancel</button>';
  if(asking && asking !== 'why') return '<div class="hp-ref-card" id="hp-away-card"><h3>How long were you away?</h3>' + buttons(LENGTHS, 'away-days') + cancel + '</div>';
  if(ask || asking) return '<div class="hp-ref-card" id="hp-away-card"><h3>What kept you away?</h3>' +
    '<div class="hp-sub" style="margin-top:0">' + (away && !(today && today.asked) ? 'Nothing has been ticked for ' + away + ' days. ' : '') + 'Your answer sets how the plan eases you back. Tick what you do and this won\'t ask.' +
      (away >= 14 && ['light', 'steady', 'heavy', 'advanced'].indexOf(liftingStep(todayStr)) >= 0 ? ' Whatever you answer, the lifting wave starts again at week 1.' : '') +
      '</div>' + (notes.length ? (returnWaits(back).length ? caution : remark)('Until you answer: ' + esc(notes.join(' '))) : '') +
    buttons(REASONS, 'away-why') + (ask ? '' : cancel) + '</div>';
  if(!notes.length && !(today && adviceList(today.why))) return '';
  // Only waiting for a landing check isn't easing back.
  const checkOnly = !today && !!back && back.hard && back.top && !back.level;
  return '<div class="hp-ref-card" id="hp-away-card"><h3>' + (checkOnly ? 'Landing check' : 'Easing back') + '</h3>' + returnHtml(back) +
    (today ? adviceList(today.why) : '') + (checkOnly ? '' : '<button type="button" class="hp-link-btn" data-away-open>Change what kept you away</button>') + '</div>';
}
// The link that opens the question at any time, unless the card is already there.
export const timeAwayLinkHtml = () => timeAwayCardHtml().indexOf('data-away-') >= 0 || timeAwayToday().loading ? '' : '<button type="button" class="hp-link-btn" style="display:block" data-away-open>Been away, ill or hurt?</button>';
export function wireTimeAway(el, redraw){
  $$('[data-away-open]', el).forEach(b=>{ b.onclick = ()=>{ openQuestion('why'); return redraw(); }; });
  $$('[data-away-why]', el).forEach(b=>{ b.onclick = async ()=>{
    const why = b.dataset.awayWhy, now = timeAwayToday(), all = settings.timeAway || {};
    // Known already: a gap, or a return whose cause is only now being given. A length the
    // player gave is asked again, in case that is what was wrong.
    const gave = (all[todayStr] || {}).asked || ((why === 'rested' || why === 'partly') && (all[earlierAnswer(now)] || {}).asked);
    if(why === 'trained' || (!gave && (now.away || (now.back && now.back.weeks)))) await answerTimeAway(why, null);
    else { openQuestion(why); redraw(); }
  }; });
  $$('[data-away-days]', el).forEach(b=>{ b.onclick = ()=> answerTimeAway(asking, Number(b.dataset.awayDays)); });
  const cancel = $('[data-away-cancel]', el);
  if(cancel) cancel.onclick = ()=>{ openQuestion(null); redraw(); };
}
