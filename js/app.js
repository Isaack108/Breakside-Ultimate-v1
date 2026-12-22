// The Breakside app: everything outside the page's markup and styles.
import { addDays, esc, isDate, mondayOf, parseISODate, toISODate, weekDates } from './util.js';
import { exportBackup } from './storage/backup.js';
import { host } from './storage/host.js';
import { allLocalKeys, corruptKeys, hasClaudeStorage, metaGet, metaSet } from './storage/local.js';
import {
  activities, checklistCache, clearProgressionMemo, compliance, dateStatusCache, loadActivities,
  loadCompliance, loadDateStatus, loadDayPlan, loadDaySubstitutions, loadEvents, loadLockedDays, loadOverload,
  loadProgressionStart, loadReadiness, loadSettings, loadTests, migrateWeekdayChecklists, overridesCache,
  planCache, readinessCache, resetDayCaches, RETAIN_DAYS, saveActivities, saveDateStatus, saveDayChecklist,
  saveDayOverrides, saveSettings, setActivities, settings, setToday, todayDate, todayStr, unfreezeDay
} from './storage/state.js';
import { syncConfig, syncInit } from './storage/sync.js';
import { SEASON_GAME_WINDOW } from './engine/calendar.js';
import { RHR_BASELINE_DAYS } from './engine/readiness.js';
import { maybeAutoUnlockTier, SNAPSHOT_WINDOW } from './engine/scoring.js';
import { snapshotRecentWeeks } from './engine/week.js';
import { renderAthlete } from './ui/athlete.js';
import { renderBank, renderFilterRow } from './ui/bank.js';
import { renderCalendar } from './ui/calendar.js';
import { $, $$, choose, toast } from './ui/dom.js';
import { renderEvents } from './ui/events.js';
import { renderHowItWorks } from './ui/how-it-works.js';
import { paintSyncState } from './ui/sync-card.js';
import { dayForm, renderDay } from './ui/today.js';
import {
  calMonthAnchor, dayViewDate, openDay, setCalMonthAnchor, setDayViewDate, setOpenDay, setOpenLoadSlotKey,
  setOpenSwapSlotKey, setWeekAnchor, weekAnchor
} from './ui/view.js';
import { renderDays, scrollToToday, updateTodayJump } from './ui/week.js';

function paintTodayLabel(){ $('#hp-today-label').textContent = todayDate.toLocaleDateString(undefined,{weekday:'long', month:'short', day:'numeric'}); }
paintTodayLabel();
let didInitialTodayScroll = false;

// ---------- Strava ----------
// Strava OAuth needs a client secret for the code->token exchange, which cannot
// live in a client-side file. Three paths are supported, in order of how much
// infrastructure they need:
//   1. Paste an access token (no backend, expires in ~6 hours)
//   2. Point at your own token-exchange proxy (see strava-proxy-worker.js)
//   3. Log activities by hand
// Note: network calls are blocked in sandboxed artifact frames. Strava sync
// works when this file is opened directly in a browser or self-hosted.
const STRAVA_API = 'https://www.strava.com/api/v3';
function stravaTokenFresh(){
  return !!settings.stravaToken && (!settings.stravaTokenExp || settings.stravaTokenExp * 1000 > Date.now() + 60000);
}
export function stravaCanRefresh(){ return !!settings.stravaRefresh && !!settings.stravaProxy; }
export function stravaConnected(){ return stravaTokenFresh() || stravaCanRefresh(); }
// The proxy hands back a refresh token alongside the ~6h access token; using
// it is what makes the proxy connection durable instead of expiring daily.
async function ensureStravaToken(force){
  if(!force && stravaTokenFresh()) return true;
  if(!stravaCanRefresh()) return false;
  const base = settings.stravaProxy.replace(/\/+$/,'');
  // Sent in a POST body so the refresh token stays out of URLs and server logs.
  // Plain text skips the CORS preflight; a proxy deployed before POST support
  // answers 400 (or fails), and the older GET form is used instead.
  let res = null;
  try {
    res = await fetch(base + '/refresh', { method:'POST', headers:{ 'Content-Type':'text/plain' },
      body: JSON.stringify({ refresh_token: settings.stravaRefresh }) });
  } catch(e){ res = null; }
  if(!res || res.status === 400 || res.status === 404 || res.status === 405){
    res = await fetch(base + '/refresh?refresh_token=' + encodeURIComponent(settings.stravaRefresh));
  }
  if(!res.ok) return false;
  const j = await res.json();
  if(!j || !j.access_token) return false;
  settings.stravaToken = j.access_token;
  settings.stravaTokenExp = Number(j.expires_at) || 0;
  if(j.refresh_token) settings.stravaRefresh = j.refresh_token;
  await saveSettings();
  return true;
}
export function stravaAuthUrl(){
  if(!settings.stravaClientId || !settings.stravaProxy) return null;
  const redirect = settings.stravaProxy.replace(/\/+$/,'') + '/callback';
  return 'https://www.strava.com/oauth/authorize?client_id=' + encodeURIComponent(settings.stravaClientId) +
    '&response_type=code&redirect_uri=' + encodeURIComponent(redirect) +
    '&approval_prompt=auto&scope=activity:read_all&state=' + encodeURIComponent(location.href.split('#')[0]);
}
async function captureStravaRedirect(){
  const h = location.hash || '';
  if(h.indexOf('strava_token=') < 0) return false;
  const params = new URLSearchParams(h.replace(/^#/,''));
  const token = params.get('strava_token');
  if(!token) return false;
  settings.stravaToken = token;
  settings.stravaTokenExp = Number(params.get('expires_at') || 0);
  settings.stravaRefresh = params.get('refresh_token') || settings.stravaRefresh || '';
  await saveSettings();
  try { history.replaceState(null, '', location.pathname + location.search); }
  catch(e){
    try { location.hash = ''; } catch(_){}
    toast('Strava connected, but the token could not be cleared from the address bar — avoid sharing this URL.', 'warn', 8000);
    return true;
  }
  toast('Strava connected.', 'success');
  return true;
}
export async function stravaSync(statusEl, opts){
  const silent = !!(opts && opts.silent);
  const say = m => { if(statusEl) statusEl.textContent = m; };
  if(!stravaConnected()){ say('Not connected — paste an access token or configure a proxy first.'); return; }
  const afterDate = settings.stravaLastSync ? addDays(settings.stravaLastSync, -2) : addDays(todayStr, -30);
  const afterEpoch = Math.floor(parseISODate(afterDate).getTime() / 1000);
  say('Syncing…');
  try {
    if(!(await ensureStravaToken())){ say('Could not refresh the Strava token — reconnect via the proxy or paste a fresh token.'); return; }
    const call = ()=> fetch(STRAVA_API + '/athlete/activities?per_page=100&after=' + afterEpoch, {
      headers: { Authorization: 'Bearer ' + settings.stravaToken }
    });
    let res = await call();
    if(res.status === 401 && stravaCanRefresh() && await ensureStravaToken(true)) res = await call();
    if(res.status === 401){ say('Strava rejected the token (401) — it has probably expired. Paste a fresh one or reconnect via the proxy.'); return; }
    if(!res.ok){ say('Strava returned ' + res.status + '.'); return; }
    const list = await res.json();
    let added = 0;
    list.forEach(a=>{
      const id = 'st_' + a.id;
      if(activities.some(x=>x.id === id)) return;
      activities.push({
        id, date: String(a.start_date_local || '').slice(0,10),
        type: a.sport_type || a.type || 'Activity',
        min: a.moving_time ? Math.round(a.moving_time/60) : null,
        hr: a.average_heartrate ? Math.round(a.average_heartrate) : null,
        kcal: a.calories != null ? Math.round(a.calories) : null,
        suffer: a.suffer_score != null ? Math.round(a.suffer_score) : null,
        source: 'strava', name: a.name || ''
      });
      added++;
    });
    activities.sort((x,y)=> x.date.localeCompare(y.date));
    if(activities.length > 250) setActivities(activities.slice(-250));
    settings.stravaLastSync = todayStr;
    await saveActivities();
    await saveSettings();
    say('Synced ' + added + ' new activit' + (added===1?'y':'ies') + '.');
    if(silent && added) toast('Strava: ' + added + ' new activit' + (added===1?'y':'ies') + ' synced.', 'success');
    await rerenderActive();
  } catch(e){
    say('Request blocked or failed: ' + e.message + '. Sandboxed artifact frames block outbound network calls — open this file directly in a browser to sync.');
  }
}

// ---------- panel switching & whole-app refresh ----------
function activePanel(){ const t = $('.hp-tab.active'); return t ? t.dataset.panel : 'day'; }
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
export async function rerenderActive(){
  const p = activePanel();
  if(p === 'day') await renderDay();
  else if(p === 'week') await renderDays();
  else if(p === 'calendar') await renderCalendar();
  else if(p === 'athlete') renderAthlete();
  updateTabBadge();
}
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
  // Readiness for the last two weeks, so the Athlete summary and the
  // compliance snapshot window both have their data.
  for(let i=0; i<=Math.max(SNAPSHOT_WINDOW, RHR_BASELINE_DAYS); i++) await loadReadiness(addDays(todayStr, -i));
  // The Athlete tab shows this week's season phase, which reads nearby games.
  const thisMonday = mondayOf(todayStr);
  for(let i = -SEASON_GAME_WINDOW.before; i <= SEASON_GAME_WINDOW.after; i++) await loadDateStatus(addDays(thisMonday, i));
}
// Used after a restore or when another device's changes arrive.
// Frozen plans are kept as long as the rest of the history, then dropped.
function prunePlans(){
  if(hasClaudeStorage) return;
  const cutoff = addDays(todayStr, -RETAIN_DAYS);
  allLocalKeys().forEach(k=>{
    if(k.indexOf('plan:') === 0 && k.slice(5) < cutoff){ try { localStorage.removeItem('husky_' + k); } catch(e){} }
  });
}
async function reloadAllState(){
  resetDayCaches();
  clearProgressionMemo();
  await loadCoreState();
  renderFilterRow();
  renderBank();
  renderEvents();
  await rerenderActive();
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
    if(dateStr >= todayStr && planCache[dateStr] && planCache[dateStr].why === 'started') await unfreezeDay(dateStr);
  }
  renderDays();
};

$('#hp-reset-games-btn').onclick = async ()=>{
  if(!confirm('Clear manual game/practice settings for the 7 days currently shown? Days you marked off stay off. Events and other weeks are unaffected.')) return;
  for(const dateStr of weekDates(weekAnchor)){
    await saveDateStatus(dateStr, {level:0, off: !!(dateStatusCache[dateStr] && dateStatusCache[dateStr].off)});
  }
  renderDays();
};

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
  box.className = 'hp-warning-banner';
  box.innerHTML = '<b>The dashboard hit an error while loading.</b> ' + esc((e && e.message) || e) +
    '<br>Your saved data has not been deleted. Download a backup, then try reloading.' +
    '<div class="hp-btn-row" style="margin-top:10px"><button class="hp-btn" data-f="backup">Download backup</button>' +
    '<button class="hp-btn" data-f="reload">Reload</button></div>';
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
  for(let i=0; i<=Math.max(SNAPSHOT_WINDOW, RHR_BASELINE_DAYS); i++) await loadReadiness(addDays(todayStr, -i));
  await snapshotRecentWeeks();
  renderEvents();
  await rerenderActive();
  updateTodayJump();
  if(stravaCanRefresh() && settings.stravaLastSync !== todayStr) stravaSync(null, {silent:true});
}
function checkDateRollover(){
  if(document.visibilityState === 'hidden' || toISODate(new Date()) === todayStr) return;
  rollOverToNewDay().catch(e=>{ console.error(e); toast('Could not move to the new day. Reopen the app.', 'error'); });
}
document.addEventListener('visibilitychange', checkDateRollover);
window.addEventListener('pageshow', checkDateRollover);
setInterval(checkDateRollover, 60000);

// ---------- install as an app ----------
// Served over HTTPS, a service worker (sw.js) keeps a copy of the app on the
// device, so the home-screen icon opens it with no connection like an
// installed app. Plain http on the home network cannot have one (browsers only
// allow it on secure addresses); there the page works as it always has. On
// localhost it is opt-in with ?sw=1, so editing the file is never hidden
// behind an old saved copy.
const OFFLINE_CAPABLE = 'serviceWorker' in navigator && (location.protocol === 'https:' ||
  (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]sw=1\b/.test(location.search)));
const RUNNING_AS_APP = !!(navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));
if('serviceWorker' in navigator){
  // Listening from the start, before the page finishes loading, so an update
  // notice sent while it loads is not missed.
  navigator.serviceWorker.addEventListener('message', e=>{
    if(e.data && e.data.type === 'husky-updated') toast('A new version of the app is ready. Tap here to load it.', 'info', 20000, ()=> location.reload());
  });
}
if(OFFLINE_CAPABLE){
  window.addEventListener('load', ()=>{
    navigator.serviceWorker.register('sw.js').catch(e=> console.warn('Offline copy not set up:', e));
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
// sync is set up.
function maybeRemindBackup(){
  if(hasClaudeStorage || syncConfig()) return;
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

Object.assign(host, { toast, choose, paintSync: paintSyncState, reloadAll: reloadAllState });

(async function init(){
  try {
    await loadCoreState();
    await captureStravaRedirect();
    await migrateWeekdayChecklists();
    await snapshotRecentWeeks();
    await maybeAutoUnlockTier();
    await renderDay();
    renderFilterRow();
    renderBank();
    renderHowItWorks();
    renderEvents();
    renderAthlete();
    updateTabBadge();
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
  // The proxy path refreshes itself, so a once-a-day background sync keeps
  // "did I actually train?" evidence current without a button press.
  if(stravaCanRefresh() && settings.stravaLastSync !== todayStr) stravaSync(null, {silent:true});
})();
