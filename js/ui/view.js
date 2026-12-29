// Which day, week and panels are open on screen. Kept apart from saved state: none of
// it is stored. Other modules can read these but not reassign them, so each has a setter.
import { mondayOf } from '../util.js';
import { todayStr } from '../storage/state.js';

export let weekAnchor = mondayOf(todayStr); // Monday of the currently displayed week — navigable
export function setWeekAnchor(v){ weekAnchor = v; }
export let openDay = todayStr;
export function setOpenDay(v){ openDay = v; }
export let openLoadSlotKey = null;
export function setOpenLoadSlotKey(v){ openLoadSlotKey = v; }
// On Today: the open part, as its date and key, and whether "Change today" is open.
export let openPart = null;
export function setOpenPart(v){ openPart = v; }
// The question open in Today's notice line.
export let openNotice = null;
export function setOpenNotice(v){ openNotice = v; }
export let changeOpen = false;
export function setChangeOpen(v){ changeOpen = v; }
// In the player: { date, key }, the day and the page. Null until a page is chosen, and then it is the first one left.
export let playerAt = null;
export function setPlayerAt(v){ playerAt = v; }
export function closePanels(){ openLoadSlotKey = openPart = null; changeOpen = false; }
export let openReadinessDate = null;
export function setOpenReadinessDate(v){ openReadinessDate = v; }
export let calMonthAnchor = todayStr.slice(0,7) + '-01';
export function setCalMonthAnchor(v){ calMonthAnchor = v; }
export let dayViewDate = todayStr;
export function setDayViewDate(v){ dayViewDate = v; }
