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

test('training every session: weeks advance, and only Advanced lifts change with a new wave', async () => {
  const mainLift = {};
  for(const tier of ['foundation', 'advanced']){
    const app = await openMonday();
    app.set('settings.tier', tier);
    await app.liveThrough(MON, '2026-04-05', everything);
    assert.deepEqual(waveWeeks(app), [1, 2, 3, 4, 1, 2]);
    mainLift[tier] = [];
    for(const m of MONDAYS.slice(0, 5)){
      const w = await app.openWeek(m);
      mainLift[tier].push(w.rowsByDate[app.call('addDays', m, 2)].find(r => r.color === 'orange').ex.id);
    }
  }
  assert.deepEqual(mainLift, { foundation: Array(5).fill('o23'), advanced: ['o20', 'o20', 'o20', 'o20', 'o21'] });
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

// ---------- time away ----------
// The rules are change 5 in docs/research/change-plan.md, plus the owner's rule
// about weeks without lifting in docs/decisions.md.
const LIFTED = { p: 10, d: 10, status: 'complete', op: 6, od: 6 };
const RAN = { p: 10, d: 5, status: 'partial', op: 0, od: 0 };
const PLAYED = { p: 3, d: 3, status: 'played', op: 0, od: 0 };
const MISSED = { p: 10, d: 0, status: 'missed', op: 6, od: 0 };
const OFF = { p: 0, d: 0, status: 'off', op: 0, od: 0 };
// The app at 9:00 on `now`, with these days on record since `start`.
async function withDays(now, days, start = MON){
  const app = await openApp({ now: now + 'T09:00', seed: { progressionStart: start, settings2: { foundationStart: start, checklistDateKeyedSince: start } } });
  app.set('compliance', days);
  app.call('clearProgressionMemo');
  return app;
}
// Day 0 is MON.
function day(n){
  const d = new Date(2026, 2, 2 + n), two = x => String(x).padStart(2, '0');
  return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
}
const onDays = (record, ...ns) => Object.fromEntries(ns.map(n => [day(n), record]));
const waveOn = (app, n) => app.call('getProgressionWeek', day(n));

test('weeks the app was not opened do not count as trained: after five weeks away the wave is at week 1', async () => {
  const first = await openMonday();
  const app = await openApp({ now: '2026-04-08T09:00', storage: first.storage });
  assert.equal(app.call('getProgressionWeek', '2026-04-08'), 1);
  assert.equal(app.call('getProgressionWeek', '2026-04-15'), 2, 'the weeks ahead go to plan again');
});

test('coming back to a heavy week: a month away restarts the wave with the same lifts', async () => {
  const app = await openMonday();
  await app.liveThrough(MON, '2026-03-15', everything);
  assert.equal(waveOn(app, 14), 3, 'week 3, RPE 8-9, was next');
  const lifts = w => w.days.flatMap(d => w.rowsByDate[d.dateStr]).filter(r => r.color === 'orange').map(r => r.ex.id);
  const before = await app.openWeek(MON);
  const back = await openApp({ now: '2026-04-13T09:00', storage: app.storage });
  const week = await back.openWeek('2026-04-13');
  assert.equal(week.progWeek, 1);
  assert.deepEqual(lifts(week), lifts(before));
  assert.deepEqual(lifts(await back.openWeek(MON)), lifts(before), 'the weeks already trained are unchanged');
  assert.deepEqual([0, 7].map(n => waveOn(back, n)), [1, 2]);
});

test('after a full wave, time away brings the next set of lifts, as it would have anyway', async () => {
  const cycle = async trained => (await withDays(day(63), onDays(LIFTED, ...trained))).call('progressionCycle', day(63));
  assert.deepEqual([await cycle([2, 9, 16]), await cycle([2, 9, 16, 23])], [0, 1]);
});

test('one week with nothing on record pauses the wave but does not restart it', async () => {
  const app = await withDays(day(21), onDays(LIFTED, 2, 4, 9, 11));
  assert.deepEqual([0, 7, 14, 21, 28].map(n => waveOn(app, n)), [1, 2, 3, 3, 4]);
});

test('14 empty days in a row restart the wave; 13 do not', async () => {
  // Lifted in weeks 1 and 2, last on Friday (day 11), so the first empty day is Saturday.
  const back = async n => waveOn(await withDays(day(n), onDays(LIFTED, 2, 4, 9, 11)), n);
  assert.equal(await back(25), 3, 'Friday, after 13 empty days');
  assert.equal(await back(26), 1, 'Saturday, after 14');
});

test('the wave stays restarted once you train again, and moves on from there', async () => {
  // Back on Wednesday of the sixth week (day 37).
  const app = await withDays(day(49), onDays(LIFTED, 2, 4, 9, 11, 37, 39, 44, 46));
  assert.deepEqual([0, 7, 35, 42, 49].map(n => waveOn(app, n)), [1, 2, 1, 2, 3]);
});

test('missed days and days marked off are still time away', async () => {
  for(const record of [MISSED, OFF]){
    const app = await withDays(day(28), { ...onDays(LIFTED, 2, 4, 9, 11), ...onDays(record, ...Array.from({ length: 16 }, (_, i) => 12 + i)) });
    assert.equal(waveOn(app, 28), 1, record.status);
  }
});

test('any training breaks up the time away: a session, a practice, a tournament, an activity or a logged set', async () => {
  // Lifted until Friday (day 11), then nothing until Monday (day 28) but one thing on day 19.
  const back = async setup => {
    const app = await withDays(day(28), onDays(LIFTED, 2, 4, 9, 11));
    if(setup) await setup(app);
    app.call('clearProgressionMemo');
    // The second rule, two weeks without lifting, would restart it too, so only the first is asked here.
    return app.call('awayFrom', day(28));
  };
  const record = r => app => app.set('compliance["' + day(19) + '"]', r);
  assert.equal(await back(), true);
  assert.equal(await back(record(RAN)), false);
  assert.equal(await back(record(PLAYED)), false);
  assert.equal(await back(app => app.addEvent({ start: day(19), end: day(19) })), false);
  assert.equal(await back(app => app.set('activities', [{ id: 'a', date: day(19), type: 'Run' }])), false);
  assert.equal(await back(app => app.set('overloadLog', { [day(19)]: { s: { exId: 'o1', w: 100, reps: 5, rpe: 7 } } })), false);
  assert.equal(await back(app => app.set('overloadLog', { [day(19)]: {} })), true, 'a set logged and deleted again');
});

test('two full weeks of practice without lifting restart the wave; one only pauses it', async () => {
  const practices = onDays(PLAYED, 15, 17, 22, 24);
  const after = async (n, extra = {}) => waveOn(await withDays(day(n), { ...onDays(LIFTED, 2, 4, 9, 11), ...practices, ...extra }), n);
  assert.equal(await after(21), 3);
  assert.equal(await after(28), 1);
  assert.equal(await after(28, onDays({ ...LIFTED, d: 3, od: 1 }, 23)), 3, 'one lift is enough not to restart, though the week still pauses');
});

test('lifts logged as an outside activity, or as sets, do not restart the wave', async () => {
  const base = { ...onDays(LIFTED, 2, 4, 9, 11), ...onDays(PLAYED, 15, 17, 22, 24) };
  const external = await withDays(day(28), { ...base, ...onDays({ p: 9, d: 0, status: 'external', op: 6, od: 0 }, 16, 23) });
  assert.equal(waveOn(external, 28), 3);
  const sets = await withDays(day(28), base);
  sets.set('overloadLog', { [day(16)]: { s: { exId: 'o1', w: 100, reps: 5, rpe: 7 } } });
  sets.call('clearProgressionMemo');
  assert.equal(waveOn(sets, 28), 3);
  // A practice your watch recorded is not a lift.
  const practice = await withDays(day(28), base);
  practice.set('activities', [15, 17, 22, 24].map(n => ({ id: 'a' + n, date: day(n), type: 'Ultimate' })));
  practice.call('clearProgressionMemo');
  assert.equal(waveOn(practice, 28), 1);
});

test('logging what you did while away takes effect at once', async () => {
  const app = await withDays(day(30), onDays(LIFTED, 2, 4, 9, 11));
  assert.equal(app.call('awayFrom', day(28)), true);
  assert.equal(waveOn(app, 28), 1);
  app.set('activities', [{ id: 'a', date: day(20), type: 'Lift' }]);
  await app.call('saveActivities');
  assert.equal(app.call('awayFrom', day(28)), false);
  assert.deepEqual(app.get('progWeekMemo'), {});
  waveOn(app, 28);
  await app.call('saveOverload');
  assert.deepEqual(app.get('progWeekMemo'), {});
});

test('steady training keeps the wave moving after the oldest scores are deleted', async () => {
  // Scores are kept for 400 days. Weeks older than that, or cut in half by it, are
  // unknown, not time away: whichever day it is, the wave is where it should be.
  const weeks = 70, kept = (n, today) => n >= today - 400;
  for(let today = 7 * weeks; today < 7 * weeks + 7; today++){
    const lifts = Array.from({ length: weeks }, (_, i) => 7 * i + 2).filter(n => kept(n, today));
    const runs = Array.from({ length: weeks }, (_, i) => 7 * i + 5).filter(n => kept(n, today));
    const app = await withDays(day(today), { ...onDays(LIFTED, ...lifts), ...onDays(RAN, ...runs) });
    assert.deepEqual([0, 1, 2].map(w => waveOn(app, 7 * (weeks + w))), [3, 4, 1], day(today));
    assert.equal(app.call('progressionCycle', day(today)), 17);
  }
});

test('a signed-in device goes by the history that arrives, not by its own time unused', async () => {
  const phone = await openMonday();
  phone.storage.set('husky__linkedUid', '"player"');
  const app = await openApp({ now: '2026-03-23T09:00', storage: phone.storage });
  assert.equal(waveOn(app, 21), 1, 'nothing has arrived yet');
  // Another device trained for those three weeks.
  const other = await openMonday();
  await other.liveThrough(MON, '2026-03-22', everything);
  other.setClock('2026-03-23T09:00');
  await other.noticeNewDay();
  other.storage.forEach((v, k) => { if(!k.startsWith('husky__')) app.storage.set(k, v); });
  app.set('Sync.loaded', 'server');
  await app.call('reloadAllState');
  assert.equal(waveOn(app, 21), 4);
});

test('lifts logged as an outside activity move the wave on; other activities do not', async () => {
  const waveAfter = async type => {
    const app = await openMonday();
    app.set('activities', ['2026-03-04', '2026-03-06'].map((date, i) => ({ id: 'a' + i, date, type, min: 60 })));
    await app.liveThrough(MON, '2026-03-09', r => !['orange', 'prevention', 'green'].includes(r.color));
    const { p, d, status, op, od } = app.get('compliance')['2026-03-04'];
    assert.deepEqual({ p, d, status, op, od }, { p: 7, d: 0, status: 'external', op: 4, od: 0 });
    return app.call('getProgressionWeek', '2026-03-09');
  };
  assert.deepEqual([await waveAfter('Weights'), await waveAfter('Run')], [2, 1]);
});
