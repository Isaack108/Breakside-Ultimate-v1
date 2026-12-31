// What a day can do without, or do instead of its main work, for the change-day sheet: no gym, no field, or another kind
// of work.
import { COLORS } from '../data.js';
import { levelSet } from '../engine/calendar.js';
import { EQUIPMENT, equipmentEntry, equipmentNeeded, hasGym, lacksOn, needsField, onDay } from '../engine/equipment.js';
import { catsForPlan } from '../engine/limits.js';
import { changeDay, isDayBegun, setGear } from '../engine/week.js';
import { daySubstitutions, planCache, todayStr } from '../storage/state.js';

// What a day has set here, in words. '' with nothing.
const GEAR_WORDS = { none: 'No equipment' };
export function lacksInWords(dateStr){
  const { gear, noField, noLifts } = lacksOn(dateStr);
  const all = [gear ? GEAR_WORDS[gear] || EQUIPMENT.find(x=>x.key === gear).label : '', noLifts ? 'Lift another day' : '', noField ? 'No field' : ''].filter(Boolean).join(', ');
  return all.charAt(0) + all.slice(1).toLowerCase();
}
export const swapInWords = dateStr => { const swap = daySubstitutions[dateStr]; return swap ? COLORS[swap.substituteColor].label : ''; };
export const changesInWords = dateStr => [swapInWords(dateStr), lacksInWords(dateStr)].filter(Boolean).map((t, i)=>i ? t.charAt(0).toLowerCase() + t.slice(1) : t).join(', ');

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
  const move = !begun && (noLifts || lifts) ? [{ key:'lift', label:'Lift another day', desc:'Moves the lifts to a safe day this week, if one is free', on: noLifts,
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
    desc: begun ? 'Takes off the field work you have left, and doesn\'t move it' : 'Plans the week again with no sprints, games or disc work on this day',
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
    .map(o=>({ key:'swap-' + o.color, color: o.color, label: COLORS[o.color].label, desc:o.desc, on: !!current && current.substituteColor === o.color, off: ()=>changeDay(dateStr, { swap: null }),
      apply: ()=>changeDay(dateStr, { swap: { originalColor: primary, originalUnits: units, substituteColor: o.color, substituteUnits: units } }) }));
}

const isAhead = d => d.dateStr >= todayStr && !d.status.isOff;
// Both are empty on a day that is over or off.
export const withoutChoices = d => onDay(d.dateStr, ()=>isAhead(d) ? { gym: gymChoices(d, isDayBegun(d.dateStr)), field: fieldChoices(d, isDayBegun(d.dateStr)) } : { gym: [], field: [] });
// The session is the training on a practice, game or tournament day, so its work isn't swapped. Nor is a day's that was started.
export const insteadChoices = d => onDay(d.dateStr, ()=>{
  const current = daySubstitutions[d.dateStr], primary = current ? current.originalColor : ['orange','red','blue','skill'].find(c=>d.counts[c] > 0);
  return !isAhead(d) || (d.cls === 'blocked' && !current) || !primary || isDayBegun(d.dateStr) ? [] : pillarChoices(d, primary);
});
