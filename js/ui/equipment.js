// What you train with: a page in You.
import { formatShort } from '../util.js';
import { daysWithoutGym, EQUIPMENT, equipmentEntry, gymBackFrom, isLongBreak } from '../engine/equipment.js';
import { barbellsAgreed, barbellsClosed, barbellsStart, changeEquipment } from '../engine/lifting.js';
import { isAdvanced } from '../engine/limits.js';
import { limitLiveDays } from '../engine/week.js';
import { todayStr } from '../storage/state.js';
import { $$, toast } from './dom.js';
import { remark } from './icons.js';
import { choose } from './sheet.js';
import { leadHtml } from './why.js';

// What lifts use: on the choice itself, and in full in the question before a change.
const LIFTS_USE = { gym: 'Barbells, machines, bikes, sleds, boxes and bands', dumbbells: 'Dumbbells and your bodyweight', none: 'Your bodyweight, a loaded backpack and a chair' };
const EQUIPMENT_ABOUT = {
  gym: 'Every exercise can come up: barbells, machines, bikes, sleds, boxes and bands.',
  dumbbells: 'Lifts use dumbbells and your bodyweight. Nothing needs a barbell, machine, bike, box or band.',
  none: 'Lifts use your bodyweight, a loaded backpack and a chair. Nothing needs a gym or dumbbells.'
};
const LIGHT_LIFTS = 'You can still build muscle and some strength, if sets end with 2 or 3 reps left. For your heaviest lifts, barbells work better.';
// What a change does to the barbell lifts, for someone who has them.
const LONG_BREAK = 'After four weeks or more without a gym, barbells start again with four easy weeks';
function barbellsChange(has){
  const now = equipmentEntry();
  if(!barbellsAgreed() || (now.has === 'gym') === (has === 'gym') || now.since === todayStr) return '';
  const advanced = isAdvanced() ? ', and Advanced\'s own lifts come at least eight weeks later' : '';
  if(has !== 'gym') return ' Barbell lifts stop until you have a full gym again. ' + LONG_BREAK + advanced + '.';
  const days = daysWithoutGym(todayStr);
  return isLongBreak(days) ? ' ' + LONG_BREAK + advanced + '.' : days >= 7 ? ' Barbells come back on a Monday, with a light week first.' : ' Barbells come back now.';
}
const equipmentName = key => EQUIPMENT.find(x=>x.key === key).label;

export const equipmentChoicesHtml = has => '<div class="choices stack" role="group" aria-label="You have">' + EQUIPMENT.map(x=>'<button type="button" class="choice" id="equipment-' + x.key + '" data-equipment="' + x.key + '" aria-pressed="' + (x.key === has) + '">' +
  '<span><b>' + x.label + '</b><span class="quiet">' + LIFTS_USE[x.key] + '</span></span></button>').join('') + '</div>';
export function equipmentSectionHtml(){
  const has = equipmentEntry().has;
  return leadHtml('equipment', 'Plans and swaps use only what you have. Landings, Nordics, Copenhagens and throwing stay.', 'What each one means', [
      isAdvanced() ? 'Your sprints stay too, except those with a sled, a band or a box.' : 'Your sprints stay too.',
      'Dumbbells only: nothing needs a barbell, machine, bike, box or band.', 'No gym: nothing needs a gym or dumbbells.',
      'For one day away from your gym, use Change today instead. This is for longer.']) +
    equipmentChoicesHtml(has) +
    '<div class="page-notes"><div data-part="equipment-lifts">' + (has === 'gym' ? '' : remark(LIGHT_LIFTS)) + '</div></div>';
}
// Asks before other equipment changes a plan in use. Returns false if the player thought better of it.
export async function askEquipment(has){
  if(has === equipmentEntry().has) return true;
  const yes = await choose('Change to ' + equipmentName(has) + '?',
    '<p>' + EQUIPMENT_ABOUT[has] + (has === 'gym' ? '' : ' ' + LIGHT_LIFTS) + '</p>' +
    '<p>It applies from today. Finished days, and exercises you have ticked, stay as they are.' + barbellsChange(has) + '</p>',
    [{ label: 'Change equipment', value: true, cls: 'do' }, { label: 'Cancel', value: false, cls: 'plain', out: true }]);
  if(!yes) return false;
  await changeEquipment(has);
  await limitLiveDays();
  const start = gymBackFrom() && barbellsStart(), closed = barbellsClosed();
  toast('Equipment: ' + equipmentName(has) + '.' + (start && start > todayStr ? ' Barbell lifts start on ' + formatShort(start) + (closed ? ', once this is over: ' + closed : '.') : ''), 'success', 8000);
  return true;
}
export function wireEquipmentSection(el, redraw){
  $$('[data-equipment]', el).forEach(b=>{ b.onclick = async ()=>{
    if(b.dataset.equipment === equipmentEntry().has) return;
    await askEquipment(b.dataset.equipment);
    redraw();
  }; });
}
