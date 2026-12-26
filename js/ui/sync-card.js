// Sync and backup on screen: the header pill, and the Data, Backup & Sync card.
import { esc } from '../util.js';
import { deleteAccount, deleteDeviceData, deletionRecord, keepAccount } from '../storage/account.js';
import { downloadJson, exportBackup, importBackup } from '../storage/backup.js';
import { hasClaudeStorage, LOCAL_ONLY_PREFIX } from '../storage/local.js';
import {
  Sync, syncError, syncFail, syncLinked, syncNow, syncSignIn, syncSignOut, syncState
} from '../storage/sync.js';
import { $, toast } from './dom.js';

// ---------- render: data, backup & sync card ----------
// Shows the sync state in the header pill, the note under it and the Data & Sync card.
export function paintSyncState(){
  const state = syncState();
  const pill = $('#hp-sync-pill');
  const map = {
    off: null,
    deleting: ['☁ Deleting account', 'warn'],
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
  if(m){ pill.textContent = m[0]; pill.className = 'hp-sync-pill ' + m[1]; pill.title = state === 'error' ? syncError() : ''; }
  $('#hp-mode-note').textContent = hasClaudeStorage ? '' :
    state === 'unconfigured' ? 'Saved in this browser only. Cloud sync is not available at this address.' :
    state === 'signed-out' ? (syncLinked() ? 'You were signed out. Sign in again to keep syncing (Athlete → Data & Sync).'
      : 'Saved in this browser only until you sign in (Athlete → Data & Sync).') :
    state === 'deleting' ? 'Your account is being deleted. If this stays here, finish it in Athlete → Data & Sync.' :
    state === 'offline' ? 'Offline — changes are saved on this device' + (syncLinked() ? ' and upload when you reconnect.' : '.') :
    state === 'error' ? 'Cloud sync problem: ' + syncError() + '. Your data is still saved on this device.' : '';
  renderSyncCard();
}
export function renderSyncCard(){
  const el = $('#hp-sync-card-body');
  if(!el) return;
  if(hasClaudeStorage){
    el.innerHTML = '<p>Running inside a sandboxed frame. Cloud sync and file backup work when the app is opened in a normal browser.</p>';
    return;
  }
  const s = syncState(), linked = syncLinked(), deleting = s === 'deleting' ? deletionRecord() : null;
  const statusText = {
    unconfigured: 'Not available at this address — this device only.',
    'signed-out': linked ? 'Signed out. Sign in again to keep syncing. If you deleted your account on another device, tap <b style="color:var(--ink)">Use without an account</b>. Your data stays here.' : 'This device only. Sign in to sync it.',
    connecting: 'Connecting…',
    syncing: 'Syncing…',
    deleting: !deleting ? '' : deleting.step === 'account' ? 'Your cloud data is deleted, but maybe not your account.' : 'Deleting your account. If this stays here, it was interrupted.',
    synced: 'Synced' + (Sync.user && Sync.user.email ? ' as ' + esc(Sync.user.email) : '') + '.',
    offline: 'Offline — changes are saved here' + (linked ? ' and upload when you reconnect.' : '.'),
    error: 'Problem: ' + esc(syncError())
  }[s] || '';
  // Guarded like every other storage read: with storage blocked (iOS "Block
  // All Cookies", for one) this line used to throw and take the app down.
  let hasStash = false;
  try { hasStash = !!localStorage.getItem(LOCAL_ONLY_PREFIX + 'backup_pre-sync') || !!localStorage.getItem(LOCAL_ONLY_PREFIX + 'backup_pre-import'); } catch(e){}
  el.innerHTML =
    '<p>Sign in with the same Google account on each device and every check-off, check-in and setting follows you. The app still works with no signal: what you log is kept on the device and uploads when it reconnects. See <a href="privacy.html" style="color:var(--blue)">what is saved and who can see it</a>.</p>' +
    '<div class="hp-sub" style="margin-top:0">Status: <b style="color:var(--ink)">' + statusText + '</b></div>' +
    '<div class="hp-btn-row">' +
      (!Sync.user && (s === 'signed-out' || s === 'error') ? '<button class="hp-btn primary" id="hp-sync-signin">Sign in with Google</button>' : '') +
      (deleting ? '<button class="hp-btn primary" id="hp-delete-finish">Finish deleting</button>' +
        (!Sync.user ? '<button class="hp-btn" id="hp-sync-signout">Use without an account</button>'
          : deleting.step === 'account' ? '<button class="hp-btn" id="hp-delete-keep">Keep my account</button>'
          : '<button class="hp-btn" id="hp-sync-now">Check again</button>') : '') +
      (Sync.user && !deleting ? '<button class="hp-btn" id="hp-sync-now">Sync now</button>' : '') +
      (!deleting && (Sync.user || (linked && s === 'signed-out')) ? '<button class="hp-btn danger" id="hp-sync-signout">' + (Sync.user ? 'Sign out' : 'Use without an account') + '</button>' : '') +
    '</div>' +
    '<div style="border-top:1px solid var(--line); margin-top:16px; padding-top:14px;">' +
      '<h3 style="font-size:14px">Backup</h3>' +
      '<p>Download everything as one file, or restore from one. The file holds your training history and check-ins, so keep it private.</p>' +
      '<div class="hp-btn-row">' +
        '<button class="hp-btn" id="hp-export">Download backup</button>' +
        '<button class="hp-btn" id="hp-import-btn">Restore from file</button>' +
        (hasStash ? '<button class="hp-btn" id="hp-stash-dl">Download pre-sync copy</button>' : '') +
        '<input type="file" id="hp-import-file" accept="application/json,.json" style="display:none">' +
      '</div>' +
    '</div>' +
    (deleting || (!Sync.user && linked) ? '' : '<div style="border-top:1px solid var(--line); margin-top:16px; padding-top:14px;">' +
      '<h3 style="font-size:14px">Delete</h3>' +
      (Sync.user ? '<p>Delete your account and all your training data in the cloud. You choose whether to keep the data on this device.</p>' +
        '<div class="hp-btn-row"><button class="hp-btn danger" id="hp-delete-account">Delete account</button></div>'
        : '<p>Delete all your training data from this device. Without an account there is no other copy unless you downloaded one.</p>' +
        '<div class="hp-btn-row"><button class="hp-btn danger" id="hp-delete-device">Delete this device\'s data</button></div>') +
    '</div>');

  const on = (id, fn)=>{ const b = $('#' + id, el); if(b) b.onclick = fn; };
  on('hp-sync-signin', ()=> syncSignIn());
  on('hp-sync-now', ()=>{ syncNow(); toast(syncState() === 'deleting' ? 'Checking…' : 'Syncing…'); });
  on('hp-sync-signout', ()=> syncSignOut().catch(syncFail));
  ['hp-delete-account', 'hp-delete-finish'].forEach(id=> on(id, ()=> deleteAccount().catch(syncFail)));
  on('hp-delete-keep', ()=> keepAccount().catch(e=>{ console.error(e); toast('That needs a connection. Try again when you have signal.', 'warn'); }));
  on('hp-delete-device', ()=> deleteDeviceData().catch(syncFail));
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
