// The Training Goal card on the Athlete tab.
import { addDays, formatShort, mondayOf } from '../util.js';
import { todayStr } from '../storage/state.js';
import { chooseGoal, goalOn, goalProgress, GOALS, goalStarts, nextGoal } from '../engine/goals.js';
import { $, choose, toast } from './dom.js';

const ABOUT = {
  competitive: 'The full plan. A normal week has two lifts, a speed day, up to two conditioning sessions and two or three throwing blocks.',
  regular: 'Two lifts (one in-season), one speed day, one conditioning session and one throwing block. Weeks with two or more practices or games have no extra conditioning.',
  light: 'One lift, one speed day and a little easy throwing, to stay healthy and play. Easy conditioning only comes in weeks with no practice or game.'
};
const LIGHT_STRENGTH = 'One lift a week keeps the strength you have but builds it slowly. If you are new to lifting, two a week builds more.';
const LIGHT_THROWS = 'It has no hucks or pulls, so build those up at practice before a tournament.';
const goalName = key => GOALS.find(g=>g.key === key).label;
const goalAsked = () => (nextGoal() || { goal: goalOn(mondayOf(todayStr)) }).goal;

const steps = n => n === 1 ? 'One step' : n + ' steps';
function movingUpHtml(){
  const up = goalProgress();
  if(!up) return '';
  return '<div class="hp-sub"><b style="color:var(--ink)">You are moving up a step at a time.</b> ' + steps(up.left) + ' to go' +
    (up.waits ? '. The next one waits for ' + up.waits + (/^(a tournament|a deload|the)/.test(up.waits) ? ' to pass' : '') + '.' : up.next ? ': the next is on ' + formatShort(up.next) + ', if you train this week.' : '.') + '</div>';
}
export function goalSectionHtml(){
  const key = goalAsked(), next = nextGoal();
  return '<div class="hp-ref-card" id="hp-goal-card">' +
    '<h3>Training Goal</h3>' +
    '<p>How much training each week holds. It never changes which exercises you are ready for. Every goal keeps your warm-ups, landings, Nordics and Copenhagens.</p>' +
    '<div class="hp-field" style="margin-bottom:0"><label for="hp-goal">Your goal</label><select id="hp-goal">' +
      GOALS.map(g=>'<option value="' + g.key + '"' + (g.key === key ? ' selected' : '') + '>' + g.label + '</option>').join('') + '</select></div>' +
    '<div class="hp-sub">' + ABOUT[key] + (key === 'light' ? ' ' + LIGHT_STRENGTH + ' ' + LIGHT_THROWS : '') + '</div>' +
    (next ? '<div class="hp-sub"><b style="color:var(--ink)">' + goalName(next.goal) + ' starts on ' + formatShort(next.from) + '.</b> Until then you are on ' + goalName(goalOn(mondayOf(todayStr))) + '.</div>'
      : '') + movingUpHtml() +
    '</div>';
}
export function wireGoalSection(el, redraw){
  const select = $('#hp-goal', el);
  select.onchange = async ()=>{
    const key = select.value, from = goalStarts(), up = GOALS.findIndex(g=>g.key === key) < GOALS.findIndex(g=>g.key === goalOn(addDays(from, -7)));
    const when = from <= todayStr ? 'this week' : 'on ' + formatShort(from);
    const yes = await choose('Change to ' + goalName(key) + '?',
      '<p>' + ABOUT[key] + '</p>' + (key === 'light' ? '<p>' + LIGHT_STRENGTH + '</p><p>' + LIGHT_THROWS + '</p>' : '') +
      '<p>It starts ' + when + '. ' + (up ? 'Sessions are added over a few weeks, one step a week at most. A step waits during a tournament or deload week, or while you are ill, hurt or easing back, and after a week you didn\'t train.' : 'What you have already done still counts.' + (from > todayStr ? ' If this week is too much, mark a day off.' : '')) + '</p>',
      [{ label: 'Change goal', value: true, cls: 'save' }, { label: 'Cancel', value: false, cls: 'cancel' }]);
    if(yes){
      await chooseGoal(key);
      toast('Training goal: ' + goalName(key) + ', starting ' + when + '.', 'success');
    }
    redraw();
  };
}
