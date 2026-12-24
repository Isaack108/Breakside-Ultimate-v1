'use strict';
// computeCustomWeek: how a whole week is laid out in realistic situations.
//
// These record what the app does today, not what it should do. A test whose name
// starts with "LOOKS WRONG" records behavior that is probably a bug.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp, summarize, idsOn } = require('./load-app.js');

const MON = '2026-03-02';                          // a Monday; progression week 1
const openMonday = () => openApp({ now: MON + 'T09:00' });
const none = { orange: 0, red: 0, blue: 0, skill: 0 };
const targets = w => [w.targets.redTarget, w.targets.orangeTarget, w.targets.blueTarget, w.targets.skillTarget];

test('an empty off-season week', async () => {
  const app = await openMonday();
  const w = await app.openWeek(MON);
  assert.deepEqual(summarize(w), [
    'Mon open: red 5, skill 1 +ankle',
    'Tue rest: -',
    'Wed open: orange 4 +hamstring',
    'Thu open: blue 3, skill 2 +ankle',
    'Fri open: orange 3 +hamstring +arm',
    'Sat open: blue 3',
    'Sun open: skill 2 +arm'
  ]);
  assert.equal(w.phase, 'offseason');
  assert.deepEqual(targets(w), [5, 7, 6, 5]);
  assert.deepEqual(w.unplaced, none);
});

test('a tournament weekend with a Tuesday practice (the Tournament Weekend preset)', async () => {
  const app = await openMonday();
  await app.setGame('2026-03-03', 3);
  await app.addEvent({ start: '2026-03-07', end: '2026-03-08' });
  const w = await app.openWeek(MON);
  assert.deepEqual(summarize(w), [
    'Mon rest: -',
    'Tue game3: green 2 +hamstring',
    'Wed open: orange 4, skill 1 +ankle +arm',
    'Thu taper: skill 1, green 1',
    'Fri taper: skill 1, green 1',
    'Sat event: green 3',
    'Sun event: green 3'
  ]);
  assert.equal(w.phase, 'inseason');
  assert.equal(w.totalGameLoad, 19);               // 3 practice + 2x3 taper + 2x5 event
  assert.deepEqual(targets(w), [3, 4, 1, 4]);
  assert.equal(w.unplaced.red, 3, 'no day is safe for sprinting, so the week has no speed session');
});

test('the week after a tournament', async () => {
  const app = await openMonday();
  await app.addEvent({ start: '2026-03-07', end: '2026-03-08' });
  assert.deepEqual(summarize(await app.openWeek('2026-03-09')), [
    'Mon recovery: green 2',
    'Tue rest: -',
    'Wed open: red 3 +ankle',
    'Thu open: skill 2 +arm',
    'Fri open: orange 2 +hamstring',
    'Sat open: blue 3 +ankle',
    'Sun open: orange 2, skill 2 +hamstring +arm'
  ]);
});

test('LOOKS WRONG: a tournament week reports more trimmed skill work than it trimmed', async () => {
  const app = await openMonday();
  await app.setGame('2026-03-03', 3);
  await app.addEvent({ start: '2026-03-07', end: '2026-03-08' });
  const w = await app.openWeek(MON);
  const placed = w.days.reduce((n, d) => n + d.counts.skill, 0);
  // 3 of the 4 target units are on the plan, so 1 was trimmed. The two taper-day
  // touches are added after the leftover is counted, so the banner says 3.
  assert.equal(w.targets.skillTarget, 4);
  assert.equal(placed, 3);
  assert.equal(w.unplaced.skill, 3);
});

test('an in-season week: two practices and a Sunday game, every week', async () => {
  const app = await openMonday();
  for(const week of [-7, 0, 7, 14]){
    await app.setGame(app.call('addDays', '2026-03-10', week), 3);
    await app.setGame(app.call('addDays', '2026-03-12', week), 3);
    await app.setGame(app.call('addDays', '2026-03-15', week), 4);
  }
  const w = await app.openWeek('2026-03-09');
  assert.deepEqual(summarize(w), [
    'Mon rest: -',
    'Tue game3: green 2 +hamstring',
    'Wed open: skill 2 +ankle +arm',
    'Thu game3: green 2',
    'Fri open: red 1, orange 2',
    'Sat open: skill 2 +ankle +arm',
    'Sun game4: green 2'
  ]);
  assert.equal(w.phase, 'inseason');
  assert.equal(w.minLifts, 1);
  assert.deepEqual(targets(w), [3, 4, 1, 4]);
  assert.deepEqual(w.unplaced, { orange: 2, red: 2, blue: 1, skill: 0 });
  assert.equal(idsOn(w, '2026-03-13'), 'g15 g17 g18 g20 g22 r16 o23 o25 o27 o9', 'sprints come before the lift');
});

test('season phase from the calendar: event distance and number of games', async () => {
  const app = await openMonday();
  const phaseWithEventOn = start => { app.set('events', [{ start, end: start }]); return app.call('inferSeasonPhase', MON); };
  assert.equal(phaseWithEventOn('2026-02-19'), 'offseason');     // 11 days ago
  assert.equal(phaseWithEventOn('2026-02-20'), 'inseason');      // 10 days ago
  assert.equal(phaseWithEventOn('2026-03-30'), 'inseason');      // 28 days out
  assert.equal(phaseWithEventOn('2026-03-31'), 'preseason');     // 29 days out
  assert.equal(phaseWithEventOn('2026-05-11'), 'preseason');     // 70 days out
  assert.equal(phaseWithEventOn('2026-05-12'), 'offseason');     // 71 days out
  app.set('events', []);
  await app.setGame('2026-03-03', 3);
  await app.setGame('2026-03-05', 3);
  assert.equal(app.call('inferSeasonPhase', MON), 'offseason');  // two games this week
  await app.setGame('2026-03-08', 3);
  assert.equal(app.call('inferSeasonPhase', MON), 'inseason');   // three
});

test('a deload week cuts strength most, and keeps two lifts', async () => {
  const app = await openMonday();
  const w = await app.openWeek('2026-03-23');
  assert.equal(w.isDeload, true);
  assert.deepEqual(summarize(w), [
    'Mon open: red 4 +ankle',
    'Tue rest: -',
    'Wed open: orange 2, skill 2 +hamstring +arm',
    'Thu open: blue 3',
    'Fri open: orange 2, skill 1 +hamstring +arm',
    'Sat open: blue 2',
    'Sun open: skill 2 +ankle'
  ]);
  assert.deepEqual(targets(w), [4, 4, 5, 5]);
  const lifts = w.rowsByDate['2026-03-25'].filter(r => r.color === 'orange').length;
  assert.equal(lifts, 3, 'down from 6 in a normal week');
});

test('LOOKS WRONG: a deload week has the same speed session as a normal week', async () => {
  const app = await openMonday();
  const speedRows = w => w.days.flatMap(d => w.rowsByDate[d.dateStr]).filter(r => r.color === 'red').length;
  // The banner says "Red -30%". Units drop from 5 to 4, but 3 or more units
  // always give all three exercises, and nothing trims the sets.
  assert.equal(speedRows(await app.openWeek(MON)), 3);
  assert.equal(speedRows(await app.openWeek('2026-03-23')), 3);
});

test('an in-season deload drops to a single short lift', async () => {
  const app = await openApp({ now: MON + 'T09:00', seed: { settings2: { seasonPhase: 'inseason' } } });
  const w = await app.openWeek('2026-03-23');
  assert.deepEqual(targets(w), [3, 2, 4, 4]);
  assert.deepEqual(w.days.filter(d => d.counts.orange).map(d => [d.day, d.counts.orange]), [['Wednesday', 2]]);
});

test('missed sessions: 2 in 14 days trims volume 7%, 4 trims it 15%', async () => {
  const app = await openMonday();
  const missed = n => {
    app.set('compliance', Object.fromEntries(Array.from({ length: n }, (_, i) => ['2026-02-2' + (8 - i), { p: 5, d: 0, status: 'missed' }])));
    return app.call('missedLoadMultiplier').mult;
  };
  assert.deepEqual([0, 1, 2, 3, 4, 7].map(missed), [1, 1, 0.93, 0.93, 0.85, 0.85]);
});

test('missed sessions: the week after ignoring a whole week', async () => {
  const app = await openMonday();
  app.setClock('2026-03-09T09:00');
  await app.noticeNewDay();
  const w = await app.openWeek('2026-03-09');
  assert.equal(w.missedInfo.missed, 6, 'every day but the rest day');
  assert.equal(w.progWeek, 1, 'the strength wave waited');
  assert.deepEqual(targets(w), [4, 6, 5, 4]);
  assert.deepEqual(summarize(w), [
    'Mon open: red 4 +ankle',
    'Tue rest: -',
    'Wed open: orange 3 +hamstring',
    'Thu open: blue 3, skill 2 +ankle',
    'Fri open: orange 3 +hamstring +arm',
    'Sat open: blue 2',
    'Sun open: skill 2 +arm'
  ]);
});

test('missed sessions are not moved to later in the week', async () => {
  const app = await openMonday();
  const before = summarize(await app.openWeek(MON));
  app.setClock('2026-03-05T09:00');               // Monday and Wednesday ignored
  await app.noticeNewDay();
  assert.deepEqual(summarize(await app.openWeek(MON)), before);
});

test('LOOKS WRONG: this fortnight\'s missed sessions also shrink a week three months away', async () => {
  const app = await openMonday();
  const planned = targets(await app.openWeek('2026-06-08'));
  app.setClock('2026-03-09T09:00');
  await app.noticeNewDay();
  assert.deepEqual(planned, [5, 7, 6, 5]);
  assert.deepEqual(targets(await app.openWeek('2026-06-08')), [4, 6, 5, 4]);
});

test('days off: two are ordinary rest, five make a recovery week, seven a deeper one', async () => {
  const withDaysOff = async n => {
    const app = await openMonday();
    for(let i = 0; i < n; i++) await app.markOff(app.call('addDays', '2026-03-09', i));
    const w = await app.openWeek('2026-03-09');
    return { ratio: Math.round(w.offDayRatio * 100) / 100, targets: targets(w) };
  };
  assert.deepEqual(await withDaysOff(2), { ratio: 0, targets: [5, 7, 6, 5] });
  assert.deepEqual(await withDaysOff(4), { ratio: 0.29, targets: [5, 7, 6, 5] });
  assert.deepEqual(await withDaysOff(5), { ratio: 0.43, targets: [4, 6, 5, 5] });
  assert.deepEqual(await withDaysOff(7), { ratio: 0.71, targets: [3, 5, 3, 4] });
});

test('starting the app midweek leaves the days already gone empty', async () => {
  const app = await openApp({ now: '2026-03-04T09:00' });
  assert.deepEqual(summarize(await app.openWeek(MON)), [
    'Mon open: -',
    'Tue open: -',
    'Wed open: red 5, blue 1, skill 1 +ankle +arm',
    'Thu rest: -',
    'Fri open: orange 4 +hamstring',
    'Sat open: blue 3, skill 2 +ankle',
    'Sun open: orange 3, skill 1 +hamstring +arm'
  ]);
});

test('LOOKS WRONG: a locked day keeps its full lift after it is marked off, or becomes a game day', async () => {
  const app = await openMonday();
  const WED = '2026-03-04';
  const w = await app.openWeek(MON);
  await app.call('lockDay', WED, w.days[2], w.rowsByDate[WED]);
  await app.markOff(WED);
  const off = await app.openWeek(MON);
  assert.equal(summarize(off)[2], 'Wed off: orange 4');
  assert.equal(idsOn(off, WED), 'g16 o23 o25 o27 o9');
  await app.setGame(WED, 4);
  assert.equal(summarize(await app.openWeek(MON))[2], 'Wed game4: orange 4');
});

test('safety rules hold for 256 different game schedules', async () => {
  const app = await openMonday();
  const levels = [0, 2, 3, 5];
  const week = '2026-03-09';
  const days = ['2026-03-10', '2026-03-12', '2026-03-14', '2026-03-15'];
  for(let n = 0; n < 256; n++){
    const schedule = days.map((_, i) => levels[Math.floor(n / 4 ** i) % 4]);
    for(let i = 0; i < 4; i++) await app.setGame(days[i], schedule[i]);
    const { days: plan, restDay } = await app.openWeek(week);
    const about = 'Tue/Thu/Sat/Sun levels ' + schedule.join('/');
    const hard = d => !!d && d.status.level >= 3;
    plan.forEach((d, i) => {
      if(d.counts.red) assert.ok(!hard(d) && !hard(plan[i + 1]), about + ': sprints on or before a hard day');
      if(d.counts.blue) assert.ok(!hard(plan[i + 1]), about + ': conditioning before a hard day');
      const load = d.counts.red + d.counts.orange + d.counts.blue + d.counts.green + d.counts.skill / 2;
      assert.ok(load <= 7, about + ': ' + d.day + ' holds ' + load + ' units');
    });
    assert.ok(restDay, about + ': no rest day');
    assert.ok(plan.filter(d => d.counts.red).length <= 1, about + ': speed split over two days');
  }
});
