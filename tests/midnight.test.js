'use strict';
// Dates around midnight, clock changes and time zones.
// Records what the app does today; "LOOKS WRONG" marks a probable bug.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp, idsOn } = require('./load-app.js');

const MON = '2026-03-02', TUE = '2026-03-03';

test('today is the local date, whatever the date is in UTC', async () => {
  const cases = [
    ['America/Los_Angeles', '2026-03-02T23:30'],   // already Tuesday in UTC
    ['Pacific/Auckland', '2026-03-02T00:30'],      // still Sunday in UTC
    ['Asia/Kolkata', '2026-03-02T03:00'],          // still Sunday in UTC
    ['UTC', '2026-03-02T00:00']
  ];
  for(const [tz, now] of cases){
    const app = await openApp({ now, tz });
    assert.deepEqual([app.get('todayStr'), app.get('weekAnchor')], [MON, MON], tz);
  }
});

test('a day is scored from midnight, not before', async () => {
  const app = await openApp({ now: MON + 'T23:58' });
  await app.tick(MON);
  app.setClock(MON + 'T23:59');
  assert.equal(await app.noticeNewDay(), false);
  assert.deepEqual(app.get('compliance'), {});
  app.setClock(TUE + 'T00:00');
  assert.equal(await app.noticeNewDay(), true);
  assert.equal(app.get('compliance')[MON].status, 'complete');
});

test('left open past midnight, the app moves to the new day, even mid-workout', async () => {
  const app = await openApp({ now: '2026-03-08T23:50' });     // Sunday night
  assert.deepEqual([app.get('dayViewDate'), app.get('weekAnchor')], ['2026-03-08', MON]);
  app.setClock('2026-03-09T00:05');
  await app.noticeNewDay();
  assert.deepEqual([app.get('dayViewDate'), app.get('weekAnchor')], ['2026-03-09', '2026-03-09']);
});

test('a check-in left open past midnight closes, and saves to neither day', async () => {
  const app = await openApp({ now: MON + 'T23:50' });
  app.call('openCheckIn', MON);
  app.setClock(TUE + 'T00:05');
  await app.noticeNewDay();
  assert.deepEqual([app.get('dayViewDate'), app.get('openReadinessDate')], [TUE, null]);
  assert.equal(app.stored('readiness:' + MON), undefined);
  // One opened for an earlier day stays.
  app.call('openCheckIn', MON);
  app.setClock('2026-03-04T00:05');
  await app.noticeNewDay();
  assert.equal(app.get('openReadinessDate'), MON);
});

test('a date you had navigated to stays put at midnight, and a page opened for today goes on being today\'s', async () => {
  for(const [date, then] of [['2026-03-06', '2026-03-06'], ['2026-02-28', '2026-02-28'], [MON, TUE]]){
    const app = await openApp({ now: MON + 'T23:50' });
    app.openDay(date);
    app.setClock(TUE + 'T00:05');
    await app.noticeNewDay();
    assert.deepEqual([app.get('dayViewDate'), app.call('dayOnPage')], [then, then], date);
  }
});

test('the Today tab shows today again once a day\'s page is closed', async () => {
  const app = await openApp({ now: MON + 'T12:00' });
  app.openDay('2026-03-06');
  assert.deepEqual([app.call('dayPanel'), app.get('dayViewDate')], ['date', '2026-03-06']);
  await app.call('showTab', 'day');
  assert.deepEqual([app.call('dayPanel'), app.get('dayViewDate')], ['day', MON]);
});

test('a workout finished after midnight can still be ticked on its own day', async () => {
  const app = await openApp({ now: MON + 'T23:30' });
  await app.tick(MON, r => r.color === 'red');
  app.setClock(TUE + 'T00:20');
  await app.noticeNewDay();
  assert.equal(app.get('compliance')[MON].status, 'partial');
  await app.tick(MON);
  await app.openWeek(MON);
  assert.equal(app.get('compliance')[MON].status, 'complete');
});

test('flying west into yesterday: the reopened day is scored as missed until it is over again', async () => {
  const nz = await openApp({ now: MON + 'T09:00', tz: 'Pacific/Auckland' });
  nz.setClock(TUE + 'T09:00');
  await nz.noticeNewDay();
  assert.equal(nz.get('compliance')[MON].status, 'missed');
  const la = await openApp({ now: MON + 'T15:00', tz: 'America/Los_Angeles', storage: nz.storage });
  await la.tick(MON);
  await la.openWeek(MON);
  assert.equal(la.get('compliance')[MON].status, 'missed');
  la.setClock(TUE + 'T00:00');
  await la.noticeNewDay();
  assert.equal(la.get('compliance')[MON].status, 'complete');
});

test('date arithmetic across clock changes, month ends and new year', async () => {
  const zones = {
    'America/New_York': ['2026-03-07', '2026-10-31'],   // before a 23-hour and a 25-hour day
    'Australia/Lord_Howe': ['2026-04-04', '2026-10-03'],  // half-hour change
    'America/Santiago': ['2026-04-04', '2026-09-05']      // changes at midnight, so a midnight is skipped
  };
  for(const [tz, dates] of Object.entries(zones)){
    const app = await openApp({ now: MON + 'T09:00', tz });
    for(const d of dates){
      const next = app.call('addDays', d, 1), after = app.call('addDays', d, 2);
      assert.deepEqual([app.call('daysBetween', d, after), app.call('addDays', after, -1)], [2, next], tz + ' ' + d);
      assert.equal(new Set(app.call('weekDates', app.call('mondayOf', d))).size, 7);
    }
    assert.equal(app.call('addDays', '2028-02-28', 1), '2028-02-29');
    assert.equal(app.call('mondayOf', '2027-01-01'), '2026-12-28');
    assert.equal(app.call('mondayOf', '2026-03-08'), MON, 'Sunday belongs to the week before');
  }
});

// The conditioning exercises planned each week around a clock change.
const conditioning = async (tz, mondays) => {
  const app = await openApp({ now: mondays[0] + 'T09:00', tz });
  const out = [];
  for(const m of mondays){
    const w = await app.openWeek(m);
    out.push(w.days.map(d => w.rowsByDate[d.dateStr].filter(r => r.color === 'blue').map(r => r.catKey).join('+')).filter(Boolean).join(', '));
  }
  return out;
};

test('the conditioning rotation takes one step a week everywhere, through every clock change', async () => {
  const september = ['2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05'], april = ['2026-03-23', '2026-03-30', '2026-04-06', '2026-04-13'];
  assert.deepEqual(await conditioning('America/New_York', september), [
    'game_specific+tempo, alt_modality+tempo',
    'alt_modality+tempo, aerobic_base',
    'aerobic_base, game_specific+tempo',
    'game_specific+tempo, alt_modality+tempo'
  ]);
  for(const mondays of [september, april]) for(const tz of ['Pacific/Auckland', 'Pacific/Kiritimati', 'Europe/London'])
    assert.deepEqual(await conditioning(tz, mondays), await conditioning('America/New_York', mondays), tz + ' ' + mondays[0]);
});
