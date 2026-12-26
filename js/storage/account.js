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
  cloudWrite, connectEmulators, dataCollection, hasMarker, MARKER, onUser, PROJECT_ID, queueReplacement, stopListening, Sync,
  syncFail, syncState
} from './sync.js';

const RECORD = 'husky__deleting';
const SIGN_IN_LASTS = 15 * 60000, WAIT = 30000;

export function deletionRecord(){
  const r = metaGet('deleting', null);
  return r && r.step ? r : null;
}
// True from the first moment the cloud data may be going. Read from storage each time, so it holds in every tab.
export function deletionUnderway(){ const r = deletionRecord(); return !!r && r.step !== 'signIn'; }
function setStep(record, step){ metaSet('deleting', Object.assign({}, record, { step, at: Date.now() })); host.paintSync(); }
function forgetDeletion(){ try { localStorage.removeItem(RECORD); } catch(e){ console.error(e); } }

const NOTHING_DELETED = 'Nothing was deleted.';
const googleIdOf = user=> ((user.providerData || []).find(p=> p.providerId === 'google.com') || {}).uid || '';
const wait = ms=> new Promise(r=> setTimeout(r, ms));
function within(work, ms){
  return Promise.race([work, wait(ms).then(()=>{ throw new Error('it took too long'); })]);
}
// One tab at a time. In the others this does nothing.
function alone(work){
  if(!navigator.locks) return work();
  return navigator.locks.request('breakside-deleting', { ifAvailable: true }, lock=> lock ? work() : undefined);
}

// ---------- signing in again ----------
// On a second Firebase app, so the main sign-in is never at risk. One at a time:
// null while a question or Google's window is already open.
let secondOpen = false;
function openSecond(){
  if(secondOpen) return null;
  secondOpen = true;
  const { app: P, auth: A, fs: F } = Sync.fb;
  const app = P.initializeApp(Sync.auth.app.options, 'delete-account');
  const auth = A.initializeAuth(app, { persistence: A.inMemoryPersistence, popupRedirectResolver: A.browserPopupRedirectResolver });
  const db = F.initializeFirestore(app, {});
  connectEmulators(auth, db);
  return { auth, db, close: ()=>{ secondOpen = false; return P.deleteApp(app).catch(()=>{}); } };
}
async function askGoogle(second){
  const A = Sync.fb.auth, provider = new A.GoogleAuthProvider();
  provider.setCustomParameters(Sync.user && Sync.user.email ? { login_hint: Sync.user.email } : { prompt: 'select_account' });
  // Google's page takes over from here; resumeDeletion() carries on when it comes back.
  const leave = async ()=>{ await A.signInWithRedirect(second.auth, provider); return new Promise(()=>{}); };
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
export async function deleteAccount(){
  const before = deletionRecord(), user = Sync.user;
  const finishing = deletionUnderway();
  if(!Sync.auth || navigator.onLine === false){
    host.toast('Deleting your account needs a connection. Try again when you have signal.', 'warn');
    return;
  }
  if(!finishing && syncState() !== 'synced'){
    host.toast('Wait until it says Synced, then try again. This device needs your newest data first.', 'warn');
    return;
  }
  // Ready before the question, so the tap on its button can open Google's window.
  const second = openSecond();
  if(!second) return;
  let record = before;
  if(!finishing){
    const choice = await host.choose('Delete your account?',
      'This deletes your account and all your training data in the cloud. It can\'t be undone.<br><br>' +
      '<b style="color:var(--ink)">First, open Breakside on your other devices</b> and wait for Synced. They keep their own copy and stop syncing.<br><br>' +
      'You can also download a backup from this card first. Google will ask you to sign in again.',
      [{ label:'Cancel', value:'', cls:'save' }, { label:'Delete account, keep data on this device', value:'keep', cls:'cancel' },
        { label:'Delete account and data on this device', value:'wipe', cls:'cancel' }]);
    if(!choice){ second.close(); return; }
    record = { uid: user.uid, google: googleIdOf(user), wipe: choice === 'wipe' };
    setStep(record, 'signIn');
  }
  await signInAndDelete(second, record, ()=> askGoogle(second), finishing);
}
// For an account whose data went but whose deletion failed, signed in to again.
export function finishOnThisDevice(user){
  metaSet('deleting', { uid: user.uid, google: googleIdOf(user), wipe: false, step: 'account', at: Date.now() });
  return deleteAccount();
}

function signInAndDelete(second, record, signIn, finishing){
  return alone(async ()=>{
    const stop = message=>{
      if(!finishing) forgetDeletion();
      host.paintSync();
      host.toast(message + ' ' + (finishing ? 'The account has not been deleted yet.' : NOTHING_DELETED), 'warn', 8000);
    };
    try {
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
      if(!finishing && !await syncedSoon()) return stop('This device hasn\'t synced yet.');
      host.toast('Deleting your account…');
      setStep(record, 'data');
      stopListening();
      if(!await deleteCloudData(second, record)) return;
      setStep(record, 'account');
      try { await within(A.deleteUser(cred.user), WAIT); }
      catch(e){
        // Already gone: an earlier try worked, and only its answer was lost.
        if(['auth/user-token-expired', 'auth/user-not-found'].indexOf(e && e.code) < 0){
          console.error(e);
          host.paintSync();
          host.toast('Your cloud data is deleted, but the account isn\'t yet. Tap Finish deleting to try again.', 'error', 9000);
          return;
        }
      }
      cleanUp(record);
    } catch(e){ syncFail(e); }
  }).finally(second.close);
}
async function syncedSoon(){
  for(const end = Date.now() + WAIT; Date.now() < end; await wait(200)) if(syncState() === 'synced') return true;
  return false;
}

// Returns true once the server confirms that only the marker is left.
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
  try { return await within(work, WAIT); }
  catch(e){
    console.error(e);
    // It may still have worked. Only the server can say, once the attempt is over.
    try {
      await within(work.catch(()=>{}), 5000);
      say(record, hasMarker(await within(F.getDocsFromServer(all), 10000)));
    } catch(_){
      host.paintSync();
      host.toast('We couldn\'t confirm what was deleted. The app checks again when you have signal.', 'error', 9000);
    }
    return false;
  }
}
function say(record, gone){
  if(gone){
    setStep(record, 'account');
    host.toast('Your cloud data is deleted, but the account isn\'t yet. Open Athlete → Data & Sync to finish.', 'error', 9000);
  } else {
    forgetDeletion();
    host.toast('Your account couldn\'t be deleted. ' + NOTHING_DELETED, 'error', 9000);
    if(Sync.user) onUser(Sync.user).catch(syncFail);
  }
}

// Whenever Firebase starts, a connection returns or the player asks.
export async function resumeDeletion(){
  const record = deletionRecord();
  if(!record || !Sync.auth) return;
  if(record.step === 'signIn'){
    // Only a page that has just come back from Google has an answer. A record left
    // by a closed window is dropped, but not while another tab is still asking.
    if(Date.now() - record.at > SIGN_IN_LASTS){ forgetDeletion(); return; }
    let free = !navigator.locks;
    if(navigator.locks) await navigator.locks.request('breakside-deleting', { ifAvailable: true }, lock=>{ free = !!lock; });
    if(!free) return;
    const second = openSecond();
    if(second) await signInAndDelete(second, record, ()=> Sync.fb.auth.getRedirectResult(second.auth), false);
  } else if(record.step === 'data' && Sync.user && Sync.user.uid === record.uid){
    await alone(async ()=>{
      let found;
      try { found = await within(Sync.fb.fs.getDocsFromServer(dataCollection(record.uid)), WAIT); }
      catch(e){ console.error(e); return; }
      say(record, hasMarker(found));
    });
  }
}

// The account stays, and this device's data goes back up.
export async function keepAccount(){
  const record = deletionRecord();
  if(!record) return;
  if(Sync.user && Sync.user.uid === record.uid) await cloudWrite([MARKER]);
  forgetDeletion();
  queueReplacement({}, snapshotLocalData());
  await onUser(Sync.user);
  host.toast('Your account stays. This device\'s data is uploading again.', 'success', 8000);
}

// ---------- this device ----------
export async function deleteDeviceData(){
  if(!await host.choose('Delete all data on this device?',
    'This deletes your training history, check-ins, settings and saved copies from this browser. It can\'t be undone. Download a backup first if you might want them again.',
    [{ label:'Cancel', value:false, cls:'save' }, { label:'Delete everything here', value:true, cls:'cancel' }])) return;
  cleanUp({ wipe: true, deviceOnly: true });
}
// The rest waits for a fresh page: nothing is in memory then to save it all again.
function cleanUp(record){
  setStep(record, 'cleanup');
  location.reload();
}
// Runs before the app reads any saved data. Returns what to tell the player.
export async function finishCleanUp(){
  const record = deletionRecord();
  if(!record || record.step !== 'cleanup') return '';
  await Promise.race([clearFirebase(), wait(3000)]).catch(e=> console.warn('Firebase\'s copies were not cleared', e));
  const ours = [];
  for(let i = 0; i < localStorage.length; i++) ours.push(localStorage.key(i));
  ours.filter(k=> k !== RECORD && (record.wipe ? k.indexOf('husky_') === 0 : ['husky__linkedUid', 'husky__outbox'].indexOf(k) >= 0))
    .forEach(k=> localStorage.removeItem(k));
  forgetDeletion();   // last, so closing the app part-way starts this again
  return record.deviceOnly ? 'All data on this device is deleted.'
    : record.wipe ? 'Your account, your cloud data and the data on this device are deleted.'
    : 'Your account and cloud data are deleted. Your data stays on this device.';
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
  if(now ? now.step === 'cleanup' : /"step":"cleanup"/.test(e.oldValue || '')){ location.reload(); return; }
  if(now && now.step !== 'signIn') stopListening();
  else if(!now && Sync.user) onUser(Sync.user).catch(syncFail);
  host.paintSync();
});
