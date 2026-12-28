// Sync and backup on screen: the icon in the header, the avatar next to it, and the page in You.
import { esc } from '../util.js';
import { deleteAccount, deleteDeviceData, deletionRecord, keepAccount } from '../storage/account.js';
import { downloadJson, exportBackup, importBackup } from '../storage/backup.js';
import { hasClaudeStorage, LOCAL_ONLY_PREFIX } from '../storage/local.js';
import {
  Sync, syncError, syncFail, syncLinked, syncNow, syncSignIn, syncSignOut, syncState
} from '../storage/sync.js';
import { $, toast } from './dom.js';
import { icon } from './icons.js';

// ---------- the header: sync, and you ----------
// One shape for each thing a player may need to know, so the color is never all there is.
const SAVED = 'cloud-check', GOING = 'cloud-up', ONLY_HERE = 'cloud-off', HELP = 'alert-triangle';
const signedOut = () => !Sync.user && syncLinked();   // by itself: they have an account
// With no signal, only once Firebase has said that nobody is signed in on this device.
const signedOutOffline = () => signedOut() && !!Sync.auth && !Sync.starting;
const SIGN_IN = '. Sign in to sync';
const SYNC_WORDS = {   // what it is, its shape, and what a screen reader adds
  deleting: ()=> ['Deleting account', HELP],
  unconfigured: ()=> ['On this device only', ONLY_HERE],
  'signed-out': ()=> signedOut() ? ['Signed out', HELP, SIGN_IN] : ['On this device only', ONLY_HERE, SIGN_IN],
  connecting: ()=> ['Connecting…', GOING],
  syncing: ()=> ['Syncing…', GOING],
  synced: ()=> ['Synced', SAVED],
  offline: ()=> signedOutOffline() ? ['Signed out', HELP, SIGN_IN] : syncLinked() ? ['Offline', GOING] : ['On this device only', ONLY_HERE],
  error: ()=> ['Sync error', HELP]
};
const syncSign = () => (SYNC_WORDS[syncState()] || (()=>['', '']))();
export const syncWords = () => syncSign()[0];
// Draws the sync icon and the avatar, and the sync page or its row in You when one is open.
export function paintSyncState(){
  const [words, shape, more = ''] = syncSign(), button = $('#sync-button');
  button.hidden = !words;
  if(words){
    button.innerHTML = icon(shape) + '<span class="sr-only">Sync and backup: ' + words + more + '</span>';
    button.classList.toggle('bad', shape === HELP);
  }
  const user = Sync.user, first = user && (user.displayName || user.email || '').trim().charAt(0).toUpperCase();
  $('#you-button').innerHTML = '<span>' + (first ? esc(first) : icon('user')) + '</span><span class="sr-only">You</span>';
  const row = $('[data-value="sync"]');
  if(row) row.textContent = words;
  renderSyncCard();
}

// ---------- render: sync and backup ----------
export function renderSyncCard(){
  const el = $('#hp-sync-card-body');
  if(!el) return;
  if(hasClaudeStorage){
    el.innerHTML = '<p>Running inside a sandboxed frame. Cloud sync and file backup work when the app is opened in a normal browser.</p>';
    return;
  }
  const s = syncState(), linked = syncLinked(), deleting = s === 'deleting' ? deletionRecord() : null;
  const statusText = {
    unconfigured: 'Saved on this device only. Cloud sync is not available at this address.',
    'signed-out': linked ? 'Signed out. Sign in again to keep syncing. If you deleted your account on another device, tap <b>Use without an account</b>. Your data stays here.' : 'Saved on this device only, until you sign in.',
    connecting: 'Connecting…',
    syncing: 'Syncing…',
    deleting: !deleting ? '' : deleting.step === 'account' ? 'Your cloud data is deleted, but maybe not your account.' : 'Deleting your account. If this stays here, it was interrupted.',
    synced: 'Synced' + (Sync.user && Sync.user.email ? ' as ' + esc(Sync.user.email) : '') + '.',
    offline: signedOutOffline() ? 'Offline, and signed out. Changes are saved here. Sign in again when you have signal, and they upload.' : 'Offline — changes are saved here' + (linked ? ' and upload when you reconnect.' : '.'),
    error: 'Cloud sync problem: ' + esc(syncError()) + '. Your data is still saved on this device.'
  }[s] || '';
  // Guarded like every other storage read: with storage blocked (iOS "Block
  // All Cookies", for one) this line used to throw and take the app down.
  let hasStash = false;
  try { hasStash = !!localStorage.getItem(LOCAL_ONLY_PREFIX + 'backup_pre-sync') || !!localStorage.getItem(LOCAL_ONLY_PREFIX + 'backup_pre-import'); } catch(e){}
  el.innerHTML =
    '<p>Sign in with the same Google account on each device and every check-off, check-in and setting follows you. The app still works with no signal: what you log is kept on the device and uploads when it reconnects. See <a href="privacy.html">what is saved and who can see it</a>.</p>' +
    '<div class="hp-sub" style="margin-top:0">Status: <b>' + statusText + '</b></div>' +
    '<div class="hp-btn-row">' +
      (!Sync.user && (s === 'signed-out' || s === 'error') ? '<button class="hp-btn primary" id="hp-sync-signin">Sign in with Google</button>' : '') +
      (deleting ? '<button class="hp-btn primary" id="hp-delete-finish">Finish deleting</button>' +
        (!Sync.user ? '<button class="hp-btn" id="hp-sync-signout">Use without an account</button>'
          : deleting.step === 'account' ? '<button class="hp-btn" id="hp-delete-keep">Keep my account</button>'
          : '<button class="hp-btn" id="hp-sync-now">Check again</button>') : '') +
      (Sync.user && !deleting ? '<button class="hp-btn" id="hp-sync-now">Sync now</button>' : '') +
      (!deleting && (Sync.user || (linked && s === 'signed-out')) ? '<button class="hp-btn danger" id="hp-sync-signout">' + (Sync.user ? 'Sign out' : 'Use without an account') + '</button>' : '') +
    '</div>' +
    '<div class="hp-card-part">' +
      '<h3>Backup</h3>' +
      '<p>Download everything as one file, or restore from one. The file holds your training history and check-ins, so keep it private.</p>' +
      '<div class="hp-btn-row">' +
        '<button class="hp-btn" id="hp-export">Download backup</button>' +
        '<button class="hp-btn" id="hp-import-btn">Restore from file</button>' +
        (hasStash ? '<button class="hp-btn" id="hp-stash-dl">Download pre-sync copy</button>' : '') +
        '<input type="file" id="hp-import-file" aria-label="Backup file" accept="application/json,.json" style="display:none">' +
      '</div>' +
    '</div>' +
    (deleting || (!Sync.user && linked) ? '' : '<div class="hp-card-part">' +
      '<h3>Delete</h3>' +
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
