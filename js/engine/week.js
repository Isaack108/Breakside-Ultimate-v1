// Turns a planned week into exercises, and loads a week ready to show. Loading a
// week scores and freezes its past days, so it can write to storage.
import { COLOR_ORDER, findCategory, findExercise, TRAINABLE } from '../data.js';
import { addDays, mondayOf, parseISODate, weekDates } from '../util.js';
import {
  checklistCache, clearProgressionMemo, finishDay, freezeDay, loadDateStatus, loadDayChecklist, loadDayOverrides,
  loadDayPlan, loadReadiness, overridesCache, planCache, saveCompliance, todayStr
} from '../storage/state.js';
import { historyMode } from '../storage/sync.js';
import { SEASON_GAME_WINDOW } from './calendar.js';
import { applyCheckIn, countsLeft } from './check-in.js';
import { doseLanding, LANDING_CAT, landingDrills, sameLandingSlot, weekIndex } from './landing.js';
import { doseLifts, liftTarget } from './lifting.js';
import { catsForPlan, exerciseBlocked } from './limits.js';
import {
  blueTemplates, buildQueue, computeCustomWeek, getExerciseOrderForSession, makeRow, pickExercise,
  PLACED_CATS, SKILL_ROTATION, withOccurrence
} from './planner.js';
import { getProgressionWeek, progressionCycle } from './progression.js';
import { BUILD_UPS, CHECK_IN_HISTORY_DAYS, isEasyScale, SPEED_LOOKBACK_DAYS } from './readiness.js';
import {
  canSnapshot, compliancePendingSave, setCompliancePendingSave, SNAPSHOT_WINDOW, snapshotCompliance
} from './scoring.js';
import { doseSpeed, findSwap } from './speed.js';

// The exercise a stored row was planned with.
const plannedExercise = p => findExercise(p.exId) || { id: p.exId, name: 'Exercise no longer in the bank', vol: '', ben: '' };

// ---------- build the week's exercise rows ----------
// Rows are built once for the whole week so exercise rotation stays consistent
// across days, then displayed in the session's CNS/energy-system order so the
// numbering on screen matches the order they should actually be performed in.
function buildWeekRows(days){
  const categoryUsage = {};
  const out = {};
  // A lift moved off an Easy day (see planner.js) keeps its exercises, so the day it
  // left does not use up a turn.
  const countUse = (d, color, catKey)=>{
    if(color === 'orange' && d.liftMoved) return;
    categoryUsage[color + ':' + catKey] = (categoryUsage[color + ':' + catKey] || 0) + 1;
  };
  // Rotation is seeded by the week being built, not the week on screen, so the
  // Today view and the week view always agree on which exercise a slot gets.
  // Lifts are seeded by the strength wave instead, so the same lifts run for a
  // whole 4-week wave: the app's own check (week 3 heavier than week 1 at the
  // same RPE) needs the same exercise both weeks. They change with each wave.
  const seedMonday = days.length ? mondayOf(days[0].dateStr) : todayStr;
  const weekSeed = parseInt(seedMonday.replace(/-/g,''), 10) || 0;
  const liftSeed = progressionCycle(seedMonday);
  // Session templates start one step further along each week, so over a few
  // weeks every conditioning and skill template gets its turn.
  const weekNo = Math.round(parseISODate(seedMonday).getTime() / 604800000);
  let blueSession = weekNo, skillSession = weekNo;
  // One step along per landing day, starting one further each week.
  let landingTurn = weekIndex(seedMonday);
  // The day at full size is kept (it is what gets frozen), and shown with the check-in applied.
  const finishRows = (d, rows)=>{
    d.fullRows = doseLifts(doseSpeed(doseLanding(rows, d), d), d);
    d.planned = d.counts;
    out[d.dateStr] = applyCheckIn(d, d.fullRows);
    d.counts = countsLeft(d, out[d.dateStr]);
  };
  days.forEach(d=>{
    const wd = d.day;
    const overrides = overridesCache[d.dateStr] || {};
    const rows = [];
    const choose = (cat, slotKey, usageIndex, seed)=>{
      const defaultEx = pickExercise(cat, usageIndex, seed);
      const swapped = findSwap(cat, overrides[slotKey]);
      return { defaultEx, exercise: swapped && !exerciseBlocked(swapped) ? swapped : defaultEx };
    };
    // A frozen day shows exactly the exercises it was built with, plus any swap.
    // From today on, injury limits still apply: a skipped exercise is swapped for
    // one that fits in the same category, or dropped if none does. Finished days
    // stay exactly as they were scored.
    if(d.plan){
      const live = d.dateStr >= todayStr;
      d.plan.rows.forEach(p=>{
        const cat = findCategory(p.color, p.catKey);
        const baseEx = plannedExercise(p);
        let exercise = findSwap(cat, overrides[p.slotKey]) || baseEx;
        let planned = baseEx;
        if(live && exerciseBlocked(exercise)){
          const fits = catsForPlan(p.color).find(c=>c.key === p.catKey);
          const used = d.plan.rows.map(q=>q.exId).concat(rows.map(r=>r.ex.id));
          // A landing drill only gives way to the other one in its slot.
          const alt = fits ? fits.list.find(x=>p.catKey === LANDING_CAT ? sameLandingSlot(x.id, p.exId) : used.indexOf(x.id) < 0) : null;
          if(!alt) return;
          // The swap becomes the day's planned exercise, so it is what the day
          // keeps once it is over.
          exercise = alt; planned = alt;
        }
        countUse(d, p.color, p.catKey);
        rows.push(makeRow(p.color, cat, exercise, planned, p.slotKey, p.occurrence, p.orderRank, p.orderIndex));
      });
      if(d.plan.rows.some(p=>p.color === 'blue')) blueSession++;
      if(d.plan.rows.some(p=>p.color === 'skill')) skillSession++;
      if(d.landing) landingTurn++;
      finishRows(d, rows);
      // A day that is over shows what its check-in left.
      if(d.plan.shown){
        out[d.dateStr] = d.plan.shown.map(p=>{
          const kept = d.fullRows.find(r=>r.slotKey === p.slotKey);
          if(kept) return kept;
          const cat = findCategory(p.color, p.catKey), baseEx = plannedExercise(p);
          return makeRow(p.color, cat, findSwap(cat, overrides[p.slotKey]) || baseEx, baseEx, p.slotKey, p.occurrence, p.orderRank, p.orderIndex);
        });
        d.counts = countsLeft(d, out[d.dateStr]);
      }
      return;
    }
    COLOR_ORDER.forEach(color=>{
      // Prehab blocks are placed by the week (see computeCustomWeek) and lead
      // the day's Green work; the day's Green count covers recovery only.
      let categories = catsForPlan(color);
      const prehabCats = color === 'green' ? (d.prehab || []).map(k=>categories.find(c=>c.key === k)).filter(Boolean) : [];
      if(color === 'green') categories = categories.filter(c=>!PLACED_CATS[c.key]);
      const n = d.counts[color];
      if(n <= 0 && !prehabCats.length) return;
      const built = [];
      if(color === 'blue' && n > 0){
        // One conditioning session from the phase template: the hard drill
        // first, then the easy aerobic piece. When a day that already holds a
        // lift or a speed session only has room for one drill, it gets short
        // tempo work, not another hard drill or a 40-minute run.
        const tpl = blueTemplates(d.phase);
        const find = k => categories.find(c=>c.key === k) || categories.find(c=>c.supersedes === k);
        const easy = c => c.key === 'tempo' || c.key === 'aerobic_base';
        let session = tpl[blueSession % tpl.length].map(find).filter(Boolean);
        blueSession++;
        // Limits can empty a template (no running): the low-impact work fills in.
        if(!session.length) session = [find('alt_modality') || find('aerobic_base') || categories[0]].filter(Boolean);
        const afterHard = !!(d.prev && !d.prev.isOff && d.prev.meta && d.prev.meta.blocksHeavy);
        if(n === 1 && (d.counts.orange > 0 || d.counts.red > 0)) session = [find('tempo') || session.find(easy) || session[0]];
        else if(afterHard) session = [find('aerobic_base') || find('tempo') || session[0]];
        else if(n === 1) session = session.slice(0, 1);
        session.forEach((cat, i)=>{
          const slotKey = wd + ':blue:' + cat.key + ':0';
          const usageKey = 'blue:' + cat.key;
          const usageIndex = categoryUsage[usageKey] || 0;
          categoryUsage[usageKey] = usageIndex + 1;
          const pick = choose(cat, slotKey, usageIndex, weekSeed);
          const row = makeRow('blue', cat, pick.exercise, pick.defaultEx, slotKey, 0, i, i + 1);
          // A run swapped in from outside the category is not the hard part.
          const swappedIn = cat.list.indexOf(pick.exercise) < 0 && cat.key !== 'game_specific';
          row.orderNote = session.length > 1 && !swappedIn ? (easy(cat) ? 'Easy pace to finish' : 'Do first (the hard part)') : null;
          built.push(row);
        });
        built.forEach(r=>rows.push(r));
        return;
      }
      if(color === 'skill' && n > 0){
        const rotation = SKILL_ROTATION[skillSession % SKILL_ROTATION.length];
        skillSession++;
        const lead = categories.filter(c=>c.key === 'throwing_power');
        const picked = rotation.map(k=>categories.find(c=>c.key === k)).filter(Boolean);
        categories = lead.concat(picked, categories.filter(c=>lead.indexOf(c) < 0 && picked.indexOf(c) < 0));
      }
      const orderKeys = prehabCats.map(c=>c.key).concat(getExerciseOrderForSession(color, categories));
      prehabCats.forEach(cat=>{
        const catOrder = orderKeys.indexOf(cat.key);
        const full = findCategory(color, cat.key);
        cat.list.forEach((ex, j)=>{
          // Slots keep the exercise's place in the full block, so a limit that
          // drops one exercise does not move the other's tick onto it.
          const i = full ? full.list.indexOf(ex) : j;
          const slotKey = wd + ':' + color + ':' + cat.key + ':' + i;
          const overrideId = overrides[slotKey];
          const exercise = overrideId ? (cat.list.find(x=>x.id===overrideId) || ex) : ex;
          built.push(makeRow(color, cat, exercise, ex, slotKey, i, catOrder, catOrder + 1));
        });
      });
      if(n > 0 && categories.length){
        // One exercise per category. With injury limits a pillar can lose
        // categories, and topping the session back up from what is left gave
        // doubles like Back Squat and Front Squat on one day; a shorter session
        // is the point. (Without limits no plan repeats a category anyway.)
        withOccurrence(buildQueue(n, categories, color)).filter(item=> item.occurrence === 0).forEach(item=>{
          const slotKey = wd + ':' + color + ':' + item.cat.key + ':' + item.occurrence;
          const usageKey = color + ':' + item.cat.key;
          const usageIndex = categoryUsage[usageKey] || 0;
          countUse(d, color, item.cat.key);
          const pick = choose(item.cat, slotKey, usageIndex, color === 'orange' ? liftSeed : weekSeed);
          const catOrder = orderKeys.indexOf(item.cat.key);
          built.push(makeRow(color, item.cat, pick.exercise, pick.defaultEx, slotKey, item.occurrence,
            catOrder < 0 ? 99 : catOrder, catOrder >= 0 ? catOrder + 1 : null));
        });
      }
      built.sort((a,b)=> a.orderRank - b.orderRank || a.occurrence - b.occurrence);
      built.forEach(r=>rows.push(r));
    });
    if(d.buildUps){
      const cat = findCategory('red', 'acceleration'), ex = findExercise(BUILD_UPS);
      rows.unshift(makeRow('red', cat, ex, ex, wd + ':red:acceleration:build-ups', 0, -1, null));
    }
    // The landing block comes before everything but the warm-up, while legs are fresh.
    if(d.landing){
      const cat = findCategory('green', LANDING_CAT);
      const block = landingDrills(landingTurn++).map(({ slot, drill })=>{
        const slotKey = wd + ':green:' + LANDING_CAT + ':' + slot;
        const swap = catsForPlan('green').find(c=>c.key === LANDING_CAT).list.find(x=>x.id === overrides[slotKey]);
        return makeRow('green', cat, swap || drill, drill, slotKey, slot, -1, null);
      });
      rows.unshift(...block);
    }
    // Every training day opens with a warm-up: on the field for speed,
    // conditioning or disc work, in the gym for a lift-only day. Structured
    // warm-ups are among the best-supported injury-prevention habits.
    // With running or cutting skipped, the gym warm-up stands in for the field one.
    const warm = findCategory('green', 'warm_up');
    const warmOk = warm ? warm.list.filter(ex=>!exerciseBlocked(ex)) : [];
    if(warmOk.length && rows.some(r=>TRAINABLE.indexOf(r.color) >= 0 || r.catKey === LANDING_CAT)){
      const onField = d.landing || rows.some(r=>r.color === 'red' || r.color === 'blue' || r.color === 'skill');
      const want = warm.list[onField ? 0 : 1] || warm.list[0];
      const base = warmOk.indexOf(want) >= 0 ? want : warmOk[0];
      const slotKey = wd + ':green:warm_up:0';
      const overrideId = overrides[slotKey];
      const exercise = overrideId ? (warmOk.find(x=>x.id===overrideId) || base) : base;
      rows.unshift(makeRow('green', warm, exercise, base, slotKey, 0, -1, null));
    }
    finishRows(d, rows);
  });
  return out;
}
function countDone(dateStr, rows){
  const checked = checklistCache[dateStr] || new Set();
  return rows.reduce((s,r)=> s + (checked.has(r.slotKey) ? 1 : 0), 0);
}

// ---------- week data (shared by the week view and the Today view) ----------
// Preloads the week plus its flanking days (what lets buffering see across a
// week boundary), computes it, snapshots compliance for finished days, freezes
// them, then recomputes so the missed-session signal feeds this week's
// targets instead of arriving a render too late.
// Past days are scored only once the player's history has loaded, and the result
// is saved only once the server has confirmed it is the newest (see historyMode).
// Otherwise a device unused for weeks would mark them missed over the real results.
export async function loadWeekData(mondayStr){
  const dates = weekDates(mondayStr);
  // Game settings for the surrounding weeks feed season-phase detection.
  for(let i = -SEASON_GAME_WINDOW.before; i <= SEASON_GAME_WINDOW.after; i++) await loadDateStatus(addDays(mondayStr, i));
  const toPreload = [addDays(dates[0], -1)].concat(dates).concat([addDays(dates[6], 1)]);
  for(const dateStr of toPreload) await loadReadiness(dateStr);
  // Four weeks of earlier check-ins show whether low days keep coming (see lowWeeksBefore).
  for(let i = 2; i <= CHECK_IN_HISTORY_DAYS + 1; i++) await loadReadiness(addDays(dates[0], -i));
  for(const dateStr of dates){
    if(!checklistCache[dateStr]) await loadDayChecklist(dateStr);
    if(!overridesCache[dateStr]) await loadDayOverrides(dateStr);
    await loadDayPlan(dateStr);
  }
  // The days either side: a landing block on one keeps landings off its neighbour.
  await loadDayPlan(toPreload[0]);
  await loadDayPlan(toPreload[8]);
  // Three weeks of earlier plans show whether recent speed days were trimmed.
  for(let i = 2; i <= SPEED_LOOKBACK_DAYS; i++) await loadDayPlan(addDays(dates[0], -i));
  let week = computeCustomWeek(dates);
  let rowsByDate = buildWeekRows(week.days);
  const mode = historyMode();
  if(mode !== 'wait') week.days.forEach(d=>{
    const rows = rowsByDate[d.dateStr] || [];
    const lifts = rows.filter(r=>r.color === 'orange');
    snapshotCompliance(d.dateStr, rows.length, countDone(d.dateStr, rows), d.status.isOff, d.status.source,
      { played: d.cls === 'blocked' && d.status.source === 'manual', easy: isEasyScale(d.readinessScale.scale), op: lifts.length, od: countDone(d.dateStr, lifts) });
  });
  // Finished days inside the scoring window are frozen exactly as they were
  // scored, so nothing later can rewrite them.
  let froze = false;
  for(const d of week.days){
    if(mode !== 'wait' && canSnapshot(d.dateStr) && !planCache[d.dateStr] && !d.status.isOff){
      await freezeDay(d, rowsByDate[d.dateStr] || [], 'past', mode === 'preview');
      froze = true;
    } else if(mode === 'save' && canSnapshot(d.dateStr) && !d.status.isOff) await finishDay(d, rowsByDate[d.dateStr] || []);
  }
  if(compliancePendingSave || froze){
    if(compliancePendingSave){
      setCompliancePendingSave(false);
      clearProgressionMemo();
      if(mode === 'save') await saveCompliance();
    }
    week = computeCustomWeek(dates);
    rowsByDate = buildWeekRows(week.days);
  }
  week.days.forEach(d=>{ d.rows = rowsByDate[d.dateStr] || []; });
  return { dates, week, rowsByDate };
}

// Missed-session detection cannot depend on the user happening to navigate to
// the week a skipped day lives in. Recent weeks are scored on load, oldest
// first so their missed-session signal feeds the newer weeks' targets.
export async function snapshotRecentWeeks(){
  const mondays = [];
  [addDays(todayStr, -SNAPSHOT_WINDOW), addDays(todayStr, -7), todayStr].forEach(d=>{
    const m = mondayOf(d);
    if(mondays.indexOf(m) < 0) mondays.push(m);
  });
  for(const m of mondays){
    if(weekDates(m).some(canSnapshot)) await loadWeekData(m);
  }
}

export function annotateRows(d, rows){
  const checked = checklistCache[d.dateStr] || new Set();
  let done = 0;
  rows.forEach(r=>{
    r.checked = checked.has(r.slotKey);
    if(r.checked) done++;
    r.progWeek = r.color==='orange' ? getProgressionWeek(d.dateStr) : null;
    r.rpeTarget = r.progWeek ? liftTarget(d, r.ex) : null;
  });
  return { total: rows.length, done };
}
