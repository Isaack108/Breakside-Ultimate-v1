'use strict';
// Injury limits: what they take out of the plan, and an injury partway through a day.
// Records what the app does today; "LOOKS WRONG" marks a probable bug.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp, summarize, idsOn } = require('./load-app.js');

const MON = '2026-03-02', WED = '2026-03-04', FRI = '2026-03-06';
const openMonday = () => openApp({ now: MON + 'T09:00' });
// Wednesday is a lift day: g16 o1 o4 o8 o10 o12 o14 g1 g2
const openLiftDay = async () => {
  const app = await openMonday();
  app.setClock(WED + 'T18:00');
  await app.noticeNewDay();
  return app;
};
const wednesday = async app => idsOn(await app.openWeek(MON), WED);

test('Skip removes everything that uses an area; Easier removes only what loads it hard', async () => {
  const app = await openMonday();
  const areas = app.get('LIMIT_AREAS').map(a => a.key), tags = app.get('LIMIT_TAGS');
  for(const tier of ['foundation', 'advanced']){
    app.set('settings.tier', tier);
    for(const area of areas) for(const level of ['skip', 'easy']){
      app.set('settings.limits', { areas: { [area]: level } });
      for(const m of [MON, '2026-03-09', '2026-03-16', '2026-03-23']){
        const w = await app.openWeek(m);
        const bad = w.days.flatMap(d => w.rowsByDate[d.dateStr]).map(r => r.ex.id)
          .filter(id => ((tags[id] || {})[area] || 0) >= (level === 'skip' ? 1 : 2));
        assert.deepEqual(bad, [], tier + ', ' + area + ' ' + level + ', week of ' + m);
      }
    }
  }
});

test('exercises with no limit tag, which no area limit can remove', async () => {
  const app = await openMonday();
  const tags = app.get('LIMIT_TAGS');
  const untagged = Object.values(app.get('EXERCISES')).flat().flatMap(c => c.list).filter(ex => !tags[ex.id]).map(ex => ex.id).sort();
  // CLAUDE.md allows this only for work that is safe under every limit. Mobility,
  // breathing and easy bike are. These look like they need a tag or a decision:
  //   b5  Bike Sprint Intervals (not easy bike)    g2  Copenhagen Plank (groin)
  //   g14 Single-Leg Calf Raise                    g16 Gym Warm-Up (ramp-up sets)
  assert.deepEqual(untagged, ['b10', 'b5', 'g10', 'g11', 'g12', 'g13', 'g14', 'g16', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8']);
});

test('LOOKS WRONG: with every area skipped, the week still has bike sprints and Copenhagen planks', async () => {
  const app = await openMonday();
  await app.setLimits({ areas: Object.fromEntries(app.get('LIMIT_AREAS').map(a => [a.key, 'skip'])) });
  const w = await app.openWeek(MON);
  assert.deepEqual(summarize(w), [
    'Mon rest: -',
    'Tue open: blue 3 +hamstring',
    'Wed open: green 1 +ankle',
    'Thu open: blue 3 +hamstring',
    'Fri open: green 1 +ankle',
    'Sat open: green 1',
    'Sun open: green 1'
  ]);
  assert.equal(idsOn(w, '2026-03-05'), 'g16 b5 g2');
});

test('a sore hamstring: sprints go, hinges are swapped within their category and the week keeps its shape', async () => {
  const app = await openMonday();
  const before = await app.openWeek(MON);
  await app.setLimits({ areas: { hinge: 'skip', speed: 'skip' } });
  const after = await app.openWeek(MON);
  assert.deepEqual(summarize(after), summarize(before));
  assert.deepEqual([MON, WED, FRI].map(d => idsOn(before, d)),
    ['g15 g17 g18 g20 g22 r15 r7 r10 s3 g13 g14', 'g16 o1 o4 o8 o10 o12 o14 g1 g2', 'g16 o2 o5 o9 o11 o13 o15 g1 g2']);
  assert.deepEqual([MON, WED, FRI].map(d => idsOn(after, d)),
    ['g15 g17 g18 g20 g22 r7 r10 s3 g13 g14', 'g16 o2 o4 o8 o10 o12 o14 g2', 'g16 o2 o6 o9 o11 o13 o15 g2']);
});

// ---------- the top-speed limit covers every sprint ----------
// A player with a pulled hamstring picks this limit, so it takes out accelerations
// too. In Foundation those are the fastest running there is.
const SPRINTS = ['r15', 'r16'], FLYING = ['r1', 'r2', 'r12', 'r22'], SLEDS = ['r11', 'r21'], DEPTH_JUMP_SPRINT = 'r20';
// Everything planned over four weeks, and everything its swap menus offer.
async function plannedAndOffered(app){
  const planned = [], offered = [];
  for(const m of [MON, '2026-03-09', '2026-03-16', '2026-03-23']){
    const w = await app.openWeek(m);
    w.days.forEach(d => {
      planned.push(...w.rowsByDate[d.dateStr].map(r => r.ex.id));
      offered.push(...Array.from(app.call('exerciseRowsHtml', d, w.rowsByDate[d.dateStr]).matchAll(/<option value="(\w+)"/g), x => x[1]));
    });
  }
  return { planned: new Set(planned), offered: new Set(offered) };
}

test('Foundation: skipping top-speed sprinting takes out accelerations and falling starts', async () => {
  for(const seasonPhase of ['offseason', 'preseason', 'inseason']){
    const app = await openMonday();
    app.set('settings.seasonPhase', seasonPhase);
    const before = await plannedAndOffered(app);
    SPRINTS.forEach(id => assert.ok(before.planned.has(id), seasonPhase + ': ' + id + ' is planned with no limits'));
    await app.setLimits({ areas: { speed: 'skip' } });
    const { planned, offered } = await plannedAndOffered(app);
    SPRINTS.forEach(id => assert.ok(!planned.has(id) && !offered.has(id), seasonPhase + ': ' + id));
    ['r7', 'r10'].forEach(id => assert.ok(planned.has(id), seasonPhase + ': ' + id + ' is moderate speed and stays'));
  }
});

test('Foundation: Easier on top-speed sprinting keeps accelerations, with about two-thirds of the sprints', async () => {
  const app = await openMonday();
  await app.setLimits({ areas: { speed: 'easy' } });
  const w = await app.openWeek(MON), rows = w.rowsByDate[MON];
  assert.ok(rows.some(r => r.ex.id === 'r15'));
  assert.match(app.call('exerciseRowsHtml', w.days[0], rows), /4x10m, 90-120s rest \(trimmed from 6x10m/);
});

test('Foundation: skipping top-speed sprinting partway through a speed day takes its sprints out too', async () => {
  const app = await openMonday();
  await app.tick(MON, r => r.ex.id === 'r7');
  assert.match(idsOn(await app.openWeek(MON), MON), /r15 r7 r10/);
  await app.setLimits({ areas: { speed: 'skip' } });
  assert.equal(idsOn(await app.openWeek(MON), MON), 'g15 g17 g18 g20 g22 r7 r10 s3 g13 g14');
});

test('Advanced: skipping top-speed sprinting takes out every sprint: flying, accelerations and sleds', async () => {
  const all = [...FLYING, ...SPRINTS, ...SLEDS, DEPTH_JUMP_SPRINT];
  for(const seasonPhase of ['offseason', 'preseason', 'inseason']){
    const app = await openMonday();
    app.set('settings.tier', 'advanced');
    app.set('settings.seasonPhase', seasonPhase);
    const before = await plannedAndOffered(app);
    all.forEach(id => assert.ok(before.planned.has(id) || before.offered.has(id), seasonPhase + ': ' + id + ' is there with no limits'));
    await app.setLimits({ areas: { speed: 'skip' } });
    const { planned, offered } = await plannedAndOffered(app);
    assert.deepEqual(all.filter(id => planned.has(id) || offered.has(id)), [], seasonPhase);
    // Stops, turns and jumps have limits of their own, so the speed day is not empty.
    ['r7', 'r9'].forEach(id => assert.ok(planned.has(id), seasonPhase + ': ' + id + ' stays'));
  }
});

test('Advanced: Easier on top-speed sprinting drops flying sprints and trims accelerations', async () => {
  const app = await openMonday();
  app.set('settings.tier', 'advanced');
  await app.setLimits({ areas: { speed: 'easy' } });
  const w = await app.openWeek(MON), rows = w.rowsByDate[MON];
  assert.match(app.call('exerciseRowsHtml', w.days[0], rows), /4x10m, 90-120s rest \(trimmed from 6x10m/);
  const { planned, offered } = await plannedAndOffered(app);
  assert.deepEqual(FLYING.filter(id => planned.has(id) || offered.has(id)), []);
  SPRINTS.forEach(id => assert.ok(planned.has(id), id));
});

test('the top-speed limit says what it covers in each tier', async () => {
  const app = await openMonday();
  const shown = tier => {
    app.set('settings.tier', tier);
    return app.call('limitHint', app.get('LIMIT_AREAS').find(a => a.key === 'speed'));
  };
  assert.match(shown('foundation'), /accelerations and falling starts/);
  assert.equal(shown('advanced'), 'flying sprints, accelerations and sled sprints');
  app.set('settings.tier', 'foundation');
  assert.match(app.call('limitsEffectHtml', { areas: { speed: 'skip' }, skipEx: [] }), /Left out \(2\):<\/b> Acceleration Sprints \(10-20m\), Falling Starts/);
});

// ---------- the warm-up while top speed is skipped ----------
const FAST = /build-up runs to 80–90%/, EASY = /easy runs at under 70%/;
// The warm-up's card and how-to on a day, as the screen shows them.
async function fieldWarmUp(app, date){
  const w = await app.openWeek(app.call('mondayOf', date));
  const row = w.rowsByDate[date].find(r => r.ex.id === 'g15');
  assert.ok(row, date + ' has the field warm-up');
  return app.call('exerciseRowsHtml', w.days.find(d => d.dateStr === date), [row]);
}

test('skipping top-speed sprinting turns the warm-up\'s build-up runs into easy running, in both tiers', async () => {
  for(const tier of ['foundation', 'advanced']){
    const app = await openMonday();
    app.set('settings.tier', tier);
    // What the exercise bank shows.
    const bank = () => app.call('howHtml', { id: 'g15' }, true);
    for(const areas of [{}, { speed: 'easy' }, { hinge: 'skip' }]){
      await app.setLimits({ areas });
      for(const html of [await fieldWarmUp(app, MON), bank()]){
        assert.match(html, FAST, tier + ' ' + JSON.stringify(areas));
        assert.doesNotMatch(html, /under 70%/, tier + ' ' + JSON.stringify(areas));
      }
    }
    await app.setLimits({ areas: { speed: 'skip' } });
    for(const html of [await fieldWarmUp(app, MON), bank()]){
      assert.match(html, EASY, tier);
      assert.doesNotMatch(html, FAST, tier);
      assert.match(html, /Jog easily.*Dynamic mobility.*glute bridges/s, tier + ': the rest of the warm-up stays');
    }
    // Nobody reopens the how-to of a warm-up they know, so the card says it too.
    assert.match((await fieldWarmUp(app, MON)).split('data-swap-panel')[0], /under 70%/, tier);
    await app.setLimits({ areas: {} });
    assert.match(await fieldWarmUp(app, MON), FAST, tier + ': back once the limit is cleared');
  }
});

test('the easy warm-up applies to a started day, and finished days keep what they had', async () => {
  const app = await openMonday();
  await app.tick(MON, r => r.ex.id === 'g15');
  await app.setLimits({ areas: { speed: 'skip' } });
  assert.match(await fieldWarmUp(app, MON), EASY);
  app.setClock('2026-03-03T09:00');
  await app.noticeNewDay();
  assert.match(await fieldWarmUp(app, MON), FAST);
});

test('Easier keeps light work with about two-thirds of the sets', async () => {
  const app = await openLiftDay();
  // Four lifting sessions done: a newer player has 2 sets, which are never cut further.
  app.set('compliance', Object.fromEntries(['02', '09', '16', '23'].map(n => ['2026-02-' + n, { p: 10, d: 10, status: 'complete', op: 6, od: 6 }])));
  await app.setLimits({ areas: { squat: 'easy' } });
  const w = await app.openWeek(MON);
  // Split squats load it hard, so a single-leg RDL replaces them. The trap bar uses it lightly and stays.
  assert.equal(idsOn(w, WED), 'g16 o1 o5 o8 o10 o12 o14 g1 g2');
  const html = app.call('exerciseRowsHtml', w.days[2], w.rowsByDate[WED]);
  assert.match(html, /2x6-10 \(trimmed from 3x6-10\)/);
});

test('hurt mid-workout: what is left changes, finished days do not', async () => {
  const app = await openLiftDay();
  const monday = idsOn(await app.openWeek(MON), MON);
  await app.tick(WED, r => r.ex.id === 'o4');
  await app.setLimits({ areas: { hinge: 'skip', jumping: 'skip' } });
  const w = await app.openWeek(MON);
  assert.equal(idsOn(w, WED), 'g16 o2 o4 o8 o10 o12 o14 g2', 'trap bar swapped, Nordics dropped');
  assert.equal(idsOn(w, MON), monday, 'Monday keeps its landing drills');
});

test('LOOKS WRONG: tick an exercise, say it hurts, and a different one shows as done', async () => {
  const app = await openLiftDay();
  await app.tick(WED, r => r.ex.id === 'o1');
  await app.call('skipExerciseNamed', 'o1');
  const rows = (await app.openWeek(MON)).rowsByDate[WED];
  const done = rows.filter(r => app.stored('check:' + WED).includes(r.slotKey));
  assert.deepEqual(done.map(r => r.ex.name), ['Front Squat']);
});

test('LOOKS WRONG: undoing a limit does not bring back a started day\'s exercises', async () => {
  const undone = async started => {
    const app = await openLiftDay();
    if(started) await app.tick(WED, r => r.ex.id === 'o4');
    await app.setLimits({ areas: { hinge: 'skip' } });
    await app.setLimits({ areas: {} });
    return wednesday(app);
  };
  assert.equal(await undone(false), 'g16 o1 o4 o8 o10 o12 o14 g1 g2');
  assert.equal(await undone(true), 'g16 o2 o4 o8 o10 o12 o14 g2');
});

test('LOOKS WRONG: skipping an exercise you swapped in drops the slot instead of restoring the original', async () => {
  const afterSkip = async started => {
    const app = await openLiftDay();
    await app.call('loadDayOverrides', WED);
    app.set("overridesCache['" + WED + "']", { 'Wednesday:orange:upper_pull:0': 'o9' });    // rows instead of pull-ups
    if(started) await app.tick(WED, r => r.ex.id === 'o4');
    await app.call('skipExerciseNamed', 'o9');
    return wednesday(app);
  };
  assert.equal(await afterSkip(false), 'g16 o1 o4 o8 o10 o12 o14 g1 g2');
  assert.equal(await afterSkip(true), 'g16 o1 o4 o10 o12 o14 g1 g2', 'no pulling exercise at all');
});
