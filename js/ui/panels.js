// Where the player is: one of three tabs, or a page open on top of it (a day, the week's games, You and
// what is behind it). Pages stack, and Back goes to the one below, at the height it was left at.
import { todayStr } from '../storage/state.js';
import { isDate, mondayOf } from '../util.js';
import { metaGet, metaSet } from '../storage/local.js';
import { renderLibrary } from './bank.js';
import { renderEditWeek } from './edit-week.js';
import { canOpenEvent, eventPageClosed, renderEvent } from './events.js';
import { wantsCheckIn } from './status-card.js';
import { $, $$, lostFocus } from './dom.js';
import { isGuidePage, renderGuide } from './how-it-works.js';
import { monthOf, renderMonth } from './month.js';
import { arrive, growInto, moveInto, turnScreen, withoutMotion } from './motion.js';
import { checkRest, renderPlayer } from './player.js';
import { renderProgress } from './progress.js';
import { isProgressPage, progressPageArrives, renderProgressPage } from './progress-pages.js';
import { isSettingUp, isSetupStep, renderSetup, stepsToHere } from './setup.js';
import { renderDay } from './today.js';
import { closePanels, setCalMonthAnchor, setDayViewDate, setWeekAnchor } from './view.js';
import { renderDays } from './week.js';
import { isYouPage, renderYouPage } from './you.js';
import { keepAwake } from './awake.js';

// pages: [{ name, y, opener, day, on, id }], with how far down the screen below was, what was tapped there, the day it was
// opened, for some the date it shows, and for an event's its id, or 'new'. In setup each question after the first is one, by its id
let tab = 'day', pages = [];
// Week or Month in Plan, as this phone last had it.
let planView = metaGet('planView', 'week') === 'month' ? 'month' : 'week';

// ---------- what is on screen ----------
// 'day', 'week', 'month' or 'progress', or the page on top. Until setup is done, it lies where the tabs do.
export function activePanel(){ return pages.length ? pages[pages.length - 1].name : isSettingUp() ? 'setup' : tab === 'plan' ? planView : tab; }
const STANDING = { day: 'day', week: 'plan', month: 'plan', progress: 'progress', library: 'library', player: 'player', date: 'date', 'edit-week': 'edit-week', event: 'event', setup: 'setup' };
const screenOf = name => $('#panel-' + (STANDING[name] || (isProgressPage(name) ? 'progress-page' : isGuidePage(name) ? 'guide' : 'you')));
// The day whose page is open, also under the player's, or null. Without one, the Today tab shows today.
export const dayOnPage = () => (pages.find(p=>p.name === 'date') || { on: null }).on;
// The day or the Monday that an open page is about, or null.
export const datedPage = () => (pages.find(p=>p.on) || { on: null }).on;
// The event whose page is open, or null.
export const eventOnPage = () => (pages.find(p=>p.name === 'event') || { id: null }).id;
// The question on screen, or null for the first one.
export const setupStep = () => activePanel() === 'setup' && pages.length ? pages[pages.length - 1].id : null;
// The screen that draws a day, for a sheet that is open over it.
export const dayPanel = () => dayOnPage() ? 'date' : 'day';
const DATED = ['date', 'edit-week'];
// A page that was opened for today goes on being today's, after midnight or a reload the next day: what is ticked and
// answered on it is for the day it is. Any other day stays.
const asOfNow = p => p.name === 'date' && p.on === p.day && p.day !== todayStr ? Object.assign({}, p, { on: todayStr, day: todayStr }) : p;
export function followToday(){
  if(!pages.some(p=>asOfNow(p) !== p)) return;
  pages = pages.map(asOfNow);
  closePanels();
  paintPlace();
  replacePlace();
}
const isPage = name => name === 'library' || isGuidePage(name) || isYouPage(name) || isProgressPage(name);
// The player is for one day, so it isn't opened again on the next.
// Setup opens nothing but its own questions.
const canReopen = p => isSettingUp() || p.name === 'setup' ? p.name === 'setup' && isSetupStep(p.id) : p.name === 'player' ? p.day === todayStr : p.name === 'event' ? canOpenEvent(p.id) : DATED.indexOf(p.name) >= 0 ? isDate(p.on) : isPage(p.name);

export function updateTabBadge(){
  const today = $('.tab[data-tab="day"]');
  if(today) today.classList.toggle('needs-checkin', wantsCheckIn());
}
function paintPlace(){
  const now = screenOf(activePanel()), dated = pages.filter(p=>p.on).pop();
  setDayViewDate(dayOnPage() || todayStr);
  // The week below is the one of the day that is open, and so is the month. Opened from Progress, a day leaves Plan as it was.
  if(dated && tab !== 'progress') setWeekAnchor(mondayOf(dated.on));
  if(dated && tab !== 'progress' && planView === 'month') setCalMonthAnchor(monthOf(dated.on));
  $$('.tab').forEach(t=>{
    const on = t.dataset.tab === tab;
    if(on && !t.classList.contains('active')) moveInto($('#tab-mark'), t);
    t.classList.toggle('active', on);
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
  });
  $$('.screen').forEach(p=>p.classList.toggle('active', p === now));
  $$('[data-plan]').forEach(b=>b.setAttribute('aria-pressed', String(b.dataset.plan === planView)));
  $('#plan-week').hidden = planView !== 'week';
  $('#plan-month').hidden = planView !== 'month';
  $('.top').classList.toggle('on-page', pages.length > 0);
  if(activePanel() !== 'player') keepAwake('player', false);
  if(!eventOnPage()) eventPageClosed();
}
async function drawPlace(){
  const name = activePanel();
  if(name === 'day' || name === 'date') await renderDay();
  else if(name === 'week') await renderDays();
  else if(name === 'month') await renderMonth();
  else if(name === 'edit-week') await renderEditWeek();
  else if(name === 'event') renderEvent();
  else if(name === 'progress') await renderProgress();
  else if(isProgressPage(name)) await renderProgressPage(name);
  else if(name === 'player') await renderPlayer();
  else if(name === 'setup') await renderSetup();
  else if(name === 'library') renderLibrary();
  else if(isGuidePage(name)) renderGuide(name);
  else if(isYouPage(name)) renderYouPage(name);
  if(name !== 'player' && name !== 'setup') await checkRest();
}
function toHeight(y){ try { window.scrollTo(0, y); } catch(e){} }

// ---------- tabs ----------
export async function showTab(name, view = planView){
  const before = activePanel(), open = pages.length;
  tab = name;
  pages = [];
  if(open) travel(-open);
  if(name === 'plan' && view !== planView){ planView = view; metaSet('planView', view); }
  const changed = activePanel() !== before;
  if(changed) $('#panel-' + name).classList.add('fades');
  paintPlace();
  // A new section starts at its top.
  if(changed) toHeight(0);
  await (changed ? withoutMotion(drawPlace) : drawPlace());
  if(changed && (activePanel() === 'week' || name === 'progress')) arrive($('#panel-' + name));
  updateTabBadge();
}
// Today and the week bring an open sheet for one of their days up to date.
export async function rerenderActive(){
  await drawPlace();
  updateTabBadge();
}

// ---------- pages ----------
const focusOn = el => { if(el) el.focus({ preventScroll: true }); };
// Pages that load their day or week first have no title to focus before that.
const LOADS = ['player', 'date', 'edit-week'];
export function openPage(name, on = null, id = null){
  if(activePanel() === name) return;
  const at = document.activeElement, title = name === 'player' ? $('.screen.active .day-title') : null, from = title && title.getBoundingClientRect();
  let drawn;
  const change = ()=>{
    pages = pages.concat({ name, y: window.scrollY || 0, opener: at && at.id, day: todayStr, on, id });
    if(name === 'date') closePanels();
    const el = screenOf(name);
    el.classList.toggle('fades', !!title);   // or it slides
    paintPlace();
    drawn = withoutMotion(drawPlace);
    toHeight(0);
    return el;
  };
  if(title) change(); else turnScreen(screenOf(activePanel()), change, 1);
  remember();
  const arrived = ()=>{ const head = $('h2', screenOf(name)); focusOn(head); return head; };
  // The player loads its day first, and the name of the day turns into its title.
  if(name === 'player') drawn.then(()=>{ if(activePanel() === name) growInto(arrived(), from); });
  else if(LOADS.indexOf(name) >= 0) drawn.then(()=>{ if(activePanel() === name) arrived(); });
  else arrived();
  // Its title is there at once, and its charts once they are drawn.
  if(isProgressPage(name)) drawn.then(()=>{ if(activePanel() === name) progressPageArrives(); });
}
// The next question of setup. Its header stays where it is, so setup.js slides the question itself.
export async function openStep(id){
  const at = document.activeElement;
  pages = pages.concat({ name: 'setup', y: 0, opener: at && at.id, day: todayStr, on: null, id });
  remember();
  paintPlace();
  await drawPlace();
  if(setupStep() === id) focusOn($('#setup-title'));   // the copy that slides out has no ids
}
// Everything that is open goes, without a redraw: setup is over, or starts again.
export function clearPlace(){
  const open = pages.length;
  pages = [];
  if(open) travel(-open);
  paintPlace();
}
// From an open day to the one before or after it. Back then goes to that day in its week or month.
export async function turnTo(dateStr){
  const page = pages[pages.length - 1];
  if(!page || page.name !== 'date') return;
  // A row in the week, or a day of the month. The screen below starts at its top if that shows another one now.
  const { opener } = page, view = opener === 'month-' + page.on ? 'month-' : opener === 'week-' + page.on ? 'week-' : '', whole = view === 'month-' ? monthOf : mondayOf;
  pages = pages.slice(0, -1).concat(Object.assign({}, page, { on: dateStr, day: todayStr }, whole(dateStr) === whole(page.on) ? {} : { y: 0 }, view ? { opener: view + dateStr } : {}));
  closePanels();
  paintPlace();
  replacePlace();
  await drawPlace();
}

// From an open event to another one, whose draft was left.
export async function turnToEvent(id){
  const page = pages[pages.length - 1];
  if(!page || page.name !== 'event' || page.id === id) return;
  pages = pages.slice(0, -1).concat(Object.assign({}, page, { id }));
  paintPlace();
  replacePlace();
  await withoutMotion(drawPlace);
  toHeight(0);
  focusOn($('h2', screenOf('event')));
}

function closeTo(left, slides = true){
  const from = screenOf(activePanel()), { y, opener } = pages[left];
  let drawn;
  const change = ()=>{
    pages = pages.slice(0, left);
    const el = screenOf(activePanel());
    el.classList.remove('fades');
    paintPlace();
    drawn = withoutMotion(drawPlace);
    toHeight(y);
    // After a reload the screen below is still empty, and gets its height once drawn.
    if((window.scrollY || 0) < y) drawn.then(()=>{ if(pages.length === left && el === screenOf(activePanel())) toHeight(y); });
    return el;
  };
  if(from === screenOf('setup')){   // it slides by itself
    pages = pages.slice(0, left);
    paintPlace();
    drawn = slides ? drawPlace() : withoutMotion(drawPlace);
  } else if(slides) turnScreen(from, change, -1); else change();
  updateTabBadge();
  if(!opener) return;
  const back = ()=>focusOn(document.getElementById(opener));
  back();
  // Another week's row is there only once that is drawn.
  drawn.then(()=>{ if(pages.length === left && lostFocus()) back(); });
}
export function goBack(){
  if(!pages.length) return;
  closeTo(pages.length - 1);
  travel(-1);
}

// ---------- the phone's Back ----------
// Each open page has one entry in the browser's history, so Back closes it instead of leaving the
// app. An entry says what is open, so it can be opened again after a reload.
let landed = null, moves = Promise.resolve();
const whenStill = move => { moves = moves.then(move).catch(e=>console.warn('History:', e)); };
function remember(isSheet = false){
  const state = { tab, pages, sheet: isSheet ? sheetOuts.length : 0 };   // how many are open
  whenStill(()=> window.history.pushState(state, ''));
}
// The open page shows something else now, so its entry says so too.
function replacePlace(){
  const state = { tab, pages, sheet: sheetOuts.length };
  whenStill(()=> window.history.replaceState(state, ''));
}
// Our own steps. They end in the same event as the phone's Back, which then has nothing to do.
function travel(steps){
  whenStill(()=> new Promise(done=>{ landed = done; window.history.go(steps); }));
}
// An open sheet from js/ui/sheet.js has one too, and so has one opened from it. Each `out` closes its own.
const sheetOuts = [];
export function sheetOpened(out){ sheetOuts.push(out); remember(true); }
// Closed by the player, so its entry goes. After the phone's Back it is gone already.
export function sheetClosed(out){
  const at = sheetOuts.lastIndexOf(out);
  if(at < 0) return;
  sheetOuts.splice(at, 1);
  travel(-1);
}
// The older sheets with a way out that changes nothing. A question that needs an answer has none, and stays.
function closeSheet(){
  const open = $$('.hp-modal.open').pop(), out = open && $('[data-way-out]', open);
  if(out) out.click();
  return !!open;
}
window.addEventListener('popstate', e=>{
  if(landed){ const done = landed; landed = null; done(); return; }
  if(sheetOuts.length) sheetOuts.pop()();
  // Forward, to a sheet that is closed: there is nothing to open again.
  else if(e.state && e.state.sheet){ travel(-1); return; }
  const next = (e.state && e.state.pages) || [];
  if(next.length > pages.length && next.every(canReopen)) reopen(e.state);   // Forward
  else if(next.length < pages.length){
    if(closeSheet()) travel(pages.length - next.length);
    // Safari may have shown the page sliding away already, under the player's finger.
    else closeTo(next.length, !e.hasUAVisualTransition);
  }
});
function reopen(state){
  tab = state.tab;
  pages = state.pages.map(asOfNow);
  paintPlace();
  const drawn = withoutMotion(drawPlace);
  toHeight(0);
  return drawn;
}
// The privacy page has no script, so its link back starts the app afresh. This tab remembers what was open.
export function leaveForPrivacy(){
  try { sessionStorage.setItem('place', JSON.stringify({ tab, pages })); } catch(e){}
}
function backFromPrivacy(){
  let left = null;
  try { left = JSON.parse(sessionStorage.getItem('place')); sessionStorage.removeItem('place'); } catch(e){}
  if(!left || window.history.state || !/\/privacy(\.html)?$/.test(document.referrer)) return null;
  left.pages.forEach((p, i)=> whenStill(()=> window.history.pushState({ tab: left.tab, pages: left.pages.slice(0, i + 1) }, '')));
  return left;
}
// After a reload, such as the one that loads a new version, and after the privacy page. Resolves once a page that was open
// is drawn again.
export function startPlace(){
  try { window.history.scrollRestoration = 'manual'; } catch(e){}
  const was = backFromPrivacy() || window.history.state, open = (was && Array.isArray(was.pages) && was.pages) || [];
  if(was && was.sheet) travel(-was.sheet);   // sheets aren't opened again
  if(isSettingUp() && !(open.length && open.every(canReopen))){
    // Where it was left, with the questions before it under Back.
    if(open.length) travel(-open.length);
    const back = stepsToHere().map(id=>({ name: 'setup', y: 0, opener: null, day: todayStr, on: null, id }));
    back.forEach((p, i)=> whenStill(()=> window.history.pushState({ tab: 'day', pages: back.slice(0, i + 1), sheet: 0 }, '')));
    return reopen({ tab: 'day', pages: back });
  }
  if(open.length && open.every(canReopen) && $('.tab[data-tab="' + was.tab + '"]')) return reopen(was);
  if(open.length) travel(-open.length);
  return Promise.resolve();
}
