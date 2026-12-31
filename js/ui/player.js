// The session player: one exercise, or one group, at a time over the whole screen, and the one button that finishes
// it. js/ui/player-pages.js says which pages there are. It opens as a page over Today (see panels.js), and is only for today.
import { esc, mondayOf } from '../util.js';
import { freezeDay, todayStr } from '../storage/state.js';
import { isTournament, laterGamesText } from '../engine/practice.js';
import { adviceFor, hasSoreSpot } from '../engine/readiness.js';
import { annotateRows, loadWeekData } from '../engine/week.js';
import { asksForWork, countOf, endsPlain, isBeforeSession, isSkippedToday, nextOf, saveCount, sessionOver, skipToday, stopForToday } from './day-end.js';
import { inWords, splitDose } from './day-words.js';
import { $, $$, ignoreNextTap, toast } from './dom.js';
import { keepAwake } from './awake.js';
import { amountHtml, exerciseKey, openExercise, refreshExercise, swapChoices } from './exercise-sheet.js';
import { buzz, feelTap } from './haptics.js';
import { cautionList, icon, pillarIcon, pillarName } from './icons.js';
import { growInto, watch } from './motion.js';
import { activePanel, goBack, openPage, rerenderActive } from './panels.js';
import { doseHtml, drillHtml, groupSizeHtml, notesOf, SETTLES, SKIPPED, stopHtml, tick, wireTick } from './parts-list.js';
import { cuesOf, doneLabel, isPageDone, legOf, pageAfter, pagesLeft, pagesOf, painRows, rowsLeft, SESSION_NEXT, waitsFor } from './player-pages.js';
import { asksWeight, isEnough, logHtml, restHtml, restKey, setsHtml, setsNow, setsSoFar } from './player-sets.js';
import { addRest, endRestOf, isRestBetween, restIsOf, restSecondsFor, restStartHtml, startRest, stopRest, whenRestEnds } from './rest-timer.js';
import { primeSound } from './rest-sound.js';
import { dropSheet, openSheet } from './sheet.js';
import { playerAt, setPlayerAt } from './view.js';
import { dropDraft, effortTip, loggedHtml, rowFacts, saveBoxes, wirePanels } from './workout-rows.js';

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
  if(here || !playerAt) return here || nextOf(d, left);
  const next = left.find(p=>pages.indexOf(p) >= playerAt.index) || left[0] || null;
  return playerAt.before && d.session && !(next && isBeforeSession(next.part)) ? SESSION_NEXT : next;
}
const goTo = (now, page) => setPlayerAt(page === SESSION_NEXT ? { date: todayStr, key: SESSION_NEXT, index: 0 } :
  { date: todayStr, key: page.key, index: now.pages.findIndex(p=>p.key === page.key), before: !!now.d.session && isBeforeSession(page.part) });

// What an exercise's page shows: 'work', 'rest' between two sets, 'go' once that rest is over, or 'log', which asks what was lifted.
let rested = null;   // { of, done }: the exercise and the set whose rest has ended by itself
const isRested = (r, sets) => !!rested && !!sets && rested.of === restKey(r) && rested.done === sets.done;
let logging = null;   // { key, did }: the page that asks, and what its last tap did, or null when it was opened to look back
const isLogging = page => !!logging && logging.key === page.key && (!logging.did || isPageDone(page));
const setsOf = (d, page) => page === SESSION_NEXT || page.group ? null : setsNow(d, page.rows[0], rowFacts(d, page.rows[0]).shownVol);
// A limit or a check-in can cut the sets in the middle of a rest. Then there is no set to rest for.
const hasSetsLeft = (d, r) => { const sets = setsNow(d, r, rowFacts(d, r).shownVol); return !sets || sets.done < sets.most; };
const viewOf = (d, page) => page === SESSION_NEXT || page.group ? 'work' : isLogging(page) ? 'log' : !rowsLeft(d, page).length || !hasSetsLeft(d, page.rows[0]) ? 'work' : isRestBetween(restKey(page.rows[0])) ? 'rest' : isRested(page.rows[0], setsOf(d, page)) ? 'go' : 'work';

let started = false;   // by its button, and not by a reload
export function startPlayer(){
  setPlayerAt(null);
  started = true;
  undo = onPage = logging = rested = null;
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
  const r = page.rows[0], wait = waitsFor(d, parts, page), facts = rowFacts(d, r), { cue, steps } = cuesOf(d, r, facts), notes = notesOf(d, r, facts).filter(n=>n.text !== wait).map(n=>n.html(n.text)).join(''), effort = effortTip(d, r, facts) + loggedHtml(facts);
  const sets = setsNow(d, r, facts.shownVol), left = rowsLeft(d, page).length > 0, view = viewOf(d, page), rest = sets ? '' : restStartHtml(r.ex, r.color), button = (id, words) => '<button type="button" class="button" id="' + id + '">' + words + '</button>';
  const about = role => 'data-role="' + role + '" data-exercise="' + exerciseKey(d, r) + '" data-slot="' + r.slotKey + '" aria-haspopup="dialog"', long = splitDose(facts.shownVol).big.length > LONG_DOSE;
  const head = '<div class="player-head">' + pillarName(r.color) + titleHtml(r.ex.name, r.ex.id) + '</div>', safety = (notes ? '<div class="player-notes">' + notes + '</div>' : '') + (effort ? '<div class="player-effort">' + effort + '</div>' : '');
  if(view === 'log') return head + logHtml(d, r, facts, sets) + '<div class="acts">' + button('player-no-log', logging.did ? 'Skip' : 'Back') + '</div>';
  // Everything but the main button, all of it looking the same.
  const more = '<div class="acts">' + (view === 'rest' ? button('player-add-rest', '+30 s') : '') + (left && isEnough(sets) && view !== 'rest' ? button('player-one-more', 'Set ' + (sets.done + 1) + ' done') : '') + (left && isEnough(sets) && view === 'rest' ? button('player-all-sets', 'Finish exercise') : '') +
    '<button type="button" class="button" ' + about('exercise-open') + '>How to</button>' + (view !== 'rest' && swapChoices(d, r, rows).length ? '<button type="button" class="button" ' + about('exercise-swap') + '>Swap</button>' : '') +
    (view !== 'rest' && facts.loggable && (r.checked || countOf(r)) ? button('player-weight', (facts.logRec ? 'Change' : 'Log') + ' weight') : '') + rest + '</div>';
  if(view === 'rest') return head + restHtml(sets) + safety + more;
  // How to do the set is there again, as it was before the first one.
  if(view === 'go') return head + restHtml(sets, true) + safety + [splitDose(facts.shownVol).rest, cue].filter(Boolean).map(t=>'<p class="player-cue">' + esc(t) + '</p>').join('') + more;
  return head + '<div class="player-dose' + (long ? ' long' : '') + '" data-part="dose" data-dose="' + esc(facts.shownVol) + '">' + amountHtml(facts) + (isSkippedToday(d, r) ? '<b>Skipped today</b>' : '') + '</div>' + (sets && !isSkippedToday(d, r) ? setsHtml(sets) : '') + safety +
    (cue ? '<p class="player-cue">' + esc(cue) + '</p>' : steps && steps.length ? '<ol class="steps">' + steps.map(s=>'<li>' + esc(s) + '</li>').join('') + '</ol>' : '') + more;
}
// Between the warm-up and the practice. Nothing cheerful for someone who has said that something hurts.
function sessionHtmlFor({ d, rows, parts }){
  const game = d.session === 'game', name = isTournament(d) ? 'your first game' : game ? 'the game' : 'practice', later = pagesLeft(d, parts).filter(p=>!isBeforeSession(p.part));
  return titleHtml(endsPlain(d) ? 'That is all before ' + name : 'Have a good ' + (isTournament(d) ? 'tournament' : game ? 'game' : 'practice'), SESSION_NEXT) +
    (isTournament(d) && laterGamesText(rows, !!d.back && !!d.back.hurt) && !hasSoreSpot(d) ? '<p class="player-cue">' + esc(laterGamesText(rows, !!d.back && !!d.back.hurt)) + '</p>' : '') +
    (later.length ? '<div><h3 class="heading">Still to do after ' + (isTournament(d) ? 'your last game' : name) + '</h3>' + later.map(p=>'<div class="row"><span class="main"><b>' + esc(p.name) + '</b></span>' + (p.group ? '' : doseHtml(rowFacts(d, p.rows[0]).shownVol)) + '</div>').join('') + '</div>' : '');
}
export const playerPageHtml = (now, page) => '<div class="player-body" data-turn="page">' + (page === SESSION_NEXT ? sessionHtmlFor(now) : page.group ? groupHtml(now.d, page) : exerciseHtml(now, page)) + '</div>';
const undoLabel = (d, page) => {
  const sets = setsOf(d, page), log = page !== SESSION_NEXT && isLogging(page);
  if(log && !logging.did) return '';
  return sets && sets.most > 1 && (log || (sets.done && rowsLeft(d, page).length)) ? 'set ' + sets.done : log ? page.name : '';
};
// Whether the tap that finishes a page brings a question: about pain, or what was lifted.
const asksFirst = (d, page) => painRows(d, page).length > 0 || (!!setsOf(d, page) && asksWeight(d, page.rows[0], rowFacts(d, page.rows[0])));
export function playerDockHtml({ d, parts }, page, canUndo){
  const ends = page === SESSION_NEXT, wait = ends ? '' : waitsFor(d, parts, page), view = viewOf(d, page), sets = setsOf(d, page), did = canUndo ? undo.name : undoLabel(d, page);
  // One button, whose words and color say what state the page is in. Resting there is nothing to do, so then it isn't teal.
  return (wait ? '<p>' + wait + '</p>' : '') + (view === 'rest' ? '<button type="button" class="button main calm" id="player-skip-rest">Skip rest</button>' :
      '<button type="button" class="button main" id="player-done">' + (ends ? 'Back to Today' : view === 'log' ? (logging.did && !pageAfter(d, parts, page) ? 'Save and finish' : 'Save weight') : doneLabel(d, parts, page, sets, asksFirst(d, page))) + '</button>') + '<div class="player-ways">' +
    (did ? '<button type="button" class="link" id="player-undo">Undo ' + esc(did.replace(/ \(.*\)$/, '')) + '</button>' : '') +
    (ends ? '' : '<button type="button" class="link" id="player-hurts" aria-haspopup="dialog">Something hurts?</button>') + '</div>';
}

// ---------- drawing ----------
let onPage = null;   // { key, says, view, done }: the page on screen, its button's words, what it shows and how many sets are done
let settlesAt = 0;  // when its button takes a tap. A double tap would reach the page it brings
let undo = null;    // { date, name, key, slots, skips, count, from }: what the last *Done* or *Skip* did, and the page it led to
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
  if(logging && (page === SESSION_NEXT || !isLogging(page))) logging = null;
  const view = viewOf(d, page), turned = !!onPage && !moved && onPage.view !== view, sets = setsOf(d, page);
  const el = $('#panel-player');
  if(!$('.player-page', el)) el.innerHTML = '<div class="player-top"><button type="button" class="round" id="player-close" aria-label="Close">' + icon('x', 'l') + '</button><div class="player-path"></div></div><div class="player-page"></div><div class="dock"></div>';
  const path = $('.player-path', el), box = $('.player-page', el), dock = $('.dock', el);
  const playPath = watch(path), play = watch(box, !moved ? 0 : way || (was && playerAt.index < was.index && key !== SESSION_NEXT ? -1 : 1));
  const mark = turned && view === 'rest' ? $$('.set-mark', box)[sets.done - 1] : null, markAt = mark && mark.getBoundingClientRect();
  path.innerHTML = pathHtml(now, page);
  box.innerHTML = playerPageHtml(now, page);
  const says = key + view + (sets ? sets.done : '') + playerDockHtml(now, page, false);
  if(!onPage || onPage.says !== says) settlesAt = performance.now() + SETTLES;
  dock.innerHTML = playerDockHtml(now, page, !!undo);
  if(moved) window.scrollTo(0, 0);
  onPage = { key, says, view, done: sets ? sets.done : 0 };
  keepAwake('player', page !== SESSION_NEXT);
  wirePlayer(el, now, page);
  playPath();
  play();
  await checkRest();
  // The disc grows out of the mark of the set that was just done.
  if(markAt) growInto($('.rest-big', box), markAt);
  if((moved || turned) && !$('.sheet.open')) $('#player-name').focus({ preventScroll: true });
}
function wirePlayer(el, now, page){
  const { d, rows, pages } = now;
  $('#player-close', el).onclick = closePlayer;
  $('#player-list', el).onclick = ()=>openPlayerSheet('list', now, page);
  const done = $('#player-done', el), hurts = $('#player-hurts', el), view = viewOf(d, page), on = (id, act, again) => { const x = $(id, el); if(x) x.onclick = e=>{ if(isSettled()){ if(!again) ignoreNextTap(e); act(); } }; };
  // The sound at the end of the rest needs the tap itself, and not what comes after it.
  if(done) done.onclick = view === 'log' ? e=>{ if(isSettled()){ ignoreNextTap(e); finishLog(true); } } : e=>{ if(isSettled()) ignoreNextTap(e); primeSound(); finishPage(now, page, isEnough(setsOf(d, page))); };
  on('#player-no-log', ()=>finishLog(false));
  on('#player-add-rest', addRest, true);   // each quick tap adds more
  on('#player-skip-rest', async ()=>{ stopRest(); await renderPlayer(); });
  on('#player-all-sets', ()=>finishPage(now, page, true));
  on('#player-one-more', ()=>{ primeSound(); finishPage(now, page); });
  on('#player-weight', async ()=>{ logging = { key: page.key, did: null }; undo = null; await renderPlayer(); });
  if(done && page !== SESSION_NEXT && rowsLeft(d, page).length && !painRows(d, page).length) feelTap(done);
  on('#player-undo', undoDone);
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
const isSettled = () => performance.now() >= settlesAt;
// `all` finishes an exercise with sets to go, for sets done without a tap or enough of a range.
async function finishPage(now, page, all = false){
  if(!isSettled()) return;
  settlesAt = performance.now() + SETTLES;
  if(page === SESSION_NEXT){ closePlayer(); return; }
  const still = await stillThere(now, page);
  if(!still) return;
  const { d } = still.now, r = page.rows[0], left = rowsLeft(d, still.page).length > 0, sets = left ? setsOf(d, still.page) : null;
  if(sets && !all && sets.done + 1 < sets.most){ await finishSet(still.now, r, sets); return; }
  if(!painRows(d, still.page).length){ await completePage(still.now, still.page); return; }
  // The last set is done, whatever the answer is.
  if(sets && !all && sets.done < sets.most){ saveCount(r, sets.most); buzz('set'); await renderPlayer(); }
  openPlayerSheet('pain', still.now, still.page);
}
async function finishSet({ d, rows }, r, sets){
  buzz('set');
  undo = null;
  // As a tick does: from here on a change of schedule leaves today's workout as it is.
  await freezeDay(d, rows, 'started');
  saveCount(r, sets.done + 1);
  rested = null;
  const secs = restSecondsFor(r.ex, r.color);
  startRest(secs, r.ex.name, restKey(r), sets.done + 1 >= sets.least);
  await renderPlayer();
  $('#hp-said').textContent = 'Set ' + (sets.done + 1) + ' done. Rest for ' + secs + ' seconds.';
}
// A rest stops when its exercise is no longer asked for: ticked, skipped, swapped, ruled out by a limit or a check-in, or
// yesterday's. Nothing may call a player back to work that has gone. Asked after every redraw, wherever the player is.
async function isRestWanted(of){
  const now = await todayNow();
  return asksForWork(now.d) && now.rows.some(r=>restKey(r) === of && !r.checked && !isSkippedToday(now.d, r) && hasSetsLeft(now.d, r));
}
export async function checkRest(){
  const of = restIsOf(), wanted = !of || await isRestWanted(of);
  if(!wanted && restIsOf() === of) stopRest();
}
whenRestEnds({
  wanted: isRestWanted,
  // Nothing calls to a player who is saying what hurts.
  quiet: ()=>!!$('.hp-modal.open') || (!!sheet && sheet.kind !== 'list'),
  // Over while its page is in sight: the next set is there without a tap.
  shown: ()=>{
    if(activePanel() !== 'player' || !onPage || onPage.view !== 'rest' || !playerAt) return false;
    rested = { of: restIsOf(), done: onPage.done };
    renderPlayer().then(()=>{ $('#hp-said').textContent = 'Rest is over. Next set.'; });
    return true;
  }
});
async function completePage({ d, rows }, page){
  const left = rowsLeft(d, page), r = page.rows[0], sets = setsOf(d, page), count = sets ? sets.done : 0, unlog = left.length ? await tick(d, rows, left, true) : null;
  const did = left.length ? { unlog, date: d.dateStr, name: isBeforeSession(page.part) ? 'the warm-up' : page.group ? inWords(page.part) : page.name, key: page.key, slots: left.map(x=>x.slotKey), skips: [], count } : null;
  if(sets && did){
    // The tick says it from here on.
    saveCount(r, 0);
    endRestOf(restKey(r));
    if(!unlog && asksWeight(d, r, rowFacts(d, r))){ undo = null; logging = { key: page.key, did }; await renderPlayer(); return; }
  }
  await moveOn(page, did, page.name + ' done.');
}
// *Save* or *Skip* under "What did you lift?". Opened to look back, it returns to the exercise.
async function finishLog(saves){
  if(!logging) return;
  const { key, did } = logging, page = (await todayNow()).pages.find(p=>p.key === key), unlog = saves ? await saveBoxes() : null;
  if(saves && !unlog){ toast('Enter the weight you used first (tap + or −).', 'warn'); return; }
  settlesAt = performance.now() + SETTLES;
  if(saves) buzz('set'); else dropDraft();
  logging = null;
  if(did && page) await moveOn(page, Object.assign(did, { unlog }), page.name + ' done.'); else await renderPlayer();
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
async function takeBack({ date, slots, skips, unlog, count }){
  const { d, rows } = await todayNow(), ticked = rows.filter(r=>r.checked && slots.indexOf(r.slotKey) >= 0);
  if(d.dateStr !== date) return;
  if(ticked.length) await tick(d, rows, ticked, false);
  if(unlog) await unlog();
  if(count && ticked.length) saveCount(ticked[0], count);
  if(skips.length) skipToday(skips, false);
}
async function skipRow({ d }, page, r){
  skipToday([r]);
  endRestOf(restKey(r));
  const did = { date: d.dateStr, name: 'skipping ' + r.ex.name, key: page.key, slots: [], skips: [r] };
  // The rest of a group is still to do.
  if(rowsLeft(d, page).length){ undo = Object.assign(did, { from: page.key }); await renderPlayer(); } else await moveOn(page, did, r.ex.name + ' skipped today.');
}
async function undoDone(){
  const at = onPage && !undo ? await todayNow() : null, here = at && at.pages.find(p=>p.key === onPage.key);
  if(here && !(logging && logging.did) && !here.group && rowsLeft(at.d, here).length && setsOf(at.d, here)){ await undoSet(at.d, here); return; }
  const took = undo || (logging && logging.did);
  logging = null;
  if(!took) return;
  undo = null;
  await takeBack(took);
  const now = await todayNow(), page = now.pages.find(p=>p.key === took.key);
  if(page) goTo(now, page);
  await renderPlayer(-1);
}
async function undoSet(d, page){
  const r = page.rows[0], { done } = setsOf(d, page);
  if(!done) return;
  saveCount(r, done - 1);
  rested = null;
  endRestOf(restKey(r));
  await renderPlayer();
}

// ---------- its sheets ----------
// 'list' is the whole workout, 'hurts' is *Something hurts?*, and 'pain' asks before it ticks work that has to be pain-free.
let sheet = null;   // { kind, html, settlesAt, now, page } while one is open
const sheetEl = () => $('#player-sheet'), sheetIn = () => $('#player-sheet > div');
const headOf = title => '<div class="sheet-head"><div><h2 class="title-s" id="player-sheet-name" tabindex="-1">' + title + '</h2></div><button type="button" class="round" data-way-out aria-label="Close">' + icon('x') + '</button></div>';
const choiceHtml = (attrs, name, detail) => '<button type="button" class="row tap" ' + attrs + '><span class="main"><b>' + name + '</b>' + (detail ? '<span class="quiet">' + detail + '</span>' : '') + '</span></button>';
function wholeHtml({ d, pages }, page){
  const before = page === SESSION_NEXT || isBeforeSession(page.part), sets = setsOf(d, page);
  const items = legOf(d, pages, before).map(p=>{
    const done = isPageDone(p), here = page !== SESSION_NEXT && p.key === page.key, some = p.rows.filter(r=>r.checked).length, skips = p.rows.filter(r=>isSkippedToday(d, r)).length, says = [here ? 'You are here' : p.optional ? 'Optional' : p.part.when, p.group ? '' : setsSoFar(d, p.rows[0], rowFacts(d, p.rows[0]).shownVol), skips ? (p.group ? skips + ' ' : '') + SKIPPED : ''].filter(Boolean).join(', ');
    return '<li class="stop' + (done ? ' done' : '') + (p.optional ? ' after' : '') + '" data-part="' + p.key + '" data-ticked="' + done + '"><div class="line"><span class="node' + (here ? ' here' : '') + '">' + (done ? icon('check') : pillarIcon(p.rows[0].color)) + '</span>' +
      '<button type="button" class="line-open" data-go="' + p.key + '"' + (here ? ' aria-current="step"' : '') + '><span class="line-name"><b>' + (done ? '<span class="struck">' + esc(p.name) + '</span>' : esc(p.name)) + '</b>' + (says ? '<span class="quiet">' + says.charAt(0).toUpperCase() + says.slice(1) + '</span>' : '') + '</span>' +
        (done ? '' : p.group ? groupSizeHtml(p.key, some, p.rows.length) : doseHtml(rowFacts(d, p.rows[0]).shownVol)) + '</button>' +
      (done || skips ? '<button type="button" class="link" data-untick="' + p.key + '" aria-label="Undo ' + esc(p.name) + '">Undo</button>' : '') + '</div></li>';
  });
  const session = d.session ? stopHtml('session', icon(d.session === 'game' ? 'trophy' : 'calendar', 's'), d.session === 'game' ? 'Game' : 'Practice', '') : '';
  return headOf('Today\'s workout') + '<div class="sheet-body" tabindex="0"><ol class="stops">' + (before ? items.join('') + session : session + items.join('')) + '</ol></div>' +
    // For sets done without a tap. Here and not on the page, where it would look like another *Set done*.
    (sets && !page.group && rowsLeft(d, page).length && sets.done < sets.most ? '<div class="sheet-foot"><button type="button" class="button" data-all="sets">Mark ' + esc(page.name) + ' done</button></div>' : '');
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
  if(performance.now() < open.settlesAt && ['skip', 'stop', 'hurt', 'untick', 'all'].some(name=>at(name) !== undefined)) return;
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
  } else if(at('all') !== undefined){
    ignoreNextTap(e);
    dropSheet();
    settlesAt = 0;
    await finishPage(now, page, true);
  } else if(at('stop') !== undefined){
    ignoreNextTap(e);
    stopRest();
    if(now.d.dateStr === todayStr) stopForToday();
    closePlayer();
  } else if(at('skip') !== undefined || at('hurt') !== undefined){
    const slotKey = at('skip'), hurt = at('hurt');
    ignoreNextTap(e);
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
