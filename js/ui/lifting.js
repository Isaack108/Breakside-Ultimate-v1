// The question about starting barbell lifts: the card on Today, and the Lifting steps page in You.
import { esc, formatShort } from '../util.js';
import { settings, todayStr } from '../storage/state.js';
import {
  allSessions, answerBarbells, BARBELL_SESSIONS, barbellsClosed, barbellsDue, barbellsStart, canChooseBarbells, hasAdvancedLifts, liftingStep, NO_BARBELLS, onBarbells
} from '../engine/lifting.js';
import { hasGym } from '../engine/equipment.js';
import { refreezeLiveDays } from '../engine/week.js';
import { renderBank } from './bank.js';
import { $$, choose, toast } from './dom.js';
import { icon, remark } from './icons.js';
import { answersHtml, noticeHtml } from './notices.js';
import { rerenderActive } from './panels.js';
import { needHtml } from './progress-pages.js';
import { leadHtml } from './why.js';

const button = (answer, label, kind) => '<button type="button" class="' + kind + '" data-barbells="' + answer + '">' + label + '</button>';
const YES = 'Yes, every rep was clean';

export function barbellsCardHtml(d){
  if(d.dateStr !== todayStr || !barbellsDue(d)) return '';
  return noticeHtml('barbells', 'Ready for barbells?',
    '<p>You have done ' + allSessions() + ' lifting sessions. Was every rep clean lately: back flat, knees over your toes, no grinding? If so, you can move on to front squats and barbell Romanian deadlifts. They start light, on a Monday clear of tournaments.</p>' +
    answersHtml([['data-barbells="yes"', YES], ['data-barbells="later"', 'Not yet: ask me in two weeks'], ['data-barbells="never"', 'No barbells where I train']]));
}
// The steps along the path, and what this week's lifts are like on each.
const STEPS = [
  { name: 'First lifts', about: 'Light weights, and a little more as they get easier' },
  { name: 'Learn the barbell lifts', about: 'Four light weeks' },
  { name: 'Barbell lifts', about: 'The 4-week wave, or the same steady session every week in-season' }
];
const THIS_WEEK = { first: 'Light weights.', later: 'Add weight as they get easier.', learn: 'The first four weeks: light, to learn them.', light: 'A light week for lifts.', steady: 'A steady effort this week.', heavy: 'The heavy week of the 4-week wave.' };
const stepAt = step => !onBarbells(step) ? 0 : step === 'learn' ? 1 : 2;
// Advanced's own lifting has no steps left.
export function liftingStepsHtml(){
  const step = liftingStep(todayStr), at = stepAt(step);
  if(hasAdvancedLifts()) return '';
  const agreed = !canChooseBarbells(), closed = barbellsClosed(), done = Math.min(allSessions(), BARBELL_SESSIONS);
  const note = !hasGym() ? esc(closed) + (agreed ? ' They come back once you have one: see Equipment.' : ' You can change that under Equipment.')
    : agreed && !onBarbells(step) ? 'Barbell lifts start on <b>' + formatShort(barbellsStart()) + '</b>' + (closed ? ', once this is over: ' + esc(closed) : '.')
    : !agreed && closed && allSessions() >= BARBELL_SESSIONS ? esc(closed) : !agreed && !closed && settings.barbellsAsked === NO_BARBELLS ? 'You said there are no barbells where you train.' : '';
  return leadHtml('lifting', 'Barbells come after ' + BARBELL_SESSIONS + ' sessions with clean reps, and start with four easy weeks.', 'What clean reps are', [
      'Back flat, knees over your toes, no grinding.', 'Each session has four lifts: a squat, a hinge, a push and a pull.',
      'Barbells start on a Monday clear of tournaments. They wait while a limit is set on your legs, and while you ease back in after time away.']) +
    '<ol class="stops stages" id="lifting-steps">' + STEPS.map((s, i)=>'<li class="stop mark' + (i < at ? ' done' : '') + '" data-part="lifting-' + i + '"><div class="line"><span class="node' + (i === at ? ' next' : '') + '">' + icon(i < at ? 'check' : i === at ? 'map-pin' : 'lock', 's') + '</span>' +
      '<div class="line-name">' + (i === at ? '<span class="now">You are here</span>' : '') + '<b class="title-s">' + s.name + '</b><span class="quiet">' + (i === at ? THIS_WEEK[step] : s.about + '.') + '</span></div></div>' +
      (i === 0 && at === 0 && !agreed && hasGym() ? needHtml({ name: 'Lifting sessions', have: done, of: BARBELL_SESSIONS, met: done >= BARBELL_SESSIONS }) : '') + '</li>').join('') + '</ol>' +
    '<div class="page-notes" data-part="lifting-note">' + (note && remark(note)) + '</div>' +
    (agreed && hasGym() ? '<div class="acts">' + button('back', onBarbells(step) ? 'Go back to the first lifts' : 'Stay on the first lifts', 'button plain') + '</div>' : closed ? '' : '<div class="dock">' + button('yes', 'Start barbell lifts', 'button main') + '</div>');
}
const CONFIRM = {
  yes: ['Start barbell lifts?', 'Only if every rep has been clean lately: back flat, knees over your toes, no grinding.', 'Start'],
  back: ['Go back to the first lifts?', 'Barbell lifts leave the plan, and start again with four easy weeks when you come back to them.', 'First lifts']
};
export function wireBarbells(el){
  $$('[data-barbells]', el).forEach(b=>{ b.onclick = async ()=>{
    const answer = b.dataset.barbells, onToday = !!b.closest('[data-notice]');
    if(!onToday){
      const [title, words, yes] = CONFIRM[answer];
      if(!await choose(title, '<p>' + words + '</p>', [{ label: yes, value: true, cls: 'save' }, { label: 'Cancel', value: false, cls: 'cancel' }])) return;
    }
    await answerBarbells(answer);
    if(answer === 'back') await refreezeLiveDays();
    renderBank();
    await rerenderActive();
    toast(answer === 'yes' ? 'Barbell lifts start on ' + formatShort(barbellsStart()) + '. The first four weeks are light.'
      : answer === 'later' ? 'You stay on the first lifts. The app asks again in two weeks.'
      : 'You stay on the first lifts. You can start barbells later: go to Today, tap the circle at the top right, then Lifting steps.', 'success', 8000);
  }; });
}
