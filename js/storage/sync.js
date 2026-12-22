// Optional cloud sync: Google sign-in and a Firestore copy of this device's keys.
// Everything works without it. Changes queue here and upload when they can.
import { isObj } from '../util.js';
import { exportBackup } from './backup.js';
import { host } from './host.js';
import { allLocalKeys, deviceId, hasClaudeStorage, metaGet, metaSet, stashLocalBackup } from './local.js';

// ---------- cloud sync (optional: Google sign-in + Firestore) ----------
// Paste the firebaseConfig object from the Firebase console here to enable
// sync on every device that loads this file. It identifies the project; it is
// not a secret. Access is enforced by the Firestore security rules (README).
export const FIREBASE_CONFIG = null;
const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';

export const Sync = { state:'off', detail:'', user:null, fb:null, auth:null, db:null, col:null, unsub:null,
  authWired:false, flushing:false, flushTimer:null, retryTimer:null, reloadTimer:null };
function getDirty(){ return metaGet('dirty', []); }
// Changes are only queued once this device is linked to an account, so a
// device that never signs in does not accumulate an ever-growing queue.
export function markDirty(key){
  if(hasClaudeStorage || key.indexOf('/') >= 0 || !metaGet('linkedUid', null)) return;
  const d = getDirty();
  if(d.indexOf(key) < 0){ d.push(key); metaSet('dirty', d); }
  scheduleFlush();
}
export function scheduleFlush(delay){
  clearTimeout(Sync.flushTimer);
  Sync.flushTimer = setTimeout(()=>{ syncFlush(); }, delay == null ? 800 : delay);
}
export function syncConfig(){ return FIREBASE_CONFIG || metaGet('firebaseConfig', null); }
// Accepts either JSON or the JS object literal the Firebase console shows.
export function parseFirebaseConfig(text){
  const out = {};
  const re = /["']?(\w+)["']?\s*:\s*["']([^"']+)["']/g;
  let m;
  while((m = re.exec(text))) out[m[1]] = m[2];
  return (out.apiKey && out.authDomain && out.projectId && out.appId) ? out : null;
}

function setSyncState(state, detail){
  Sync.state = state;
  Sync.detail = detail || '';
  host.paintSync();
}
export function syncFail(e){
  console.error(e);
  const code = (e && e.code) || '';
  const msg = code.indexOf('permission-denied') >= 0 ? 'permission denied — check the Firestore security rules in the README'
    : code === 'auth/unauthorized-domain' ? 'this web address is not in Firebase Auth → Settings → Authorized domains'
    : (e && e.message) || String(e);
  setSyncState(navigator.onLine === false ? 'offline' : 'error', msg);
}

export async function syncInit(){
  if(hasClaudeStorage){ setSyncState('off'); return; }
  const cfg = syncConfig();
  if(!cfg){ setSyncState('unconfigured'); return; }
  if(location.protocol === 'file:'){
    setSyncState('error', 'sign-in needs the app served over http(s), not opened as a file');
    return;
  }
  setSyncState('connecting');
  try {
    if(!Sync.fb){
      const mods = await Promise.all(['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(f=>import(FIREBASE_SDK + f)));
      Sync.fb = { app: mods[0], auth: mods[1], fs: mods[2] };
      const fbApp = Sync.fb.app.initializeApp(cfg);
      Sync.auth = Sync.fb.auth.getAuth(fbApp);
      Sync.db = Sync.fb.fs.getFirestore(fbApp);
    }
    if(!Sync.authWired){
      Sync.authWired = true;
      Sync.fb.auth.onAuthStateChanged(Sync.auth, user=>{
        if(user) syncOnSignIn(user).catch(syncFail);
        else { syncStopListening(); Sync.user = null; Sync.col = null; setSyncState('signed-out'); }
      });
      Sync.fb.auth.getRedirectResult(Sync.auth).catch(syncFail);
    }
  } catch(e){ syncFail(e); }
}

export async function syncSignIn(){
  if(!Sync.auth){ await syncInit(); if(!Sync.auth) return; }
  const A = Sync.fb.auth;
  const provider = new A.GoogleAuthProvider();
  try {
    if(navigator.standalone) await A.signInWithRedirect(Sync.auth, provider);
    else await A.signInWithPopup(Sync.auth, provider);
  } catch(e){
    if(e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')){
      await A.signInWithRedirect(Sync.auth, provider);
      return;
    }
    if(e && (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request')) return;
    syncFail(e);
    host.toast('Sign-in failed: ' + Sync.detail, 'error');
  }
}
export async function syncSignOut(){
  syncStopListening();
  await Sync.fb.auth.signOut(Sync.auth);
  host.toast('Signed out. Your data stays on this device.');
}

function localHasUserData(){
  return allLocalKeys().some(k=>{
    if(/^(check|swap|readiness|daystatus2):/.test(k)) return true;
    let v = null;
    try { v = JSON.parse(localStorage.getItem('husky_' + k)); } catch(e){ return false; }
    if(k === 'events' || k === 'tests' || k === 'activities') return Array.isArray(v) && v.length > 0;
    if(k === 'overload') return isObj(v) && Object.keys(v).length > 0;
    return false;
  });
}

async function syncOnSignIn(user){
  Sync.user = user;
  setSyncState('syncing');
  const F = Sync.fb.fs;
  Sync.col = F.collection(Sync.db, 'users', user.uid, 'kv');
  if(metaGet('linkedUid', null) !== user.uid){
    // First sign-in on this device for this account: decide whose data wins.
    const snap = await F.getDocs(Sync.col);
    const remote = {};
    let maxT = 0;
    snap.forEach(ds=>{
      const v = ds.data();
      const t = v.t && v.t.toMillis ? v.t.toMillis() : 0;
      if(t > maxT) maxT = t;
      remote[ds.id] = v.v == null ? null : String(v.v);
    });
    const remoteLive = Object.keys(remote).filter(k=>remote[k] != null);
    let mode = 'upload';
    if(remoteLive.length){
      mode = !localHasUserData() ? 'cloud' : await host.choose('Your cloud account already has training data',
        'This device also has its own saved data. Which copy should this device use?<br><br>' +
        '<b style="color:var(--ink)">Use cloud data</b> — pick this if you have been training on another device. This device\'s current data is replaced (a backup copy is kept on this device).<br><br>' +
        '<b style="color:var(--ink)">Replace cloud with this device</b> — pick this if this device has your real history. Your other devices switch to it.',
        [{label:'Use cloud data', value:'cloud', cls:'save'}, {label:'Replace cloud with this device', value:'upload', cls:'cancel'}]);
    }
    if(!stashLocalBackup('pre-sync')) exportBackup();
    if(mode === 'cloud'){
      allLocalKeys().forEach(k=>{ if(remote[k] == null) localStorage.removeItem('husky_' + k); });
      remoteLive.forEach(k=>{ localStorage.setItem('husky_' + k, remote[k]); });
      metaSet('dirty', []);
    } else {
      // Cloud-only keys are queued too; they flush as tombstones (v:null).
      const local = allLocalKeys();
      metaSet('dirty', local.concat(remoteLive.filter(k=>local.indexOf(k) < 0)));
    }
    metaSet('lastPull_' + user.uid, maxT);
    metaSet('linkedUid', user.uid);
    if(mode === 'cloud') await host.reloadAll();
  }
  syncListen();
  await syncFlush();
  if(Sync.state === 'syncing' && !Sync.flushing) setSyncState('synced');
}

export function syncListen(){
  syncStopListening();
  const F = Sync.fb.fs;
  const uid = Sync.user.uid;
  const since = metaGet('lastPull_' + uid, 0);
  const q = F.query(Sync.col, F.where('t', '>', F.Timestamp.fromMillis(since)), F.orderBy('t'));
  Sync.unsub = F.onSnapshot(q, snap=>{
    let lastPull = metaGet('lastPull_' + uid, 0);
    let changed = false;
    const dirty = getDirty();
    const me = deviceId();
    snap.docChanges().forEach(ch=>{
      if(ch.type === 'removed' || ch.doc.metadata.hasPendingWrites) return;
      const data = ch.doc.data();
      const t = data.t && data.t.toMillis ? data.t.toMillis() : 0;
      if(!t) return;
      if(t > lastPull) lastPull = t;
      // Our own echo, or a key with a local edit still waiting to upload (that edit wins).
      if(data.d === me || dirty.indexOf(ch.doc.id) >= 0) return;
      const lk = 'husky_' + ch.doc.id;
      const cur = localStorage.getItem(lk);
      if(data.v == null){ if(cur != null){ localStorage.removeItem(lk); changed = true; } }
      else if(cur !== String(data.v)){ localStorage.setItem(lk, String(data.v)); changed = true; }
    });
    metaSet('lastPull_' + uid, lastPull);
    if(changed){
      clearTimeout(Sync.reloadTimer);
      Sync.reloadTimer = setTimeout(()=>{ host.reloadAll().catch(e=>console.error(e)); }, 400);
    }
    if(!Sync.flushing && !getDirty().length && Sync.state !== 'synced') setSyncState('synced');
  }, syncFail);
}
function syncStopListening(){ if(Sync.unsub){ Sync.unsub(); Sync.unsub = null; } }

async function syncFlush(){
  if(!Sync.user || !Sync.col || Sync.flushing) return;
  const dirty = getDirty();
  if(!dirty.length) return;
  Sync.flushing = true;
  setSyncState('syncing');
  const F = Sync.fb.fs;
  const me = deviceId();
  try {
    const sent = {};
    for(let i=0; i<dirty.length; i+=400){
      const batch = F.writeBatch(Sync.db);
      dirty.slice(i, i+400).forEach(k=>{
        const v = localStorage.getItem('husky_' + k);
        sent[k] = v;
        batch.set(F.doc(Sync.col, k), { v: v, t: F.serverTimestamp(), d: me });
      });
      await batch.commit();
    }
    // Anything edited again while the upload was in flight stays queued.
    const still = getDirty().filter(k=> !(k in sent) || localStorage.getItem('husky_' + k) !== sent[k]);
    metaSet('dirty', still);
    Sync.flushing = false;
    if(still.length) scheduleFlush(300);
    else setSyncState('synced');
  } catch(e){
    Sync.flushing = false;
    syncFail(e);
    clearTimeout(Sync.retryTimer);
    Sync.retryTimer = setTimeout(()=>{ syncFlush(); }, 20000);
  }
}
window.addEventListener('online', ()=>{
  if(Sync.user){ setSyncState('syncing'); scheduleFlush(0); }
  // Opened with no connection, the sync library never loaded: try again now.
  else if(!Sync.fb && !hasClaudeStorage && syncConfig()) syncInit();
});
window.addEventListener('offline', ()=>{ if(Sync.user) setSyncState('offline'); });
