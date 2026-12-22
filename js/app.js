// The Breakside app: everything outside the page's markup and styles.
import { GAME_LEVELS } from './data.js';
import { addDays, esc, isDate, mondayOf, parseISODate, toISODate, weekDates } from './util.js';
import { downloadJson, exportBackup, importBackup } from './storage/backup.js';
import { host } from './storage/host.js';
import { allLocalKeys, corruptKeys, hasClaudeStorage, LOCAL_ONLY_PREFIX, metaGet, metaSet } from './storage/local.js';
import {
  activities, checklistCache, clearProgressionMemo, compliance, dateStatusCache, loadActivities,
  loadCompliance, loadDateStatus, loadDayPlan, loadDaySubstitutions, loadEvents, loadLockedDays, loadOverload,
  loadProgressionStart, loadReadiness, loadSettings, loadTests, migrateWeekdayChecklists, overridesCache,
  planCache, readinessCache, resetDayCaches, RETAIN_DAYS, saveActivities, saveDateStatus, saveDayChecklist,
  saveDayOverrides, saveSettings, setActivities, settings, setToday, todayDate, todayStr, unfreezeDay
} from './storage/state.js';
import {
  FIREBASE_CONFIG, parseFirebaseConfig, scheduleFlush, Sync, syncConfig, syncFail, syncInit, syncListen,
  syncSignIn, syncSignOut
} from './storage/sync.js';
import { SEASON_GAME_WINDOW } from './engine/calendar.js';
import { RHR_BASELINE_DAYS } from './engine/readiness.js';
import { maybeAutoUnlockTier, SNAPSHOT_WINDOW } from './engine/scoring.js';
import { snapshotRecentWeeks } from './engine/week.js';
import { renderAthlete } from './ui/athlete.js';
import { renderBank, renderFilterRow } from './ui/bank.js';
import { renderCalendar } from './ui/calendar.js';
import { $, $$, choose, toast } from './ui/dom.js';
import { renderEvents } from './ui/events.js';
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

// ---------- render: data, backup & sync card ----------
// Shows the sync state in the header pill, the note under it and the Data & Sync card.
function paintSyncState(){
  const state = Sync.state;
  const pill = $('#hp-sync-pill');
  const map = {
    off: null,
    unconfigured: ['☁ Sync off', ''],
    'signed-out': ['☁ Sign in to sync', 'warn'],
    connecting: ['☁ Connecting…', ''],
    syncing: ['☁ Syncing…', ''],
    synced: ['☁ Synced', 'ok'],
    offline: ['☁ Offline', 'warn'],
    error: ['☁ Sync error', 'err']
  };
  const m = map[state];
  pill.style.display = m ? '' : 'none';
  if(m){ pill.textContent = m[0]; pill.className = 'hp-sync-pill ' + m[1]; pill.title = Sync.detail; }
  $('#hp-mode-note').textContent = hasClaudeStorage ? '' :
    state === 'unconfigured' ? 'Saved in this browser only — set up cloud sync in Athlete → Data & Sync to use several devices.' :
    state === 'signed-out' ? 'Saved in this browser only until you sign in (Athlete → Data & Sync).' :
    state === 'offline' ? 'Offline — changes are saved on this device and upload when you reconnect.' :
    state === 'error' ? 'Cloud sync problem: ' + Sync.detail + '. Your data is still saved on this device.' : '';
  renderSyncCard();
}
export function renderSyncCard(){
  const el = $('#hp-sync-card-body');
  if(!el) return;
  if(hasClaudeStorage){
    el.innerHTML = '<p>Running inside a sandboxed frame. Cloud sync and file backup work when the app is opened in a normal browser.</p>';
    return;
  }
  const s = Sync.state;
  const statusText = {
    unconfigured: 'Not set up yet — this device only.',
    'signed-out': 'Ready — sign in on this device to start syncing.',
    connecting: 'Connecting…',
    syncing: 'Syncing…',
    synced: 'Synced' + (Sync.user && Sync.user.email ? ' as ' + esc(Sync.user.email) : '') + '.',
    offline: 'Offline — changes are saved here and upload when you reconnect.',
    error: 'Problem: ' + esc(Sync.detail)
  }[s] || '';
  const localCfg = metaGet('firebaseConfig', null);
  const showCfg = !FIREBASE_CONFIG && (s === 'unconfigured' || (s === 'error' && !Sync.user));
  // Guarded like every other storage read: with storage blocked (iOS "Block
  // All Cookies", for one) this line used to throw and take the app down.
  let hasStash = false;
  try { hasStash = !!localStorage.getItem(LOCAL_ONLY_PREFIX + 'backup_pre-sync') || !!localStorage.getItem(LOCAL_ONLY_PREFIX + 'backup_pre-import'); } catch(e){}
  el.innerHTML =
    '<p>Sign in with the same Google account on each device and every check-off, check-in and setting follows you. Each device keeps a full working copy, so the app still works offline and catches up when it reconnects.</p>' +
    '<div class="hp-sub" style="margin-top:0">Status: <b style="color:var(--ink)">' + statusText + '</b></div>' +
    '<div class="hp-btn-row">' +
      (!Sync.user && (s === 'signed-out' || (s === 'error' && Sync.auth)) ? '<button class="hp-btn primary" id="hp-sync-signin">Sign in with Google</button>' : '') +
      (Sync.user ? '<button class="hp-btn" id="hp-sync-now">Sync now</button><button class="hp-btn danger" id="hp-sync-signout">Sign out</button>' : '') +
    '</div>' +
    (showCfg
      ? '<div class="hp-field" style="margin-top:14px"><label>Firebase web config (one-time, from the Firebase console)</label>' +
          '<textarea class="hp-textarea" id="hp-fb-config" placeholder="const firebaseConfig = { apiKey: &quot;…&quot;, authDomain: &quot;…&quot;, projectId: &quot;…&quot;, appId: &quot;…&quot; };">' +
          esc(localCfg ? JSON.stringify(localCfg, null, 1) : '') + '</textarea></div>' +
        '<div class="hp-btn-row"><button class="hp-btn" id="hp-fb-save">Save config &amp; connect</button>' +
          (localCfg ? '<button class="hp-btn danger" id="hp-fb-clear">Remove config</button>' : '') + '</div>' +
        '<div class="hp-sub">Setup steps are in the README under “Cloud sync”. These values identify your Firebase project; they are not passwords.</div>'
      : '') +
    '<div style="border-top:1px solid var(--line); margin-top:16px; padding-top:14px;">' +
      '<h3 style="font-size:14px">Backup</h3>' +
      '<p>Download everything as one file, or restore from one. The file includes your Strava token, so keep it private.</p>' +
      '<div class="hp-btn-row">' +
        '<button class="hp-btn" id="hp-export">Download backup</button>' +
        '<button class="hp-btn" id="hp-import-btn">Restore from file</button>' +
        (hasStash ? '<button class="hp-btn" id="hp-stash-dl">Download pre-sync copy</button>' : '') +
        '<input type="file" id="hp-import-file" accept="application/json,.json" style="display:none">' +
      '</div>' +
    '</div>';

  const on = (id, fn)=>{ const b = $('#' + id, el); if(b) b.onclick = fn; };
  on('hp-sync-signin', ()=> syncSignIn());
  on('hp-sync-now', ()=>{ scheduleFlush(0); syncListen(); toast('Syncing…'); });
  on('hp-sync-signout', ()=> syncSignOut().catch(syncFail));
  on('hp-fb-save', ()=>{
    const cfg = parseFirebaseConfig($('#hp-fb-config', el).value);
    if(!cfg){ toast('Could not find apiKey, authDomain, projectId and appId in that text.', 'error'); return; }
    metaSet('firebaseConfig', cfg);
    toast('Saved — reloading to connect…', 'success');
    setTimeout(()=> location.reload(), 700);
  });
  on('hp-fb-clear', ()=>{
    if(!confirm('Remove the Firebase config from this device? Your data stays here.')) return;
    try { localStorage.removeItem(LOCAL_ONLY_PREFIX + 'firebaseConfig'); } catch(e){}
    location.reload();
  });
  on('hp-export', exportBackup);
  on('hp-import-btn', ()=> $('#hp-import-file', el).click());
  const fileInput = $('#hp-import-file', el);
  if(fileInput) fileInput.onchange = ()=>{ const f = fileInput.files && fileInput.files[0]; if(f) importBackup(f); fileInput.value = ''; };
  on('hp-stash-dl', ()=>{
    try {
      const raw = localStorage.getItem(LOCAL_ONLY_PREFIX + 'backup_pre-sync') || localStorage.getItem(LOCAL_ONLY_PREFIX + 'backup_pre-import');
      const b = JSON.parse(raw); downloadJson({ app:'husky-pipeline', version:1, exportedAt:b.savedAt, keys:b.keys }, 'breakside-pre-sync-copy.json'); }
    catch(e){ toast('That saved copy could not be read.', 'error'); }
  });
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

// ---------- render: how it works ----------
function renderHowItWorks(){
  const el = $('#panel-frameworks');
  el.innerHTML = `
    <div class="hp-ref-card">
      <h3>Today, Sync &amp; Backup</h3>
      <p><b style="color:var(--ink)">Today</b> is the one-day version of the week. The workout comes first, numbered in the order to do it, with an estimate of how long it takes; the morning check-in sits below it and opens with <i>Log check-in</i>. Tap an exercise for how to do it, a rest timer and swaps. After training, set <i>Session effort</i> at the bottom of the workout. Prev / Next or the date picker reach any day — past days show what was prescribed and what you checked off, future days show the current plan. A red dot on the tab means today's check-in is not logged yet.</p>
      <p>Check-offs are saved against the real date, so ticking Monday this week no longer marks every Monday. <b style="color:var(--ink)">Cloud sync</b> (Athlete → Data, Backup &amp; Sync) mirrors everything to your Google account so it follows you between phone and laptop; each device keeps a working copy for offline use. <b style="color:var(--ink)">Download backup</b> saves one file you can restore from at any time.</p>
    </div>
    <div class="hp-ref-card">
      <h3>The Five Pillars</h3>
      <p><b style="color:var(--orange)">Orange — Strength &amp; Power.</b> Lifts, unilateral work, rotational power. Runs on a 4-week RPE wave.</p>
      <p><b style="color:var(--skill)">Skill — Throwing, Footwork &amp; Contested Disc.</b> The pillar that makes you a better <i>ultimate player</i> rather than a more athletic generic team-sport athlete. Throwing power and mechanics, cut-timing and fake-and-go footwork (disc-reading and timing, distinct from Red's raw change-of-direction), and layout/sky/box-out work. Low CNS cost, so it fits on days strength and speed cannot.</p>
      <p><b style="color:var(--blue)">Blue — Aerobic &amp; Anaerobic Capacity.</b> RSA, shuttles, tempo, aerobic base. Each session follows a plan for the season phase: off-season builds the aerobic base with tempo and game-specific work, pre-season adds repeat sprints and shuttles, in-season keeps short tempo and repeat-sprint work. The day after a hard practice gets easy Zone 2 instead, and a day that also has sprints or a lift gets a short tempo finish. At most two categories per session, because these energy systems compete.</p>
      <p><b style="color:var(--red)">Red — Max CNS / Plyo / Speed.</b> Acceleration over 10–20 m first (most cuts in ultimate are short), then top-end speed, reactive plyos, deceleration and COD. Always concentrated into one day.</p>
      <p><b style="color:var(--green)">Green — Recovery &amp; Mobility.</b> Every training day starts with a warm-up: a field warm-up before sprints, conditioning or throwing, a shorter gym warm-up before a lift. Then joint mobility, tissue work and downshift work, plus prehab placed by the week: a Nordic + Copenhagen block twice a week (once in-season) and an ankle &amp; calf block twice a week.</p>
    </div>
    <div class="hp-ref-card">
      <h3>How the Week Is Built</h3>
      <p>Put games and practices on any day; everything else is planned around them. The app scores every combination of a rest day, a sprint day and one or two lifting days and keeps the best:</p>
      <ul style="margin:8px 0; padding-left:20px; color:var(--ink-dim); font-size:12.5px; line-height:1.6;">
        <li><b style="color:var(--ink)">One rest day a week</b>, with no training. A day you marked off counts. Set a preferred rest day in the Athlete tab; a game on it always wins and the rest day moves.</li>
        <li><b style="color:var(--ink)">A minimum dose:</b> at least two lifts a week while building (one in-season) and one speed session, even in a crowded week. One heavy session a week is enough to hold strength; none for a season is not.</li>
        <li><b style="color:var(--ink)">Distance from hard sessions:</b> lifts go as far from games and hard practices as the week allows. The day after one beats the day before, and a short lift after practice on the same day is the last resort.</li>
        <li><b style="color:var(--ink)">Spacing:</b> no lifting the day before sprints, no back-to-back lifts, no lift / sprint / lift runs where avoidable. When days are scarce, sprints and a short lift share one day, sprints first.</li>
        <li><b style="color:var(--ink)">One session per day:</b> on a lift or speed day, extra throwing or conditioning is a single block, and a prehab block only goes where there is room. Volume that does not fit is trimmed rather than crammed.</li>
      </ul>
      <p>Prehab follows the same logic. Nordics and Copenhagens never land on the rest day, a game or practice day, the day before one, or within two days of a tournament: the soreness they cause is the wrong thing to carry into a hard session.</p>
      <p><b style="color:var(--ink)">A regular schedule is entered once.</b> Set one week's practices and games, then open <i>Set This Week's Games</i> and copy it to the next 4 or 8 weeks. <i>Add</i> keeps one-off games already entered; <i>Replace</i> clears them for when the regular schedule itself changed. Days you marked off stay off, tournaments are untouched, and any single day can still be changed: nothing is tied to a weekday.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Readiness Check-In (Garmin Forerunner 55)</h3>
      <p>The check-in asks only for what a Forerunner 55 records: <b style="color:var(--ink)">Body Battery at wake-up</b>, sleep hours, resting heart rate, yesterday's average stress, and optionally recovery time left and calories — plus soreness and a note. The Forerunner 55 has no Sleep Score, HRV Status or Training Readiness, so nothing depends on them. Check in on the Today tab, or with the ○ / ✓ button on any day in This Week. Session effort is separate: you set it after training, at the bottom of the workout.</p>
      <p><b style="color:var(--ink)">Body Battery is the primary signal when logged</b> — it is the watch's own composite of heart rate, stress, sleep and activity. Log the wake-up number: it drains all day, so an afternoon reading would trim a day that started fully charged. Sleep hours and soreness are the fallback on days without one.</p>
      <p><b style="color:var(--ink)">A day with no check-in trains at 100% of prescription.</b> That matters more than it sounds: an earlier version defaulted every unlogged day to a sleep/soreness pair that scored into the "moderate" band, which silently cut every un-logged day to 67% of target with no indication anywhere in the UI. No data is not bad data.</p>
      <table class="hp-ref-table">
        <tr><td>Body Battery 65+</td><td class="d">Full session (100%)</td></tr>
        <tr><td>45–64</td><td class="d">Trimmed (85%)</td></tr>
        <tr><td>30–44</td><td class="d">Moderate (67%)</td></tr>
        <tr><td>Under 30</td><td class="d">Touch (40%)</td></tr>
        <tr><td>No Body Battery</td><td class="d">Falls back to sleep hours minus half your soreness score</td></tr>
        <tr><td>"Off today"</td><td class="d">Caps the day at 67% regardless of the numbers</td></tr>
        <tr><td>Under 6h sleep</td><td class="d">Caps at 85% even if Body Battery recharged</td></tr>
        <tr><td>Resting HR 5+ bpm high</td><td class="d">Caps at 85% — measured against the median of your last four weeks (needs 5+ logged mornings)</td></tr>
        <tr><td>Stress, recovery time</td><td class="d">Shown as notes only; Body Battery already accounts for them</td></tr>
      </table>
      <p>What a lower score changes: at 85%, one set fewer on the bigger exercises and lifts at the low end of the week's RPE range. At 67%, fewer sets, lifts capped at RPE 7, and one block less of speed, conditioning and skill. At 40%, a short session with a touch of each quality and lifts capped at RPE 6. Each exercise shows its trimmed sets next to the original, so you can see exactly what changed.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Strength Progression (4-Week Wave)</h3>
      <p>Orange sessions run a 4-week cycle: weeks 1–3 step up in RPE, week 4 deloads. <b style="color:var(--ink)">Week 4 cuts prescribed volume too</b> — Orange down 40%, Red down 30% — not just the RPE label. A deload that keeps the same number of session-blocks and only relabels the target intensity is not a deload.</p>
      <p><b style="color:var(--ink)">The clock pauses when you are not training normally.</b> Taper, event and recovery windows do not advance the wave, and neither does a finished week whose lifts mostly did not happen (under half the lift exercises ticked). Rest days never pause it. Otherwise the strength cycle and the competitive calendar drift out of phase over a season, and you arrive at a tournament in what the app thinks is week 3.</p>
      <p><b style="color:var(--ink)">The same lifts stay in place for the whole wave</b>, so week 1 and week 3 loads are comparable and the RPE steps mean something; the rotation moves on when the next wave starts. Log what you actually lift with the ▤ button on any Orange row. The Athlete tab tracks your best estimated 1RM per lift, so the wave can be checked against real numbers rather than trusted because it is displayed.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Season Phase</h3>
      <p>Set off-season / pre-season / in-season in the Athlete tab, or leave it on Auto. Auto works week by week: in-season when a tournament or tryout is within four weeks, or the week has three or more Medium-or-harder games (five or more across the surrounding three weeks — a once-a-week league game alone does not cut your strength block), pre-season when an event is 4–10 weeks out, otherwise off-season. Off-season raises the strength and skill ceiling; in-season drops strength <i>volume</i> to about two-thirds while holding the RPE target, which is standard team-sport periodization — general prep heavy in the off-season, specific prep and maintenance in-season, with the games themselves carrying the load.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Missed Sessions</h3>
      <p>A prescribed day that is still entirely unchecked after end-of-day — and was never explicitly marked off — is logged as a missed session. Games and practices rated Medium or harder count as <i>played</i> on their own, so the optional recovery work on those days never turns them into missed sessions; a casual Chill/Light pickup day still has work that counts. A missed day has three downstream effects:</p>
      <ul style="margin:8px 0; padding-left:20px; color:var(--ink-dim); font-size:12.5px; line-height:1.6;">
        <li>Half credit toward recovery-week detection, alongside explicit days off.</li>
        <li>A rolling 14-day count that trims weekly volume (7% at 2 missed, 15% at 4+), so the generator stops assuming you absorbed work you did not do.</li>
        <li>It counts against the 80% adherence floor on the Foundation tier clock.</li>
      </ul>
      <p>A synced or hand-logged Strava activity on that date downgrades it from <i>missed</i> to <i>logged externally</i> — evidence the session happened and just was not ticked off. Marking a day off explicitly is always cleaner than ghosting it.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Foundation → Advanced Tier</h3>
      <p>General prep before specific prep is standard sequencing. Advanced reactive work — depth-jump contrast complexes, resisted and overspeed sprints, live layout D — assumes a strength and landing-mechanics base already exists, and skipping that base is one of the most common avoidable injury paths. So it is gated on <b style="color:var(--ink)">both</b> conditions, not either:</p>
      <ul style="margin:8px 0; padding-left:20px; color:var(--ink-dim); font-size:12.5px; line-height:1.6;">
        <li><b style="color:var(--ink)">Time served:</b> 10 weeks of Foundation training at 80%+ adherence. Weeks below the floor do not advance the clock — the point is time actually trained.</li>
        <li><b style="color:var(--ink)">Test battery:</b> relative strength (squat or trap-bar e1RM ÷ bodyweight ≥ 1.5x), broad jump ÷ height ≥ 1.2x, a three-part landing-mechanics check, and a 300-yard shuttle inside your target. Retest every 4–6 weeks.</li>
      </ul>
      <p>On a failed retest the Athlete tab names the specific test that is the gap. On unlock, advanced exercises enter the rotation and the generator switches to a second ruleset that builds dedicated single-quality days — conditioning and skill stop sharing a day with max-CNS or heavy strength work — instead of blended sessions.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Substitute Days (No Gym? No Field?)</h3>
      <p>Tap ⇄ in a day header to swap that day's primary block. Skill work is usually the best substitute for a missed gym day — throwing and footwork need nothing but a disc and space. The removed color is re-placed elsewhere in the week if a safe day exists; if it cannot fit, it is flagged as unplaced rather than crammed somewhere unsafe. Game and practice days have nothing to swap: the session is the training. Tap ⇄ again and Clear to undo.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Lock Days</h3>
      <p>Finished days keep their workout automatically: once a day is in the past, or you have ticked anything on it, its exact exercises are stored, so a new tournament, next week's games or a tier change re-plan only the days still ahead. Lock (🔒) is for a <i>future</i> day you want kept as it is. Kept and locked days are excluded from reallocation, and their units come off the week's targets so the remaining days are built around what is already fixed.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Exercise Ordering (CNS-Aware Sequencing)</h3>
      <p>Sessions are both numbered and displayed in the order they should be performed, after the warm-up. <b style="color:var(--ink)">Red:</b> acceleration first, then contrast complexes and top-end speed on the freshest CNS, then reactive plyos, then deceleration and COD. <b style="color:var(--ink)">Blue:</b> RSA first at peak power, then shuttles, then aerobic. <b style="color:var(--ink)">Skill:</b> technical throwing and footwork while fresh, disc-in-hand conditioning last. Across colors, a day runs Red → Skill → Orange → Blue → Green.</p>
    </div>
    <div class="hp-ref-card">
      <h3>The Intensity Scale</h3>
      <p>Set every game, practice or pickup from the This Week tab for the current 7 days, or the Calendar tab for any date months out. Settings are saved per real calendar date and persist indefinitely. Whether a level blocks heavy training on its own day is driven by the level's own <code>blocksHeavy</code> flag, so changing that flag changes behavior.</p>
      <table class="hp-ref-table">
        ${GAME_LEVELS.map(gl=>'<tr><td style="color:'+gl.hex+'">'+gl.abbr+'</td><td class="d">'+gl.label+(gl.level>0?(gl.blocksHeavy?' — counts as the day\'s session, with '+gl.green+' optional recovery block(s); a short lift goes after it only when no better day is free':' — a casual day: training still goes here and counts')+(gl.buffersRed?', no max-speed work the day before (the day after is kept short)':'')+(gl.buffersOrange?', lifting avoids the days either side':(gl.buffersOrangeEve?', lifting avoids the day before':''))+(gl.blocksHeavy?', no extra conditioning the days either side':'')+'.':'')+'</td></tr>').join('')}
      </table>
    </div>
    <div class="hp-ref-card">
      <h3>Real Dates, Not a Sealed Week</h3>
      <p>The calendar runs on actual dates, so a game on the last day of one week correctly protects the first day or two of the next. Buffering checks read the real adjacent calendar date, including across the displayed week's boundaries.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Tryouts &amp; Tournaments (Calendar tab)</h3>
      <p>High-load events get three automatic windows: a <b style="color:var(--orange)">taper</b> before (heavy work backs off; throwing stays in, layout and contested work does not), the <b style="color:var(--red)">event</b> itself (max intensity, recovery-only training), and a <b style="color:var(--green)">recovery</b> window after. These override manual game settings on the days they touch, and they pause the strength wave.</p>
      <p>Logging an event's average point length feeds the advanced game-simulated RSA work, so those intervals are built from your real points rather than a generic 20-second template.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Wearables: What Is and Is Not Possible</h3>
      <p>Garmin has no accessible personal API — the Connect Developer Program is business/partner-gated, and community workarounds broke against Garmin's bot detection and are not a stable foundation. So the Forerunner 55's Body Battery, sleep, resting HR and stress numbers are quick manual entries each morning.</p>
      <p>Strava's API does provide per-activity duration, pace, heart rate and calories, which is enough to verify a prescribed session happened and how hard it was. It does <b style="color:var(--ink)">not</b> carry Body Battery, sleep or stress — that is Garmin-proprietary and never enters Strava's data model, which is exactly why the manual entries are not redundant with the integration.</p>
      <p>Strava's OAuth needs a client secret for the code-to-token exchange, which cannot safely live in a single-file client-side app. Three paths, in the Athlete tab: paste a short-lived access token (no backend, expires in hours), deploy the included proxy worker and point the app at it, or log activities by hand. Sandboxed artifact frames also block outbound network calls, so live sync requires opening this file directly in a browser.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Built for a Phone, Mid-Workout</h3>
      <p>Every control has at least a 44px tappable area even where the visual size is smaller; on a phone the tabs sit in a bar at the bottom, within thumb reach; day headers reflow so the button cluster gets its own row instead of squeezing seven elements onto one line; tap states are explicit rather than hover-only; small mono labels have a font-size floor on narrow screens; number fields have − / + steppers and also take a typed value, so a 185 lb squat is not eighteen taps; modals use a sticky footer with dynamic-viewport height so the confirm button survives the on-screen keyboard; and the app opens on the Today tab with the workout first, so the question "what do I do right now" does not start with scrolling.</p>
      <p><b style="color:var(--ink)">Rest timer.</b> Tap an exercise and <i>Start</i> under <i>Rest between sets</i>. The length comes from the prescription where it names one (90s rest, 3-5 min rest, full rest), otherwise from the kind of work: 3 minutes after heavy squats and pulls, 2 after sprints and jumps, 90 seconds after accessory lifts, 1 minute for conditioning and throwing. The countdown stays at the bottom of the screen while you switch tabs or tick boxes, keeps the screen awake where the browser allows it, and beeps at zero (and vibrates, on Android).</p>
    </div>
    <div class="hp-ref-card">
      <h3>Injuries &amp; Limits</h3>
      <p>Hurt something? Open <i>Injured or sore? Set limits</i> on the Today tab, or Athlete → Injuries &amp; Limits. You mark what hurts by what it stops you doing rather than by diagnosis: top-speed sprinting, short sprints and cutting, jumping, running conditioning, squats, deadlifts and hamstrings, pushing, pulling and grip, core and rotation, throwing, and catching and layouts. Each is <b style="color:var(--ink)">Full</b>, <b style="color:var(--ink)">Easier</b> or <b style="color:var(--ink)">Skip</b>.</p>
      <p><b style="color:var(--ink)">Easier</b> drops the exercises that load that area hardest (max-speed sprints, depth jumps, repeat-sprint conditioning, Nordics…) and keeps the rest at about two-thirds of the sets or minutes, with lifts capped at RPE 7. <b style="color:var(--ink)">Skip</b> drops everything that uses the area. If that empties a whole pillar, the week is planned without it; if it empties part of one, the session is simply shorter rather than doubled up from what is left. With running skipped, conditioning moves to the bike or pool and the warm-up moves to the gym version. For one exercise that hurts, tap it in a workout and choose <i>This hurts</i>; you can undo it straight away, or bring it back later in the editor or the Exercise Bank.</p>
      <p>Limits apply from today on, including a day you have already started. Finished days keep what they had, so your history and scores stay true. The banner at the top of Today and This Week shows what you are working around; clear it when you are back to normal. Pain that lasts more than a week or two, keeps getting worse, or changes how you move is worth showing a physio or doctor.</p>
    </div>
    <div class="hp-ref-card">
      <h3>Install It as an App</h3>
      <p>Added to the home screen, the app opens full screen from its own icon. Served over <b style="color:var(--ink)">HTTPS</b> (the README sets this up on the Pi with Tailscale), it also keeps a copy of itself on the phone, so it opens and works with no connection, and it tells you when a newer version is ready. Over plain http on the home network it still works, just not offline: phones only allow offline copies on secure addresses.</p>
      <p>The installed app keeps its own saved data, separate from the browser tab you had before. Move your log across once with <i>Download backup</i> in the old one and <i>Restore</i> in the new one, or turn on cloud sync. Without sync, the app reminds you now and then to download a backup.</p>
    </div>
  `;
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
