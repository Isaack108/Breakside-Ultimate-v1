// Switching between the tabs, and redrawing the one on screen.
import { weekDates } from '../util.js';
import { readinessCache, todayStr } from '../storage/state.js';
import { renderAthlete } from './athlete.js';
import { renderCalendar } from './calendar.js';
import { refreshDayState } from './day-state.js';
import { $, $$ } from './dom.js';
import { renderDay } from './today.js';
import { weekAnchor } from './view.js';
import { renderDays, scrollToToday, updateTodayJump } from './week.js';

let didInitialTodayScroll = false;

// ---------- panel switching & whole-app refresh ----------
export function activePanel(){ const t = $('.hp-tab.active'); return t ? t.dataset.panel : 'day'; }
export function updateTabBadge(){
  const r = readinessCache[todayStr];
  const tab = $('.hp-tab[data-panel="day"]');
  if(tab) tab.classList.toggle('needs-checkin', !(r && r.logged));
}
export async function showPanel(name){
  $$('.hp-tab').forEach(t=>{
    const on = t.dataset.panel === name;
    t.classList.toggle('active', on);
    t.setAttribute('aria-selected', on ? 'true' : 'false');
    t.tabIndex = on ? 0 : -1;
  });
  $$('.hp-panel').forEach(p=>p.classList.toggle('active', p.id === 'panel-' + name));
  if(name === 'day') await renderDay();
  if(name === 'week'){
    await renderDays();
    if(!didInitialTodayScroll && weekDates(weekAnchor).indexOf(todayStr) >= 0){
      didInitialTodayScroll = true;
      requestAnimationFrame(()=>scrollToToday(false));
    }
  }
  if(name === 'calendar') await renderCalendar();
  if(name === 'athlete') renderAthlete();
  updateTodayJump();
  updateTabBadge();
}
// Also redraws the open day dialog, whose day may have changed on another device.
export async function rerenderActive(){
  const p = activePanel();
  if(p === 'day') await renderDay();
  else if(p === 'week') await renderDays();
  else if(p === 'calendar') await renderCalendar();
  else if(p === 'athlete') renderAthlete();
  refreshDayState();
  updateTabBadge();
}
