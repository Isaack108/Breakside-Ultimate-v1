// Google sign-in and Firestore. For a signed-in player Firestore holds the real
// history, with its offline cache on; localStorage is the copy the screen reads.
// Without an account nothing here is needed and localStorage is all there is.
//
// A save goes to localStorage and its changed entries join the outbox. They are
// handed to Firestore, and leave the outbox once the server has accepted them.
// What Firestore reports is written over localStorage, except entries still in
// the outbox. The screen never waits for any of this, because on a weak signal
// Firebase can take a minute to start; only scoring past days does (historyMode).
import { isObj } from '../util.js';
import { accountExists, deletionUnderway, finishOnThisDevice, resumeDeletion } from './account.js';
import { exportBackup } from './backup.js';
import { changedEntries, docOf, joinDoc, splitValue, toDocs } from './cloud-docs.js';
import { host } from './host.js';
import {
  allLocalKeys, hasClaudeStorage, metaGet, metaSet, readsAreStale, replaceLocalData, snapshotLocalData, stashLocalBackup
} from './local.js';
import { settings } from './state.js';

export const PROJECT_ID = 'breakside-ultimate-v1';
// Firebase Hosting serves the app at both addresses, and a player may use either.
const HOSTING_ADDRESSES = [PROJECT_ID + '.firebaseapp.com', PROJECT_ID + '.web.app'];

export const Sync = {
  user: null,         // the signed-in Google account
  loaded: null,       // what has arrived: null, 'cache' (this device's offline copy) or 'server'
  linking: false,     // first sign-in on this device, choosing which copy to keep
  starting: false,    // Firebase is loading, or checking who is signed in
  available: true,    // false where the app has no cloud to connect to
  error: '',
  accountGone: false, // another device deleted this account
  refused: '',        // why the server turned down a save, until one goes through
  fb: null, auth: null, db: null, stopListening: null, flushTimer: null
};
// An empty document that account deletion leaves behind. It tells the player's other
// devices not to fill the cloud again. A device on an older version ignores it.
export const MARKER = 'deleted';
export const hasMarker = snap=> snap.docs.some(d=> d.id === MARKER);
let startup = null;
// Documents this device has sent since the app opened.
const sentDocs = new Set();
// Entries handed to Firestore since the app opened and not yet accepted: 'doc/entry' -> text or null.
const sending = new Map();

// ---------- what the rest of the app asks ----------
export function syncLinked(){ return !!metaGet('linkedUid', null); }

// Whether past days can be scored now.
//   'save'     yes. There is no account, or the server has confirmed this is the
//              newest history.
//   'preview'  only for the screen. This is the offline copy, which another device
//              may have moved on from, so nothing worked out from it is saved.
//   'wait'     no. The player's history has not loaded yet.
export function historyMode(){
  if(!syncLinked()) return 'save';
  return Sync.loaded === 'server' ? 'save' : Sync.loaded === 'cache' ? 'preview' : 'wait';
}

// Worked out from the facts each time, so it can't be left showing an old state.
export function syncState(){
  if(hasClaudeStorage) return 'off';
  if(deletionUnderway()) return 'deleting';
  if(syncError() && navigator.onLine !== false) return 'error';
  if(!Sync.available) return 'unconfigured';
  if(!Sync.user) return navigator.onLine === false ? 'offline' : Sync.starting ? 'connecting' : 'signed-out';
  if(navigator.onLine === false) return 'offline';
  if(Sync.linking) return 'syncing';
  if(Sync.loaded !== 'server') return 'connecting';
  return getOutbox().length ? 'syncing' : 'synced';
}
export function syncError(){ return Sync.error || Sync.refused; }
function repaint(){ host.paintSync(); }

function explain(e){
  const code = (e && e.code) || '';
  return code.indexOf('permission-denied') >= 0 ? 'the cloud refused access (permission denied)'
    : code === 'auth/unauthorized-domain' ? 'sign-in is not set up for this web address'
    : (e && e.message) || String(e);
}
export function syncFail(e){
  console.error(e);
  Sync.error = explain(e);
  repaint();
}

// ---------- outbox ----------
function getOutbox(){ return metaGet('outbox', []); }
function addToOutbox(ids){
  if(!ids.length) return;
  metaSet('outbox', Array.from(new Set(getOutbox().concat(ids))));
  clearTimeout(Sync.flushTimer);
  Sync.flushTimer = setTimeout(syncFlush, 200);
  repaint();
}
// Called after every save. Only what changed is queued. If the old text could not
// be read, the app has just replaced it with defaults, which must not go over the
// real thing in the cloud; the next snapshot puts that back instead.
export function queueChange(key, before, after){
  if(hasClaudeStorage || !syncLinked()) return;
  const a = splitValue(key, before), b = splitValue(key, after);
  if(!a || !b) return;
  const doc = docOf(key);
  addToOutbox(changedEntries({ [doc]: a }, { [doc]: b }));
}
export function queueReplacement(before, after){
  if(syncLinked()) addToOutbox(changedEntries(toDocs(before), toDocs(after)));
}

export function dataCollection(uid){ return Sync.fb.fs.collection(Sync.db, 'users', uid, 'data'); }
function signedInAndLinked(){ return !!Sync.user && metaGet('linkedUid', null) === Sync.user.uid; }
// False while an account is being deleted, here or on another device.
function maySync(){ return signedInAndLinked() && !Sync.accountGone && !deletionUnderway(); }
// Deletes documents at once or not at all: with no signal it fails, and isn't kept for later.
export function cloudWrite(ids){
  const F = Sync.fb.fs, all = dataCollection(Sync.user.uid);
  return F.runTransaction(Sync.db, async tx=>{ ids.forEach(id=> tx.delete(F.doc(all, id))); }, { maxAttempts: 1 });
}

export function syncFlush(){
  if(!maySync()) return;
  const F = Sync.fb.fs, uid = Sync.user.uid;
  const docs = toDocs(snapshotLocalData());
  const writes = {};
  getOutbox().forEach(id=>{
    const at = id.indexOf('/'), doc = id.slice(0, at), entry = id.slice(at + 1);
    const text = docs[doc] && docs[doc][entry] !== undefined ? docs[doc][entry] : null;
    if(sending.has(id) && sending.get(id) === text) return;
    sending.set(id, text);
    if(!writes[doc]) writes[doc] = {};
    writes[doc][entry] = text;
  });
  // One write per document, so one the server refuses doesn't hold up the others.
  Object.keys(writes).forEach(doc=>{
    sentDocs.add(doc);
    const e = {};
    Object.keys(writes[doc]).forEach(k=>{ e[k] = writes[doc][k] === null ? F.deleteField() : writes[doc][k]; });
    // Offline this is saved in Firestore's cache, and settles once the server answers.
    F.setDoc(F.doc(dataCollection(uid), doc), { e }, { merge: true })
      .then(()=> settle(uid, doc, writes[doc], true), err=>{
        console.error(err);
        Sync.refused = explain(err);
        settle(uid, doc, writes[doc], false);
        repaint();
      });
  });
  repaint();
}
// Refused entries stay in the outbox: they are kept here and tried again later.
function settle(uid, doc, entries, accepted){
  const done = [];
  Object.keys(entries).forEach(k=>{
    const id = doc + '/' + k;
    if(sending.get(id) !== entries[k]) return;   // changed again since; that write decides
    sending.delete(id);
    if(accepted) done.push(id);
  });
  if(!accepted || metaGet('linkedUid', null) !== uid) return;
  Sync.refused = '';
  // Another tab may have changed an entry since it was sent. Then it stays queued.
  const docs = toDocs(snapshotLocalData());
  const same = id=>{
    const at = id.indexOf('/'), d = docs[id.slice(0, at)], now = d && d[id.slice(at + 1)];
    return (now === undefined ? null : now) === entries[id.slice(at + 1)];
  };
  metaSet('outbox', getOutbox().filter(id=> done.indexOf(id) < 0 || !same(id)));
  repaint();
}

// ---------- receiving ----------
function entriesIn(snap){
  const docs = {};
  snap.forEach(d=>{
    const e = d.data().e;
    if(!isObj(e)) return;
    const texts = {};
    Object.keys(e).forEach(k=>{ if(typeof e[k] === 'string') texts[k] = e[k]; });
    if(Object.keys(texts).length) docs[d.id] = texts;
  });
  return docs;
}
// Writes the cloud's entries over this device's. Entries waiting to upload keep
// this device's value. Only the server can say something is gone: the offline
// copy may just not have it.
function applyCloud(cloud, confirmed){
  const local = toDocs(snapshotLocalData());
  const waiting = new Set(getOutbox());
  changedEntries(local, cloud).map(id=> id.slice(0, id.indexOf('/'))).filter((d, i, all)=> all.indexOf(d) === i).forEach(doc=>{
    const mine = local[doc] || {}, theirs = cloud[doc] || {};
    const next = {};
    Object.keys(Object.assign({}, mine, theirs)).forEach(k=>{
      const keep = waiting.has(doc + '/' + k) || (!confirmed && theirs[k] === undefined);
      const text = keep ? mine[k] : theirs[k];
      if(text !== undefined) next[k] = text;
    });
    if(!changedEntries({ [doc]: mine }, { [doc]: next }).length) return;
    const texts = joinDoc(doc, next);
    allLocalKeys().filter(k=> docOf(k) === doc && texts[k] === undefined).forEach(k=> localStorage.removeItem('husky_' + k));
    Object.keys(texts).forEach(k=>{ if(localStorage.getItem('husky_' + k) !== texts[k]) localStorage.setItem('husky_' + k, texts[k]); });
  });
}

// The account was deleted on another device. What this one sent since then goes
// too; its own data stays here, and it carries on without an account.
async function leaveDeletedAccount(snap){
  if(Sync.accountGone) return;
  Sync.accountGone = true;
  clearTimeout(Sync.flushTimer);
  const mine = snap.docs.map(d=> d.id).filter(id=> sentDocs.has(id));
  const user = Sync.user;
  while(mine.length && Sync.user === user){
    try { await cloudWrite(mine); break; }
    catch(e){
      console.warn(e);
      if(!e || e.code !== 'unavailable') break;
      await new Promise(r=> setTimeout(r, 10000));   // no signal
    }
  }
  if(Sync.user !== user) return;
  await unlink();
  await host.choose('Your cloud data was deleted', 'It was deleted on another device, so this one has stopped syncing. Your data on this device is still here. You can keep using the app without an account.',
    [{ label:'OK', value:true, cls: 'do', out: true }]);
}

function listen(){
  stopListening();
  if(!maySync()) return;
  const uid = Sync.user.uid;
  // Metadata changes say when the connection is lost and when it is back.
  Sync.stopListening = Sync.fb.fs.onSnapshot(dataCollection(uid), { includeMetadataChanges: true }, snap=>{
    if(!maySync() || Sync.user.uid !== uid) return;
    if(hasMarker(snap)){
      // Never applied: this device's copy may be the only one left.
      if(!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) leaveDeletedAccount(snap).catch(syncFail);
      return;
    }
    try {
      const confirmed = !snap.metadata.fromCache, had = Sync.loaded;
      const cloud = entriesIn(snap);
      if(confirmed && !Object.keys(cloud).length && localHasUserData()){
        // A linked account always has data, so the cloud copy was wiped. Fill it
        // again from here rather than empty this device too.
        queueReplacement({}, snapshotLocalData());
      } else applyCloud(cloud, confirmed);
      Sync.loaded = confirmed ? 'server' : 'cache';
      if(confirmed) Sync.error = '';
      // In the same step as the change to storage, so nothing on screen can save
      // what it read before it.
      if(readsAreStale()) host.reloadAll().catch(syncFail);
      else if(!had || (confirmed && had !== 'server')) host.historyLoaded().catch(syncFail);
      repaint();
    } catch(e){ syncFail(e); }
  }, e=>{ Sync.stopListening = null; Sync.loaded = null; syncFail(e); });
}
export function stopListening(){
  if(Sync.stopListening) Sync.stopListening();
  Sync.stopListening = null;
  Sync.loaded = null;
}
// The app was asleep or a new day began: what was confirmed earlier may be old, so
// scores wait for the server to confirm it again.
export function recheckHistory(){
  if(!maySync()) return;
  const had = Sync.loaded;
  listen();
  if(had) Sync.loaded = 'cache';
  repaint();
}
export function syncNow(){
  Sync.error = Sync.refused = '';
  if(deletionUnderway()) resumeDeletion().catch(syncFail);
  else if(signedInAndLinked()){ recheckHistory(); syncFlush(); }
  else if(Sync.user) onUser(Sync.user).catch(syncFail);
  else syncInit();
  repaint();
}

// ---------- connecting ----------
// Sign-in has to finish on the address the player is on: Safari blocks it when it
// passes through another one. So this is worked out from the page every time and
// never read from the saved config.
export function authDomainFor(hostname, config){
  return HOSTING_ADDRESSES.indexOf(hostname) >= 0 ? hostname : config.authDomain;
}
const onLocalhost = ()=> /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
// localhost never touches real data: it has the emulators or nothing.
const usingEmulators = ()=> onLocalhost() && /[?&]emulators=1\b/.test(location.search);

// Firebase Hosting serves the project's own settings at this address, so nobody
// ever pastes them. They identify the project and are not secret; firestore.rules
// is what protects the data. The copy kept here is for starting with no signal.
// Resolves to null when there is no cloud here, and rejects when there is no signal.
async function loadConfig(){
  if(usingEmulators()) return { apiKey: 'demo', projectId: 'demo-breakside', authDomain: 'localhost' };
  // Only the two live addresses sync. Firebase answers with the same settings on a
  // pull request's preview, which must never touch real data.
  if(HOSTING_ADDRESSES.indexOf(location.hostname) < 0) return null;
  // There is no appId unless a web app is registered in the project. Nothing here needs one.
  const valid = c => isObj(c) && c.projectId === PROJECT_ID && !!c.apiKey;
  const fetched = fetch('/__/firebase/init.json', { cache: 'no-cache' }).then(async res=>{
    if(!res.ok) return null;
    const c = await res.json().catch(()=> null);
    if(!valid(c)) return null;
    metaSet('firebaseConfig', c);
    return c;
  });
  const saved = metaGet('firebaseConfig', null);
  if(valid(saved)){ fetched.catch(()=>{}); return saved; }
  return fetched;
}

export function connectEmulators(auth, db){
  if(!usingEmulators()) return;
  Sync.fb.auth.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  Sync.fb.fs.connectFirestoreEmulator(db, '127.0.0.1', 8085);
}

export function syncInit(){
  if(hasClaudeStorage || Sync.auth) return Promise.resolve();
  if(!startup) startup = connect().catch(syncFail).finally(()=>{ startup = null; repaint(); });
  return startup;
}
async function connect(){
  Sync.starting = true;
  repaint();
  try {
    let config;
    try { config = await loadConfig(); }
    catch(e){ return; }   // no signal; tried again when it is back
    Sync.available = !!config;
    if(!config) return;
    if(!Sync.fb){
      const [app, auth, fs] = await Promise.all([import('../../vendor/firebase/firebase-app.js'),
        import('../../vendor/firebase/firebase-auth.js'), import('../../vendor/firebase/firebase-firestore.js')]);
      Sync.fb = { app, auth, fs };
    }
    const { app: P, auth: A, fs: F } = Sync.fb;
    const firebaseApp = P.initializeApp(Object.assign({}, config, { authDomain: authDomainFor(location.hostname, config) }));
    Sync.db = F.initializeFirestore(firebaseApp, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
    // With the resolver, phones load Google's sign-in frame before anything else.
    // A linked device doesn't need it to start, and must not wait for it offline.
    const auth = A.initializeAuth(firebaseApp, Object.assign({ persistence: [A.indexedDBLocalPersistence, A.browserLocalPersistence] },
      syncLinked() ? {} : { popupRedirectResolver: A.browserPopupRedirectResolver }));
    connectEmulators(auth, Sync.db);
    Sync.auth = auth;
    let first = true, startedUp = false;
    await new Promise(resolve=>{
      A.onAuthStateChanged(auth, user=>{
        Sync.starting = false;
        // Coming back from Google's page, and any error it returned with.
        if(first && !user) A.getRedirectResult(auth, A.browserPopupRedirectResolver).catch(syncFail);
        first = false;
        onUser(user).then(startedUp ? null : resumeDeletion).catch(syncFail);
        startedUp = true;
        resolve();
      });
    });
  } finally { Sync.starting = false; }
}

export async function onUser(user){
  stopListening();
  sending.clear();
  Sync.user = user;
  Sync.linking = false;
  Sync.accountGone = false;
  if(user && !deletionUnderway()){
    Sync.error = '';
    if(!signedInAndLinked()) await linkDevice(user);
    if(Sync.user !== user || !signedInAndLinked()) return;
    listen();
    syncFlush();
  }
  repaint();
}

function onlyPlays(raw){
  try { const s = JSON.parse(raw); return !s || (!s.off && Object.keys(s).every(k=>['level', 'kind', 'off'].indexOf(k) >= 0)); } catch(e){ return false; }
}
// `plays` is whether games and practices count by themselves.
function localHasUserData(plays = true){
  return allLocalKeys().some(k=>{
    if(/^(check|swap|readiness):/.test(k)) return true;
    if(/^daystatus2:/.test(k)) return plays || !onlyPlays(localStorage.getItem('husky_' + k));
    const e = splitValue(k, localStorage.getItem('husky_' + k));
    return ['events', 'tests', 'activities', 'overload'].indexOf(k) >= 0 && !!e && Object.keys(e).length > 0;
  });
}

// First sign-in on this device for this account: decide whose data wins.
async function linkDevice(user){
  Sync.linking = true;
  repaint();
  try {
    // Asked of the server, never the offline cache: with no signal the cache would
    // make an account full of history look empty.
    const found = await Sync.fb.fs.getDocsFromServer(dataCollection(user.uid));
    const cloud = entriesIn(found);
    if(hasMarker(found)){
      const next = await host.choose('This account was being deleted', 'Its cloud data was deleted, but the account wasn\'t. You can finish deleting it, or start using it again.',
        [{ label:'Finish deleting', value:'finish', cls: 'do' }, { label:'Use this account again', value:'again', cls: 'plain' }]);
      if(Sync.user !== user) return;
      if(next === 'finish'){ finishOnThisDevice(user).catch(syncFail); return; }
      if(!await accountExists()){ host.toast('That account has already been deleted. You can sign in again to start a new one.', 'warn', 9000); return; }
      await cloudWrite([MARKER]);
    }
    let use = 'device';
    if(Object.keys(cloud).length){
      // Once the age is answered, games and practices alone are what setup asked on a new phone. They mustn't put an account's
      // history up for choice.
      if(!localHasUserData(!('adult' in settings))) use = 'cloud';
      else if(changedEntries(toDocs(snapshotLocalData()), cloud).length){
        use = await host.choose('Your cloud account already has training data',
          'This device also has its own saved data. Which copy should this device use?<br><br>' +
          '<b>Use cloud data</b> — pick this if you have been training on another device. This device\'s current data is replaced (a backup copy is kept on this device).<br><br>' +
          '<b>Replace cloud with this device</b> — pick this if this device has your real history. Your other devices switch to it.',
          [{label:'Use cloud data', value:'cloud', cls: 'do'}, {label:'Replace cloud with this device', value:'device', cls: 'plain'}]);
      }
    }
    // Signed out, or already linked from another tab, while the question was open.
    if(Sync.user !== user || signedInAndLinked() || deletionUnderway()) return;
    if(!stashLocalBackup('pre-sync')) exportBackup();
    if(use === 'cloud'){
      replaceLocalData(Object.assign({}, ...Object.keys(cloud).map(doc=> joinDoc(doc, cloud[doc]))));
      metaSet('outbox', []);
    } else {
      metaSet('outbox', changedEntries(toDocs(snapshotLocalData()), cloud));
    }
    metaSet('linkedUid', user.uid);
    if(use === 'cloud') await host.reloadAll();
  } finally { Sync.linking = false; }
}

// Firebase can take a while to load. `wanted` is asked once it has, so that Google's page never opens for someone who has gone on meanwhile.
export async function syncSignIn(wanted = ()=> true){
  await syncInit();
  if(!wanted()) return;
  const noSignal = ()=> host.toast('Signing in needs a connection. Try again when you have signal.', 'warn');
  if(Sync.auth ? navigator.onLine === false : Sync.available){ noSignal(); return; }
  if(!Sync.auth){ host.toast('Cloud sync is not available at this address.', 'warn'); return; }
  Sync.error = '';
  const A = Sync.fb.auth;
  const provider = new A.GoogleAuthProvider();
  try {
    if(navigator.standalone) await A.signInWithRedirect(Sync.auth, provider, A.browserPopupRedirectResolver);
    else await A.signInWithPopup(Sync.auth, provider, A.browserPopupRedirectResolver);
  } catch(e){
    if(e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')){
      await A.signInWithRedirect(Sync.auth, provider, A.browserPopupRedirectResolver);
      return;
    }
    if(e && (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request')) return;
    if(e && e.code === 'auth/network-request-failed'){ noSignal(); return; }
    // What Firebase says when Google's script can't load, on Wi-Fi that leads nowhere or with a blocker.
    if(e && e.code === 'auth/internal-error'){ console.error(e); host.toast('Google\'s sign-in could not open. Check your connection and try again.', 'warn'); return; }
    syncFail(e);
    host.toast('Sign-in failed: ' + Sync.error, 'error');
  }
}
// Signing out unlinks the device, which then carries on as one without an account.
export async function syncSignOut(){
  const n = getOutbox().length, wasSignedIn = !!Sync.user;
  if(n && !await host.choose('Some changes haven\'t uploaded yet',
    n + ' saved ' + (n === 1 ? 'item has' : 'items have') + ' not reached your account. Signed out, they stay on this device only. To keep them in your account, connect to the internet and wait for <b>Synced</b> first.',
    [{label: wasSignedIn ? 'Stay signed in' : 'Cancel', value:false, cls: 'do', out: true}, {label: wasSignedIn ? 'Sign out anyway' : 'Continue anyway', value:true, cls: 'plain'}])) return;
  await unlink();
  host.toast(wasSignedIn ? 'Signed out. Your data stays on this device.' : 'This device no longer syncs. Your data stays on it.');
}
// Signed out first. The other way round, a device that closed in between would be
// signed in but not linked, and would link itself and upload everything.
async function unlink(){
  stopListening();
  clearTimeout(Sync.flushTimer);
  sending.clear();
  if(Sync.auth) await Sync.fb.auth.signOut(Sync.auth);
  try { ['linkedUid', 'outbox', 'deleting'].forEach(k=> localStorage.removeItem('husky__' + k)); } catch(e){ console.error(e); }
  Sync.user = null;
  Sync.accountGone = false;
  Sync.error = Sync.refused = '';
  await host.historyLoaded();
  repaint();
}

window.addEventListener('online', ()=>{
  if(!Sync.auth) syncInit();
  else if(deletionUnderway()) resumeDeletion().catch(syncFail);
  else if(signedInAndLinked()){
    if(!Sync.stopListening) listen();
    syncFlush();
  }
  // A first sign-in that lost its connection is tried again.
  else if(Sync.user && !Sync.linking) onUser(Sync.user).catch(syncFail);
  repaint();
});
window.addEventListener('offline', repaint);
