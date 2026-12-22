'use strict';
// The parts of sync that need no Firebase: where sign-in happens, how data is laid
// out in the cloud, and what a save queues. tests/firebase/ has the rest.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { openApp } = require('./load-app.js');

const ROOT = path.join(__dirname, '..');
const NOW = '2026-03-04T09:00';
const outbox = app => JSON.parse(app.storage.get('husky__outbox') || '[]').sort();
async function linkedApp(seed){
  const app = await openApp({ now: NOW, seed });
  app.storage.set('husky__linkedUid', '"player"');
  return app;
}

test('sign-in stays on the address the player is using', async () => {
  const app = await openApp({ now: NOW });
  const A = 'breakside-ultimate-v1.firebaseapp.com', B = 'breakside-ultimate-v1.web.app';
  // The config can have been saved from either address, and always names the first.
  for(const saved of [A, B]){
    assert.equal(app.call('authDomainFor', A, { authDomain: saved }), A);
    assert.equal(app.call('authDomainFor', B, { authDomain: saved }), B);
  }
  // Anywhere else has no sign-in page of its own.
  for(const other of ['localhost', 'example.com', 'breakside-ultimate-v1.web.app.example.com', 'breakside-ultimate-v1--pr1-abc.web.app']){
    assert.equal(app.call('authDomainFor', other, { authDomain: A }), A, other);
  }
});

test('the app finds its project by itself, at both addresses, and remembers it for starting offline', async () => {
  // What Firebase Hosting really answers when no web app is registered: there is no appId.
  const live = { apiKey: 'key', authDomain: 'breakside-ultimate-v1.firebaseapp.com', databaseURL: '', messagingSenderId: '1', projectId: 'breakside-ultimate-v1', storageBucket: 'b' };
  for(const host of ['breakside-ultimate-v1.firebaseapp.com', 'breakside-ultimate-v1.web.app']){
    const app = await openApp({ now: NOW });
    await assert.rejects(app.configAt(host, null), /no signal/, 'never connected yet');
    assert.deepEqual(await app.configAt(host, live), live);
    assert.deepEqual(await app.configAt(host, null), live, 'the saved copy');
  }
  const app = await openApp({ now: NOW });
  assert.equal(await app.configAt('example.com', '404'), null);
  assert.equal(await app.configAt('example.com', { ...live, projectId: 'someone-else' }), null);
  assert.equal(await app.configAt('localhost', live), null, 'development never reaches real data');
});

test('nobody pastes Firebase settings, and none are in the code', () => {
  const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const card = read('js/ui/sync-card.js'), sync = read('js/storage/sync.js');
  assert.ok(!/firebaseConfig|textarea/.test(card));
  assert.ok(sync.includes("fetch('/__/firebase/init.json'"));
  assert.ok(!/AIza/.test(sync));
});

test('Firebase is served with the app and does not load itself from another site', () => {
  const html = fs.readFileSync(path.join(ROOT, 'js/storage/sync.js'), 'utf8');
  const wanted = Array.from(html.matchAll(/import\('\.\.\/\.\.\/(vendor\/[^']+)'\)/g), m => m[1]);
  assert.equal(wanted.length, 3);
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  for(const f of wanted){
    assert.ok(sw.includes("'" + f + "'"), f + ' is in the offline copy');
    const imports = Array.from(fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/\bfrom\s*"([^"]+)"/g), m => m[1]);
    assert.deepEqual(imports.filter(i => i !== './firebase-app.js'), [], f);
  }
});

test('data survives the trip to cloud documents and back', async () => {
  const app = await openApp({ now: NOW });
  const keys = {
    'check:2026-02-28': '["a","b"]', 'check:2026-03-01': '[]', 'plan:2026-03-01': '{"counts":{},"rows":[]}',
    'daystatus2:2026-03-02': '{"level":3,"off":false}', 'readiness:2026-03-02': '{"note":"a/b.c"}', 'swap:2026-03-02': '{}',
    settings2: '{"height":70,"tierUnlockedAt":null}', compliance: '{"2026-03-01":{"p":9,"d":5}}',
    events: '[{"id":"ev_2","start":"2026-03-07"},{"id":"ev_1","start":"2026-04-04"}]', progressionStart: '2026-01-05'
  };
  const docs = app.call('toDocs', keys);
  assert.deepEqual(Object.keys(docs).sort(), ['compliance', 'days-2026-02', 'days-2026-03', 'events', 'other', 'settings2']);
  assert.deepEqual(Object.assign({}, ...Object.keys(docs).map(d => app.call('joinDoc', d, docs[d]))), keys);
});

test('a year of training fits in a few documents, far below the 1 MB limit', async () => {
  const app = await openApp({ now: NOW });
  const w = await app.openWeek('2026-03-02');
  const busiest = Object.values(w.rowsByDate).sort((a, b) => b.length - a.length)[0];
  const plan = JSON.stringify({ v: 1, why: 'past', counts: {}, prehab: [], rest: false, rows: busiest.map(r => ({ slotKey: r.slotKey, exId: r.ex.id, color: r.color, catKey: r.catKey, occurrence: 0, orderRank: 1, orderIndex: 1 })) });
  const keys = {}, log = {};
  for(let i = 0; i < 365; i++){
    const d = app.call('addDays', '2026-01-01', i);
    keys['plan:' + d] = plan;
    keys['check:' + d] = JSON.stringify(busiest.map(r => r.slotKey));
    keys['readiness:' + d] = JSON.stringify({ ...app.get('DEFAULT_READINESS'), note: 'x'.repeat(1000) });
    log[d] = Object.fromEntries(busiest.map(r => [r.slotKey, { exId: r.ex.id, w: 225, reps: 5, rpe: 8 }]));
  }
  keys.overload = JSON.stringify(log);
  const docs = app.call('toDocs', keys);
  assert.equal(Object.keys(docs).length, 13);
  for(const [name, d] of Object.entries(docs)) assert.ok(JSON.stringify(d).length < 500000, name + ' is ' + JSON.stringify(d).length);
});

test('a save queues only the entries it changed', async () => {
  const app = await linkedApp({ compliance: { '2026-03-01': { p: 1 }, '2026-03-02': { p: 1 } } });
  app.set("compliance['2026-03-02']", { p: 2 });
  await app.call('saveCompliance');
  assert.deepEqual(outbox(app), ['compliance/2026-03-02']);
  await app.call('saveCompliance');
  assert.deepEqual(outbox(app), ['compliance/2026-03-02'], 'nothing new');
});

test('without an account nothing is queued', async () => {
  const app = await openApp({ now: NOW });
  await app.tick('2026-03-04');
  assert.equal(app.storage.has('husky__outbox'), false);
});

test('a save does not undo what another tab or device wrote since this one read it', async () => {
  const app = await linkedApp({ overload: { '2026-03-01': { a: { w: 1 } } } });
  app.storage.set('husky_overload', JSON.stringify({ '2026-03-01': { a: { w: 1 } }, '2026-03-02': { b: { w: 2 } } }));
  app.set("overloadLog['2026-03-03']", { c: { w: 3 } });
  await app.call('saveOverload');
  assert.deepEqual(Object.keys(app.stored('overload')), ['2026-03-01', '2026-03-02', '2026-03-03']);
  assert.deepEqual(outbox(app), ['overload/2026-03-03']);
});

test('settings that could not be read are not replaced in the cloud by the defaults', async () => {
  const storage = new Map([['husky__linkedUid', '"player"'], ['husky_settings2', '{"height":7']]);
  const app = await openApp({ now: NOW, storage });
  assert.deepEqual(outbox(app).filter(id => id === 'settings2/height' || id === 'settings2/seasonPhase'), []);
});
