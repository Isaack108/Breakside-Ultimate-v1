// Speed and running rules that depend on training so far: how far accelerations go,
// what the card says while there is no top speed, and swaps from outside a slot's
// own rotation.
import { findExercise } from '../data.js';
import { isAdvanced } from './limits.js';
import { BUILD_UPS } from './readiness.js';
import { weeksTrainedBefore } from './scoring.js';

// Metres per acceleration sprint after 0, 1, 2 and 3 or more finished weeks of training.
const ACCEL_METRES = [10, 10, 15, 20];
const ACCEL_SPRINTS = 'r15';
// Remove this once relaxed flying 10s are in Foundation (PR 11 of the change plan).
const NO_TOP_SPEED_NOTE = 'Accelerations only for now. Practice supplies your fast running.';

const BUILD_UPS_NOTE = 'In place of the warm-up\'s build-up runs. Your last two speed days were cut short.';

// Puts the day's distance on its acceleration sprints, and in Foundation says why
// there is no top speed. The distance ignores the tier, so unlocking Advanced never
// changes a finished day.
export function doseSpeed(rows, d){
  if(rows.some(r=>r.ex.id === BUILD_UPS)) rows = rows.map(r=>r.ex.id === BUILD_UPS ? Object.assign({}, r, { orderNote: BUILD_UPS_NOTE }) : r);
  const first = rows.find(r=>r.catKey === 'acceleration' && r.ex.id !== BUILD_UPS);
  if(!first) return rows;
  const metres = ACCEL_METRES[Math.min(weeksTrainedBefore(d.dateStr), ACCEL_METRES.length - 1)];
  const explain = !isAdvanced() && !rows.some(r=>r.catKey === 'top_speed');
  return rows.map(r=>{
    if(r !== first) return r;
    return Object.assign({}, r, {
      ex: r.ex.id === ACCEL_SPRINTS ? Object.assign({}, r.ex, { vol: '6x' + metres + 'm, 90-120s rest' }) : r.ex,
      orderNote: explain ? [r.orderNote, NO_TOP_SPEED_NOTE].filter(Boolean).join('. ') : r.orderNote
    });
  });
}

// Swaps the planner never makes by itself, by the category they stand in for: solo
// runs when there is nobody to play small-sided games with, and runs when there is no bike.
const EXTRA_SWAPS = { game_specific: ['b23'], alt_modality: ['b3', 'b4'] };
const SOLO_RUNS_AFTER_WEEKS = 4;

// The exercise a saved swap names, if it belongs in that category or stands in for it.
export function findSwap(cat, id){
  if(!cat || !id) return null;
  return cat.list.find(x=>x.id === id) || ((EXTRA_SWAPS[cat.key] || []).indexOf(id) >= 0 ? findExercise(id) : null);
}
// The extra swaps to offer for one of a day's rows, leaving out what the day already has.
export function extraSwaps(row, rows, dateStr){
  if(row.catKey === 'game_specific' && weeksTrainedBefore(dateStr) < SOLO_RUNS_AFTER_WEEKS) return [];
  return (EXTRA_SWAPS[row.catKey] || []).filter(id=>!rows.some(r=>r.slotKey !== row.slotKey && r.ex.id === id)).map(findExercise);
}
