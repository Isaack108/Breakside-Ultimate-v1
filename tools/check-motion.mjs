// Taps through the app while things move, in a phone-sized browser, and fails if a tap is lost,
// if anything still moves with reduce-motion on, or if the page isn't the same once it is still.
// It also records both, for sign-offs: screens/motion.webm and screens/motion-reduced.webm.
// Needs npm install, and once on a new computer: npx playwright install chromium
//
//   npm run check:motion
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

const PLAYER = { settings2: { tier: 'foundation', foundationStart: '2026-01-05', goal: 'competitive', plansSince: '2026-03-01' } };
const browser = await chromium.launch();
async function open({ still = false, record = false, iphone = false } = {}){
  const size = { width: 390, height: 844 };
  const context = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, reducedMotion: still ? 'reduce' : 'no-preference', timezoneId: 'America/New_York', locale: 'en-US',
    ...(record ? { recordVideo: { dir: OUT, size } } : {}) });
  context.setDefaultTimeout(8000);
  const page = await context.newPage();
  page.on('pageerror', e => fail('error in the page: ' + e.message));
  await page.clock.install({ time: new Date('2026-03-11T17:10:00-04:00') });
  await page.addInitScript(({ seed, iphone }) => {
    if(!localStorage.length) Object.entries(seed).forEach(([k, v]) => localStorage.setItem('husky_' + k, JSON.stringify(v)));
    if(iphone) Object.defineProperty(HTMLInputElement.prototype, 'switch', { value: false, configurable: true });
    // Everything that starts, even if it is over before anyone looks.
    window.moved = [];
    const start = Element.prototype.animate;
    Element.prototype.animate = function(...a){ window.moved.push('a script'); return start.apply(this, a); };
    ['animationstart', 'transitionrun'].forEach(type => document.addEventListener(type, e => { if(e.target.getAnimations().some(a => a.effect.getComputedTiming().endTime > 0)) window.moved.push(e.animationName || e.propertyName); }, true));
  }, { seed: PLAYER, iphone });
  await page.goto(SITE + 'breakside.html');
  await page.waitForSelector('.hp-dv-title');
  return { context, page };
}

// Several run at once, so each knows its own name.
const running = new AsyncLocalStorage();
let bad = 0;
const fail = what => { const at = running.getStore() || { name: 'the pages' }; at.failed = true; bad++; console.log('✖ ' + at.name + (at.step ? ', ' + at.step : '') + ': ' + what); };
const is = (now, want, what) => { if(now !== want) fail(what + ' is ' + now + ', not ' + want); };
const jobs = [], check = (name, options, run) => jobs.push(() => running.run({ name }, async () => {
  const { context, page } = await open(options);
  try { await run(page); } catch(e){ fail(e.message.split('\n')[0]); }
  await context.close();
  if(!running.getStore().failed) console.log('✔ ' + name);
}));
const ticks = page => page.locator('#hp-dv-rows .hp-checkbox.checked').count();
const middle = (page, selector, n = 0) => page.locator(selector).nth(n).evaluate(el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
const press = async (page, selector, n) => page.touchscreen.tap(...await middle(page, selector, n));
const center = (page, selector) => page.locator(selector).first().evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
const settle = page => page.waitForFunction(() => !document.getAnimations().length && !document.querySelector('.leaving, .growing, .next-ring'));
const sleep = ms => new Promise(done => setTimeout(done, ms));
const TODAY = '.tab[data-tab="day"]', PLAN = '.tab[data-tab="plan"]';
const BOX = '#hp-dv-rows [data-role="check"]';
// Finishes the day but for its last exercise.
const allButOne = async page => { const n = await page.locator(BOX).count(); for(let i = 0; i < n - 1; i++) await page.locator(BOX).nth(i).evaluate(el => el.click()).then(() => page.waitForFunction(want => document.querySelectorAll('#hp-dv-rows .hp-checkbox.checked').length === want, i + 1)); await settle(page); };

// ---------- taps while things move ----------
check('two quick ticks both count', {}, async page => {
  await center(page, BOX);
  const a = await middle(page, BOX, 0), b = await middle(page, BOX, 1);
  await page.touchscreen.tap(...a); await sleep(60); await page.touchscreen.tap(...b);
  await settle(page);
  is(await ticks(page), 2, 'the number of ticks');
});
check('Next tapped three times quickly goes three days on', {}, async page => {
  for(let i = 0; i < 3; i++){ await press(page, '#hp-dv-next'); await sleep(70); }
  await settle(page);
  is(await page.inputValue('#hp-dv-pick'), '2026-03-14', 'the day');
});
check('a tap on the new page counts while it slides in', {}, async page => {
  await page.click(PLAN); await settle(page);
  await page.evaluate(() => scrollTo(0, 0));
  await press(page, '#hp-week-next'); await sleep(150);
  await press(page, '#hp-setup-head');
  await settle(page);
  is(await page.locator('#hp-setup-body').isVisible(), true, 'that the setup opened');
});
check('a tap counts while a how-to closes', {}, async page => {
  await page.locator('[data-role="info"]').first().evaluate(el => el.click()); await settle(page);
  await center(page, '[data-role="info"]');
  await press(page, '[data-role="info"]'); await sleep(80);
  await press(page, BOX, 1);
  await settle(page);
  is(await ticks(page), 1, 'the number of ticks');
  is(await page.locator('.hp-swap-panel').first().isVisible(), false, 'that the how-to is open');
});
check('a tap counts while a sheet drops away', {}, async page => {
  await page.locator('[data-role="day-state"]').first().click(); await settle(page);
  const next = await middle(page, '#hp-dv-next');
  await page.keyboard.press('Escape'); await sleep(40);
  await page.touchscreen.tap(...next);
  await settle(page);
  is(await page.inputValue('#hp-dv-pick'), '2026-03-12', 'the day');
});
check('the flight ends within a second', {}, async page => {
  await allButOne(page);
  const last = page.locator(BOX).last();
  await last.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const started = Date.now();
  await last.click();
  await page.waitForSelector('.day-end.flying');
  await settle(page);
  if(Date.now() - started > 1300) fail('it took ' + (Date.now() - started) + ' ms');
  is(await page.textContent('#hp-said'), 'All 7 done.', 'what a screen reader hears');
});
check('a tap ends the flight and still counts', {}, async page => {
  await allButOne(page);
  const n = await page.locator(BOX).count();
  await page.locator(BOX).last().evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.locator(BOX).last().click();
  await page.waitForSelector('.day-end.flying');
  await sleep(120);
  await press(page, BOX, n - 1);
  await settle(page);
  is(await ticks(page), n - 1, 'the number of ticks after unticking the last one');
  is(await page.locator('#hp-dv-rows .day-end').count(), 0, 'the number of teal blocks');
});
check('finishing the day from the week flies too', {}, async page => {
  await allButOne(page);
  await page.click(PLAN); await settle(page);
  await page.locator('.hp-day.today [data-role="check"]').last().click();
  await page.waitForSelector('#hp-days .day-end.flying');
  is(await page.textContent('#hp-said'), 'All 7 done.', 'what a screen reader hears');
});
check('Edit brings the check-in to the top', {}, async page => {
  await page.click('#hp-dv-feel [data-q="feel"][data-v="4"]'); await page.click('#hp-dv-feel [data-q="freshness"][data-v="4"]');
  await page.click('#hp-dv-save'); await page.waitForSelector('#hp-dv-edit'); await settle(page);
  await page.click('#hp-dv-edit'); await sleep(1200);
  const top = await page.locator('#hp-dv-feel').evaluate(el => el.getBoundingClientRect().top);
  if(top > 60 || top < -5) fail('it stops ' + Math.round(top) + ' px down');
});
check('an answer about pain counts before it is saved', {}, async page => {
  await page.click('#hp-dv-feel [data-q="feel"][data-v="1"]'); await page.click('#hp-dv-feel [data-q="freshness"][data-v="5"]');
  await page.click('#hp-dv-feel [data-q="cause"][data-v="pain"]');
  await page.click('#hp-dv-all'); await page.waitForSelector('.day-end-plain');
  is(await page.locator('.day-end').count(), 0, 'the number of teal blocks');
});
check('the disc does not fly when a finished day is opened again', {}, async page => {
  await page.locator('#hp-dv-all').evaluate(el => el.click());
  await page.waitForSelector('.day-end'); await settle(page);
  await page.click(PLAN); await page.click(TODAY);
  is(await page.locator('#hp-dv-rows .day-end').count(), 1, 'the number of teal blocks');
  is(await page.locator('.flying').count(), 0, 'the number of flights');
});

// ---------- the same page, moving or not ----------
// What a player does in a few minutes. Recorded, so each step waits to be seen.
const tour = [
  ['tick', page => page.locator(BOX).nth(0).click()], ['tick again', page => page.locator(BOX).nth(1).click()],
  ['open a how-to', page => page.locator('[data-role="info"]').nth(2).click()], ['close it', page => page.locator('[data-role="info"]').nth(2).click()],
  ['log a set', page => page.locator('.hp-log-btn').first().click()], ['close it', page => page.locator('.hp-log-btn').first().click()],
  ['mark all done', page => page.locator('#hp-dv-all').click()],
  ['next day', page => page.locator('#hp-dv-next').click()], ['back to today', page => page.locator('#hp-dv-prev').click()],
  ['open a sheet', page => page.locator('[data-role="day-state"]').first().click()], ['close it', page => page.keyboard.press('Escape')],
  // Nothing new shows until both are answered.
  ['answer the check-in', async page => { await page.locator('#hp-dv-feel [data-q="feel"][data-v="2"]').click(); await page.locator('#hp-dv-feel [data-q="freshness"][data-v="3"]').click(); }],
  ['week', page => page.click(PLAN)], ['close today', page => page.locator('.hp-day.today .hp-day-head').click({ position: { x: 20, y: 20 } })],
  ['month', page => page.click('[data-plan="month"]')], ['next month', page => page.locator('#hp-cal-next').click()],
  ['progress', page => page.click('.tab[data-tab="progress"]')], ['you', page => page.click('#you-button')], ['a page in you', page => page.click('#you-goal')], ['back', page => page.click('#back')],
  ['exercises', page => page.click('#you-library')], ['a how-to there', page => page.locator('.hp-bank-ex').first().click()], ['back twice', async page => { await page.click('#back'); await sleep(60); await page.click('#back'); }]
];
// Classes that only say what has just moved, and leftovers, don't count.
const pageNow = page => page.evaluate(() => {
  const copy = document.querySelector('#husky-root').cloneNode(true);
  copy.querySelectorAll('.hp-toasts').forEach(el => el.remove());
  copy.querySelectorAll('[style]').forEach(el => el.setAttribute('style', el.getAttribute('style').replace(/[\s;]/g, '')));
  copy.querySelectorAll('[class]').forEach(el => { el.classList.remove('just-ticked', 'just-unticked', 'just-swapped', 'just-opened', 'just-closed', 'arriving', 'flying', 'sliding'); });
  ['class', 'style'].forEach(a => copy.querySelectorAll('[' + a + '=""]').forEach(el => el.removeAttribute(a)));
  return copy.innerHTML;
});
async function take(name, still, out){
  const { context, page } = await open({ still, record: true }), seen = [];
  await sleep(500);
  for(const [what, go] of tour){
    running.getStore().step = what;
    await page.evaluate(() => { window.moved = []; });
    try { await go(page); } catch(e){ fail(e.message.split('\n')[0]); }
    await sleep(what === 'mark all done' ? 1300 : 650);
    if(!still) await settle(page).catch(() => fail('something never stopped moving, or a copy was left behind'));
    const moved = await page.evaluate(() => Array.from(new Set(window.moved)));
    if(still && moved.length) fail('moves: ' + moved.join(', '));
    if(!still && !moved.length) fail('nothing moves');
    seen.push(await pageNow(page));
  }
  const video = page.video();
  await context.close();
  fs.renameSync(await video.path(), path.join(OUT, out));
  return seen;
}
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
  await page.click('.tab[data-tab="progress"]'); await page.evaluate(() => scrollTo(0, 300)); await page.evaluate(() => document.querySelector('#you-button').click()); await settle(page);
  await page.evaluate(() => scrollTo(0, 120)); await page.evaluate(() => document.querySelector('#you-library').click()); await settle(page);
  is(await height(page), 0, 'the top of the new page');
  await page.evaluate(() => { document.querySelector('#back').click(); }); is(await height(page), 120, 'the height of You');
  await sleep(60); await page.evaluate(() => { document.querySelector('#back').click(); });
  await settle(page); await sleep(150);
  is(await at(page), 'progress', 'the screen'); is(await height(page), 300, 'the height of Progress'); is(await deep(page), 0, 'the number of pages open');
});
check("the phone's Back closes one page at a time, and Forward opens it again", {}, async page => {
  await page.click('#you-button'); await page.click('#you-season'); await settle(page);
  await page.goBack(); await settle(page); is(await at(page), 'you', 'the screen');
  is(await page.evaluate(() => document.activeElement.id), 'you-season', 'what the keyboard is on');
  await page.goForward(); await sleep(150); is(await at(page), 'season', 'the screen after Forward');
  await page.goBack(); await sleep(100); await page.goBack(); await settle(page); is(await at(page), 'day', 'the screen');
});
check("the phone's Back closes a sheet before the page under it", {}, async page => {
  await page.click('#you-button'); await page.click('#you-limits'); await settle(page);
  await page.click('#panel-you [data-open-limits]'); await settle(page);
  is(await page.locator('#hp-limits-modal.open').count(), 1, 'the number of sheets open');
  await page.goBack(); await settle(page); await sleep(150);
  is(await page.locator('#hp-limits-modal.open').count(), 0, 'the number of sheets open after Back');
  is(await at(page), 'limits', 'the screen'); is(await deep(page), 2, 'the number of pages open');
  await page.goBack(); await settle(page); is(await at(page), 'you', 'the screen after Back again');
});
check('an open page is open again after a reload, and Back still closes it', {}, async page => {
  await page.click('.tab[data-tab="progress"]'); await page.click('#you-button'); await page.click('#you-equipment'); await settle(page);
  await page.reload(); await page.waitForSelector('#hp-equipment, #panel-you.active .hp-ref-card');
  is(await at(page), 'equipment', 'the screen after a reload');
  await page.goBack(); await settle(page); is(await at(page), 'you', 'the screen');
  await page.click('#back'); await settle(page); await sleep(150); is(await at(page), 'progress', 'the screen'); is(await deep(page), 0, 'the number of pages open');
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
// The recordings go first and by themselves, so that nothing slows them down.
fs.mkdirSync(OUT, { recursive: true });
const both = [['with motion', false, 'motion.webm'], ['with reduce-motion on', true, 'motion-reduced.webm']];
const [moving, still] = await Promise.all(both.map(([name, ...rest]) => running.run({ name }, () => take(name, ...rest))));
tour.forEach(([what], i) => {
  if(moving[i] === still[i]) return;
  let at = 0;
  while(moving[i][at] === still[i][at]) at++;
  running.run({ name: 'the page differs with reduce-motion on', step: what }, () => fail(moving[i].slice(Math.max(0, at - 60), at + 80) + '  |  ' + still[i].slice(Math.max(0, at - 60), at + 80)));
});
if(!bad) console.log('✔ every step moves, stops, and ends on the page a reduce-motion player sees');
await Promise.all(Array.from({ length: 3 }, async () => { for(let job; (job = jobs.shift());) await job(); }));

await browser.close();
server.close();
console.log(bad ? '\n' + bad + ' problem' + (bad === 1 ? '' : 's') : '\nEverything passed. The recordings are screens/motion.webm and screens/motion-reduced.webm');
process.exitCode = bad ? 1 : 0;
