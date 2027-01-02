'use strict';
// The size of the text: the page's own script, and that what is written in the styles grows with it. How each screen looks
// in large text is checked by "npm run check:screens -- --large-text".

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const page = read('breakside.html'), head = page.slice(0, page.indexOf('</head>')), plain = css => css.replace(/\/\*[\s\S]*?\*\//g, '');
const script = [...head.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('-apple-system-body'));

// Runs it on a phone `wide` px wide. `apple` is the size of Apple's own font there, and `browser` the size set in the browser.
function start({ apple, browser = 16, wide = 390 } = {}){
  const root = { style: { fontSize: '' }, dataset: {}, kids: 0, appendChild: () => { root.kids++; }, removeChild: () => { root.kids--; } }, listeners = {};
  const phone = { apple, wide, size: () => browser * (root.style.fontSize ? parseFloat(root.style.fontSize) / 100 : 1) };
  const listen = (type, run) => { listeners[type] = run; };
  const box = { addEventListener: listen, get innerWidth(){ return phone.wide; }, CSS: { supports: (name, value) => name === 'font' && value === '-apple-system-body' && !!apple },
    getComputedStyle: el => ({ fontSize: (el === root ? phone.size() : phone.apple) + 'px' }),
    document: { documentElement: root, createElement: () => ({ style: {} }), addEventListener: listen } };
  box.window = box;
  vm.runInNewContext(script, box);
  return { root, size: phone.size, large: () => root.dataset.text === 'large', then: (type, change) => { Object.assign(phone, change); listeners[type](); } };
}

test('an iPhone\'s own text size makes the page\'s larger, up to twice, and never smaller', () => {
  for(const [apple, size] of [[17, 16], [14, 16], [19, 17.92], [23, 21.6], [28, 26.4], [34, 32], [53, 32]]){
    const it = start({ apple });
    assert.ok(Math.abs(it.size() - size) < 0.1, apple + ' px: ' + it.size());
    assert.equal(it.root.kids, 0, 'what it measures with is gone again');
  }
  // A Mac's is 13 px at its usual size.
  assert.equal(start({ apple: 13 }).root.style.fontSize, '');
  assert.equal(start({ apple: 17 }).root.style.fontSize, '', 'at the usual size nothing is set');
});
test('in any other browser its own setting decides', () => {
  assert.equal(start({ browser: 24 }).root.style.fontSize, '');
  assert.equal(start({ browser: 24 }).large(), true);
  assert.equal(start().large(), false);
});
test('what stands side by side goes under each other once there is too little room for it', () => {
  assert.equal(start({ apple: 19 }).large(), false);
  assert.equal(start({ apple: 21 }).large(), true, 'from about 120% on a phone 390 px wide');
  assert.equal(start({ wide: 320 }).large(), false, 'the usual size on the smallest phone');
  assert.equal(start({ apple: 19, wide: 320 }).large(), true);
  assert.equal(start({ apple: 34, wide: 1200 }).large(), false, 'a wide screen has room at any size');
});
test('a size changed in the phone\'s settings counts when the app comes back, and so does turning the phone', () => {
  const it = start({ apple: 17 });
  it.then('visibilitychange', { apple: 34 }); assert.equal(it.size(), 32); assert.equal(it.large(), true);
  it.then('visibilitychange', { apple: 17 }); assert.equal(it.size(), 16); assert.equal(it.large(), false);
  it.then('resize', { wide: 280 }); assert.equal(it.large(), true);
  it.then('pageshow', { wide: 844 }); assert.equal(it.large(), false);
});
test('it runs before the styles, in words that an old browser knows, and Chrome on Android follows its phone', () => {
  assert.ok(head.indexOf(script) < head.indexOf('rel="stylesheet"'));
  assert.doesNotMatch(script, /=>|`|\b(?:let|const|import|async)\b|\?\.|\?\?/);
  assert.match(head, /<meta name="text-scale" content="scale">/);
  assert.doesNotMatch(page, /user-scalable|maximum-scale/, 'two fingers can always zoom');
});
test('every text size is in rem, so that it grows', () => {
  const tokens = plain(read('css/tokens.css'));
  for(const [, name, value] of tokens.matchAll(/--((?:text|display)-[\w-]+): ([^;]+);/g)){
    if(['display-xl', 'display-giant'].includes(name)) continue;   // one number on a screen, large already
    assert.match(value, /rem/, name + ': ' + value);
  }
});
