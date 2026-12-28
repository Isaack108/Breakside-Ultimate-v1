// The dialog for a day that can't go as planned: no gym, no field, something hurts, or a whole
// other kind of work.
import { COLORS } from '../data.js';
import { esc, parseISODate } from '../util.js';
import { levelSet } from '../engine/calendar.js';
import { equipmentEntry, equipmentNeeded, hasGym, lacksOn, needsField, onDay } from '../engine/equipment.js';
import { catsForPlan } from '../engine/limits.js';
import { changeDay, dayBegun, setGear } from '../engine/week.js';
import { daySubstitutions, planCache, todayStr } from '../storage/state.js';
import { $, $$, toast } from './dom.js';
import { openLimitsEditor } from './limits.js';
import { rerenderActive } from './panels.js';

// Whether a day has anything set here, for its button.
export function isSwapped(dateStr){
  const { gear, noField, noLifts } = lacksOn(dateStr);
  return daySubstitutions[dateStr] !== undefined || !!gear || noField || noLifts;
}

// ---------- the choices ----------
// Each is { key, label, desc, on, apply, off }: `off` takes it back.
function gymChoices(d, begun){
  const { dateStr } = d, { gear, noLifts } = lacksOn(dateStr), rows = d.fullRows || d.rows || [], lifts = rows.some(r=>r.color === 'orange');
  const atHome = [
    { key:'dumbbells', label:'Dumbbells only', desc:'The same kinds of lift, with dumbbells' },
    { key:'none', label:'No equipment', desc:'With your bodyweight and a loaded backpack' }
  ].map(o=>Object.assign(o, { on: gear === o.key, apply: ()=>setGear(dateStr, o.key), off: ()=>setGear(dateStr, null) }));
  if(!lifts) atHome[1].desc = 'Takes out what needs a gym, or puts something else in its place';
  // Only a player with more than that can be without it for a day.
  const mine = gear || rows.some(r=>equipmentNeeded(r.ex)) ? atHome.filter(o=>o.on || o.key === 'none' || (lifts && equipmentEntry().has === 'gym')) : [];
  // Once a day is started its lift stays where it went.
  const move = !begun && (noLifts || lifts) ? [{ key:'lift', label:'Lift another day', desc:'If a safe day is free this week', on: noLifts,
    apply: ()=>changeDay(dateStr, { noLifts: true, swap: null }), off: ()=>changeDay(dateStr, { noLifts: false }) }] : [];
  return mine.concat(move);
}
function fieldChoices(d, begun){
  const { dateStr } = d, { noField } = lacksOn(dateStr);
  // A started day only gets back what it still holds.
  if(noField && begun && !((planCache[dateStr] || {}).whole || []).some(r=>needsField({ id: r.exId }))) return [];
  // A practice, game or pickup has a field.
  if(!noField && (levelSet(dateStr) > 0 || !(d.fullRows || d.rows || []).some(r=>needsField(r.ex)))) return [];
  return [{ key:'field', label:'No field', on: noField,
    desc: begun ? 'Takes off the field work you have left. It isn\'t moved, because you have started' : 'Plans the week again with no sprints, games or disc work on this day',
    apply: ()=>changeDay(dateStr, begun ? { noField: true } : { noField: true, swap: null }), off: ()=>changeDay(dateStr, { noField: false }) }];
}
function pillarChoices(d, primary){
  const { dateStr } = d, current = daySubstitutions[dateStr], units = current ? current.originalUnits : d.counts[primary];
  const options = [], recovery = hasGym() ? 'Mobility, foam rolling, light core work' : 'Mobility, light core work, breathing';
  if(primary === 'orange'){
    options.push({color:'skill', desc:'Throwing and footwork'});
    options.push({color:'green', desc: recovery});
    options.push({color:'blue', desc:'No equipment needed'});
  } else if(primary === 'red'){
    options.push({color:'skill', desc:'Easier on your body than sprints'});
    options.push({color:'blue', desc:'Build your aerobic base instead'});
    options.push({color:'green', desc: recovery});
  } else if(primary === 'blue'){
    options.push({color:'skill', desc:'Throwing and cutting technique'});
    options.push({color:'green', desc: recovery});
    if(d.counts.orange === 0 || current) options.push({color:'orange', desc:'It becomes one of the week\'s lifts'});
  } else {
    options.push({color:'green', desc: recovery});
    options.push({color:'blue', desc:'Conditioning on your own'});
  }
  // No throwing or footwork in the easy weeks after a season.
  // Nor conditioning in a long taper, or lifts close to a tournament.
  // Nor anything limits, or what the day lacks, leave none of.
  return options.filter(o=>catsForPlan(o.color).length > 0 && (o.color !== 'skill' || d.phase !== 'postseason') && (o.color !== 'blue' || !d.taper) && (o.color !== 'orange' || (d.liftFits && !d.liftsClosed)))
    .map(o=>({ key:'swap-' + o.color, label: COLORS[o.color].label, desc:o.desc, on: !!current && current.substituteColor === o.color, off: ()=>changeDay(dateStr, { swap: null }),
      apply: ()=>changeDay(dateStr, { swap: { originalColor: primary, originalUnits: units, substituteColor: o.color, substituteUnits: units } }) }));
}
const PAIN_INTRO = 'Mark what hurts, and the plan works around it from today until you clear it.';

// ---------- render ----------
// `openCheckIn` shows the check-in on the screen the dialog was opened from.
export async function openSubstitute(d, openCheckIn){
  const modal = $('#hp-substitute-modal'), body = $('#hp-substitute-body'), opener = document.activeElement, { dateStr } = d;
  const off = d.status.isOff, over = dateStr < todayStr, begun = !over && await dayBegun(dateStr), current = daySubstitutions[dateStr];
  const primary = current ? current.originalColor : ['orange','red','blue','skill'].find(c=>d.counts[c] > 0), playing = d.cls === 'blocked' && !current;
  const groups = onDay(dateStr, ()=>[
    { title:'No gym?', choices: over || off ? [] : gymChoices(d, begun) },
    { title:'No field?', choices: over || off ? [] : fieldChoices(d, begun) },
    { title:'', choices: over ? [] : [{ key:'hurts', label:'Something hurts', on:false,
      desc: dateStr === todayStr ? 'Say how sore you are and where in the check-in' : 'Set injury limits, from today on' }] },
    { title:'Something else?', choices: over || off || playing || !primary || begun ? [] : pillarChoices(d, primary),
      note: 'Swap the day\'s main work. What comes off is planned on another day if one is safe.' }
  ].filter(g=>g.choices.length));
  const all = groups.flatMap(g=>g.choices), close = ()=>{
    modal.classList.remove('open');
    const shown = $('.screen.active'), button = opener && opener.isConnected ? opener : $('[data-date="' + dateStr + '"] [data-role="substitute-day"]', shown) || $('[data-role="substitute-day"]', shown);
    if(button) button.focus();
  };
  $('#hp-substitute-date').textContent = parseISODate(dateStr).toLocaleDateString(undefined, { weekday:'long', month:'long', day:'numeric' });
  const { noField, noLifts } = lacksOn(dateStr);
  const why = over ? 'This day is over, so its plan stays as it was.' : off ? 'This is a day off, so there is no work to change.'
    : playing ? 'The session is the training on a game, practice or tournament day, so its work isn\'t swapped. Not playing? Change what kind of day it is.'
    : begun ? 'You have started this day, so what you did stays.' + (noField || noLifts ? ' Work that moved to another day stays there.' : '')
    : primary ? '' : 'There is no main work on this day to swap.';
  body.innerHTML = (why ? '<p class="hp-day-state-note">' + why + '</p>' : '') +
    groups.map(g=>(g.title ? '<div class="hp-substitute-label">' + g.title + '</div>' : '') + (g.note ? '<p class="hp-day-state-note">' + g.note + '</p>' : '') +
      '<div class="hp-substitute-options">' + g.choices.map(o=>'<button type="button" class="hp-substitute-option' + (o.on ? ' selected' : '') + '" data-choice="' + o.key + '" aria-pressed="' + o.on + '">' +
        '<span class="hp-substitute-option-label">' + esc(o.label) + '</span><span class="hp-substitute-option-desc">' + esc(o.on ? 'Set. Tap to undo' : o.desc) + '</span></button>').join('') + '</div>').join('');
  let busy = false;
  $$('[data-choice]', body).forEach(btn=>{
    btn.onclick = async ()=>{
      const choice = all.find(o=>o.key === btn.dataset.choice);
      if(busy) return;
      if(choice.key === 'hurts'){
        close();
        if(dateStr !== todayStr){ openLimitsEditor(PAIN_INTRO); return; }
        await openCheckIn();
        toast('Say how you feel, then how sore you are. From "A bit" on, it asks where.');
        return;
      }
      busy = true;
      await (choice.on ? choice.off : choice.apply)();
      await rerenderActive();
      close();
      toast(choice.on ? 'Undone.' : 'The plan has changed.', 'success');
    };
  });
  $('#hp-substitute-cancel').onclick = close;
  modal.onclick = e=>{ if(e.target === modal) close(); };
  modal.onkeydown = e=>{ if(e.key === 'Escape') close(); };
  modal.classList.add('open');
  $('#hp-substitute-cancel').focus();
}
