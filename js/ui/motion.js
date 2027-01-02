// Everything that moves on screen. Screens call these and never animate by themselves, so the
// phone's reduce-motion setting turns all of it off in one place: css/tokens.css then sets every
// duration to 0, and both the CSS and this file read their durations there.
//
// Moving parts are the real ones, not pictures of them, so a tap always lands. Drawing, saving
// and ticking never wait for any of this.
//
//   data-part="key"    a piece that can be added, removed or change height: a row, a card
//                      (with data-is and data-dose, what it holds and how much, so a change shows)
//   data-fold="key"    a piece that opens and closes in place
//   data-turn="key"    a region that slides when the day, week or month changes
//   data-count="key"   words with numbers that run to their new value
//   data-bar="key"     a bar whose width shows an amount

import { $, $$ } from './dom.js';

const token = name => window.getComputedStyle ? window.getComputedStyle(document.documentElement).getPropertyValue('--' + name).trim() : '';
const lasts = name => parseFloat(token(name)) || 0;
// Off with reduce-motion on, and wherever the browser can't say.
export const moving = () => lasts('slow') > 0;

function play(el, frames, time = 'slow', curve = 'ease'){
  const duration = lasts(time);
  return duration && el.animate ? el.animate(frames, { duration, easing: token(curve) }) : null;
}
const px = n => n + 'px';
const heightOf = el => el.getBoundingClientRect().height;
const shown = el => heightOf(el) > 0;

// ---------- opening and closing ----------
const FLAT = { height: '0', paddingTop: '0', paddingBottom: '0', marginTop: '0', marginBottom: '0' };
const growing = new Map();   // what is changing height now -> how to stop it
// From a height in pixels to the one it has now, taking what is below along. `after` runs at the end.
function grow(el, from, after){
  const stop = growing.get(el);
  if(stop && Math.abs(heightOf(el) - from) < 1) return;   // on its way already
  if(stop) stop();
  const style = window.getComputedStyle(el), to = heightOf(el), hidden = !to, inline = el.style.display;
  if(Math.abs(to - from) < 1 || !moving()){ if(after) after(); return; }
  if(hidden) el.style.display = 'block';
  const full = { height: px(to || from), paddingTop: style.paddingTop, paddingBottom: style.paddingBottom, marginTop: style.marginTop, marginBottom: style.marginBottom };
  const start = from ? Object.assign({}, full, { height: px(from) }) : FLAT, end = hidden ? FLAT : full;
  el.classList.add('growing');
  const run = play(el, [start, end]);
  const done = ()=>{ growing.delete(el); el.classList.remove('growing'); if(hidden) el.style.display = inline; if(after) after(); };
  growing.set(el, ()=>{ run.onfinish = null; run.cancel(); done(); });
  run.onfinish = done;
}
// For what opens in place without a redraw. `change` shows or hides it.
export function fold(el, change, after){
  const from = heightOf(el), stop = growing.get(el);
  if(stop) stop();
  change();
  grow(el, from, after);
}

// ---------- copies ----------
// What leaves the page is a copy, so nothing in it can be tapped, read out or found by the app.
function leavingCopy(el){
  const copy = el.cloneNode(true);
  [copy, ...copy.querySelectorAll('*')].forEach(x=>{ ['id', 'data-part', 'data-fold', 'data-turn', 'data-count', 'data-bar', 'data-next', 'data-date', 'data-slotkey'].forEach(a=>x.removeAttribute(a)); });
  copy.classList.remove('screen', 'active');
  copy.classList.add('leaving');
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  return copy;
}

// ---------- numbers ----------
const counting = new Map();   // element -> its run
const NUMBER = /(\d+)/;
function countUp(el, before){
  const now = el.textContent.split(NUMBER), old = before.split(NUMBER), start = Date.now(), length = lasts('glide');
  // Only the numbers may differ: "3/10" runs to "4/10", but not to "Go".
  if(!length || now.length < 2 || old.length !== now.length || now.some((t, i)=> i % 2 === 0 && t !== old[i])) return;
  const run = {};
  counting.set(el, run);
  const step = ()=>{
    if(counting.get(el) !== run) return;
    const at = Math.min(1, (Date.now() - start) / length), eased = 1 - (1 - at) ** 3;
    el.textContent = now.map((t, i)=> i % 2 ? Math.round(Number(old[i]) + (Number(t) - Number(old[i])) * eased) : t).join('');
    if(at < 1 && el.isConnected) requestAnimationFrame(step); else counting.delete(el);
  };
  step();
}
const stopCounting = el => counting.forEach((run, x)=>{ if(el.contains(x)) counting.delete(x); });

// ---------- a redraw ----------
const keyed = (el, name) => $$('[data-' + name + ']', el).map(x=>[x.dataset[name], x]);
// Where the player was, so that a redraw doesn't lose their place on the keyboard. Not in a text
// box or a menu: focus there would open the phone's keyboard.
function placeIn(el){
  const at = document.activeElement;
  if(!at || !at.closest || !el.contains(at) || /^(?:INPUT|SELECT|TEXTAREA)$/.test(at.tagName)) return null;
  const part = at.closest('[data-part]'), role = at.dataset.role;
  return part && role ? '[data-part="' + part.dataset.part + '"] [data-role="' + role + '"]' : at.id ? '#' + at.id :
    at.dataset.date ? '[role="button"][data-date="' + at.dataset.date + '"]' : null;
}
// While a tab is being opened, what changed since it was last seen isn't played.
let still = 0;
export async function withoutMotion(draw){
  still++;
  try { await draw(); } finally { still--; }
}
// A page can only slide out where the browser can hide what is off the side.
const canSlide = () => !!window.CSS && window.CSS.supports('overflow', 'clip');
// Call it before redrawing `el`, and what it returns once the new screen is there: it then plays
// the difference. With `way`, 1 for later and -1 for earlier, the whole page slides instead.
export function watch(el, way = 0){
  stopCounting(el);
  const place = placeIn(el);
  const focus = ()=>{ const at = place && $(place, el); if(at && at !== document.activeElement) at.focus({ preventScroll: true }); };
  if(still || !moving() || !shown(el) || !el.childElementCount) return focus;
  if(way && !canSlide()) return focus;
  if(way){
    $$('.leaving', el).forEach(copy=>copy.remove());
    const pages = keyed(el, 'turn').map(([key, x])=>({ key, copy: leavingCopy(x), box: x.getBoundingClientRect() }));
    return ()=>{ focus(); turnPage(el, pages, way); };
  }
  const parts = keyed(el, 'part').map(([key, x])=>({ key, el: x, height: heightOf(x), ticked: x.dataset.ticked, is: x.dataset.is, dose: x.dataset.dose }));
  const folds = new Map(keyed(el, 'fold').map(([key, x])=>[key, heightOf(x)]));
  const counts = new Map(keyed(el, 'count').map(([key, x])=>[key, x.textContent]));
  const bars = new Map(keyed(el, 'bar').map(([key, x])=>[key, x.getBoundingClientRect().width]));
  const next = $('[data-next]', el), nextKey = next && next.dataset.next, nextBox = next && next.getBoundingClientRect();
  return ()=>{
    focus();
    keyed(el, 'count').forEach(([key, x])=>{ if(counts.has(key) && counts.get(key) !== x.textContent) countUp(x, counts.get(key)); });
    keyed(el, 'bar').forEach(([key, x])=>{ if(bars.has(key)) runBar(x, bars.get(key)); });
    const now = $('[data-next]', el);
    if(nextBox && nextBox.height && now && now.dataset.next !== nextKey) runTo(now, nextBox);
    playParts(el, parts, folds);
  };
}
function playParts(el, before, folds){
  const moved = [], old = new Map(before.map(p=>[p.key, p])), now = keyed(el, 'part'), left = new Set(now.map(([key])=>key));
  keyed(el, 'fold').forEach(([key, x])=>{
    const from = folds.get(key), to = heightOf(x);
    if(from === undefined || !from === !to) return;
    const box = x.parentElement;
    box.classList.add(to ? 'just-opened' : 'just-closed');
    grow(x, from);
    moved.push(x);
  });
  const inMoved = x => moved.some(m=>m.contains(x) || x.contains(m));
  now.forEach(([key, x])=>{
    const was = old.get(key);
    if(!inMoved(x)) grow(x, was ? was.height : 0);
    if(!was) return;
    if(was.ticked !== x.dataset.ticked) x.classList.add(x.dataset.ticked === 'true' ? 'just-ticked' : 'just-unticked');
    if(was.is !== x.dataset.is) x.classList.add('just-swapped');
    if(was.dose !== x.dataset.dose) x.classList.add('just-resized');
  });
  // What is gone closes where it was: after the piece that came before it, or else before the one after it.
  let last = null;
  before.forEach((p, i)=>{
    const here = now.find(([key])=>key === p.key);
    if(here){ last = here[1]; return; }
    if(!p.height) return;
    const copy = leavingCopy(p.el), later = before.slice(i + 1).find(x=>left.has(x.key)), after = later && now.find(([key])=>key === later.key)[1];
    if(last && last.parentElement && !inMoved(last)) last.after(copy);
    else if(after && !inMoved(after)) after.before(copy);
    else return;
    last = copy;
    const from = heightOf(copy);
    copy.classList.add('gone');
    grow(copy, from || p.height, ()=>copy.remove());
  });
}
function runBar(x, from){
  const to = x.getBoundingClientRect().width;
  if(Math.abs(to - from) >= 1) play(x, [{ width: px(from) }, { width: px(to) }], 'glide');
}
// A ring runs from the old place to the new one, and is then the new one's own edge.
function runTo(x, from){
  const to = x.getBoundingClientRect();
  if(!to.height) return;
  const ring = document.createElement('i');
  ring.className = 'next-ring';
  ring.setAttribute('aria-hidden', 'true');
  x.appendChild(ring);
  const run = play(ring, [{ transform: 'translate(' + px(from.left - to.left) + ',' + px(from.top - to.top) + ')' }, { transform: 'none' }], 'glide');
  run.onfinish = ()=>ring.remove();
}
function turnPage(el, pages, way){
  keyed(el, 'turn').forEach(([key, x])=>{
    const was = pages.find(p=>p.key === key);
    if(was) slidePast(x, was, way);
  });
}
// `x` comes in from the side as a copy of what was there goes out of the other.
function slidePast(x, was, way){
  // Far enough to be off the screen on that side, or out of the title's own space.
  const page = window.innerWidth, { left, right, width } = was.box, small = width < page / 2;
  const gone = way > 0 ? -(small ? width : right) : small ? width : page - left, far = way > 0 ? (small ? width : page - left) : -(small ? width : right);
  was.copy.classList.add('page');
  was.copy.classList.toggle('small', small);
  x.classList.toggle('sliding', small);
  x.before(was.copy);
  was.copy.style.width = px(width);
  const at = was.copy.getBoundingClientRect();
  was.copy.style.left = px(left - at.left);
  was.copy.style.top = px(was.box.top - at.top);
  play(x, [{ transform: 'translateX(' + px(far) + ')' }, { transform: 'none' }], 'glide');
  play(was.copy, [{ transform: 'none' }, { transform: 'translateX(' + px(gone) + ')' }], 'glide').onfinish = ()=>was.copy.remove();
}
// From one whole screen to another: a page opening over a tab (1), or going back (-1).
// `change` shows the new one and returns it.
export function turnScreen(from, change, way){
  $$('.leaving.page').forEach(copy=>copy.remove());
  const was = moving() && canSlide() && shown(from) ? { copy: leavingCopy(from), box: from.getBoundingClientRect() } : null;
  const to = change();
  if(was) slidePast(to, was, way);
}

// ---------- one thing at a time ----------
// Opening a page of progress: numbers and bars run up from nothing, and lines draw.
export function arrive(el){
  if(!moving() || !shown(el)) return;
  el.classList.add('arriving');
  setTimeout(()=>el.classList.remove('arriving'), lasts('glide') * 2);
  $$('[data-count]', el).forEach(x=>{ if(x.textContent.split(NUMBER).length === 3) countUp(x, x.textContent.replace(NUMBER, '0')); });
  $$('[data-bar]', el).forEach(x=>runBar(x, 0));
}
// Moves an element into another one, sliding from where it was.
export function moveInto(el, home){
  const from = el.getBoundingClientRect();
  home.prepend(el);
  const to = el.getBoundingClientRect();
  if(from.width && to.width) play(el, [{ transform: 'translate(' + px(from.left - to.left) + ',' + px(from.top - to.top) + ')' }, { transform: 'none' }], 'glide', 'spring');
}
// A title that becomes the next screen's: `to` starts where the old one was, at `from`, as tall as it was.
export function growInto(to, from){
  const box = to && to.getBoundingClientRect();
  if(!box || !box.height || !from || !from.height) return;
  play(to, [{ transformOrigin: '0 0', transform: 'translate(' + px(from.left - box.left) + ',' + px(from.top - box.top) + ') scale(' + Math.min(1.5, from.height / box.height) + ')' }, { transformOrigin: '0 0', transform: 'none' }], 'glide');
}
// A message goes back where it came from.
export function leave(el){
  const run = moving() && el.isConnected ? play(el, [{ transform: 'none' }, { transform: 'translateY(-200%)' }]) : null;
  if(run) run.onfinish = ()=>el.remove(); else el.remove();
}
export function glideTo(el, block = 'start'){
  growing.forEach(stop=>stop());   // or it would aim for where things are now, and stop short
  try { el.scrollIntoView({ block, behavior: moving() ? 'smooth' : 'auto' }); } catch(e){ el.scrollIntoView(); }
}
// Lights up the whole screen once, for the end of a rest: it has to be seen by someone who isn't looking. Once only,
// because a screen that blinks can set off a seizure. Taps go through it.
export function flash(){
  if(!moving()) return;
  const light = document.createElement('div');
  light.className = 'flash';
  light.onanimationend = ()=>light.remove();
  document.body.appendChild(light);
}
// The whole page in other colors: the old background lies over it and goes. Taps go through it. `change` is what changes them.
export function recolor(change){
  const back = ()=> moving() ? window.getComputedStyle(document.body).backgroundColor : '', was = back();
  change();
  if(back() === was) return;
  const veil = document.createElement('div');
  veil.className = 'veil';
  veil.style.backgroundColor = was;
  veil.onanimationend = ()=>veil.remove();
  document.body.appendChild(veil);
}
// Covers the whole screen with one giant word, for a rest that ends without a sound. It goes by itself, or with a tap,
// which does nothing else: what is under it can't be seen. It doesn't move, so reduce-motion changes nothing.
const COVERS = 5000;   // ms
let uncover = null;
export function coverScreen(word, detail){
  if(uncover) uncover();
  const cover = document.createElement('div'), big = document.createElement('b'), small = document.createElement('span');
  cover.className = 'cover'; cover.setAttribute('role', 'alert');
  big.textContent = word; small.textContent = detail;
  cover.append(big, small);
  const timer = setTimeout(()=>uncover(), COVERS);
  uncover = ()=>{ clearTimeout(timer); cover.remove(); uncover = null; };
  cover.onclick = ()=>uncover();
  document.getElementById('husky-root').appendChild(cover);
}
// ---------- the loading screen ----------
// Takes it off the screen that has just been drawn under it. Its mark flies to the one on the page, which is the mark
// alone, or the left end of a whole logo. Without one in sight it fades with the rest.
export function liftLoading(){
  const loading = document.getElementById('loading');
  if(!loading) return;
  const marks = $$('.loading-mark', loading), mark = marks.find(shown) || marks[0], home = moving() && $$('.logo img, .setup-open img').find(x=>shown(x) && x.getBoundingClientRect().bottom > 0);
  if(!moving() || !mark.animate){ loading.remove(); return; }
  loading.classList.add('lifting');
  const from = mark.getBoundingClientRect(), to = home && home.getBoundingClientRect(), flies = to && from.height, alone = flies && to.width < to.height * 2;
  if(flies){
    mark.classList.add('flies');
    // There is only ever one mark. A whole logo stays, or its name would cut in at the end.
    if(alone) home.style.visibility = 'hidden';
    mark.animate([{ transformOrigin: '0 0', transform: 'none' }, { transformOrigin: '0 0', transform: 'translate(' + px(to.left - from.left) + ',' + px(to.top - from.top) + ') scale(' + to.height / from.height + ')' }], { duration: lasts('slow'), easing: token('ease'), fill: 'forwards' });
  }
  setTimeout(()=>{ loading.remove(); if(alone) home.style.visibility = ''; }, lasts(flies ? 'slow' : 'fast'));
}

// ---------- a finished day ----------
// Fills the whole screen for the tap that finished the day. `html` is the teal block the page has at `block`, made
// giant, with the title of the page over it. It grows from the finger while the disc flies, and then shrinks into the
// block. A tap anywhere goes through it and ends it. With reduce-motion it is a picture that stands for a moment. `next`
// is a second screen ({ html, shown }), which comes before it shrinks, or right after the tap that ended it, unless that tap led away.
const STANDS = 900, SAME_TAP = 350, NEAR = 24;   // ms, ms, px: the second tap of a double tap ends nothing
let finger = null, unfill = null;
document.addEventListener('pointerdown', e=>{ finger = { x: e.clientX, y: e.clientY, when: Date.now(), covered: !!unfill }; }, true);
// Whether this click is a finger's that came through the giant block, and so couldn't see what it hit.
export const tappedThrough = click => click.detail > 0 && !!finger && finger.covered;
// Where it is on the page, whatever is sliding or how far down the page is.
function placeOf(el){
  let left = 0, top = 0;
  for(let x = el; x; x = x.offsetParent){ left += x.offsetLeft; top += x.offsetTop; }
  return { left, top };
}
// The block, or the one that a redraw put in its place.
const onPageNow = block => block.isConnected ? block : document.querySelector('.screen.active .day-end');
export function fillScreen(html, block, title, next = null){
  if(unfill) unfill();
  if(!shown(block)) return false;
  const cover = document.createElement('div'), from = finger && Date.now() - finger.when < 2000 ? finger : { x: window.innerWidth / 2, y: window.innerHeight }, at = placeOf(title), moves = moving() && !!cover.animate;
  cover.className = 'finish';
  cover.setAttribute('aria-hidden', 'true');
  // In numbers: a page that is still sliding out past the edge makes the browser count the screen as larger for a moment.
  Object.assign(cover.style, { width: px(window.innerWidth), height: px(window.innerHeight) });
  cover.style.setProperty('--x', px(from.x));
  cover.style.setProperty('--y', px(from.y));
  const room = px(window.innerHeight - at.top - title.offsetHeight);   // under the title
  cover.style.setProperty('--room', room);
  cover.innerHTML = html;
  // The page's own title comes out from under this one, so it can't be seen to move.
  const name = title.cloneNode(true);
  ['id', 'data-part', 'data-is', 'tabindex'].forEach(a=>name.removeAttribute(a));
  Object.assign(name.style, { left: px(at.left), top: px(at.top), width: px(title.offsetWidth) });
  cover.append(name);
  const end = ()=>{
    clearTimeout(timer);
    ['pointerdown', 'keydown'].forEach(type=>document.removeEventListener(type, stop, true));
    cover.remove();
    unfill = null;
  };
  const stop = e=>{
    if(e.type === 'pointerdown' && Date.now() - from.when <= SAME_TAP && Math.hypot(e.clientX - from.x, e.clientY - from.y) <= NEAR) return;
    end();
    if(next) timer = setTimeout(()=>standScreen(next, block, room, ''), SAME_TAP);
  };
  const land = ()=>{
    if(next){ end(); standScreen(next, block, room, ' after'); return; }
    const to = onPageNow(block);
    if(!moves || !to || !shown(to)){ end(); return; }
    shrinkInto(cover, to);
    timer = setTimeout(()=>{ end(); throwConfetti($('.day-end-disc i', to)); }, lasts('glide'));
  };
  let timer = setTimeout(land, moves ? lasts('finish') : STANDS);
  unfill = end;
  ['pointerdown', 'keydown'].forEach(type=>document.addEventListener(type, stop, true));
  document.getElementById('husky-root').appendChild(cover);
  // Once it covers all, the page goes to its top under it, also for someone who ends it with a tap.
  setTimeout(()=>{ if(shown(block)) window.scrollTo(0, 0); }, moves ? lasts('slow') : 0);
  return true;
}
// The second screen, of the same color. It stands until a tap or a key, or for a few seconds, and then lifts off the page.
// It takes that tap itself, so nothing under it is hit. `next.shown` is called once it is there. ` after` is for one that follows the first without a gap.
const WEEK_STANDS = 4000;   // ms
function standScreen(next, block, room, how){
  const under = onPageNow(block);
  if(unfill || !under || !shown(under)) return;
  const cover = document.createElement('div'), since = Date.now(), moves = moving() && !!cover.animate;
  cover.className = 'finish week-done' + how;
  cover.setAttribute('aria-hidden', 'true');
  Object.assign(cover.style, { width: px(window.innerWidth), height: px(window.innerHeight) });
  cover.style.setProperty('--room', room);
  cover.innerHTML = next.html;
  const end = ()=>{
    clearTimeout(timer);
    document.removeEventListener('keydown', onKey, true);
    cover.remove();
    unfill = null;
  };
  let lifting = false;   // a key that is held down keeps coming
  const lift = ()=>{
    if(lifting) return;
    lifting = true;
    clearTimeout(timer);
    if(!moves){ end(); return; }
    cover.style.pointerEvents = 'none';
    cover.animate([{ transform: 'none' }, { transform: 'translateY(-100%)' }], { duration: lasts('glide'), easing: token('ease'), fill: 'forwards' });
    timer = setTimeout(()=>{
      const to = onPageNow(block);
      end();
      if(to && shown(to)) throwConfetti($('.day-end-disc i', to));
    }, lasts('glide'));
  };
  const onKey = e=>{ e.preventDefault(); e.stopPropagation(); lift(); };
  cover.onclick = ()=>{ if(Date.now() - since > SAME_TAP) lift(); };
  let timer = setTimeout(lift, WEEK_STANDS);
  unfill = end;
  document.addEventListener('keydown', onKey, true);
  document.getElementById('husky-root').appendChild(cover);
  next.shown();
}
// Each piece of the giant block goes to where the same one is in the real block.
function shrinkInto(cover, block){
  const go = (el, frames)=>el.animate(frames, { duration: lasts('glide'), easing: token('ease'), fill: 'forwards' });
  const box = block.getBoundingClientRect(), corner = window.getComputedStyle(block).borderRadius;
  go(cover, [{ clipPath: 'inset(0 round 0)' }, { clipPath: 'inset(' + [box.top, window.innerWidth - box.right, window.innerHeight - box.bottom, box.left].map(px).join(' ') + ' round ' + corner + ')' }]);
  // The broad curves run out into the disc, and leave the block's thin trail.
  $('.day-end-trail', cover).style.visibility = 'visible';
  const arcs = $('.day-end-arcs', cover);
  arcs.style.animation = 'none';
  go(arcs, [{ clipPath: 'inset(0)' }, { clipPath: 'inset(0 0 0 100%)' }]);
  [['arcs', 'trail'], ['trail'], ['number'], ['words']].forEach(([name, same = name])=>{
    const a = $('.day-end-' + name, cover), was = a.getBoundingClientRect(), to = $('.day-end-' + same, block).getBoundingClientRect();
    go(a, [{ transformOrigin: '0 0', transform: 'none' }, { transformOrigin: '0 0', transform: 'translate(' + px(to.left - was.left) + ',' + px(to.top - was.top) + ') scale(' + to.width / was.width + ',' + to.height / was.height + ')' }]);
  });
  // The disc is tilted, so it goes by its middle.
  const disc = $('.day-end-disc i', cover), was = disc.getBoundingClientRect(), to = $('.day-end-disc i', block).getBoundingClientRect(), mid = r=>[r.left + r.width / 2, r.top + r.height / 2];
  go(disc, [{ translate: '0 0', scale: '1' }, { translate: px(mid(to)[0] - mid(was)[0]) + ' ' + px(mid(to)[1] - mid(was)[1]), scale: String(to.width / was.width) }]);
}
// Confetti out of the disc that has just landed: up and across the screen, and down again. It covers nothing for longer
// than a blink and takes no taps, so the page can be used under it. Nobody sees it who ended the flight with a tap.
const PIECES = 80, STEPS = 10, FALL = 1500;   // how many, how finely each one's path is drawn, and how fast it falls, in px/s²
function throwConfetti(disc){
  const time = lasts('confetti'), at = disc.getBoundingClientRect(), wide = window.innerWidth, box = document.createElement('div');
  if(!time || !at.width) return;
  box.className = 'confetti';
  box.setAttribute('aria-hidden', 'true');
  Object.assign(box.style, { width: px(wide), height: px(window.innerHeight) });
  for(let i = 0; i < PIECES; i++) box.append(document.createElement('i'));
  document.getElementById('husky-root').appendChild(box);
  const between = (from, to)=>from + Math.random() * (to - from), x = at.left + at.width / 2, y = at.top + at.height / 2;
  Array.from(box.children).forEach(piece=>{
    const across = between(-1.25, 0.25) * wide, up = between(80, 720), turn = between(-540, 540), flutter = between(1, 3);
    piece.animate(Array.from({ length: STEPS + 1 }, (_, i)=>{
      const part = i / STEPS, s = part * time / 1000;
      return { transform: 'translate(' + px(x + across * s) + ',' + px(y - up * s + FALL * s * s / 2) + ') rotate(' + turn * part + 'deg) scale(' + Math.min(1, (1 - part) * 4) + ',' + Math.min(1, (1 - part) * 4) * Math.cos(flutter * Math.PI * part) + ')' };
    }), { duration: time, fill: 'both' });
  });
  setTimeout(()=>box.remove(), time);
}
// ---------- a finger ----------
const FAR = 96, FLICK = 0.5, LATELY = 100;   // a swipe closes a sheet once it is this many px down, or this many px per ms fast in its last 100 ms
// Lets a downward swipe drag `box` along, and calls `close` at the end of one that went far or fast enough. A shorter
// one springs back. What `scroller()` finds scrolls as usual, and only drags from its top.
export function dragDown(box, scroller, close){
  let from = null;
  const drop = ()=>{ box.style.transition = box.style.transform = ''; };
  box.addEventListener('touchstart', e=>{
    const at = e.touches[0], inside = scroller();
    if(from && from.on) drop();
    from = e.touches.length > 1 || (inside.contains(e.target) && inside.scrollTop > 0) ? null : { x: at.clientX, y: at.clientY, down: 0, on: false, seen: [{ down: 0, when: Date.now() }] };
    // A redraw can take away what the finger is on, and the rest of its events go there and not to the box.
    e.target.addEventListener('touchend', letGo, { once: true });
    e.target.addEventListener('touchcancel', spring, { once: true });
  }, { passive: true });
  box.addEventListener('touchmove', e=>{
    if(!from) return;
    const at = e.touches[0], down = at.clientY - from.y;
    if(!from.on){
      const across = Math.abs(at.clientX - from.x);
      if(Math.max(Math.abs(down), across) <= 4) return;   // a tap is never quite still
      if(down <= across){ from = null; return; }
      from.on = true;
    }
    // Or an iPhone scrolls the page instead.
    if(e.cancelable) e.preventDefault();
    from.down = Math.max(0, down);
    from.seen.push({ down: from.down, when: Date.now() });
    box.style.transition = 'none';
    box.style.transform = 'translateY(' + px(from.down) + ')';
  }, { passive: false });
  function end(closes){
    const was = from;
    from = null;
    if(!was || !was.on) return;
    drop();
    const now = Date.now(), first = was.seen.find(x=>now - x.when <= LATELY), speed = first ? (was.down - first.down) / Math.max(1, now - first.when) : 0;
    // One that ends on its way back up is a change of mind.
    if(closes && was.down > FAR / 4 && speed > -FLICK && (was.down > FAR || speed > FLICK)) close();
  }
  function letGo(){ end(true); }
  function spring(){ end(false); }
}
// Without a listener for touches, an iPhone doesn't show that a button is pressed.
document.addEventListener('touchstart', ()=>{}, { passive: true });
