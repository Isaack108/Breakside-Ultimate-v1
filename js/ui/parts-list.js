// The day's parts on Today, one line each along the flight path, what opens inside one, and the
// main button, which opens the player. js/engine/parts.js decides what a part is.
import { esc } from '../util.js';
import { GAME_LEVELS } from '../data.js';
import { checklistCache, readinessCache, todayStr } from '../storage/state.js';
import { levelSet } from '../engine/calendar.js';
import { onDay } from '../engine/equipment.js';
import { isTournament, laterGamesText } from '../engine/practice.js';
import { hasSoreSpot, isEasyScale } from '../engine/readiness.js';
import { PAIN_GATE_NOTE } from '../engine/speed.js';
import { returnNotes } from '../engine/time-away.js';
import { tickRows } from '../engine/week.js';
import { scoreOn } from '../engine/scoring.js';
import { effortOn, openEffort, saveEffort } from './day-effort.js';
import { asksForWork, isBeforeSession, isSkippedToday, kindOfDay, nextOf, opensDay, sessionOver, tapped, workLeft } from './day-end.js';
import { isOrderOnly, liftsALimit, mainAction, offPath, splitDose } from './day-words.js';
import { $, $$, ignoreNextTap, offerUndo, toast } from './dom.js';
import { exerciseKey, openExercise, refreshExercise } from './exercise-sheet.js';
import { buzz, feelTap } from './haptics.js';
import { caution, icon, pillarIcon } from './icons.js';
import { setsSoFar } from './player-sets.js';
import { restJustClosed, restStartHtml } from './rest-timer.js';
import { glideTo, tappedThrough } from './motion.js';
import { dayPanel } from './panels.js';
import { openPart, setOpenPart } from './view.js';
import { effortTip, loggedHtml, logPanelInner, rowFacts, saveTypedSet, tip, wirePanels } from './workout-rows.js';

const partId = (d, p) => d.dateStr + ' ' + p.key;
// The part of this day that is open, or null. It is kept with its date, so another day starts closed.
export const openKey = (d, parts) => (parts.find(p=>partId(d, p) === openPart) || { key: null }).key;

// ---------- notes ----------
// What stays in sight without a tap, in full-strength text: what keeps a player safe, and anything
// about the order that isn't only about the order.
// When to stop comes first, in bold, so that a longer note can't bury it.
export const stopNote = text => text ? { html: tip, text: esc(text).replace(/^Stop[^.]*\./, '<b>$&</b>') } : null;
export function notesOf(d, r, facts){
  // Beside the work itself. The player asks about it before it ticks the work, and shows the note again there.
  const gate = !facts.live || !liftsALimit(d, r) ? '' : r.catKey !== 'acceleration' ? (d.throwsOff === 'arm' ? '' : 'Tick these once they are done without pain.')
    : returnNotes(d.back).find(n=>/acceleration/.test(n)) || ((r.orderNote || '').includes(PAIN_GATE_NOTE) ? '' : PAIN_GATE_NOTE);
  const order = offPath(r.orderNote || '');
  return [gate ? { html: caution, text: esc(gate), gate: true } : null, stopNote(facts.stop), stopNote(facts.stopThrow),
    // Why it is less, and not what to do: no triangle.
    facts.easedFor ? { html: tip, text: 'Lighter for your limit: ' + esc(facts.easedFor) } : null,
    facts.warmUp ? { html: caution, text: esc(facts.warmUp) } : null,
    order && !isOrderOnly(order) ? { html: tip, text: esc(order) } : null].filter(Boolean);
}
// A group's notes say which drill each is for, unless it is for every one of them.
function groupNotes(d, p, facts){
  const all = p.rows.map((r, i)=>({ r, notes: notesOf(d, r, facts[i]) })), said = new Set();
  return all.flatMap(({ r, notes })=>notes.map(n=>{
    const shared = /^If your team /.test(n.text) || all.every(x=>x.notes.some(m=>m.text === n.text)), text = shared ? n.text : '<b>' + esc(r.ex.name) + ':</b> ' + n.text;
    if(said.has(text)) return '';
    said.add(text);
    return n.html(text);
  })).join('');
}

// ---------- a line ----------
// Every row on every list is the same: the name with one smaller line under it, and in a column of its own the number with
// its unit under that. The column is as wide as the longest dose (--dose), so names wrap beside it and never move it.
const bigNumber = (big, small) => big || small ? '<span class="number">' + esc(big) + (small ? '<small>' + esc(small) + '</small>' : '') + '</span>' : '';
// How many a group has, or how far it is.
export const groupSizeHtml = (key, done, total) => done && done < total ? bigNumber(String(done), 'of ' + total + ' done') : bigNumber(String(total), key.indexOf('landings') === 0 ? 'drills' : 'moves');
export const doseHtml = vol => { const { big, unit } = splitDose(vol); return bigNumber(big, unit); };
const nameHtml = (name, done) => '<b>' + (done ? '<span class="struck">' + esc(name) + '</span>' : esc(name)) + '</b>';
const NAMED = 2;   // drills of a group that its line names
function groupDetail(p){
  const names = p.rows.map(r=>r.ex.name), more = names.length - NAMED;
  return names.slice(0, more === 1 ? NAMED + 1 : NAMED).join(', ') + (more > 1 ? ', and ' + more + ' more' : '');
}
const tickHtml = (role, cls, label, state, inside, next) => '<div class="tick' + cls + (next ? ' next' : '') + '" data-role="' + role + '" role="checkbox" tabindex="0" aria-checked="' + state + '" aria-label="' + esc(label) + ' done"' +
  (next ? ' data-next="' + esc(next) + '"' : '') + '>' + inside + '</div>';
export const SKIPPED = 'skipped today';
export const shownIf = on => ' style="display:' + (on ? 'block' : 'none') + '"';

// What opens under a part that is one exercise: what is used during the work. The rest is in its sheet.
function insideHtml(d, r, facts, open){
  const rest = restStartHtml(r.ex, r.color);
  return '<div class="inside">' +
    (facts.loggable ? '<div data-load-panel="' + r.slotKey + '" data-exid="' + r.ex.id + '"' + (open ? ' data-shown' : '') + '>' + logPanelInner(d, r, facts) + '</div>' : '') +
    (rest ? '<div class="acts">' + rest + '</div>' : '') +
    '<button type="button" class="row tap" data-role="exercise-open" data-exercise="' + exerciseKey(d, r) + '" data-slot="' + r.slotKey + '" aria-haspopup="dialog"><span class="main"><b>How to do it</b><span class="quiet">' +
      (facts.live ? 'Swap it, or skip it if it hurts' : 'Or swap it') + '</span></span>' + icon('chevron-right') + '</button></div>';
}
// A drill of a group, here and in the player. Its name opens its sheet.
export function drillHtml(d, r, facts){
  const key = d.dateStr + ' drill ' + r.slotKey, { rest } = splitDose(facts.shownVol);
  return '<div class="drill" data-part="' + key + '" data-ticked="' + !!r.checked + '" data-is="' + r.ex.id + '" data-dose="' + esc(facts.shownVol) + '" data-slot="' + r.slotKey + '">' +
    '<div class="line">' + tickHtml('drill-tick', '', r.ex.name, !!r.checked, icon('check', 's')) +
      '<button type="button" class="line-open" data-role="exercise-open" data-exercise="' + exerciseKey(d, r) + '" data-slot="' + r.slotKey + '" aria-haspopup="dialog"><span class="line-name">' + nameHtml(r.ex.name, r.checked) + [rest, isSkippedToday(d, r) ? SKIPPED : ''].filter(Boolean).map(t=>'<span class="quiet">' + esc(t) + '</span>').join('') + '</span>' + doseHtml(facts.shownVol) + '</button></div>' +
    '<div class="line-notes">' + notesOf(d, r, facts).map(n=>n.html(n.text)).join('') + '</div></div>';
}
// `after` is optional work, off the path. What is done and closed says no more than its name, its dose and its weights.
function partHtml(d, p, { next, after }){
  const key = partId(d, p), open = key === openPart, done = p.done === p.total, group = p.total > 1, first = p.rows[0], facts = p.rows.map(r=>rowFacts(d, r)), one = facts[0];
  const dose = splitDose(one.shownVol), detail = group ? groupDetail(p) : [after ? 'Optional' : p.when, setsSoFar(d, first, one.shownVol) || dose.rest, isSkippedToday(d, first) ? SKIPPED : ''].filter(Boolean).join(', ');
  const size = group ? (!p.done && isBeforeSession(p) ? bigNumber(String(p.minutes), 'min') : groupSizeHtml(p.key, p.done, p.total)) : doseHtml(one.shownVol);
  const notes = done && !open ? loggedHtml(one) : group ? (open ? '' : groupNotes(d, p, facts)) : notesOf(d, first, one).map(n=>n.html(n.text)).join('') + effortTip(d, first, one) + loggedHtml(one);
  return '<li class="stop' + (done ? ' done' : '') + (after ? ' after' : '') + '" data-part="' + key + '" data-key="' + p.key + '" data-ticked="' + done + '" data-is="' + p.rows.map(r=>r.ex.id).join(' ') + '"' + (group ? '' : ' data-dose="' + esc(one.shownVol) + '"') + '>' +
    '<div class="line">' + tickHtml('part-tick', ' node', p.name, done ? 'true' : p.done ? 'mixed' : 'false', done ? icon('check') : pillarIcon(first.color), next ? key : '') +
      '<button type="button" class="line-open" data-role="part-open" aria-expanded="' + open + '"><span class="line-name">' + nameHtml(p.name, done) + (detail ? '<span class="quiet">' + esc(detail) + '</span>' : '') + '</span>' + size + '</button></div>' +
    '<div class="line-notes">' + notes + '</div>' +
    '<div data-fold="part ' + key + '"' + shownIf(open) + '>' + (group ? p.rows.map((r, i)=>drillHtml(d, r, facts[i])).join('') : insideHtml(d, first, one, open)) + '</div></li>';
}
// A stop on the path that isn't the app's to tick: the practice or game itself, or the next session.
// `ticks` makes its circle one to tap.
export const stopHtml = (key, mark, name, detail, { next, done, ticks } = {}) => '<li class="stop mark' + (done ? ' done' : '') + '" data-part="' + key + '" data-ticked="' + !!done + '">' +
  '<div class="line">' + (ticks ? tickHtml('session-tick', ' node', name, !!done, done ? icon('check') : mark, next ? key : '') : '<span class="node' + (next ? ' next' : '') + '"' + (next ? ' data-next="' + key + '"' : '') + '>' + (done ? icon('check') : mark) + '</span>') +
  '<div class="line-name"><b>' + esc(name) + '</b>' + (detail ? '<span class="quiet">' + esc(detail) + '</span>' : '') + '</div></div></li>';
// The practice, the game or a tournament's later games, or '' where there is nothing to say about them.
function sessionHtml(d, rows, said, next){
  const key = d.dateStr + ' session', mark = icon(d.session === 'game' ? 'trophy' : 'calendar', 's'), done = said || (scoreOn(d.dateStr) || {}).status === 'played';
  // With this advice nothing here may say how hard to play, or to run. Work ticked before the check-in stays in `rows`.
  const walks = isEasyScale(d.readinessScale.scale) || hasSoreSpot(d), level = levelSet(d.dateStr);
  if(kindOfDay(d) === 'event' || isTournament(d)){
    const later = walks ? '' : laterGamesText(rows, !!d.back && !!d.back.hurt);
    return later && stopHtml(key, mark, 'Later games', later, { next });
  }
  return stopHtml(key, mark, d.session === 'game' ? 'Game' : 'Practice', walks || !level ? '' : GAME_LEVELS[level].abbr + '. Your main training of the day.', { next, done, ticks: d.dateStr === todayStr });
}
// On an Easy day nothing has been started on, the easy work and resting are offered side by side, looking the same.
const offersRest = (d, parts) => kindOfDay(d) === 'easy' && !openKey(d, parts) && !parts.some(p=>p.done);
// The day along its path: what comes before the session, the session, what comes after it, and then optional
// recovery, off the path. Whatever isn't optional is always on it.
export const partsListHtml = (d, rows, parts) => onDay(d.dateStr, ()=>{
  const opens = opensDay(d, parts), own = parts.filter(p=>!p.optional), at = own.filter(isBeforeSession).length;
  const path = opens ? [opens].concat(own) : own, cut = at + (opens ? 1 : 0), rest = parts.filter(p=>path.indexOf(p) < 0), over = sessionOver(d, parts);
  // Between the warm-up and the work after it, what comes next is the session itself.
  // How hard it was says that it was played. That changes only the picture: the work after it still says to wait.
  const said = over || (readinessCache[d.dateStr] || {}).sessionRpe != null, left = asksForWork(d) ? workLeft(d, parts) : null, openNow = openKey(d, parts), after = path.slice(cut);
  const atSession = !!left && !!d.session && !said && !left.some(isBeforeSession) && !after.some(p=>p.key === openNow) && (!after.length || after.some(p=>p.done < p.total)), next = !left || atSession || offersRest(d, parts) ? null : (nextOf(d, left) || {}).key;
  const items = path.map(p=>partHtml(d, p, { next: p.key === next }));
  if(d.session) items.splice(cut, 0, sessionHtml(d, rows, said, atSession));
  return (items.some(Boolean) ? '<ol class="stops">' + items.join('') + '</ol>' : '') +
    (rest.length ? '<ol class="stops extra">' + rest.map(p=>partHtml(d, p, { after: true })).join('') + '</ol>' : '');
});

// ---------- taps ----------
// Shared with the player, so a tick is saved the same way wherever it is made. Resolves to what takes back a weight it logged.
export async function tick(d, rows, picked, on){
  buzz('tick');
  const unlog = on ? await saveTypedSet(picked) : null;
  if(on) tapped(d, rows);
  await tickRows(d, rows, picked, on);
  return unlog;
}
export function wireTick(el, act){
  el.onkeydown = e=>{ if(e.key === ' ' || e.key === 'Enter'){ e.preventDefault(); el.click(); } };
  el.onclick = act;
  feelTap(el);
}
// The circle of the practice or game. How hard it was is what says that it was played, so a tap asks that, and one more takes
// the answer back.
async function tickSession(d, parts, redraw){
  const { dateStr } = d, was = effortOn(dateStr), name = d.session === 'game' ? 'game' : 'practice';
  if(was === null && sessionOver(d, parts)){ toast('Work after the ' + name + ' is ticked or begun, so the ' + name + ' counts as played.', 'info'); return; }
  buzz('tick');
  if(was === null){
    openEffort(dateStr);
    await redraw();
    glideTo($('.screen.active .effort'), 'center');
    return;
  }
  openEffort(null);
  await saveEffort(dateStr, null);
  await redraw();
  // Work after it that is ticked still says that it was played, so its circle stays.
  offerUndo(sessionOver(d, parts) ? 'Answer taken back. The ' + name + ' still counts as played, because work after it is ticked' : (name === 'game' ? 'Game' : 'Practice') + ' unticked', async ()=>{
    if(effortOn(dateStr) !== null) return;   // answered again since
    await saveEffort(dateStr, was);
    await redraw();
  });
}
export function wirePartsList(box, d, rows, parts, redraw){
  const isOn = r => (checklistCache[d.dateStr] || new Set()).has(r.slotKey);
  $$('.stop[data-key]', box).forEach(el=>{
    const p = parts.find(x=>x.key === el.dataset.key);
    wireTick($('[data-role="part-tick"]', el), async e=>{
      if(tappedThrough(e)) return;
      // A drill that was skipped because it hurts is ticked only by itself.
      const left = p.rows.filter(r=>!isOn(r) && !(p.total > 1 && isSkippedToday(d, r))), on = left.length > 0, were = p.rows.filter(isOn);
      // The last one of the day brings the whole finish under the finger.
      if(on && workLeft(d, parts).every(x=>x === p)) ignoreNextTap(e);
      await tick(d, rows, on ? left : p.rows, on);
      // One tap here clears what may have been ticked one by one.
      if(!on && p.total > 1) toast(p.name + ' unticked. Tap here to undo.', 'info', 6000, async ()=>{ await tick(d, rows, were, true); await redraw(); });
      await redraw();
    });
    $('[data-role="part-open"]', el).onclick = async ()=>{
      setOpenPart(partId(d, p) === openPart ? null : partId(d, p));
      await redraw();
    };
  });
  $$('.drill', box).forEach(el=>{
    const slotKey = el.dataset.slot, own = rows.filter(r=>r.slotKey === slotKey);
    wireTick($('[data-role="drill-tick"]', el), async e=>{
      const on = !isOn(own[0]);
      if(tappedThrough(e)) return;
      // The last one of the day, as above.
      if(on && workLeft(d, parts).every(p=>p.rows.every(r=>isOn(r) || isSkippedToday(d, r) || r.slotKey === slotKey))) ignoreNextTap(e);
      await tick(d, rows, own, on);
      await redraw();
    });
  });
  const played = $('[data-role="session-tick"]', box);
  if(played) wireTick(played, async e=>{ if(tappedThrough(e)) return; ignoreNextTap(e); await tickSession(d, parts, redraw); });
  // A part of its own has its rest timer in it. A drill's is in the sheet.
  $$('[data-role="exercise-open"]', box).forEach(el=>{ el.onclick = ()=>openExercise(d, rows, rows.find(r=>r.slotKey === el.dataset.slot), redraw, { rest: !!el.closest('.drill') }); });
  wirePanels(box, d, rows, redraw);
  refreshExercise(dayPanel(), [{ d, rows }], redraw);
}

// ---------- the main button ----------
export function mainButtonHtml(d, parts){
  const act = mainAction(d, parts), even = act && offersRest(d, parts);
  return !act ? '' : '<div class="dock' + (even ? ' even' : '') + '">' + (act.wait ? '<p>' + act.wait + '</p>' : '') + '<button type="button" class="button main" id="day-main">' + esc(act.label) + '</button>' +
    (even ? '<button type="button" class="button main" id="day-rest">Rest today</button>' : '') + '</div>';
}
// Its words can change under a finger: when the player closes, or when another device's ticks arrive. A tap in the first
// half second after that does nothing, so it can't start something nobody has read. Nor does one right after
// the rest timer closes, because its Stop button is in the same place.
export const SETTLES = 500;
let says = null, settled = true, settling = 0;
// `start` opens the player, and `rest` rests on an Easy day.
export function wireMainButton(el, d, parts, start, rest){
  const button = $('#day-main', el), act = mainAction(d, parts), now = act ? d.dateStr + act.label : null;
  if(now !== says){
    settled = says === null;
    says = now;
    clearTimeout(settling);
    if(!settled) settling = setTimeout(()=>{ settled = true; }, SETTLES);
  }
  if(!button || !act) return;
  const resting = $('#day-rest', el);
  if(resting) resting.onclick = async ()=>{ if(settled && !restJustClosed) await rest(); };
  button.onclick = ()=>{
    if(!settled || restJustClosed) return;
    setOpenPart(null);
    start();
  };
}
