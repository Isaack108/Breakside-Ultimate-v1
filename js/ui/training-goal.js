// Your training goal: a page in You.
import { addDays, formatShort, mondayOf } from '../util.js';
import { todayStr } from '../storage/state.js';
import { chooseGoal, goalOn, goalProgress, GOALS, goalStarts, nextGoal } from '../engine/goals.js';
import { $$, toast } from './dom.js';
import { remark } from './icons.js';
import { choose } from './sheet.js';
import { leadHtml } from './why.js';

// What a week holds: on the choice itself, and in full behind the info button and in the question before a change.
const IN_SHORT = {
  competitive: 'Two lifts, a speed day, up to two conditioning sessions and two or three throwing blocks',
  regular: 'Two lifts, a speed day, one conditioning session and one throwing block',
  light: 'Two lifts, one of them short, a speed day and a little easy throwing'
};
const ABOUT = {
  competitive: 'The full plan. A normal week has two lifts, a speed day, up to two conditioning sessions and two or three throwing blocks.',
  regular: 'Two lifts (one in-season), one speed day, one conditioning session and one throwing block. Weeks with two or more practices or games have no extra conditioning.',
  light: 'Two lifts, the second a short one (one in-season), one speed day and a little easy throwing, to stay healthy and play. One easy run, ride or small-sided game session is added only in weeks with no Medium or harder practice or game.'
};
export const LIGHT_THROWS = 'Light has no hucks or pulls, so build those up at practice before a tournament.';
const goalName = key => GOALS.find(g=>g.key === key).label;
export const goalAsked = () => (nextGoal() || { goal: goalOn(mondayOf(todayStr)) }).goal;

const steps = n => n === 1 ? 'One step' : n + ' steps';
function movingUpHtml(){
  const up = goalProgress();
  if(!up) return '';
  return remark('<b>You are moving up a step at a time.</b> ' + steps(up.left) + ' to go' +
    (up.waits ? '. The next one waits for ' + up.waits + '.' : up.next ? ': the next is on ' + formatShort(up.next) + ', if you train this week.' : '.'));
}
export const goalChoicesHtml = key => '<div class="choices stack" role="group" aria-label="Your goal">' + GOALS.map(g=>'<button type="button" class="choice" id="goal-' + g.key + '" data-goal="' + g.key + '" aria-pressed="' + (g.key === key) + '">' +
  '<span><b>' + g.label + '</b><span class="quiet">' + IN_SHORT[g.key] + '</span></span></button>').join('') + '</div>';
export function goalSectionHtml(){
  const key = goalAsked(), next = nextGoal();
  return leadHtml('goal', 'How much training each week holds. Every goal keeps your warm-ups, landings, Nordics and Copenhagens.', 'What each goal holds',
      GOALS.map(g=>g.label + ': ' + ABOUT[g.key].charAt(0).toLowerCase() + ABOUT[g.key].slice(1)).concat('It never changes which exercises you are ready for.')) +
    goalChoicesHtml(key) +
    '<div class="page-notes">' + (key === 'light' ? '<div data-part="goal-throws">' + remark(LIGHT_THROWS) + '</div>' : '') +
      (next ? '<div data-part="goal-next">' + remark('<b>' + goalName(next.goal) + ' starts on ' + formatShort(next.from) + '.</b> Until then this week\'s plan stays as it is.') + '</div>'
        : '<div data-part="goal-steps">' + movingUpHtml() + '</div>') + '</div>';
}
// Asks before another goal changes a plan in use. Returns false if the player thought better of it.
export async function changeGoal(key){
  const from = goalStarts(), up = GOALS.findIndex(g=>g.key === key) < GOALS.findIndex(g=>g.key === goalOn(addDays(from, -7)));
  if(key === goalAsked()) return true;
  const when = from <= todayStr ? 'this week' : 'on ' + formatShort(from);
  const yes = await choose('Change to ' + goalName(key) + '?',
    '<p>' + ABOUT[key] + '</p>' + (key === 'light' ? '<p>' + LIGHT_THROWS + '</p>' : '') +
    '<p>It starts ' + when + '. ' + (up ? 'Sessions are added over a few weeks, one step a week at most. A step waits during a tournament or lighter week, or while you are ill, hurt or easing back, after many low check-ins, and after a week you didn\'t train.' : 'What you have already done still counts.' + (from > todayStr ? ' If this week is too much, mark a day off.' : '')) + '</p>',
    [{ label: 'Change goal', value: true, cls: 'do' }, { label: 'Cancel', value: false, cls: 'plain', out: true }]);
  if(!yes) return false;
  await chooseGoal(key);
  toast('Training goal: ' + goalName(key) + ', starting ' + when + '.', 'success');
  return true;
}
export function wireGoalSection(el, redraw){
  $$('[data-goal]', el).forEach(b=>{ b.onclick = async ()=>{
    if(b.dataset.goal === goalAsked()) return;
    await changeGoal(b.dataset.goal);
    redraw();
  }; });
}
