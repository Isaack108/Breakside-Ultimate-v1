// Which day, week and panels are open on screen. Kept apart from saved state: none of
// it is stored. Other modules can read these but not reassign them, so each has a setter.
import { mondayOf } from '../util.js';
import { todayStr } from '../storage/state.js';

export let weekAnchor = mondayOf(todayStr); // Monday of the currently displayed week — navigable
export function setWeekAnchor(v){ weekAnchor = v; }
export let openDay = todayStr;
export function setOpenDay(v){ openDay = v; }
export let openSwapSlotKey = null;
export function setOpenSwapSlotKey(v){ openSwapSlotKey = v; }
export let openLoadSlotKey = null;
export function setOpenLoadSlotKey(v){ openLoadSlotKey = v; }
export let openReadinessDate = null;
export function setOpenReadinessDate(v){ openReadinessDate = v; }
export let calMonthAnchor = todayStr.slice(0,7) + '-01';
export function setCalMonthAnchor(v){ calMonthAnchor = v; }
export let openSubstituteDate = null;
export function setOpenSubstituteDate(v){ openSubstituteDate = v; }
export let dayViewDate = todayStr;
export function setDayViewDate(v){ dayViewDate = v; }
