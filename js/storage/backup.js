// Backup files: download everything on this device, or replace it from a file.
import { esc, isObj, toISODate } from '../util.js';
import { docOf, splitValue } from './cloud-docs.js';
import { host } from './host.js';
import {
  hasClaudeStorage, LOCAL_ONLY_PREFIX, metaSet, replaceLocalData, snapshotLocalData, stashLocalBackup
} from './local.js';
import { queueReplacement, syncLinked } from './sync.js';

// ---------- backup / restore ----------
export function downloadJson(obj, filename){
  const blob = new Blob([JSON.stringify(obj, null, 1)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 1500);
}
export function exportBackup(){
  if(hasClaudeStorage){ host.toast('Backup download works when the app is opened in a normal browser.', 'warn'); return; }
  downloadJson({ app:'husky-pipeline', version:1, exportedAt:new Date().toISOString(), keys: snapshotLocalData() },
    'breakside-backup-' + toISODate(new Date()) + '.json');
  metaSet('lastBackupAt', Date.now());
}
// The saved items in a backup file as { key: text }, or null if it isn't one.
// Files from "Download backup" name keys without the husky_ prefix. Files made with
// the browser-console method the README used to describe have it on every key, and
// also hold this app's device-only bookkeeping (husky__...), which is left out.
export function readBackup(data){
  const raw = isObj(data) && isObj(data.keys) ? data.keys : data;
  if(!isObj(raw)) return null;
  let names = Object.keys(raw);
  const prefixed = names.filter(k=> k.indexOf('husky_') === 0).length;
  if(prefixed && prefixed !== names.length) return null;
  if(prefixed) names = names.filter(k=> k.indexOf(LOCAL_ONLY_PREFIX) !== 0);
  const keys = {};
  names.forEach(k=>{ keys[prefixed ? k.slice(6) : k] = raw[k]; });
  names = Object.keys(keys);
  // Anything the app could not read back would be reset to empty, so refuse it now.
  if(names.some(k=> !k || k.charAt(0) === '_' || typeof keys[k] !== 'string' || splitValue(k, keys[k]) === null)) return null;
  // It has to hold something of ours. Any other file would replace everything with nothing.
  return names.some(k=> docOf(k) !== 'other') ? keys : null;
}
export async function importBackup(file){
  let data;
  try { data = JSON.parse(await file.text()); }
  catch(e){ host.toast('That file is not a valid backup (could not read it as JSON).', 'error'); return; }
  const kv = readBackup(data);
  if(!kv){
    host.toast('That file does not look like a Breakside backup. Nothing was changed.', 'error');
    return;
  }
  const n = Object.keys(kv).length;
  const ok = await host.choose('Restore this backup?',
    'This replaces all data on this device' + (syncLinked() ? ' <b style="color:var(--ink)">and in your cloud account</b>' : '') +
    ' with the ' + n + ' saved items in the file' + (data.exportedAt ? ' (exported ' + esc(String(data.exportedAt).slice(0,10)) + ')' : '') +
    '. A copy of the current data is kept on this device first.',
    [{label:'Restore', value:true, cls:'save'}, {label:'Cancel', value:false, cls:'cancel'}]);
  if(!ok) return;
  if(!stashLocalBackup('pre-import')) exportBackup();
  const before = snapshotLocalData();
  try { replaceLocalData(kv); }
  catch(e){
    console.error(e);
    await host.reloadAll();
    host.toast('Restore failed: this browser ran out of storage space. Your previous data was put back.', 'error');
    return;
  }
  queueReplacement(before, kv);
  await host.reloadAll();
  host.toast('Backup restored.', 'success');
}
