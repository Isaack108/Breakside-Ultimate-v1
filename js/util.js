// Small helpers with no state: text escaping, shape checks and calendar dates.
// Dates are local YYYY-MM-DD strings; never make one with toISOString().

export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
export const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

// ---------- date utilities (real calendar dates, not a sealed Mon-Sun box) ----------
export function toISODate(d){ const y=d.getFullYear(), m=String(d.getMonth()+1).padStart(2,'0'), day=String(d.getDate()).padStart(2,'0'); return y+'-'+m+'-'+day; }
export function parseISODate(s){ const p=s.split('-').map(Number); return new Date(p[0], p[1]-1, p[2]); }
export function addDays(dateStr, n){ const d=parseISODate(dateStr); d.setDate(d.getDate()+n); return toISODate(d); }
export function daysBetween(a, b){ return Math.round((parseISODate(b) - parseISODate(a)) / 86400000); }
export function mondayOf(dateStr){ const d=parseISODate(dateStr); const dow=(d.getDay()+6)%7; d.setDate(d.getDate()-dow); return toISODate(d); }
export function formatShort(dateStr){ const d=parseISODate(dateStr); return d.toLocaleDateString(undefined,{weekday:'short', month:'short', day:'numeric'}); }
export function dayOfWeekName(dateStr){ const names=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']; return names[parseISODate(dateStr).getDay()]; }
export function weekDates(mondayStr){ const out=[]; for(let i=0;i<7;i++) out.push(addDays(mondayStr, i)); return out; }
