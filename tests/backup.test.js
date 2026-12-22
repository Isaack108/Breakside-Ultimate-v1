'use strict';
// Restore from file: every backup format works, and anything else changes nothing.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-03-02', TUE = '2026-03-03';
const open = storage => openApp({ now: TUE + 'T09:00', storage });
const RESTORED = ['Backup restored.'];
// Only the training data: not the app's device-only bookkeeping.
const training = app => Object.fromEntries(Array.from(app.storage).filter(([k]) => !k.startsWith('husky__')).sort());

async function trained(){
  const app = await openApp({ now: MON + 'T09:00' });
  await app.tick(MON);
  app.setClock(TUE + 'T09:00');
  await app.noticeNewDay();
  return app;
}

test('a file from "Download backup" restores', async () => {
  const old = await trained(), app = await open(new Map());
  assert.deepEqual(await app.restore({ app: 'husky-pipeline', version: 1, keys: old.call('snapshotLocalData') }), RESTORED);
  assert.deepEqual(training(app), training(old));
  assert.equal(app.get('compliance')[MON].status, 'complete');
});

test('a file from the README\'s browser-console method restores, without the old device\'s bookkeeping', async () => {
  const old = await trained(), app = await open(new Map());
  old.storage.set('husky__linkedUid', '"someone"');
  old.storage.set('husky__outbox', '["compliance/2026-03-02"]');
  assert.deepEqual(await app.restore(Object.fromEntries(old.storage)), RESTORED);
  assert.deepEqual(training(app), training(old));
  assert.equal(app.get('compliance')[MON].status, 'complete');
  assert.deepEqual(['husky__linkedUid', 'husky__outbox'].filter(k => app.storage.has(k)), []);
  assert.deepEqual(Array.from(app.storage.keys()).filter(k => k.startsWith('husky_husky_')), []);
});

test('a file that is not a backup, or is damaged, changes nothing', async () => {
  const keys = (await trained()).call('snapshotLocalData');
  const app = await trained();
  const before = Array.from(app.storage);
  const bad = {
    'not JSON': '{"keys": {',
    'empty': {}, 'a list': [], 'no items': { keys: {} },
    'some other app\'s file': { name: 'x', theme: 'dark' },
    'names from both formats': { ...keys, husky_events: '[]' },
    'only bookkeeping': { husky__outbox: '[]' },
    'a value that is not text': { ...keys, events: [] },
    'a history cut short': { ...keys, compliance: '{"2026-03-02":' },
    'a history of the wrong kind': { ...keys, compliance: '[]' },
    'device-only names': { ...keys, _linkedUid: '"x"' }
  };
  for(const [name, file] of Object.entries(bad)){
    const said = await app.restore(file);
    assert.match(said[0], /not a valid backup|does not look like/, name);
    assert.deepEqual(Array.from(app.storage), before, name);
  }
  assert.deepEqual(await app.restore({ keys: { events: '[]' } }, false), [], 'cancelled');
  assert.deepEqual(Array.from(app.storage), before);
});

test('running out of space puts the previous data back', async () => {
  const app = await trained();
  const before = training(app);
  const big = Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['check:2026-02-' + String(i % 28 + 1).padStart(2, '0'), '["' + i + '"]']));
  const real = app.storage.set;
  app.storage.set = function(k, v){
    if(k === 'husky_check:2026-02-09' && v.length) throw new Error('full');
    return real.call(this, k, v);
  };
  app.expectErrors();
  const said = await app.restore({ keys: big });
  assert.match(said[0], /Your previous data was put back/);
  assert.deepEqual(training(app), before);
});

test('signed in, a restore queues what changed and what went, and nothing else', async () => {
  const app = await trained();
  app.storage.set('husky__linkedUid', '"player"');
  const keys = app.call('snapshotLocalData');
  delete keys['check:' + MON];
  keys.events = JSON.stringify([{ id: 'ev_1', name: 'Regionals', type: 'Tournament', start: '2026-04-04', end: '2026-04-05', prepDays: 2, recoveryDays: 1 }]);
  await app.restore({ keys });
  assert.deepEqual(JSON.parse(app.storage.get('husky__outbox')).sort(), ['days-2026-03/check:' + MON, 'events/ev_1']);
});
