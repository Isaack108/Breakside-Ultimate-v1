// The day's parts on Today, one line each along the flight path, what opens inside one, and the
// main button that walks through them. js/engine/parts.js decides what a part is.
import { esc } from '../util.js';
import { checklistCache } from '../storage/state.js';
import { onDay } from '../engine/equipment.js';
import { PAIN_GATE_NOTE } from '../engine/speed.js';
import { returnNotes } from '../engine/time-away.js';
import { tickRows } from '../engine/week.js';
import { dayEndHtml, nextUp, tapped } from './day-end.js';
import { isOrderOnly, liftsALimit, mainAction, splitDose } from './day-words.js';
import { $, $$, toast } from './dom.js';
import { buzz, feelTap } from './haptics.js';
import { caution, icon, pillarIcon, pillarName } from './icons.js';
import { glideTo } from './motion.js';
import { restJustClosed } from './rest-timer.js';
import { openPart, openSwapSlotKey, setOpenPart, setOpenSwapSlotKey } from './view.js';
import { effortTip, howPanelInner, loggedHtml, logPanelInner, rowFacts, saveTypedSet, tip, wirePanels } from './workout-rows.js';

const partId = (d, p) => d.dateStr + ' ' + p.key;
// The part of this day that is open, or null. It is kept with its date, so another day starts closed.
export const openKey = (d, parts) => (parts.find(p=>partId(d, p) === openPart) || { key: null }).key;

// ---------- notes ----------
// What stays in sight without a tap, in full-strength text: what keeps a player safe, and anything
// about the order that isn't only about the order.
function notesOf(d, r, facts){
  // Beside the work itself, because the main button leaves this tick to the player.
  const gate = !facts.live || !liftsALimit(d, r) ? '' : r.catKey !== 'acceleration' ? (d.throwsOff === 'arm' ? '' : 'Tick these once they are done without pain.')
    : returnNotes(d.back).find(n=>/acceleration/.test(n)) || ((r.orderNote || '').includes(PAIN_GATE_NOTE) ? '' : PAIN_GATE_NOTE);
  // When to stop comes first, in bold, so that a longer note can't bury it.
  const stop = text => text ? { html: tip, text: esc(text).replace(/^Stop[^.]*\./, '<b>$&</b>') } : null;
  return [gate ? { html: caution, text: esc(gate) } : null, stop(facts.stop), stop(facts.stopThrow),
    facts.easedFor ? { html: caution, text: 'Lighter for your limit: ' + esc(facts.easedFor) } : null,
    facts.warmUp ? { html: caution, text: esc(facts.warmUp) } : null,
    r.orderNote && !isOrderOnly(r.orderNote) ? { html: tip, text: esc(r.orderNote) } : null].filter(Boolean);
}
// A group's notes say which drill each is for, unless it is for every one of them.
function groupNotes(d, p, facts){
  const all = p.rows.map((r, i)=>({ r, notes: notesOf(d, r, facts[i]) })), said = new Set();
  return all.flatMap(({ r, notes })=>notes.map(n=>{
    const shared = all.every(x=>x.notes.some(m=>m.text === n.text)), text = shared ? n.text : '<b>' + esc(r.ex.name) + ':</b> ' + n.text;
    if(said.has(text)) return '';
    said.add(text);
    return n.html(text);
  })).join('');
}

// ---------- a line ----------
const bigNumber = (big, small) => big || small ? '<span class="number">' + esc(big) + (small ? '<small>' + esc(small) + '</small>' : '') + '</span>' : '';
const doseHtml = vol => { const { big, unit } = splitDose(vol); return bigNumber(big, unit); };
const nameHtml = (name, done) => '<b>' + (done ? '<span class="struck">' + esc(name) + '</span>' : esc(name)) + '</b>';
const NAMED = 2;   // drills of a group that its line names
function groupDetail(p){
  const names = p.rows.map(r=>r.ex.name), more = names.length - NAMED;
  return names.slice(0, more === 1 ? NAMED + 1 : NAMED).join(', ') + (more > 1 ? ', and ' + more + ' more' : '');
}
const tickHtml = (role, cls, label, state, inside, next) => '<div class="tick' + cls + (next ? ' next' : '') + '" data-role="' + role + '" role="checkbox" tabindex="0" aria-checked="' + state + '" aria-label="' + esc(label) + ' done"' +
  (next ? ' data-next="' + esc(next) + '"' : '') + '>' + inside + '</div>';
export const shownIf = on => ' style="display:' + (on ? 'block' : 'none') + '"';

// What opens under an exercise: a part of its own shows it all at once, with its weights.
function insideHtml(d, r, rows, facts, open){
  return '<div class="inside">' + (r.orderNote && isOrderOnly(r.orderNote) ? tip(esc(r.orderNote)) : '') +
    '<p class="quiet">' + pillarName(r.color) + '<br>' + esc(r.ex.ben) + (r.advanced ? ' <span class="tag">Advanced</span>' : '') + (facts.trimmedFrom ? '<br>Trimmed from ' + esc(facts.trimmedFrom) : '') + '</p>' +
    (facts.loggable ? '<div data-load-panel="' + r.slotKey + '" data-exid="' + r.ex.id + '"' + (open ? ' data-shown' : '') + '>' + logPanelInner(d, r, facts) + '</div>' : '') +
    '<div data-swap-panel="' + r.slotKey + '">' + howPanelInner(d, r, rows, facts) + '</div></div>';
}
function drillHtml(d, r, rows, facts){
  const key = d.dateStr + ' drill ' + r.slotKey, open = openSwapSlotKey === r.slotKey, { rest } = splitDose(facts.shownVol);
  return '<div class="drill" data-part="' + key + '" data-ticked="' + !!r.checked + '" data-is="' + r.ex.id + '" data-slot="' + r.slotKey + '">' +
    '<div class="line">' + tickHtml('drill-tick', '', r.ex.name, !!r.checked, icon('check', 's')) +
      '<button type="button" class="line-open" data-role="drill-open" aria-expanded="' + open + '"><span class="line-name">' + nameHtml(r.ex.name, r.checked) + (rest ? '<span class="quiet">' + esc(rest) + '</span>' : '') + '</span>' + doseHtml(facts.shownVol) + '</button></div>' +
    '<div class="line-notes">' + notesOf(d, r, facts).map(n=>n.html(n.text)).join('') + '</div>' +
    '<div data-fold="how ' + key + '"' + shownIf(open) + '>' + insideHtml(d, r, rows, facts, open) + '</div></div>';
}
function partHtml(d, p, rows, next){
  const key = partId(d, p), open = key === openPart, done = p.done === p.total, group = p.total > 1, first = p.rows[0], facts = p.rows.map(r=>rowFacts(d, r)), one = facts[0];
  const dose = splitDose(one.shownVol), named = first.ex.name.toLowerCase().endsWith(p.name.toLowerCase()) ? '' : first.ex.name;
  const detail = group ? groupDetail(p) : [named, dose.rest].filter(Boolean).join(', ');
  const size = group ? (p.done && !done ? bigNumber(String(p.done), 'of ' + p.total) : bigNumber(String(p.total), p.key.indexOf('landings') === 0 ? 'drills' : 'moves')) : doseHtml(one.shownVol);
  const notes = group ? (open ? '' : groupNotes(d, p, facts)) : notesOf(d, first, one).map(n=>n.html(n.text)).join('') + effortTip(d, first, one) + loggedHtml(one);
  return '<li class="stop' + (done ? ' done' : '') + '" data-part="' + key + '" data-key="' + p.key + '" data-ticked="' + done + '" data-is="' + p.rows.map(r=>r.ex.id).join(' ') + '">' +
    '<div class="line">' + tickHtml('part-tick', ' node', p.name, done ? 'true' : p.done ? 'mixed' : 'false', done ? icon('check') : pillarIcon(first.color), next ? key : '') +
      '<button type="button" class="line-open" data-role="part-open" aria-expanded="' + open + '"><span class="line-name">' + nameHtml(p.name, done) + (detail ? '<span class="quiet">' + esc(detail) + '</span>' : '') + '</span>' + size + '</button></div>' +
    '<div class="line-notes">' + notes + '</div>' +
    '<div data-fold="part ' + key + '"' + shownIf(open) + '>' + (group ? p.rows.map((r, i)=>drillHtml(d, r, rows, facts[i])).join('') : insideHtml(d, first, rows, one, open)) + '</div></li>';
}
export const partsListHtml = (d, rows, parts) => onDay(d.dateStr, ()=>{
  const next = nextUp(d, rows);
  return (parts.length ? '<ol class="stops">' + parts.map(p=>partHtml(d, p, rows, p.rows.some(r=>r.slotKey === next))).join('') + '</ol>' : '<p class="quiet">No standalone tasks today.</p>') + dayEndHtml(d, rows);
});

// ---------- taps ----------
const DOCK_AND_TABS = 160;   // px at the bottom of the screen that the main button and the tabs cover
function bringIn(box, key){
  const el = $$('.stop', box).find(x=>x.dataset.key === key), at = el && el.getBoundingClientRect();
  if(at && (at.top < 0 || at.bottom > window.innerHeight - DOCK_AND_TABS)) glideTo(el);
}
async function tick(d, rows, picked, on){
  buzz('tick');
  if(on) await saveTypedSet();
  await tickRows(d, rows, picked, on);
  if(on) tapped(d.dateStr);
}
function wireTick(el, act){
  el.onkeydown = e=>{ if(e.key === ' ' || e.key === 'Enter'){ e.preventDefault(); el.click(); } };
  el.onclick = act;
  feelTap(el);
}
export function wirePartsList(box, d, rows, parts, redraw){
  const isOn = r => (checklistCache[d.dateStr] || new Set()).has(r.slotKey);
  $$('.stop', box).forEach(el=>{
    const p = parts.find(x=>x.key === el.dataset.key);
    wireTick($('[data-role="part-tick"]', el), async ()=>{
      const left = p.rows.filter(r=>!isOn(r)), on = left.length > 0;
      await tick(d, rows, on ? left : p.rows, on);
      // One tap here clears what may have been ticked one by one.
      if(!on && p.total > 1) toast(p.name + ' unticked. Tap here to undo.', 'info', 6000, async ()=>{ await tick(d, rows, p.rows, true); await redraw(); });
      await redraw();
    });
    $('[data-role="part-open"]', el).onclick = async ()=>{
      setOpenPart(partId(d, p) === openPart ? null : partId(d, p));
      setOpenSwapSlotKey(null);
      await redraw();
    };
  });
  $$('.drill', box).forEach(el=>{
    const slotKey = el.dataset.slot, own = rows.filter(r=>r.slotKey === slotKey);
    wireTick($('[data-role="drill-tick"]', el), async ()=>{ await tick(d, rows, own, !isOn(own[0])); await redraw(); });
    $('[data-role="drill-open"]', el).onclick = async ()=>{ setOpenSwapSlotKey(openSwapSlotKey === slotKey ? null : slotKey); await redraw(); };
  });
  wirePanels(box, d, rows, redraw);
}

// ---------- the main button ----------
export function mainButtonHtml(d, parts){
  const act = mainAction(d, parts, openKey(d, parts));
  return act ? '<div class="dock"><button type="button" class="button main" id="day-main">' + esc(act.label) + '</button></div>' : '';
}
// Its words can change under a finger: after a tap, or when another device's ticks arrive. A tap in the first
// half second after that does nothing, so it can't mark a part the player hasn't seen. Nor does one right after
// the rest timer closes, because its Stop button is in the same place.
const SETTLES = 500;
let says = null, settled = true, settling = 0;
export function wireMainButton(el, d, rows, parts, redraw){
  const button = $('#day-main', el), act = mainAction(d, parts, openKey(d, parts)), now = act ? d.dateStr + act.key + act.label : null;
  if(now !== says){
    settled = says === null;
    says = now;
    clearTimeout(settling);
    if(!settled) settling = setTimeout(()=>{ settled = true; }, SETTLES);
  }
  if(!button || !act) return;
  if(act.does === 'tick') feelTap(button);
  button.onclick = async ()=>{
    if(!settled || restJustClosed) return;
    settled = false;
    const p = parts.find(x=>x.key === act.key), next = parts.find(x=>x.key === (act.does === 'tick' ? act.next : act.key));
    if(act.does === 'tick') await tick(d, rows, p.rows.filter(r=>!r.checked), true);
    setOpenPart(next ? partId(d, next) : null);
    setOpenSwapSlotKey(null);
    await redraw();
    if(next) bringIn(el, next.key);
  };
}
