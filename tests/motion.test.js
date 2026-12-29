'use strict';
// Motion and haptics: js/ui/motion.js, js/ui/haptics.js and js/ui/day-end.js. The page in these
// tests draws nothing, so this checks the files and the rules. "npm run check:motion" watches
// the real thing in a browser.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { openApp } = require('./load-app.js');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const plain = text => text.replace(/\/\*[\s\S]*?\*\//g, '');
const tokens = plain(read('css/tokens.css'));
const page = read('breakside.html');
const css = plain(page.match(/<style>([\s\S]*?)<\/style>/)[1]) + plain(read('css/system.css'));
const scripts = fs.readdirSync(path.join(__dirname, '..', 'js'), { recursive: true }).filter(f => f.endsWith('.js')).map(f => f.split(path.sep).join('/'));
const code = f => read('js/' + f).replace(/^\s*\/\/.*$/gm, '').replace(/ {2,}\/\/ .*$/gm, '');

// ---------- the reduce-motion switch ----------
test('with reduce-motion on, every duration is 0 and buttons do not give', () => {
  const at = tokens.indexOf('@media (prefers-reduced-motion: reduce)');
  const off = Object.fromEntries(Array.from(tokens.slice(at, tokens.indexOf('}', at)).matchAll(/(--[\w-]+):\s*([^;]+);/g), m => [m[1], m[2]]));
  const timed = Array.from(tokens.slice(0, at).matchAll(/(--[\w-]+):\s*[\d.]+m?s;/g), m => m[1]);
  assert.ok(timed.length >= 4);
  assert.deepEqual(off, { ...Object.fromEntries(timed.map(name => [name, '0ms'])), '--press': '1' });
});

test('only motion.js moves anything, so no screen can animate around the switch', () => {
  for(const file of scripts.filter(f => f !== 'ui/motion.js')){
    // Week's first look goes to today at once, one frame after it is drawn.
    const js = code(file).replace('requestAnimationFrame(()=>scrollToToday(false))', '');
    const found = js.match(/\.animate\(|behavior:|requestAnimationFrame|getAnimations|prefers-reduced-motion|startViewTransition|\.style\.(?:transition|animation|transform)|@keyframes|<animate/g);
    assert.deepEqual(found, null, file);
  }
  assert.doesNotMatch(code('ui/motion.js'), /matchMedia/, 'it reads the same tokens as the CSS');
  assert.match(code('ui/motion.js'), /behavior: moving\(\) \? 'smooth' : 'auto'/);
});

test('everything timed in the CSS takes its time from a token, and nothing repeats', () => {
  const timed = Array.from(css.matchAll(/(?:^|[\s;{])(transition|animation):\s*([^;}]+)/g), m => m[2].trim());
  assert.ok(timed.length > 15);
  for(const value of timed) for(const each of value.split(/,(?![^(]*\))/)) assert.match(each, /var\(--(?:fast|slow|glide|flight)\)/, value);
  assert.doesNotMatch(css, /infinite|(?<!over)scroll-behavior|animation-iteration|(?:transition|animation)-(?:duration|delay)/);
  // A press is the one change of shape that has no duration of its own.
  assert.deepEqual(Array.from(css.matchAll(/:active[^{]*\{[^}]*transform:([^;}]+)/g), m => m[1]), ['scale(var(--press))']);
});

test('only the flight lasts longer than 300 ms, and it is under a second', () => {
  const times = Object.fromEntries(Array.from(tokens.matchAll(/--(\w+):\s*([1-9]\d*)ms;/g), m => [m[1], Number(m[2])]));
  assert.ok(times.flight < 1000);
  delete times.flight;
  for(const [name, ms] of Object.entries(times)) assert.ok(ms >= 150 && ms <= 300, name);
});

// ---------- the end of a day ----------
const TODAY = '2026-03-11';   // a Wednesday
const base = { tier: 'foundation', foundationStart: '2026-01-05', goal: 'competitive' };
async function dayOf(date, { seed = {}, now = date, ...more } = {}){
  const app = await openApp({ now: now + 'T17:00', seed: { settings2: { ...base, ...more }, ...seed } });
  const w = await app.openWeek(app.call('mondayOf', date)), d = w.days.find(x => x.dateStr === date), rows = w.rowsByDate[date].map(r => ({ ...r, checked: true }));
  return { app, d, rows, end: () => app.call('dayEnd', d, rows), html: () => app.call('dayEndHtml', d, rows) };
}
const says = answers => ({ ['readiness:' + TODAY]: { logged: true, ...answers } });

test('a finished training day gets the teal block, and so does one made smaller by tiredness', async () => {
  for(const [name, seed] of [['full', {}], ['lighter', says({ feel: 2, freshness: 5 })], ['easy', says({ feel: 2, freshness: 2, soreWhere: 'all' })]]){
    const day = await dayOf(TODAY, { seed });
    assert.equal(day.end(), 'done', name);
    assert.match(day.html(), new RegExp('day-end-number">' + day.rows.length + '<'), name);
  }
});

test('optional recovery isn\'t needed to finish, isn\'t counted, and ticked later doesn\'t finish the day again', async () => {
  const day = await dayOf(TODAY), rest = { ...day.rows[0], slotKey: 'rest', color: 'green', catKey: 'foam', checked: false }, rows = day.rows.concat(rest);
  assert.equal(day.app.call('dayEnd', day.d, rows), 'done');
  assert.match(day.app.call('dayEndHtml', day.d, rows), new RegExp('day-end-number">' + day.rows.length + '<'));
  day.app.call('tapped', day.d, rows);
  assert.equal(day.app.get('finishedBy'), null, 'already finished');
  day.app.call('tapped', day.d, day.rows.map((r, i) => ({ ...r, checked: i > 0 })));
  assert.equal(day.app.get('finishedBy'), TODAY);
});

test('an Easy day finishes with or without its mobility, and one that is only mobility with it', async () => {
  const day = await dayOf(TODAY, { seed: says({ feel: 2, freshness: 2, soreWhere: 'all' }) }), set = checked => day.rows.map(r => ({ ...r, checked: checked(r) }));
  const isMobility = r => r.color === 'green';
  assert.ok(day.rows.some(isMobility));
  assert.equal(day.app.call('dayEnd', day.d, set(r => !isMobility(r))), 'done');
  assert.equal(day.app.call('dayEnd', day.d, set(isMobility)), '');
  assert.equal(day.app.call('dayEnd', day.d, day.rows.filter(isMobility)), 'done');
});

test('no celebration after pain, illness or a sore spot: one plain line', async () => {
  for(const [name, seed] of [['pain', says({ feel: 1, freshness: 5, cause: 'pain' })], ['illness', says({ feel: 1, freshness: 5, cause: 'ill' })],
    ['a sore leg', says({ feel: 4, freshness: 3, soreWhere: 'leg' })], ['a sore shoulder', says({ feel: 4, freshness: 3, soreWhere: 'upper' })]]){
    const day = await dayOf(TODAY, { seed });
    assert.equal(day.end(), 'plain', name);
    assert.equal(day.html().replace(/<[^>]+>/g, ''), 'Day done.', name);
    assert.doesNotMatch(day.html(), /svg|class="day-end"/, name);
  }
});

test('an answer about pain, illness or a sore spot counts before it is saved', async () => {
  const day = await dayOf(TODAY), form = (state, date = TODAY) => day.app.call('answersSoFar', { date, state });
  for(const state of [{ feel: 1, freshness: 5, cause: 'pain' }, { feel: 1, freshness: 5, cause: 'ill' }, { feel: 4, freshness: 2, soreWhere: 'upper' }]){
    form(state);
    assert.equal(day.end(), 'plain', JSON.stringify(state));
  }
  form({ feel: 1, freshness: 1, cause: 'neither', soreWhere: 'all' });
  assert.equal(day.end(), 'done');
  form({ feel: 1, freshness: 5, cause: 'pain' }, '2026-03-10');
  assert.equal(day.end(), 'done', 'another day\'s');
});

test('nor while easing back after time away, illness or an injury', async () => {
  const day = await dayOf(TODAY);
  const back = { level: null, ill: false, weeks: 0, hurt: false };
  for(const more of [{ level: 'lighter' }, { ill: true }, { weeks: 2, share: 0.5 }, { hurt: true }]){
    assert.equal(day.app.call('dayEnd', { ...day.d, back: { ...back, ...more } }, day.rows), 'plain', JSON.stringify(more));
  }
  assert.equal(day.app.call('dayEnd', { ...day.d, back: { ...back, post: true, share: 0.67 } }, day.rows), 'done', 'the easy weeks after a season');
});

test('nor on the day an injury limit is set or raised, but an older one changes nothing', async () => {
  const limits = { areas: { speed: 'easy' }, skipEx: [], note: '', since: '2026-03-01' };
  assert.equal((await dayOf(TODAY, { limits })).end(), 'done');
  assert.equal((await dayOf(TODAY, { limits: { ...limits, since: TODAY } })).end(), 'plain');
  const raised = await dayOf(TODAY, { limits });
  await raised.app.setLimits({ ...limits, skipEx: ['o4'] });
  assert.equal(raised.end(), 'plain');
});

test('nothing before the last tick, or on practice, game, rest and other days', async () => {
  const day = await dayOf(TODAY);
  assert.equal(day.app.call('dayEnd', day.d, day.rows.map((r, i) => ({ ...r, checked: i > 0 }))), '');
  assert.equal(day.app.call('dayEnd', day.d, []), '');
  assert.equal(day.app.call('dayEnd', day.d, day.rows.map(r => ({ ...r, color: 'green' }))), '', 'Recovery alone');
  for(const [level, kind] of [[1], [3], [4, 'game']]){
    const seed = { ['daystatus2:' + TODAY]: { level, kind: kind || 'practice', off: false } };
    assert.equal((await dayOf(TODAY, { seed })).end(), '', kind || 'practice ' + level);
  }
  assert.equal((await dayOf(TODAY, { seed: { ['daystatus2:' + TODAY]: { level: 0, off: true } } })).end(), '');
  assert.equal((await dayOf(TODAY, { now: '2026-03-12' })).end(), '', 'yesterday');
  assert.equal((await dayOf(TODAY, { now: '2026-03-10' })).end(), '', 'tomorrow');
});

test('the next exercise is the first one not ticked, and never Recovery', async () => {
  const day = await dayOf(TODAY), next = (rows, d = day.d) => day.app.call('nextUp', d, rows);
  const none = day.rows.map(r => ({ ...r, checked: false }));
  assert.equal(next(none), none[0].slotKey);
  assert.equal(next(none.map((r, i) => ({ ...r, checked: i !== 2 }))), none[2].slotKey);
  assert.equal(next(day.rows), null);
  assert.equal(next(none.map(r => ({ ...r, color: 'green' }))), null);
  assert.equal(next(none, { ...day.d, dateStr: '2026-03-12' }), null, 'only on today');
  for(const kind of [{ cls: 'blocked', session: 'practice' }, { cls: 'semi' }]) assert.equal(next(none, { ...day.d, ...kind }), null, 'some of it waits until after the game');
  assert.equal((day.app.call('exerciseRowsHtml', day.d, none).match(/ data-next/g) || []).length, 1);
});

// ---------- haptics ----------
test('Android buzzes by what was done, a phone without it does nothing, and it can be turned off', async () => {
  const app = await openApp({ now: TODAY + 'T17:00' });
  const feel = (code) => app.run(code, 'buzz');
  assert.equal(feel('buzz("tick")'), undefined, 'no vibrate');
  feel('navigator.maxTouchPoints = 5; navigator.userAgent = "Chrome/150"; navigator.felt = []; navigator.vibrate = p => { navigator.felt.push(p); return true; }; 0');
  feel('["tick", "set", "done"].forEach(buzz); 0');
  assert.deepEqual(app.run('navigator.felt', 'buzz'), [15, 25, [20, 60, 45]]);
  assert.match(app.call('buzzCardHtml'), /rest timer still buzzes/);
  feel('metaSet("tapBuzz", false); buzz("tick"); 0');
  assert.equal(app.run('navigator.felt.length', 'buzz'), 3);
  assert.equal(app.storage.get('husky__tapBuzz'), 'false', 'kept on this phone, not in the synced settings');
  feel('metaSet("tapBuzz", true); navigator.userAgent = "Firefox/150.0"; buzz("tick"); 0');
  assert.equal(app.run('navigator.felt.length', 'buzz'), 3, 'Firefox says it can and does nothing');
  assert.equal(app.call('buzzCardHtml'), '');
});

test('the iPhone switch goes only where the browser has one', async () => {
  const app = await openApp({ now: TODAY + 'T17:00' });
  const added = () => app.run('(() => { let n = 0; feelTap({ appendChild(){ n++; } }); return n; })()', 'feelTap');
  assert.equal(added(), 0);
  app.run('navigator.maxTouchPoints = 5; window.HTMLInputElement = class { get switch(){ return false; } }; 0', 'feelTap');
  assert.equal(added(), 1);
  assert.doesNotMatch(app.call('buzzCardHtml'), /rest timer/, 'which an iPhone never did');
  app.run('metaSet("tapBuzz", false); 0', 'feelTap');
  assert.equal(added(), 0);
});
