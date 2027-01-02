// Sync and backup on screen: the icon in the header, the avatar next to it, and two pages in You, for the account and for
// a backup in a file.
import { esc, formatShort, toISODate } from '../util.js';
import { deleteAccount, deleteDeviceData, deletionRecord, keepAccount } from '../storage/account.js';
import { downloadJson, exportBackup, importBackup } from '../storage/backup.js';
import { hasClaudeStorage, LOCAL_ONLY_PREFIX, metaGet } from '../storage/local.js';
import {
  Sync, syncError, syncFail, syncLinked, syncNow, syncSignIn, syncSignOut, syncState
} from '../storage/sync.js';
import { settings } from '../storage/state.js';
import { $, ignoreNextTap, toast } from './dom.js';
import { icon, remark } from './icons.js';
import { fold, watch } from './motion.js';
import { activePanel, openPage } from './panels.js';
import { isSettingUp } from './setup.js';
import { startOfLine } from './watch-names.js';
import { leadHtml, wireWhys } from './why.js';

// ---------- the header: sync, and you ----------
// One shape for each thing a player may need to know, so the color is never all there is.
const SAVED = 'cloud-check', GOING = 'cloud-up', ONLY_HERE = 'cloud-off', HELP = 'alert-circle';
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
const syncSign = (state = syncState()) => (SYNC_WORDS[state] || (()=>['', '']))();
export const syncWords = () => syncSign()[0];
// Draws the sync icon and the avatar, and the sync page or its row in You when one is open.
export function paintSyncState(){
  const [words, shape, more = ''] = syncSign(), button = $('#sync-button');
  button.hidden = !words;
  if(words){
    button.innerHTML = icon(shape) + '<span class="sr-only">Account and sync: ' + words + more + '</span>';
    button.classList.toggle('bad', shape === HELP);
  }
  const user = Sync.user, first = (Array.from(settings.name || (user && (user.displayName || user.email)) || '')[0] || '').toUpperCase();
  $('#you-button').innerHTML = '<span>' + (first ? esc(first) : icon('user')) + '</span><span class="sr-only">You</span>';
  const row = $('[data-value="sync"]');
  if(row) row.textContent = words;
  paintOnlyHere();
  renderSyncCard();
}

// ---------- the top of You ----------
// That nothing is in the cloud, until there is an account on this device. It goes by what the device knows, not by syncState(), or it would
// come and go while Firebase starts. An account that is being deleted has its own words on its page.
export const NOT_LINKED = 'You are signed in, but your account could not be checked, so nothing is saved there yet.';
let waitsForGoogle = false;   // the sign-in asked for here waits for Firebase to load
function onlyHereHtml(){
  const linked = syncLinked(), box = (title, text, id, words) => '<section class="only-here" aria-labelledby="only-here-title"><h3 class="heading" id="only-here-title">' + icon(ONLY_HERE) + title + '</h3><p>' + text + '</p>' + (id ? accountButton(id, words, 'main') : '') + '</section>';
  if(hasClaudeStorage || deletionRecord()) return '';
  // It stays until it is known to have worked.
  if(Sync.linking) return box('Not in your account yet', 'Checking your account…');
  if(linked) return signedOutOffline() ? box('You are signed out', 'What you log now is saved on this device only.', 'only-here-page', 'Sign in again') : '';
  if(Sync.user) return box('Not in your account yet', NOT_LINKED, 'only-here-again', 'Try again');
  return box('Saved on this device only', 'If you lose this device or clear your browser, you lose what isn\'t in a backup. Make an account, or sign in to yours, to save it online too.', 'only-here-sign-in', waitsForGoogle ? 'Connecting…' : 'Create an account');
}
export function paintOnlyHere(){
  const el = $('#only-here'), html = onlyHereHtml();
  // A button that is being tapped stays the same one.
  if(!el || el.dataset.says === html) return;
  const at = document.activeElement, focused = at && el.contains(at) && at.id, change = ()=>{ el.innerHTML = html; }, first = el.dataset.says === undefined;
  el.dataset.says = html;
  if(first) change(); else fold(el, change);
  if(focused) ($('#' + focused, el) || $('button', el) || $('#you-title')).focus({ preventScroll: true });
  const on = (id, fn)=>{ const b = $('#' + id, el); if(b) b.onclick = fn; };
  on('only-here-sign-in', e=>{ 
    ignoreNextTap(e);
    if(waitsForGoogle) return;
    waitsForGoogle = true;
    paintOnlyHere();
    syncSignIn(()=>{ waitsForGoogle = false; paintOnlyHere(); return !Sync.user && activePanel() === 'you'; });
  });
  on('only-here-again', e=>{ ignoreNextTap(e); syncNow(); });
  on('only-here-page', ()=> openPage('sync'));
}

// ---------- the pages in You ----------
const sandboxed = '<p>Running inside a sandboxed frame. Cloud sync and file backup work when the app is opened in a normal browser.</p>';
const accountButton = (id, words, kind = '') => '<button type="button" class="button' + (kind && ' ' + kind) + '" id="' + id + '">' + words + '</button>';
// What the state is, in full. The big word above it is the one in the list.
function statusText(s, user, linked, deleting){
  return {
    unconfigured: 'Your data is saved here. Cloud sync is not available at this address.',
    'signed-out': linked ? 'Sign in again to keep syncing. If you deleted your account on another device, tap <b>Use without an account</b>. Your data stays here.' : 'Your data is only here, until you sign in.',
    connecting: '', syncing: '',
    deleting: !deleting ? '' : deleting.step === 'account' ? 'Your cloud data is deleted, but maybe not your account.' : 'If this stays here, it was interrupted.',
    synced: user && user.email ? 'Signed in as ' + esc(user.email) + '.' : '',
    offline: signedOutOffline() ? 'You are also offline. Changes are saved here. Sign in again when you have signal, and they upload.' : 'Changes are saved here' + (linked ? ' and upload when you reconnect.' : '.'),
    error: esc(startOfLine(String(syncError()))) + '. Your data is still saved on this device.'
  }[s] || '';
}
export const accountHtml = () => '<div id="sync-card"></div>';
// The whole page for a state. It is worked out from what it is given, so every state can be tested.
function accountBody({ state: s, user, linked, deleting }){
  const [words, shape] = syncSign(s), text = statusText(s, user, linked, deleting);
  // At most one main button: signing in, or finishing what was interrupted.
  const main = !user && (s === 'signed-out' || s === 'error') ? accountButton('sync-signin', 'Sign in with Google', 'main') : deleting ? accountButton('delete-finish', 'Finish deleting', 'main') : '';
  const rest = (deleting ? !user ? accountButton('sync-signout', 'Use without an account', 'plain') : deleting.step === 'account' ? accountButton('delete-keep', 'Keep my account', 'plain') : accountButton('sync-now', 'Check again', 'plain') : '') +
    // What is on this device may be all that is left.
    (deleting ? accountButton('backup-first', 'Back up first', 'plain') : '') +
    (user && !deleting ? accountButton('sync-now', 'Sync now') : '') +
    (!deleting && (user || (linked && s === 'signed-out')) ? accountButton('sync-signout', user ? 'Sign out' : 'Use without an account', 'plain') : '');
  return '<div class="account-now' + (shape === HELP ? ' bad' : '') + '">' + icon(shape, 'l') + '<div><b class="title-s">' + words + '</b>' + (text && '<p>' + text + '</p>') + '</div></div>' +
    (main || rest ? '<div class="acts">' + main + rest + '</div>' : '') +
    (deleting ? '' : leadHtml('sync', (user ? 'Everything you log is on each device where you sign in with this Google account.' : 'With an account, everything you log follows you to your other devices. The app works the same without one.'), 'How syncing works', [
      'Sign in with the same Google account on each device, and every check-off, check-in and setting follows you.',
      'The app still works with no signal: what you log is kept on the device and uploads when it reconnects.'])) +
    '<a class="link" href="privacy.html">What is saved and who can see it</a>' +
    // Not while one is under way, nor signed out of an account that still has the data.
    (deleting || (!user && linked) ? '' : '<section class="list"><h3 class="heading">Delete</h3>' +
      (user ? '<p>Deletes your account and all your training data in the cloud. You choose whether to keep the data on this device.</p>'
        : '<p>Deletes all your training data from this device. Without an account there is no other copy unless you downloaded one.</p>') +
      '<div class="acts">' + accountButton('backup-first', 'Back up first') + (user ? accountButton('delete-account', 'Delete account', 'plain') : accountButton('delete-device', 'Delete this device\'s data', 'plain')) + '</div></section>');
}
export function renderSyncCard(){
  const el = $('#sync-card');
  if(!el) return;
  if(hasClaudeStorage){ el.innerHTML = sandboxed; return; }
  const state = syncState(), refocus = watch(el);
  el.innerHTML = accountBody({ state, user: Sync.user, linked: syncLinked(), deleting: state === 'deleting' ? deletionRecord() : null });
  refocus();
  wireWhys(el);
  const on = (id, fn)=>{ const b = $('#' + id, el); if(b) b.onclick = fn; };
  on('sync-signin', ()=> syncSignIn());
  on('sync-now', ()=>{ syncNow(); toast(syncState() === 'deleting' ? 'Checking…' : 'Syncing…'); });
  on('sync-signout', ()=> syncSignOut().catch(syncFail));
  ['delete-account', 'delete-finish'].forEach(id=> on(id, ()=> deleteAccount().catch(syncFail)));
  on('delete-keep', ()=> keepAccount().catch(e=>{ console.error(e); toast('That needs a connection. Try again when you have signal.', 'warn'); }));
  on('delete-device', ()=> deleteDeviceData().catch(syncFail));
  on('backup-first', ()=> isSettingUp() ? exportBackup() : openPage('backup'));   // setup has no pages
}

// The day of the last backup that was downloaded on this device, or ''.
const lastBackup = () => { const at = Number(metaGet('lastBackupAt', 0)) || 0; return at ? formatShort(toISODate(new Date(at))) : ''; };
export const backupWords = () => hasClaudeStorage ? '' : lastBackup() || (syncState() === 'synced' ? '' : 'None yet');
// Only *Synced* means that the cloud has everything. While an account is being deleted, this device may hold all that is left.
const backupText = (state, linked, last) => (last ? 'Last downloaded on this device: <b>' + last + '</b>.' : state === 'synced' ? 'Your account already has a copy. A file is an extra one.' : linked ? 'You have no backup file yet.' : 'You have no backup yet. Your training log is saved only on this device.') +
  (state === 'deleting' ? ' <b>Your account is being deleted, so this device may have the only copy.</b>' : linked && state !== 'synced' ? ' This device may have changes that are nowhere else.' : '');
const PRE_SYNC = ['backup_pre-sync', 'backup_pre-import'].map(name=>LOCAL_ONLY_PREFIX + name);
// Guarded like every other storage read: with storage blocked (iOS "Block All Cookies", for one) this threw and took the app down.
function savedCopy(){ try { return PRE_SYNC.map(name=>localStorage.getItem(name)).find(Boolean) || null; } catch(e){ return null; } }
export function backupHtml(){
  if(hasClaudeStorage) return sandboxed;
  return '<p>' + backupText(syncState(), syncLinked(), lastBackup()) + '</p>' +
    '<div class="acts">' + accountButton('export', 'Download backup', 'main') + accountButton('import-btn', 'Restore from file', 'plain') + (savedCopy() ? accountButton('stash-dl', 'Download pre-sync copy', 'plain') : '') + '</div>' +
    '<input type="file" id="import-file" aria-label="Backup file" accept="application/json,.json" hidden>' +
    '<div class="page-notes">' + remark('The file holds your training history and check-ins, so keep it private.') + '</div>';
}
export function wireBackup(el, redraw){
  const on = (id, fn)=>{ const b = $('#' + id, el); if(b) b.onclick = fn; }, file = $('#import-file', el);
  on('export', ()=>{ exportBackup(); redraw(); });
  on('import-btn', ()=> file.click());
  if(file) file.onchange = ()=>{ const f = file.files && file.files[0]; if(f) importBackup(f); file.value = ''; };
  on('stash-dl', ()=>{
    try { const b = JSON.parse(savedCopy()); downloadJson({ app:'husky-pipeline', version:1, exportedAt:b.savedAt, keys:b.keys }, 'breakside-pre-sync-copy.json'); }
    catch(e){ toast('That saved copy could not be read.', 'error'); }
  });
}
