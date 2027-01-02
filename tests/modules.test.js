'use strict';
// Keeps the split in js/ honest: which module may import which, and that the
// page asks for every file up front.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { NOT_USED_YET } = require('./load-app.js');

const ROOT = path.join(__dirname, '..');
const files = fs.readdirSync(path.join(ROOT, 'js'), { recursive: true })
  .map(f => 'js/' + f.split(path.sep).join('/')).filter(f => f.endsWith('.js')).sort();

function importsOf(file){
  const js = fs.readFileSync(path.join(ROOT, file), 'utf8');
  return Array.from(js.matchAll(/^(?:import|\}) .*from '(\..*?)';$/gm), m => path.posix.join(path.posix.dirname(file), m[1]));
}

// Each layer may import from its own and from lower ones.
function layer(file){
  if(file === 'js/data.js' || file === 'js/util.js') return 0;
  if(file.startsWith('js/storage/')) return 1;
  if(file.startsWith('js/engine/')) return 2;
  return 3;   // the UI and js/app.js
}

test('the engine and storage never import the UI, and storage never imports the engine', () => {
  const wrong = files.flatMap(f => importsOf(f).filter(t => layer(t) > layer(f)).map(t => f + ' imports ' + t));
  assert.deepEqual(wrong, []);
});

test('nothing imports js/app.js, which starts the app', () => {
  assert.deepEqual(files.filter(f => importsOf(f).includes('js/app.js')), []);
});

test('the page preloads every module, and only modules that exist', () => {
  // Without this the browser finds the files a few at a time, one import level after another.
  const html = fs.readFileSync(path.join(ROOT, 'breakside.html'), 'utf8');
  const preloaded = Array.from(html.matchAll(/<link rel="modulepreload" href="(.*?)">/g), m => m[1]).sort();
  assert.deepEqual(preloaded, files.concat('vendor/tabler/icons.js'));
  // In the head they would compete with the styles on a weak signal: see "Start-up" in docs/plans/phase-4-cleanup.md.
  const [, list, script] = html.match(/<template id="ahead">([\s\S]*?)<\/template>\s*<script>(.*?)<\/script>/);
  assert.equal(list.match(/modulepreload/g).length, preloaded.length, 'all of them wait in the template');
  assert.match(script, /^document\.head\.appendChild\(document\.getElementById\('ahead'\)\.content\);$/);
  assert.ok(html.indexOf('id="loading"') < html.indexOf('<template id="ahead">'), 'after the loading screen');
});

test('every module is used, or is waiting for its screen', () => {
  const seen = new Set(['js/app.js']);
  for(const f of seen) importsOf(f).forEach(t => seen.add(t));
  // Take a file off the list in load-app.js once a screen imports it.
  assert.deepEqual(files.filter(f => !seen.has(f)), NOT_USED_YET.map(f => path.relative(ROOT, f).split(path.sep).join('/')));
});
