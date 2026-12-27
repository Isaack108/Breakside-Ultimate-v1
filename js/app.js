// Starts the app: loads saved data, draws the first screen, wires the tabs, and
// handles midnight, installing and errors. Nothing imports this file.
import { addDays, esc, isDate, mondayOf, toISODate, weekDates } from './util.js';
import { finishCleanUp } from './storage/account.js';
import { exportBackup } from './storage/backup.js';
import { host } from './storage/host.js';
import { allLocalKeys, corruptKeys, forgetReads, hasClaudeStorage, metaGet, metaSet, storageAPI } from './storage/local.js';
import {
  checklistCache, clearProgressionMemo, compliance, dropPreviews, isDayLocked, loadActivities, loadCompliance,
  loadDateStatus, loadDayPlan, loadDaySubstitutions, loadEvents, loadLockedDays, loadOverload,
  loadProgressionStart, loadReadiness, loadSettings, loadTests, migrateWeekdayChecklists, overridesCache,
  planCache, resetDayCaches, RETAIN_DAYS, saveDayChecklist, saveDayOverrides, saveSettings,
  settings, setToday, todayDate, todayStr, unfreezeDay
} from './storage/state.js';
import { historyMode, recheckHistory, syncInit, syncLinked } from './storage/sync.js';
import { noteDeloads } from './engine/deload.js';
import { noteGoalSteps } from './engine/goals.js';
import { GAMES_AROUND, notePostWeeks } from './engine/season.js';
import { maybeAutoUnlockTier } from './engine/fitness-tests.js';
import { CHECK_IN_HISTORY_DAYS } from './engine/readiness.js';
import { SNAPSHOT_WINDOW } from './engine/scoring.js';
import { changeDay, snapshotRecentWeeks } from './engine/week.js';
import { renderAthlete } from './ui/athlete.js';
import { renderBank, renderFilterRow } from './ui/bank.js';
import { $, $$, choose, toast } from './ui/dom.js';
import { renderEvents } from './ui/events.js';
import { renderHowItWorks } from './ui/how-it-works.js';
import { drawIcons, icon } from './ui/icons.js';
import { activePanel, rerenderActive, showPanel, updateTabBadge } from './ui/panels.js';
import { loadReturnHistory } from './engine/time-away.js';
import { seasonCardWaiting } from './ui/season.js';
import { paintSyncState } from './ui/sync-card.js';
import { dayForm, renderDay } from './ui/today.js';
import {
  calMonthAnchor, dayViewDate, openDay, setCalMonthAnchor, setDayViewDate, setOpenDay, setOpenLoadSlotKey,
  setOpenSwapSlotKey, setWeekAnchor, weekAnchor
} from './ui/view.js';
import { renderDays, updateTodayJump } from './ui/week.js';

function paintTodayLabel(){ $('#hp-today-label').textContent = todayDate.toLocaleDateString(undefined,{weekday:'long', month:'short', day:'numeric'}); }
paintTodayLabel();
drawIcons(document.body);
async function loadCoreState(){
  await loadSettings();
  await loadEvents();
  await loadProgressionStart();
  await loadLockedDays();
  await loadDaySubstitutions();
  await loadCompliance();
  await loadOverload();
  await loadTests();
  await loadActivities();
  // Plans freeze from this day on; days scored before it keep their old score.
  if(!isDate(settings.plansSince)){ settings.plansSince = todayStr; await saveSettings(); }
  prunePlans();
  // Four weeks of check-ins, for the Athlete tab's chart and the scoring window.
  for(let i=0; i<=Math.max(SNAPSHOT_WINDOW, CHECK_IN_HISTORY_DAYS); i++) await loadReadiness(addDays(todayStr, -i));
  await loadReturnHistory();
  // The Athlete tab shows this week's season phase, which reads nearby games.
  const thisMonday = mondayOf(todayStr);
  for(let i = -GAMES_AROUND.before; i <= GAMES_AROUND.after; i++) await loadDateStatus(addDays(thisMonday, i));
}
// Frozen plans are kept as long as the rest of the history, then dropped.
function prunePlans(){
  if(hasClaudeStorage) return;
  const cutoff = addDays(todayStr, -RETAIN_DAYS);
  allLocalKeys().forEach(k=>{
    if(k.indexOf('plan:') === 0 && k.slice(5) < cutoff) storageAPI.remove(k);
  });
}
const STAGE_NEWS = {
  build: 'Build starts today. Harder jumps join the plan first, then faster sprints and sharper cuts, one at a time.',
  advanced: 'Advanced starts today. All-out sprints, reactive jumps and other harder work now join the plan.',
  'build-instead': 'You are now in Build, the new stage before Advanced. Skipping the landing check no longer opens Advanced. The Athlete tab shows the way back.'
};
async function scorePastDays(){
  // Practices stop deciding the season phase after this week. Another device may have set the date already.
  if(historyMode() === 'save' && !isDate(settings.seasonsSince)){ settings.seasonsSince = todayStr; await saveSettings(); }
  await notePostWeeks();
  await snapshotRecentWeeks();
  await noteDeloads();
  await noteGoalSteps();
  const started = await maybeAutoUnlockTier();
  if(started) toast(STAGE_NEWS[started], 'success', 9000);
  return started;
}
// Used after a restore or when another device's changes arrive.
async function reloadAllState(){
  forgetReads();
  resetDayCaches();
  clearProgressionMemo();
  await loadCoreState();
  await scorePastDays();
  renderFilterRow();
  renderBank();
  renderEvents();
  await rerenderActive();
}

// Used when the player's history has loaded, or the server has confirmed it, and
// nothing in it was new. Redraws only if a score changed or the season question was waiting, so a signal that comes
// and goes doesn't clear a weight you are typing.
async function scoreLoadedHistory(){
  const shown = JSON.stringify(compliance);
  await dropPreviews();
  if(await scorePastDays() || JSON.stringify(compliance) !== shown || (activePanel() === 'day' && dayViewDate === todayStr && seasonCardWaiting())) await rerenderActive();
}

// ---------- tabs ----------
const tabEls = $$('.hp-tab');
tabEls.forEach((tab, i)=>{
  // A new section starts at its top; on a phone the tabs sit at the bottom.
  const go = ()=>{
    if(activePanel() !== tab.dataset.panel){ try { window.scrollTo(0, 0); } catch(e){} }
    showPanel(tab.dataset.panel);
  };
  tab.onclick = go;
  // Arrow keys move along the tabs; Enter or Space opens one.
  tab.onkeydown = (e)=>{
    if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); go(); return; }
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if(!dir) return;
    e.preventDefault();
    const next = tabEls[(i + dir + tabEls.length) % tabEls.length];
    next.focus();
    next.click();
  };
});
$('#hp-sync-pill').onclick = async ()=>{
  await showPanel('athlete');
  const card = $('#hp-sync-card');
  if(card) card.scrollIntoView({behavior:'smooth', block:'start'});
};

$('#hp-reset-btn').onclick = async ()=>{
  if(!confirm('Reset the checklist and exercise swaps for the 7 days currently shown? Other weeks are unaffected.')) return;
  for(const dateStr of weekDates(weekAnchor)){
    checklistCache[dateStr] = new Set();
    overridesCache[dateStr] = {};
    await saveDayChecklist(dateStr);
    await saveDayOverrides(dateStr);
    // Today and later were frozen only because something was ticked; with the
    // ticks gone they can re-plan again. Finished days stay as they were.
    await loadDayPlan(dateStr);
    // One trained while it was locked, and unlocked since, still says 'locked'.
    if(dateStr >= todayStr && planCache[dateStr] && planCache[dateStr].why !== 'past' && !isDayLocked(dateStr)) await unfreezeDay(dateStr);
  }
  renderDays();
};

$('#hp-reset-games-btn').onclick = async ()=>{
  if(!confirm('Clear manual game/practice settings for the 7 days currently shown? Days you marked off stay off. Events and other weeks are unaffected.')) return;
  for(const dateStr of weekDates(weekAnchor)){
    await changeDay(dateStr, { level: 0 });
  }
  renderDays();
};

// The privacy page replaces the app on screen, and an unsaved check-in would go with it.
document.addEventListener('click', e=>{
  const link = e.target.closest && e.target.closest('a[href="privacy.html"]');
  if(link && dayForm.dirty && !confirm('Discard your unsaved check-in changes?')) e.preventDefault();
});

window.addEventListener('unhandledrejection', (e)=>{
  console.error(e.reason);
  toast('Something went wrong: ' + ((e.reason && e.reason.message) || e.reason), 'error');
});
window.addEventListener('error', (e)=>{
  if(e.message) toast('Something went wrong: ' + e.message, 'error');
});

function showFatal(e){
  const wrap = $('.hp-wrap');
  const box = document.createElement('div');
  box.className = 'banner caution';
  box.innerHTML = icon('alert-triangle') + '<span><b>The dashboard hit an error while loading.</b> ' + esc((e && e.message) || e) +
    '<br>Your saved data has not been deleted. Download a backup, then try reloading.' +
    '<div class="hp-btn-row" style="margin-top:10px"><button class="hp-btn" data-f="backup">Download backup</button>' +
    '<button class="hp-btn" data-f="reload">Reload</button></div></span>';
  wrap.insertBefore(box, wrap.firstChild);
  box.querySelector('[data-f="backup"]').onclick = exportBackup;
  box.querySelector('[data-f="reload"]').onclick = ()=> location.reload();
}

// A phone can keep the app open across midnight. Resumed the next morning it
// used to show yesterday as Today and score the new day's check-in against the
// old one. When the date has moved on, the app re-plans around the new day in
// place. It does not reload: with no connection a reload can lose the page.
// Views that were following today move with it; a date you navigated to, or a
// check-in with unsaved edits, stays where it is.
async function rollOverToNewDay(){
  const prev = todayStr;
  setToday(new Date());
  paintTodayLabel();
  if(dayViewDate === prev && !dayForm.dirty){ setDayViewDate(todayStr); setOpenSwapSlotKey(null); setOpenLoadSlotKey(null); }
  if(weekAnchor === mondayOf(prev)) setWeekAnchor(mondayOf(todayStr));
  if(openDay === prev) setOpenDay(todayStr);
  if(calMonthAnchor === prev.slice(0,7) + '-01') setCalMonthAnchor(todayStr.slice(0,7) + '-01');
  clearProgressionMemo();
  for(let i=0; i<=Math.max(SNAPSHOT_WINDOW, CHECK_IN_HISTORY_DAYS); i++) await loadReadiness(addDays(todayStr, -i));
  // Overnight another device may have logged more, so ask the server again first.
  recheckHistory();
  await scorePastDays();
  renderEvents();
  await rerenderActive();
  updateTodayJump();
}
function checkDateRollover(){
  if(document.visibilityState === 'hidden' || toISODate(new Date()) === todayStr) return;
  rollOverToNewDay().catch(e=>{ console.error(e); toast('Could not move to the new day. Reopen the app.', 'error'); });
}
document.addEventListener('visibilitychange', checkDateRollover);
window.addEventListener('pageshow', checkDateRollover);
setInterval(checkDateRollover, 60000);

// ---------- install as an app ----------
// A service worker (sw.js) keeps a copy of the app on the device, so the
// home-screen icon opens it with no connection. Browsers only allow one on
// https addresses and localhost. On localhost it is opt-in with ?sw=1, so
// editing a file is never hidden behind an old saved copy.
const OFFLINE_CAPABLE = 'serviceWorker' in navigator && (location.protocol === 'https:' ||
  (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]sw=1\b/.test(location.search)));
const RUNNING_AS_APP = !!(navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));
// A new version is saved next to the running one and waits. Tapping the message
// switches to it and reloads; otherwise it takes over once the app is closed.
function offerUpdate(reg){
  toast('A new version of the app is ready. Tap here to load it.', 'info', 20000, ()=>{
    const next = reg.waiting;
    if(!next){ location.reload(); return; }
    next.addEventListener('statechange', ()=>{ if(next.state === 'activated') location.reload(); });
    next.postMessage('activate');
  });
}
async function setUpOfflineCopy(){
  const reg = await navigator.serviceWorker.register('sw.js');
  const watch = worker=>{
    if(!worker) return;
    // With no active version yet this is the first copy, not an update.
    const check = ()=>{ if(worker.state === 'installed' && reg.active) offerUpdate(reg); };
    worker.addEventListener('statechange', check);
    check();
  };
  watch(reg.waiting);
  watch(reg.installing);
  reg.addEventListener('updatefound', ()=> watch(reg.installing));
  // A phone can keep the app open for days, so look for updates on return too.
  document.addEventListener('visibilitychange', ()=>{
    if(document.visibilityState === 'visible') reg.update().catch(()=>{});
  });
  // Ready means every file is saved. Said once, so the player knows it is safe to lose signal.
  await navigator.serviceWorker.ready;
  if(!metaGet('offlineReady', false)){
    metaSet('offlineReady', true);
    toast('Saved for offline use. The app now opens with no signal.', 'success', 8000);
  }
}
if(OFFLINE_CAPABLE){
  window.addEventListener('load', ()=>{
    setUpOfflineCopy().catch(e=> console.warn('Offline copy not set up:', e));
  });
}
// Installed, ask the browser to keep saved data under storage pressure rather
// than clear it. Only then: some browsers would otherwise show a prompt.
function requestPersistentStorage(){
  try {
    if(RUNNING_AS_APP && navigator.storage && navigator.storage.persist){
      navigator.storage.persisted().then(p=> p || navigator.storage.persist()).catch(()=>{});
    }
  } catch(e){}
}
// Without cloud sync the training log exists only on this device. Once a week
// has passed without a backup, a reminder at most every few days; never while
// signed in.
function maybeRemindBackup(){
  if(hasClaudeStorage || syncLinked()) return;
  if(Object.keys(compliance).length < 7) return;
  const now = Date.now(), DAY = 86400000;
  const last = Number(metaGet('lastBackupAt', 0)) || 0;
  if(now - last < 7 * DAY) return;
  if(now - (Number(metaGet('backupNagAt', 0)) || 0) < 3 * DAY) return;
  metaSet('backupNagAt', now);
  const days = last ? Math.floor((now - last) / DAY) : 0;
  toast('Your training log is saved only on this device' + (days ? ' and was last backed up ' + days + ' days ago' : ' and has not been backed up yet') +
    '. Tap here to open Data & Sync.', 'warn', 12000, async ()=>{
      await showPanel('athlete');
      const card = $('#hp-sync-card');
      if(card) card.scrollIntoView({behavior:'smooth', block:'start'});
    });
}

Object.assign(host, { toast, choose, paintSync: paintSyncState, reloadAll: reloadAllState, historyLoaded: scoreLoadedHistory });

(async function init(){
  let deleted = '';
  try {
    deleted = await finishCleanUp();
    await loadCoreState();
    await migrateWeekdayChecklists();
    await scorePastDays();
    await renderDay();
    renderFilterRow();
    renderBank();
    renderHowItWorks();
    renderEvents();
    renderAthlete();
    updateTabBadge();
    if(deleted) toast(deleted, 'success', 12000);
    if(corruptKeys.length){
      toast('Some saved data could not be read and was reset (' + corruptKeys.slice(0,4).join(', ') +
        (corruptKeys.length > 4 ? '…' : '') + '). A copy of the unreadable data was kept on this device.', 'warn', 10000);
    }
  } catch(e){
    console.error(e);
    showFatal(e);
    return;
  }
  syncInit();
  requestPersistentStorage();
  maybeRemindBackup();
})();
