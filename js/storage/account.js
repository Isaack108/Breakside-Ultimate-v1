// Deleting an account and its cloud data, or this device's data.
//
// Another device, another tab or this one could put the cloud copy back, and the
// app can close or lose signal at any point. So the step reached is kept on the
// device (husky__deleting), nothing syncs from the 'data' step on, and an empty
// marker document is left behind to tell the player's other devices.
//
//   signIn    asking Google who this is; nothing has changed yet
//   data      deleting the cloud data
//   account   that is done, and only the empty account is left
//   cleanup   the account has gone; tidied when the app next starts
import { host } from './host.js';
import { metaGet, metaSet, snapshotLocalData } from './local.js';
import {
  cloudWrite, connectEmulators, dataCollection, hasMarker, MARKER, onUser, PROJECT_ID, queueReplacement, recheckHistory,
  stopListening, Sync, syncFail
} from './sync.js';

const RECORD = 'husky__deleting';
const SIGN_IN_LASTS = 15 * 60000, WAIT = 30000;

export function deletionRecord(){
  const r = metaGet('deleting', null);
  return r && r.step ? r : null;
}
// True from the first moment the cloud data may be going. Read from storage each time, so it holds in every tab.
export function deletionUnderway(){ const r = deletionRecord(); return !!r && r.step !== 'signIn'; }
// False if this device had no room to save it. Then nothing may be deleted: nothing would stop the data coming back.
function setStep(record, step){
  metaSet('deleting', Object.assign({}, record, { step, at: Date.now() }));
  host.paintSync();
  const saved = deletionRecord();
  return !!saved && saved.step === step;
}
function forgetDeletion(){ try { localStorage.removeItem(RECORD); } catch(e){ console.error(e); } }

const NOTHING_DELETED = 'Nothing was deleted.';
const NO_ROOM = 'This device\'s storage is full, so the app can\'t do this safely.';
const GONE = ['auth/user-token-expired', 'auth/user-not-found'];
const online = ()=> navigator.onLine !== false;
const googleIdOf = user=> ((user.providerData || []).find(p=> p.providerId === 'google.com') || {}).uid || '';
const wait = ms=> new Promise(r=> setTimeout(r, ms));
function within(work, ms){
  return Promise.race([work, wait(ms).then(()=>{ throw new Error('it took too long'); })]);
}
// One tab at a time, and one question or Google window at a time in each.
let busy = false;
async function alone(work, ifNot = ()=>{}){
  if(busy) return ifNot();
  busy = true;
  try {
    if(!navigator.locks) return await work();
    return await navigator.locks.request('breakside-deleting', { ifAvailable: true }, lock=> lock ? work() : ifNot());
  } finally { busy = false; }
}

// ---------- signing in again ----------
// On a second Firebase app, so the main sign-in is never at risk.
function openSecond(){
  const { app: P, auth: A, fs: F } = Sync.fb;
  const app = P.initializeApp(Sync.auth.app.options, 'delete-account');
  const auth = A.initializeAuth(app, { persistence: A.inMemoryPersistence, popupRedirectResolver: A.browserPopupRedirectResolver });
  const db = F.initializeFirestore(app, {});
  connectEmulators(auth, db);
  return { auth, db, close: ()=> P.deleteApp(app).catch(()=>{}) };
}
async function askGoogle(second){
  const A = Sync.fb.auth, provider = new A.GoogleAuthProvider();
  provider.setCustomParameters(Sync.user && Sync.user.email ? { login_hint: Sync.user.email } : { prompt: 'select_account' });
  // Google's page takes over from here; resumeDeletion() carries on when it comes back.
  // If the player comes back to this same page instead, they didn't sign in.
  const leave = ()=> new Promise((done, failed)=>{
    window.addEventListener('pageshow', ()=> done(null), { once: true });
    document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState === 'visible') done(null); });
    A.signInWithRedirect(second.auth, provider).catch(failed);
  });
  if(navigator.standalone) return leave();
  try { return await A.signInWithPopup(second.auth, provider); }
  catch(e){
    const code = e && e.code;
    if(code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') return leave();
    if(code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return null;
    throw e;
  }
}

// ---------- deleting ----------
export function deleteAccount(){
  return alone(async ()=>{
    // Read here, inside the lock: another tab may have moved on.
    const finishing = deletionUnderway(), user = Sync.user;
    if(!Sync.auth || !online()){
      host.toast('Deleting your account needs a connection. Try again when you have signal.', 'warn');
      return;
    }
    if(!finishing && Sync.loaded !== 'server'){
      host.toast('This device is still loading your newest data. Try again when it says Synced.', 'warn');
      return;
    }
    // Ready before the question, so the tap on its button can open Google's window.
    const second = openSecond();
    try {
      let record = deletionRecord();
      if(!finishing){
        const choice = await host.choose('Delete your account?',
          'This deletes your account and all your training data in the cloud. It can\'t be undone.<br><br>' +
          '<b>First, open Breakside on your other devices</b> and wait for Synced. They keep their own copy and stop syncing.<br><br>' +
          'You can also download a backup first, from Backup in You. Google will ask you to sign in again.',
          [{ label:'Cancel', value:'', cls:'save' }, { label:'Delete account, keep data on this device', value:'keep', cls:'cancel' },
            { label:'Delete account and data on this device', value:'wipe', cls:'cancel' }]);
        if(!choice || Sync.user !== user) return;
        record = { uid: user.uid, google: googleIdOf(user), wipe: choice === 'wipe' };
        if(!setStep(record, 'signIn')){ host.toast(NO_ROOM + ' ' + NOTHING_DELETED, 'error'); return; }
      }
      await signInAndDelete(second, record, ()=> askGoogle(second), finishing);
    } finally { second.close(); }
  }, ()=> host.toast('Your account is already being deleted, here or in another tab.', 'warn'));
}
// For an account whose data went but whose deletion failed, signed in to again.
export function finishOnThisDevice(user){
  metaSet('deleting', { uid: user.uid, google: googleIdOf(user), wipe: false, step: 'account', at: Date.now() });
  return deleteAccount();
}

async function signInAndDelete(second, record, signIn, finishing){
  const stop = message=>{
    if(!finishing) forgetDeletion();
    host.paintSync();
    host.toast(message + ' ' + (finishing ? 'The account has not been deleted yet.' : NOTHING_DELETED), 'warn', 8000);
  };
  let cred;
  try { cred = await signIn(); }
  catch(e){ console.error(e); return stop('Google sign-in didn\'t work.'); }
  if(!cred) return stop('You didn\'t sign in.');
  const A = Sync.fb.auth;
  if(cred.user.uid !== record.uid){
    // Signing in may have just made an empty account. It isn't wanted.
    if((A.getAdditionalUserInfo(cred) || {}).isNewUser) await A.deleteUser(cred.user).catch(e=> console.error(e));
    // The same Google account under a new ID: the old account had already gone.
    if(finishing && record.google && googleIdOf(cred.user) === record.google) return cleanUp(record);
    return stop('That is a different Google account.');
  }
  if(!finishing && !await newestDataHere()) return stop('This device hasn\'t got your newest data yet.');
  host.toast('Deleting your account…');
  if(!setStep(record, 'data')) return stop(NO_ROOM);
  stopListening();
  if(!await deleteCloudData(second, record)) return;
  setStep(record, 'account');
  try { await within(A.deleteUser(cred.user), WAIT); }
  catch(e){
    // Already gone: an earlier try worked, and only its answer was lost.
    if(GONE.indexOf(e && e.code) < 0){
      console.error(e);
      host.paintSync();
      host.toast('Your cloud data is deleted, but we couldn\'t confirm that the account is. Tap Finish deleting to try again.', 'error', 9000);
      return;
    }
  }
  cleanUp(record);
}
// The server is asked again: the app may have been asleep since it last was.
async function newestDataHere(){
  recheckHistory();
  for(const end = Date.now() + WAIT; Date.now() < end; await wait(200)) if(Sync.loaded === 'server' && online()) return true;
  return false;
}

// Returns true once the server confirms that only the marker is left.
let attempt = Promise.resolve();   // settles once nothing sent from here can still arrive
async function deleteCloudData(second, record){
  const F = Sync.fb.fs, all = F.collection(second.db, 'users', record.uid, 'data');
  const work = (async ()=>{
    // Saves already handed to Firestore would land after the deletion.
    if(Sync.user) await F.waitForPendingWrites(Sync.db);
    for(let tries = 0; tries < 4; tries++){
      const found = await F.getDocsFromServer(all);
      if(found.size === 1 && hasMarker(found)) return true;
      // A transaction, because an ordinary write with no signal is kept and sent later. All or nothing.
      await F.runTransaction(second.db, async tx=>{
        found.forEach(d=>{ if(d.id !== MARKER) tx.delete(d.ref); });
        tx.set(F.doc(all, MARKER), { e: {} });
      }, { maxAttempts: 1 });
    }
    throw new Error('another device keeps uploading');
  })();
  attempt = work.catch(()=>{});
  try { return await within(work, WAIT); }
  catch(e){
    console.error(e);
    // It may still have worked. Only the server can say, once the attempt is over.
    try {
      await within(attempt, 5000);
      say(record, hasMarker(await within(F.getDocsFromServer(all), 10000)));
    } catch(_){
      host.paintSync();
      host.toast('We couldn\'t confirm what was deleted. The app keeps checking while it is open.', 'error', 9000);
      setTimeout(resumeDeletion, 10000);
    }
    return false;
  }
}
function say(record, gone){
  if(gone){
    setStep(record, 'account');
    host.toast('Your cloud data is deleted, but maybe not the account. To finish, go to Today, tap the circle at the top right, then Account and sync.', 'error', 9000);
  } else {
    forgetDeletion();
    host.toast('Your account couldn\'t be deleted. ' + NOTHING_DELETED, 'error', 9000);
    if(Sync.user) onUser(Sync.user).catch(syncFail);
  }
}

// Whenever Firebase starts, a connection returns or the player asks.
export function resumeDeletion(){
  return alone(async ()=>{
    const record = deletionRecord();
    if(!record || !Sync.auth) return;
    if(record.step === 'signIn'){
      // Only a page that has just come back from Google has an answer. A record left
      // by a closed window is dropped. Another tab that is still asking holds the lock.
      if(Date.now() - record.at > SIGN_IN_LASTS){ forgetDeletion(); return; }
      const second = openSecond();
      try { await signInAndDelete(second, record, ()=> Sync.fb.auth.getRedirectResult(second.auth), false); }
      finally { second.close(); }
    } else if(record.step === 'data' && Sync.user && Sync.user.uid === record.uid){
      let gone;
      try {
        await within(attempt, 5000);
        gone = hasMarker(await within(Sync.fb.fs.getDocsFromServer(dataCollection(record.uid)), WAIT));
      } catch(e){ console.warn(e); setTimeout(resumeDeletion, 15000); return; }
      say(record, gone);
    }
  });
}

// Whether the account a device is signed in to still exists. Throws with no signal.
export async function accountExists(){
  try { await Sync.auth.currentUser.reload(); return true; }
  catch(e){ if(GONE.indexOf(e && e.code) >= 0) return false; throw e; }
}
// The account stays. This device's data goes back up, unless another device has
// started the account again since: then the player chooses, as on a first sign-in.
export function keepAccount(){
  return alone(async ()=>{
    const record = deletionRecord(), user = Sync.user;
    if(!record || !user || user.uid !== record.uid) return;
    if(!await accountExists()){ cleanUp(Object.assign({}, record, { wipe: false })); return; }
    const emptied = hasMarker(await within(Sync.fb.fs.getDocsFromServer(dataCollection(user.uid)), WAIT));
    if(emptied){
      await cloudWrite([MARKER]);
      queueReplacement({}, snapshotLocalData());
    } else ['linkedUid', 'outbox'].forEach(k=> localStorage.removeItem('husky__' + k));
    forgetDeletion();
    await onUser(user);
    if(emptied) host.toast('Your account stays, and this device\'s data is uploading again. Other devices that stopped need to sign in again.', 'success', 9000);
  });
}

// ---------- this device ----------
export async function deleteDeviceData(){
  if(!await host.choose('Delete all data on this device?',
    'This deletes your training history, check-ins, settings and saved copies from this browser. It can\'t be undone. Download a backup first if you might want them again.',
    [{ label:'Cancel', value:false, cls:'save' }, { label:'Delete everything here', value:true, cls:'cancel' }])) return;
  // These copies are going anyway, and the record needs room.
  for(const k of Object.keys(localStorage)) if(/^husky__(backup|corrupt)_/.test(k)) localStorage.removeItem(k);
  cleanUp({ wipe: true, deviceOnly: true });
}
// The rest waits for a fresh page: nothing is in memory then to save it all again.
function cleanUp(record){
  const id = Math.random();   // tells this deletion from an earlier or later one
  if(!setStep(Object.assign({}, record, { id }), 'cleanup') && record.deviceOnly){
    host.toast(NO_ROOM + ' ' + NOTHING_DELETED, 'error', 9000);
    return;
  }
  // Kept for this tab, because another open tab may clear up first.
  if((deletionRecord() || {}).id === id){
    try { sessionStorage.setItem(NEWS, JSON.stringify({ id, text: deletedNews(record) })); } catch(e){ console.warn(e); }
  }
  location.reload();
}
const NEWS = 'husky__deletedNews';
const deletedNews = record=> record.deviceOnly ? 'All data on this device is deleted.'
  : record.wipe ? 'Your account, your cloud data and the data on this device are deleted.'
  : 'Your account and cloud data are deleted. Your data stays on this device.';
function takeNews(){
  try { const news = JSON.parse(sessionStorage.getItem(NEWS)); sessionStorage.removeItem(NEWS); return news || {}; }
  catch(e){ return {}; }
}
// The ID of the deletion this page started after. A signal about any other means the data here is out of date.
let startedAfter = null;
// Runs before the app reads any saved data. Returns what to tell the player.
export async function finishCleanUp(){
  const record = deletionRecord(), news = takeNews();
  if(!record || record.step !== 'cleanup'){
    startedAfter = news.id || null;
    return news.text || '';
  }
  startedAfter = record.id;
  await Promise.race([clearFirebase(), wait(3000)]).catch(e=> console.warn('Firebase\'s copies were not cleared', e));
  // Another tab may have finished during that wait, and the player logged something new.
  const now = deletionRecord();
  if(!now || now.step !== 'cleanup' || now.id !== record.id) return deletedNews(record);
  const ours = [];
  for(let i = 0; i < localStorage.length; i++) ours.push(localStorage.key(i));
  ours.filter(k=> k !== RECORD && (record.wipe ? k.indexOf('husky_') === 0 : ['husky__linkedUid', 'husky__outbox'].indexOf(k) >= 0))
    .forEach(k=> localStorage.removeItem(k));
  forgetDeletion();   // last, so closing the app part-way starts this again
  return deletedNews(record);
}
// Firebase's own copies: the offline cache of the cloud data, and the sign-in.
async function clearFirebase(){
  [localStorage, sessionStorage].forEach(store=>{
    const names = [];
    for(let i = 0; i < store.length; i++) names.push(store.key(i));
    names.filter(k=> /^(firebase:|firestore_)/.test(k)).forEach(k=> store.removeItem(k));
  });
  const listed = indexedDB.databases ? (await indexedDB.databases()).map(d=> d.name) : [];
  const names = new Set(listed.filter(n=> /^(firebase|firestore\/)/.test(n))
    .concat('firebaseLocalStorageDb', 'firebase-heartbeat-database', 'firestore/[DEFAULT]/' + PROJECT_ID + '/main'));
  // Another open tab can hold one up. It is deleted once that tab lets go.
  await Promise.all(Array.from(names, name=> new Promise(done=>{
    const r = indexedDB.deleteDatabase(name);
    r.onsuccess = r.onerror = ()=> done();
  })));
}

// What another tab on this device does about it.
window.addEventListener('storage', e=>{
  if(e.key !== RECORD) return;
  const now = deletionRecord();
  let about = now;
  if(!now) try { about = JSON.parse(e.oldValue); } catch(err){ /* no record to go by */ }
  if(about && about.step === 'cleanup'){
    if(about.id !== startedAfter) location.reload();   // this page's own can arrive late, and would lose its message
    return;
  }
  if(now && now.step !== 'signIn') stopListening();
  else if(!now && Sync.user) onUser(Sync.user).catch(syncFail);
  host.paintSync();
});
