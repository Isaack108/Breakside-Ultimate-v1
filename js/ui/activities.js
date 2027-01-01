// Training outside the plan: the sheet to log one, and taking one away. An activity is saved in `activities`, and it can
// change what its day counts as (see scoring.js).
import { esc, isDate } from '../util.js';
import { activities, saveActivities, setActivities, todayStr } from '../storage/state.js';
import { snapshotRecentWeeks } from '../engine/week.js';
import { $, $$, offerUndo, toast } from './dom.js';
import { icon } from './icons.js';
import { rerenderActive } from './panels.js';
import { dropSheet, openSheet } from './sheet.js';
import { stepperHtml, wireSteppers } from './steppers.js';

const KINDS = ['Ultimate', 'Lift', 'Run', 'Other'];
export const activityFacts = a => [a.min ? a.min + ' min' : '', a.hr ? a.hr + ' bpm' : ''].filter(Boolean).join(', ');

export function activitySheetHtml({ kind, name, date, min, hr }){
  return '<div class="sheet-head"><div><h2 class="title-s" id="activity-title" tabindex="-1">Add an activity</h2><p class="quiet">Training you did outside the plan</p></div>' +
      '<button type="button" class="round" data-way-out aria-label="Close">' + icon('x') + '</button></div>' +
    '<div class="sheet-body" tabindex="0"><div class="fields">' +
      '<div><div class="choices four" role="group" aria-label="What it was">' + KINDS.map(k=>'<button type="button" class="choice" id="activity-kind-' + k.toLowerCase() + '" data-kind="' + k + '" aria-pressed="' + (k === kind) + '">' + k + '</button>').join('') + '</div>' +
        '<p class="quiet" id="activity-lift">On a day the plan had lifts, your lifting weeks move on.</p></div>' +
      '<label class="field" id="activity-other"><span>What was it?</span><input class="input" type="text" id="activity-name" maxlength="60" placeholder="Such as Bike or Swim" value="' + esc(name) + '"></label>' +
      '<label class="field"><span>Date</span><input class="input" type="date" id="activity-date" max="' + todayStr + '" value="' + date + '"></label>' +
      '<div class="field"><span>How long</span>' + stepperHtml('min', min, {step:5, min:5, max:300, def:60, sub:'min', aria:'Minutes'}) + '</div>' +
      '<div class="field"><span>Average heart rate (optional)</span>' + stepperHtml('hr', hr, {step:5, min:60, max:220, def:150, sub:'bpm', aria:'Average heart rate'}) + '</div>' +
    '</div></div>' +
    '<div class="sheet-foot"><button type="button" class="button main" id="activity-save">Add activity</button></div>';
}
export function openActivity(){
  const box = $('#activity-sheet'), now = { kind: 'Ultimate', name: '', date: todayStr, min: 60, hr: null };
  box.firstElementChild.innerHTML = activitySheetHtml(now);
  const paint = ()=>{
    $$('[data-kind]', box).forEach(b=>b.setAttribute('aria-pressed', String(b.dataset.kind === now.kind)));
    $('#activity-other', box).hidden = now.kind !== 'Other';
    $('#activity-lift', box).hidden = now.kind !== 'Lift';
  };
  $$('[data-kind]', box).forEach(b=>{ b.onclick = ()=>{ now.kind = b.dataset.kind; paint(); if(now.kind === 'Other') $('#activity-name', box).focus(); }; });
  $('#activity-name', box).oninput = e=>{ now.name = e.target.value; };
  wireSteppers(box, now);
  $('#activity-save', box).onclick = async ()=>{
    const date = $('#activity-date', box).value, wrong = whatIsOff(date);
    if(wrong){ toast(wrong, 'warn'); $('#activity-date', box).focus(); return; }
    dropSheet();
    await addActivity({ ...now, date });
  };
  paint();
  openSheet(box, ()=>$('#activity-add'), ()=>{});
}
// A day to come, or a mistyped year, would be saved and hardly ever seen again.
const whatIsOff = date => !isDate(date) || date < '2000' ? 'Pick a date for the activity.' : date > todayStr ? 'Pick today or a day before it.' : '';

const isDated = (a, b) => a.date.localeCompare(b.date);
// What a day counts as can change with it.
async function activitiesChanged(){
  await saveActivities();
  await snapshotRecentWeeks();
  await rerenderActive();
}
export async function addActivity(a){
  const type = (a.kind === 'Other' ? a.name.trim().slice(0, 60) : a.kind) || 'Activity', { date } = a;
  activities.push({ id:'mn_' + Date.now(), date, type, min: a.min, hr: a.hr, kcal:null, source:'manual', name:'' });
  const { id } = activities[activities.length - 1];
  activities.sort(isDated);
  await activitiesChanged();
  offerUndo(type + ' added', ()=>dropActivity(id));
}
async function dropActivity(id){
  setActivities(activities.filter(a=>a.id !== id));
  await activitiesChanged();
}
// Undo puts back this one alone: another device may have changed the others meanwhile.
export async function deleteActivity(id){
  const gone = activities.find(a=>a.id === id);
  if(!gone) return;
  await dropActivity(id);
  offerUndo(gone.type + ' deleted', async ()=>{
    if(activities.some(a=>a.id === id)) return;
    activities.push(gone);
    activities.sort(isDated);
    await activitiesChanged();
  });
}
