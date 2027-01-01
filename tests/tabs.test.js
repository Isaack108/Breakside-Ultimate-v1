// Three tabs, and You behind the avatar. Every part of the six old tabs has one new home, and
// every state of sync has a shape and words. npm run check:motion taps through the real pages.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { openApp } = require('./load-app.js');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const html = read('breakside.html');
const open = (seed = {}) => openApp({ now: '2026-03-11T09:00', seed: { settings2: { tier: 'foundation', foundationStart: '2026-01-05' }, ...seed } });
const PAGES = ['goal', 'equipment', 'season', 'rest', 'lifting', 'points', 'watch', 'body', 'sound', 'buzz', 'sync', 'backup'];

test('there are three tabs, each with its screen', () => {
  const tabs = Array.from(html.matchAll(/class="tab[ "][^>]*data-tab="(\w+)"[^>]*aria-controls="([\w-]+)"/g), m => [m[1], m[2]]);
  assert.deepEqual(tabs, [['day', 'panel-day'], ['plan', 'panel-plan'], ['progress', 'panel-progress']]);
  for(const [, id] of tabs) assert.equal(html.split('id="' + id + '"').length, 2, id);
});

test('every part of the old tabs has exactly one new home', async () => {
  const app = await open(), page = name => app.run('YOU_PAGES.' + name + '.html()', 'YOU_PAGES'), progress = read('js/ui/progress.js') + read('js/ui/progress-pages.js') + read('js/ui/tests.js');
  const homes = { ...Object.fromEntries(PAGES.map(name => [name, page(name)])), progress, plan: html.slice(html.indexOf('id="panel-plan"'), html.indexOf('id="panel-progress"')), library: html.slice(html.indexOf('id="panel-library"'), html.indexOf('id="panel-guide"')), guide: html.slice(html.indexOf('id="panel-guide"')) };
  for(const [part, home] of [
    ['data-goal="regular"', 'goal'], ['data-equipment="gym"', 'equipment'], ['id="season-save"', 'season'], ['data-rest-day="auto"', 'rest'],
    ['Barbells come after', 'lifting'], ['data-stepper="avgPointLength"', 'points'], ['data-watch="garmin"', 'watch'], ['data-stepper="bodyweight"', 'body'], ['data-stepper="height"', 'body'], ['id="hp-sync-card"', 'sync'], ['id="hp-export"', 'backup'], ['id="hp-import-file"', 'backup'],
    ["score: { title: 'Training score'", 'progress'], ["lifts: { title: 'Lifts'", 'progress'], ["tests: { title: 'Tests'", 'progress'], ["stage: { title: 'Your stage'", 'progress'], ["'check-ins': { title: 'Check-ins'", 'progress'], ["history: { title: 'History'", 'progress'],
    ['Week 3 should be heavier', 'progress'], ['Show all results', 'progress'], ['unlocks nothing', 'progress'], ['did not count toward the next stage', 'progress'], ['Relaxed flying sprints come after', 'progress'], ['What a missed day does', 'progress'], ['id="activity-add"', 'progress'], ['Tracking since', 'progress'],
    ['id="plan-week"', 'plan'], ['id="plan-month"', 'plan'], ['id="hp-search"', 'library'], ['id="guide-content"', 'guide']
  ]) assert.deepEqual(Object.keys(homes).filter(h => homes[h].includes(part)), [home], part);
  assert.match(app.run('listHtml()', 'listHtml'), /href="privacy\.html"/);
});

test('You lists every page with what it is set to', async () => {
  const app = await open(), list = app.run('listHtml()', 'listHtml');
  // A phone that can't vibrate has no row for it.
  for(const name of PAGES.filter(n => n !== 'buzz').concat('limits', 'library', 'guide')) assert.ok(list.includes('id="you-' + name + '"'), name);
  assert.doesNotMatch(list, /id="you-buzz"|undefined|null|NaN/);
  assert.match(list, /data-value="goal">Competitive</);
  assert.match(list, /data-value="limits">None</);
  // The limits open their sheet straight from the list, so they have no page to come back to.
  assert.match(list, /id="you-limits"/);
  assert.equal(list.match(/<button type="button" data-open-limits aria-haspopup="dialog" class="row tap" id="you-limits">/g).length, 1);
  assert.equal(app.call('isYouPage', 'limits'), false);
  await app.setLimits({ areas: { speed: 'skip' }, skipEx: ['o4'], note: '', since: '2026-03-11' });
  assert.match(app.run('listHtml()', 'listHtml'), /data-value="limits">2 set</);
});

test('sync has a shape and words for every state, and only trouble has its own', async () => {
  const app = await open(), sign = (state, linked) => {
    app.run("metaSet('linkedUid', " + (linked ? "'a'" : 'null') + ')', 'metaSet');
    return app.run('SYNC_WORDS[' + JSON.stringify(state) + ']()', 'SYNC_WORDS').slice(0, 2);
  };
  assert.deepEqual(sign('synced', true), ['Synced', 'cloud-check']);
  for(const state of ['connecting', 'syncing', 'offline']) assert.equal(sign(state, true)[1], 'cloud-up', state);
  for(const state of ['unconfigured', 'signed-out', 'offline']) assert.deepEqual(sign(state, false), ['On this device only', 'cloud-off'], state);
  for(const state of ['error', 'deleting', 'signed-out']) assert.equal(sign(state, true)[1], 'alert-circle', state);
  // Every state the app can be in, but a sandboxed frame, which has nothing to say.
  const states = new Set(read('js/storage/sync.js').match(/export function syncState\(\)\{[^]*?\n\}/)[0].match(/'[a-z-]+'/g).map(s => s.slice(1, -1)).filter(s => !['off', 'server'].includes(s)));
  assert.deepEqual([...states].sort(), app.run('Object.keys(SYNC_WORDS)', 'SYNC_WORDS').sort());
});

test('a page opens over the tab, and Back goes where the player was', async () => {
  const app = await open(), at = () => app.call('activePanel');
  assert.equal(at(), 'day');
  app.run("openPage('you')", 'openPage'); app.run("openPage('season')", 'openPage');
  assert.equal(at(), 'season');
  app.run('goBack()', 'goBack'); assert.equal(at(), 'you');
  app.run('goBack()', 'goBack'); assert.equal(at(), 'day');
  app.run('goBack()', 'goBack'); assert.equal(at(), 'day', 'nothing left to close');
  app.run("openPage('you')", 'openPage');
  await app.call('showTab', 'progress');
  assert.equal(at(), 'progress', 'a tab closes every page');
});

test('a page behind Progress is known to Back and to the tab, and a day opened from it leaves Plan alone', async () => {
  const app = await open(), at = () => app.call('activePanel');
  await app.call('showTab', 'progress');
  for(const name of app.run('Object.keys(PROGRESS_PAGES)', 'PROGRESS_PAGES')){
    app.run('openPage(' + JSON.stringify(name) + ')', 'openPage'); assert.equal(at(), name);
    assert.ok(app.call('isProgressPage', name));
    app.run('goBack()', 'goBack'); assert.equal(at(), 'progress', name);
  }
  const week = app.get('weekAnchor');
  app.run("openPage('history')", 'openPage'); app.run("openPage('date', '2026-02-20')", 'openPage');
  assert.equal(app.get('weekAnchor'), week);
  app.run('goBack()', 'goBack'); assert.equal(at(), 'history');
});

test('Plan opens on the week or the month, as this phone last had it', async () => {
  const app = await open();
  await app.call('showTab', 'plan'); assert.equal(app.call('activePanel'), 'week');
  await app.call('showTab', 'plan', 'month'); await app.call('showTab', 'day');
  const again = await openApp({ now: '2026-03-11T10:00', storage: app.storage });
  await again.call('showTab', 'plan'); assert.equal(again.call('activePanel'), 'month');
});

test('the shortcuts open the page they name', () => {
  assert.match(read('js/ui/season.js'), /openPage\('season'\)/);
  assert.match(read('js/app.js'), /Tap here to download one\.', 'warn', 12000, \(\)=> openPage\('backup'\)/);
  assert.match(read('js/app.js'), /\$\('#sync-button'\)\.onclick = \(\)=> openPage\('sync'\)/);
});
