'use strict';
// Scoring past days, freezing their plans, and what can change them afterwards.
// Records what the app does today; "LOOKS WRONG" marks a probable bug.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp, summarize, idsOn } = require('./load-app.js');

const MON = '2026-03-02', TUE = '2026-03-03', WED = '2026-03-04', THU = '2026-03-05', SAT = '2026-03-07', SUN = '2026-03-08';
const openMonday = () => openApp({ now: MON + 'T09:00' });
const goTo = async (app, time) => { app.setClock(time); await app.noticeNewDay(); };
const statusOf = (app, date) => (app.get('compliance')[date] || {}).status;

test('how a day is scored', async () => {
  const app = await openMonday();
  const score = (prescribed, done, off = false) => app.call('complianceStatus', prescribed, done, off, WED);
  assert.deepEqual([score(10, 10), score(10, 8), score(10, 7), score(10, 1), score(10, 0), score(0, 0), score(10, 0, true)],
    ['complete', 'complete', 'partial', 'partial', 'missed', 'none', 'off']);
  app.set('activities', [{ id: 'a', date: WED, type: 'Run' }]);
  assert.deepEqual([score(10, 0), score(10, 1)], ['external', 'partial']);
});

test('a past day is scored and its exact plan is stored', async () => {
  const app = await openMonday();
  const shown = idsOn(await app.openWeek(MON), MON);
  await app.tick(MON, r => r.color === 'red');
  await goTo(app, TUE + 'T09:00');
  assert.deepEqual(app.stored('compliance'), { [MON]: { p: 11, d: 3, status: 'partial', op: 0, od: 0, sp: 3, sd: 3, vp: 7, vd: 0, acc: true } });
  assert.equal(app.stored('plan:' + MON).rows.map(r => r.exId).join(' '), shown);
});

test('games, practices, pickup, tournaments and days off', async () => {
  const app = await openMonday();
  await app.setGame(MON, 3);                       // practice
  await app.setGame(TUE, 1);                       // casual pickup
  await app.markOff(WED);
  await app.addEvent({ start: SAT, end: SUN });
  await goTo(app, '2026-03-10T09:00');
  assert.equal(statusOf(app, MON), 'played');
  assert.equal(statusOf(app, TUE), 'missed', 'pickup days still have work to tick');
  assert.equal(statusOf(app, WED), 'off');
  assert.deepEqual([statusOf(app, SAT), statusOf(app, SUN)], [undefined, undefined], 'tournament days are never scored');
});

// What a day counts as, once the tournaments around it are taken into account.
const countsAs = (app, date) => (app.call('scoreOn', date) || {}).status;

test('resting before and after a tournament is not a missed session', async () => {
  const app = await openMonday();
  await app.addEvent({ start: SAT, end: SUN });
  await app.tick(MON);
  await goTo(app, WED + 'T18:00');
  await app.tick(WED);
  await goTo(app, '2026-03-10T09:00');
  assert.deepEqual([THU, '2026-03-06', '2026-03-09'].map(d => countsAs(app, d)), ['none', 'none', 'none']);
  assert.deepEqual(app.call('missedLoadMultiplier'), { mult: 1, missed: 0 });
  assert.equal((await app.openWeek('2026-03-09')).days[0].comp.status, 'none');
});

test('adding a tournament after the weekend clears its missed days at once', async () => {
  const app = await openMonday();
  await goTo(app, '2026-03-09T09:00');
  assert.deepEqual([countsAs(app, SAT), countsAs(app, SUN)], ['missed', 'missed']);
  const missed = app.call('missedLoadMultiplier').missed;
  await app.addEvent({ start: SAT, end: SUN });
  assert.deepEqual([THU, '2026-03-06', SAT, SUN].map(d => countsAs(app, d)).filter(s => s === 'missed'), []);
  assert.equal(app.call('missedLoadMultiplier').missed, missed - 4);
  // Entering the same day as a game does so too, when the week is opened.
  const other = await openMonday();
  await goTo(other, '2026-03-09T09:00');
  await other.setGame(SAT, 4);
  await other.openWeek(MON);
  assert.equal(countsAs(other, SAT), 'played');
});

test('only the last 13 days are scored, and never from before the app was installed', async () => {
  const first = await openMonday();
  const app = await openApp({ now: '2026-03-16T09:00', storage: first.storage });
  const scored = Object.keys(app.get('compliance')).sort();
  assert.deepEqual([scored[0], scored.at(-1), scored.length], [TUE, '2026-03-15', 13], 'Monday the 2nd is 14 days ago');
  const fresh = await openApp({ now: '2026-03-16T09:00' });
  assert.deepEqual(fresh.get('compliance'), {});
});

test('ticking a past day late still counts', async () => {
  const app = await openMonday();
  await goTo(app, TUE + 'T09:00');
  assert.equal(statusOf(app, MON), 'missed');
  await app.tick(MON);
  await app.openWeek(MON);
  assert.equal(statusOf(app, MON), 'complete');
});

test('later changes do not rewrite a finished day', async () => {
  const app = await openMonday();
  await app.tick(MON);
  await goTo(app, THU + 'T09:00');
  const before = await app.openWeek(MON);
  const score = app.get('compliance');
  await app.setLimits({ areas: { hinge: 'skip', speed: 'skip' } });
  await app.setGame('2026-03-06', 5);
  app.set('settings.seasonPhase', 'inseason');
  app.set('settings.tier', 'advanced');
  const after = await app.openWeek(MON);
  for(const d of [MON, TUE, WED]) assert.equal(idsOn(after, d), idsOn(before, d));
  assert.deepEqual(app.get('compliance'), score);
  assert.notDeepEqual(summarize(after).slice(3), summarize(before).slice(3), 'the days ahead did change');
});

test('ticking anything freezes today; until then it follows changes', async () => {
  const withGameTomorrow = async started => {
    const app = await openMonday();
    if(started) await app.tick(MON, r => r.ex.id === 'r15');
    await app.setGame(TUE, 4);
    return summarize(await app.openWeek(MON))[0];
  };
  // Its stops and cuts go, because tomorrow is a hard day (see hard-days.test.js).
  assert.equal(await withGameTomorrow(true), 'Mon open: red 1, skill 1 +ankle');
  assert.equal(await withGameTomorrow(false), 'Mon rest: -');
});

test('opening past weeks that are out of range, or future weeks, writes nothing', async () => {
  const first = await openMonday();
  const app = await openApp({ now: '2026-04-15T09:00', storage: first.storage });
  const before = Array.from(app.storage);
  await app.openWeek(MON);
  await app.openWeek('2026-04-20');
  assert.deepEqual(Array.from(app.storage), before);
});

test('opening a recent week does write: it re-scores a past day whose setting changed', async () => {
  const app = await openMonday();
  await goTo(app, THU + 'T09:00');
  await app.markOff(MON);
  assert.equal(app.stored('compliance')[MON].status, 'missed', 'not re-scored yet');
  assert.equal(app.stored('plan:' + MON), undefined, 'its frozen plan was dropped');
  await app.openWeek(MON);
  assert.equal(app.stored('compliance')[MON].status, 'off');
});

test('a finished day marked off and back on is the same day', async () => {
  // Two taps on the same button. An injury limit added since leaves it alone.
  const app = await openMonday();
  await goTo(app, WED + 'T18:00');
  await app.tick(WED);
  await goTo(app, THU + 'T09:00');
  const done = idsOn(await app.openWeek(MON), WED), plan = app.stored('plan:' + WED), score = app.get('compliance')[WED];
  await app.setLimits({ areas: { hinge: 'skip' } });
  await app.markOff(WED);
  await app.openWeek(MON);
  assert.equal(statusOf(app, WED), 'off');
  assert.equal(app.stored('plan:' + WED), undefined);
  await app.markOff(WED);
  assert.equal(done, 'g16 o23 o25 o27 o9 g1 g2');
  assert.equal(idsOn(await app.openWeek(MON), WED), done);
  assert.deepEqual(app.stored('plan:' + WED), plan);
  assert.deepEqual(app.stored('daystatus2:' + WED), { level: 0, off: false });
  assert.deepEqual(app.get('compliance')[WED], score);
});

test('unlocking a day you trained keeps the workout', async () => {
  const afterUnlock = async (locked, when) => {
    const app = await openMonday();
    const w = await app.openWeek(MON);
    if(locked) await app.call('lockDay', MON, w.days[0], w.rowsByDate[MON]);
    await app.tick(MON);
    await app.setGame(TUE, 4);
    if(locked && when === MON) await app.call('unlockDay', MON);
    await goTo(app, TUE + 'T09:00');
    await app.openWeek(MON);
    if(locked && when === TUE) await app.call('unlockDay', MON);
    const after = await app.openWeek(MON);
    const { p, d, status } = app.get('compliance')[MON];
    return [summarize(after)[0], { p, d, status }];
  };
  const kept = ['Mon open: red 5, skill 1 +ankle', { p: 11, d: 11, status: 'complete' }];
  for(const [locked, when] of [[false], [true, MON], [true, TUE]]) assert.deepEqual(await afterUnlock(locked, when), kept);
});

test('a past day that was locked and missed keeps its workout when unlocked', async () => {
  const app = await openMonday();
  const w = await app.openWeek(MON);
  await app.call('lockDay', MON, w.days[0], w.rowsByDate[MON]);
  await goTo(app, TUE + 'T09:00');
  const plan = app.stored('plan:' + MON);
  await app.call('unlockDay', MON);
  assert.deepEqual(app.stored('plan:' + MON), plan);
});

// ---- signed in: past days wait for the player's history ----
const linked = storage => { storage.set('husky__linkedUid', '"player"'); return storage; };
const savedResults = app => Array.from(app.storage.keys()).filter(k => /^husky_(compliance|plan:|_outbox)/.test(k)).sort();

test('a past plan worked out before the history has loaded is not kept when the day is marked off', async () => {
  const first = await openMonday();
  const app = await openApp({ now: WED + 'T09:00', storage: linked(first.storage) });
  await app.historyArrives('cache');
  await app.openWeek(MON);
  await app.markOff(MON);
  assert.deepEqual([app.call('historyMode'), app.stored('daystatus2:' + MON)], ['preview', { level: 0, off: true }]);
});

test('a signed-in device unused for two weeks scores nothing before its history has loaded', async () => {
  const first = await openMonday();
  const app = await openApp({ now: '2026-03-16T09:00', storage: linked(first.storage) });
  await app.openWeek(MON);
  await app.openWeek('2026-03-09');
  assert.deepEqual(app.get('compliance'), {});
  assert.deepEqual(savedResults(app), []);
  assert.equal(app.call('historyMode'), 'wait');
});

test('from the offline copy, past days are scored on screen but not saved or queued', async () => {
  const first = await openMonday();
  const app = await openApp({ now: '2026-03-16T09:00', storage: linked(first.storage) });
  await app.historyArrives('cache');
  assert.equal(Object.values(app.get('compliance')).filter(c => c.status === 'missed').length > 5, true);
  assert.deepEqual(savedResults(app), []);
});

test('once the server confirms the history, past days are scored and saved', async () => {
  const first = await openMonday();
  const app = await openApp({ now: '2026-03-16T09:00', storage: linked(first.storage) });
  await app.historyArrives('cache');
  await app.historyArrives('server');
  const withoutAccount = await openApp({ now: '2026-03-16T09:00', storage: new Map((await openMonday()).storage) });
  assert.deepEqual(app.stored('compliance'), withoutAccount.stored('compliance'));
  assert.equal(savedResults(app).filter(k => k.startsWith('husky_plan:')).length, 13);
  const outbox = JSON.parse(app.storage.get('husky__outbox'));
  assert.ok(outbox.includes('compliance/2026-03-10') && outbox.includes('days-2026-03/plan:2026-03-10'));
});

test('ticking a past day before the server has answered still keeps the plan it was ticked on', async () => {
  const first = await openMonday();
  const app = await openApp({ now: TUE + 'T09:00', storage: linked(first.storage) });
  await app.historyArrives('cache');
  const shown = idsOn(await app.openWeek(MON), MON);
  await app.tick(MON);
  assert.equal(app.stored('plan:' + MON).rows.map(r => r.exId).join(' '), shown);
  assert.equal(app.stored('compliance'), undefined);
});

test('Advanced does not unlock on results that have not been confirmed', async () => {
  const app = await openMonday();
  app.set('Sync.loaded', 'cache');
  linked(app.storage);
  assert.equal(await app.call('maybeAutoUnlockTier'), false);
});

// ---- the gates to Build and Advanced ----
const YES = { snap: true, broad: true, hop: true, bound: true, stop: true }, BOX = { box2: true, box1: true };
const PASSED = { id: 't', date: '2026-03-01', landing: { by: 'partner', drills: YES, box: BOX } };
// The app with `n` trained weeks behind it and one set of test results.
// Days with Build's one-leg jumps, which Advanced also asks for.
const JUMPED = Object.fromEntries(['2026-02-24', '2026-02-17', '2026-02-10', '2026-02-03'].flatMap(date => [['check:' + date, ['x']],
  ['plan:' + date, { v: 2, scale: 1, tier: 'build', counts: { red: 1 }, prehab: [], rest: false, rows: [{ slotKey: 'x', exId: 'r29', color: 'green', catKey: 'build_jumps', occurrence: 0, orderRank: 0, orderIndex: 1 }] }]]));
async function atGate(n, results = PASSED){
  const app = await openApp({ now: MON + 'T09:00', seed: JUMPED });
  app.set('settings.foundationStart', '2025-06-02');
  // Two lifting days a week.
  app.set('compliance', Object.fromEntries(Array.from({ length: n }, (_, i) => [0, 2].map(day =>
    [app.call('addDays', MON, day - 7 * (i + 1)), { p: 10, d: 8, status: 'complete', op: 5, od: 5, land: true }])).flat()));
  app.set('tests', [results]);
  return app;
}

test('Build needs 8 trained weeks, and Advanced 16 with 8 of them in Build', async () => {
  const unlocks = async n => (await atGate(n)).call('maybeAutoUnlockTier');
  assert.deepEqual([await unlocks(7), await unlocks(12), await unlocks(30)], [false, 'build', 'build']);
  const next = async (n, inBuild) => {
    const app = await atGate(n);
    app.set('settings.tier', 'build');
    app.set('settings.buildSince', app.call('addDays', MON, -7 * inBuild));
    return app.call('maybeAutoUnlockTier');
  };
  assert.deepEqual([await next(15, 15), await next(16, 7), await next(16, 8)], [false, false, 'advanced']);
});

test('a stage earned at the end of a season waits for the easy weeks and the return after them', async () => {
  const app = await atGate(12);
  app.set('settings.seasons', [{ start: '2025-12-01', end: app.call('addDays', MON, -1) }]);
  assert.equal(await app.call('maybeAutoUnlockTier'), false);
  app.set('settings.seasons', []);
  assert.equal(await app.call('maybeAutoUnlockTier'), 'build');
});

test('16 trained weeks are not enough without a landing check, box drills included', async () => {
  const inBuild = async results => { const app = await atGate(20, results); app.set('settings.tier', 'build'); app.set('settings.buildSince', '2025-10-01'); return app.call('maybeAutoUnlockTier'); };
  assert.equal(await inBuild(PASSED), 'advanced');
  for(const missing of [{ landing: null }, { landing: { drills: YES, box: null } }, { landing: { drills: { ...YES, hop: false }, box: BOX } }, { landing: { drills: YES, box: { ...BOX, box1: false } } }]){
    assert.equal(await inBuild({ ...PASSED, ...missing }), false, JSON.stringify(missing));
  }
});

test('a player already in Advanced stays there', async () => {
  const app = await atGate(10);
  app.set('settings.tier', 'advanced');
  await app.openWeek(MON);
  await app.call('maybeAutoUnlockTier');
  assert.equal(app.get('settings.tier'), 'advanced');
});

test('every guide gives the weeks for Build and Advanced', () => {
  const fs = require('node:fs'), path = require('node:path');
  const root = path.join(__dirname, '..');
  const read = f => fs.readFileSync(path.join(root, f), 'utf8');
  for(const f of ['js/ui/progress.js', 'js/ui/progress-pages.js', 'js/ui/how-it-works.js', 'README.md']) assert.doesNotMatch(read(f), /(?<!4–)\b10[ -]weeks?\b/, f);
  for(const f of ['js/ui/how-it-works.js', 'README.md']){
    const text = read(f).replace(/<[^>]+>|\*\*/g, '');
    assert.match(text, /Build(:| \|) 8\b/, f);
    assert.match(text, /Advanced(:| \|) 16\b[^|<]{0,20}, at least 8 of them in Build/, f);
  }
});
