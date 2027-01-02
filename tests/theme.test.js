'use strict';
// The theme: dark unless the player picks another, and there before anything is drawn. tests/design.test.js checks the
// colors, and "npm run check:screens -- --light" draws every screen in the light ones.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { openApp } = require('./load-app.js');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const page = read('breakside.html'), privacy = read('privacy.html'), head = page.slice(0, page.indexOf('</head>'));
const tokens = read('css/tokens.css').replace(/\/\*[\s\S]*?\*\//g, '');
const script = (head.match(/<script>([\s\S]*?)<\/script>/) || [])[1];
const LIGHT = ':root[data-theme="light"]';
const BG = { dark: tokens.match(/--bg: (#\w+);/)[1], light: tokens.slice(tokens.indexOf(LIGHT)).match(/--bg: (#\w+);/)[1] };

// ---------- the page's own script ----------
// Runs it on a phone that is light or dark, with what is saved there.
function start({ saved, light = false, blocked = false } = {}){
  const phone = { matches: light, addListener: run => { phone.changed = run; } }, root = { dataset: {} }, bar = { content: BG.dark };
  const box = {
    addEventListener: (type, run) => { assert.equal(type, 'storage'); phone.otherTab = run; },
    matchMedia: q => { assert.equal(q, '(prefers-color-scheme: light)'); return phone; },
    localStorage: { getItem: key => { if(blocked) throw new Error('blocked'); return key === 'husky__theme' && saved !== undefined ? saved : null; } },
    document: { documentElement: root, querySelector: sel => { assert.equal(sel, 'meta[name="theme-color"]'); return bar; } }
  };
  box.window = box;
  vm.runInNewContext(script, box);
  return { is: () => [root.dataset.theme, bar.content], turns: to => { phone.matches = to; phone.changed(); }, save: value => { saved = value; box.showTheme(); }, inAnotherTab: value => { saved = value; phone.otherTab(); } };
}
const DARK = ['dark', BG.dark], LIT = ['light', BG.light];

test('it is dark until the player picks another, also on a phone that is light', () => {
  assert.deepEqual(start().is(), DARK);
  assert.deepEqual(start({ light: true }).is(), DARK);
});

test('each choice, on a dark and on a light phone', () => {
  for(const [saved, onDark, onLight] of [['"dark"', DARK, DARK], ['"light"', LIT, LIT], ['"auto"', DARK, LIT]]){
    assert.deepEqual(start({ saved }).is(), onDark, saved);
    assert.deepEqual(start({ saved, light: true }).is(), onLight, saved);
  }
});

test('a choice that can\'t be read is dark', () => {
  for(const saved of ['', 'light', '{', 'null', '5', '"blue"']) assert.deepEqual(start({ saved, light: true }).is(), DARK, saved);
  assert.deepEqual(start({ blocked: true, light: true }).is(), DARK);
});

test('only "Same as phone" follows the phone while the app is open', () => {
  const it = start({ saved: '"auto"' });
  it.turns(true);
  assert.deepEqual(it.is(), LIT);
  it.save('"dark"');
  assert.deepEqual(it.is(), DARK);
  it.turns(false); it.turns(true);
  assert.deepEqual(it.is(), DARK);
  it.save('"light"'); it.turns(false);
  assert.deepEqual(it.is(), LIT);
});

test('a theme picked in another tab changes this one too', () => {
  const it = start();
  it.inAnotherTab('"light"');
  assert.deepEqual(it.is(), LIT);
});

test('it runs before the styles and the app, in words that an old browser knows', () => {
  assert.ok(head.indexOf('<script>') < head.indexOf('rel="stylesheet"') && head.indexOf('<script>') < head.indexOf('rel="modulepreload"'));
  assert.ok(head.indexOf('name="theme-color"') < head.indexOf('<script>'), 'the bar\'s color is there to change');
  assert.doesNotMatch(script, /=>|`|\b(?:let|const|import|async)\b|\?\.|\?\?/);
  // Nothing else decides which theme it is.
  for(const f of fs.readdirSync(path.join(__dirname, '..', 'js'), { recursive: true }).filter(f => f.endsWith('.js'))) assert.doesNotMatch(read('js/' + f), /prefers-color-scheme|dataset\.theme\s*=[^=]/, f);
});

// ---------- logos ----------
test('every logo comes as a pair, one for each theme, and both are published', () => {
  const places = { 'breakside.html': page.slice(page.indexOf('<body>')), 'privacy.html': privacy, 'js/ui/setup.js': read('js/ui/setup.js') };
  for(const [file, html] of Object.entries(places)){
    const used = Array.from(html.matchAll(/brand\/((?:logo|mark|wordmark)(-on-light)?)\.svg/g), m => m[1]), dark = used.filter(name => !name.endsWith('-on-light'));
    assert.ok(dark.length, file);
    assert.deepEqual(used.filter(name => name.endsWith('-on-light')), dark.map(name => name + '-on-light'), file);
    for(const name of used) assert.ok(read('sw.js').includes("'brand/" + name + ".svg'"), name);
    // Each is in the part that shows with its theme.
    for(const [, part, inside] of html.matchAll(/<picture class="(on-\w+)">([\s\S]*?)<\/picture>/g)) assert.equal(/-on-light/.test(inside), part === 'on-light', inside);
    for(const [tag] of html.replace(/<picture[\s\S]*?<\/picture>/g, '').matchAll(/<img[^>]*>/g)){
      const [, part] = tag.match(/class="[^"]*\b(on-dark|on-light)\b/) || [];
      assert.equal(part, /-on-light/.test(tag) ? 'on-light' : 'on-dark', tag);
    }
  }
});

// ---------- the page in You ----------
const open = (seed = {}) => openApp({ now: '2026-03-11T09:00', seed });
const picked = html => Array.from(html.matchAll(/data-theme-choice="(\w+)" aria-pressed="true"/g), m => m[1]);
test('three choices, with the picked one pressed and named in the list', async () => {
  const app = await open(), draw = () => app.run('YOU_PAGES.theme.html()', 'YOU_PAGES'), value = () => app.run('YOU_PAGES.theme.value()', 'YOU_PAGES');
  assert.deepEqual(Array.from(draw().matchAll(/data-theme-choice="(\w+)"[^>]*>([^<]+)</g), m => [m[1], m[2]]), [['dark', 'Dark'], ['light', 'Light'], ['auto', 'Same as phone']]);
  assert.deepEqual([picked(draw()), value()], [['dark'], 'Dark']);
  for(const [saved, words] of [['light', 'Light'], ['auto', 'Same as phone'], ['blue', 'Dark']]){
    app.run('metaSet("theme", ' + JSON.stringify(saved) + ')', 'metaSet');
    assert.equal(value(), words);
    assert.equal(picked(draw()).length, 1, saved);
  }
  assert.match(draw(), /Your choice is for this phone only\./);
});

test('it stays on this phone: not in the synced settings, and not in a backup', async () => {
  const app = await open();
  app.run('metaSet("theme", "light")', 'metaSet');
  assert.equal(app.storage.get('husky__theme'), '"light"');
  assert.ok(!app.call('allLocalKeys').some(key => /theme/.test(key)));
  assert.match(read('js/ui/theme.js'), /metaSet\('theme',/);
  assert.doesNotMatch(read('js/ui/theme.js'), /saveSettings|storageAPI/);
});

test('a choice that can\'t be saved says so', () => {
  assert.match(read('js/ui/theme.js'), /metaSet\('theme', (b\.dataset\.themeChoice)\);\n\s*if\(metaGet\('theme'\) !== \1\) toast\('Could not save/);
});

test('the colors change under a veil only when they really change, and a phone that changes by itself has none', () => {
  const recolor = read('js/ui/motion.js').match(/export function recolor[\s\S]*?\n\}/)[0];
  assert.match(recolor, /change\(\);\n  if\(back\(\) === was\) return;/);
  assert.doesNotMatch(script, /recolor|animate/);
});

test('after everything on the device is deleted, it is dark at once', () => {
  assert.match(read('js/app.js'), /deleted = await finishCleanUp\(\);\n\s*if\(deleted && window\.showTheme\) window\.showTheme\(\);/);
});

test('an iPhone\'s white clock has a dark strip on light, over the sheets and under what is all teal', () => {
  const system = read('css/system.css'), layer = (css, name) => Number(css.match(new RegExp('^' + name.replace(/[.#]/g, '\\$&') + ' \\{[^}]*z-index:(\\d+)', 'm'))[1]);
  const strip = Number(tokens.match(/body::before \{[^}]*z-index:(\d+)[^}]*height:env\(safe-area-inset-top\); background:var\(--ink\)/)[1]);
  for(const under of ['.sheet, .hp-modal', '.top', '.plan-switch', '.player-top']) assert.ok(strip > layer(system, under), under);
  for(const full of ['.cover', '.finish', '.flash', '#loading']) assert.ok(strip < layer(system, full), full);
  assert.match(system, /:root\[data-theme="light"\] #loading::before \{[^}]*height:env\(safe-area-inset-top\); background:var\(--ink\)/);
});

// ---------- the privacy page ----------
test('the privacy page is light only by its address, and needs no script for it', () => {
  assert.match(privacy, /<html lang="en" id="light">/);
  assert.doesNotMatch(privacy, /<script/);
  assert.match(tokens, /:root\[data-theme="light"\], :root:target \{/);
  const app = read('js/app.js');
  assert.match(app, /closest\('a\[href\^="privacy\.html"\]'\)/, 'also one that has been tapped before');
  assert.match(app, /'privacy\.html' \+ \(document\.documentElement\.dataset\.theme === 'light' \? '#light' : ''\)/);
});
