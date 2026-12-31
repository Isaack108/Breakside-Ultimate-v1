// Groups a day's exercises into the parts a player sees: the landing drills are one part, a
// sprint is a part of its own. Only the drawing goes by parts. The rows keep their order, slots
// and ticks. The rule is in docs/specs/screen-map.md ("Grouped parts").
import { estMinutes, TRAINABLE } from '../data.js';
import { ANKLE_CAT, MOBILITY_CAT } from './check-in.js';
import { LANDING_CAT } from './landing.js';
import { HAMSTRING_CAT, isTournament, SESSION_WARM_UP } from './practice.js';
import { hasSoreSpot, isEasyScale } from './readiness.js';
import { ARM_CARE } from './throwing.js';

// Asked for each time, not when the file loads: some of these files import each other.
const groupOfCategory = key => ({ warm_up: 'warm-up', [LANDING_CAT]: 'landings', [SESSION_WARM_UP]: 'before', [HAMSTRING_CAT]: 'hamstrings', [ANKLE_CAT]: 'ankles', [ARM_CARE]: 'arm-care' }[key] || null);
const GROUP_NAMES = { 'warm-up': 'Warm-up', landings: 'Landings', hamstrings: 'Hamstrings and groin', ankles: 'Ankles', 'arm-care': 'Arm care', recovery: 'Optional recovery', mobility: 'Mobility' };
const isOneSession = d => !!d.session && !isTournament(d);
function groupName(key, d){
  const session = d.session === 'game' ? 'the game' : 'practice';
  if(key === 'before') return isTournament(d) ? 'Before your first game' : 'Before ' + session;
  if(key === 'after') return 'After ' + session;
  return GROUP_NAMES[key];
}
// An Easy day opens with mobility, as its warm-up, and so does a training day that a sore spot leaves
// with no training (see applyCheckIn in check-in.js). Mobility is a part of its own on every training
// day with a sore spot, wherever it sits: once ticked it goes back to its place, and must keep its name.
const mobilityLeads = d => isEasyScale(d.readinessScale.scale) || (hasSoreSpot(d) && (d.fullRows || []).some(r=>TRAINABLE.indexOf(r.color) >= 0));
// The group a row belongs to, or null for work that is a part of its own. It goes by the slot's
// category, so a swap stays where it is.
function groupOf(r, d){
  if(r.color === 'green') return r.catKey === MOBILITY_CAT && mobilityLeads(d) ? 'mobility' : 'recovery';
  const key = groupOfCategory(r.catKey);
  // Around a practice, landings come between two parts of its warm-up.
  if(key === 'landings' && d.session) return 'before';
  return key === 'hamstrings' && isOneSession(d) ? 'after' : key;
}
// The day's parts in order, from the rows it shows once their ticks are counted. Only neighbors
// join, so the parts always hold the rows in the day's own order. A group split by other work has
// a key for each piece. One exercise goes by its own name, wherever it comes from, and only several
// together go by their group's: that is the one rule for names, on every screen.
export function partsOf(d, rows){
  const runs = [];
  rows.forEach(r=>{
    const group = groupOf(r, d), last = runs[runs.length - 1];
    if(group && last && last.group === group) last.rows.push(r);
    else runs.push({ group, rows: [r] });
  });
  const seen = {};
  return runs.map(({ group, rows: own })=>{
    const n = group ? seen[group] = (seen[group] || 0) + 1 : 0;
    return { key: group ? group + (n > 1 ? '-' + n : '') : own[0].slotKey, name: own.length > 1 ? groupName(group, d) : own[0].ex.name, rows: own,
      // A practice day's gym warm-up is for its lift, which waits until after.
      when: group === 'warm-up' && isOneSession(d) ? groupName('after', d) : '',
      total: own.length, done: own.filter(r=>r.checked).length, minutes: estMinutes(own), optional: own[0].color === 'green' };
  });
}
