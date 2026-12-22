// Backup files: download everything on this device, or replace it from a file.
import { esc, isObj, toISODate } from '../util.js';
import { host } from './host.js';
import { allLocalKeys, hasClaudeStorage, metaSet, snapshotLocalData, stashLocalBackup } from './local.js';
import { markDirty, Sync } from './sync.js';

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
export async function importBackup(file){
  let data;
  try { data = JSON.parse(await file.text()); }
  catch(e){ host.toast('That file is not a valid backup (could not read it as JSON).', 'error'); return; }
  const kv = isObj(data) && isObj(data.keys) ? data.keys : data;
  if(!isObj(kv) || !Object.keys(kv).length || Object.keys(kv).some(k=> typeof kv[k] !== 'string' || k.charAt(0) === '_')){
    host.toast('That file does not look like a Breakside backup.', 'error');
    return;
  }
  const n = Object.keys(kv).length;
  const ok = await host.choose('Restore this backup?',
    'This replaces all data on this device' + (Sync.user ? ' <b style="color:var(--ink)">and in your cloud account</b>' : '') +
    ' with the ' + n + ' saved items in the file' + (data.exportedAt ? ' (exported ' + esc(String(data.exportedAt).slice(0,10)) + ')' : '') +
    '. A copy of the current data is kept on this device first.',
    [{label:'Restore', value:true, cls:'save'}, {label:'Cancel', value:false, cls:'cancel'}]);
  if(!ok) return;
  if(!stashLocalBackup('pre-import')) exportBackup();
  const before = snapshotLocalData();
  try {
    allLocalKeys().forEach(k=>{ if(!(k in kv)){ localStorage.removeItem('husky_' + k); markDirty(k); } });
    Object.keys(kv).forEach(k=>{ localStorage.setItem('husky_' + k, kv[k]); markDirty(k); });
  } catch(e){
    // Out of space part-way through: put the previous data back rather than
    // leaving a half-restored mix of the two.
    console.error(e);
    try {
      allLocalKeys().forEach(k=>{ if(!(k in before)) localStorage.removeItem('husky_' + k); });
      Object.keys(before).forEach(k=>{ localStorage.setItem('husky_' + k, before[k]); markDirty(k); });
    } catch(_){}
    await host.reloadAll();
    host.toast('Restore failed: this browser ran out of storage space. Your previous data was put back.', 'error');
    return;
  }
  await host.reloadAll();
  host.toast('Backup restored.', 'success');
}
