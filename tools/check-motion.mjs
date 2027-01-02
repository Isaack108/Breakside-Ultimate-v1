// Taps through the app while things move, in a phone-sized browser, and fails if a tap is lost,
// if anything still moves with reduce-motion on, or if the page isn't the same once it is still.
// It also records both, for sign-offs: screens/motion.webm and motion-reduced.webm, and the same of setup in motion-setup.webm.
// Needs npm install, and once on a new computer: npx playwright install chromium
//
//   npm run check:motion
//   npm run check:motion -- sheet Back     only the checks with one of these words in their name
//
// Chromium has no iPhone switch, so this only checks that a stand-in for it passes taps on.
// How it feels, and scrolling from it, need a real iPhone.

import { AsyncLocalStorage } from 'node:async_hooks';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'screens');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const file = path.join(ROOT, path.normalize(decodeURIComponent(new URL(req.url, 'http://localhost').pathname)));
  if(!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()){ res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }).end(fs.readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const SITE = 'http://127.0.0.1:' + server.address().port + '/';

const PLAYER = { settings2: { setupDone: '2026-01-05', adult: true, tier: 'foundation', foundationStart: '2026-01-05', goal: 'competitive', plansSince: '2026-03-01' } };
const NEW = {};   // someone opening the app for the first time
const browser = await chromium.launch();
// `held` opens the page without its app, which starts once `page.release()` is called.
async function open({ held = false, still = false, record = false, iphone = false, seed = PLAYER, now = '2026-03-11T17:10:00-04:00' } = {}){
  const size = { width: 390, height: 844 };
  const context = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, reducedMotion: still ? 'reduce' : 'no-preference', timezoneId: 'America/New_York', locale: 'en-US',
    ...(record ? { recordVideo: { dir: OUT, size } } : {}) });
  context.setDefaultTimeout(8000);
  const page = await context.newPage();
  page.on('pageerror', e => fail('error in the page: ' + e.message));
  await page.clock.install({ time: new Date(now) });
  await page.addInitScript(({ seed, iphone }) => {
    if(!localStorage.length) Object.entries(seed).forEach(([k, v]) => localStorage.setItem('husky_' + k, k === 'progressionStart' ? v : JSON.stringify(v)));
    if(iphone) Object.defineProperty(HTMLInputElement.prototype, 'switch', { value: false, configurable: true });
    // Everything that starts, even if it is over before anyone looks.
    window.moved = [];
    const start = Element.prototype.animate;
    Element.prototype.animate = function(...a){ window.moved.push('a script'); return start.apply(this, a); };
    ['animationstart', 'transitionrun'].forEach(type => document.addEventListener(type, e => { if(e.target.getAnimations().some(a => a.effect.getComputedTiming().endTime > 0)) window.moved.push(e.animationName || e.propertyName); }, true));
  }, { seed, iphone });
  if(held){
    const waits = new Promise(done => { page.release = done; });
    await page.route('**/js/app.js', async route => { await waits; await route.continue(); });
  }
  await page.goto(SITE + 'breakside.html', { waitUntil: held ? 'commit' : 'load' });
  await page.waitForSelector(held ? '.loading-mark:visible' : seed === NEW ? '#setup-title' : '.day-title');
  return { context, page };
}

// Several run at once, so each knows its own name.
const running = new AsyncLocalStorage();
let bad = 0;
const fail = what => { const at = running.getStore() || { name: 'the pages' }; at.failed = true; bad++; console.log('✖ ' + at.name + (at.step ? ', ' + at.step : '') + ': ' + what); };
const is = (now, want, what) => { if(now !== want) fail(what + ' is ' + now + ', not ' + want); };
const jobs = [], check = (name, options, run) => jobs.push({ name, go: () => running.run({ name }, async () => {
  const { context, page } = await open(options);
  try { await run(page); } catch(e){ fail(e.message.split('\n').slice(0, 3).join(' ')); }
  await context.close();
  if(!running.getStore().failed) console.log('✔ ' + name);
}) });
const ticks = page => page.locator(BOX + '[aria-checked="true"]').count();
const middle = (page, selector, n = 0) => page.locator(selector).nth(n).evaluate(el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
const press = async (page, selector, n) => page.touchscreen.tap(...await middle(page, selector, n));
const center = (page, selector) => page.locator(selector).first().evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
// The rest timer's disc moves for as long as the rest does.
const settle = page => page.waitForFunction(() => !document.getAnimations().some(a => !a.effect.target.closest('.rest-big svg, .rest-bar svg')) && !document.querySelector('.leaving, .growing, .next-ring, .finish, .confetti'));
const sleep = ms => new Promise(done => setTimeout(done, ms));
const day = more => ({ seed: { ...PLAYER, ...more } });
const TODAY = '.tab[data-tab="day"]', PROGRESS = '.tab[data-tab="progress"]', PLAN = '.tab[data-tab="plan"]';
const BOX = '#day-parts [data-role="part-tick"]', LINE = '#day-parts [data-role="part-open"]';
const DAY = date => '#week-' + date, T = '2026-03-11';
const openDay = async (page, date = T) => { await page.click(PLAN); await settle(page); await page.click(DAY(date)); await settle(page); };
// The main button ignores a tap in the first half second after its words change.
const SETTLED = 550;
// Finishes the day but for its last exercise.
const allButOne = async page => { const n = await page.locator(BOX).count(); for(let i = 0; i < n - 1; i++) await page.locator(BOX).nth(i).evaluate(el => el.click()).then(() => page.waitForFunction(want => document.querySelectorAll('#day-parts [data-role="part-tick"][aria-checked="true"]').length === want, i + 1)); await settle(page); };

// ---------- taps while things move ----------
check('two quick ticks both count', {}, async page => {
  await center(page, BOX);
  const a = await middle(page, BOX, 0), b = await middle(page, BOX, 1);
  await page.touchscreen.tap(...a); await sleep(60); await page.touchscreen.tap(...b);
  await settle(page);
  is(await ticks(page), 2, 'the number of ticks');
});
const PRACTICE = day({ 'daystatus2:2026-03-11': { level: 3, kind: 'practice', off: false } }), EASY = day({ 'readiness:2026-03-11': { logged: true, feel: 2, freshness: 2, soreWhere: 'all' } });
// The session player, opened by the main button.
const onPage = page => page.locator('#player-name').getAttribute('data-is').catch(() => null), inPlayer = page => page.locator('#panel-player.active').count();
const play = async page => { await page.click('#day-main'); await page.waitForSelector('#player-done, #player-skip-rest'); await settle(page); await sleep(SETTLED); };
const tapIn = async (page, button) => { await page.click(button); await sleep(60); await settle(page); await sleep(SETTLED); };
// One tap on the main button, and all it takes to finish the page: set after set, with no rest and no weight.
const once = page => tapIn(page, '#player-done');
const done = async page => { const was = await onPage(page); do await tapIn(page, await page.locator('#player-skip-rest, #player-no-log').count() ? '#player-skip-rest, #player-no-log' : '#player-done'); while(await inPlayer(page) && await onPage(page) === was); };
const setsDone = page => page.locator('#panel-player .set-marks').getAttribute('aria-label'), resting = page => page.locator('.rest-big:not(.over)').count();
// All of it at once, from *Change today*.
const markAll = async page => { await page.click('#status-change'); await settle(page); await page.click('#day-all'); };
// The rest that is running, with this many seconds left.
const restLeft = (page, secs) => page.evaluate(async secs => { const { restIsOf, startRest } = await import('./js/ui/rest-timer.js'); startRest(secs, 'Goblet Squat', restIsOf()); }, secs);
const twice = async (page, button, wait = 120) => { const spot = await middle(page, button); await page.touchscreen.tap(...spot); await sleep(wait); await page.touchscreen.tap(...spot); await settle(page); await sleep(SETTLED); };
const weightSaved = page => page.evaluate(() => Object.keys(localStorage).some(k => k.includes('overload') && localStorage[k].includes('"w"')));
// How many of the day's pages are done. Today isn't drawn again until the player closes.
const marked = page => page.evaluate(async () => {
  const [{ pagesOf, isPageDone }, { annotateRows, loadWeekData }, { mondayOf }, { todayStr }] = await Promise.all(['ui/player-pages', 'engine/week', 'util', 'storage/state'].map(m => import('./js/' + m + '.js')));
  const { week, rowsByDate } = await loadWeekData(mondayOf(todayStr)), d = week.days.find(x => x.dateStr === todayStr);
  return pagesOf(d, annotateRows(d, rowsByDate[todayStr]).parts).filter(isPageDone).length;
});
const openSheet = async (page, button) => { await page.click(button); await settle(page); await sleep(SETTLED); };
// The sets left on the page, from the whole workout.
const allSets = async page => { await openSheet(page, '#player-list'); await page.click('[data-all]'); await sleep(60); await settle(page); };
check('the player walks through the whole day, and then closes', {}, async page => {
  const seen = new Set();
  await play(page); const parts = Number((await page.textContent('.path-count')).split(' of ')[1]);
  for(let i = 1; i <= parts; i++){
    is(await inPlayer(page), 1, 'whether the player is open'); seen.add(await onPage(page));
    is((await page.textContent('.path-count')).trim(), i + ' of ' + parts, 'where it says it is');
    is(await page.evaluate(() => document.activeElement.id), 'player-name', 'what a screen reader is on');
    is(await page.locator('.tabs:visible, .top:visible').count(), 0, 'the number of bars from the other screens');
    await done(page);
    is(await marked(page), i, 'the number of ticks');
  }
  is(seen.size, parts, 'the number of pages seen'); is(await inPlayer(page), 0, 'whether the player is open at the end');
  is(await page.locator('#day-main').count(), 0, 'the number of main buttons at the end');
  is(await page.locator('.flight .day-end').count(), 1, 'the number of teal blocks');
  await page.locator('.toast:has-text("Tap here to undo")').click(); await settle(page); await sleep(200);
  is(await marked(page), parts - 1, 'the number of ticks after Undo'); is(await page.locator('.flight .day-end').count(), 0, 'the number of teal blocks after Undo');
});
check('a double tap marks nothing the player has not seen', {}, async page => {
  const start = await middle(page, '#day-main'); await page.touchscreen.tap(...start); await sleep(90); await page.touchscreen.tap(...start);
  await page.waitForSelector('#player-done'); await settle(page); is(await marked(page), 0, 'the number of ticks after a double tap on Start');
  await sleep(SETTLED);
  const spot = await middle(page, '#player-done');
  for(const wait of [90, 200, 0]){ await page.touchscreen.tap(...spot); await sleep(wait); }
  await settle(page); is(await marked(page), 1, 'the number of ticks after three quick taps on Done');
  is(await page.locator('.path-count').textContent(), '2 of 7', 'the page');
});
check('a double tap counts one set, and one on Skip rest counts none', {}, async page => {
  await play(page); await done(page);
  // Whether the small bar is ever drawn, even for a moment, while the disc is up.
  await page.evaluate(() => { window.both = 0; const look = () => { const bar = document.querySelector('.rest-bar'); if(document.querySelector('.rest-big') && bar.checkVisibility() && bar.getBoundingClientRect().top < innerHeight) window.both++; requestAnimationFrame(look); }; look(); });
  await twice(page, '#player-done'); is(await setsDone(page), '1 of 2 sets done', 'what a double tap on Set done counts'); is(await resting(page), 1, 'the number of discs');
  is(await page.evaluate(() => window.both), 0, 'the number of frames with the bar as well');
  await twice(page, '#player-skip-rest'); is(await setsDone(page), '1 of 2 sets done', 'what a double tap on Skip rest counts'); is(await resting(page), 0, 'the number of discs after it');
  is(await marked(page), 1, 'the number of ticks');
  await twice(page, '#player-done'); is(await marked(page), 2, 'the number of ticks after the last set'); is(await page.textContent('#player-no-log'), 'Skip', 'the button of the weight');
  await twice(page, '#player-no-log'); is(await marked(page), 2, 'the number of ticks after a double tap on Skip'); is(await page.textContent('.path-count'), '3 of 7', 'the page');
});
check('a rest that ends under a finger counts nothing, and brings the next set', {}, async page => {
  await play(page); await done(page); await once(page);
  is(await page.evaluate(() => document.activeElement.id), 'player-name', 'what a screen reader is on');
  const spot = await middle(page, '#player-skip-rest'); await restLeft(page, 1);
  await page.waitForFunction(() => document.querySelector('.rest-big.over')); await page.touchscreen.tap(...spot); await settle(page); await sleep(SETTLED);
  is(await page.textContent('.rest-big'), 'Go', 'the disc'); await sleep(900); is(await page.locator('.flash').count(), 0, 'the number of lights left on');
  is(await setsDone(page), '1 of 2 sets done', 'the sets'); is(await page.locator('.rest-bar.show').count(), 0, 'the number of bars'); is(await page.textContent('#player-done'), 'Set done', 'the button');
  is(await page.textContent('#said'), 'Rest is over. Next set.', 'what a screen reader says');
});
check('with no beep the whole screen says Go, and a tap only takes it away', { seed: { ...PLAYER, _restSound: 'off' } }, async page => {
  await play(page); await done(page); await tapIn(page, '#player-done'); const spot = await middle(page, '#player-skip-rest'); await restLeft(page, 1);
  await page.waitForSelector('.cover'); is(await page.textContent('.cover'), 'GoGoblet Squat, next set', 'the words'); is(await page.locator('.flash').count(), 0, 'the number of lights');
  await page.touchscreen.tap(...spot); await settle(page); await sleep(SETTLED);
  is(await page.locator('.cover').count(), 0, 'what is left of it'); is(await setsDone(page), '1 of 2 sets done', 'the sets'); is(await page.textContent('.rest-big'), 'Go', 'the disc');
  await tapIn(page, '#player-done'); await sleep(SETTLED);
});
check('a rest goes on with the player closed, on another page and after a reload', {}, async page => {
  await play(page); await done(page); await once(page); const lift = await onPage(page);
  await tapIn(page, '#player-add-rest'); is(await page.textContent('#rest-big-time') > '1:30', true, 'that +30 s adds time');
  const secs = async () => { const [m, sec] = (await page.textContent('#rest-big-time')).split(':').map(Number); return m * 60 + sec; }, had = await secs(), more = await middle(page, '#player-add-rest');
  for(let i = 0; i < 3; i++){ await page.touchscreen.tap(...more); await sleep(120); } is(Math.abs(await secs() - had - 90) <= 3, true, 'that three quick taps add 90 s');
  await openSheet(page, '#player-list'); await page.locator('#player-sheet [data-go]').first().click(); await settle(page); await sleep(SETTLED);
  is(await page.locator('.rest-bar').isVisible(), true, 'whether the bar is there on another page');
  is(await page.locator('#player-hurts').evaluate(el => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }), true, 'that Something hurts? is in reach while it runs');
  await page.click('#player-close'); await settle(page); await sleep(SETTLED); is(await page.locator('.rest-bar').isVisible(), true, 'whether the bar is there on Today');
  is((await page.textContent('#day-parts')).includes('1 of 2 sets done'), true, 'that Today says how many sets are done');
  await page.reload(); await page.waitForSelector('.day-title'); await sleep(300); is(await page.locator('.rest-bar').isVisible(), true, 'whether the bar is there after a reload');
  await play(page); is(await onPage(page), lift, 'the page'); is(await resting(page), 1, 'the number of discs');
});
check('a rest ends as soon as Today says that something hurts, or has the lift ticked', {}, async page => {
  const bars = () => page.locator('.rest-bar.show').count();
  await play(page); await done(page); await once(page); await page.click('#player-close'); await settle(page); await sleep(SETTLED); is(await bars(), 1, 'the number of bars');
  await page.locator(BOX).nth(1).click(); await settle(page); await sleep(200); is(await bars(), 0, 'the number of bars once it is ticked');
  await page.locator(BOX).nth(1).click(); await settle(page); await sleep(SETTLED); await play(page); await tapIn(page, await page.locator('#player-skip-rest').count() ? '#player-skip-rest' : '#player-undo'); await once(page);
  await page.click('#player-close'); await settle(page); await sleep(SETTLED); is(await bars(), 1, 'the number of bars after another set');
  await checkIn(page, ['feel', 1], ['freshness', 2], ['soreWhere', 'leg'], ['cause', 'pain']);
  is(await bars(), 0, 'the number of bars after a check-in with pain');
});
check('Something hurts? during a rest ends it', {}, async page => {
  await play(page); await done(page); await once(page);
  await openSheet(page, '#player-hurts'); await page.click('#player-sheet [data-skip]'); await settle(page); await sleep(SETTLED);
  is(await page.locator('.rest-bar.show').count() + await resting(page), 0, 'the number of timers');
});
check('closing the player keeps everything, and Back and a reload find it again', {}, async page => {
  await play(page); await done(page); const second = await onPage(page); await once(page); await tapIn(page, '#player-skip-rest');
  await page.click('#player-close'); await settle(page);
  is(await inPlayer(page), 0, 'whether it is open after the X'); is(await marked(page), 1, 'the number of ticks');
  is((await page.textContent('#day-main')).startsWith('Resume '), true, 'that Today offers Resume');
  await sleep(SETTLED); await play(page); is(await onPage(page), second, 'the page'); is(await setsDone(page), '1 of 2 sets done', 'the sets');
  await page.goBack(); await settle(page); is(await inPlayer(page), 0, 'whether it is open after Back');
  await page.goForward(); await settle(page); await sleep(200); is(await inPlayer(page), 1, 'whether it is open after Forward');
  await page.reload(); await page.waitForSelector('#player-done'); is(await onPage(page), second, 'the page after a reload'); is(await setsDone(page), '1 of 2 sets done', 'the sets after a reload');
  await page.waitForTimeout(SETTLED); await page.click('#player-close'); await sleep(300); is(await inPlayer(page), 0, 'whether it is open after the X'); is(await page.locator('.day-title:visible').count(), 1, 'Today');
});
check('the weight is saved with Save, and only then', {}, async page => {
  const boxOf = '#panel-player [data-stepper="w"]', typed = () => page.locator(boxOf + ' input').inputValue();
  await play(page); await done(page); const lift = await onPage(page); await once(page); await tapIn(page, '#player-skip-rest');
  await tapIn(page, '#player-weight'); await page.locator(boxOf + ' [data-delta="1"]').click(); const weight = await typed(); is(weight === '', false, 'that a weight is there');
  await tapIn(page, '#player-no-log'); is(await weightSaved(page), false, 'that Back saves it'); is(await setsDone(page), '1 of 2 sets done', 'the sets');
  await once(page); is(await typed(), '', 'the weight after Back'); await once(page); is(await onPage(page), lift, 'the page after Save without a weight'); is(await weightSaved(page), false, 'that nothing is saved');
  await page.locator(boxOf + ' [data-delta="1"]').click(); await once(page); is(await weightSaved(page), true, 'that Save saves it'); is(await onPage(page) !== lift, true, 'that it moves on');
  await tapIn(page, '#player-undo'); is(await weightSaved(page), false, 'that it is still saved after Undo'); is(await onPage(page), lift, 'the page after Undo'); is(await marked(page), 1, 'the number of ticks after Undo');
});
check('a weight typed on Today is in the boxes after the last set', {}, async page => {
  await page.locator(LINE).nth(1).click(); await settle(page); await page.locator('.stop [data-stepper="w"] [data-delta="1"]').first().click();
  const before = await page.locator('.stop [data-stepper="w"] input').first().inputValue();
  await play(page); await done(page); await allSets(page); await sleep(SETTLED); is(await page.locator('#panel-player [data-stepper="w"] input').inputValue(), before, 'the weight');
  await once(page); is(await weightSaved(page), true, 'that it is saved');
});
check('Undo in the player, and jumping in the whole workout', {}, async page => {
  await play(page); const first = await onPage(page); await done(page); await page.click('#player-undo'); await sleep(60); await settle(page);
  is(await onPage(page), first, 'the page after Undo'); is(await marked(page), 0, 'the number of ticks after Undo'); is(await page.locator('#player-undo').count(), 0, 'the number of Undo buttons left');
  await sleep(SETTLED); await done(page); await openSheet(page, '#player-list');
  await page.locator('#player-sheet [data-go]').nth(3).click(); await settle(page); await sleep(100);
  is(await sheets(page), 0, 'the number of sheets open'); is(await page.locator('.path-count').textContent(), '4 of 7', 'the page');
  await openSheet(page, '#player-list'); await page.locator('#player-sheet [data-untick]').click(); await settle(page); await sleep(100);
  is(await marked(page), 0, 'the number of ticks after Undo in the list'); is(await sheets(page), 1, 'the number of sheets open');
  await page.goBack(); await settle(page); is(await sheets(page), 0, 'the number of sheets open after Back'); is(await inPlayer(page), 1, 'whether the player is still open');
});
check('Something hurts? skips, eases and stops', {}, async page => {
  await play(page); await done(page); const lift = await onPage(page);
  await openSheet(page, '#player-hurts'); await page.click('#player-sheet [data-skip]'); await settle(page); await sleep(SETTLED);
  is(await marked(page), 1, 'the number of ticks after a skip'); is(await onPage(page) !== lift, true, 'that it moved on');
  await openSheet(page, '#player-hurts'); await page.click('#player-sheet [data-open-limits]'); await settle(page); await sleep(100);
  is(await page.locator('#limits-sheet.open').count(), 1, 'the number of limits open'); is(await sheets(page), 1, 'the number of sheets in all');
  await page.goBack(); await settle(page); is(await sheets(page), 0, 'the number of sheets after Back'); is(await inPlayer(page), 1, 'whether the player is open under it');
  await openSheet(page, '#player-hurts'); await page.click('#player-sheet [data-stop]'); await settle(page); await sleep(200);
  is(await inPlayer(page), 0, 'whether it is open after stopping'); is(await sheets(page), 0, 'the number of sheets left');
  is((await page.textContent('#panel-day')).includes('You stopped for today'), true, 'that Today says so'); is(await page.locator('#day-main, .day-end').count(), 0, 'the number of main buttons and finishes');
  await page.goForward(); await sleep(400); is(await page.locator('.day-title:visible').count(), 1, 'whether Forward leaves Today up');
  await page.click('#day-carry-on'); await settle(page); is(await page.locator('#day-main').count(), 1, 'the number of main buttons after Carry on');
});
check('a drill skipped because it hurts is not ticked by its group on Today', PRACTICE, async page => {
  await play(page); await openSheet(page, '#player-hurts'); await page.click('#player-sheet [data-skip]'); await settle(page); await sleep(SETTLED); await page.click('#player-close'); await settle(page); await sleep(SETTLED);
  await page.locator(BOX).first().click(); await settle(page); await sleep(200);
  is(await page.locator(BOX).first().getAttribute('aria-checked'), 'mixed', 'the group'); is((await page.textContent('#panel-day')).includes('skipped today'), true, 'that it says so');
});
check('the player closes with the limits if the day stopped asking for work', {}, async page => {
  await play(page); await openSheet(page, '#player-hurts'); await page.click('#player-sheet [data-open-limits]'); await settle(page); await sleep(100);
  await page.evaluate(async () => { const { DEFAULT_READINESS, todayStr } = await import('./js/storage/state.js'), { logCheckIn } = await import('./js/engine/week.js'); await logCheckIn(todayStr, { ...DEFAULT_READINESS, feel: 1, freshness: 5, cause: 'ill' }); });
  await page.goBack(); await settle(page); await sleep(400); is(await inPlayer(page), 0, 'whether it is still open');
});
const HURT = { seed: { settings2: { ...PLAYER.settings2, timeAway: { '2026-03-13': { why: 'injured', days: 5, asked: true } } } }, now: '2026-03-13T17:10:00-04:00' };
check('work that has to be pain-free asks first', HURT, async page => {
  await play(page); await openSheet(page, '#player-list'); await page.click('#player-sheet [data-go*="acceleration"]'); await settle(page); await sleep(SETTLED); const before = await marked(page);
  await allSets(page); is(await sheets(page), 1, 'the number of sheets open'); is(await marked(page), before, 'the number of ticks');
  await page.goBack(); await settle(page); is(await marked(page), before, 'the number of ticks after Back'); is(await inPlayer(page), 1, 'whether the player is open');
  await sleep(SETTLED); await allSets(page); await sleep(SETTLED); await page.click('[data-hurt="yes"]'); await settle(page); await sleep(300);
  is(await marked(page), before, 'the number of ticks after Yes'); is(await page.locator('#player-sheet-name').textContent(), 'Something hurts?', 'the sheet');
  is((await page.textContent('#panel-player')).includes('Skipped today'), true, 'that it is skipped');
});
// ---------- the change-day sheet ----------
// Its first rows can open right under the finger, where a second tap within 350 ms is a double tap and does nothing.
const change = async (page, row) => { await page.click('#status-change'); await settle(page); await sleep(400); if(row){ await page.click('#change-' + row); await settle(page); await sleep(400); } };
const lifts = page => page.locator('#day-parts').innerText(), changed = page => page.textContent('#status-change .quiet'), opened = page => page.locator('.sheet.open').count();
const inView = async (page, sel) => { const at = await page.locator(sel).evaluate(el => { const b = el.getBoundingClientRect(); return [b.top, innerHeight - b.bottom]; }); if(at[0] < -5 || at[0] > 700) fail(sel + ' is ' + Math.round(at[0]) + ' px down'); };
check('one row of the change sheet is open at a time, with all its answers in sight', {}, async page => {
  await change(page);
  for(const row of ['gear', 'hurts', 'away', 'kind', 'instead']){
    await page.click('#change-' + row); await settle(page); await sleep(500);
    is(await page.locator('.change.open').count(), 1, 'the number of open rows'); is(await focused(page), 'change-' + row, 'what the keyboard is on');
    const cut = await page.locator('.change.open .change-answers').evaluate(el => Math.round(el.getBoundingClientRect().bottom - el.closest('.sheet-body').getBoundingClientRect().bottom));
    if(cut > 1) fail(row + ' is cut off by ' + cut + ' px');
  }
  await page.click('#change-instead'); await settle(page); is(await page.locator('.change.open').count(), 0, 'the number of open rows after a second tap');
});
check('an answer closes the change sheet and can be undone, also after a double tap', {}, async page => {
  const before = await lifts(page);
  await change(page, 'gear');
  const at = await middle(page, '[data-pick="none"]');
  await page.touchscreen.tap(...at); await sleep(120); await page.touchscreen.tap(...at); await settle(page); await sleep(600);
  is(await opened(page), 0, 'the number of sheets open'); is(await changed(page), 'No equipment', 'the row'); is(await focused(page), 'status-change', 'what the keyboard is on'); is(await deep(page), 0, 'the number of pages open');
  await page.click(UNDO); await settle(page); await sleep(200);
  is(await changed(page), 'Swap, rest', 'the row after Undo'); is(await lifts(page), before, 'the workout after Undo');
});
check('Practice is saved at once, asks how hard, and one Undo takes back both', {}, async page => {
  const before = await lifts(page), kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('husky_daystatus2:2026-03-11') || '{}').level || 0);
  await change(page, 'kind'); await page.click('#pick-practice'); await settle(page); await sleep(500);
  is(await opened(page), 1, 'the number of sheets open'); is(await kept(), 3, 'the level'); is(await focused(page), 'pick-practice', 'what the keyboard is on'); is(await page.locator(UNDO).count(), 0, 'the number of messages');
  await page.click('[data-level="5"]'); await settle(page); await sleep(300);
  is(await opened(page), 0, 'the number of sheets open after'); is(await kept(), 5, 'the level after');
  await page.click(UNDO); await settle(page); await sleep(200); is(await kept(), 0, 'the level after Undo'); is(await lifts(page), before, 'the workout after Undo');
  await change(page, 'kind'); await page.click('#pick-game'); await settle(page); await page.goBack(); await settle(page); await sleep(200);
  is(await kept(), 4, 'the level when it is closed instead'); await page.click(UNDO); await settle(page); await sleep(200); is(await kept(), 0, 'the level after that Undo');
});
check('the kind of day that is set does nothing when tapped', day({ 'daystatus2:2026-03-11': { level: 2, kind: 'practice', off: false } }), async page => {
  await change(page, 'kind'); await page.click('#pick-practice'); await settle(page); await sleep(200);
  is(await opened(page), 1, 'the number of sheets open'); is(await page.getAttribute('[data-level="2"]', 'aria-pressed'), 'true', 'that its level is still set');
  await page.click('[data-level="2"]'); await settle(page); is(await opened(page), 0, 'the number of sheets open after the level'); is(await page.locator(UNDO).count(), 0, 'the number of messages');
});
check('keeping a workout is one tap, and letting it go can be undone', {}, async page => {
  await change(page); await page.click('#change-keep'); await settle(page);
  is(await page.getAttribute('#change-keep', 'aria-checked'), 'true', 'the box'); is(await focused(page), 'change-keep', 'what the keyboard is on');
  await sleep(400); await page.click('#change-keep'); await settle(page); is(await page.getAttribute('#change-keep', 'aria-checked'), 'false', 'the box after another');
  await page.click(UNDO); await settle(page); await sleep(200); is(await page.getAttribute('#change-keep', 'aria-checked'), 'true', 'the box after Undo');
});
check('being ill brings its advice into view, from Today and from Plan', {}, async page => {
  await change(page, 'away'); await page.click('[data-away-why="ill"]'); await settle(page);
  is(await focused(page), 'away-ask', 'what the keyboard is on'); await sleep(400); await page.click('[data-away-days="5"]'); await settle(page); await sleep(900);
  is(await opened(page), 0, 'the number of sheets open'); await inView(page, '#away-card');
  await page.click(UNDO); await settle(page); await sleep(200); is(await page.locator('#away-card').count(), 0, 'the number of cards after Undo');
  await openDay(page); await page.click('#status-change'); await settle(page); await page.click('#change-away'); await settle(page); await sleep(400);
  await page.click('[data-away-why="ill"]'); await settle(page); await sleep(400); await page.click('[data-away-days="5"]'); await settle(page); await sleep(900);
  await inView(page, '#panel-date #away-card'); is(await at(page), 'date', 'the screen');
});
check('an injury opens the limits, and Undo closes them unless something is marked', {}, async page => {
  for(const mark of [false, true]){
    await change(page, 'away'); await page.click('[data-away-why="injured"]'); await settle(page); await sleep(400); await page.click('[data-away-days="0"]'); await settle(page); await sleep(500);
    is(await page.locator('#limits-sheet.open').count(), 1, 'the number of limits open');
    if(mark) await page.click('#limits-sheet [data-area="speed"][data-lv="skip"]');
    await page.click(UNDO); await settle(page); await sleep(300);
    is(await page.locator('#limits-sheet.open').count(), mark ? 1 : 0, 'the number of limits open after Undo');
    is(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('husky_settings2')).timeAway || {}).length), 0, 'the number of answers after Undo');
  }
});
check('Change what kept you away opens the sheet at its question', { ...HURT }, async page => {
  await page.click('#away-change'); await settle(page); await sleep(400);
  is(await page.locator('#change-sheet .change.open #away-ask').count(), 1, 'the number of questions'); await page.goBack(); await settle(page); is(await focused(page), 'away-change', 'what the keyboard is on after');
});
check('an older Undo cannot take back a newer change', {}, async page => {
  // A second tap in the same spot within 350 ms is a double tap, and does nothing.
  await change(page, 'gear'); await page.click('[data-pick="none"]'); await settle(page); await sleep(400); is(await page.locator(UNDO).count(), 1, 'the number of messages');
  await change(page, 'kind'); await page.click('#pick-practice'); await settle(page); await sleep(300); is(await page.locator(UNDO).count(), 0, 'the number of messages after Practice');
  await page.goBack(); await settle(page); await sleep(300); await page.click(UNDO); await settle(page); await sleep(200); is(await changed(page), 'No equipment', 'the row after its Undo');
  await change(page, 'gear'); await page.click('[data-pick="dumbbells"]'); await settle(page); await sleep(400); await change(page); await page.click('#change-keep'); await settle(page); await sleep(300);
  is(await page.locator(UNDO).count(), 0, 'the number of messages after Keep');
});
check('ill or injured is not forgotten when the sheet closes before how long', {}, async page => {
  for(const from of ['Today', 'Plan']){
    if(from === 'Plan'){ await page.click('[data-away-cancel]'); await settle(page); await openDay(page); await page.click('#status-change'); await settle(page); await page.click('#change-away'); await settle(page); await sleep(400); }
    else await change(page, 'away');
    await page.click('#change-sheet [data-away-why="injured"]'); await settle(page); await sleep(400); await page.goBack(); await settle(page); await sleep(900);
    is(await page.locator('#away-card [data-away-days]').count(), 5, 'the number of lengths Today offers, from ' + from); await inView(page, '#away-card');
  }
  await page.click('#away-card [data-away-days="5"]'); await settle(page); await sleep(500); is(await page.locator('#limits-sheet.open').count(), 1, 'the number of limits open');
});
check('on a finished day the way to change time away has only that', HURT, async page => {
  await page.click('#status-change'); await settle(page); await page.click('#day-all'); await settle(page); await sleep(1500);
  await page.click('#away-change'); await settle(page); is(await page.locator('#change-sheet .change').count(), 1, 'the number of rows');
});
check('a tap does not land on an answer that has just moved', {}, async page => {
  await change(page, 'gear');
  await page.evaluate(async () => { const { changeDay } = await import('./js/engine/week.js'), { rerenderActive } = await import('./js/ui/panels.js'); await changeDay('2026-03-11', { noLifts: true }); await rerenderActive(); document.querySelector('[data-pick]').click(); });
  await settle(page); is(await opened(page), 1, 'the number of sheets open'); is(await page.locator(UNDO).count(), 0, 'the number of messages');
});
check('a day in Plan has the same sheet, and gives the keyboard back', {}, async page => {
  await openDay(page, '2026-03-13'); await page.click('#status-change'); await settle(page);
  is(await page.locator('#change-away').count(), 0, 'the number of questions about time away'); await page.click('#change-kind'); await settle(page); await sleep(400);
  await page.click('#pick-off'); await settle(page); await sleep(200);
  is(await page.textContent('.day-title'), 'Day off', 'the day'); is(await focused(page), 'status-change', 'what the keyboard is on');
  await page.click(UNDO); await settle(page); await sleep(200); is(await page.textContent('.day-title'), 'Strength day', 'the day after Undo');
});
check('a tap on Today goes back to today', {}, async page => {
  await openDay(page, '2026-03-14');
  is(await page.locator('#panel-date .day-title').textContent(), 'Conditioning day', 'the day that is open'); is(await page.locator('#panel-day .day-title').count(), 0, 'the number of days drawn behind it');
  await page.click(TODAY); await settle(page);
  is(await at(page), 'day', 'the screen'); is(await page.locator('#day-before').count(), 0, 'the number of ways to another day'); is(await page.locator('#day-main').count(), 1, 'the number of main buttons');
});
check('a tap on the new week counts while it slides in', {}, async page => {
  await page.click(PLAN); await settle(page);
  await page.evaluate(() => scrollTo(0, 0));
  await press(page, '#week-after'); await sleep(150);
  await press(page, DAY('2026-03-16'));
  await settle(page);
  is(await page.locator('#panel-date .pager b').textContent().then(t => /16/.test(t)), true, 'that next Monday opened');
});
check('from day to day over a weekend, and Back goes to the week of the last one, at its row', {}, async page => {
  await openDay(page, '2026-03-14');
  const steps = await deep(page), long = await page.evaluate(() => history.length);
  for(let i = 0; i < 3; i++){ await page.click('#day-after'); await settle(page); }
  is(await page.locator('#panel-date .pager b').textContent().then(t => /17/.test(t)), true, 'that Tuesday the 17th is open'); is(await page.evaluate(() => document.activeElement.id), 'day-after', 'what the keyboard is on');
  is(await deep(page), steps, 'the number of steps'); is(await page.evaluate(() => history.length), long, 'the length of the history');
  await page.goBack(); await settle(page); await sleep(100);
  is(await at(page), 'week', 'the screen'); is(await page.locator('#plan-week .title-l').textContent(), 'Next week', 'the week'); is(await page.evaluate(() => document.activeElement.id), 'week-2026-03-17', 'what the keyboard is on');
  await page.goForward(); await settle(page); await sleep(150); is(await at(page), 'date', 'the screen after Forward');
  await page.reload(); await page.waitForSelector('.day-title'); await settle(page); is(await page.locator('#panel-date .pager b').textContent().then(t => /17/.test(t)), true, 'that the same day is open after a reload');
  await page.goBack(); await settle(page); is(await at(page), 'week', 'the screen after Back');
});
check('the player opens from today\'s page in Plan, and closes to it', {}, async page => {
  await openDay(page); await page.click('#day-main'); await settle(page); await sleep(SETTLED); await page.click('#player-done'); await settle(page); await page.click('#player-close'); await settle(page);
  is(await at(page), 'date', 'the screen'); is(await ticks(page), 1, 'the number of parts ticked');
  await page.goBack(); await settle(page); is(await page.locator(DAY(T) + ' .number').textContent(), '1of 7 done', 'what the row says');
});
check('a week is filled in with one tap, and Undo takes it all back', {}, async page => {
  await page.click(PLAN); await settle(page); await page.click('#week-edit'); await settle(page);
  const state = () => page.locator('#panel-edit-week [aria-pressed="true"]').evaluateAll(all => all.map(b => b.textContent).join(' ')), before = await state();
  await page.click('#fill-standard'); await settle(page); is((await state()).split('Game').length, 2, 'the number of games and one'); is(await page.evaluate(() => document.activeElement.id), 'fill-standard', 'what the keyboard is on');
  await page.click(UNDO); await settle(page); await sleep(200); is(await state(), before, 'the week after Undo');
  await page.click('#fill-tournament'); await settle(page); await page.click('#edit-done'); await settle(page);
  is(await at(page), 'week', 'the screen'); is(await page.evaluate(() => document.activeElement.id), 'week-edit', 'what the keyboard is on'); is(await page.locator(DAY('2026-03-14') + ' b').first().textContent(), 'Tournament', 'Saturday');
  await page.click(UNDO); await settle(page); await sleep(200); is(await page.locator(DAY('2026-03-14') + ' b').first().textContent(), 'Conditioning day', 'Saturday after Undo');
});
// ---------- the month and its events ----------
const MONTH_DAY = date => '#month-' + date, savedEvents = page => page.evaluate(async () => (await import('./js/storage/state.js')).events);
const openMonth = async page => { await page.click(PLAN); await settle(page); await page.click('[data-plan="month"]'); await settle(page); };
const fillIn = (page, key, value) => page.fill('#event-' + key, value);
const REGIONALS = { id: 'ev_1', name: 'Regionals', type: 'Tournament', start: '2026-03-28', end: '2026-03-29', prepDays: 3, recoveryDays: 2, pointLength: null };
const monthName = page => page.locator('#plan-month .title-l').textContent();
check('a month day opens, and Back goes to the month of the last one, at that day', {}, async page => {
  await openMonth(page); await page.click(MONTH_DAY('2026-03-31')); await settle(page);
  await page.click('#day-after'); await settle(page); await page.goBack(); await settle(page); await sleep(100);
  is(await at(page), 'month', 'the screen'); is(await monthName(page), 'April', 'the month'); is(await focused(page), 'month-2026-04-01', 'what the keyboard is on');
  await page.click('#month-now'); await settle(page); is(await monthName(page), 'March', 'the month after This month');
});
check('quick taps on the month arrows land where they should', {}, async page => {
  await openMonth(page); for(let i = 0; i < 3; i++){ await press(page, '#month-after'); await sleep(60); }
  await settle(page); await sleep(150); is(await monthName(page), 'June', 'the month'); is(await focused(page), 'month-after', 'what the keyboard is on');
});
check('an event is added, and its page goes with Back, Forward and a reload', {}, async page => {
  await openMonth(page); await page.click('#event-add'); await settle(page);
  is(await focused(page), 'event-title', 'what the keyboard is on');
  await page.click('#event-save'); await sleep(50); is(await focused(page), 'event-name', 'what the keyboard is on without a name'); is((await savedEvents(page)).length, 0, 'the number of events');
  await fillIn(page, 'name', 'Regionals'); await fillIn(page, 'start', '2026-03-28'); await settle(page);
  is(await page.inputValue('#event-end'), '2026-03-28', 'the last day'); is(await page.locator('.around .stop').count(), 3, 'the number of stops');
  await page.click('#event-main'); await settle(page); is(await focused(page), 'event-main', 'what the keyboard is on'); is(await page.inputValue('#event-rest'), '7', 'the days of rest');
  await page.selectOption('#event-rest', '5'); await settle(page); is(await page.locator('.around .quiet').first().textContent(), 'Mar 23 – 27', 'the days of rest on the path');
  await page.click('#event-save'); await settle(page); await sleep(100);
  is(await at(page), 'month', 'the screen'); is(await deep(page), 0, 'the number of pages open'); is(await page.locator('.events .stop').count(), 1, 'the number of events listed');
  await page.click('[data-event]'); await settle(page); is(await page.locator('#event-save').textContent(), 'Done', 'the main button');
  await page.goBack(); await settle(page); is(await at(page), 'month', 'the screen after Back'); is(await focused(page).then(id => id.startsWith('open-event-ev_')), true, 'that the keyboard is on the event');
  await page.goForward(); await settle(page); await sleep(150); is(await at(page), 'event', 'the screen after Forward');
  await page.reload(); await page.waitForSelector('#event-name'); await settle(page); is(await page.inputValue('#event-name'), 'Regionals', 'the name after a reload');
  await page.goBack(); await settle(page); is(await at(page), 'month', 'the screen after Back');
});
check('what is typed on an event survives leaving it, and another device', day({ events: [REGIONALS] }), async page => {
  await openMonth(page); await page.click('[data-event]'); await settle(page);
  await page.click('#event-name'); await page.keyboard.press('End'); await page.keyboard.type(' 2026');
  await page.evaluate(async () => { const { events, setEvents, saveEvents } = await import('./js/storage/state.js'); setEvents(events.map(e => ({ ...e, recoveryDays: 4 }))); await saveEvents(); await (await import('./js/ui/panels.js')).rerenderActive(); });
  await settle(page); is(await focused(page), 'event-name', 'what the keyboard is on'); is(await page.inputValue('#event-name'), 'Regionals 2026', 'the name'); is(await page.inputValue('#event-recovery'), '4', 'the recovery from the other device');
  await page.goBack(); await settle(page); await page.click('.toast:has-text("isn\'t saved")'); await settle(page);
  is(await at(page), 'event', 'the screen'); is(await page.inputValue('#event-name'), 'Regionals 2026', 'the name after going back to it');
  await page.click('#event-save'); await settle(page); is(await savedEvents(page).then(all => [all[0].name, all[0].recoveryDays].join()), 'Regionals 2026,4', 'what is saved');
});
check('dates typed on a keyboard are right, and an event that moves keeps its length', day({ events: [REGIONALS] }), async page => {
  const dates = async () => [await page.inputValue('#event-start'), await page.inputValue('#event-end')].join(), type = async (key, text) => { await page.locator('#event-' + key).focus(); await page.keyboard.type(text); await page.locator('#event-name').focus(); await settle(page); };
  await openMonth(page); await page.click('[data-event]'); await settle(page);
  await type('start', '04042026'); is(await dates(), '2026-04-04,2026-04-05', 'the dates after a new first day');
  await type('end', '04062026'); is(await dates(), '2026-04-04,2026-04-06', 'the dates after a new last day');
  await page.click('#back'); await settle(page); await page.click('#event-add'); await settle(page); await type('start', '05302026'); is(await dates(), '2026-05-30,2026-05-30', 'the dates of a new event');
  await page.click('.toast:has-text("Regionals isn\'t saved")'); await settle(page); await sleep(150); is(await dates(), '2026-04-04,2026-04-06', 'the dates after going back to the first one'); is(await focused(page), 'event-title', 'what the keyboard is on');
  await page.click('#event-save'); await settle(page); is(await savedEvents(page).then(all => all.map(e => e.start + e.end).join()), '2026-04-042026-04-06', 'what is saved');
});
check('an event under way can be typed longer, and not shorter than today', day({ events: [{ ...REGIONALS, start: '2026-03-10', end: '2026-03-12' }] }), async page => {
  const type = async text => { await page.locator('#event-end').focus(); await page.keyboard.type(text); await page.locator('#event-name').focus(); await settle(page); };
  await openMonth(page); await page.click('[data-event]'); await settle(page);
  await type('03102026'); is(await page.inputValue('#event-end'), T, 'the last day after one that is over');
  await type('03132026'); is(await page.inputValue('#event-end'), '2026-03-13', 'the last day'); await page.click('#event-save'); await settle(page); is(await savedEvents(page).then(all => all[0].end), '2026-03-13', 'what is saved');
});
check('a deleted event comes back with Undo', day({ events: [REGIONALS] }), async page => {
  await openMonth(page); await page.click('[data-event]'); await settle(page); await page.click('#event-delete'); await settle(page); await sleep(100);
  is(await at(page), 'month', 'the screen'); is(await page.locator('.events').count(), 0, 'the number of lists');
  await page.click(UNDO); await settle(page); await sleep(100); is(await page.locator('.events .stop').count(), 1, 'the number of events listed'); is(JSON.stringify(await savedEvents(page)), JSON.stringify([REGIONALS]), 'what is saved');
});
check('an event opens from its own day, and Back goes to that day', day({ events: [REGIONALS] }), async page => {
  await openMonth(page); await page.click(MONTH_DAY('2026-03-28')); await settle(page); await page.click('#status-change'); await settle(page); await page.click('#change-kind'); await settle(page); await sleep(SETTLED);
  await page.click('#change-event'); await settle(page); await sleep(150); is(await at(page), 'event', 'the screen'); is(await page.inputValue('#event-name'), 'Regionals', 'the name');
  await page.goBack(); await settle(page); is(await at(page), 'date', 'the screen after Back'); await page.goBack(); await settle(page); is(await at(page), 'month', 'the screen after Back again'); is(await monthName(page), 'March', 'the month');
});
check('ticks are cleared only after a question, and every way out of it leaves them', {}, async page => {
  await page.locator(BOX).first().click(); await settle(page); await page.click(PLAN); await settle(page);
  const number = () => page.locator(DAY(T) + ' .number').textContent(), was = await number(), ask = async () => { await page.click('#week-more'); await settle(page); await page.click('#week-ask'); await settle(page); };
  for(const out of [() => page.click('#week-menu .button[data-way-out]'), () => page.keyboard.press('Escape'), () => page.goBack()]){ await ask(); await out(); await settle(page); await sleep(150); is(await number(), was, 'the row'); is(await at(page), 'week', 'the screen'); is(await page.evaluate(() => document.activeElement.id), 'week-more', 'what the keyboard is on'); }
  await ask(); await page.click('#week-clear'); await settle(page); await sleep(150); is(await number().then(t => /min$/.test(t)), true, 'that the row has minutes again');
});
check('a tap counts while a part closes', {}, async page => {
  await page.locator(LINE).first().evaluate(el => el.click()); await settle(page);
  await center(page, LINE);
  await press(page, LINE); await sleep(80);
  await press(page, BOX, 1);
  await settle(page);
  is(await ticks(page), 1, 'the number of ticks');
  is(await page.locator('.inside').first().isVisible(), false, 'that the part is open');
});
check('a tap counts while a sheet drops away', {}, async page => {
  const row = await middle(page, '#status-check-in');
  await page.click('#status-change'); await settle(page);
  await page.keyboard.press('Escape'); await sleep(40);
  await page.touchscreen.tap(...row); await settle(page);
  is(await page.locator('#check-in-sheet.open').count(), 1, 'the number of check-ins open');
});
const FINISH = '.finish', finishIt = async page => { await allButOne(page); await page.locator(BOX).last().evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' })); await sleep(400); await page.locator(BOX).last().click(); await page.waitForSelector(FINISH); };
check('the finish fills the screen, is over within a second, and lands on the block', {}, async page => {
  await allButOne(page); await page.locator(BOX).last().evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  // Timed in the page, where a slow test machine adds the least.
  await page.evaluate(() => { window.took = 0; let from = 0; const look = () => { const up = !!document.querySelector('.finish'); if(up && !from) from = performance.now(); if(!up && from && !window.took) window.took = performance.now() - from; requestAnimationFrame(look); }; look(); });
  await page.locator(BOX).last().click(); await page.waitForSelector(FINISH);
  is(await page.locator(FINISH).evaluate(el => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width - innerWidth, r.height - innerHeight].join(); }), '0,0,0,0', 'what of the screen it leaves out');
  is(await page.evaluate(() => { const at = el => { let top = 0; for(let x = el; x; x = x.offsetParent) top += x.offsetTop; return top; }; return at(document.querySelector('.finish .day-title')) - at(document.querySelector('#panel-day .day-title')); }), 0, 'how far its title is from the page\'s');
  // Where its number is just before it goes.
  const landing = page.evaluate(() => new Promise(done => { let last = null; const look = () => { const x = document.querySelector('.finish .day-end-number'); if(!x){ const to = document.querySelector('#panel-day .day-end-number').getBoundingClientRect(); done(Math.max(Math.abs(to.left - last.left), Math.abs(to.top - last.top))); return; } last = x.getBoundingClientRect(); requestAnimationFrame(look); }; look(); }));
  const off = await landing; if(off > 12) fail('it lands ' + Math.round(off) + ' px away from the number');
  await settle(page); const took = await page.evaluate(() => window.took); if(took > 1150) fail('it took ' + Math.round(took) + ' ms');
  is(await page.textContent('#said'), 'Strength day done. You did 7 exercises.', 'what a screen reader hears'); is(await page.evaluate(() => scrollY), 0, 'how far down the page is');
});
check('a tap ends the finish and still counts, but never undoes work nobody can see', {}, async page => {
  await finishIt(page); const n = await page.locator(BOX).count(); await sleep(400);
  is(await page.evaluate(() => scrollY), 0, 'how far down the page is, under the teal');
  await page.touchscreen.tap(...await middle(page, '.tab[data-tab="progress"]')); await sleep(60);
  is(await page.locator(FINISH).count(), 0, 'what is left of it'); await settle(page); is(await page.evaluate(async () => (await import('./js/ui/panels.js')).activePanel()), 'progress', 'the screen');
  await page.click('.tab[data-tab="day"]'); await settle(page); await sleep(400);
  await page.locator(BOX).last().click(); await settle(page); await sleep(400); await page.locator(BOX).last().click(); await page.waitForSelector(FINISH); await sleep(100);
  await page.touchscreen.tap(...await middle(page, BOX, n - 3)); await settle(page);
  is(await ticks(page), n, 'the number of ticks after a tap on one that is covered'); is(await page.locator('.flight .day-end').count(), 1, 'the number of teal blocks');
});
check('confetti comes out of the disc once it has landed, takes no taps and goes by itself', {}, async page => {
  await finishIt(page); is(await page.locator('.confetti').count(), 0, 'the confetti before the disc has landed');
  await page.waitForSelector('.confetti'); is(await page.locator(FINISH).count(), 0, 'what is left of the finish when it comes');
  await page.touchscreen.tap(...await middle(page, '[data-effort="7"]')); await sleep(60);
  is(await page.locator('.confetti').count(), 1, 'whether a tap leaves it falling'); await settle(page);
  is(await effortSaved(page), 7, 'the answer tapped under it'); is(await page.locator('.confetti').count(), 0, 'what is left of it');
});
check('no confetti for someone who ended the finish with a tap', {}, async page => {
  await page.evaluate(() => { window.thrown = 0; new MutationObserver(all => all.forEach(m => m.addedNodes.forEach(x => { if(x.className === 'confetti') window.thrown++; }))).observe(document.querySelector('#app'), { childList: true }); });
  await finishIt(page); await sleep(400); await page.touchscreen.tap(200, 300); await sleep(900); is(await page.evaluate(() => window.thrown), 0, 'the number of times it came');
});
const LAST_DRILL = async page => {
  await allButOne(page); await sleep(400); await page.locator(LINE).last().click(); await settle(page); await sleep(400);
  const drills = page.locator('#day-parts [data-role="drill-tick"]'), n = await drills.count(); if(n < 2) fail('the last part has no drills'); for(let i = 0; i < n - 1; i++){ await drills.nth(i).click(); await settle(page); await sleep(400); }
  await drills.last().evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' })); await sleep(100); const spot = await middle(page, '#day-parts [data-role="drill-tick"]', n - 1); await page.touchscreen.tap(...spot); await sleep(200); await page.touchscreen.tap(...spot); await settle(page);
};
check("a double tap on the day's last drill finishes it and nothing else", {}, async page => {
  await LAST_DRILL(page); is(await page.locator('.flight .day-end').count(), 1, 'the number of teal blocks'); is(await ticks(page), await page.locator(BOX).count(), 'the number of ticks'); is(await effortSaved(page), null, 'the answer');
});
check("a double tap on the last drill of a day that ends plainly answers nothing", day({ 'readiness:2026-03-11': { feel: 3, freshness: 3, hurtSpots: ['arm'], hurtToday: true } }), async page => {
  await LAST_DRILL(page); is(await page.locator(FINISH).count(), 0, 'the number of finishes'); is(await effortSaved(page), null, 'the answer');
});
check('a tap on the message to undo, while the finish covers it, takes nothing back', {}, async page => {
  await allButOne(page); await sleep(SETTLED); await play(page); while(!/Finish workout/.test(await page.textContent('#player-done'))) await tapIn(page, await page.locator('#player-skip-rest').count() ? '#player-skip-rest' : '#player-done');
  // The player slides out under it, which must not make it any taller.
  await page.evaluate(() => { window.tallest = 0; const look = () => { const x = document.querySelector('.finish .day-end'); if(x) window.tallest = Math.max(window.tallest, x.getBoundingClientRect().height); requestAnimationFrame(look); }; look(); });
  await page.touchscreen.tap(...await middle(page, '#player-done')); await page.waitForSelector(FINISH); await sleep(450); is(await page.evaluate(() => window.tallest - innerHeight), 0, 'how much taller than the screen it gets'); await page.touchscreen.tap(...await middle(page, '.toast')); await settle(page);
  is(await page.locator('.flight .day-end').count(), 1, 'the number of teal blocks'); await sleep(400); await page.locator('.toast').last().click(); await settle(page); is(await page.locator('.flight .day-end').count(), 0, 'the number of teal blocks once it is tapped in sight');
});
check('a tap through the finish answers nothing, a double tap does not end it, and the keyboard does', {}, async page => {
  await finishIt(page); await page.evaluate(() => scrollTo(0, 0));
  await page.touchscreen.tap(...await middle(page, '[data-effort="7"]')); await settle(page);
  is(await page.locator(FINISH).count(), 0, 'what is left of it'); is(await effortSaved(page), null, 'the answer'); is(await page.locator('.scale:visible').count(), 1, 'the number of questions open');
  await sleep(400); await page.touchscreen.tap(...await middle(page, '[data-effort="7"]')); await settle(page); is(await effortSaved(page), 7, 'the answer once it can be seen');
  await page.locator(BOX).last().click(); await settle(page); await sleep(400);
  await page.locator(BOX).last().evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' })); const spot = await middle(page, BOX, await page.locator(BOX).count() - 1);
  await page.touchscreen.tap(...spot); await sleep(120); await page.touchscreen.tap(...spot); await sleep(60);
  is(await page.locator(FINISH).count(), 1, 'what a double tap leaves of it'); is(await ticks(page), await page.locator(BOX).count(), 'the number of ticks after it');
  await page.keyboard.press('Tab'); is(await page.locator(FINISH).count(), 0, 'what a key leaves of it');
});
check('the player ends in the finish, and a double tap on its last button changes nothing', {}, async page => {
  await allButOne(page); await sleep(SETTLED); await play(page); while(!/Finish workout/.test(await page.textContent('#player-done'))) await tapIn(page, await page.locator('#player-skip-rest').count() ? '#player-skip-rest' : '#player-done');
  const n = await page.locator(BOX).count(), spot = await middle(page, '#player-done'); await page.touchscreen.tap(...spot); await sleep(150); await page.touchscreen.tap(...spot);
  await page.waitForSelector(FINISH); await settle(page); await sleep(SETTLED);
  is(await ticks(page), n, 'the number of ticks'); is(await inPlayer(page), 0, 'whether the player is open'); is(await effortSaved(page), null, 'the answer');
});
check('finishing from the player with a key leaves the keyboard on the title', {}, async page => {
  await allButOne(page); await sleep(SETTLED); await play(page); while(!/Finish workout/.test(await page.textContent('#player-done'))) await tapIn(page, await page.locator('#player-skip-rest').count() ? '#player-skip-rest' : '#player-done');
  await page.locator('#player-done').press('Enter'); await page.waitForSelector(FINISH); await settle(page);
  is(await page.evaluate(() => document.activeElement.className.includes('day-title')), true, 'that the keyboard is on the title');
});
check('how hard it was: answered, changed, cleared and skipped, with the keyboard on its row', {}, async page => {
  await markAll(page); await page.waitForSelector(FINISH); await settle(page); await sleep(400);
  await page.click('[data-effort="4"]'); await settle(page); is(await effortSaved(page), 4, 'the answer'); is(await focused(page), 'day-effort', 'what the keyboard is on'); is(await page.textContent('#day-effort .quiet'), '4 of 10', 'the row');
  is(await page.locator(FINISH).count(), 0, 'the number of finishes for an answer');
  await sleep(400); await page.click('#day-effort'); await settle(page); is(await page.getAttribute('#day-effort', 'aria-expanded'), 'true', 'that it opens'); await page.click('[data-effort="9"]'); await settle(page); is(await effortSaved(page), 9, 'the new answer');
  await sleep(400); await page.click('#day-effort'); await settle(page); await page.click('#effort-clear'); await settle(page); is(await effortSaved(page), null, 'the answer after Clear'); is(await page.locator('.scale:visible').count(), 0, 'the number of questions open');
  await page.reload(); await page.waitForSelector('.day-title'); is(await page.locator('.scale:visible').count(), 0, 'the number of questions open after a reload');
});
check('a practice is finished by how hard it was, with the finish', day({ 'daystatus2:2026-03-11': { level: 3, kind: 'practice', off: false } }), async page => {
  const n = await page.locator(BOX).count(); is(await page.locator('.day-end').count(), 0, 'the number of teal blocks');
  await page.locator('[data-key="before"] [data-role="part-tick"]').click(); await settle(page); const left = await page.locator('.stops:not(.extra) ' + '[data-role="part-tick"][aria-checked="false"]').count(); await sleep(400);
  is(await page.locator('.scale:visible').count(), 0, 'the number of questions open before the practice');
  await page.click('#day-effort'); await settle(page); await page.click('[data-effort="6"]'); await settle(page);
  is(await page.locator('.day-end').count(), left ? 0 : 1, 'the number of teal blocks after the answer');
  if(left){ await page.locator('[data-key="after"] [data-role="part-tick"]').click(); await page.waitForSelector(FINISH); await settle(page); is(await page.textContent('.day-title:visible'), 'Practice day done', 'the title'); }
});
const GAME = day({ 'daystatus2:2026-03-11': { level: 4, kind: 'game', off: false } }), CIRCLE = '#day-parts [data-role="session-tick"]';
check('the circle of a game asks how hard it was, and takes the answer back', GAME, async page => {
  await center(page, CIRCLE); await page.click(CIRCLE); await settle(page);
  is(await page.locator('.scale:visible').count(), 1, 'the number of questions open'); is(await effortSaved(page), null, 'the answer after one tap');
  await sleep(400); await page.click('[data-effort="7"]'); await settle(page); is(await page.getAttribute(CIRCLE, 'aria-checked'), 'true', 'that the game is ticked');
  await sleep(400); await center(page, CIRCLE); await page.click(CIRCLE); await settle(page); is(await effortSaved(page), null, 'the answer after a tap on the tick'); is(await page.getAttribute(CIRCLE, 'aria-checked'), 'false', 'that it is ticked');
  await page.click('.toast'); await settle(page); is(await effortSaved(page), 7, 'the answer after Undo');
  await sleep(400); await page.click('#day-effort'); await settle(page); await page.click('[data-effort="7"]'); await settle(page); is(await effortSaved(page), null, 'the answer after a tap on the number that is set');
});
check('a game whose warm-up was never ticked is finished by one tap, with the finish, and can be taken back', GAME, async page => {
  await page.click('#day-effort'); await settle(page); await page.click('[data-effort="7"]'); await settle(page); await sleep(400);
  is(await page.locator(FINISH + ', .day-end').count(), 0, 'the number of finishes before it'); is(await page.locator('#status-change').count(), 1, 'the number of ways to change the day');
  await center(page, '#day-warmed'); await page.click('#day-warmed'); await page.waitForSelector(FINISH); await page.waitForSelector('.confetti'); await settle(page); is(await page.textContent('.day-title:visible'), 'Game day done', 'the title');
  await sleep(400); await center(page, CIRCLE); await page.click(CIRCLE); await settle(page); is(await page.textContent('.day-title:visible'), 'Game day', 'the title after a tap on the game'); is(await page.locator('#status-change').count(), 1, 'the number of ways to change the day after it');
});
check('limits that were set and cleared again today leave the finish', {}, async page => {
  const limit = async pick => { await change(page, 'hurts'); await page.click('[data-pick="limits"]'); await page.waitForSelector('#limits-sheet.open'); await sleep(400); await page.click(pick); await page.click('#limits-save'); await settle(page); await sleep(400); };
  await limit('#limits-sheet [data-area="speed"][data-lv="skip"]'); is(await page.locator('[data-open-limits]:visible').count(), 1, 'the number of injury rows with a limit');
  await limit('#limits-clear'); is(await page.locator('[data-open-limits]:visible').count(), 0, 'the number of injury rows with none left');
  await finishIt(page); await page.waitForSelector('.confetti'); await settle(page); is(await page.locator('.day-end').count(), 1, 'the number of teal blocks');
});
check('finishing today from its page in Plan is celebrated too, and the week shows it', {}, async page => {
  await allButOne(page);
  await openDay(page); await page.locator(BOX + '[aria-checked="false"]').first().click();
  await page.waitForSelector(FINISH); await settle(page); is(await page.locator('.flight .day-end').count(), 1, 'the number of finishes');
  await page.goBack(); await settle(page); is(await page.locator('#plan-week .stop.today .node.full').count(), 1, 'the number of full circles');
});
// The check-in: its row on Today, its sheet, and the answers in it. No faster than a person: a second tap in the same
// spot within 350 ms does nothing.
const CHECK_IN = '#status-check-in', ANSWER = (question, value) => '#check-in-body [data-q="' + question + '"][data-v="' + value + '"]';
const say = async (page, ...answers) => { await page.click(CHECK_IN); await settle(page); for(const [question, value] of answers){ await page.click(ANSWER(question, value)); await sleep(360); } };
// The last answer saves and closes it. One that is changed stays open until *Done*.
const OPEN = '#check-in-sheet.open', CLOSED = page => page.waitForSelector('#check-in-sheet:not(.open)', { state: 'attached' });
const checkIn = async (page, ...answers) => { await say(page, ...answers); await CLOSED(page); await settle(page); };
const UNDO = '.toast:has-text("Tap here to undo")';
const value = page => page.textContent(CHECK_IN + ' .quiet');
const saved = page => page.evaluate(() => localStorage.getItem('husky_readiness:2026-03-11')).then(v => v && JSON.parse(v));
const effortSaved = page => page.evaluate(() => (JSON.parse(localStorage.getItem('husky_readiness:2026-03-11') || '{}').sessionRpe) ?? null);
const asks = page => page.locator('#question-sheet.open h2').allTextContents().then(all => all.join());
const focused = page => page.evaluate(() => document.activeElement.id || document.activeElement.textContent);
check('a check-in changes the day in view, and its row says what was answered', {}, async page => {
  const before = await page.locator(BOX).count(), title = await page.textContent('.day-title');
  await say(page, ['feel', 2]); is(await saved(page), null, 'what is saved after one answer');
  is(/Your last answer saves it/.test(await page.textContent('#check-in-body')), true, 'that the sheet says so');
  await page.click(ANSWER('freshness', 5)); await CLOSED(page); await settle(page);
  is(await page.evaluate(() => scrollY), 0, 'how far the page has moved'); is(await focused(page), 'status-check-in', 'what the keyboard is on at the end');
  const now = await saved(page);
  is([now.feel, now.freshness, now.logged].join(), '2,5,true', 'the check-in'); is(await value(page), 'Low, not sore', 'the row');
  is(await page.textContent('#said').then(t => /^Checked in\. You get a Lighter day/.test(t)), true, 'that a screen reader hears what changed');
  if(await page.locator(BOX).count() === before && await page.textContent('.day-title') === title && !(await page.locator('.just-resized').count())) fail('nothing in the workout changed');
});
check('Undo takes back the last answers: a first check-in, one that opened the limits, and one that was changed', {}, async page => {
  const list = () => page.locator('#day-parts').innerText(), before = await list();
  await checkIn(page, ['feel', 2], ['freshness', 5]); await page.click(UNDO); await settle(page);
  is(await page.textContent(CHECK_IN), 'How do you feel?Check in', 'the row'); is(await list(), before, 'the workout'); is(await page.locator('.tab.needs-checkin').count(), 1, 'the number of dots');
  await checkIn(page, ['feel', 1], ['freshness', 5], ['cause', 'pain']); is(await page.locator('#limits-sheet.open').count(), 1, 'the number of limits open');
  await page.click(UNDO); await settle(page); await sleep(SETTLED); is(await sheets(page), 0, 'the number of sheets open'); is(await list(), before, 'the workout'); is(await deep(page), 0, 'the number of pages open');
  await checkIn(page, ['feel', 4], ['freshness', 5]);
  await say(page, ['feel', 1]); is((await saved(page)).feel, 4, 'what is saved while a follow-up waits'); await page.click(ANSWER('cause', 'ill')); await page.waitForSelector(UNDO + ':has-text("Awful")'); await settle(page);
  is(await page.locator(OPEN).count(), 1, 'the number of sheets open while it is changed'); is(await value(page), 'Awful, ill', 'the row behind it'); is(await page.locator(UNDO).count(), 1, 'the number of messages');
  await page.click(UNDO); await settle(page);
  is(await page.getAttribute(ANSWER('feel', 4), 'aria-pressed'), 'true', 'that the sheet has the old answer'); is(await page.locator(ANSWER('cause', 'ill')).count(), 0, 'the number of follow-ups'); is(await value(page), 'Good, not sore', 'the row');
  await page.click('#check-in-cancel'); await settle(page); is(await sheets(page), 0, 'the number of sheets open after Done');
});
check('on its page in Plan too, someone ill is told when not to train, and an answer that was one spot already still brings the limits', {}, async page => {
  await openDay(page); await page.click(CHECK_IN); await settle(page);
  for(const [q, v] of [['feel', 1], ['freshness', 5], ['cause', 'ill']]) await page.click(ANSWER(q, v));
  await CLOSED(page); await settle(page); is(await page.locator('#panel-date .day-safety').innerText().then(t => /^Fever: no training/.test(t)), true, 'that the advice shows');
  await page.goBack(); await settle(page); is(await page.locator('#plan-week .day-safety').innerText().then(t => /^Fever: no training/.test(t)), true, 'that the week has it too'); is(await page.locator('#plan-week li').filter({ hasText: 'Only if you are better' }).count(), 1, 'the number of days to look at first');
  await page.click(TODAY); await settle(page);
  await say(page, ['feel', 4], ['freshness', 3], ['soreWhere', 'upper']); await sleep(300); await page.click('#check-in-cancel'); await settle(page); await sleep(400); await page.click('#limits-cancel'); await settle(page);
  await say(page, ['feel', 1], ['cause', 'pain'], ['soreWhere', 'leg']); await sleep(300); await page.click('#check-in-cancel'); await settle(page);
  is(await page.locator('#limits-sheet.open').count(), 1, 'the number of limits open');
});
check('Undo leaves the limits open once something is marked, and a half-typed note never brings the answers back', {}, async page => {
  await checkIn(page, ['feel', 1], ['freshness', 5], ['cause', 'pain']); await page.locator('#limits-body button').filter({ hasText: 'Skip' }).first().click();
  await page.click(UNDO); await settle(page); is(await page.locator('#limits-sheet.open').count(), 1, 'the number of limits open'); is((await saved(page)).logged, false, 'that it is logged');
  await page.click('#limits-cancel'); await settle(page);
  await checkIn(page, ['feel', 2], ['freshness', 5]); await page.click(CHECK_IN); await settle(page);
  await page.evaluate(() => { const note = document.querySelector('#check-in-body textarea'); note.value = 'Bus'; note.oninput({ target: note }); });
  await page.focus(UNDO); await page.keyboard.press('Enter'); await settle(page); await sleep(300);
  is(await sheets(page), 0, 'the number of sheets open'); is((await saved(page)).logged, false, 'that it is logged'); is(await page.textContent(CHECK_IN), 'How do you feel?Check in', 'the row');
});
check('changed to pain, the limits open once the check-in closes, and Back closes them', day({ 'readiness:2026-03-11': { logged: true, feel: 4, freshness: 5 } }), async page => {
  for(const back of [false, true]){
    await say(page, ['feel', back ? 5 : 1], ...(back ? [['freshness', 3], ['soreWhere', 'leg']] : [['cause', 'pain']])); await settle(page); await sleep(300);
    is(await page.locator('#limits-sheet.open').count(), 0, 'the number of limits open before');
    await (back ? page.goBack() : page.click('#check-in-cancel')); await settle(page); await sleep(300);
    is(await page.locator('#limits-sheet.open').count(), 1, 'the number of limits open after');
    await page.goBack(); await settle(page); is(await sheets(page), 0, 'the number of sheets open');
    is(await at(page), 'day', 'the page');
  }
});
check('a double tap on the last answer or on a row changes nothing under the finger, and the keyboard finds its row after a redraw', {}, async page => {
  const twice = async (selector, gap) => { const box = await page.locator(selector).boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2; await page.mouse.click(x, y); await sleep(gap); await page.mouse.click(x, y); await settle(page); await sleep(SETTLED); };
  await twice(CHECK_IN, 120); is(await page.locator('#check-in-sheet.open').count(), 1, 'the number of check-ins open after a double tap on the row');
  await page.reload(); await page.waitForSelector('.day-title'); await sleep(300); await page.click(CHECK_IN); await settle(page);
  await page.evaluate(() => { document.querySelector('.day').innerHTML += ''; });   // what a redraw does: every element is new
  await page.keyboard.press('Escape'); await settle(page); is(await focused(page), 'status-check-in', 'what has the keyboard');
  await page.reload(); await page.waitForSelector('.day-title'); await sleep(300);
  await say(page, ['feel', 1], ['freshness', 2], ['soreWhere', 'leg']); await sleep(400); await twice(ANSWER('cause', 'pain'), 180);
  is(await page.locator('#limits-sheet.open').count(), 1, 'the number of limits open after a double tap on the last answer'); is((await saved(page)).cause, 'pain', 'what is saved');
});
check('every way out of a half-done check-in asks first, and saves nothing', {}, async page => {
  const ways = [() => page.click('#check-in-cancel'), () => page.keyboard.press('Escape'), () => page.mouse.click(195, 12), () => page.goBack()];
  await say(page, ['feel', 1], ['freshness', 5]);   // whether it is pain or illness is still to be said
  for(const [i, way] of ways.entries()) for(const [j, keep] of [() => page.click('#question-foot .do'), ...ways.slice(1)].entries()){
    await sleep(400); await way(); await settle(page); await sleep(150);
    is(await asks(page), 'Leave your check-in?', 'what way ' + i + ' asks'); is(await focused(page), 'question-title', 'what the keyboard is on');
    is(await page.evaluate(() => ['.screen.active', '#check-in-sheet', '#question-sheet'].map(x => document.querySelector(x).inert).join()), 'true,true,false', 'what is out of reach');
    await keep(); await settle(page); await sleep(150);
    is(await asks(page), '', 'the question after answer ' + j + ' to way ' + i); is(await page.locator('#check-in-sheet.open').count(), 1, 'the number of check-ins open after it');
    is(await page.evaluate(() => document.querySelector('#check-in-sheet').inert), false, 'that the check-in is out of reach');
  }
  is(await page.locator(ANSWER('feel', 1)).getAttribute('aria-pressed'), 'true', 'that the answer is still there');
  is(await page.evaluate(() => !!(history.state || {}).sheet), true, 'that Back still closes the sheet first');
  await page.goBack(); await settle(page); await page.click('#question-foot .plain'); await settle(page); await sleep(150);
  is(await page.locator('#check-in-sheet.open').count(), 0, 'the number of sheets open'); is(await at(page), 'day', 'the page'); is(await saved(page), null, 'what is saved');
  is(await page.locator('.tab.needs-checkin').count(), 1, 'the number of dots');
  // Untouched, it closes without a word. *Cancel* is a no for today.
  await page.click(CHECK_IN); await settle(page); await page.click('#check-in-cancel'); await settle(page);
  is(await page.locator('.tab.needs-checkin').count(), 0, 'the number of dots after Cancel'); is(await deep(page), 0, 'the number of pages open');
  await page.reload(); await page.waitForSelector('.day-title');
  is(await page.textContent(CHECK_IN), 'How do you feel?Check in', 'the row'); is(await page.locator('.tab.needs-checkin').count(), 0, 'the number of dots after a reload');
});
check('the limits over a half-done check-in close on their own, with Back and with Escape, and say that nothing was saved', {}, async page => {
  await say(page, ['feel', 2]);
  for(const leave of [() => page.mouse.click(195, 12), () => page.goBack(), () => page.keyboard.press('Escape')]){
    await page.click('#check-in-limits'); await settle(page); is(await sheets(page), 2, 'the number of sheets open');
    await page.click('#limits-sheet [data-area="speed"][data-lv="skip"]'); await leave(); await settle(page); await sleep(150);
    is(await page.locator('.sheet.open').evaluateAll(all => all.map(x => x.id).join()), 'check-in-sheet', 'what is still open'); is(await asks(page), '', 'the question');
    is(await page.locator('.toast').filter({ hasText: 'not saved' }).count() > 0, true, 'that it says so');
    is(await page.locator(ANSWER('feel', 2)).getAttribute('aria-pressed'), 'true', 'that the answer is still there'); await sleep(300);
  }
  await page.goBack(); await settle(page); is(await asks(page), 'Leave your check-in?', 'the question from the next Back');
});
check('a message waits while the keyboard or a screen reader is on it', {}, async page => {
  await checkIn(page, ['feel', 4], ['freshness', 5]); await page.focus(UNDO); await page.clock.runFor(20000); await settle(page);
  is(await page.locator(UNDO).count(), 1, 'the number of messages while it has the keyboard');
  await page.focus(CHECK_IN); await settle(page); await sleep(400); is(await page.locator(UNDO).count(), 0, 'the number of messages after the keyboard has moved on');
});
check('a double tap on what asks is no answer, and a sheet that opens under a question leaves it on top', day({ 'readiness:2026-03-11': { logged: true, feel: 2, freshness: 5 } }), async page => {
  for(const gap of [90, 180, 280]){
    await page.click(CHECK_IN); await settle(page); await sleep(400);
    const box = await page.locator('#check-in-clear').boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2; await page.mouse.click(x, y); await sleep(gap); await page.mouse.click(x, y); await settle(page); await sleep(200);
    is(await asks(page), 'Clear this check-in?', 'the question after a double tap of ' + gap + ' ms'); is((await saved(page)).logged, true, 'that it is logged');
    await sleep(300); await page.click('#question-foot .do'); await settle(page); await page.keyboard.press('Escape'); await settle(page); await sleep(200);
  }
  await page.evaluate(async () => { const { choose } = await import('./js/ui/sheet.js'), { openLimitsEditor } = await import('./js/ui/limits.js'); window.said = []; choose('First?', '<p>One</p>', [{ label: 'A', value: 'a', cls: 'do' }]).then(v => said.push(v)); await null; await null; openLimitsEditor(''); });
  await settle(page); await sleep(200); is(await page.evaluate(() => [document.querySelector('#question-sheet').inert, document.querySelector('#limits-sheet').inert].join()), 'false,true', 'what is out of reach'); is(await focused(page), 'question-title', 'what the keyboard is on');
  await page.click('#question-foot .do'); await settle(page); is(await page.evaluate(() => said.join() + ' ' + document.querySelector('#limits-sheet').inert), 'a false', 'the answer, and that the limits are out of reach');
});
check('a question that needs an answer stays until it has one, and a second one waits for it', {}, async page => {
  await sheetOf(page);
  await page.evaluate(async () => {
    const { choose } = await import('./js/ui/sheet.js'); window.said = [];
    choose('First?', '<p>One</p>', [{ label: 'A', value: 'a', cls: 'do' }, { label: 'B', value: 'b', cls: 'plain' }]).then(v => said.push(v));
    choose('Second?', '<p>Two</p>', [{ label: 'C', value: 'c', cls: 'do' }, { label: 'D', value: 'd', cls: 'plain', out: true }]).then(v => said.push(v));
  });
  await settle(page);
  for(const way of [() => page.goBack(), () => page.keyboard.press('Escape'), () => page.mouse.click(195, 12), () => page.goBack()]){ await way(); await settle(page); await sleep(200); is(await asks(page), 'First?', 'the question'); is(await sheets(page), 2, 'the number of sheets open'); }
  await page.click('#question-foot .do'); await settle(page); await sleep(200); is(await asks(page), 'Second?', 'the question after the answer');
  await page.goBack(); await settle(page); await sleep(200);
  is(await page.evaluate(() => said.join()), 'a,d', 'the answers'); is(await asks(page), '', 'the question left'); is(await sheets(page), 1, 'the number of sheets open under it');
  await page.goBack(); await settle(page); is(await sheets(page), 0, 'the number of sheets open after Back'); is(await at(page), 'day', 'the page');
});
check('the row opens the sheet with the old answers, and Clear asks the question again', day({ 'readiness:2026-03-11': { logged: true, feel: 2, freshness: 2, soreWhere: 'leg', sleep: 7 } }), async page => {
  await say(page, ['feel', 4], ['freshness', 3], ['soreWhere', 'all']); await sleep(300); await page.click('#check-in-cancel'); await settle(page);
  is(await focused(page), 'status-check-in', 'what the keyboard is on after saving'); is(await page.textContent('#said').then(t => /^Checked in\./.test(t)), true, 'that a screen reader hears it');
  const now = await saved(page); is([now.feel, now.freshness, now.soreWhere, now.sleep].join(), '4,3,all,7', 'the check-in');
  await page.click(CHECK_IN); await settle(page); await page.click('#check-in-clear'); await settle(page); is(await asks(page), 'Clear this check-in?', 'the question'); await sleep(400); await page.click('#question-foot button:has-text("Clear it")'); await settle(page); await sleep(150);
  is(await page.textContent(CHECK_IN), 'How do you feel?Check in', 'the row'); is((await saved(page)).logged, false, 'that it is logged');
});
check('a last answer just after midnight counts for no day, and opens the new one', {}, async page => {
  await say(page, ['feel', 2]);
  // The clock moves without the app's once-a-minute look at it.
  await page.evaluate(() => { const Real = Date, at = new Real('2026-03-12T00:00:10-04:00').getTime(); window.Date = class extends Real { constructor(...a){ if(a.length) super(...a); else super(at); } static now(){ return at; } }; });
  await page.click(ANSWER('freshness', 5)); await CLOSED(page); await settle(page);
  is(await page.textContent(CHECK_IN), 'How do you feel?Check in', 'the row'); is(await saved(page), null, 'what is saved for the old day'); is(await page.evaluate(() => localStorage.getItem('husky_readiness:2026-03-12')), null, 'what is saved for the new one');
});
check('a screen reader hears when not to train', {}, async page => {
  await checkIn(page, ['feel', 1], ['freshness', 5], ['cause', 'ill']);
  is(await page.textContent('#said').then(t => /^Checked in\. Fever: no training until it is gone/.test(t)), true, 'that the advice comes first');
});
check('the keyboard can do all of a check-in', {}, async page => {
  await page.focus(CHECK_IN); await page.keyboard.press('Enter'); await settle(page);
  is(await focused(page), 'check-in-title', 'what the keyboard is on in the sheet');
  for(const at of [ANSWER('feel', 4), ANSWER('freshness', 5)]){ await page.focus(at); await page.keyboard.press('Enter'); }
  await CLOSED(page); await settle(page); is(await focused(page), 'status-check-in', 'what the keyboard is on after'); is(await value(page), 'Good, not sore', 'the row');
});
check('the reasons open from their button, and every way out gives the keyboard back', day({ 'readiness:2026-03-11': { logged: true, feel: 2, freshness: 5 } }), async page => {
  const shut = async how => {
    await page.focus('[data-why="level"]'); await page.keyboard.press('Enter'); await settle(page);
    is(await focused(page), 'why-title', 'what the keyboard is on in the sheet');
    await how(); await settle(page);
    is(await page.locator('#why-sheet.open').count(), 0, 'the number of sheets open'); is(await page.evaluate(() => document.activeElement.id), 'day-level', 'what the keyboard is on after'); is(await deep(page), 0, 'the number of pages open');
  };
  await shut(() => page.keyboard.press('Escape')); await shut(() => page.click('#why-sheet [data-way-out]')); await shut(() => page.goBack());
});
check('the card\'s rows are one height, big enough to tap, and each opens its sheet and gives the keyboard back', day({ 'readiness:2026-03-11': { logged: true, feel: 2, freshness: 2, soreWhere: 'leg' }, settings2: { ...PLAYER.settings2, limits: { areas: { speed: 'skip', squat: 'easy' }, skipEx: [], note: 'left hamstring', since: '2026-03-08' } } }), async page => {
  const boxes = await page.locator('.status > .row').evaluateAll(rows => rows.map(x => { const at = x.getBoundingClientRect(), icon = x.querySelector('.icon').getBoundingClientRect(); return [at.height, icon.left].map(Math.round).join(); }));
  is(boxes.length, 3, 'the number of rows'); is(new Set(boxes).size, 1, 'the number of different heights and icon places'); if(parseFloat(boxes[0]) < 44) fail('a row is ' + boxes[0] + ' px high');
  for(const [row, sheet, out] of [['check-in', '#check-in-sheet', '#check-in-cancel'], ['injury', '#limits-sheet', '#limits-cancel'], ['change', '#change-sheet', '#change-sheet [data-way-out]']]) for(const back of [true, false]){
    await page.focus('#status-' + row); await page.keyboard.press('Enter'); await settle(page);
    is(await page.locator(sheet + '.open').count(), 1, 'the number of sheets that ' + row + ' opens');
    if(back) await page.goBack(); else await page.click(out);
    await settle(page);
    is(await page.locator('.sheet.open').count(), 0, 'the number of sheets open after'); is(await focused(page), 'status-' + row, 'what the keyboard is on after'); is(await deep(page), 0, 'the number of pages open');
  }
});
check('the limits open from the check-in, with every area and choice, and it is still there after', {}, async page => {
  await page.click(CHECK_IN); await settle(page); await page.click(ANSWER('feel', 2));
  await page.click('#check-in-limits'); await settle(page);
  const areas = await page.locator('#limits-sheet [data-area]').evaluateAll(all => [...new Set(all.map(x => x.dataset.area))]);
  is(areas.length, 12, 'the number of body areas');
  for(const level of ['easy', 'skip']) for(const area of areas){
    const choice = page.locator('#limits-sheet [data-area="' + area + '"][data-lv="' + level + '"]');
    await choice.click(); is(await choice.getAttribute('aria-checked'), 'true', area + ', ' + level);
  }
  await page.goBack(); await settle(page);
  is(await page.locator('#limits-sheet.open').count(), 0, 'the number of limits sheets open'); is(await page.locator('#check-in-sheet.open').count(), 1, 'the number of check-ins open');
  is(await focused(page), 'check-in-limits', 'what the keyboard is on after');
  is(await page.locator(ANSWER('feel', 2)).getAttribute('aria-pressed'), 'true', 'that the first answer is kept');
  // Saved ones show in the card, and the check-in goes on.
  await page.click('#check-in-limits'); await settle(page); await page.click('#limits-sheet [data-area="speed"][data-lv="skip"]'); await page.click('#limits-save'); await settle(page);
  is(await page.locator('#check-in-sheet.open').count(), 1, 'the number of check-ins open after saving'); is(await page.textContent('#status-injury .quiet'), '1 limit', 'the Injury row');
  await page.click(ANSWER('freshness', 5)); await CLOSED(page); await settle(page);
  is(await value(page), 'Low, not sore', 'the row'); is(await deep(page), 0, 'the number of pages open');
});
check('a reload with the limits over the check-in leaves nothing behind for Back', {}, async page => {
  await page.click(CHECK_IN); await settle(page); await page.click('#check-in-limits'); await settle(page);
  await page.reload(); await page.waitForSelector('.day-title'); await sleep(500);
  is(await page.evaluate(() => (history.state || {}).sheet || 0), 0, 'the number of sheets the history still has');
});
check('a double tap on Mark all done gives no answer nobody gave, and the keyboard finds its way back from a sheet it opens', {}, async page => {
  await page.click('#status-change'); await settle(page);
  await page.click('#change-hurts'); await settle(page); await page.click('[data-pick="sore-today"]'); await settle(page); await page.click('#check-in-cancel'); await settle(page);
  is(await focused(page), 'status-change', 'what the keyboard is on after');
  await page.locator('.inside, .stop').first().waitFor(); await page.click('#status-change'); await settle(page);
  const at = await middle(page, '#day-all');
  await page.touchscreen.tap(...at); await sleep(120); await page.touchscreen.tap(...at); await sleep(1500);
  const said = await page.evaluate(() => JSON.parse(localStorage.getItem('husky_readiness:2026-03-11') || '{}'));
  is(said.sessionRpe == null, true, 'that no effort was saved');
});
check('once all is done, the keyboard goes to what is there instead of the row it came from', {}, async page => {
  await page.click('#status-change'); await settle(page); await page.click('#day-all'); await settle(page); await sleep(SETTLED);
  is(await page.evaluate(() => document.activeElement.className.includes('day-title')), true, 'that the keyboard is on the title once the row it came from is gone');
});
check('the season question goes to its page, or away', {}, async page => {
  await page.click('.prompt [data-season-open]'); await settle(page); is(await at(page), 'season', 'the page');
  await page.click('#back'); await settle(page); await page.click('.prompt [data-season-later]'); await settle(page); is(await page.locator('.prompt').count(), 0, 'the number of questions');
});
check('closing the reasons in Plan gives the keyboard back, on the week and on a day', { 'readiness:2026-03-11': { logged: true, feel: 2, freshness: 2, soreWhere: 'leg' } }, async page => {
  const closes = async (opener, id) => {
    await page.focus(opener); await page.keyboard.press('Enter'); await settle(page);
    is(await page.locator('#why-sheet.open').count(), 1, 'the number of sheets open'); await page.keyboard.press('Escape'); await settle(page);
    is(await page.evaluate(() => { const at = document.activeElement; return at.dataset.why + (at.closest('.screen.active') ? '' : ', on a hidden screen'); }), id, 'what the keyboard is on after');
  };
  await page.click('#tab-plan'); await settle(page); await closes('#plan-week [data-why]', 'week-level');
  await page.click('#week-2026-03-11'); await settle(page); await closes('#panel-date [data-why="level"]', 'level');
});

check('a check-in saved in Plan shows on Today', {}, async page => {
  await openDay(page);
  await page.click(CHECK_IN); await page.click('#check-in-body [data-q="feel"][data-v="5"]'); await page.click('#check-in-body [data-q="freshness"][data-v="5"]'); await CLOSED(page); await settle(page);
  is(await focused(page), 'status-check-in', 'what has the keyboard');
  await page.click(TODAY); await settle(page);
  is(await value(page), 'Great, not sore', 'the row');
});
check('watch numbers and notes save by themselves, whatever closes the sheet, and change nothing else', day({ 'readiness:2026-03-11': { logged: true, feel: 2, freshness: 5 } }), async page => {
  const plan = () => page.locator('#day-parts').innerText(), before = await plan();
  await page.click(CHECK_IN); await settle(page); await page.click('#check-in-body summary'); await page.fill('#check-in-body textarea', 'Late bus');
  await page.mouse.click(195, 12); await CLOSED(page); await settle(page); await sleep(200); is((await saved(page)).note, 'Late bus', 'the note after a tap outside');
  await page.click(CHECK_IN); await settle(page); await page.click('#check-in-body summary');
  for(let i = 0; i < 3; i++) await page.locator('#check-in-body [data-stepper="sleep"] [data-delta]').last().click();
  await page.click('#check-in-cancel'); await settle(page); await sleep(300);
  const now = await saved(page); is([now.feel, now.freshness, now.note].join(), '2,5,Late bus', 'the check-in'); is(now.sleep, 8, 'the sleep');
  is(await plan(), before, 'the workout'); is(await sheets(page), 0, 'the number of sheets open after');
});
check('picking a watch names its numbers, and leaves the keyboard where it was', day({ 'readiness:2026-03-11': { logged: true, feel: 2, freshness: 5 } }), async page => {
  const plan = () => page.locator('#day-parts').innerText(), before = await plan();
  await page.click('#you-button'); await page.click('#you-watch'); await settle(page);
  await page.focus('#watch-whoop'); await page.keyboard.press('Enter'); await settle(page);
  is(await focused(page), 'watch-whoop', 'what the keyboard is on'); is(await page.getAttribute('#watch-whoop', 'aria-pressed'), 'true', 'that it is chosen');
  await page.click('#back'); await settle(page); is(await page.textContent('[data-value="watch"]'), 'WHOOP', 'the list');
  await page.click('#back'); await settle(page); is(await plan(), before, 'the workout');
  await page.click(CHECK_IN); await settle(page); is(await page.textContent('#check-in-body summary'), 'WHOOP numbers (optional)', 'the sheet');
});
check('a weight being typed survives a check-in, and a tick counts while the rows open', {}, async page => {
  await page.locator(LINE).nth(1).click(); await settle(page); await page.locator('.stop [data-stepper="w"] [data-delta="1"]').first().click();
  const typed = () => page.locator('.stop [data-stepper="w"] .step-value, .stop [data-stepper="w"] input').first().evaluate(el => el.value || el.textContent), before = await typed();
  await say(page, ['feel', 4]); is(await typed(), before, 'the weight');
  await page.click(ANSWER('freshness', 5)); await CLOSED(page); await page.locator(BOX).first().evaluate(el => el.click()); await settle(page);
  is(await ticks(page), 1, 'the number of ticks');
});
check('Something hurts opens the check-in', day({ 'readiness:2026-03-11': { logged: true, feel: 4, freshness: 5 } }), async page => {
  await change(page, 'hurts'); await page.click('[data-pick="sore-today"]'); await sleep(1200);
  is(await page.locator('#check-in-sheet.open').count(), 1, 'the number of sheets open');
});
check('pain keeps the finish plain', {}, async page => {
  await checkIn(page, ['feel', 1], ['freshness', 5], ['cause', 'pain']); await page.keyboard.press('Escape'); await settle(page);
  is(await page.locator('.day-end').count(), 0, 'the number of teal blocks');
});
check('the disc does not fly when a finished day is opened again', {}, async page => {
  await markAll(page);
  await page.waitForSelector('.day-end'); await settle(page);
  await page.click(PLAN); await page.click(TODAY);
  is(await page.locator('.flight .day-end').count(), 1, 'the number of teal blocks');
  is(await page.locator('.flying').count(), 0, 'the number of flights');
});

// ---------- an exercise's sheet ----------
const HOW = '.stop:has(> .line [aria-expanded="true"]) [data-role="exercise-open"]', SHEET = '.sheet.open';
// Wednesday's first lift.
const sheetOf = async page => { await page.locator(LINE).nth(1).click(); await settle(page); await page.locator(HOW).click(); await settle(page); };
const sheets = page => page.locator(SHEET).count(), named = page => page.locator('#exercise-name').textContent();
const onOpener = page => page.evaluate(() => (document.activeElement.dataset || {}).role || document.activeElement.id);
const sheetLeft = page => page.evaluate(() => !!(history.state || {}).sheet);
// A real finger, from one height to another, in `ms`.
async function swipe(page, from, to, ms, steps = 8){
  const finger = await page.context().newCDPSession(page), send = (type, y) => finger.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195, y }] });
  await send('touchStart', from);
  for(let i = 1; i <= steps; i++){ await sleep(ms / steps); await send('touchMove', from + (to - from) * i / steps); }
  await send('touchEnd');
}
const bodyTop = page => page.locator('.sheet-body:visible').evaluate(el => el.scrollTop), boxTop = page => page.locator(SHEET + ' > div').evaluate(el => el.getBoundingClientRect().top);
check('every way out closes an exercise\'s sheet, with the keyboard back where it was and nothing left in the history', {}, async page => {
  await page.locator(LINE).nth(1).click(); await settle(page);
  const ways = { 'the phone\'s Back': () => page.goBack(), Escape: () => page.keyboard.press('Escape'), 'a tap outside': () => page.touchscreen.tap(195, 20), 'the cross': () => page.click(SHEET + ' [data-way-out]'), 'a swipe down': async () => { const top = await boxTop(page); await swipe(page, top + 30, top + 230, 300); } };
  for(const [way, go] of Object.entries(ways)){
    await page.locator(HOW).click(); await settle(page); await sleep(100);
    is(await sheets(page), 1, 'the number of sheets open before ' + way); is(await onOpener(page), 'exercise-name', 'what the keyboard is on in it'); is(await sheetLeft(page), true, 'that Back has a sheet to close');
    await go(); await settle(page); await sleep(150);
    is(await sheets(page), 0, 'the number of sheets open after ' + way); is(await onOpener(page), 'exercise-open', 'what the keyboard is on after ' + way); is(await sheetLeft(page), false, 'that something is left in the history after ' + way);
  }
  is(await page.locator('.stop [aria-expanded="true"]').count(), 1, 'the number of parts still open');
});
check('a short pull springs back, a flick closes, and what is scrolled down scrolls', {}, async page => {
  await sheetOf(page);
  const top = await boxTop(page);
  await swipe(page, top + 30, top + 80, 400); await settle(page);
  is(await sheets(page), 1, 'the number of sheets open after a short pull'); is(Math.round(await boxTop(page) - top), 0, 'how far down it stays');
  await swipe(page, 640, 480, 300); await sleep(500);
  const down = await bodyTop(page); if(down < 40) fail('it did not scroll: ' + down);
  await swipe(page, 400, 460, 300); await settle(page); await sleep(300);
  is(await sheets(page), 1, 'the number of sheets open after scrolling up'); if(await bodyTop(page) >= down) fail('it did not scroll back up');
  await page.locator('.sheet-body:visible').evaluate(el => { el.scrollTop = 0; });
  await swipe(page, top + 30, top + 95, 40, 2); await settle(page);
  is(await sheets(page), 0, 'the number of sheets open after a flick');
});
check('a swap in the sheet changes Today, and Back to planned undoes it', {}, async page => {
  await sheetOf(page);
  const planned = await named(page), other = await page.locator('[data-swap] b').first().textContent(), line = () => page.locator('.stop').nth(1).locator('.line b').textContent();
  await page.locator('[data-swap]').first().click(); await settle(page);
  is(await named(page), other, 'the sheet'); is(await line(), other, 'the part on Today'); is(await sheets(page), 1, 'the number of sheets open'); is(await onOpener(page), 'exercise-name', 'what the keyboard is on');
  await page.locator('[data-swap-back]').click(); await sleep(60); is(await named(page), other, 'the sheet, after a tap too soon to mean it');
  await sleep(SETTLED); await page.locator('[data-swap-back]').click(); await settle(page);
  is(await named(page), planned, 'the sheet after going back'); is(await line(), planned, 'the part on Today after going back');
  await page.goBack(); await settle(page); is(await sheets(page), 0, 'the number of sheets open'); is(await onOpener(page), 'exercise-open', 'what the keyboard is on after');
});
check('a weight being typed survives a look at the sheet, and goes with a swap', {}, async page => {
  await page.locator(LINE).nth(1).click(); await settle(page); await page.locator('.stop [data-stepper="w"] [data-delta="1"]').first().click();
  const typed = () => page.locator('.stop [data-stepper="w"] .step-value, .stop [data-stepper="w"] input').first().evaluate(el => el.value || el.textContent), before = await typed();
  await page.locator(HOW).click(); await settle(page); await page.keyboard.press('Escape'); await settle(page); is(await typed(), before, 'the weight');
  await page.locator(HOW).click(); await settle(page); await page.locator('[data-swap]').first().click(); await settle(page);
  is(await page.evaluate(() => Object.keys(localStorage).some(k => k.includes('overload') && localStorage[k].includes('"w"'))), false, 'that a weight typed for one lift is saved for another');
});
check('a change from another device keeps the keyboard in the sheet, and a finger that was dragging it does not leave it low', {}, async page => {
  await sheetOf(page);
  const top = await boxTop(page), finger = await page.context().newCDPSession(page), send = (type, y) => finger.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195, y }] });
  const arrives = () => page.evaluate(async () => { const { limits } = await import('./js/engine/limits.js'), { saveLimits } = await import('./js/ui/limits.js'), id = document.querySelector('[data-swap]').dataset.swap; await saveLimits({ ...limits(), skipEx: [id] }); return id; });
  await page.focus('.sheet-body:visible');
  await send('touchStart', top + 200); for(const y of [230, 260, 280]) await send('touchMove', top + y);
  const gone = await arrives(); await settle(page); is(await page.locator('[data-swap="' + gone + '"]').count(), 0, 'the number of swaps after the change');
  await sleep(150); await send('touchEnd'); await settle(page);
  is(await sheets(page), 1, 'the number of sheets open'); is(Math.round(await boxTop(page)) < top + 60, true, 'that it is back up');
  is(await page.locator(SHEET + ' > div').evaluate(el => el.style.transform), '', 'what holds it down');
  is(await onOpener(page), 'exercise-name', 'what the keyboard is on'); is(await page.locator('.screen.active').evaluate(el => el.inert), true, 'that the page behind is out of reach');
  await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('Escape'); await settle(page);
  is(await sheets(page), 0, 'the number of sheets open after Escape'); is(await page.locator('.screen.active').evaluate(el => el.inert), false, 'that the page behind is still out of reach');
});
check('Skip it closes the sheet, takes the exercise out, and Undo brings it back', {}, async page => {
  await sheetOf(page);
  const was = await named(page), day = () => page.locator('#day-parts').textContent();
  await page.click(SHEET + ' [data-skip]'); await settle(page); await sleep(150);
  is(await sheets(page), 0, 'the number of sheets open'); is((await day()).includes(was), false, 'that it is still in the day'); is(await sheetLeft(page), false, 'that something is left in the history');
  await page.locator('#toasts .toast').first().click(); await settle(page); is((await day()).includes(was), true, 'that Undo brings it back');
});
check('Set limits opens the limits in place of the sheet, and Back closes them and nothing else', {}, async page => {
  await sheetOf(page);
  await page.click(SHEET + ' [data-open-limits]'); await settle(page); await sleep(200);
  is(await page.locator('.sheet.open').evaluateAll(all => all.map(x => x.id).join()), 'limits-sheet', 'what is open');
  await page.goBack(); await settle(page); await sleep(150);
  is(await page.locator('#limits-sheet.open').count(), 0, 'the number of limits open after Back'); is(await at(page), 'day', 'the screen'); is(await sheetLeft(page), false, 'that something is left in the history');
  await page.locator(HOW).click(); await settle(page); await page.click(SHEET + ' [data-open-limits]'); await sleep(200); await page.click('#limits-cancel'); await sleep(200);
  is(await sheetLeft(page), false, 'that something is left in the history after Cancel');
});
check('a drill\'s rest timer closes its sheet and starts', { now: '2026-03-13T17:10:00-04:00', ...day({ 'daystatus2:2026-03-10': { level: 3, kind: 'practice', off: false }, 'daystatus2:2026-03-15': { level: 4, kind: 'game', off: false } }) }, async page => {
  await page.locator('[data-key="landings"] [data-role="part-open"]').click(); await settle(page); await page.locator(HOW).first().click(); await settle(page);
  await page.locator(SHEET + ' [data-rest]').first().click(); await page.waitForSelector('.rest-bar.show'); is(await sheets(page), 0, 'the number of sheets open');
});
check('a day in Plan opens the same sheet, and Forward and a reload leave it closed', {}, async page => {
  await openDay(page); await page.locator(LINE).nth(1).click(); await settle(page); await page.locator(HOW).first().click(); await settle(page);
  is(await sheets(page), 1, 'the number of sheets open'); await page.goBack(); await settle(page); is(await sheets(page), 0, 'the number of sheets open after Back'); is(await onOpener(page), 'exercise-open', 'what the keyboard is on'); is(await at(page), 'date', 'the screen');
  await page.goForward(); await sleep(250); is(await sheets(page), 0, 'the number of sheets open after Forward'); is(await sheetLeft(page), false, 'that something is left in the history');
  await page.locator(HOW).first().click(); await settle(page); await page.reload(); await page.waitForSelector('.day-title', { state: 'attached' }); await sleep(300);
  is(await sheets(page), 0, 'the number of sheets open after a reload'); is(await sheetLeft(page), false, 'that something is left in the history after a reload');
});

// ---------- the other kinds of day ----------
const dock = page => page.locator('#panel-day .dock .button').allTextContents().then(all => all.join('|'));
const ringOn = page => page.locator('#day-parts [data-next]').evaluate(el => el.closest('.stop').querySelector('b').textContent);
check('a practice day goes from the warm-up to the practice to the work after it', PRACTICE, async page => {
  is(await dock(page), 'Start warm-up', 'the button'); await play(page);
  // Twice, as an excited finger would: the second tap must not close the page or open what comes after practice.
  const spot = await middle(page, '#player-done'); await page.touchscreen.tap(...spot); await sleep(120); await page.touchscreen.tap(...spot); await settle(page);
  is(await onPage(page), 'session', 'the page'); is(await page.textContent('#player-name'), 'Have a good practice', 'what it says'); await sleep(SETTLED); await done(page);
  is(await inPlayer(page), 0, 'whether it is open'); is(await ticks(page), 1, 'the number of parts ticked'); is(await ringOn(page), 'Practice', 'the ring'); is(await dock(page), 'Start after-practice work', 'the button');
  await play(page); is(await page.locator('#panel-player .dock p').textContent(), 'After practice, not before', 'the line above the button');
  while(await inPlayer(page)) await done(page);
  is(await dock(page), '', 'the button at the end'); is(await page.locator('.flight .day-end').count(), 1, 'the number of finishes');
});
check('Rest today closes the easy work, and Show the easy work brings it back', EASY, async page => {
  is(await dock(page), 'Start easy work|Rest today', 'the buttons');
  await page.click('#day-rest'); await settle(page);
  is(await page.locator(BOX).count(), 0, 'the number of parts'); is(await dock(page), '', 'the buttons'); is(await page.locator('.preview').count(), 1, 'the number of days ahead');
  await page.reload(); await page.waitForSelector('#day-work'); await page.click('#day-work'); await settle(page);
  is(await page.locator(BOX).count(), 3, 'the number of parts'); is(await dock(page), 'Start easy work|Rest today', 'the buttons');
});
check('a new version only fills the notice line, and keeps a weight being typed', day({ settings2: { ...PLAYER.settings2, seasonsSince: '2026-03-01', seasons: [{ start: '2026-06-01', end: '2026-08-01' }] } }), async page => {
  is(await page.locator('.notice').count(), 0, 'the number of notices');
  await page.locator(LINE).nth(1).click(); await settle(page); await page.locator('.stop [data-stepper="w"] [data-delta="1"]').first().click();
  const typed = () => page.locator('.stop [data-stepper="w"] .step-value, .stop [data-stepper="w"] input').first().evaluate(el => el.value || el.textContent), before = await typed();
  await page.evaluate(async () => (await import('./js/ui/notices.js')).newVersionReady(() => { window.loaded = true; })); await settle(page);
  is(await page.locator('.notice').textContent().then(t => t.startsWith('A new version is ready')), true, 'that the notice is there'); is(await typed(), before, 'the weight');
  await page.click('[data-role="notice"]'); await settle(page); await page.click('[data-new-version]'); await page.waitForFunction(() => window.loaded);
  is(await page.evaluate(() => Object.keys(localStorage).some(k => k.includes('overload') && localStorage[k].includes('"w"'))), true, 'that the weight was saved first');
});

// ---------- the same page, moving or not ----------
// What a player does in a few minutes. Recorded, so each step waits to be seen.
const tour = [
  ['open the check-in', page => page.click(CHECK_IN)], ['say how you feel', page => page.click(ANSWER('feel', 2)), 'nothing has to move'], ['leave it half done', page => page.click('#check-in-cancel')], ['keep going', page => page.click('#question-foot .do')], ['say how sore you are', page => page.click(ANSWER('freshness', 4))], ['undo it', page => page.click(UNDO)], ['check in again', async page => { await page.click(CHECK_IN); await sleep(500); await page.click(ANSWER('feel', 2)); await page.click(ANSWER('freshness', 4)); }],
  ['open it again', page => page.click(CHECK_IN)], ['close it', page => page.click('#check-in-cancel')],
  ['why it is a Lighter day', page => page.click('[data-why="level"]')], ['close the reasons', page => page.click('#why-sheet [data-way-out]')],
  ['start', page => page.click('#day-main')], ['done', page => page.click('#player-done')], ['undo', page => page.click('#player-undo')], ['done again', page => page.click('#player-done')],
  ['a set done', page => page.click('#player-done')], ['skip the rest', page => page.click('#player-skip-rest')], ['the last set', page => page.click('#player-done')],
  ['a weight', page => page.locator('#panel-player [data-stepper="w"] [data-delta="1"]').click(), 'nothing has to move'], ['save it', page => page.click('#player-done')],
  ['the whole workout', page => page.click('#player-list')], ['jump ahead', page => page.locator('#player-sheet [data-go]').nth(3).click()], ['something hurts', page => page.click('#player-hurts')], ['close that', page => page.click('#player-sheet [data-way-out]')],
  ['close the player', page => page.click('#player-close')],
  ['open the next part', page => page.locator(LINE).nth(2).click()], ['tick it', page => page.locator(BOX).nth(2).click()],
  ['open another', page => page.locator(LINE).nth(3).click()], ['close it', page => page.locator(LINE).nth(3).click()],
  ['open the next one', page => page.locator(LINE).nth(3).click()], ['how to do it', page => page.locator(HOW).click()], ['swap it', page => page.locator('[data-swap]').first().click()],
  ['back to planned', page => page.locator('[data-swap-back]').click()], ['close its sheet', page => page.click('[data-way-out]:visible')], ['close the part', page => page.locator(LINE).nth(3).click()],
  ['open change today', page => page.click('#status-change')],
  ['no gym', page => page.click('#change-gear')], ['kind of day instead', page => page.click('#change-kind')], ['a practice', page => page.click('#pick-practice')], ['a light one', page => page.click('[data-level="2"]')], ['undo it', page => page.click(UNDO)], ['change the check-in', page => page.click(CHECK_IN)], ['leave it', page => page.click('#check-in-cancel')],
  ['open change today again', page => page.click('#status-change')], ['mark all done', page => page.click('#day-all')],
  ['say how hard it was', page => page.click('[data-effort="7"]')], ['open that again', page => page.click('#day-effort')], ['change it', page => page.click('[data-effort="8"]')],
  ['say that something hurts', page => page.click('#day-hurts')], ['leave the limits', page => page.click('#limits-cancel')],
  ['week', page => page.click(PLAN)], ['next week', page => page.click('#week-after')], ['this week again', page => page.click('#week-before')], ['a day', page => page.click(DAY('2026-03-13'))], ['the day after it', page => page.click('#day-after')], ['back to the week', page => page.click('#back')],
  ['edit the games', page => page.click('#week-edit')], ['a practice on Friday', page => page.locator('[data-state-date="2026-03-13"] button').nth(1).click()], ['a tournament', page => page.click('#fill-tournament')], ['undo the tournament', page => page.click(UNDO)], ['done editing', page => page.click('#edit-done')],
  ['month', page => page.click('[data-plan="month"]')], ['next month', page => page.click('#month-after')], ['this month again', page => page.click('#month-now')], ['a day of it', page => page.click('#month-2026-03-13')], ['back to the month', page => page.click('#back')],
  ['add an event', page => page.click('#event-add')], ['its name', page => page.fill('#event-name', 'Regionals'), 'nothing has to move'], ['its first day', page => page.fill('#event-start', '2026-03-28')], ['a main event', page => page.click('#event-main')],
  ['a normal one again', page => page.click('#event-normal')], ['no recovery', page => page.selectOption('#event-recovery', '0')], ['add it', page => page.click('#event-save')], ['open it', page => page.click('#plan-month [data-event]')], ['delete it', page => page.locator('#event-delete').click()], ['undo that', page => page.click(UNDO)],
  ['progress', page => page.click('.tab[data-tab="progress"]')], ['its stages', page => page.click('#progress-stage')], ['back to progress', page => page.click('#back')],
  ['history', page => page.click('#progress-history')], ['add an activity', page => page.click('#activity-add')], ['a lift', page => page.click('[data-kind="Lift"]'), 'nothing has to move'], ['save it', page => page.click('#activity-save')],
  ['delete it', page => page.locator('[data-activity]').first().click()], ['back from history', page => page.click('#back')], ['you', page => page.click('#you-button')], ['a page in you', page => page.click('#you-goal')],
  ['another goal', page => page.click('#goal-regular')], ['change it', page => page.click('#question-foot .do')], ['back to you', page => page.click('#back')],
  ['the season', page => page.click('#you-season')], ['its dates', async page => { await page.fill('#season-start', '2026-04-15'); await page.fill('#season-end', '2026-06-07'); }, 'nothing has to move'], ['add it', page => page.click('#season-save')], ['yes', page => page.click('#question-foot .do')],
  ['remove it', page => page.locator('[data-season-remove]').click()], ['yes, remove it', page => page.click('#question-foot .do')], ['back from the season', page => page.click('#back')],
  ['the limits', page => page.click('#you-limits')], ['no sprints', page => page.click('#limits-sheet [data-area="speed"][data-lv="skip"]'), 'nothing has to move'], ['leave them', page => page.click('#limits-cancel')],
  ['the theme', page => page.click('#you-theme')], ['light', page => page.click('#theme-light')], ['back from the theme', page => page.click('#back')],
  ['exercises', page => page.click('#you-library')], ['a pillar there', page => page.click('#library-orange')], ['a how-to', page => page.click('#library-o4')], ['close it', page => page.click('#exercise-sheet [data-way-out]')], ['the pillar again', page => page.click('#library-orange')],
  ['back to you again', page => page.click('#back')], ['the guide', page => page.click('#you-guide')], ['a topic', page => page.click('#guide-limits')], ['back three times', async page => { await page.click('#back'); await sleep(60); await page.click('#back'); await sleep(60); await page.click('#back'); }]
];
// The same for a new player.
const setupTour = [
  ['get started', page => page.click('#setup-start-now')], ['not 18', page => page.click('#setup-under')], ['by mistake', page => page.click('#setup-mistake')], ['18', page => page.click('#setup-adult')],
  ['a name', page => page.fill('#setup-name', 'Sam'), 'nothing has to move'], ['after the name', page => page.click('#setup-next')], ['a goal', page => page.click('#goal-regular')], ['back to it', page => page.click('#setup-back')],
  ['another goal', page => page.click('#goal-competitive')], ['a gym', page => page.click('#equipment-gym')],
  ['a practice', page => page.click('#day-Tuesday')], ['a second', page => page.click('#day-Thursday')], ['a game', page => page.click('#day-Sunday')], ['it is a game', page => page.click('#Sunday-game'), 'nothing has to move'], ['a light practice', page => page.click('#Thursday-level-2'), 'nothing has to move'],
  ['not on Thursday', page => page.click('#day-Thursday')], ['after the week', page => page.click('#setup-next')],
  ['the season', async page => { await page.fill('#setup-start', '2026-03-28'); await page.fill('#setup-end', '2026-05-24'); }, 'nothing has to move'], ['after the season', page => page.click('#setup-next')], ['a watch', page => page.click('#watch-garmin')],
  ['something hurts', page => page.click('#setup-hurts')], ['no sprints', page => page.click('#limits-sheet [data-area="speed"][data-lv="skip"]'), 'nothing has to move'], ['save that', page => page.click('#limits-save')], ['see today', page => page.click('#setup-done')]
];
// Classes that only say what has just moved, and leftovers, don't count.
const pageNow = page => page.evaluate(() => {
  const copy = document.querySelector('#app').cloneNode(true);
  copy.querySelectorAll('.toasts, .rest-big, .rest-bar > *').forEach(el => el.remove());   // a timer never reads the same twice
  copy.querySelectorAll('[style]').forEach(el => el.setAttribute('style', el.getAttribute('style').replace(/[\s;]/g, '')));
  copy.querySelectorAll('[class]').forEach(el => { el.classList.remove('just-ticked', 'just-unticked', 'just-swapped', 'just-resized', 'just-opened', 'just-closed', 'arriving', 'sliding'); });
  ['class', 'style'].forEach(a => copy.querySelectorAll('[' + a + '=""]').forEach(el => el.removeAttribute(a)));
  return copy.innerHTML.replace(/\b(ev|mn)_\d+/g, '$1');   // the id of an event or an activity is the time it was added
});
async function take(steps, seed, still, out){
  const { context, page } = await open({ still, record: true, seed }), seen = [];
  await sleep(500);
  for(const [what, go, quiet] of steps){
    running.getStore().step = what;
    await page.evaluate(() => { window.moved = []; });
    try { await go(page); } catch(e){ fail(e.message.split('\n').slice(0, 3).join(' ')); }
    await sleep(what === 'mark all done' ? 1300 : 650);
    if(!still) await settle(page).catch(() => fail('something never stopped moving, or a copy was left behind'));
    const moved = await page.evaluate(() => Array.from(new Set(window.moved)));
    if(still && moved.length) fail('moves: ' + moved.join(', '));
    if(!still && !quiet && !moved.length) fail('nothing moves');
    seen.push(await pageNow(page));
  }
  const video = page.video();
  await context.close();
  fs.renameSync(await video.path(), path.join(OUT, out));
  return seen;
}
// ---------- weeks on plan ----------
// Six weeks with a day missed in each, and a week that today finishes: the rest of it is off. `quiet` is the day it all stopped.
function weeksSeed({ from = '2026-01-26', quiet = '2026-03-11', off = ['12', '13', '14', '15'], ...more } = {}){
  const compliance = {};
  for(let at = Date.parse(from); at < Date.parse('2026-03-11'); at += 86400000){
    const date = new Date(at).toISOString().slice(0, 10), weekday = new Date(at).getUTCDay(), p = weekday ? 4 : 0, d = weekday && weekday !== 5 && (date < quiet || date === '2026-03-10') ? 4 : 0;
    compliance[date] = { p, d, status: !p ? 'none' : d ? 'complete' : 'missed', op: p, od: d, sp: 0, sd: 0, vp: 0, vd: 0 };
  }
  return { settings2: { ...PLAYER.settings2, plansSince: undefined }, progressionStart: from, compliance, ...Object.fromEntries(off.map(d => ['daystatus2:2026-03-' + d, { level: 0, off: true }])), ...more };
}
const WEEK_DONE = '.week-done', countShown = page => page.textContent('.weeks-number'), celebrated = page => page.evaluate(() => JSON.parse(localStorage.getItem('husky_settings2')).weekCelebrated || null);
check('a week on plan is celebrated once, after the day, until a tap that does nothing else', { seed: weeksSeed() }, async page => {
  is(await countShown(page), '6', 'the count before');
  await finishIt(page); await page.waitForSelector(WEEK_DONE);
  is(await page.textContent(WEEK_DONE + ' .day-end-number'), '7', 'the count on it'); is(await page.textContent('#said').then(t => t.endsWith(' 7 weeks on plan.')), true, 'that a screen reader hears it');
  is(await celebrated(page), '2026-03-09', 'the week that is saved'); await sleep(600);
  await page.touchscreen.tap(...await middle(page, '.tab[data-tab="progress"]')); await page.waitForSelector('.confetti'); await settle(page);
  is(await page.evaluate(async () => (await import('./js/ui/panels.js')).activePanel()), 'day', 'the screen after a tap on a tab it covers'); is(await countShown(page), '7', 'the count after'); is(await page.locator('.week-dots .full').count(), 3, 'the number of days filled in');
  await sleep(400); await page.locator(BOX).last().click(); await settle(page); is(await countShown(page), '7', 'the count once a tick is taken back'); await sleep(400);
  await page.locator(BOX).last().click(); await page.waitForSelector(FINISH); await page.evaluate(() => { window.again = 0; new MutationObserver(() => { if(document.querySelector('.week-done')) window.again++; }).observe(document.querySelector('#app'), { childList: true }); });
  await settle(page); is(await page.evaluate(() => window.again), 0, 'the number of times it comes back');
});
check('a tap on the finish skips to the week, a double tap does not end it, and a key does', { seed: weeksSeed() }, async page => {
  await finishIt(page); await sleep(400); await page.touchscreen.tap(200, 300); await sleep(60); is(await page.locator(FINISH).count(), 0, 'what is left of the finish');
  await page.waitForSelector(WEEK_DONE); await page.touchscreen.tap(200, 300); await sleep(100); is(await page.locator(WEEK_DONE).count(), 1, 'the number of them after a tap too soon to mean it');
  await sleep(500); await page.keyboard.press('Enter'); await settle(page); is(await page.locator('.day-end').count(), 1, 'the number of teal blocks');
});
check('the week never covers a screen opened through the finish, and a held key does not keep it up', { seed: weeksSeed() }, async page => {
  await finishIt(page); await sleep(400); await page.touchscreen.tap(...await middle(page, PLAN)); await sleep(700); is(await page.locator(FINISH).count(), 0, 'the number of screens over Plan'); is(await celebrated(page), null, 'the week that is saved');
  await page.click(TODAY); await settle(page); await sleep(400); await page.locator(BOX).last().click(); await settle(page); await sleep(400); await page.locator(BOX).last().click(); await page.waitForSelector(WEEK_DONE); await sleep(400);
  for(let i = 0; i < 12; i++){ await page.keyboard.down('a'); await sleep(50); } is(await page.locator(WEEK_DONE).count(), 0, 'what is left of it while the key is down'); await page.keyboard.up('a');
});
check('the week goes by itself, and with reduce-motion it is a picture', { seed: weeksSeed(), still: true }, async page => {
  await page.evaluate(() => { window.moved = []; });
  await finishIt(page); await page.waitForSelector(WEEK_DONE); await page.waitForSelector(WEEK_DONE, { state: 'detached', timeout: 6000 });
  is(await page.evaluate(() => window.moved.length), 0, 'what moved'); is(await page.locator('.confetti').count(), 0, 'the confetti');
});
check('a week with work still to come is not celebrated, nor one on a day with pain', { seed: weeksSeed({ off: [] }) }, async page => {
  await finishIt(page); await settle(page); is(await celebrated(page), null, 'the week that is saved'); is(await countShown(page), '6', 'the count');
});
check('pain keeps a week from being celebrated, and it still counts', { seed: weeksSeed({ 'readiness:2026-03-11': { logged: true, feel: 4, freshness: 3, soreWhere: 'leg' } }) }, async page => {
  await allButOne(page); await sleep(400); await page.locator(BOX).last().evaluate(el => el.click()); await settle(page); is(await celebrated(page), null, 'the week that is saved'); is(await countShown(page), '7', 'the count');
});
check('the flame shoots up in Progress and with a new week, and then stands still', { seed: weeksSeed() }, async page => {
  await page.evaluate(() => { window.flares = 0; document.addEventListener('animationstart', e => { if(e.animationName === 'flare') window.flares++; }, true); });
  const flares = () => page.evaluate(() => window.flares);
  await page.click(PROGRESS); await settle(page); await sleep(500); is(await flares(), 1, 'the number of times it shoots up in Progress'); await sleep(900); is(await flares(), 1, 'the number of times after a while');
  await page.click(TODAY); await settle(page); await sleep(300); is(await flares(), 1, 'the number of times once Today is back');
  await finishIt(page); await page.waitForSelector(WEEK_DONE); await sleep(900); is(await flares(), 2, 'the number of times with a new week');
  is(await page.evaluate(() => { const box = s => document.querySelector(s).getBoundingClientRect(), number = box('.week-done .day-end-number > span'), fire = box('.week-done .flames'); return fire.left < number.left && fire.right > number.right && fire.top < number.top && fire.left >= 0 && fire.right <= innerWidth; }), true, 'that it holds the whole number, on the screen');
});
check('the flame of someone who is ill stays as it is, and does not shoot up', { seed: weeksSeed({ 'readiness:2026-03-11': { logged: true, feel: 1, freshness: 4, cause: 'ill' } }) }, async page => {
  await page.evaluate(() => { window.flares = 0; document.addEventListener('animationstart', e => { if(e.animationName === 'flare') window.flares++; }, true); });
  await page.click(PROGRESS); await settle(page); await sleep(500); is(await page.evaluate(() => window.flares), 0, 'the number of times it shoots up'); is(await page.getAttribute('#panel-progress .weeks-number', 'data-fire'), '3', 'its size');
});
const HELD = weeksSeed({ quiet: '2026-03-04' });
check('on hold, the panel asks, an answer brings the count back, and Undo takes it away', { seed: HELD }, async page => {
  is(await page.textContent('.weeks-held'), 'On hold', 'what stands for the count'); is(await page.locator('.weeks-number, .week-dots').count(), 0, 'the number of counts');
  await page.click('[data-weeks-ask]'); await settle(page); is(await page.evaluate(() => document.activeElement.id), 'weeks-question', 'what the keyboard is on'); await sleep(400);
  await page.click('[data-weeks-cancel]'); await settle(page); is(await page.locator('[data-spell-why]').count(), 0, 'the number of answers after Cancel'); await sleep(400);
  await page.click('[data-weeks-ask]'); await settle(page); await sleep(400); await page.click('[data-spell-why="rested"]'); await settle(page); is(await countShown(page), '6', 'the count');
  await page.click(UNDO); await settle(page); is(await page.locator('.weeks-held').count(), 1, 'that it is on hold again');
});
check('on hold, a finished week is not celebrated', { seed: HELD }, async page => { await finishIt(page); await settle(page); is(await celebrated(page), null, 'the week that is saved'); });
check("while Today's card asks, the panel leads to it", { seed: weeksSeed({ quiet: '2026-03-04', compliance: Object.fromEntries(Object.entries(HELD.compliance).filter(([date]) => date !== '2026-03-10')) }) }, async page => {
  is(await page.locator('#away-card').count(), 1, 'the number of cards'); await page.evaluate(() => scrollTo(0, 9999)); await page.click('[data-weeks-ask]'); await settle(page); await sleep(400);
  const top = await page.locator('#away-card').evaluate(el => el.getBoundingClientRect().top); if(top < 0 || top > 700) fail('the card is at ' + Math.round(top));
  await page.click('[data-away-why="rested"]'); await settle(page); is(await countShown(page), '6', 'the count');
});

// ---------- pages, and the phone's Back ----------
const at = page => page.evaluate(async () => (await import('./js/ui/panels.js')).activePanel());
const height = page => page.evaluate(() => Math.round(scrollY));
// How many of the app's own steps are in the browser's history: none, once every page is closed.
const deep = page => page.evaluate(() => ((history.state || {}).pages || []).length);
check('a tap on a tab counts while a page slides in', {}, async page => {
  await page.click('#you-button'); await sleep(80); await press(page, PLAN);
  await settle(page); await sleep(150);
  is(await at(page), 'week', 'the screen'); is(await deep(page), 0, 'the number of pages open');
  await page.click('#you-button'); await settle(page); is(await at(page), 'you', 'the screen');
});
check('Back tapped twice quickly closes two pages, at the height each was left', {}, async page => {
  await page.setViewportSize({ width: 390, height: 480 });
  await page.click('.tab[data-tab="progress"]'); await page.waitForSelector('#progress-history'); await page.evaluate(() => scrollTo(0, 300)); await page.evaluate(() => document.querySelector('#you-button').click()); await settle(page);
  await page.evaluate(() => scrollTo(0, 120)); await page.evaluate(() => document.querySelector('#you-library').click()); await settle(page);
  is(await height(page), 0, 'the top of the new page');
  await page.evaluate(() => { document.querySelector('#back').click(); }); is(await height(page), 120, 'the height of You');
  await sleep(60); await page.evaluate(() => { document.querySelector('#back').click(); });
  await settle(page); await sleep(150);
  is(await at(page), 'progress', 'the screen'); is(await height(page), 300, 'the height of Progress'); is(await deep(page), 0, 'the number of pages open');
});
check('the library opens pillars in place, skips an exercise and brings it back, with the keyboard on its row', {}, async page => {
  const on = () => page.evaluate(() => document.activeElement.id), row = id => page.locator('#library-' + id + ' .main .quiet'), sheets = () => page.locator('.sheet.open').count();
  await page.click('#you-button'); await settle(page); await page.click('#you-library'); await settle(page);
  await page.click('#library-red'); await settle(page); await page.click('#library-orange'); await settle(page);
  is(await page.locator('.opens.open').count(), 2, 'the number of pillars open'); is(await on(), 'library-orange', 'the focus');
  await page.click('#library-o25'); await settle(page); is(await sheets(), 1, 'the number of sheets open');
  await page.goBack(); await settle(page); is(await sheets(), 0, 'the number of sheets after Back'); is(await on(), 'library-o25', 'the focus after Back');
  await page.keyboard.press('Enter'); await settle(page); await page.click('[data-skip]'); await settle(page); await sleep(150);
  is(await row('o25').innerText(), 'You skip this one', 'the row'); is(await on(), 'library-o25', 'the focus after the skip'); is(await page.locator('.opens.open').count(), 2, 'the number of pillars still open');
  await page.click('#library-o25'); await settle(page); await page.click('[data-bring-back]'); await settle(page); await sleep(150);
  is(await row('o25').count(), 0, 'the lines under it once it is back'); is(await sheets(), 0, 'the number of sheets at the end');
  await page.click('#library-o25'); await settle(page); await page.click('#exercise-sheet [data-open-limits]'); await settle(page); is(await page.locator('.sheet.open').evaluateAll(all => all.map(x => x.id).join()), 'limits-sheet', 'what is open');
});
check('the search keeps what is typed, and a change from another device closes an open exercise that it changed', {}, async page => {
  await page.click('#you-button'); await settle(page); await page.click('#you-library'); await settle(page);
  await page.locator('#library-search').pressSequentially('nordic'); is(await page.evaluate(() => document.activeElement.id), 'library-search', 'the focus while typing'); is(await page.locator('#library-list .row').count(), 1, 'the number of rows');
  await page.click('#library-g1'); await settle(page);
  const redraw = change => page.evaluate(async change => { const { settings } = await import('./js/storage/state.js'); if(change) settings.limits = { areas: { hinge: 'skip' }, skipEx: [], note: '', since: '2026-03-11' }; await (await import('./js/ui/panels.js')).rerenderActive(); }, change);
  await redraw(false); await settle(page); is(await page.locator('.sheet.open').count(), 1, 'the number of sheets after a change to something else');
  await redraw(true); await settle(page); is(await page.locator('.sheet.open').count(), 0, 'the number of sheets after its own change'); is(await page.inputValue('#library-search'), 'nordic', 'the search');
});
check('a topic of the guide leads to its setting, and Back, Forward and a reload find it again', {}, async page => {
  const title = () => page.locator('.screen.active h2').first().innerText();
  await page.click('#you-button'); await settle(page); await page.click('#you-guide'); await settle(page); await page.click('#guide-goal'); await settle(page);
  is(await title(), 'Training goal', 'the topic'); is(await at(page), 'guide-goal', 'the screen');
  await page.click('#guide-to-goal'); await settle(page); is(await at(page), 'goal', 'the screen of the setting');
  await page.goBack(); await settle(page); is(await at(page), 'guide-goal', 'the screen after Back'); is(await page.evaluate(() => document.activeElement.id), 'guide-to-goal', 'the focus after Back');
  await page.goBack(); await settle(page); is(await title(), 'How Breakside works', 'the list'); await page.goForward(); await settle(page); is(await title(), 'Training goal', 'the topic after Forward');
  await page.reload(); await page.waitForSelector('#guide-to-goal'); is(await title(), 'Training goal', 'the topic after a reload');
});
check("the phone's Back closes one page at a time, and Forward opens it again", {}, async page => {
  await page.click('#you-button'); await page.click('#you-season'); await settle(page);
  await page.goBack(); await settle(page); is(await at(page), 'you', 'the screen');
  is(await page.evaluate(() => document.activeElement.id), 'you-season', 'what the keyboard is on');
  await page.goForward(); await sleep(150); is(await at(page), 'season', 'the screen after Forward');
  await page.goBack(); await sleep(100); await page.goBack(); await settle(page); is(await at(page), 'day', 'the screen');
});
check("the phone's Back closes a sheet before the page under it", {}, async page => {
  await page.click('#you-button'); await settle(page); await page.click('#you-limits'); await settle(page);
  is(await page.locator('#limits-sheet.open').count(), 1, 'the number of sheets open');
  await page.goBack(); await settle(page); await sleep(150);
  is(await page.locator('#limits-sheet.open').count(), 0, 'the number of sheets open after Back');
  is(await at(page), 'you', 'the screen'); is(await deep(page), 1, 'the number of pages open'); is(await page.evaluate(() => document.activeElement.id), 'you-limits', 'what the keyboard is on');
  await page.click('#you-limits'); await settle(page); await page.click('#limits-sheet [data-area="speed"][data-lv="skip"]'); await page.click('#limits-save'); await settle(page);
  is(await page.textContent('[data-value="limits"]'), '1 set', 'the row after saving');
  await page.goBack(); await settle(page); is(await at(page), 'day', 'the screen after Back again');
});
check('an open page is open again after a reload, and Back still closes it', {}, async page => {
  await page.click('.tab[data-tab="progress"]'); await page.click('#you-button'); await page.click('#you-equipment'); await settle(page);
  await page.reload(); await page.waitForSelector('#panel-you.active [data-equipment]');
  is(await at(page), 'equipment', 'the screen after a reload');
  await page.goBack(); await settle(page); is(await at(page), 'you', 'the screen');
  await page.click('#back'); await settle(page); await sleep(150); is(await at(page), 'progress', 'the screen'); is(await deep(page), 0, 'the number of pages open');
});

// ---------- the pages in You ----------
const mine = async (page, name) => { await page.click('#you-button'); await settle(page); await page.click('#you-' + name); await settle(page); };
check('a goal is asked about first, and Cancel leaves it as it was', {}, async page => {
  await mine(page, 'goal');
  const on = () => page.locator('[data-goal][aria-pressed="true"]').getAttribute('data-goal');
  await page.click('[data-goal="light"]'); await settle(page); await page.click('#question-foot .plain'); await settle(page); is(await on(), 'competitive', 'the goal after Cancel');
  await page.click('[data-goal="light"]'); await settle(page); await page.click('#question-foot .do'); await settle(page); is(await on(), 'light', 'the goal');
  is(await page.evaluate(() => document.activeElement.id), 'goal-light', 'what the keyboard is on'); is(await page.locator('#panel-you .remark').count(), 2, 'the number of notes');
  await page.click('[data-goal="light"]'); is(await page.locator('#question-sheet.open').count(), 0, 'the number of questions after tapping the same goal');
});
check('a season is added, shown along the path and removed', {}, async page => {
  await mine(page, 'season'); is(await page.locator('#season-ahead > .stop').count(), 1, 'the number of phases');
  await page.fill('#season-start', '2026-04-15'); await page.fill('#season-end', '2026-06-07'); await page.click('#season-save'); await settle(page); await page.click('#question-foot .do'); await settle(page); await sleep(400);
  is(await page.locator('#season-ahead b').allTextContents().then(all => all.join()), 'Off-Season,Pre-Season,In-Season,Post-Season,Off-Season', 'the year ahead');
  await page.click('[data-season-remove]'); await settle(page); await page.click('#question-foot .do'); await settle(page); await sleep(400); is(await page.locator('.season:not(.leaving)').count(), 0, 'the number of seasons');
  await page.click('[data-phase="inseason"]'); await settle(page); is(await page.locator('[data-phase][aria-pressed="true"]').textContent(), 'In-Season', 'the phase set by hand');
});
check('a rest day is saved with the tap', {}, async page => {
  await mine(page, 'rest'); await page.click('#rest-Friday'); await settle(page);
  is(await page.locator('[data-rest-day][aria-pressed="true"]').getAttribute('data-rest-day'), 'Friday', 'the rest day');
  await page.click('#back'); await settle(page); is(await page.textContent('[data-value="rest"]'), 'Friday', 'the row');
});
check('the limits say what they change as they are tapped, and a swipe down leaves them', { iphone: true }, async page => {
  await page.click('#you-button'); await settle(page); await page.click('#you-limits'); await settle(page);
  const count = () => page.textContent('#limits-count'), before = await count();
  await page.click('[data-area="speed"][data-lv="skip"]'); is(/left out/.test(await count()) && await count() !== before, true, 'whether the count changed');
  await page.click('#limits-names'); await sleep(500); is(await page.evaluate(() => document.activeElement.matches('#limits-effect summary')), true, 'whether the count leads to the names'); await page.click('[data-area="jumping"][data-lv="easy"]'); is(await page.locator('#limits-effect details[open]').count(), 1, 'whether the names stay open');
  await page.locator('#limits-body').evaluate(el => { el.scrollTop = 0; });
  const top = await page.locator('#limits-sheet > div').evaluate(el => el.getBoundingClientRect().top); await swipe(page, top + 30, top + 230, 300); await settle(page); await sleep(300);
  is(await page.locator('#limits-sheet.open').count(), 0, 'the number of sheets open after a swipe down'); is(await page.textContent('[data-value="limits"]'), 'None', 'the row, with nothing saved'); is(await page.textContent('#toasts').then(t => t.includes('Your limits were not saved.')), true, 'that it says so');
});
check('a backup is one tap from the account page, and comes before deleting', {}, async page => {
  await mine(page, 'sync'); await page.click('#backup-first'); await settle(page); is(await at(page), 'backup', 'the page');
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#export')]); is(/^breakside-backup-/.test(file.suggestedFilename()), true, 'whether it is a backup');
  await settle(page); is(/Last downloaded/.test(await page.textContent('#panel-you')), true, 'whether the page says so');
});

// ---------- the theme ----------
const LIGHT = { _theme: 'light' }, BACK = { dark: 'rgb(11, 15, 16)', light: 'rgb(255, 255, 255)' };
const colors = page => page.evaluate(() => [getComputedStyle(document.body).backgroundColor, document.querySelector('meta[name="theme-color"]').content].join()), IN = { dark: BACK.dark + ',#0B0F10', light: BACK.light + ',#FFFFFF' };
const logos = page => page.evaluate(() => Array.from(document.images).filter(x => x.getBoundingClientRect().height).map(x => x.currentSrc.split('/').pop()).join());
check('a theme shows with the tap, which the page answers, and stays after a reload', {}, async page => {
  await page.emulateMedia({ colorScheme: 'dark' }); await mine(page, 'theme'); is(await colors(page), IN.dark, 'the colors at first');
  const veils = () => page.evaluate(() => new Promise(done => { const at = document.querySelectorAll('.veil').length; requestAnimationFrame(() => done(at)); }));
  await page.click('#theme-dark'); is(await veils(), 0, 'the number of veils for the same theme again');
  await page.click('#theme-auto'); is(await veils(), 0, 'the number of veils when the phone is dark too'); is(await colors(page), IN.dark, 'the colors on a dark phone');
  // The next tap comes while the page is still changing.
  const light = await middle(page, '#theme-light'), dark = await middle(page, '#theme-dark');
  await page.touchscreen.tap(...light); is(await veils(), 1, 'the number of veils'); is(await colors(page), IN.light, 'the colors');
  await page.touchscreen.tap(...dark); is(await colors(page), IN.dark, 'the colors after a quick second tap');
  await settle(page); is(await page.locator('.veil').count(), 0, 'the number of veils left behind');
  await page.focus('#theme-light'); await page.keyboard.press('Enter'); await settle(page); is(await page.evaluate(() => document.activeElement.id), 'theme-light', 'what the keyboard is on');
  await page.click('#back'); await settle(page); is(await page.textContent('[data-value="theme"]'), 'Light', 'the row');
  await page.click('#back'); await settle(page); is(await logos(page), 'mark-on-light.svg', 'the logo in the header');
  await page.reload(); await page.waitForSelector('#loading', { state: 'detached' }); is(await colors(page), IN.light, 'the colors after a reload');
});
check('the same theme as the phone follows it while the app is open', {}, async page => {
  const turn = async colorScheme => { await page.emulateMedia({ colorScheme }); await sleep(100); };
  await turn('dark'); await turn('light'); is(await colors(page), IN.dark, 'the colors, with nothing picked, on a light phone');
  await mine(page, 'theme'); await page.click('#theme-auto'); is(await colors(page), IN.light, 'the colors on a light phone');
  await settle(page); await turn('dark'); is(await colors(page), IN.dark, 'the colors once the phone turns dark'); is(await page.locator('.veil').count(), 0, 'the number of veils when nobody tapped');
});
check('the loading screen is light before the app runs, and its mark lands on the light one', { held: true, seed: { ...PLAYER, ...LIGHT } }, async page => {
  is(await colors(page), IN.light, 'the colors'); await page.waitForFunction(() => Array.from(document.images).filter(x => x.getBoundingClientRect().height).every(x => x.complete));
  is((await logos(page)).split(',').slice(0, 2).join(), 'mark-on-light.svg,wordmark-on-light.svg', 'its logos');
  await settle(page); const following = followMark(page); await sleep(50); page.release();
  const { seen, home, shown } = await following; is(isNear(seen[0], seen.at(-1), 20), false, 'that it stays where it was');
  if(!isNear(seen.at(-1), home, 6)) fail('it ended at ' + seen.at(-1).map(Math.round) + ', and the page\'s own is at ' + home.map(Math.round)); is(shown, 'visible', 'the page\'s own mark');
});
check('the privacy page has the app\'s theme, each time, and comes back to it', { seed: { ...PLAYER, ...LIGHT } }, async page => {
  for(const go of ['the first time', 'the second time']){
    await page.click('#you-button'); await settle(page); await page.click('#you-privacy'); await page.waitForSelector('.back');
    is(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), BACK.light, 'its background ' + go); is(await logos(page), 'logo-on-light.svg', 'its logo');
    await page.click('.back >> nth=0'); await page.waitForSelector('#panel-you.active'); await page.waitForSelector('#loading', { state: 'detached' }); await page.click('#back'); await settle(page);
  }
});
check('with reduce-motion a theme changes at once', { still: true }, async page => {
  await mine(page, 'theme'); await page.evaluate(() => { window.moved = []; }); await page.click('#theme-light');
  is(await colors(page), IN.light, 'the colors'); is(await page.locator('.veil').count(), 0, 'the number of veils'); is(await page.evaluate(() => window.moved.length), 0, 'the number of things that moved');
});

// ---------- setup ----------
const asked = page => page.evaluate(() => { const on = document.querySelector('#panel-setup.active #setup-title'); return on ? on.textContent : null; });
const AGE = 'Are you 18 or older?', NAME = 'What should we call you?', GOAL = 'How much do you want to train?', KIT = 'What can you train with?';
check('setup: Back goes one question back, a reload stays, and no tab shows', { seed: NEW }, async page => {
  await page.click('#setup-start-now'); await settle(page); await page.click('#setup-adult'); await settle(page); await page.fill('#setup-name', 'Sam'); await page.keyboard.press('Enter'); await settle(page); is(await asked(page), GOAL, 'the question');
  await page.reload(); await page.waitForSelector('#goal-light'); is(await asked(page), GOAL, 'the question after a reload'); is(await page.locator('.tabs').isVisible(), false, 'whether the tabs show');
  await page.goBack(); await settle(page); is(await asked(page), NAME, 'the question after Back'); is(await page.inputValue('#setup-name'), 'Sam', 'the name in the box');
  await page.click('#setup-back'); await settle(page); await sleep(150); is(await asked(page), AGE, 'the question before that'); is(await page.locator('#setup-adult[aria-pressed="true"]').count(), 1, 'whether its answer shows');
  await page.goForward(); await settle(page); await sleep(150); is(await asked(page), NAME, 'the question after Forward');
});
check('setup: a fast double tap answers one question, and another tap while it moves the next', { seed: NEW }, async page => {
  await page.click('#setup-start-now'); await settle(page); await twice(page, '#setup-adult'); await settle(page); await sleep(150); is(await asked(page), NAME, 'the question after a double tap');
  await page.click('#setup-next'); await sleep(500); await page.click('#goal-light'); await settle(page); await sleep(150); is(await asked(page), KIT, 'the question');
});
check('setup: where the training is saved, by keyboard and with a double tap', { seed: NEW }, async page => {
  await twice(page, '#setup-sign-in'); await settle(page); is(await asked(page), 'Train for ultimate, planned around your games.', 'the screen after an account that can\'t be made here');
  is(await page.locator('.toast').first().textContent().then(t => /not available at this address/.test(t)), true, 'that it says why'); await page.focus('#setup-sign-in');
  await page.evaluate(async () => { const { Sync } = await import('./js/storage/sync.js'), { paintSetupAccount } = await import('./js/ui/setup.js'); Sync.linking = true; paintSetupAccount(); });
  is(await page.evaluate(() => document.activeElement.id), 'setup-start-now', 'what the keyboard is on when the button has gone'); is(await page.locator('#setup-start-now').textContent(), 'Get started', 'the button');
  await page.keyboard.press('Enter'); await settle(page); is(await asked(page), AGE, 'the question');
});
check('the notice in You says that it is connecting, and keeps the keyboard\'s place as it goes', { seed: PLAYER }, async page => {
  await page.click('#you-button'); await settle(page); await sleep(300); await page.focus('#only-here-sign-in');
  await page.evaluate(async () => { const { Sync } = await import('./js/storage/sync.js'), { metaSet } = await import('./js/storage/local.js'), { paintSyncState } = await import('./js/ui/sync-card.js'); window.step = (state, uid) => { Object.assign(Sync, state); metaSet('linkedUid', uid); paintSyncState(); }; window.step({ available: true, user: {}, linking: true }, null); });
  await settle(page); is(/Checking your account/.test(await page.textContent('#only-here')), true, 'that it says what it is doing'); is(await page.evaluate(() => document.activeElement.id), 'you-title', 'what the keyboard is on');
  await page.evaluate(() => window.step({ linking: false, loaded: 'server' }, 'a')); await settle(page); is(await page.locator('.only-here').count(), 0, 'the number of notices'); is(await page.evaluate(() => document.querySelector('#only-here').getBoundingClientRect().height), 0, 'the room it leaves');
});
check('setup: No stops for good, and only Back asks again', { seed: NEW }, async page => {
  await page.click('#setup-start-now'); await settle(page); await page.click('#setup-under'); await settle(page); is(await asked(page), 'Breakside is for adults', 'the page'); is(await page.locator('#setup-step .button').count(), 0, 'the number of ways on');
  await page.reload(); await page.waitForSelector('#setup-mistake'); await page.goBack(); await settle(page); is(await asked(page), AGE, 'the question after Back'); is(await page.evaluate(() => 'adult' in JSON.parse(localStorage.getItem('husky_settings2') || '{}')), false, 'whether anything was saved');
});
check('setup: after the last question Back leaves, and never returns to it', { seed: NEW, now: '2026-03-11T17:10:00-04:00' }, async page => {
  for(const b of ['#setup-start-now', '#setup-adult', '#setup-next', '#setup-goal-skip', '#equipment-gym', '#setup-next', '#setup-no-season', '#watch-none']){ await page.click(b); await settle(page); await sleep(400); }
  is(await asked(page), 'Your week is set', 'the title without a name'); await page.click('#setup-done'); await settle(page); await sleep(150); is(await asked(page), null, 'the question'); is(await page.locator('.tabs').isVisible(), true, 'whether the tabs show');
  await page.goForward().catch(() => {}); await sleep(200); is(await asked(page), null, 'the question after Forward'); await page.reload(); await page.waitForSelector('.day-title'); is(await asked(page), null, 'the question after a reload');
});
check('setup: what is typed stays while an account answers, and a wrong season is not taken', { seed: NEW }, async page => {
  for(const b of ['#setup-start-now', '#setup-adult']){ await page.click(b); await settle(page); await sleep(400); }
  await page.fill('#setup-name', 'Sa'); await page.evaluate(async () => { await (await import('./js/storage/host.js')).host.reloadAll(); }); is(await page.inputValue('#setup-name'), 'Sa', 'the name in the box');
  for(const b of ['#setup-next', '#goal-light', '#equipment-none', '#setup-next']){ await page.click(b); await settle(page); await sleep(400); }
  await page.fill('#setup-start', '2026-05-24'); await page.fill('#setup-end', '2026-03-28'); await page.click('#setup-next'); await settle(page); is(await asked(page), 'When is your season?', 'the question'); is(await page.inputValue('#setup-start'), '2026-05-24', 'the first day');
});
check('setup: a backup restored on Welcome brings the training back, and asks only what is missing', { seed: NEW }, async page => {
  const keys = { 'check:2026-03-09': '["x"]', settings2: JSON.stringify({ tier: 'foundation', foundationStart: '2026-01-05', adult: true, name: 'Sam' }), progressionStart: '2026-01-05' };
  await page.setInputFiles('#setup-file', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'husky-pipeline', version: 1, keys })) });
  await page.click('#question-foot .do'); await settle(page); await page.waitForSelector('.setup-note'); is(await asked(page), GOAL, 'the question'); is(await page.textContent('.path-count'), '1 of 5', 'how many there are');
  await page.click('#goal-competitive'); await settle(page); await sleep(400); is(await asked(page), KIT, 'the question after their own goal');
});
check('the name in You shows in its row and in the circle, and emptying it takes it away', {}, async page => {
  await mine(page, 'name'); await page.fill('#you-name', '  Sam  '); await page.click('#name-save'); await settle(page); is(await page.textContent('#you-button').then(t => t.trim()[0]), 'S', 'the circle');
  await page.click('#back'); await settle(page); is(await page.textContent('[data-value="name"]'), 'Sam', 'the row'); await page.click('#you-name'); await settle(page); await page.fill('#you-name', ''); await page.click('#name-save'); await settle(page);
  await page.click('#back'); await settle(page); is(await page.textContent('[data-value="name"]'), 'Not set', 'the row without it');
});

// ---------- the loading screen ----------
// Where its mark is in every frame until it has gone, and then where the page's own is.
const followMark = page => page.evaluate(() => new Promise(done => {
  const at = el => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.height]; }, seen = [];
  const look = () => {
    const mark = Array.from(document.querySelectorAll('.loading-mark')).find(x => x.getBoundingClientRect().height), home = Array.from(document.querySelectorAll('.logo img, .setup-open img')).find(x => x.getBoundingClientRect().height);
    if(mark){ seen.push(at(mark)); requestAnimationFrame(look); } else done({ seen, home: home && at(home), shown: !home || getComputedStyle(home).visibility });
  };
  look();
}));
const isNear = (a, b, by) => a.every((n, i) => Math.abs(n - b[i]) <= by);
for(const [where, seed] of [['in the header', PLAYER], ['on setup\'s Welcome', NEW]]) check('the loading screen\'s mark lands on the one ' + where, { held: true, seed }, async page => {
  await settle(page);
  is(await page.evaluate(() => document.elementFromPoint(200, 800).closest('#loading') !== null), true, 'that it covers the page');
  const following = followMark(page);
  await sleep(50);
  page.release();
  const { seen, home, shown } = await following, last = seen.at(-1);
  is(isNear(seen[0], last, 20), false, 'that it stays where it was');
  if(!isNear(last, home, 6)) fail('it ended at ' + last.map(Math.round) + ', and the page\'s own is at ' + home.map(Math.round));
  is(shown, 'visible', 'the page\'s own mark');
});
check('a tap counts while the loading screen goes', { held: true }, async page => {
  const spot = await middle(page, PLAN);
  // It is there for a quarter of a second, which looking from outside can miss.
  const goes = page.evaluate(() => new Promise(done => new MutationObserver(() => done()).observe(document.getElementById('loading'), { attributes: true })));
  page.release();
  await goes;
  await page.touchscreen.tap(...spot);
  await page.waitForSelector('#panel-plan.active');
  await settle(page);
  is(await page.locator('#loading').count(), 0, 'the number of loading screens');
});
check('with reduce-motion the loading screen is there and then gone', { held: true, still: true }, async page => {
  is(await page.locator('.loading-mark.on-dark').isVisible(), true, 'that it shows');
  page.release();
  await page.waitForSelector('#loading', { state: 'detached' });
  is(await page.locator('.day-title').isVisible(), true, 'that Today is there');
  is(await page.evaluate(() => window.moved.length), 0, 'the number of things that moved');
});
check('after a reload it goes from a page that was open, and from a long way down', {}, async page => {
  await page.click('#you-button'); await settle(page);
  await page.reload();
  await page.waitForSelector('#loading', { state: 'detached' });
  is(await page.locator('#panel-you.active').count(), 1, 'the number of open pages');
  await page.click('#back'); await settle(page);
  is(await page.locator('.logo .on-dark img').evaluate(el => getComputedStyle(el).visibility), 'visible', 'the mark in the header');
});
check('the welcome line answers the check-in, and a tick leaves it where it is', {}, async page => {
  const words = () => page.locator('.welcome').textContent();
  const before = await words();
  await page.click(CHECK_IN); await settle(page); await page.click(ANSWER('feel', 5)); await sleep(300); await page.click(ANSWER('freshness', 5)); await settle(page);
  await page.waitForFunction(was => document.querySelector('.welcome').textContent !== was, before);
  is(/Fresh legs/.test(await words()), true, 'that it says so');
  await settle(page);
  const fresh = await words();
  await page.locator(BOX).first().evaluate(el => el.click()); await settle(page);
  is(await words(), fresh, 'the line after a tick');
});

// ---------- the iPhone's switch ----------
check('one tap on the switch is one tick', { iphone: true }, async page => {
  await center(page, BOX);
  await press(page, BOX);
  await settle(page);
  is(await ticks(page), 1, 'the number of ticks');
  await press(page, BOX); await settle(page);
  is(await ticks(page), 0, 'the number of ticks after a second tap');
});
check('a swipe that starts on the switch ticks nothing', { iphone: true }, async page => {
  await center(page, BOX);
  // Safari sends a tap at the end of a swipe it has claimed. Chromium doesn't, so this does.
  await page.locator(BOX + ' .tap-switch').first().evaluate(el => {
    const touch = y => [new Touch({ identifier: 1, target: el, clientX: 40, clientY: y })], send = (type, y) => el.dispatchEvent(new TouchEvent(type, { bubbles: true, touches: type === 'touchend' ? [] : touch(y), changedTouches: touch(y) }));
    send('touchstart', 300); send('touchmove', 340); send('touchend', 340); el.click();
  });
  await sleep(200);
  is(await ticks(page), 0, 'the number of ticks');
});
check('neither the keyboard nor a screen reader finds the switch', { iphone: true }, async page => {
  const found = await page.evaluate(() => Array.from(document.querySelectorAll('.tap-switch')).filter(el => el.tabIndex >= 0 || el.getAttribute('aria-hidden') !== 'true').length);
  is(found, 0, 'the number that can be found');
  is(await page.locator('.tap-switch').count() > 5, true, 'that there are switches');
});

// ---------- run them ----------
// Words after -- run only the checks with one of them in their name, and record nothing.
const only = process.argv.slice(2), some = only.length ? jobs.filter(job => only.some(word => job.name.includes(word))) : jobs;
// The recordings go first and by themselves, so that nothing slows them down.
fs.mkdirSync(OUT, { recursive: true });
const both = [['with motion', false, ''], ['with reduce-motion on', true, '-reduced']];
for(const [steps, seed, out] of only.length ? [] : [[tour, PLAYER, 'motion'], [setupTour, NEW, 'motion-setup']]){
  const [moving, still] = await Promise.all(both.map(([name, isStill, end]) => running.run({ name }, () => take(steps, seed, isStill, out + end + '.webm'))));
  steps.forEach(([what], i) => {
    if(moving[i] === still[i]) return;
    let at = 0;
    while(moving[i][at] === still[i][at]) at++;
    running.run({ name: 'the page differs with reduce-motion on', step: what }, () => fail(moving[i].slice(Math.max(0, at - 60), at + 80) + '  |  ' + still[i].slice(Math.max(0, at - 60), at + 80)));
  });
}
if(!bad && !only.length) console.log('✔ every step moves, stops, and ends on the page a reduce-motion player sees');
await Promise.all(Array.from({ length: 3 }, async () => { for(let job; (job = some.shift());) await job.go(); }));

await browser.close();
server.close();
console.log(bad ? '\n' + bad + ' problem' + (bad === 1 ? '' : 's') : '\nEverything passed.' + (only.length ? '' : ' The recordings are screens/motion*.webm'));
process.exitCode = bad ? 1 : 0;
