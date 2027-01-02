'use strict';
// The loading screen in breakside.html. It has to be there before any script, and never to stay: no wait of its own, and
// no way of failing to start that leaves it up. "npm run check:screens" and "check:motion" look at it in a browser.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { openApp } = require('./load-app.js');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const page = read('breakside.html'), body = page.slice(page.indexOf('<body>'));
const screen = body.slice(body.indexOf('<div id="loading">'), body.indexOf('<!-- Every file in js/'));
const app = read('js/app.js');

test('it is the first thing in the page, and needs only files that are published', () => {
  assert.match(screen, /^<div id="loading">/);
  assert.doesNotMatch(body.slice(0, body.indexOf('<div id="loading">')), /<(?:img|script|header|main)/);
  const files = Array.from(screen.matchAll(/src="([^"]+)"/g), m => m[1]);
  assert.deepEqual(files, ['brand/mark.svg', 'brand/mark-on-light.svg', 'brand/wordmark.svg', 'brand/wordmark-on-light.svg']);
  for(const file of files){
    assert.ok(read('sw.js').includes("'" + file + "'"), file);
    // Both themes' logos, ahead of the hundred files that can wait behind them
    assert.match(screen.match(new RegExp('<img[^>]*src="' + file + '"'))[0], /fetchpriority="high"/, file);
    const early = '<link rel="preload" as="image" href="' + file + '" fetchpriority="high">';
    assert.ok(page.includes(early) && page.indexOf(early) < page.indexOf('rel="modulepreload"'), file);
  }
  assert.doesNotMatch(screen, /<script|style=|data-icon/);
});

test('a screen reader hears that it loads, and nothing of the pictures', () => {
  assert.deepEqual(Array.from(screen.matchAll(/alt="([^"]*)"/g), m => m[1]), ['', '', '', '']);
  assert.match(screen, /class="loading-back" aria-hidden="true"/);
  assert.match(screen, /<p class="sr-only" id="loading-words" role="status">Loading Breakside<\/p>/);
});

// ---------- it goes ----------
test('it goes as soon as the first screen is drawn, before sync is even started', () => {
  const init = app.slice(app.indexOf('(async function init(){'));
  const at = words => { assert.ok(init.includes(words), words); return init.indexOf(words); };
  assert.ok(at('await renderDay()') < at('startPlace().finally(liftLoading)') && at('startPlace().finally(liftLoading)') < at('syncInit()'));
  assert.doesNotMatch(init, /await startPlace|setTimeout/);
  const lift = read('js/ui/motion.js').match(/export function liftLoading\(\)\{[\s\S]*?\n\}/)[0];
  assert.match(lift, /if\(!moving\(\) \|\| !mark\.animate\)\{ loading\.remove\(\); return; \}/);
  // Only the time it takes to move, and never the browser's word that a move has ended.
  assert.deepEqual(lift.match(/setTimeout\(.*/g).length, 1);
  assert.match(lift, /lasts\(flies \? 'slow' : 'fast'\)/);
  assert.doesNotMatch(lift, /onfinish/);
});

test('a page that was open and can\'t be drawn again doesn\'t leave it up', async () => {
  const opened = await openApp({ now: '2026-03-11T09:00', seed: { settings2: { tier: 'foundation', foundationStart: '2026-01-05' } } });
  opened.run('drawPlace = async () => { throw new Error("no"); }, window.history.state = { tab: "day", pages: [{ name: "backup" }] }, 0', 'drawPlace');
  const end = await opened.run('globalThis.ended = [], startPlace().finally(() => ended.push("lifted")).catch(e => ended.push(e.message)), 0', 'startPlace');
  assert.equal(end, 0);
  await new Promise(done => setImmediate(done));
  assert.deepEqual(opened.run('globalThis.ended', 'startPlace'), ['lifted', 'no']);
  // And with nothing open, it is over at once.
  opened.run('window.history.state = null, ended.length = 0, startPlace().finally(() => ended.push("lifted")), 0', 'startPlace');
  await new Promise(done => setImmediate(done));
  assert.deepEqual(opened.run('globalThis.ended', 'startPlace'), ['lifted']);
});

test('an error while starting takes it away', () => {
  assert.match(app.slice(app.indexOf('function showFatal')), /^function showFatal\(e\)\{\n  const loading = \$\('#loading'\);\n  if\(loading\) loading\.remove\(\);/);
});

// ---------- the page's own script ----------
// Runs it with a page that holds only what it touches.
function start(protocol = 'https:'){
  const script = body.match(/<script>\n(\/\/ The app is made[\s\S]*?)<\/script>/)[1], listeners = {}, timers = [], words = { className: 'sr-only', textContent: 'Loading Breakside', innerHTML: '' };
  const buttons = [], loading = { className: '', insertAdjacentHTML: (_, html) => buttons.push(html) }, it = { up: true, wrap: {}, loading, buttons, words, timers, listeners };
  const box = {
    location: { protocol, origin: protocol + '//x' }, setTimeout: (run, ms) => timers.push({ run, ms }),
    addEventListener: (type, run) => { listeners[type] = run; }, removeEventListener: (type, run) => { if(listeners[type] === run) delete listeners[type]; },
    document: { getElementById: id => !it.up ? null : id === 'loading' ? loading : words, querySelector: sel => { it.covered = sel; return it.wrap; } }
  };
  box.window = box;
  vm.runInNewContext(script, box);
  return Object.assign(it, { box });
}
test('a file that can\'t be fetched, or can\'t run, puts the message on it, once, with a way to reload', () => {
  assert.match(page, /<script type="module" src="js\/app\.js" onerror="moduleLoadFailed\(\)"><\/script>/);
  const gone = start();
  gone.box.moduleLoadFailed();
  gone.box.moduleLoadFailed();
  assert.equal(gone.loading.className, 'failed');
  assert.equal(gone.words.className, '', 'in sight');
  assert.equal(gone.covered, '.wrap', 'what it covers can\'t be reached with the keyboard');
  assert.match(gone.words.innerHTML, /could not load\.<\/b> Check your connection/);
  assert.equal(gone.buttons.length, 1);
  assert.match(gone.buttons[0], /location\.reload\(\)">Reload</);
  gone.timers[0].run();
  assert.equal(gone.words.textContent, 'Loading Breakside', 'it doesn\'t say that it still loads');
  const broken = start();
  broken.listeners.error({ filename: 'https://x/js/ui/today.js' });
  assert.match(broken.words.innerHTML, /could not load/);
  // Reloading would change nothing here.
  const old = start();
  assert.match(page, /<script nomodule>moduleLoadFailed\(true\)<\/script>/);
  old.box.moduleLoadFailed(true);
  assert.match(old.words.innerHTML, /too old/);
  const file = start('file:');
  file.box.moduleLoadFailed();
  assert.match(file.words.innerHTML, /opened directly/);
  assert.deepEqual([old.buttons, file.buttons], [[], []]);
});

test('no other error says that the app could not load', () => {
  const it = start();
  it.listeners.error({ filename: 'chrome-extension://abc/js/content.js' });
  it.listeners.error({});
  assert.equal(it.loading.className, '');
  it.box.appRuns();
  assert.equal(it.listeners.error, undefined);
  assert.equal(it.wrap.inert, false, 'the page can be used');
  assert.match(app, /\(async function init\(\)\{\n  if\(window\.appRuns\) window\.appRuns\(\);/);
});

test('someone who waits is told so, and the words change nothing else', () => {
  const it = start();
  assert.deepEqual(it.timers.map(t => t.ms), [10000]);
  it.timers[0].run();
  assert.deepEqual([it.up, it.words.className, it.words.textContent], [true, '', 'Still loading. Your signal may be weak.']);
  const quick = start();
  quick.up = false;
  quick.timers[0].run();
  assert.equal(quick.words.textContent, 'Loading Breakside');
});
