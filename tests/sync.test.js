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
  assert.equal(await app.configAt('breakside-ultimate-v1.web.app', '404'), null);
  assert.equal(await app.configAt('breakside-ultimate-v1.web.app', { ...live, projectId: 'someone-else' }), null);
  assert.equal(await app.configAt('localhost', live), null, 'development never reaches real data');
});

test('a preview of a pull request never reaches real data', async () => {
  // Previews are served by the same Firebase project, so they can be offered its settings.
  const live = { apiKey: 'key', authDomain: 'breakside-ultimate-v1.firebaseapp.com', projectId: 'breakside-ultimate-v1' };
  for(const host of ['breakside-ultimate-v1--pr-58-a1b2c3d4.web.app', 'breakside-ultimate-v1--pr-58-a1b2c3d4.firebaseapp.com',
    'breakside-ultimate-v1.web.app.example.com', 'web.app', '']){
    const app = await openApp({ now: NOW });
    assert.equal(await app.configAt(host, live), null, host);
    app.storage.set('husky__firebaseConfig', JSON.stringify(live));
    assert.equal(await app.configAt(host, null), null, host + ', with a saved copy');
  }
});

test('previews are only for this repository, are never signed in to, and never replace the live site', () => {
  const read = f => fs.readFileSync(path.join(ROOT, '.github/workflows', f), 'utf8').replace(/^\s*#.*$/gm, '');
  const preview = read('preview.yml'), runs = preview.match(/firebase-tools@\S+ \S+/g);
  assert.deepEqual(runs.map(r => r.split(' ')[1]), ['hosting:channel:deploy', 'hosting:channel:delete']);
  assert.ok(preview.includes('--no-authorized-domains'), 'Google sign-in stays off');
  assert.ok(!/pull_request_target|channelId|\blive\b/.test(preview));
  const jobs = preview.split(/^jobs:$/m)[1].split(/^  \w+:$/m).slice(1);
  assert.equal(jobs.length, 2);
  assert.ok(jobs[0].includes("github.event.pull_request.state == 'open'"), 'a closed pull request gets no preview');
  for(const job of jobs){
    assert.ok(job.includes('github.event.pull_request.head.repo.full_name == github.repository'), 'no forks');
    assert.ok(job.includes("contains(github.event.pull_request.labels.*.name, 'sign-off')"), 'only with the label');
    // The step with the key runs Firebase's tool and none of the pull request's own scripts.
    const [withKey, ...more] = job.split(/^      - /m).filter(step => step.includes('secrets.'));
    assert.equal(more.length, 0);
    assert.ok(!/\bnode |npm |firebase\.json/.test(withKey));
  }
  assert.ok(preview.includes('delete c.hosting.predeploy') && preview.includes('--config firebase.preview.json'));
  // One version of Firebase's tool everywhere.
  const version = read('deploy.yml').match(/firebaseToolsVersion: (\S+)/)[1];
  for(const r of runs) assert.ok(r.startsWith('firebase-tools@' + version + ' '), r);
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

// ---------- what is left from Strava ----------
const EMPTY_KEYS = { stravaClientId: '', stravaProxy: '', stravaToken: '', stravaTokenExp: 0, stravaRefresh: '', stravaLastSync: null };
const KEYS = { ...EMPTY_KEYS, stravaClientId: '123', stravaToken: 'secret', stravaTokenExp: 1770000000, stravaRefresh: 'secret2', stravaLastSync: '2026-03-01' };
const PLAYER = { tier: 'foundation', seasonPhase: 'offseason', bodyweight: 150, foundationStart: '2026-01-05', somethingNewer: { a: 1 } };
const stravaIn = settings => Object.keys(settings).filter(k => /strava/i.test(k));

test('saved Strava keys are deleted when the app opens, and the other settings stay', async () => {
  const app = await openApp({ now: NOW, seed: { settings2: { ...PLAYER, ...KEYS } } });
  assert.deepEqual(stravaIn(app.stored('settings2')), []);
  assert.deepEqual(stravaIn(app.get('settings')), []);
  for(const [k, v] of Object.entries(PLAYER)) assert.deepEqual(app.stored('settings2')[k], v, k);
});
test('signed in, only the Strava keys are queued to go from the cloud', async () => {
  const app = await linkedApp({ settings2: PLAYER });
  app.storage.set('husky_settings2', JSON.stringify({ ...app.stored('settings2'), ...KEYS }));
  await app.call('loadSettings');
  assert.deepEqual(outbox(app), Object.keys(KEYS).map(k => 'settings2/' + k).sort());
});
test('restoring an old backup does not bring the Strava keys back', async () => {
  const app = await openApp({ now: NOW, seed: { settings2: PLAYER } });
  const keys = { settings2: JSON.stringify({ ...PLAYER, bodyweight: 170, ...KEYS }), 'check:2026-03-02': '["a"]' };
  await app.restore({ app: 'husky-pipeline', version: 1, keys });
  assert.equal(app.stored('settings2').bodyweight, 170);
  assert.deepEqual(stravaIn(app.stored('settings2')), []);
});
test('copies kept on this device lose their Strava keys and nothing else', async () => {
  const app = await openApp({ now: NOW, seed: { settings2: PLAYER } });
  const old = { savedAt: '2026-01-01', keys: { settings2: JSON.stringify({ ...PLAYER, ...KEYS }), 'check:2026-01-02': '["a"]' } };
  const broken = '{"tier":"build","stravaToken":"se\\"cret","stravaTokenExp":177,"bodyweight":150,"stravaRefresh":"cut of';
  app.storage.set('husky__backup_pre-sync', JSON.stringify(old));
  app.storage.set('husky__backup_pre-import', JSON.stringify({ keys: { settings2: broken } }));
  app.storage.set('husky__corrupt_settings2_1', broken);
  app.storage.set('husky__corrupt_events_1', '[{');
  const noSettings = JSON.stringify({ keys: { activities: '[{"id":"st_1","source":"strava"}]' } });
  app.storage.set('husky__backup_other', noSettings);
  await app.call('loadSettings');
  const kept = JSON.parse(app.storage.get('husky__backup_pre-sync'));
  assert.deepEqual(JSON.parse(kept.keys.settings2), PLAYER);
  assert.deepEqual({ ...kept, keys: { ...kept.keys, settings2: 0 } }, { ...old, keys: { ...old.keys, settings2: 0 } });
  const cleaned = '{"tier":"build","stravaToken":"","stravaTokenExp":"","bodyweight":150,"stravaRefresh":""';
  assert.equal(app.storage.get('husky__corrupt_settings2_1'), cleaned);
  assert.equal(JSON.parse(app.storage.get('husky__backup_pre-import')).keys.settings2, cleaned);
  assert.equal(app.storage.get('husky__corrupt_events_1'), '[{');
  assert.equal(app.storage.get('husky__backup_other'), noSettings);
});
test('empty Strava keys from a device on the previous version cause no save', async () => {
  // It writes them back with every setting it saves, so the two would take turns.
  const app = await linkedApp({ settings2: PLAYER });
  app.storage.set('husky_settings2', JSON.stringify({ ...app.stored('settings2'), ...EMPTY_KEYS }));
  await app.call('loadSettings');
  assert.deepEqual(outbox(app), []);
  assert.deepEqual(stravaIn(app.get('settings')), []);
});
test('deleting this device\'s data leaves nothing of the player\'s, and keeping it only unlinks the device', async () => {
  const seed = { overload: { '2026-03-02': { 'Monday:orange:hinge:0': { exId: 'o1', w: 200, reps: 5 } } }, settings2: { tier: 'advanced', bodyweight: 150 } };
  const wiped = await openApp({ now: NOW, seed, storage: new Map(Object.entries({
    husky__deleting: JSON.stringify({ step: 'cleanup', wipe: true }), husky__linkedUid: '"player"', husky__backup_other: '{"keys":{}}'
  })) });
  assert.deepEqual([...wiped.storage.keys()].filter(k => /linkedUid|backup|deleting|overload/.test(k)), []);
  assert.notEqual(wiped.stored('settings2').bodyweight, 150);
  // Kept: only the link to the account goes.
  const kept = await openApp({ now: NOW, seed, storage: new Map(Object.entries({
    husky__deleting: JSON.stringify({ step: 'cleanup', wipe: false }), husky__linkedUid: '"player"', husky__outbox: '["other/x"]'
  })) });
  assert.equal(kept.stored('settings2').bodyweight, 150);
  assert.ok(kept.stored('overload')['2026-03-02']);
  assert.deepEqual([...kept.storage.keys()].filter(k => /linkedUid|outbox|deleting/.test(k)), []);
});

test('nothing the app publishes contacts Strava', () => {
  const files = Array.from(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').matchAll(/'([\w./-]+\.(?:js|html))'/g), m => m[1]).filter(f => !f.startsWith('vendor/'));
  assert.ok(files.length > 40);
  assert.deepEqual(files.filter(f => /strava\.com|strava-proxy/i.test(fs.readFileSync(path.join(ROOT, f), 'utf8'))), []);
});
