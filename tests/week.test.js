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

test('a tournament week reports only the skill work it trimmed', async () => {
  const app = await openMonday();
  await app.setGame('2026-03-03', 3);
  await app.addEvent({ start: '2026-03-07', end: '2026-03-08' });
  const w = await app.openWeek(MON);
  const placed = w.days.reduce((n, d) => n + d.counts.skill, 0);
  // 3 of the 4 target units are on the plan, two of them the taper days' throwing.
  assert.equal(w.targets.skillTarget, 4);
  assert.equal(placed, 3);
  assert.equal(w.unplaced.skill, 1);
});

test('an in-season week: two practices and a Sunday game, every week', async () => {
  const app = await openMonday();
  app.set('settings.seasons', [{ start: MON, end: '2026-05-31' }]);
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

const DAILY = { p:8, d:8, status:'complete', op:4, od:4, sp:2, sd:2, vp:2, vd:2, acc:true, land:true };
// Someone who has trained every day for `weeks` weeks.
const openTrained = (weeks, settings2 = {}) => {
  const days = Array.from({ length: 7 * weeks }, (_, i) => new Date(Date.parse(MON) - 864e5 * (i + 1)).toISOString().slice(0, 10));
  return openApp({ now: MON + 'T09:00', seed: { settings2: { foundationStart: days[days.length - 1], ...settings2 }, compliance: Object.fromEntries(days.map(d => [d, DAILY])), progressionStart: days[days.length - 1] } });
};

test('a deload week is planned like a normal one, exercise for exercise', async () => {
  const deload = await (await openTrained(11)).openWeek(MON), normal = await (await openTrained(12)).openWeek(MON);
  assert.deepEqual([deload.progWeek, deload.deload, normal.progWeek, normal.deload], [4, true, 1, false]);
  assert.deepEqual(summarize(deload), summarize(normal));
  assert.deepEqual(targets(deload), [5, 7, 6, 5]);
  // How many sets each exercise keeps is in deload.test.js.
});

test('a new player\'s fourth week is a normal one', async () => {
  const app = await openMonday(), w = await app.openWeek('2026-03-23');
  assert.deepEqual([w.progWeek, w.deload], [4, false]);
  assert.deepEqual(targets(w), targets(await app.openWeek(MON)));
});

test('in-season, week 4 of the wave is a normal week', async () => {
  const app = await openTrained(11, { seasonPhase: 'inseason' }), w = await app.openWeek(MON);
  assert.deepEqual([w.progWeek, w.deload, targets(w)], [4, false, [4, 4, 5, 4]]);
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

test('a week counts the sessions missed in it and in the two weeks before it', async () => {
  const app = await openMonday();
  const see = async weeks => { const out = []; for(const m of weeks){ const w = await app.openWeek(m); out.push([w.missedInfo.missed, targets(w).join()]); } return out; };
  const NORMAL = '5,7,6,5', LESS = '4,6,5,4';
  app.setClock('2026-03-08T21:00');               // Sunday night, after ignoring the week
  await app.noticeNewDay();
  assert.deepEqual(await see([MON, '2026-03-09', '2026-03-16', '2026-03-23', '2026-06-08']), [[5, LESS], [5, LESS], [5, LESS], [0, NORMAL], [0, NORMAL]]);
  // The next morning only Sunday's own session has been added.
  app.setClock('2026-03-09T09:00');
  await app.noticeNewDay();
  assert.deepEqual(await see(['2026-03-09', '2026-03-16', '2026-03-23', '2026-06-08']), [[6, LESS], [6, LESS], [0, NORMAL], [0, NORMAL]]);
});

test('a week whose game is called off still has two conditioning days at most', async () => {
  for(const seasonPhase of ['offseason', 'preseason']) for(const level of [3, 4, 5]){
    const app = await openApp({ now: MON + 'T09:00', seed: { settings2: { seasonPhase } } });
    await app.setGame('2026-03-07', level);
    for(let i = 0; i < 4; i++){
      await app.openWeek(MON);
      await app.tick(app.call('addDays', MON, i));
      app.setClock(app.call('addDays', MON, i + 1) + 'T09:00');
      await app.noticeNewDay();
    }
    await app.setGame('2026-03-07', 0);   // called off
    const w = await app.openWeek(MON);
    assert.ok(w.days.filter(d => d.counts.blue).length <= 2, seasonPhase + ' ' + level);
  }
});

const missedHistory = n => Object.fromEntries(Array.from({ length: n }, (_, i) => ['2026-02-2' + (8 - i), { p: 5, d: 0, status: 'missed' }]));
test('4 missed sessions take work off every season, and none is called trimmed in a normal week', async () => {
  for(const tier of ['foundation', 'build', 'advanced']) for(const [seasonPhase, normal, less] of [
    ['offseason', [5, 7, 6, 5], [4, 6, 5, 4]], ['preseason', [5, 6, 6, 4], [4, 5, 5, 3]], ['inseason', [4, 4, 5, 4], [4, 3, 4, 3]]]){
    const week = async n => {
      const app = await openApp({ now: MON + 'T09:00', seed: { settings2: { tier, seasonPhase, tierUnlockedAt: '2025-10-01' }, compliance: missedHistory(n) } }), w = await app.openWeek(MON);
      assert.deepEqual(w.unplaced, { orange: 0, red: 0, blue: 0, skill: 0 }, [tier, seasonPhase, n].join(' '));
      return [targets(w), w.missedInfo.cut];
    };
    const sum = list => list.reduce((s, x) => s + x, 0);
    assert.deepEqual(await week(0), [normal, 0], tier + ' ' + seasonPhase);
    assert.deepEqual(await week(2), [normal, 0], tier + ' ' + seasonPhase);
    assert.deepEqual(await week(4), [less, sum(normal) - sum(less)], tier + ' ' + seasonPhase);
  }
});

test('the week never gets bigger partway through because an old missed session drops out of the count', async () => {
  const compliance = Object.fromEntries(['2026-02-16', '2026-02-20', '2026-02-27', '2026-02-28'].map(d => [d, { p: 5, d: 0, status: 'missed' }]));
  const app = await openApp({ now: MON + 'T09:00', seed: { settings2: { seasonPhase: 'preseason' }, compliance } });
  const before = await app.openWeek(MON);
  assert.deepEqual([before.missedInfo.missed, targets(before)], [4, [4, 5, 5, 3]]);
  await app.tick(MON);
  app.setClock('2026-03-03T09:00');
  await app.noticeNewDay();
  const after = await app.openWeek(MON);
  assert.deepEqual([after.missedInfo.missed, targets(after)], [4, [4, 5, 5, 3]]);
  assert.deepEqual(summarize(after), summarize(before));
});

test('a pre-season week keeps two conditioning days once the first is done', async () => {
  const app = await openApp({ now: MON + 'T09:00', seed: { settings2: { seasonPhase: 'preseason' } } });
  const blue = async () => (await app.openWeek(MON)).days.map(d => d.counts.blue);
  const planned = await blue();
  assert.equal(planned.filter(Boolean).length, 2);
  for(let i = 0; i < 6; i++){
    await app.tick(app.call('addDays', MON, i));
    app.setClock(app.call('addDays', MON, i + 1) + 'T09:00');
    await app.noticeNewDay();
    assert.deepEqual(await blue(), planned, 'day ' + i);
  }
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

const WED = '2026-03-04', FRI = '2026-03-06';
const lockWednesday = async () => {
  const app = await openMonday(), w = await app.openWeek(MON);
  await app.call('lockDay', WED, w.days[2], w.rowsByDate[WED]);
  return app;
};
const lockedDates = app => Object.keys(app.stored('lockedDays') || {}).concat(Object.keys(app.stored('lockedDayPrescriptions') || {}));

test('a locked day that is marked off, swapped or made a game day is no longer locked', async () => {
  const app = await lockWednesday();
  await app.markOff(WED);
  const off = await app.openWeek(MON);
  assert.deepEqual([summarize(off)[2], idsOn(off, WED), lockedDates(app)], ['Wed off: -', '', []]);
  // An off day can't be locked.
  await app.call('lockDay', WED, off.days[2], []);
  assert.deepEqual(lockedDates(app), []);

  const game = await lockWednesday();
  await game.setGame(WED, 4);
  assert.match(summarize(await game.openWeek(MON))[2], /^Wed game4: green 2/);
  assert.deepEqual(lockedDates(game), []);

  const swapped = await lockWednesday();
  await swapped.call('changeDay', WED, { swap: { originalColor: 'orange', originalUnits: 4, substituteColor: 'skill', substituteUnits: 4 } });
  const w = await swapped.openWeek(MON);
  assert.equal(w.days[2].counts.orange, 0);
  assert.equal(swapped.call('isDayLocked', WED), false);
  assert.deepEqual(lockedDates(swapped), []);
});

test('a locked or started day marked off and back on is as it was', async () => {
  const app = await lockWednesday(), plan = app.stored('plan:' + WED), counts = app.stored('lockedDayPrescriptions');
  await app.markOff(WED);
  await app.openWeek(MON);
  await app.markOff(WED);
  assert.deepEqual([app.stored('plan:' + WED), app.stored('lockedDayPrescriptions'), app.call('isDayLocked', WED)], [plan, counts, true]);

  const started = await openMonday();
  started.setClock(WED + 'T09:00');
  await started.noticeNewDay();
  await started.tick(WED, r => r.color === 'orange');
  const was = started.stored('plan:' + WED), rows = idsOn(await started.openWeek(MON), WED);
  await started.markOff(WED);
  // Clearing game settings and choosing a preset leave days off as they are.
  await started.call('changeDay', WED, { level: 0 });
  await started.markOff(WED);
  assert.deepEqual([started.stored('plan:' + WED), idsOn(await started.openWeek(MON), WED)], [was, rows]);
});

test('a day off that becomes another kind of day, or is swapped, is planned again', async () => {
  for(const change of [app => app.call('changeDay', WED, { level: 3 }), app => app.swapDay(WED, 'skill')]){
    const app = await lockWednesday();
    await app.markOff(WED);
    await change(app);
    const { kept, keptWeek, beside, locked } = app.stored('daystatus2:' + WED);
    assert.deepEqual([kept, keptWeek, beside, locked], [undefined, undefined, undefined, undefined]);
    await app.markOff(WED);
    assert.equal(app.call('isDayLocked', WED), false);
    assert.equal(app.stored('plan:' + WED), undefined);
  }
});

test('a workout whose work was done on another day does not come back as a second one', async () => {
  // Practices on Tuesday and Wednesday put the sprints on Saturday; marking it off moves them to Friday.
  const app = await openMonday(), TUE = '2026-03-03', SAT = '2026-03-07';
  for(const d of [TUE, WED]) await app.setGame(d, 3);
  const w = await app.openWeek(MON), red = async () => (await app.openWeek(MON)).days.map(d => d.counts.red);
  assert.deepEqual(w.days.map(d => d.counts.red > 0), [false, false, false, false, false, true, false]);
  await app.call('lockDay', SAT, w.days[5], w.rowsByDate[SAT]);
  await app.markOff(SAT);
  const moved = await red();
  assert.ok(moved[4] > 0);
  // Not done yet: Saturday has them back, and Friday doesn't.
  await app.markOff(SAT);
  assert.deepEqual(await red(), w.days.map(d => d.counts.red));
  await app.markOff(SAT);
  app.setClock(FRI + 'T09:00');
  await app.noticeNewDay();
  await app.tick(FRI);
  await app.markOff(SAT);
  assert.deepEqual(await red(), moved);
  assert.equal(app.call('isDayLocked', SAT), false);
});

test('a workout does not come back next to a lift or sprints done since', async () => {
  // Thursday's lift moves to Wednesday and is done there. Thursday must not bring back a second one.
  const TUE = '2026-03-03', THU = '2026-03-05', SAT = '2026-03-07';
  const OFF = [(app, d) => app.markOff(d), (app, d) => app.markOff(d)], SWAP = [(app, d) => app.swapDay(d, 'skill'), (app, d) => app.swapDay(d, null)];
  const run = async (settings2, games, locked, moved, ticks, [leave, back] = OFF) => {
    const app = await openApp({ now: MON + 'T09:00', seed: { settings2 } });
    for(const [date, level] of games) await app.setGame(date, level);
    const at = (w, date) => w.days.find(d => d.dateStr === date), w = await app.openWeek(MON);
    await app.call('lockDay', locked, at(w, locked), w.rowsByDate[locked]);
    const had = at(w, locked).counts;
    await leave(app, locked);
    assert.ok(at(await app.openWeek(MON), moved).counts.orange, 'the lift moved');
    app.setClock(moved + 'T09:00');
    await app.noticeNewDay();
    if(ticks) await app.tick(moved); else { app.setClock(FRI + 'T09:00'); await app.noticeNewDay(); await app.openWeek(MON); }
    await back(app, locked);
    const now = at(await app.openWeek(MON), locked).counts;
    return [had.red > 0 || had.orange > 0, now.red > 0 || now.orange > 0];
  };
  assert.deepEqual(await run({ seasonPhase: 'offseason' }, [[SAT, 4]], THU, WED, true), [true, false]);
  assert.deepEqual(await run({ seasonPhase: 'offseason' }, [[SAT, 4]], THU, WED, true, SWAP), [true, false]);
  assert.deepEqual(await run({ seasonPhase: 'inseason' }, [[TUE, 3], [WED, 3]], FRI, THU, true), [true, false]);
  // Missed on Wednesday, so Thursday can have it back.
  assert.deepEqual(await run({ seasonPhase: 'offseason' }, [[SAT, 4]], THU, WED, false), [true, true]);
  assert.deepEqual(await run({ seasonPhase: 'offseason' }, [[SAT, 4]], THU, WED, false, SWAP), [true, true]);
});

test('the level a day off already has turns it back on with its workout', async () => {
  const app = await lockWednesday(), plan = app.stored('plan:' + WED);
  await app.markOff(WED);
  await app.tapLevel(WED, 0);
  assert.deepEqual([app.stored('plan:' + WED), app.call('isDayLocked', WED)], [plan, true]);
  await app.markOff(WED);
  await app.tapLevel(WED, 3);
  assert.deepEqual([app.stored('plan:' + WED), app.stored('daystatus2:' + WED).level], [undefined, 3]);
  await app.tapLevel(WED, 0);
  assert.deepEqual([app.stored('plan:' + WED), app.call('isDayLocked', WED)], [plan, true]);
});

// ---------- a wrong tap ----------
// Everything about a day that a wrong tap could cost.
const dayNow = async (app, date) => {
  const w = await app.openWeek(MON);
  return JSON.parse(JSON.stringify([app.stored('plan:' + date), app.stored('check:' + date), app.call('isDayLocked', date), idsOn(w, date), summarize(w), app.stored('compliance')]));
};
const DAYS = {
  started: async () => { const app = await openMonday(); app.setClock(WED + 'T09:00'); await app.noticeNewDay(); await app.tick(WED, r => r.color === 'orange'); return app; },
  locked: lockWednesday,
  finished: async () => { const app = await DAYS.started(); app.setClock(FRI + 'T09:00'); await app.noticeNewDay(); await app.openWeek(MON); return app; },
  missed: async () => { const app = await openMonday(); await app.openWeek(MON); app.setClock(FRI + 'T09:00'); await app.noticeNewDay(); await app.openWeek(MON); return app; }
};
test('a wrong tap put right gives a started, locked or finished day back as it was', async () => {
  const wrong = {
    'a practice and back': async (app, look) => { await app.tapLevel(WED, 3); await look(); await app.tapLevel(WED, 0); },
    'two levels': async (app, look) => { await app.tapLevel(WED, 5); await look(); await app.tapLevel(WED, 2); await look(); await app.tapLevel(WED, 0); },
    'a pickup, a day off and back': async (app, look) => { await app.tapLevel(WED, 1); await look(); await app.markOff(WED); await look(); await app.tapLevel(WED, 0); },
    'a day off, a practice and back': async (app, look) => { await app.markOff(WED); await look(); await app.tapLevel(WED, 4); await look(); await app.tapLevel(WED, 0); },
    'a swap cleared': async (app, look) => { await app.swapDay(WED, 'skill'); await look(); await app.swapDay(WED, null); },
    'a swap, a game, and both undone': async (app, look) => { await app.swapDay(WED, 'skill'); await look(); await app.tapLevel(WED, 4); await look(); await app.tapLevel(WED, 0); await look(); await app.swapDay(WED, null); },
    'two taps at once': async app => { await Promise.all([app.tapLevel(WED, 3), app.tapLevel(WED, 0)]); }
  };
  for(const [kind, start] of Object.entries(DAYS)) for(const [name, taps] of Object.entries(wrong)){
    const app = await start(), was = await dayNow(app, WED);
    await taps(app, () => app.openWeek(MON));
    assert.deepEqual(await dayNow(app, WED), was, kind + ', ' + name);
  }
});

test('a practice and a game each keep their own workout, and a game scores as a practice does', async () => {
  const app = await openMonday();
  await app.tapLevel(WED, 4);
  app.setClock(WED + 'T09:00');
  await app.noticeNewDay();
  await app.tick(WED, r => r.catKey === 'session_warm_up');
  const practice = await dayNow(app, WED);
  await app.tapLevel(WED, 4, 'game');
  assert.deepEqual([app.stored('daystatus2:' + WED).kind, app.call('dayState', WED)], ['game', 'game']);
  await app.openWeek(MON);
  await app.tapLevel(WED, 4);
  assert.deepEqual(await dayNow(app, WED), practice);
  // The previous version reads a game as a practice, so both must give it the same score.
  const scores = [];
  for(const kind of ['game', undefined]){
    const other = await openMonday();
    await other.tapLevel(WED, 4, kind);
    other.setClock(FRI + 'T09:00');
    await other.noticeNewDay();
    await other.openWeek(MON);
    const { vp, ...score } = other.stored('compliance')[WED];   // a game has less Prevention to do
    scores.push(score);
  }
  assert.equal(scores[0].status, 'played');
  assert.deepEqual(scores[0], scores[1]);
});

test('the day control offers what a day can be, and remembers each level', async () => {
  const app = await openMonday(), on = html => [...html.matchAll(/data-(?:state|level)="(\w+)" aria-pressed="true"/g)].map(m => m[1]);
  const draw = () => app.call('dayStateHtml', WED), canKeep = () => app.call('canKeep', WED);
  assert.deepEqual(on(draw()), ['training']);
  assert.deepEqual({ ...app.call('changeFor', WED, 'practice') }, { level: 3, kind: 'practice', off: false });
  assert.deepEqual({ ...app.call('changeFor', WED, 'game') }, { level: 4, kind: 'game', off: false });
  await app.tapLevel(WED, 5);
  assert.deepEqual(on(draw()), ['practice', '5']);
  assert.match(draw(), /data-level="1"/);
  await app.tapLevel(WED, 4, 'game');
  assert.deepEqual(on(draw()), ['game', '4']);
  assert.doesNotMatch(draw(), /data-level="[12]"/);
  await app.markOff(WED);
  assert.deepEqual(on(draw()), ['off']);
  assert.equal(canKeep(), false);
  assert.equal(app.call('changeFor', WED, 'game').level, 4);
  // An event decides its own days, but a workout kept before it was added can be let go.
  await app.tapLevel(WED, 0);
  await app.call('keepDay', WED, true);
  await app.addEvent({ start: WED, end: WED });
  assert.equal(app.call('dayState', WED), 'event');
  assert.doesNotMatch(draw(), /data-state="/);
  assert.equal(canKeep(), true);
  await app.call('keepDay', WED, false);
  assert.equal(canKeep(), false);
});

test('a day not started is planned again after a wrong tap, and nothing is put by for it', async () => {
  const app = await openMonday(), was = await dayNow(app, WED);
  await app.tapLevel(WED, 3);
  assert.deepEqual(app.stored('daystatus2:' + WED), { level: 3, off: false });
  await app.tapLevel(WED, 0);
  assert.deepEqual(await dayNow(app, WED), was);
});

test('two days of locked conditioning both survive a wrong tap on one', async () => {
  // A game makes its week ask for less conditioning than the two days hold.
  const app = await openApp({ now: MON + 'T09:00', seed: { settings2: { seasonPhase: 'preseason' } } });
  const w = await app.openWeek(MON), blue = w.days.filter(d => d.counts.blue > 0);
  assert.ok(blue.length >= 2);
  for(const d of blue) await app.call('lockDay', d.dateStr, d, w.rowsByDate[d.dateStr]);
  const date = blue[1].dateStr, was = await dayNow(app, date);
  await app.tapLevel(date, 4);
  await app.openWeek(MON);
  await app.tapLevel(date, 0);
  assert.deepEqual(await dayNow(app, date), was);
});

test('a workout another device ticked while the day was off stays', async () => {
  const app = await openMonday(), other = await openMonday();
  await app.markOff(MON);
  await other.tick(MON);
  for(const key of ['plan:', 'check:']) app.storage.set('husky_' + key + MON, other.storage.get('husky_' + key + MON));
  const synced = await openApp({ now: MON + 'T09:00', storage: app.storage });
  await synced.setLimits({ areas: { speed: 'skip' } });
  await synced.markOff(MON);
  assert.deepEqual(synced.stored('plan:' + MON), other.stored('plan:' + MON));
});

test('a day whose ticks were all taken back is planned again when it is turned back on', async () => {
  const app = await openMonday();
  await app.tick(MON);
  await app.markOff(MON);
  app.set("checklistCache['" + MON + "']", null);
  app.storage.delete('husky_check:' + MON);
  await app.markOff(MON);
  assert.equal(app.stored('plan:' + MON), undefined);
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
