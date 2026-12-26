// The question about starting barbell lifts: the card on Today and the section on the Athlete tab.
import { esc, formatShort } from '../util.js';
import { settings, todayStr } from '../storage/state.js';
import {
  allSessions, answerBarbells, BARBELL_SESSIONS, barbellsClosed, barbellsDue, barbellsStart, canChooseBarbells, hasAdvancedLifts, liftingStep, NO_BARBELLS, onBarbells
} from '../engine/lifting.js';
import { hasGym } from '../engine/equipment.js';
import { refreezeLiveDays } from '../engine/week.js';
import { renderBank } from './bank.js';
import { $$, toast } from './dom.js';
import { rerenderActive } from './panels.js';

const button = (answer, label, kind) => '<button type="button" class="' + kind + '" data-barbells="' + answer + '">' + label + '</button>';
const YES = 'Yes, every rep was clean';

export function barbellsCardHtml(d){
  if(d.dateStr !== todayStr || !barbellsDue(d)) return '';
  return '<div class="hp-ref-card" id="hp-barbells-card"><h3>Ready for barbells?</h3>' +
    '<div class="hp-sub" style="margin-top:0">You have done ' + allSessions() + ' lifting sessions. Was every rep clean lately: back flat, knees over your toes, no grinding? If so, you can move on to front squats and barbell Romanian deadlifts. They start light, on a Monday clear of tournaments.</div>' +
    '<div class="hp-readiness-buttons stack" role="group">' + button('yes', YES, 'hp-readiness-btn-option') + button('later', 'Not yet: ask me in two weeks', 'hp-readiness-btn-option') +
      button('never', 'No barbells where I train', 'hp-readiness-btn-option') + '</div></div>';
}
const STEP_TEXT = {
  first: 'You are on the <b>first lifts</b>, with light weights.',
  later: 'You are on the <b>first lifts</b>, adding weight as they get easier.',
  learn: 'You are on <b>barbell lifts</b>, in the first four weeks: light, to learn them.',
  light: 'You are on <b>barbell lifts</b> with the 4-week wave. This is a lighter week.',
  steady: 'You are on <b>barbell lifts</b>, at a steady effort this week.',
  heavy: 'You are on <b>barbell lifts</b> with the 4-week wave. This is the heavy week.'
};
// The part of the Athlete tab about lifting. Advanced's own lifting has no steps left.
export function liftingStepsHtml(){
  const step = liftingStep(todayStr);
  if(hasAdvancedLifts()) return '';
  const agreed = !canChooseBarbells(), closed = barbellsClosed();
  return '<div class="hp-ref-card" id="hp-lifting-card"><h3>Lifting Steps</h3>' +
    '<p>Four lifts a session: a squat, a hinge, a push and a pull. Barbells come after ' + BARBELL_SESSIONS + ' sessions with clean reps, and start with four easy weeks.</p>' +
    '<div class="hp-sub">' + STEP_TEXT[step] + (!hasGym() ? ' ' + esc(closed) + (agreed ? ' They come back once you have one: see Equipment.' : ' You can change that under Equipment.') : agreed && !onBarbells(step) ? ' Barbell lifts start on <b>' + formatShort(barbellsStart()) + '</b>' + (closed ? ', once this is over: ' + esc(closed) : '.')
      : !agreed && closed ? ' ' + esc(closed) : !agreed && settings.barbellsAsked === NO_BARBELLS ? ' You said there are no barbells where you train.' : '') + '</div>' +
    '<div class="hp-btn-row">' + (agreed && hasGym() ? button('back', onBarbells(step) ? 'Go back to the first lifts' : 'Stay on the first lifts', 'hp-btn danger') : closed ? '' : button('yes', 'Start barbell lifts', 'hp-btn primary')) + '</div></div>';
}
const CONFIRM = {
  yes: 'Start barbell lifts?\n\nOnly if every rep has been clean lately: back flat, knees over your toes, no grinding.',
  back: 'Go back to the first lifts? Barbell lifts leave the plan, and start again with four easy weeks when you come back to them.'
};
export function wireBarbells(el){
  $$('[data-barbells]', el).forEach(b=>{ b.onclick = async ()=>{
    const answer = b.dataset.barbells, onToday = !!b.closest('#hp-barbells-card');
    if(!onToday && !confirm(CONFIRM[answer])) return;
    await answerBarbells(answer);
    if(answer === 'back') await refreezeLiveDays();
    renderBank();
    await rerenderActive();
    toast(answer === 'yes' ? 'Barbell lifts start on ' + formatShort(barbellsStart()) + '. The first four weeks are light.'
      : answer === 'later' ? 'You stay on the first lifts. The app asks again in two weeks.'
      : 'You stay on the first lifts. You can start barbells from the Athlete tab.', 'success', 8000);
  }; });
}
