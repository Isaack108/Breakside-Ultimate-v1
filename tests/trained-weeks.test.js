'use strict';
// Which weeks count as trained, which sessions are counted, and what never counts as missed.
// The rules are in docs/training-principles.md ("Trained weeks").

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-03-02', TUE = '2026-03-03', WED = '2026-03-04', THU = '2026-03-05', SAT = '2026-03-07', SUN = '2026-03-08';
const NEXT_MON = '2026-03-09', NEXT_TUE = '2026-03-10';
const MEDIUM = 3, BUILD_UPS = 'r23';

const open = (settings2 = {}, now = MON) => openApp({ now: now + 'T09:00', seed: { settings2 } });
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
const day = (w, date) => w.days.find(d => d.dateStr === date);
const trainedBy = (app, date) => app.call('weeksTrainedBefore', date);
const score = (app, date) => app.get('compliance')[date];
// Lives one week, ticking what `pick` allows, and says whether it counts as trained.
async function trains(pick, setup, settings2){
  const app = await open(settings2);
  if(setup) await setup(app);
  await app.liveThrough(MON, SUN, pick);
  await goTo(app, NEXT_MON);
  return trainedBy(app, NEXT_MON) === 1;
}
const practices = async app => { await app.setGame(TUE, MEDIUM); await app.setGame(THU, MEDIUM); };

// ---------- the rule ----------
// One finished week from these days' scores: lifts, speed and Prevention as [ticked, planned].
// The rest of `onRecord` days are on record with nothing planned.
async function counts(days, onRecord = 7){
  const app = await open({}, NEXT_MON);
  app.set('settings.foundationStart', MON);
  const nothing = { p: 0, d: 0, status: 'none', op: 0, od: 0, sp: 0, sd: 0, vp: 0, vd: 0 };
  app.set('compliance', Object.fromEntries(Array.from({ length: onRecord }, (_, i) => days[i] || nothing).map(({ lifts = [0, 0], speed = [0, 0], prevention = [0, 0], ...more }, i) => {
    const p = lifts[1] + speed[1] + prevention[1], d = lifts[0] + speed[0] + prevention[0];
    return [app.call('addDays', MON, i), { p, d, status: d === p ? 'complete' : d ? 'partial' : 'missed', op: lifts[1], od: lifts[0],
      sp: speed[1], sd: speed[0], vp: prevention[1], vd: prevention[0], ...more }];
  })));
  return trainedBy(app, NEXT_MON) === 1;
}

test('a trained week needs 75% of its lifts, speed and Prevention, and half of each', async () => {
  const week = (lifts, speed, prevention) => counts([{ lifts: [lifts, 8], prevention: [0, 0] }, { speed: [speed, 4], prevention: [prevention, 28] }]);
  assert.equal(await week(8, 4, 28), true);
  assert.equal(await week(4, 2, 24), true, '30 of 40, half the lifts and speed');
  assert.equal(await week(4, 2, 23), false, '29 of 40');
  assert.equal(await week(3, 4, 28), false, 'under half the lifts');
  assert.equal(await week(8, 1, 28), false, 'under half the speed');
  assert.equal(await counts([{ lifts: [20, 20], prevention: [1, 1] }, { speed: [10, 10], prevention: [1, 4] }]), false, 'under half the Prevention');
});

test('it needs two days, and a lift or speed exercise on one of them', async () => {
  const lift = { lifts: [4, 4], prevention: [1, 1] }, warmUps = { prevention: [4, 4] };
  assert.equal(await counts([lift]), false);
  assert.equal(await counts([lift, warmUps]), true);
  assert.equal(await counts([warmUps, warmUps, warmUps]), false);
  assert.equal(await counts([lift, { status: 'played', p: 3, d: 3, prevention: [0, 0] }]), false, 'a practice with nothing ticked is not a day of this work');
});

test('six of the seven days have to be on record', async () => {
  const days = [{ lifts: [4, 4], prevention: [1, 1] }, { speed: [3, 3], prevention: [4, 4] }];
  assert.deepEqual([await counts(days, 5), await counts(days, 6)], [false, true]);
});

test('a week with a day scored by the previous version keeps the old rule, 80% of everything', async () => {
  const old = (p, d) => ({ p, d, status: 'partial', op: 4, od: 4, sp: undefined, sd: undefined, vp: undefined, vd: undefined });
  assert.equal(await counts([old(10, 8)]), true);
  assert.equal(await counts([old(10, 7)]), false);
  assert.equal(await counts([old(10, 2), { lifts: [4, 4] }, { speed: [3, 3] }]), false, '9 of 17');
});

test('a week counts only once it is over', async () => {
  const app = await open();
  await app.liveThrough(MON, SAT, () => true);
  await goTo(app, SUN);
  assert.deepEqual([app.call('foundationProgress').adherentWeeks, app.call('foundationProgress').weeksLogged], [0, 0]);
  await goTo(app, NEXT_MON);
  assert.deepEqual([app.call('foundationProgress').adherentWeeks, app.call('foundationProgress').weeksLogged], [1, 1]);
});

// ---------- kinds of player ----------
test('skipping Recovery, throwing and conditioning costs nothing; skipping lifts, speed or Prevention does', async () => {
  for(const seasonPhase of ['offseason', 'inseason']) for(const setup of [null, practices]){
    const about = seasonPhase + (setup ? ', with practices' : '');
    const passes = pick => trains(pick, setup, { seasonPhase });
    assert.equal(await passes(() => true), true, about);
    assert.equal(await passes(r => ['orange', 'red', 'prevention'].includes(r.color)), true, about);
    for(const color of ['orange', 'red', 'prevention']) assert.equal(await passes(r => r.color !== color), false, 'no ' + color + ', ' + about);
  }
});

test('a practice\'s warm-up, landings and Nordics count toward the week, only when ticked', async () => {
  const scored = async pick => {
    const app = await open();
    await app.setGame(MON, MEDIUM);
    await app.tick(MON, pick);
    await goTo(app, TUE);
    return score(app, MON);
  };
  const none = await scored(() => false), all = await scored(() => true);
  assert.deepEqual([none.status, all.status], ['played', 'played']);
  assert.ok(none.vp >= 7, 'five parts, Nordics and Copenhagens');
  assert.deepEqual([none.vd, all.vd], [0, none.vp]);
  assert.deepEqual([none.p, none.d], [all.p, all.d], 'the day\'s own score does not depend on ticks');
});

test('an Easy week, or a week with nothing but tournaments, never counts as trained', async () => {
  const easy = await open();
  await practices(easy);
  for(let i = 0; i < 7; i++) await easy.checkIn(easy.call('addDays', MON, i), 'easy');
  await easy.liveThrough(MON, SUN, () => true);
  await goTo(easy, NEXT_MON);
  assert.equal(trainedBy(easy, NEXT_MON), 0);
  assert.equal(await trains(() => true, async app => {
    for(const [id, start] of [['a', '2026-02-28'], ['b', SAT]]) await app.addEvent({ id, start, end: app.call('addDays', start, 1), prepDays: 3, recoveryDays: 2 });
  }), false);
});

test('Prevention on an Easy day counts neither way', async () => {
  const app = await open();
  await app.checkIn(MON, 'easy');
  await app.tick(MON, r => r.ex.id === 'g13');
  await goTo(app, TUE);
  assert.deepEqual([score(app, MON).vp, score(app, MON).vd], [0, 0]);
});

// ---------- around a tournament ----------
const weekendTournament = app => app.addEvent({ start: SAT, end: SUN });   // two taper days, one recovery day

test('deleting an old tournament does not bring back the misses it excused; deleting a recent one does', async () => {
  const missesAfter = async deletedOn => {
    const app = await open();
    await weekendTournament(app);
    for(let d = MON; d <= NEXT_TUE; d = app.call('addDays', d, 1)) await goTo(app, d);
    await goTo(app, deletedOn);
    app.set('events', []);
    await app.call('saveEvents');
    await app.openWeek(MON);
    return [THU, '2026-03-06'].map(d => app.call('scoreOn', d).status);
  };
  assert.deepEqual(await missesAfter('2026-03-25'), ['none', 'none']);
  assert.deepEqual(await missesAfter('2026-03-11'), ['missed', 'missed'], 'it was called off');
});

test('a weekend set as games and then entered as a tournament owes nothing', async () => {
  const app = await open();
  await app.setGame(SAT, 4);
  await app.setGame(SUN, 4);
  await app.liveThrough(MON, '2026-03-06', () => true);
  await goTo(app, NEXT_MON);
  assert.equal(score(app, SAT).status, 'played');
  assert.equal(trainedBy(app, NEXT_MON), 0, 'as games, their warm-ups are owed');
  const before = JSON.stringify([score(app, SAT), score(app, SUN)]);
  await weekendTournament(app);
  assert.equal(trainedBy(app, NEXT_MON), 1);
  assert.equal(app.call('adherenceInWindow', 14), 1);
  assert.equal(JSON.stringify([score(app, SAT), score(app, SUN)]), before, 'the saved scores stay');
});

test('a full training day still counts when a tournament added later makes it a taper day', async () => {
  const app = await open();
  const before = async () => { await app.openWeek(MON); return score(app, WED); };
  await app.tick(MON);
  await goTo(app, WED);
  await app.tick(WED);
  await goTo(app, THU);
  const done = await before();
  await app.addEvent({ start: SAT, end: SUN, prepDays: 3 });
  const { win, ...after } = await before();
  assert.equal(win, true);
  assert.deepEqual(after, done);
  await goTo(app, NEXT_MON);
  assert.equal(trainedBy(app, NEXT_MON), 1);
});

// ---------- outside activities ----------
const log = async (app, date, type) => {
  app.set('activities', app.get('activities').concat({ id: 'a' + date + type, date, type, min: 60, source: 'manual' }));
  await app.call('saveActivities');
};

test('which activities are a lift', async () => {
  const app = await open();
  const lift = type => app.call('isLiftActivity', { type });
  for(const type of ['Lift', 'lifting', 'Weights', 'WeightTraining', 'Weight Training', 'Strength', 'Gym', 'Powerlifting']) assert.equal(lift(type), true, type);
  for(const type of ['Run', 'Ultimate', 'Walk', 'Gymnastics', 'Weighted vest walk', 'Activity', '', undefined]) assert.equal(lift(type), false, String(type));
});

test('a logged lift excuses only that day\'s lifts, and no other activity excuses anything', async () => {
  const logged = (type, color) => trains(r => r.color !== color, async app => {
    const w = await app.openWeek(MON);
    for(const d of w.days) if(w.rowsByDate[d.dateStr].some(r => r.color === color)) await log(app, d.dateStr, type);
  });
  assert.equal(await logged('Lift', 'orange'), true);
  assert.equal(await logged('Walk', 'orange'), false);
  assert.equal(await logged('Run', 'red'), false);
  assert.equal(await logged('Lift', 'red'), false);
});

test('a logged lift does not count toward the step up in Foundation lifting', async () => {
  const app = await open();
  await log(app, WED, 'Lift');
  await goTo(app, NEXT_MON);
  assert.equal(score(app, WED).lift, true);
  assert.equal(app.call('liftSessionsBefore', NEXT_MON), 0);
});

test('a day logged as an outside activity is left out of the 14-day adherence', async () => {
  const app = await open();
  await app.tick(MON);
  await log(app, WED, 'Lift');
  await goTo(app, TUE);
  await goTo(app, THU);
  const tuesday = score(app, TUE);
  assert.equal(score(app, WED).status, 'external');
  const m = score(app, MON), sum = (c, ks) => ks.reduce((n, k) => n + c[k], 0);
  assert.equal(app.call('adherenceInWindow', 14), sum(m, ['od', 'sd', 'vd']) / (sum(m, ['op', 'sp', 'vp']) + sum(tuesday, ['op', 'sp', 'vp'])));
});

// ---------- sessions ----------
test('acceleration and landing sessions are counted when at least half is ticked', async () => {
  const sessions = async pick => {
    const app = await open();
    await app.tick(MON, pick);
    await goTo(app, TUE);
    return app.call('sessionsDone');
  };
  const isAccel = r => r.catKey === 'acceleration', isLanding = r => r.catKey === 'landing';
  const oneLeg = r => r.slotKey.endsWith(':landing:2');
  assert.deepEqual(await sessions(() => true), { accelerations: 1, landings: 1 });
  assert.deepEqual(await sessions(r => !isAccel(r) && !isLanding(r)), { accelerations: 0, landings: 0 });
  assert.deepEqual(await sessions(oneLeg), { accelerations: 0, landings: 0 }, 'one of four');
  let n = 0;
  assert.deepEqual(await sessions(r => oneLeg(r) || (isLanding(r) && n++ < 1)), { accelerations: 0, landings: 1 }, 'two of four');
  n = 0;
  assert.deepEqual(await sessions(r => isLanding(r) && n++ < 2), { accelerations: 0, landings: 0 }, 'two of four, both on two feet');
});

test('build-up runs after cut-short speed days are not an acceleration session', async () => {
  const app = await open();
  const row = id => ({ ex: { id }, catKey: 'acceleration', color: 'red', slotKey: id });
  const isDone = () => true;
  assert.equal(app.call('sessionDone', [row(BUILD_UPS)], 'acceleration', isDone), false);
  assert.equal(app.call('sessionDone', [row('r15')], 'acceleration', isDone), true);
});

// ---------- finished days, other versions ----------
test('a finished day keeps its sprint distance and landing dose when an earlier week\'s verdict changes', async () => {
  const app = await open({ foundationStart: '2025-11-03', checklistDateKeyedSince: '2025-11-03' });
  // Before the 13 days the app scores by itself.
  const week = (i, d) => [app.call('addDays', MON, -7 * i), { p: 10, d, status: 'partial', op: 5, od: 5 }];
  app.set('compliance', Object.fromEntries([3, 4, 5, 6].map(i => week(i, 2))));
  await app.call('saveCompliance');
  const doses = w => w.rowsByDate[MON].filter(r => r.ex.id === 'r15' || r.catKey === 'landing').map(r => r.ex.vol);
  const shown = doses(await app.openWeek(MON));
  await app.tick(MON);
  await goTo(app, TUE);
  app.set('compliance', { ...app.get('compliance'), ...Object.fromEntries([3, 4, 5, 6].map(i => week(i, 10))) });
  assert.equal(trainedBy(app, MON), 4);
  assert.deepEqual(doses(await app.openWeek(MON)), shown);
  assert.equal(app.stored('plan:' + MON).weeks, 0);
});

test('a day already scored by the previous version is never given the new counts', async () => {
  const app = await open();
  await goTo(app, TUE);
  const { p, d, status, op, od } = score(app, MON);
  app.set('compliance', { [MON]: { p, d, status, op, od } });
  await app.call('saveCompliance');
  await app.tick(MON);
  await app.openWeek(MON);
  assert.deepEqual(Object.keys(score(app, MON)), ['p', 'd', 'status', 'op', 'od']);
  assert.equal(score(app, MON).status, 'complete');
});

test('the scores the previous version compares are what it would have written', async () => {
  // It rewrites a day whose first five fields differ from its own, so any change here
  // would make two devices on different versions overwrite each other without end.
  const app = await open();
  await weekendTournament(app);
  await log(app, WED, 'Lift');
  await goTo(app, NEXT_TUE);
  const { p, op } = score(app, WED);
  assert.deepEqual([score(app, WED).status, score(app, WED).d, score(app, WED).od, p > 0, op > 0], ['external', 0, 0, true, true]);
  for(const d of [THU, '2026-03-06', NEXT_MON]) assert.equal(score(app, d).status, 'missed', d);
  assert.equal(score(app, SAT), undefined);
});
