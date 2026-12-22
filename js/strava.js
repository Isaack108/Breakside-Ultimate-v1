// Strava sync. Being removed (see docs/decisions.md): don't extend it.
import { addDays, parseISODate } from './util.js';
import { activities, saveActivities, saveSettings, setActivities, settings, todayStr } from './storage/state.js';
import { toast } from './ui/dom.js';
import { rerenderActive } from './ui/panels.js';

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
export async function captureStravaRedirect(){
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
