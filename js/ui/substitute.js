// The dialog that swaps a whole day for something else (no gym, no field).
import { COLORS } from '../data.js';
import { hasGym } from '../engine/equipment.js';
import { catsForPlan } from '../engine/limits.js';
import { changeDay } from '../engine/week.js';
import { daySubstitutions } from '../storage/state.js';
import { $, $$, toast } from './dom.js';
import { rerenderActive } from './panels.js';
import { openSubstituteDate, setOpenSubstituteDate } from './view.js';

// ---------- render: substitute modal ----------
export function renderSubstituteModal(dayInfo){
  const modal = $('#hp-substitute-modal');
  const dateStr = openSubstituteDate;
  if(!dateStr) return;

  const primary = ['orange','red','blue','skill'].find(c=>dayInfo.counts[c]>0);
  const currentSubst = daySubstitutions[dateStr];
  const closeModal = ()=>{ modal.classList.remove('open'); setOpenSubstituteDate(null); };
  $('#hp-substitute-cancel').onclick = (e)=>{ e.stopPropagation(); closeModal(); };
  $('#hp-substitute-clear').onclick = async (e)=>{
    e.stopPropagation();
    await changeDay(dateStr, { swap: null });
    closeModal();
    await rerenderActive();
  };
  $('#hp-substitute-clear').style.display = currentSubst ? '' : 'none';
  modal.onclick = (e)=>{ if(e.target === modal) closeModal(); };
  // Game, practice and tournament days, and days with no training, have
  // nothing to swap. Before, the modal fell back to "Blue (3 units)" and
  // offered a full lift, which put six strength exercises on a High game day.
  if(!primary || (dayInfo.cls === 'blocked' && !currentSubst)){
    $('#hp-substitute-current').innerHTML = dayInfo.cls === 'blocked'
      ? '<b>This is a game, practice or tournament day.</b> The session is the training, so there is nothing to swap. If you are not playing, change the day to Training or Day off.'
      : '<b>No training is planned on this day,</b> so there is nothing to swap.';
    $('#hp-substitute-options').innerHTML = '';
    $('#hp-substitute-confirm').style.display = 'none';
    modal.classList.add('open');
    return;
  }
  $('#hp-substitute-confirm').style.display = '';
  const units = dayInfo.counts[primary];
  $('#hp-substitute-current').innerHTML = '<b>Current:</b> ' + COLORS[primary].label + ' (' + units + ' unit' + (units>1?'s':'') +
    '), Recovery ' + (dayInfo.counts.green || 0) + '<br>Swapping replaces this day\'s primary block. The removed color is re-placed elsewhere in the week if a safe day exists.';

  const options = [], recovery = hasGym() ? 'Mobility, foam rolling, light core work' : 'Mobility, light core work, breathing';
  if(primary === 'orange'){
    options.push({color:'skill', label:'Skill (Disc Work)', desc:'Throwing and footwork — needs no gym'});
    options.push({color:'green', label:'Recovery', desc: recovery});
    options.push({color:'blue', label:'Blue (Conditioning)', desc:'No equipment needed'});
  } else if(primary === 'red'){
    options.push({color:'skill', label:'Skill (Disc Work)', desc:'Keeps quality work in without CNS cost'});
    options.push({color:'blue', label:'Blue (Conditioning)', desc:'Build aerobic base instead'});
    options.push({color:'green', label:'Recovery', desc: recovery});
  } else if(primary === 'blue'){
    options.push({color:'skill', label:'Skill (Disc Work)', desc:'Throwing and cutting technique'});
    options.push({color:'green', label:'Recovery', desc:'Active recovery, low intensity'});
    if(dayInfo.counts.orange===0) options.push({color:'orange', label:'Orange (Strength)', desc: hasGym() ? 'If you have gym access' : 'With what you have to train with'});
  } else if(primary === 'skill'){
    options.push({color:'green', label:'Recovery', desc:'No field or partner available'});
    options.push({color:'blue', label:'Blue (Conditioning)', desc:'Solo conditioning instead'});
  }

  // No throwing or footwork in the easy weeks after a season.
  // Nor conditioning in a long taper, or lifts close to a tournament.
  // Nor anything limits leave none of.
  const offered = options.filter(o=>catsForPlan(o.color).length > 0 && (o.color !== 'skill' || dayInfo.phase !== 'postseason') && (o.color !== 'blue' || !dayInfo.taper) && (o.color !== 'orange' || !dayInfo.liftsClosed));
  let selectedSubstitute = null;
  $('#hp-substitute-options').innerHTML = offered.map(opt=>
    '<div class="hp-substitute-option" data-color="' + opt.color + '">' +
      '<div class="hp-substitute-option-label">' + opt.label + '</div>' +
      '<div class="hp-substitute-option-desc">' + opt.desc + '</div>' +
    '</div>').join('');

  $$('.hp-substitute-option', modal).forEach(opt=>{
    opt.onclick = (e)=>{
      e.stopPropagation();
      selectedSubstitute = opt.dataset.color;
      $$('.hp-substitute-option', modal).forEach(o=>o.classList.remove('selected'));
      opt.classList.add('selected');
    };
  });

  if(currentSubst){
    selectedSubstitute = currentSubst.substituteColor;
    const optEl = modal.querySelector('[data-color="' + selectedSubstitute + '"]');
    if(optEl) optEl.classList.add('selected');
  }

  $('#hp-substitute-confirm').onclick = async (e)=>{
    e.stopPropagation();
    if(!selectedSubstitute){ toast('Pick a substitute first.', 'warn'); return; }
    await changeDay(dateStr, { swap: {
      originalColor: primary, originalUnits: units,
      substituteColor: selectedSubstitute, substituteUnits: units
    } });
    closeModal();
    await rerenderActive();
  };
  modal.classList.add('open');
}
