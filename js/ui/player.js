// The session player: one exercise, or one group, at a time over the whole screen, and the one button that finishes
// it. js/ui/player-pages.js says which pages there are. It opens as a page over Today (see panels.js), and is only for today.
import { esc, mondayOf } from '../util.js';
import { todayStr } from '../storage/state.js';
import { isTournament, laterGamesText } from '../engine/practice.js';
import { adviceFor, hasSoreSpot } from '../engine/readiness.js';
import { annotateRows, loadWeekData } from '../engine/week.js';
import { asksForWork, endsPlain, isBeforeSession, isSkippedToday, sessionOver, skipToday, stopForToday } from './day-end.js';
import { inWords, splitDose } from './day-words.js';
import { $, $$, toast } from './dom.js';
import { keepAwake } from './awake.js';
import { amountHtml, exerciseKey, openExercise, refreshExercise, swapChoices } from './exercise-sheet.js';
import { feelTap } from './haptics.js';
import { cautionList, icon, pillarIcon, pillarName } from './icons.js';
import { watch } from './motion.js';
import { activePanel, goBack, openPage, rerenderActive } from './panels.js';
import { doseHtml, drillHtml, notesOf, SETTLES, SKIPPED, stopHtml, tick, wireTick } from './parts-list.js';
import { cuesOf, doneLabel, isPageDone, legOf, pageAfter, pagesLeft, pagesOf, painRows, rowsLeft, SESSION_NEXT, waitsFor } from './player-pages.js';
import { restStartHtml } from './rest-timer.js';
import { dropSheet, openSheet } from './sheet.js';
import { playerAt, setPlayerAt } from './view.js';
import { effortTip, loggedHtml, logPanelInner, rowFacts, wirePanels } from './workout-rows.js';

// ---------- where the player is ----------
async function todayNow(){
  const { week, rowsByDate } = await loadWeekData(mondayOf(todayStr)), d = week.days.find(x=>x.dateStr === todayStr), rows = rowsByDate[todayStr] || [], { parts } = annotateRows(d, rows);
  return { d, rows, parts, pages: pagesOf(d, parts) };
}
// The page to show: the one chosen, the next one if that has gone from the day, or the first one left.
function pageNow({ d, parts, pages }){
  const keys = pagesLeft(d, parts).map(p=>p.key), left = pages.filter(p=>keys.indexOf(p.key) >= 0), here = playerAt && pages.find(p=>p.key === playerAt.key);
  if(playerAt && playerAt.key === SESSION_NEXT) return d.session ? SESSION_NEXT : left[0] || null;
  // A reload during the practice: the work after it has its own button.
  if(!playerAt && !started && d.session && !sessionOver(d, parts) && pages.some(p=>isBeforeSession(p.part)) && !left.some(p=>isBeforeSession(p.part))) return SESSION_NEXT;
  if(here || !playerAt) return here || left[0] || null;
  const next = left.find(p=>pages.indexOf(p) >= playerAt.index) || left[0] || null;
  return playerAt.before && d.session && !(next && isBeforeSession(next.part)) ? SESSION_NEXT : next;
}
const goTo = (now, page) => setPlayerAt(page === SESSION_NEXT ? { date: todayStr, key: SESSION_NEXT, index: 0 } :
  { date: todayStr, key: page.key, index: now.pages.findIndex(p=>p.key === page.key), before: !!now.d.session && isBeforeSession(page.part) });

let started = false;   // by its button, and not by a reload
export function startPlayer(){
  setPlayerAt(null);
  started = true;
  undo = onPage = null;
  openPage('player');
}
function closePlayer(){
  // The limits are open over it. Closing or saving them draws it again.
  if(activePanel() !== 'player' || $('.hp-modal.open')) return;
  dropSheet();
  goBack();
}

// ---------- the header ----------
// The day's path in one line, as far as the disc has come. On a practice or game day it ends at the practice, or starts after it.
function pathHtml({ d, pages }, page){
  const leg = legOf(d, pages, page === SESSION_NEXT || isBeforeSession(page.part)).filter(p=>p === page || !p.optional), at = page === SESSION_NEXT ? leg.length : leg.indexOf(page);
  return '<button type="button" class="path" id="player-list" aria-haspopup="dialog" aria-label="' + (page === SESSION_NEXT ? 'All done here' : at + 1 + ' of ' + leg.length) + '. Show the whole workout"><span class="path-line"><span class="path-stops">' +
      leg.map(p=>'<i' + (isPageDone(p) ? ' class="done"' : '') + '></i>').join('') + '<i class="end"></i></span>' +
      '<span class="path-flown" data-bar="path" style="width:' + (leg.length ? Math.round(at / leg.length * 100) : 0) + '%"><i></i></span></span>' +
    (page === SESSION_NEXT ? '' : '<span class="path-count" data-count="page">' + (at + 1) + ' of ' + leg.length + '</span>') + '</button>';
}

// ---------- a page ----------
const LONG_DOSE = 6;   // characters that fit at full size, with their unit
const titleHtml = (name, is) => '<h2 class="player-name ' + (is === SESSION_NEXT ? 'title-l' : 'title-m') + '" id="player-name" tabindex="-1" data-part="name" data-is="' + esc(is) + '">' + esc(name) + '</h2>';
function groupHtml(d, page){
  const { part } = page, minutes = isBeforeSession(part);
  return '<div class="player-head">' + titleHtml(page.name, page.key) + '<p class="player-size">' + (minutes ? 'About ' + part.minutes + ' min' : page.rows.length + (part.key.indexOf('landings') === 0 ? ' drills' : ' moves')) + '</p></div>' +
    '<div class="player-drills">' + page.rows.map(r=>drillHtml(d, r, rowFacts(d, r))).join('') + '</div>';
}
function exerciseHtml({ d, rows, parts }, page){
  // What it waits for is said above the button.
  const r = page.rows[0], wait = waitsFor(d, parts, page), facts = rowFacts(d, r), { cue, steps } = cuesOf(d, r, facts), notes = notesOf(d, r, facts).filter(n=>n.text !== wait).map(n=>n.html(n.text)).join(''), rest = restStartHtml(r.ex, r.color), effort = effortTip(d, r, facts) + loggedHtml(facts);
  const about = role => 'data-role="' + role + '" data-exercise="' + exerciseKey(d, r) + '" data-slot="' + r.slotKey + '" aria-haspopup="dialog"', long = splitDose(facts.shownVol).big.length > LONG_DOSE;
  return '<div class="player-head">' + pillarName(r.color) + titleHtml(r.ex.name, r.ex.id) + '</div><div class="player-dose' + (long ? ' long' : '') + '" data-part="dose" data-dose="' + esc(facts.shownVol) + '">' + amountHtml(facts) + (isSkippedToday(d, r) ? '<b>Skipped today</b>' : '') + '</div>' +
    (notes ? '<div class="player-notes">' + notes + '</div>' : '') + (effort ? '<div class="player-effort">' + effort + '</div>' : '') +
    (cue ? '<p class="player-cue">' + esc(cue) + '</p>' : steps && steps.length ? '<ol class="steps">' + steps.map(s=>'<li>' + esc(s) + '</li>').join('') + '</ol>' : '') +
    '<div class="player-more"><button type="button" class="link" ' + about('exercise-open') + '>How to</button>' + (swapChoices(d, r, rows).length ? '<button type="button" class="link" ' + about('exercise-swap') + '>Swap</button>' : '') + '</div>' +
    (rest || facts.loggable ? '<div class="inside">' + (facts.loggable ? '<div data-load-panel="' + r.slotKey + '" data-exid="' + r.ex.id + '" data-shown>' + logPanelInner(d, r, facts) + '</div>' : '') +
      (rest ? '<div>' + rest + '</div>' : '') + '</div>' : '');
}
// Between the warm-up and the practice. Nothing cheerful for someone who has said that something hurts.
function sessionHtmlFor({ d, rows, parts }){
  const game = d.session === 'game', name = isTournament(d) ? 'your first game' : game ? 'the game' : 'practice', later = pagesLeft(d, parts).filter(p=>!isBeforeSession(p.part));
  return titleHtml(endsPlain(d) ? 'That is all before ' + name : 'Have a good ' + (isTournament(d) ? 'tournament' : game ? 'game' : 'practice'), SESSION_NEXT) +
    (isTournament(d) && laterGamesText(rows, !!d.back && !!d.back.hurt) && !hasSoreSpot(d) ? '<p class="player-cue">' + esc(laterGamesText(rows, !!d.back && !!d.back.hurt)) + '</p>' : '') +
    (later.length ? '<div><h3 class="heading">Still to do after ' + (isTournament(d) ? 'your last game' : name) + '</h3>' + later.map(p=>'<div class="row"><span class="main"><b>' + esc(p.name) + '</b></span>' + (p.group ? '' : doseHtml(rowFacts(d, p.rows[0]).shownVol)) + '</div>').join('') + '</div>' : '');
}
export const playerPageHtml = (now, page) => '<div class="player-body" data-turn="page">' + (page === SESSION_NEXT ? sessionHtmlFor(now) : page.group ? groupHtml(now.d, page) : exerciseHtml(now, page)) + '</div>';
export function playerDockHtml({ d, parts }, page, canUndo){
  const ends = page === SESSION_NEXT, wait = ends ? '' : waitsFor(d, parts, page);
  return (wait ? '<p>' + wait + '</p>' : '') + '<button type="button" class="button main" id="player-done">' + esc(ends ? 'Back to Today' : doneLabel(d, parts, page)) + '</button><div class="player-ways">' +
    (canUndo ? '<button type="button" class="link" id="player-undo">Undo ' + esc(undo.name.replace(/ \(.*\)$/, '')) + '</button>' : '') +
    (ends ? '' : '<button type="button" class="link plain" id="player-hurts" aria-haspopup="dialog">Something hurts?</button>') + '</div>';
}

// ---------- drawing ----------
let onPage = null;   // { key, says }: the page on screen, and its button's words
let settlesAt = 0;  // when its button takes a tap. A double tap would reach the page it brings
let undo = null;    // { date, name, key, slots, skips, from }: what the last *Done* or *Skip* did, and the page it led to
// `way` is 1 for a later page and -1 for an earlier one. Without it, it goes by where the two are.
export async function renderPlayer(way = 0){
  const now = await todayNow(), { d, rows, parts, pages } = now;
  if(activePanel() !== 'player') return;
  const page = (playerAt && playerAt.date !== todayStr) || !asksForWork(d) ? null : pageNow(now);
  if(!page){ closePlayer(); return; }
  const was = playerAt, key = page === SESSION_NEXT ? page : page.key, moved = !!onPage && onPage.key !== key;
  goTo(now, page);
  started = false;
  if(undo && undo.from !== key) undo = null;
  const el = $('#panel-player');
  if(!$('.player-page', el)) el.innerHTML = '<div class="player-top"><button type="button" class="round" id="player-close" aria-label="Close">' + icon('x', 'l') + '</button><div class="player-path"></div></div><div class="player-page"></div><div class="dock"></div>';
  const path = $('.player-path', el), box = $('.player-page', el), dock = $('.dock', el);
  const playPath = watch(path), play = watch(box, !moved ? 0 : way || (was && playerAt.index < was.index && key !== SESSION_NEXT ? -1 : 1));
  path.innerHTML = pathHtml(now, page);
  box.innerHTML = playerPageHtml(now, page);
  const says = key + playerDockHtml(now, page, false);
  if(!onPage || onPage.says !== says) settlesAt = performance.now() + SETTLES;
  dock.innerHTML = playerDockHtml(now, page, !!undo);
  if(moved) window.scrollTo(0, 0);
  onPage = { key, says };
  keepAwake('player', page !== SESSION_NEXT);
  wirePlayer(el, now, page);
  playPath();
  play();
  if(moved && !$('.sheet.open')) $('#player-name').focus({ preventScroll: true });
}
function wirePlayer(el, now, page){
  const { d, rows, pages } = now;
  $('#player-close', el).onclick = closePlayer;
  $('#player-list', el).onclick = ()=>openPlayerSheet('list', now, page);
  const done = $('#player-done', el), undoIt = $('#player-undo', el), hurts = $('#player-hurts', el);
  done.onclick = ()=>finishPage(now, page);
  if(page !== SESSION_NEXT && rowsLeft(d, page).length && !painRows(d, page).length) feelTap(done);
  if(undoIt) undoIt.onclick = undoDone;
  if(hurts) hurts.onclick = ()=>openPlayerSheet('hurts', now, page);
  const rowOf = (x, all = rows) => all.find(r=>r.slotKey === x.dataset.slot);
  $$('.drill', el).forEach(x=>{
    wireTick($('[data-role="drill-tick"]', x), async ()=>{
      const still = await stillThere(now, page), r = still && rowOf(x, still.now.rows);
      if(!r) return;
      await tick(still.now.d, still.now.rows, [r], !rowOf(x).checked);
      await renderPlayer();
    });
  });
  $$('[data-exercise]', el).forEach(x=>{ x.onclick = ()=>openExercise(d, rows, rowOf(x), renderPlayer, { rest: !!x.closest('.drill'), swaps: x.dataset.role === 'exercise-swap' }); });
  wirePanels(el, d, rows, renderPlayer);
  refreshExercise('player', [{ d, rows: page === SESSION_NEXT ? [] : rows }], renderPlayer);
  refreshPlayerSheet(now, page);
}

// ---------- the button, and undoing it ----------
// The day and the page as they are now, or null once a midnight, a limit or another device has changed what the player
// was looking at. Then the page is drawn again, and that tap marks nothing.
async function stillThere({ d }, page){
  const now = await todayNow(), same = now.pages.find(p=>p.key === page.key), ids = p => p.rows.map(r=>r.slotKey + r.ex.id).join();
  if(now.d.dateStr === d.dateStr && asksForWork(now.d) && same && ids(same) === ids(page)) return { now, page: same };
  await renderPlayer();
  return null;
}
async function finishPage(now, page){
  if(performance.now() < settlesAt) return;
  settlesAt = performance.now() + SETTLES;
  if(page === SESSION_NEXT){ closePlayer(); return; }
  const still = await stillThere(now, page);
  if(!still) return;
  if(painRows(still.now.d, still.page).length) openPlayerSheet('pain', still.now, still.page); else await completePage(still.now, still.page);
}
async function completePage({ d, rows }, page){
  const left = rowsLeft(d, page), unlog = left.length ? await tick(d, rows, left, true) : null;
  await moveOn(page, left.length ? { unlog, date: d.dateStr, name: isBeforeSession(page.part) ? 'the warm-up' : page.group ? inWords(page.part) : page.name, key: page.key, slots: left.map(r=>r.slotKey), skips: [] } : null, page.name + ' done.');
}
// To the next page, or back to Today after the last one. `did` is what to take back with *Undo*.
async function moveOn(page, did, says){
  const now = await todayNow(), next = pageAfter(now.d, now.parts, page);
  undo = did && next ? Object.assign(did, { from: next === SESSION_NEXT ? next : next.key }) : null;
  if(next){ goTo(now, next); await renderPlayer(); return; }
  closePlayer();
  if(did) toast(says + ' Tap here to undo.', 'success', 6000, async ()=>{ await takeBack(did); await rerenderActive(); });
}
// Only what that tap did: a drill ticked by hand before it stays, and a weight it logged is a draft again.
async function takeBack({ date, slots, skips, unlog }){
  const { d, rows } = await todayNow(), ticked = rows.filter(r=>r.checked && slots.indexOf(r.slotKey) >= 0);
  if(d.dateStr !== date) return;
  if(ticked.length) await tick(d, rows, ticked, false);
  if(unlog) await unlog();
  if(skips.length) skipToday(skips, false);
}
async function skipRow({ d }, page, r){
  skipToday([r]);
  const did = { date: d.dateStr, name: 'skipping ' + r.ex.name, key: page.key, slots: [], skips: [r] };
  // The rest of a group is still to do.
  if(rowsLeft(d, page).length){ undo = Object.assign(did, { from: page.key }); await renderPlayer(); } else await moveOn(page, did, r.ex.name + ' skipped today.');
}
async function undoDone(){
  const took = undo;
  if(!took) return;
  undo = null;
  await takeBack(took);
  const now = await todayNow(), page = now.pages.find(p=>p.key === took.key);
  if(page) goTo(now, page);
  await renderPlayer(-1);
}

// ---------- its sheets ----------
// 'list' is the whole workout, 'hurts' is *Something hurts?*, and 'pain' asks before it ticks work that has to be pain-free.
let sheet = null;   // { kind, html, settlesAt, now, page } while one is open
const sheetEl = () => $('#player-sheet'), sheetIn = () => $('#player-sheet > div');
const headOf = title => '<div class="sheet-head"><div><h2 class="title-s" id="player-sheet-name" tabindex="-1">' + title + '</h2></div><button type="button" class="round" data-way-out aria-label="Close">' + icon('x') + '</button></div>';
const choiceHtml = (attrs, name, detail) => '<button type="button" class="row tap" ' + attrs + '><span class="main"><b>' + name + '</b>' + (detail ? '<span class="quiet">' + detail + '</span>' : '') + '</span></button>';
function wholeHtml({ d, pages }, page){
  const before = page === SESSION_NEXT || isBeforeSession(page.part);
  const items = legOf(d, pages, before).map(p=>{
    const done = isPageDone(p), here = page !== SESSION_NEXT && p.key === page.key, some = p.rows.filter(r=>r.checked).length, skips = p.rows.filter(r=>isSkippedToday(d, r)).length, says = [here ? 'You are here' : p.optional ? 'Optional' : '', skips ? (p.group ? skips + ' ' : '') + SKIPPED : ''].filter(Boolean).join(', ');
    return '<li class="stop' + (done ? ' done' : '') + (p.optional ? ' after' : '') + '" data-part="' + p.key + '" data-ticked="' + done + '"><div class="line"><span class="node' + (here ? ' here' : '') + '">' + (done ? icon('check') : pillarIcon(p.rows[0].color)) + '</span>' +
      '<button type="button" class="line-open" data-go="' + p.key + '"' + (here ? ' aria-current="step"' : '') + '><span class="line-name"><b>' + (done ? '<span class="struck">' + esc(p.name) + '</span>' : esc(p.name)) + '</b>' + (says ? '<span class="quiet">' + says.charAt(0).toUpperCase() + says.slice(1) + '</span>' : '') + '</span>' +
        (p.group ? (some && !done ? '<span class="number">' + some + '<small>of ' + p.rows.length + '</small></span>' : '') : done ? '' : doseHtml(rowFacts(d, p.rows[0]).shownVol)) + '</button>' +
      (done || skips ? '<button type="button" class="link" data-untick="' + p.key + '" aria-label="Undo ' + esc(p.name) + '">Undo</button>' : '') + '</div></li>';
  });
  const session = d.session ? stopHtml('session', icon(d.session === 'game' ? 'trophy' : 'calendar', 's'), d.session === 'game' ? 'Game' : 'Practice', '') : '';
  return headOf('Today\'s workout') + '<div class="sheet-body" tabindex="0"><ol class="stops">' + (before ? items.join('') + session : session + items.join('')) + '</ol></div>';
}
function hurtSheetHtml(d, page){
  const left = rowsLeft(d, page);
  return headOf('Something hurts?') + '<div class="sheet-body" tabindex="0"><div class="list">' +
      left.map(r=>choiceHtml('data-skip="' + r.slotKey + '"', 'Skip ' + esc(r.ex.name) + ' today', '')).join('') +
      choiceHtml('data-open-limits', 'Make it easier', 'Say what hurts, and the plan works around it') + '</div></div>' +
    // In sight however many drills there are above it.
    '<div class="sheet-foot"><div>' + cautionList(adviceFor('pain')) + '</div><button type="button" class="button" data-stop>Stop for today</button></div>';
}
function painHtml(d, page){
  const all = painRows(d, page).flatMap(r=>notesOf(d, r, rowFacts(d, r))), gates = all.filter(n=>n.gate), notes = (gates.length ? gates : all).map(n=>n.html(n.text));
  return headOf('Did anything hurt?') + '<div class="sheet-body" tabindex="0"><div class="player-notes">' + Array.from(new Set(notes)).join('') + '</div></div>' +
    '<div class="sheet-foot"><button type="button" class="button" data-hurt="no">No, nothing hurt</button><button type="button" class="button" data-hurt="yes">Yes, something hurt</button></div>';
}
export const playerSheetHtml = (kind, now, page) => kind === 'list' ? wholeHtml(now, page) : kind === 'hurts' ? hurtSheetHtml(now.d, page) : painHtml(now.d, page);
function openPlayerSheet(kind, now, page){
  const opener = kind === 'list' ? '#player-list' : kind === 'hurts' ? '#player-hurts' : '#player-done';
  sheet = { kind, now, page, html: playerSheetHtml(kind, now, page), settlesAt: performance.now() + SETTLES };
  sheetIn().innerHTML = sheet.html;
  sheetIn().onclick = playerSheetTaps;
  openSheet(sheetEl(), ()=>$(opener), ()=>{ sheet = null; });
}
// After a redraw behind it: something was unticked in it, or changed on another device.
function refreshPlayerSheet(now, page){
  if(!sheet) return;
  if(page === SESSION_NEXT ? sheet.kind !== 'list' : sheet.kind !== 'list' && page.key !== sheet.page.key){ dropSheet(); return; }
  const html = playerSheetHtml(sheet.kind, now, page), play = watch(sheetIn()), inIt = sheetIn().contains(document.activeElement);
  Object.assign(sheet, { now, page });
  if(html === sheet.html) return;
  Object.assign(sheet, { html, settlesAt: performance.now() + SETTLES });
  sheetIn().innerHTML = html;
  if(inIt) $('#player-sheet-name').focus({ preventScroll: true });
  play();
}
async function playerSheetTaps(e){
  const at = name => { const x = e.target.closest && e.target.closest('[data-' + name + ']'); return x ? x.dataset[name] : undefined; }, open = sheet;
  if(!open) return;
  // It has only just risen under the finger.
  if(performance.now() < open.settlesAt && ['skip', 'stop', 'hurt', 'untick'].some(name=>at(name) !== undefined)) return;
  const { now, page } = open;
  if(at('go') !== undefined){
    const to = now.pages.find(p=>p.key === at('go'));
    dropSheet();
    goTo(now, to);
    await renderPlayer(now.pages.indexOf(to) < now.pages.indexOf(page) ? -1 : 1);
  } else if(at('untick') !== undefined){
    const still = await stillThere(now, now.pages.find(x=>x.key === at('untick')));
    if(!still) return;
    const p = still.page, skips = p.rows.filter(r=>isSkippedToday(still.now.d, r));
    undo = null;
    // In a group that isn't finished it takes back the skip, and keeps the ticks.
    if(skips.length) skipToday(skips, false); else await tick(still.now.d, still.now.rows, p.rows, false);
    await renderPlayer();
  } else if(at('stop') !== undefined){
    if(now.d.dateStr === todayStr) stopForToday();
    closePlayer();
  } else if(at('skip') !== undefined || at('hurt') !== undefined){
    const slotKey = at('skip'), hurt = at('hurt');
    dropSheet();
    const still = await stillThere(now, page);
    if(!still) return;
    if(slotKey !== undefined) await skipRow(still.now, still.page, still.page.rows.find(r=>r.slotKey === slotKey));
    else if(hurt === 'no') await completePage(still.now, still.page);
    else {
      // Left unticked, as the note beside them says, and not asked for again today.
      skipToday(painRows(still.now.d, still.page));
      await renderPlayer();
      const again = await todayNow();
      openPlayerSheet('hurts', again, again.pages.find(p=>p.key === page.key) || page);
    }
  } else if(e.target.closest && e.target.closest('[data-open-limits]')) dropSheet();   // js/ui/limits.js opens them
}
