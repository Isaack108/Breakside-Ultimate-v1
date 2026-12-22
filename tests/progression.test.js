'use strict';
// The 4-week strength wave: which week it is, what pauses it, what it changes.
// Records what the app does today; "LOOKS WRONG" marks a probable bug.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-03-02';
const MONDAYS = [MON, '2026-03-09', '2026-03-16', '2026-03-23', '2026-03-30', '2026-04-06'];
const openMonday = (seed) => openApp({ now: MON + 'T09:00', seed });
const waveWeeks = app => MONDAYS.map(m => app.call('getProgressionWeek', m));
const everything = () => true, nothing = () => false;

test('effort and volume for each week of the wave', async () => {
  const app = await openMonday();
  assert.deepEqual([1, 2, 3, 4].map(n => app.call('getRPETargetForWeek', n).label), ['RPE 6-7', 'RPE 7-8', 'RPE 8-9', 'RPE 6-7']);
  const full = { orange: 1, red: 1, blue: 1, skill: 1 };
  assert.deepEqual([1, 2, 3, 4].map(n => app.call('getProgressionMultipliers', n)), [full, full, full, { orange: 0.6, red: 0.7, blue: 0.85, skill: 1 }]);
});

test('weeks still ahead are assumed to go to plan', async () => {
  const app = await openMonday();
  assert.deepEqual(waveWeeks(app), [1, 2, 3, 4, 1, 2]);
  assert.equal(app.call('getProgressionWeek', '2026-02-16'), 1, 'before the start is week 1');
});

test('the wave runs Monday to Sunday, whatever day it started', async () => {
  const app = await openApp({ now: '2026-03-08T09:00' });     // installed on a Sunday
  assert.equal(app.get('progressionStart'), '2026-03-08');
  assert.deepEqual(['2026-03-08', '2026-03-09'].map(d => app.call('getProgressionWeek', d)), [1, 2]);
});

test('training every session: weeks advance, and lifts change only with a new wave', async () => {
  const app = await openMonday();
  await app.liveThrough(MON, '2026-04-05', everything);
  assert.deepEqual(waveWeeks(app), [1, 2, 3, 4, 1, 2]);
  const mainLift = [];
  for(const m of MONDAYS.slice(0, 5)){
    const w = await app.openWeek(m);
    mainLift.push(w.rowsByDate[app.call('addDays', m, 2)].find(r => r.color === 'orange').ex.id);
  }
  assert.deepEqual(mainLift, ['o1', 'o1', 'o1', 'o1', 'o2']);
});

test('a week of ignored sessions pauses the wave', async () => {
  const app = await openMonday();
  await app.liveThrough(MON, '2026-03-08', nothing);
  await app.liveThrough('2026-03-09', '2026-03-09', everything);
  assert.deepEqual(waveWeeks(app), [1, 1, 2, 3, 4, 1]);
});

test('skipping only the lifts pauses the wave even if everything else is done', async () => {
  const app = await openMonday();
  await app.liveThrough(MON, '2026-03-09', r => r.color !== 'orange');
  assert.equal(app.call('getProgressionWeek', '2026-03-09'), 1);
});

test('half of the week\'s lift exercises is enough; just under half is not', async () => {
  const app = await openApp({ now: '2026-03-10T09:00' });
  const nextWeekAfter = (done, prescribed) => {
    app.set('progressionStart', MON);
    app.set('compliance', { '2026-03-04': { p: 12, d: done, status: 'partial', op: prescribed, od: done } });
    app.set('progPauseMemo', {}); app.set('progWeekMemo', {});
    return app.call('getProgressionWeek', '2026-03-09');
  };
  assert.deepEqual([nextWeekAfter(6, 12), nextWeekAfter(5, 12)], [2, 1]);
});

test('a week marked off entirely pauses the wave; three days off do not', async () => {
  const afterDaysOff = async n => {
    const app = await openMonday();
    for(let i = 0; i < n; i++) await app.markOff(app.call('addDays', MON, i));
    await app.liveThrough(MON, '2026-03-09', everything);
    return app.call('getProgressionWeek', '2026-03-09');
  };
  assert.deepEqual([await afterDaysOff(3), await afterDaysOff(7)], [2, 1]);
});

test('one tournament weekend holds the wave for two weeks, because the Monday recovery day counts', async () => {
  const app = await openMonday();
  await app.addEvent({ start: '2026-03-14', end: '2026-03-15' });
  assert.deepEqual(waveWeeks(app), [1, 2, 2, 2, 3, 4]);
});

test('LOOKS WRONG: weeks the app was not opened count as trained', async () => {
  // Only the last 13 days can be scored, and a week with no scores is treated as
  // done. Five weeks away with no training lands on the deload week.
  const first = await openMonday();
  const app = await openApp({ now: '2026-04-08T09:00', storage: first.storage });
  assert.equal(app.call('getProgressionWeek', '2026-04-08'), 4);
});

test('LOOKS WRONG: lifts logged as an outside activity pause the wave and count as 0% done', async () => {
  // The README says a logged activity is evidence the session happened. It does
  // stop the day counting as missed, but not these two.
  const app = await openMonday();
  app.set('activities', ['2026-03-04', '2026-03-06'].map((date, i) => ({ id: 'a' + i, date, type: 'Weights', min: 60 })));
  await app.liveThrough(MON, '2026-03-09', r => r.color !== 'orange' && r.color !== 'green');
  const wed = app.get('compliance')['2026-03-04'];
  assert.deepEqual(wed, { p: 9, d: 0, status: 'external', op: 6, od: 0 });
  assert.equal(app.call('getProgressionWeek', '2026-03-09'), 1);
});
