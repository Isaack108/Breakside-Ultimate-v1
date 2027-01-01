'use strict';
// The landing check, the fitness tests and the gates to Build and Advanced (js/engine/fitness-tests.js),
// and which work each kind of trained week lets grow. The rules are in
// docs/training-principles.md ("The gates to Build and Advanced" and "Fitness tests").

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-04-06', START = '2025-11-03';
const MEDIUM = 3, HIGH = 4;
const ONE_LEG = ['g19', 'g20'];
const add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
const day = (w, date) => w.days.find(d => d.dateStr === date);
const rows = (w, date) => w.rowsByDate[date];
const allRows = w => w.days.flatMap(d => rows(w, d.dateStr));
const landingDays = w => w.days.filter(d => rows(w, d.dateStr).some(r => r.catKey === 'landing')).map(d => d.dateStr);
const landingDose = (w, date) => rows(w, date).filter(r => r.catKey === 'landing').map(r => r.ex.vol.split(',')[0]);
const jumps = (app, w) => allRows(w).filter(r => r.catKey !== 'landing' && ((app.get('LIMIT_TAGS')[r.ex.id] || {}).jumping === 2 || ['r6', 'r8', 's12'].includes(r.ex.id))).map(r => r.ex.id);

const YES = { snap: true, broad: true, hop: true, bound: true, stop: true }, BOX = { box2: true, box1: true };
const NOT_HOP = { snap: true, broad: true, hop: false };
const check = (date, drills = YES, box = null) => ({ id: 't' + date, date, season: 'offseason', landing: { by: 'partner', drills, box } });
const BOXED = date => ({ ...check(date, YES, BOX), landA: true, landB: true, landC: true });

const done = { p: 4, d: 4, status: 'complete', op: 1, od: 1, sp: 1, sd: 1, vp: 2, vd: 2 };
// Days with Build's one-leg jumps in the last four weeks.
const JUMPED = Object.fromEntries([6, 13, 20, 27].flatMap(ago => { const date = add(MON, -ago); return [
  ['plan:' + date, { v: 2, scale: 1, tier: 'build', counts: { red: 1 }, prehab: [], rest: false, rows: [{ slotKey: 'x', exId: 'r29', color: 'green', catKey: 'build_jumps', occurrence: 0, orderRank: 0, orderIndex: 1 }] }],
  ['check:' + date, ['x']]]; }));
// On Monday 6 April, after `weeks` finished weeks with every day on record. `marks(i)` is
// what each week had; both kinds of session unless given.
async function after(weeks, { settings2 = {}, marks = () => ({ acc: true, land: true }), tests, seed = {} } = {}){
  const compliance = {};
  for(let i = 1; i <= weeks * 7; i++) compliance[add(MON, -i)] = { ...done, ...(i % 7 === 5 ? marks(Math.ceil(i / 7)) : {}) };
  return openApp({ now: MON + 'T09:00', seed: { progressionStart: START, compliance,
    settings2: { foundationStart: START, checklistDateKeyedSince: START, seasonPhase: 'offseason', ...settings2 }, ...(tests ? { tests } : {}), ...seed } });
}
const today = async app => { const now = app.get('todayStr'); return day(await app.openWeek(app.call('mondayOf', now)), now); };
const closed = async app => app.call('testsClosed', await today(app));
const due = async app => app.call('testsDue');

// ---------- which weeks count for what ----------
test('a week counts toward Advanced only with an acceleration and a landing session', async () => {
  const kinds = { 1: { acc: true, land: true }, 2: { acc: true }, 3: { land: true }, 4: {} };
  const p = (await after(4, { marks: i => kinds[i] })).call('foundationProgress');
  assert.deepEqual([p.adherentWeeks, p.sprintWeeks, p.landingWeeks, p.gateWeeks], [4, 2, 2, 1]);
});

test('sprint distance follows weeks with sprints, landings follow weeks with landings, and nothing else waits for them', async () => {
  const shown = async marks => {
    const app = await after(5, { marks: () => marks }), w = await app.openWeek(MON), all = allRows(w);
    return { metres: all.find(r => r.ex.id === 'r15').ex.vol, landings: landingDays(w).length, weeks: w.days[0].weeks };
  };
  const both = await shown({ acc: true, land: true }), noLanding = await shown({ acc: true }), noSprint = await shown({ land: true });
  assert.match(both.metres, /20 ?m/);
  assert.deepEqual([both.landings, both.weeks], [3, 5]);
  assert.deepEqual(noLanding, { ...both, landings: 2 });
  assert.match(noSprint.metres, /10 ?m/);
  assert.deepEqual([noSprint.landings, noSprint.weeks], [3, 5]);
});

test('no sprints planned: excused around a tournament or with four practices, not for a limit', async () => {
  // One finished week whose speed was never owed.
  const week = async (statuses, setup) => {
    const compliance = {};
    statuses.forEach((status, i) => { compliance[add(MON, i - 7)] = { ...done, sp: 0, sd: 0, status, ...(i === 1 ? { land: true } : {}) }; });
    const app = await after(0, { seed: { compliance } });
    if(setup) await setup(app);
    return app.call('foundationProgress').sprintWeeks;
  };
  const training = n => Array.from({ length: 7 }, (_, i) => i < n ? 'played' : 'complete');
  assert.equal(await week(training(0)), 0);
  assert.equal(await week(training(3)), 0);
  assert.equal(await week(training(4)), 1);
  assert.equal(await week(training(0), app => app.addEvent({ start: add(MON, -2), end: add(MON, -1) })), 1);
});

test('an Easy or sore-spot day can excuse one week without sprints, not two', async () => {
  const compliance = {};
  for(let i = 1; i <= 21; i++) compliance[add(MON, -i)] = { ...done, ...(i > 14 ? {} : { sp: 0, sd: 0 }), land: true, ...(i === 16 ? { acc: true } : {}) };
  const seen = async lowDays => {
    const app = await after(0, { seed: { compliance } });
    for(const n of lowDays) await app.checkIn(add(MON, n), 'spot');
    return app.call('foundationProgress').sprintWeeks;
  };
  assert.deepEqual([await seen([]), await seen([-12]), await seen([-12, -5])], [1, 2, 2]);
});

test('a tournament or a low day can excuse one week without landings, not two', async () => {
  const seen = async (tournaments, weeksWithout, lowDays = []) => {
    const app = await after(4, { marks: i => i > weeksWithout ? { acc: true, land: true } : { acc: true } });
    for(const n of tournaments) await app.addEvent({ id: 'e' + n, start: add(MON, n), end: add(MON, n + 1) });
    for(const n of lowDays) await app.checkIn(add(MON, n), 'easy');
    return app.call('foundationProgress').landingWeeks;
  };
  assert.deepEqual([await seen([], 1), await seen([-2], 1), await seen([], 1, [-3]), await seen([-2, -9], 2)], [3, 4, 4, 3]);
});

test('weeks in Advanced need no landing drills, before or after going back', async () => {
  const marks = () => ({ acc: true });
  const gate = async settings2 => (await after(4, { marks, settings2 })).call('foundationProgress').gateWeeks;
  assert.equal(await gate({ tier: 'advanced', tierUnlockedAt: add(MON, -14) }), 2);
  assert.equal(await gate({ advancedBefore: [{ from: add(MON, -28), to: add(MON, -7) }] }), 3);
});

// ---------- the landing check ----------
test('one drill that was not clean is enough; clean needs all five', async () => {
  const app = await after(0), result = (drills, box) => app.call('landingResult', { landing: { drills, box } });
  assert.deepEqual(result(YES), { check: 'clean', box: null });
  assert.deepEqual(result(YES, BOX), { check: 'clean', box: 'clean' });
  assert.deepEqual(result(NOT_HOP), { check: 'unclean', box: null });
  assert.deepEqual(result({ snap: true, broad: true }), { check: null, box: null });
  assert.deepEqual(result(YES, { box2: true, box1: false }), { check: 'unclean', box: 'unclean' });
  assert.deepEqual(result(YES, { box2: true }), { check: 'clean', box: null });
  assert.deepEqual(app.call('landingResult', null), { check: null, box: null });
});

test('two checks on one day: the one that was not clean counts', async () => {
  for(const tests of [[check(MON), check(MON, NOT_HOP)], [check(MON, NOT_HOP), check(MON)]]){
    assert.ok((await after(0, { tests })).call('uncleanCheck', MON));
  }
});

// ---------- the gates ----------
const clean = add(MON, -3), IN_BUILD = { tier: 'build', buildSince: add(MON, -7 * 10) };
test('the next stage starts the day after a clean check, not on the day', async () => {
  const start = async (weeks, settings2) => {
    const app = await after(weeks, { tests: [BOXED(MON)], settings2, seed: JUMPED }), was = app.get('settings.tier'), gate = app.call('tierGateStatus');
    assert.deepEqual([gate.weeksMet, gate.sessionsMet, gate.checkMet], [true, true, true]);
    await goTo(app, add(MON, 1));
    return [was, app.get('settings.tier'), app.get('settings.buildSince'), app.get('settings.tierUnlockedAt')];
  };
  assert.deepEqual(await start(12, {}), ['foundation', 'build', add(MON, 1), null]);
  assert.deepEqual(await start(17, IN_BUILD), ['build', 'advanced', IN_BUILD.buildSince, add(MON, 1)]);
});

test('Build needs 8 weeks, 12 landing sessions and the five drills', async () => {
  const tier = async (weeks, tests, marks) => (await after(weeks, { tests, marks })).get('settings.tier');
  assert.equal(await tier(12, [check(clean)]), 'build');
  assert.equal(await tier(8, [check(clean)]), 'foundation', '8 landing sessions');
  assert.equal(await tier(12, [check(clean)], i => ({ land: true, acc: i <= 7 })), 'foundation', 'a week short');
  assert.equal(await tier(12, [check(clean)], i => ({ land: true, acc: i <= 8 })), 'build');
  assert.equal(await tier(12, [check(add(MON, -9)), check(clean, NOT_HOP)]), 'foundation', 'a later check that was not clean');
  assert.equal(await tier(30, [BOXED(clean)]), 'build', 'never straight to Advanced');
  assert.equal(await tier(12, undefined), 'foundation');
});

test('Advanced needs 16 weeks, 8 of them in Build, and the box drills', async () => {
  const tier = async (weeks, tests, settings2 = IN_BUILD) => (await after(weeks, { tests, settings2, seed: JUMPED })).get('settings.tier');
  assert.equal(await tier(16, [BOXED(clean)]), 'advanced');
  assert.equal(await tier(15, [BOXED(clean)]), 'build', 'a week short');
  assert.equal(await tier(30, [BOXED(clean)], { tier: 'build', buildSince: add(MON, -49) }), 'build', '7 weeks in Build');
  assert.equal(await tier(16, [check(clean)]), 'build', 'no box drills');
  assert.equal(await tier(16, [BOXED(add(MON, -9)), check(clean, NOT_HOP)]), 'build', 'a later check that was not clean');
  assert.equal(await tier(16, undefined), 'build');
  assert.equal(await tier(16, [{ date: clean, bw: 160, oneRm: 300, jump: 100, height: 70, landA: true, landB: true, landC: true, shuttle: 50, shuttleTarget: 68 }]), 'build', 'an old self-judged check');
});

test('the box drills open only in Build after the weeks, landing sessions and jumps', async () => {
  const open = async (weeks, settings2) => (await after(weeks, { settings2, seed: JUMPED })).call('boxOpen');
  assert.deepEqual([await open(30), await open(15, IN_BUILD), await open(16, IN_BUILD), await open(0, { tier: 'advanced' })], [false, false, true, true]);
});

test('going back a stage holds until a new clean check, and the weeks still count', async () => {
  const since = add(MON, -14), open = () => after(17, { settings2: { tier: 'advanced', tierUnlockedAt: since, buildSince: add(MON, -84) }, tests: [BOXED(add(MON, -15))], seed: JUMPED });
  const app = await open();
  await app.call('goBackTo', 'foundation');
  assert.deepEqual([app.get('settings.advancedBefore'), app.get('settings.buildBefore')], [[{ from: since, to: MON }], [{ from: add(MON, -84), to: MON }]]);
  await goTo(app, add(MON, 1));
  assert.equal(app.get('settings.tier'), 'foundation');
  app.set('tests', [BOXED(add(MON, 1))]);
  await goTo(app, add(MON, 2));
  assert.equal(app.get('settings.tier'), 'build');
  await goTo(app, add(MON, 3));
  assert.equal(app.get('settings.tier'), 'advanced');

  const half = await open();
  await half.call('goBackTo', 'build');
  await goTo(half, add(MON, 1));
  assert.deepEqual([half.get('settings.tier'), half.get('settings.buildSince')], ['build', add(MON, -84)]);
  half.set('tests', [BOXED(add(MON, 1))]);
  await goTo(half, add(MON, 2));
  assert.equal(half.get('settings.tier'), 'advanced');
});

test('the override gives Build, and a player the old one put in Advanced moves there unless they have earned it', async () => {
  const app = await after(0);
  await app.call('overrideToBuild');
  assert.deepEqual([app.get('settings.tier'), app.get('settings.buildSince')], ['build', MON]);
  const old = (weeks, tests) => after(weeks, { tests, settings2: { tier: 'advanced', tierManualOverride: true, tierUnlockedAt: add(MON, -70) } });
  const moved = await old(12, [BOXED(clean)]);
  assert.deepEqual([moved.get('settings.tier'), moved.get('settings.buildSince'), moved.call('foundationProgress').buildWeeks], ['build', add(MON, -70), 10]);
  assert.equal((await old(17, [check(clean)])).get('settings.tier'), 'build');
  const earned = await old(17, [BOXED(clean)]);
  assert.deepEqual([earned.get('settings.tier'), earned.get('settings.tierManualOverride')], ['advanced', false]);
});

test('nobody in Advanced loses it to a check that was not clean', async () => {
  const app = await after(5, { settings2: { tier: 'advanced' }, tests: [check(clean, NOT_HOP)] });
  await goTo(app, add(MON, 1));
  assert.equal(app.get('settings.tier'), 'advanced');
});

// ---------- after a check that wasn't clean ----------
test('landings go low and onto two feet from the next day, for two weeks and two sessions', async () => {
  const app = await after(6, { tests: [] }), before = await app.openWeek(MON);
  const oneLeg = w => w.days.filter(d => rows(w, d.dateStr).some(r => ONE_LEG.includes(r.ex.id))).map(d => d.dateStr);
  assert.ok(oneLeg(before).length > 1);
  app.set('tests', [check(MON, NOT_HOP)]);
  const same = await app.openWeek(MON);
  assert.deepEqual(rows(same, MON).filter(r => r.catKey === 'landing').map(r => r.ex.vol), rows(before, MON).filter(r => r.catKey === 'landing').map(r => r.ex.vol), 'the day itself keeps its landings');
  assert.deepEqual(oneLeg(same).filter(d => d > MON), []);
  const next = await app.openWeek(add(MON, 7));
  assert.deepEqual(oneLeg(next), []);
  assert.equal(landingDays(next).length, 2);
  const third = await app.openWeek(add(MON, 14));
  assert.ok(oneLeg(third).length, 'two weeks on, if the sessions are done');
  assert.deepEqual(landingDose(third, oneLeg(third)[0]), ['2x4', '2x3', '1x3/side', '1x8'], 'still the smallest dose');
  // Nothing ticked by then: they stay off.
  await goTo(app, add(MON, 14));
  assert.deepEqual(oneLeg(await app.openWeek(add(MON, 14))), []);
  app.set('compliance', { ...app.get('compliance'), [add(MON, 9)]: { ...done, land: true }, [add(MON, 12)]: { ...done, land: true } });
  assert.ok(oneLeg(await app.openWeek(add(MON, 14))).length);
  app.set('tests', [check(MON, NOT_HOP), check(add(MON, 14))]);
  const back = await app.openWeek(add(MON, 14));
  assert.deepEqual(landingDose(back, landingDays(back)[0]).length, 4);
});

test('harder jumps, jump catches and layouts wait for a clean check, at both tiers', async () => {
  for(const tier of ['foundation', 'advanced']){
    let before = 0;
    for(const phase of ['offseason', 'inseason']){
      const app = await after(6, { settings2: { tier, seasonPhase: phase } });
      for(let i = 1; i < 6; i++) before += jumps(app, await app.openWeek(add(MON, 7 * i))).length;
      app.set('tests', [check(MON, NOT_HOP)]);
      for(let i = 0; i < 6; i++) assert.deepEqual(jumps(app, await app.openWeek(add(MON, 7 * i))), [], tier + ', week ' + i);
      app.set('tests', [check(MON, NOT_HOP), check(add(MON, 14))]);
      let later = 0;
      for(let i = 2; i < 6; i++) later += jumps(app, await app.openWeek(add(MON, 7 * i))).length;
      assert.ok(later > 0, 'they come back, ' + tier);
    }
    assert.ok(before > 0, 'there were some, ' + tier);
  }
});

test('a low or sore-spot day does not let a jump back in', async () => {
  const app = await after(6, { tests: [check(add(MON, -1), NOT_HOP)] }), seen = [];
  for(const kind of ['spot', 'lighter', { feel: 4, freshness: 3, soreWhere: 'upper' }]) for(let week = 0; week < 8; week++) for(let i = 0; i < 7; i++){
    const date = add(MON, 7 * week + i);
    if(date >= add(MON, 14) && kind !== 'spot') continue;
    await app.checkIn(date, kind);
    const w = await app.openWeek(add(MON, 7 * week));
    seen.push(...jumps(app, { days: [day(w, date)], rowsByDate: w.rowsByDate }));
  }
  assert.deepEqual(seen, []);
});

test('in Advanced a check that was not clean brings Foundation\'s small landing block', async () => {
  const app = await after(6, { settings2: { tier: 'advanced' } });
  const block = async () => { const w = await app.openWeek(add(MON, 7)), days = landingDays(w); return [days.length, landingDose(w, days[0]).length]; };
  assert.deepEqual(await block(), [3, 2]);
  app.set('tests', [check(MON, NOT_HOP)]);
  assert.deepEqual(await block(), [2, 3], 'low and on two feet: no one-leg drill');
});

test('finished days keep what they showed when a later check is not clean', async () => {
  const app = await after(6);
  await app.liveThrough(MON, add(MON, 6), () => true);
  await goTo(app, add(MON, 7));
  const was = JSON.stringify(allRows(await app.openWeek(MON)).map(r => [r.slotKey, r.ex.vol]));
  app.set('tests', [check(MON, NOT_HOP)]);
  assert.equal(JSON.stringify(allRows(await app.openWeek(MON)).map(r => [r.slotKey, r.ex.vol])), was);
});

test('two-foot landings count as a session only while one-leg landings are out', async () => {
  const ticks = { ['check:' + add(MON, -3)]: ['Fri:prevention:landing:0', 'Fri:prevention:landing:1'] }, compliance = { [add(MON, -3)]: { ...done, land: true } };
  const sessions = async tests => (await after(0, { seed: { ...ticks, compliance }, tests })).call('sessionsDone').landings;
  assert.deepEqual([await sessions(), await sessions([check(add(MON, -9), NOT_HOP)])], [0, 1]);
});

test('after 8 weeks away, reactive jumps need the box drills too', async () => {
  const compliance = {};
  for(let i = 61; i <= 116; i++) compliance[add(MON, -i)] = { ...done, ...(i % 7 ? {} : { acc: true }) };
  const app = await after(0, { settings2: { tier: 'advanced' }, seed: { compliance } });
  const reactive = async tests => {
    app.set('tests', tests);
    let n = 0;
    for(const i of [35, 42, 49]) n += allRows(await app.openWeek(add(MON, i))).filter(r => ['red', 'orange'].includes(r.color) && (app.get('LIMIT_TAGS')[r.ex.id] || {}).jumping === 2).length;
    return n;
  };
  const date = add(MON, 28);
  assert.equal(await reactive([]), 0);
  assert.equal(await reactive([check(date)]), 0, 'five drills only');
  assert.ok(await reactive([BOXED(date)]) > 0);
});

test('a clean retest gives nothing back until the next day', async () => {
  for(const tier of ['foundation', 'advanced']) for(let i = 14; i < 21; i++){
    const date = add(MON, i), first = check(MON, NOT_HOP), monday = add(MON, 14);
    const app = await after(6, { settings2: { tier }, tests: [first] });
    app.set('compliance', { ...app.get('compliance'), [add(MON, 2)]: { ...done, land: true }, [add(MON, 5)]: { ...done, land: true } });
    await goTo(app, date);
    const shown = async () => { const w = await app.openWeek(monday); return rows(w, date).map(r => r.slotKey + r.ex.id + r.ex.vol + r.orderNote); };
    const before = await shown();
    app.set('tests', [first, BOXED(date)]);
    assert.deepEqual(await shown(), before, tier + ' ' + date);
    const back = app.call('timeAwayToday').back;
    assert.match(app.call('returnNotes', back).join(' '), /was clean\. Harder jumps come back tomorrow/);
    assert.equal(app.call('testsDue'), null);
    await goTo(app, add(date, 1));
    assert.equal(((app.call('timeAwayToday').back || {}).low) || false, false);
  }
});

test('a day left unticked after an unclean check keeps its jumps out once it is over', async () => {
  for(const tier of ['foundation', 'advanced']){
    const app = await after(6, { settings2: { tier }, tests: [check(add(MON, -1), NOT_HOP)] });
    const shown = async date => { const w = await app.openWeek(MON); return rows(w, date).map(r => r.slotKey + r.ex.id + r.ex.vol); };
    for(let i = 0; i < 6; i++){
      const date = add(MON, i);
      await goTo(app, date);
      const live = await shown(date);
      await goTo(app, add(date, 1));
      assert.deepEqual(await shown(date), live, tier + ' ' + date);
    }
  }
});

// ---------- when tests are due ----------
test('tests are due after 4 trained weeks, at a change of season or after 16 weeks', async () => {
  assert.deepEqual([await due(await after(3)), await due(await after(4)), await due(await after(0, { settings2: { tier: 'advanced' } }))], [null, 'first', 'first']);
  const last = async (days, season = 'offseason') => due(await after(8, { tests: [{ ...check(add(MON, -days)), season }] }));
  assert.equal(await due(await after(8, { tests: [{ id: 's', date: add(MON, -1), sprint: 1.9, season: 'offseason' }] })), 'first', 'a sprint alone is not a landing check');
  assert.deepEqual([await last(60), await last(111), await last(112)], [null, null, 'season']);
  assert.deepEqual([await last(55, 'inseason'), await last(56, 'inseason')], [null, 'season']);
});

test('a retest is due two weeks after a check that was not clean, and the box drills once open', async () => {
  const retest = async days => due(await after(8, { tests: [check(add(MON, -days), NOT_HOP)] }));
  assert.deepEqual([await retest(13), await retest(14)], [null, 'retest']);
  const box = async days => due(await after(17, { settings2: IN_BUILD, seed: JUMPED, tests: [check(add(MON, -days))] }));
  assert.deepEqual([await box(13), await box(14)], [null, 'box']);
  const back = async days => due(await after(17, { settings2: { buildBefore: [{ from: add(MON, -40), to: add(MON, -1) }] }, tests: [check(add(MON, -days))] }));
  assert.deepEqual([await back(13), await back(14)], [null, 'build'], 'after going back to Foundation');
});

test('Today offers it only on a speed day at full size', async () => {
  const app = await after(5), w = await app.openWeek(MON);
  const speed = w.days.filter(d => d.counts.red > 0).map(d => d.dateStr), offered = [];
  for(const d of w.days){ await goTo(app, d.dateStr); if(app.call('isTestDay', await today(app))) offered.push(d.dateStr); }
  assert.deepEqual(offered, speed);
  await app.checkIn(app.get('todayStr'), 'lighter');
  assert.equal(app.call('isTestDay', await today(app)), false);
  assert.match(app.call('testDayHtml', day(w, speed[0])), speed[0] === app.get('todayStr') ? /Good day to test/ : /^$/);
});

// ---------- when the form is closed ----------
test('the form is closed, with a reason, when a test would not be safe', async () => {
  const says = async (setup, options) => { const app = await after(6, options); if(setup) await setup(app); return closed(app); };
  assert.equal(await says(), '');
  assert.match(await says(null, { marks: () => ({ acc: true }) }), /after 4 trained weeks/);
  for(const kind of ['lighter', 'easy', 'spot', { feel: 4, freshness: 3, soreWhere: 'upper' }]) assert.match(await says(app => app.checkIn(MON, kind)), /check-in changed/, JSON.stringify(kind));
  assert.equal(await says(app => app.checkIn(MON, 'full')), '');
  for(const areas of [{ jumping: 'easy' }, { hinge: 'easy' }, { speed: 'skip' }]) assert.match(await says(app => app.setLimits({ areas, skipEx: [], note: '' })), /limit is set on your legs/);
  assert.equal(await says(app => app.setLimits({ areas: { throwing: 'skip' }, skipEx: [], note: '' })), '');
  assert.match(await says(app => app.setLimits({ areas: {}, skipEx: ['o1'], note: '' })), /leg exercise is skipped/);
  for(const n of [-1, 0, 1]) assert.match(await says(app => app.setGame(add(MON, n), HIGH)), /hard practice or game.*next clear day/);
  assert.match(await says(app => app.addEvent({ start: add(MON, 7), end: add(MON, 8) })), /7 days before a tournament/);
  assert.equal(await says(app => app.addEvent({ start: add(MON, 8), end: add(MON, 9), prepDays: 3 })), '');
  assert.match(await says(app => app.addEvent({ start: add(MON, -2), end: add(MON, -1), recoveryDays: 2 })), /recovered/);
  assert.match(await says(null, { tests: [check(add(MON, -13), NOT_HOP)] }), /Retest from/);
  assert.equal(await says(null, { tests: [check(add(MON, -14), NOT_HOP)] }), '');
  assert.equal(await says(null, { tests: [check(MON, NOT_HOP)] }), '', 'today\'s own result can be corrected');
});

test('the form is closed while easing back', async () => {
  const away = async gap => {
    const compliance = {};
    for(let i = gap + 1; i <= gap + 56; i++) compliance[add(MON, -i)] = { ...done, ...(i % 7 === 5 ? { acc: true, land: true } : {}) };
    return after(0, { seed: { compliance } });
  };
  const short = await away(7);
  assert.match(await closed(short), /check-in|eased back/, 'the first day back');
  await short.tick(MON);
  await goTo(short, add(MON, 1));
  assert.equal(await closed(short), '');
  const long = await away(16);
  await long.liveThrough(MON, add(MON, 19), () => true);
  await goTo(long, add(MON, 20));
  assert.match(await closed(long), /eased back/, 'the third week');
  await long.tick(add(MON, 20));
  await goTo(long, add(MON, 21));
  assert.equal(await closed(long), '');
});

test('a rest day does not open the form early after pain, illness or time away', async () => {
  const restDay = async (app, monday) => (await app.openWeek(monday)).days.find(d => d.isRest).dateStr;
  for(const cause of ['pain', 'ill']){
    const app = await after(6), rest = await restDay(app, MON);
    await goTo(app, add(rest, -1));
    await app.checkIn(add(rest, -1), { feel: 1, freshness: 5, cause });
    await goTo(app, rest);
    assert.equal((await today(app)).isRest, true);
    assert.match(await closed(app), /eased back/, cause);
  }
  const compliance = {};
  for(let i = 31; i <= 86; i++) compliance[add(MON, -i)] = { ...done, ...(i % 7 === 5 ? { acc: true, land: true } : {}) };
  for(const monday of [MON, add(MON, 7), add(MON, 14)]){
    const back = await after(0, { seed: { compliance } }), rest = await restDay(back, monday);
    await back.liveThrough(MON, add(rest, -1), () => true);
    await goTo(back, rest);
    assert.match(await closed(back), /eased back/, rest);
  }
});

test('leaving Advanced after a check that was not clean still leads to a retest', async () => {
  const app = await after(1, { tests: [check(add(MON, -14), NOT_HOP)] });
  assert.deepEqual([await due(app), await closed(app)], ['retest', '']);
});

test('Nordic sets do not shrink in weeks still to come', async () => {
  const ticks = Object.fromEntries([1, 2, 3, 4].map(i => ['check:' + add(MON, -7 * i), ['Mon:prevention:posterior_chain_prehab:0', 'Mon:prevention:posterior_chain_prehab:1']]));
  const app = await after(5, { seed: ticks });
  for(const week of [0, 6, 12]) assert.equal((await app.openWeek(add(MON, 7 * week))).days[0].nordicSets, 3, 'week ' + week);
});

test('with a hard practice every second day it says to skip one', async () => {
  const app = await after(6);
  for(let i = -1; i <= 16; i += 2) await app.setGame(add(MON, i), HIGH);
  assert.match(await closed(app), /no clear day in the next two weeks\. Skip a practice/);
});

// ---------- saving, and the previous version ----------
test('a saved result keeps what the previous version reads, and never unlocks Advanced there', async () => {
  const app = await after(5, { settings2: { bodyweight: 150, height: 66 } });
  const made = (landing, old) => app.call('makeResult', old, { sprint: 1.95, jump: 80, landing });
  const five = made({ by: 'partner', drills: YES, box: null }), all = made({ by: 'partner', drills: YES, box: BOX });
  assert.deepEqual([five.bw, five.height, five.date, five.season, five.oneRm], [150, 66, MON, 'offseason', undefined]);
  assert.deepEqual([[five.landA, five.landB, five.landC], [all.landA, all.landB, all.landC]], [[false, false, false], [true, true, true]]);
  assert.equal(made(null, five).id, five.id, 'one result a day');
});

test('a plan stores the extra weeks only when they differ, and a started day keeps them', async () => {
  const stored = async marks => { const app = await after(3, { marks: () => marks }); await app.tick(MON); return app.stored('plan:' + MON); };
  const same = await stored({ acc: true, land: true }), other = await stored({ land: true });
  assert.deepEqual([same.weeks, 'sprintWeeks' in same, 'landingWeeks' in same], [3, false, false]);
  assert.deepEqual([other.weeks, other.sprintWeeks, 'landingWeeks' in other], [3, 0, false]);
});

// ---------- words ----------
test('the week\'s first landing day asks for a film, on days still to come', async () => {
  const app = await after(2), filmed = w => landingDays(w).filter(d => rows(w, d).some(r => /Film three landings/.test(r.orderNote || '')));
  const w = await app.openWeek(MON);
  assert.deepEqual(filmed(w), [landingDays(w)[0]]);
  await app.setGame(add(MON, 1), MEDIUM);
  await app.setGame(add(MON, 3), MEDIUM);
  const busy = await app.openWeek(MON);
  assert.deepEqual(filmed(busy), [landingDays(busy)[0]]);
});

test('no screen still asks for the lift, the jump ratio or the shuttle', () => {
  const fs = require('node:fs'), path = require('node:path'), root = path.join(__dirname, '..');
  for(const f of ['js/ui/progress.js', 'js/ui/progress-pages.js', 'js/ui/you.js', 'js/ui/tests.js', 'js/ui/how-it-works.js', 'README.md']){
    assert.doesNotMatch(fs.readFileSync(path.join(root, f), 'utf8'), /300[- ]y(ar)?d|1\.5x|1\.2x|test battery/i, f);
  }
});
