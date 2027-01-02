'use strict';
// The logos and icons in brand/. A designer's files can replace these by name, so the
// tests check what the app needs from each one, not how it looks.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const all = (text, pattern) => Array.from(text.matchAll(pattern), m => m[1]);
const pages = ['breakside.html', 'privacy.html'];
const manifest = JSON.parse(read('manifest.json'));
const inFolder = fs.readdirSync(path.join(ROOT, 'brand')).sort();

function pngSize(file){
  const data = fs.readFileSync(path.join(ROOT, file));
  assert.equal(data.toString('latin1', 1, 4), 'PNG', file);
  return data.readUInt32BE(16) + 'x' + data.readUInt32BE(20);
}

test('every logo and icon comes from brand/', () => {
  for(const page of pages){
    const html = read(page);
    const used = all(html, /<(?:img|source) [^>]*src(?:set)?="([^"]+)"/g)
      .concat(all(html, /<link rel="(?:icon|apple-touch-icon)"[^>]*href="([^"]+)"/g));
    assert.ok(used.length >= 3, page);
    assert.deepEqual(used.filter(f => !f.startsWith('brand/')), [], page);
  }
  assert.deepEqual(manifest.icons.map(i => i.src).filter(f => !f.startsWith('brand/')), []);
  assert.ok(!fs.existsSync(path.join(ROOT, 'icons')));
});

test('each icon has the size that its name, the page and the manifest say', () => {
  for(const file of inFolder.filter(f => f.endsWith('.png'))){
    const [, size] = file.match(/-(\d+)\.png$/);
    assert.equal(pngSize('brand/' + file), size + 'x' + size, file);
  }
  for(const icon of manifest.icons) assert.equal(pngSize(icon.src), icon.sizes, icon.src);
  for(const page of pages){
    for(const [, sizes, href] of read(page).matchAll(/<link rel="icon"[^>]*sizes="([^"]+)" href="([^"]+)"/g)) assert.equal(pngSize(href), sizes, href);
  }
  // Android crops one icon to a circle, so it has its own.
  assert.deepEqual(manifest.icons.filter(i => i.purpose === 'maskable').map(i => i.src), ['brand/app-icon-maskable-512.png']);
});

test('the header is one heading, read out as "Breakside" once', () => {
  const html = read('breakside.html');
  const [heading, ...others] = all(html.slice(html.indexOf('<body>')), /<h1[^>]*>([\s\S]*?)<\/h1>/g);
  assert.deepEqual(others, []);
  // One picture for each theme, and the other one isn't there for anyone: css/tokens.css.
  for(const theme of ['dark', 'light']) assert.deepEqual(all(heading.match(new RegExp('<picture class="on-' + theme + '">[\\s\\S]*?</picture>'))[0], /alt="([^"]*)"/g), ['Breakside'], theme);
  assert.equal(all(heading, /alt="([^"]*)"/g).length, 2);
  assert.match(read('css/tokens.css'), /:root:not\(\[data-theme="light"\]\):not\(:target\) \.on-light, :root\[data-theme="light"\] \.on-dark, :root:target \.on-dark \{ display:none; \}/);
  assert.equal(heading.replace(/<[^>]+>/g, '').trim(), '');
  for(const drawn of [heading, read('privacy.html')]) assert.doesNotMatch(drawn, /<svg/);   // use a file in brand/
});

// A picture can't load a font or another file, so text in one would show in the wrong letters.
test('the logos work on their own: outlines only, and a shape to size them by', () => {
  for(const file of inFolder.filter(f => f.endsWith('.svg'))){
    const svg = read('brand/' + file);
    assert.match(svg, /<svg [^>]*viewBox="/, file);
    assert.doesNotMatch(svg.replaceAll('http://www.w3.org/', ''), /<text|<script|<image|@import|https?:|url\((?!['"]?#)/i, file);
  }
});

// On light the page's own script changes it: tests/theme.test.js.
test('the theme color is the background of both pages, so the status bar has no edge', () => {
  const color = manifest.theme_color;
  assert.match(color, /^#[0-9A-F]{6}$/);
  assert.equal(manifest.background_color, color);
  for(const page of pages){
    assert.deepEqual(all(read(page), /<meta name="theme-color" content="([^"]+)"/g), [color], page);
    assert.match(read(page), /<link rel="stylesheet" href="css\/tokens\.css">/, page);
  }
  assert.deepEqual(all(read('css/tokens.css'), /^ {2}--bg: (#\w+);/gm)[0], color);   // the dark theme's; the light one follows
  assert.match(read('css/tokens.css'), /^body \{[^}]*background:var\(--bg\)/m);
});

test('brand/README.md lists every file', () => {
  const guide = read('brand/README.md');
  assert.deepEqual(inFolder.filter(f => f !== 'README.md' && !guide.includes('`' + f + '`')), []);
  assert.deepEqual(all(guide, /`([\w-]+\.(?:svg|png))`/g).filter(f => !inFolder.includes(f)), []);
});
