// How saved data is laid out in Firestore. No state and no Firebase here: this
// only translates between the app's keys and cloud documents.
//
// Each document under users/{uid}/data is a map of entry -> JSON text. A save
// writes only the entries that changed, so two devices that log different days
// both keep their work. Days are grouped by month, so opening the app reads about
// 25 documents after a year instead of thousands (the free plan counts reads).
//
//   days-2026-03   check:2026-03-09, plan:2026-03-09, readiness:2026-03-09, ...
//   compliance     one entry per date; the same for the other MAP_KEYS
//   events         one entry per item id; the same for the other LIST_KEYS
//   other          every other key, as it is
import { isObj } from '../util.js';

const DAY_KEY = /^(?:check|swap|daystatus2|readiness|plan):(\d{4}-\d{2})-\d{2}$/;
const DAY_LISTS = /^check:/;
const MAP_KEYS = ['settings2', 'compliance', 'overload', 'lockedDays', 'lockedDayPrescriptions', 'daySubstitutions'];
const LIST_KEYS = ['events', 'tests', 'activities'];

function parsed(text){ try { return JSON.parse(text); } catch(e){ return undefined; } }

// The document a key is saved in.
export function docOf(key){
  const day = DAY_KEY.exec(key);
  if(day) return 'days-' + day[1];
  return MAP_KEYS.indexOf(key) >= 0 || LIST_KEYS.indexOf(key) >= 0 ? key : 'other';
}

// A key's saved text as { entry: text }, or null if it can't be read. Nothing
// saved (null) is no entries.
export function splitValue(key, text){
  if(text == null) return {};
  const doc = docOf(key);
  if(doc === 'other') return { [key]: String(text) };
  const v = parsed(text);
  const out = {};
  if(doc !== key){
    if(!(DAY_LISTS.test(key) ? Array.isArray(v) : v === null || isObj(v))) return null;
    out[key] = String(text);
  } else if(MAP_KEYS.indexOf(key) >= 0){
    if(!isObj(v)) return null;
    Object.keys(v).forEach(k=>{ out[k] = JSON.stringify(v[k]); });
  } else {
    if(!Array.isArray(v)) return null;
    v.forEach((item, i)=>{ out[isObj(item) && item.id ? String(item.id) : 'item' + i] = JSON.stringify(item); });
  }
  return out;
}

// The reverse for one document: { key: text }. An entry that isn't valid JSON is
// left out rather than making the whole key unreadable.
export function joinDoc(doc, entries){
  const names = Object.keys(entries);
  if(!names.length) return {};
  if(MAP_KEYS.indexOf(doc) >= 0){
    const map = {};
    names.sort().forEach(k=>{ const v = parsed(entries[k]); if(v !== undefined) map[k] = v; });
    return { [doc]: JSON.stringify(map) };
  }
  if(LIST_KEYS.indexOf(doc) >= 0){
    const when = item => String((item && (item.date || item.start)) || '');
    const list = names.sort().map(k=>parsed(entries[k])).filter(v=>v !== undefined);
    list.sort((a, b)=> when(a).localeCompare(when(b)));
    return { [doc]: JSON.stringify(list) };
  }
  const out = {};
  names.forEach(k=>{ out[k] = entries[k]; });
  return out;
}

// Every key's text as { doc: { entry: text } }. Keys that can't be read are left out.
export function toDocs(keys){
  const docs = {};
  Object.keys(keys).forEach(key=>{
    const entries = splitValue(key, keys[key]);
    if(entries && Object.keys(entries).length) docs[docOf(key)] = Object.assign(docs[docOf(key)] || {}, entries);
  });
  return docs;
}

// The entries that differ between two sets of documents, as 'doc/entry'.
export function changedEntries(before, after){
  const out = [];
  Object.keys(Object.assign({}, before, after)).forEach(doc=>{
    const a = before[doc] || {}, b = after[doc] || {};
    Object.keys(Object.assign({}, a, b)).forEach(entry=>{ if(a[entry] !== b[entry]) out.push(doc + '/' + entry); });
  });
  return out;
}

// Puts one device's change to a key onto newer text for the same key: whatever
// went from `before` to `after` is applied to `current`, and the rest is kept.
export function mergeValue(key, before, after, current){
  const a = splitValue(key, before), b = splitValue(key, after), c = splitValue(key, current);
  if(!a || !b || !c) return after;
  Object.keys(Object.assign({}, a, b)).forEach(entry=>{
    if(a[entry] === b[entry]) return;
    if(b[entry] === undefined) delete c[entry]; else c[entry] = b[entry];
  });
  const text = joinDoc(docOf(key), c)[key];
  return text === undefined ? after : text;
}
