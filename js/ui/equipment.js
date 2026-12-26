// The Equipment card on the Athlete tab.
import { formatShort } from '../util.js';
import { daysWithoutGym, EQUIPMENT, equipmentEntry, gymBackFrom, isLongBreak } from '../engine/equipment.js';
import { barbellsAgreed, barbellsClosed, barbellsStart, changeEquipment } from '../engine/lifting.js';
import { isAdvanced } from '../engine/limits.js';
import { limitLiveDays } from '../engine/week.js';
import { todayStr } from '../storage/state.js';
import { $, choose, toast } from './dom.js';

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

export function equipmentSectionHtml(){
  const has = equipmentEntry().has;
  return '<div class="hp-ref-card" id="hp-equipment-card">' +
    '<h3>Equipment</h3>' +
    '<p>What you can train with. Plans and swaps use only what you have. Landings, Nordics, Copenhagens and throwing stay.' + (isAdvanced() ? ' So do your sprints, except those with a sled, a band or a box.' : ' So do your sprints.') + '</p>' +
    '<div class="hp-field" style="margin-bottom:0"><label for="hp-equipment">You have</label><select id="hp-equipment">' +
      EQUIPMENT.map(x=>'<option value="' + x.key + '"' + (x.key === has ? ' selected' : '') + '>' + x.label + '</option>').join('') + '</select></div>' +
    '<div class="hp-sub">' + EQUIPMENT_ABOUT[has] + (has === 'gym' ? '' : ' ' + LIGHT_LIFTS) + '</div></div>';
}
export function wireEquipmentSection(el, redraw){
  const select = $('#hp-equipment', el);
  select.onchange = async ()=>{
    const has = select.value;
    const yes = await choose('Change to ' + equipmentName(has) + '?',
      '<p>' + EQUIPMENT_ABOUT[has] + (has === 'gym' ? '' : ' ' + LIGHT_LIFTS) + '</p>' +
      '<p>It applies from today. Finished days, and exercises you have ticked, stay as they are.' + barbellsChange(has) + '</p>',
      [{ label: 'Change equipment', value: true, cls: 'save' }, { label: 'Cancel', value: false, cls: 'cancel' }]);
    if(yes){
      await changeEquipment(has);
      await limitLiveDays();
      const start = gymBackFrom() && barbellsStart(), closed = barbellsClosed();
      toast('Equipment: ' + equipmentName(has) + '.' + (start && start > todayStr ? ' Barbell lifts start on ' + formatShort(start) + (closed ? ', once this is over: ' + closed : '.') : ''), 'success', 8000);
    }
    redraw();
  };
}
