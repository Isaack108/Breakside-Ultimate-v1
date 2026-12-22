// This device's saved data: reading and writing keys in localStorage, the
// device-only bookkeeping kept beside them, and copies of the whole lot.
import { host } from './host.js';
import { markDirty } from '../app.js';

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

let lastStorageFailToast = 0;
export const storageAPI = {
  async get(key){
    if(hasClaudeStorage){
      try { return await window.storage.get(key, false); } catch(e){ return null; }
    } else {
      try {
        const v = localStorage.getItem('husky_' + key);
        return v !== null ? { value: v } : null;
      } catch(e){ return null; }
    }
  },
  async set(key, value){
    if(hasClaudeStorage){
      try { return await window.storage.set(key, value, false); } catch(e){ console.error(e); return null; }
    }
    try { localStorage.setItem('husky_' + key, value); }
    catch(e){
      console.error(e);
      if(Date.now() - lastStorageFailToast > 10000){
        lastStorageFailToast = Date.now();
        host.toast('Could not save — browser storage is full or blocked. Download a backup from Athlete → Data & Sync.', 'error');
      }
      return null;
    }
    markDirty(key);
    return { value };
  },
  // An empty value reads back as "nothing stored" (see safeParse), which is
  // how the sandboxed storage forgets a key; localStorage removes it outright
  // and the sync queue uploads the removal.
  async remove(key){
    if(hasClaudeStorage) return this.set(key, '');
    try { localStorage.removeItem('husky_' + key); } catch(e){ return null; }
    markDirty(key);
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
export function deviceId(){
  let id = metaGet('deviceId', null);
  if(!id){ id = 'dev_' + Math.random().toString(36).slice(2) + Date.now().toString(36); metaSet('deviceId', id); }
  return id;
}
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
