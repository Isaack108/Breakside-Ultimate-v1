'use strict';
// Repeat sprints before the season: who gets them, on which days, and how many sets. Also that
// shuttles are planned for nobody. The rules are change 16 in docs/research/change-plan.md.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-04-06', START = '2025-09-01';
const PICKUP = 2, MEDIUM = 3, HIGH = 4;
const REPEATS = 'b1', POINTS = ['b20', 'b22'], TURNING = ['b2', 'b8', 'b9', 'b21'];
const add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const [TUE, WED, THU, FRI, SAT, SUN] = [1, 2, 3, 4, 5, 6].map(n => add(MON, n));
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
// The morning of the week's repeat sprints, with every day before them done.
const toRepeats = async (opts, setup = async () => {}) => {
  const app = await open(opts);
  await setup(app);
  const day = repeatDays(await app.openWeek(MON))[0];
  await app.liveThrough(MON, add(day, -1), () => true);
  await goTo(app, day);
  assert.deepEqual(repeatDays(await app.openWeek(MON)), [day], 'still that day once it comes');
  return { app, day };
};
const DAILY = { p:8, d:8, status:'complete', op:4, od:4, sp:2, sd:2, vp:2, vd:2, acc:true, land:true };
const CLEAN = [{ id: 'clean', date: add(MON, -20), season: 'offseason', landing: { by: 'partner', drills: { snap: true, broad: true, hop: true, bound: true, stop: true }, box: null } }];
const BEFORE_REPEATS = ['r27', 'r29', 'r25', 'r31', 'r9'];
// `did` maps days before this Monday to the exercises ticked on them.
async function open({ tier = 'advanced', phase = 'preseason', did = {}, tests = CLEAN, weeks = 24, inBuild = 8, empty = 0, storage, now = MON, ...settings } = {}){
  const compliance = {}, extra = {};
  for(let i = 1; i <= weeks * 7; i++) compliance[add(MON, -i)] = i <= empty ? { p: 8, d: 0, status: 'missed' } : DAILY;
  const all = tier === 'build' ? { 6: BEFORE_REPEATS, 13: BEFORE_REPEATS, ...did } : did;
  for(const [ago, ids] of Object.entries(all)){
    const date = add(MON, -ago), color = id => id[0] === 'b' ? 'blue' : 'red';
    extra['plan:' + date] = { v: 2, scale: 1, tier, counts: {}, prehab: [], rest: false,
      rows: ids.map(id => ({ slotKey: 'x:' + id, exId: id, color: color(id), catKey: 'x', occurrence: 0, orderRank: 0, orderIndex: 1 })) };
    extra['check:' + date] = ids.map(id => 'x:' + id);
  }
  return openApp({ now: now + 'T09:00', storage, seed: storage ? {} : { compliance, tests, progressionStart: START, ...extra,
    settings2: { tier, seasonPhase: phase, foundationStart: START, checklistDateKeyedSince: START, ...(tier === 'build' ? { buildSince: add(MON, -7 * inBuild) } : { tierUnlockedAt: '2026-01-05' }), ...settings } } });
}
const rows = (w, date) => w.rowsByDate[date] || [];
const ids = (w, date) => rows(w, date).map(r => r.ex.id);
const allIds = w => w.days.flatMap(d => ids(w, d.dateStr));
const daysWith = (w, list) => w.days.filter(d => rows(w, d.dateStr).some(r => list.includes(r.ex.id))).map(d => d.dateStr);
const repeatDays = w => daysWith(w, [REPEATS]);
const rowOf = (w, date) => rows(w, date).find(r => r.ex.id === REPEATS);
// What the card says to do.
const card = (app, w, date) => {
  const d = w.days.find(x => x.dateStr === date);
  app.call('annotateRows', d, w.rowsByDate[date]);
  return app.call('exerciseRowsHtml', d, [rowOf(w, date)]).match(/hp-ex-meta">(.*?)(?: \(trimmed|(?: · ))/)[1];
};

// ---------- who and when ----------
test('once a week in pre-season, in Advanced and in Build, and never in Foundation or another season', async () => {
  for(const tier of ['advanced', 'build']){
    const w = await (await open({ tier })).openWeek(MON);
    assert.equal(repeatDays(w).length, 1, tier);
    const blue = rows(w, repeatDays(w)[0]).filter(r => r.color === 'blue').map(r => r.ex.id);
    assert.deepEqual(blue, [REPEATS, 'b3'], 'then easy tempo');
    for(const phase of ['offseason', 'inseason']) assert.deepEqual(repeatDays(await (await open({ tier, phase })).openWeek(MON)), [], tier + ' ' + phase);
  }
  assert.ok(!allIds(await (await open({ tier: 'foundation' })).openWeek(MON)).includes(REPEATS));
});

test('30 seconds between 20 m sprints: 2 sets, and 3 after three sessions', async () => {
  const sets = async did => { const w = await (await open({ did })).openWeek(MON); return rowOf(w, repeatDays(w)[0]).ex.vol; };
  assert.equal(await sets({}), '2x(6x20m), 30s rest, 3 min between sets');
  assert.match(await sets({ 4: [REPEATS], 11: [REPEATS] }), /^2x\(6x20m/);
  assert.match(await sets({ 4: [REPEATS], 11: [REPEATS], 18: [REPEATS] }), /^3x\(6x20m/);
  assert.match(await sets({ 43: [REPEATS], 50: [REPEATS], 57: [REPEATS] }), /^2x\(6x20m/, 'more than six weeks ago');
});

test('Build gets them last, a trained week after 5-10-5s could start, and not just before a tournament', async () => {
  const steps = async (inBuild, did) => (await (await open({ tier: 'build', inBuild, did })).openWeek(MON)).days[0].openSteps;
  assert.ok(!(await steps(4)).includes('repeats'));
  assert.ok((await steps(5)).includes('repeats'));
  assert.ok(!(await steps(8, { 6: BEFORE_REPEATS.slice(0, 4), 13: BEFORE_REPEATS.slice(0, 4) })).includes('repeats'), '5-10-5s not done yet');
});

test('the first ones never come in the five days before a tournament, in either stage', async () => {
  for(const tier of ['advanced', 'build']){
    const day = repeatDays(await (await open({ tier })).openWeek(MON))[0];
    for(const [did, expected] of [[{}, false], [{ 4: [REPEATS] }, true]]){
      const app = await open({ tier, did });
      await app.addEvent({ start: add(day, 5), end: add(day, 5), prepDays: 1, recoveryDays: 0 });
      assert.equal(repeatDays(await app.openWeek(MON)).includes(day), expected, tier);
    }
  }
});

// ---------- which days ----------
test('always 48 hours from speed days and hard days, over many schedules', async () => {
  let placed = 0, points = 0;
  const schedules = [[], [[1, MEDIUM]], [[2, MEDIUM]], [[1, MEDIUM], [3, MEDIUM]], [[5, HIGH]], [[2, MEDIUM], [5, HIGH]], [[1, PICKUP], [3, PICKUP]], [[6, HIGH]], [[0, MEDIUM], [6, MEDIUM]]];
  for(const phase of ['preseason', 'inseason']) for(const schedule of schedules){
    const app = await open({ phase });
    for(let week = -1; week <= 2; week++) for(const [n, level] of schedule) if(week >= 0) await app.setGame(add(MON, 7 * week + n), level);
    const days = [], w = [];
    for(let week = 0; week < 2; week++){ const x = await app.openWeek(add(MON, 7 * week)); w.push(x); x.days.forEach(d => days.push({ d, ids: ids(x, d.dateStr), speed: d.counts.red > 0, hard: d.status.meta.blocksHeavy && !d.status.isOff })); }
    days.forEach((x, i) => {
      if(!x.ids.some(id => [REPEATS, ...POINTS].includes(id))) return;
      x.ids.includes(REPEATS) ? placed++ : points++;
      [days[i - 1], x, days[i + 1]].filter(Boolean).forEach(y => assert.ok(!y.speed && !y.hard, phase + ' ' + JSON.stringify(schedule) + ' ' + x.d.dateStr));
      if(!x.ids.includes(REPEATS)) return;
      assert.ok(!x.d.counts.orange && x.d.cls === 'open' && x.d.day !== 'Sunday');
    });
    w.forEach(x => assert.ok(repeatDays(x).length <= 1));
  }
  assert.ok(placed >= 8, 'placed ' + placed);
  assert.ok(points >= 4, 'point-length repeats ' + points);
});

test('with practice on Tuesday and Thursday speed day wins, and the week has none', async () => {
  const app = await open();
  await app.setGame(TUE, MEDIUM); await app.setGame(THU, MEDIUM);
  const w = await app.openWeek(MON);
  assert.deepEqual(repeatDays(w), []);
  assert.ok(w.days.some(d => d.counts.red > 0));
});

test('no jumps on the same day', async () => {
  const app = await open({ tier: 'build' }), w = await app.openWeek(MON), day = repeatDays(w)[0];
  assert.ok(!rows(w, day).some(r => r.catKey === 'build_jumps'));
  assert.ok(daysWith(w, ['r27', 'r28']).length >= 1);
});

test('a hard day added next to them takes them out, and speed stays off the day after ones already done', async () => {
  const { app, day } = await toRepeats();
  await app.tick(day, r => r.ex.id === 'g15');
  await app.setGame(add(day, 1), HIGH);
  assert.ok(!ids(await app.openWeek(MON), day).includes(REPEATS));
  const { app: done, day: at } = await toRepeats();
  await done.tick(at, r => r.ex.id === REPEATS);
  const red = await Promise.all([-1, 1].map(n => done.call('repeatsBeside', add(at, n))));
  assert.deepEqual(red, [true, true]);
  // Everything before it is marked off, so speed day has to find a new place.
  for(let date = MON; date < at; date = add(date, 1)) await done.markOff(date);
  const w = await done.openWeek(MON), i = w.days.findIndex(d => d.dateStr === at);
  assert.ok(ids(w, at).includes(REPEATS));
  assert.ok(!(w.days[i + 1].counts.red > 0));
});

test('someone who has not sprinted lately, or is easing back, gets none', async () => {
  const quiet = await open({ weeks: 0 });
  assert.deepEqual(repeatDays(await quiet.openWeek(MON)), []);
  const back = await open({ empty: 20 });
  assert.deepEqual(repeatDays(await back.openWeek(MON)), []);
});

// ---------- less of them ----------
test('a low check-in or a sore spot takes them out, and they are not owed later', async () => {
  for(const answers of ['lighter', 'easy', 'spot']) for(const then of [null, 'off', 'swap']){
    const { app, day } = await toRepeats();
    await app.checkIn(day, answers);
    const w = await app.openWeek(MON), d = w.days.find(x => x.dateStr === day);
    assert.ok(!allIds(w).includes(REPEATS), answers);
    const removed = app.call('removedUnits', d);
    assert.equal(removed.repeats, true, answers);
    if(then === 'swap') await app.call('setDaySubstitution', day, { originalColor: 'blue', originalUnits: d.counts.blue, substituteColor: 'green', substituteUnits: 1, removed });
    if(then === 'off') await app.call('saveDateStatus', day, { level: 0, off: true, removed });
    if(then) assert.ok(!allIds(await app.openWeek(MON)).includes(REPEATS), answers + ' then ' + then);
  }
});

test('changing another day does not bring back what a low check-in took out', async () => {
  for(const tier of ['advanced', 'build']) for(const answers of ['lighter', 'easy', 'spot']){
    // A big game on Saturday puts them on Wednesday. Without it, Friday would have room.
    const { app, day } = await toRepeats({ tier }, a => a.setGame(SAT, HIGH));
    await app.checkIn(day, answers);
    await app.markOff(SAT);
    assert.ok(!allIds(await app.openWeek(MON)).includes(REPEATS), tier + ' ' + answers);
    // Other answers that are still low keep the mark, and so does starting the app again.
    await app.checkIn(day, 'easy');
    const again = await openApp({ now: day + 'T10:00', storage: app.storage });
    assert.ok(!allIds(await again.openWeek(MON)).includes(REPEATS), tier + ' ' + answers + ' reopened');
    // Correcting the check-in to a good one gives the day its sprints back.
    await again.checkIn(day, { feel: 5, freshness: 5 });
    assert.equal(repeatDays(await again.openWeek(MON)).length, 1);
  }
});

test('a deload has about half the sprints', async () => {
  const app = await open({ did: { 4: [REPEATS], 11: [REPEATS], 18: [REPEATS] } });
  let seen = 0;
  for(let week = 0; week < 4; week++){
    const w = await app.openWeek(add(MON, 7 * week)), day = repeatDays(w)[0];
    if(!day) continue;
    assert.match(card(app, w, day), w.deload ? /^1x\(6x20m\), 30s rest$/ : /^3x\(6x20m/);
    if(w.deload) seen++;
  }
  assert.equal(seen, 1);
});

test('limits on sprinting or running take them out, and so does saying another sprint hurts', async () => {
  for(const limits of [{ areas: { speed: 'skip' } }, { areas: { speed: 'easy' } }, { areas: { running: 'easy' } }, { areas: { running: 'skip' } }, { areas: { cutting: 'skip' } }, { areas: { groin: 'skip' } }, { areas: {}, skipEx: [REPEATS] }, { areas: {}, skipEx: ['r25'] }, { areas: {}, skipEx: ['r15'] }]){
    const app = await open();
    await app.setLimits(limits);
    assert.ok(!allIds(await app.openWeek(MON)).includes(REPEATS), JSON.stringify(limits));
  }
});

// ---------- shuttles ----------
test('nobody is given a shuttle, and no menu offers one', async () => {
  for(const tier of ['foundation', 'build', 'advanced']) for(const phase of ['offseason', 'preseason', 'inseason']){
    const app = await open({ tier, phase });
    for(let week = 0; week < 4; week++){
      const w = await app.openWeek(add(MON, 7 * week));
      assert.ok(!allIds(w).some(id => TURNING.includes(id)), tier + ' ' + phase);
      for(const d of w.days){
        app.call('annotateRows', d, w.rowsByDate[d.dateStr]);
        const html = app.call('exerciseRowsHtml', d, w.rowsByDate[d.dateStr]);
        TURNING.forEach(id => assert.ok(!html.includes('value="' + id + '"'), id));
      }
    }
  }
});

test('Advanced keeps its point-length repeats in-season, in its other weeks the bike or tempo', async () => {
  const app = await open({ phase: 'inseason' }), seen = new Set();
  for(let week = 0; week < 6; week++) allIds(await app.openWeek(add(MON, 7 * week))).forEach(id => seen.add(id));
  assert.ok(POINTS.some(id => seen.has(id)));
});

// ---------- saved days ----------
test('a finished day keeps its sprints and sets', async () => {
  const app = await open(), day = repeatDays(await app.openWeek(MON))[0];
  await app.liveThrough(MON, add(day, 1), () => true);
  const w = await app.openWeek(MON), vol = rowOf(w, day).ex.vol;
  await app.call('setSeasonPhase', 'offseason');
  const later = await openApp({ now: add(day, 10) + 'T09:00', storage: app.storage });
  assert.equal(rowOf(await later.openWeek(MON), day).ex.vol, vol);
});
