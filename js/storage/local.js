// This device's saved data: reading and writing keys in localStorage, the
// device-only bookkeeping kept beside them, and copies of the whole lot.
import { mergeValue } from './cloud-docs.js';
import { host } from './host.js';
import { queueChange } from './sync.js';

// ---------- storage abstraction ----------
export const hasClaudeStorage = (typeof window !== 'undefined' && !!window.storage);

// A value that fails to parse is reset to its default rather than taking the
// whole app down, and the raw text is kept aside so nothing is silently lost.
export const corruptKeys = [];
export function safeParse(res, fallback, key, check){
  if(!res || res.value == null || res.value === '') return fallback;
  try {
    const v = JSON.parse(res.value);
    if(check && !check(v)) throw new Error('unexpected shape');
    return v;
  } catch(e){
    corruptKeys.push(key);
    if(!hasClaudeStorage){ try { localStorage.setItem('husky__corrupt_' + key + '_' + Date.now(), String(res.value)); } catch(_){} }
    return fallback;
  }
}

// What this tab last read or wrote for each key. The app keeps that in memory, so
// a save is compared with it, not with storage: another tab or device may have
// changed storage in between, and that must not look like something you deleted.
let lastRead = new Map();
export function forgetReads(){ lastRead = new Map(); }
export function readsAreStale(){
  for(const [key, text] of lastRead) if(localStorage.getItem('husky_' + key) !== text) return true;
  return false;
}

let lastStorageFailToast = 0;
export const storageAPI = {
  async get(key){
    if(hasClaudeStorage){
      try { return await window.storage.get(key, false); } catch(e){ return null; }
    } else {
      try {
        const v = localStorage.getItem('husky_' + key);
        lastRead.set(key, v);
        return v !== null ? { value: v } : null;
      } catch(e){ return null; }
    }
  },
  async set(key, value){
    if(hasClaudeStorage){
      try { return await window.storage.set(key, value, false); } catch(e){ console.error(e); return null; }
    }
    let before;
    try {
      const stored = localStorage.getItem('husky_' + key);
      before = lastRead.has(key) ? lastRead.get(key) : stored;
      localStorage.setItem('husky_' + key, stored === before ? value : mergeValue(key, before, value, stored));
    }
    catch(e){
      console.error(e);
      if(Date.now() - lastStorageFailToast > 10000){
        lastStorageFailToast = Date.now();
        host.toast('Could not save — browser storage is full or blocked. To download a backup, go to Today, tap the circle at the top right, then Sync and backup.', 'error');
      }
      return null;
    }
    lastRead.set(key, value);
    queueChange(key, before, value);
    return { value };
  },
  // An empty value reads back as "nothing stored" (see safeParse), which is
  // how the sandboxed storage forgets a key; localStorage removes it outright
  // and the sync queue uploads the removal.
  async remove(key){
    if(hasClaudeStorage) return this.set(key, '');
    let before;
    try { before = localStorage.getItem('husky_' + key); localStorage.removeItem('husky_' + key); } catch(e){ return null; }
    lastRead.set(key, null);
    queueChange(key, before, null);
    return true;
  }
};
// Keys with this prefix are device-local bookkeeping and never leave the device.
export const LOCAL_ONLY_PREFIX = 'husky__';

export function metaGet(k, fallback){
  try { const v = localStorage.getItem(LOCAL_ONLY_PREFIX + k); return v == null ? fallback : JSON.parse(v); }
  catch(e){ return fallback; }
}
export function metaSet(k, v){ try { localStorage.setItem(LOCAL_ONLY_PREFIX + k, JSON.stringify(v)); } catch(e){ console.error(e); } }
export function allLocalKeys(){
  const out = [];
  try {
    for(let i=0; i<localStorage.length; i++){
      const k = localStorage.key(i);
      if(k && k.indexOf('husky_') === 0 && k.indexOf(LOCAL_ONLY_PREFIX) !== 0) out.push(k.slice(6));
    }
  } catch(e){}
  return out;
}
export function snapshotLocalData(){
  const keys = {};
  allLocalKeys().forEach(k=>{ keys[k] = localStorage.getItem('husky_' + k); });
  return keys;
}
export function stashLocalBackup(label){
  const keys = snapshotLocalData();
  if(!Object.keys(keys).length) return true;
  try {
    localStorage.setItem(LOCAL_ONLY_PREFIX + 'backup_' + label, JSON.stringify({ savedAt: new Date().toISOString(), keys }));
    return true;
  } catch(e){ console.warn('Local backup failed', e); return false; }
}
// Strava support is gone, but its keys would still work there, so they go from settings and from the
// copies kept on this device: before a sign-in or a restore, and settings that couldn't be read.
export const isStravaKey = k => /^strava/.test(k);
const STRAVA_VALUE = /("strava\w*"\s*:\s*)(?:"(?:\\.|[^"\\])*(?:"|$)|[^,}\s]+)/g;
function withoutStravaKeys(name, text){
  if(name.indexOf('husky__corrupt_') === 0) return text.replace(STRAVA_VALUE, '$1""');
  const copy = JSON.parse(text);
  if(typeof copy.keys.settings2 !== 'string') return text;
  try {
    const saved = JSON.parse(copy.keys.settings2);
    Object.keys(saved).filter(isStravaKey).forEach(k=>{ delete saved[k]; });
    copy.keys.settings2 = JSON.stringify(saved);
  } catch(e){ copy.keys.settings2 = copy.keys.settings2.replace(STRAVA_VALUE, '$1""'); }
  return JSON.stringify(copy);
}
export function dropStravaCopies(){
  if(hasClaudeStorage) return;
  const names = [];
  try { for(let i=0; i<localStorage.length; i++) names.push(localStorage.key(i)); } catch(e){ return; }
  names.filter(n=> /^husky__(?:backup_|corrupt_settings2_)/.test(n)).forEach(n=>{
    try {
      const text = localStorage.getItem(n), next = /strava/.test(text) ? withoutStravaKeys(n, text) : text;
      if(next !== text) localStorage.setItem(n, next);
    } catch(e){ console.warn('Could not clean an old copy', e); }
  });
}
// Makes this device's saved data exactly `keys`. If the browser runs out of space
// part-way, the previous data is put back rather than leaving a mix, and it throws.
export function replaceLocalData(keys){
  const before = snapshotLocalData();
  const write = data=>{
    allLocalKeys().forEach(k=>{ if(!(k in data)) localStorage.removeItem('husky_' + k); });
    Object.keys(data).forEach(k=> localStorage.setItem('husky_' + k, data[k]));
  };
  try { write(keys); }
  catch(e){ try { write(before); } catch(_){} throw e; }
}
