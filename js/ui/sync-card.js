// Sync and backup on screen: the header pill, and the Data, Backup & Sync card.
import { esc } from '../util.js';
import { downloadJson, exportBackup, importBackup } from '../storage/backup.js';
import { hasClaudeStorage, LOCAL_ONLY_PREFIX, metaGet, metaSet } from '../storage/local.js';
import {
  FIREBASE_CONFIG, parseFirebaseConfig, scheduleFlush, Sync, syncFail, syncListen, syncSignIn, syncSignOut
} from '../storage/sync.js';
import { $, toast } from './dom.js';

// ---------- render: data, backup & sync card ----------
// Shows the sync state in the header pill, the note under it and the Data & Sync card.
export function paintSyncState(){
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
