'use strict';
// The Build stage: which of its steps are open, its harder jumps, and what holds them back
// (js/engine/build.js). The rules are in docs/training-principles.md ("The Build stage").

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-04-06', START = '2025-11-03';
const PICKUP = 2, MEDIUM = 3;
const TWO_FEET = ['r27', 'r28'], ONE_LEG = ['r29', 'r30'], FAST = ['r25', 'r26'], CUTS = 'r31', TURNS = 'r9';
const NEW = [...TWO_FEET, ...ONE_LEG, ...FAST, CUTS, TURNS];
const add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
const rows = (w, date) => w.rowsByDate[date];
const allRows = w => w.days.flatMap(d => rows(w, d.dateStr));
const idsIn = w => allRows(w).map(r => r.ex.id);
const isJump = r => r.catKey === 'build_jumps';
const jumpDays = w => w.days.filter(d => rows(w, d.dateStr).some(isJump)).map(d => d.dateStr);
const landingDays = w => w.days.filter(d => rows(w, d.dateStr).some(r => r.catKey === 'landing')).map(d => d.dateStr);
const steps = async (app, date) => (await app.openWeek(app.call('mondayOf', date))).days.find(d => d.dateStr === date).openSteps;
// Foot contacts, counting a two-foot landing as one and a one-leg one on each side as two.
const contacts = list => list.filter(r => isJump(r) || r.catKey === 'landing').reduce((sum, r) => {
  const [, sets, reps, side] = r.ex.vol.match(/^(\d+)x(\d+)(\/side)?/);
  return sum + sets * reps * (side ? 2 : 1);
}, 0);

const YES = { snap: true, broad: true, hop: true, bound: true, stop: true };
const check = (date, drills = YES, box = null) => ({ id: 't' + date, date, season: 'offseason', landing: { by: 'partner', drills, box } });
const CLEAN = [check(add(MON, -3))];
const done = { p: 4, d: 4, status: 'complete', op: 1, od: 1, sp: 1, sd: 1, vp: 2, vd: 2 };
// In Build on Monday 6 April, after 12 trained weeks and `inBuild` of them in Build. `did`
// maps days before that Monday to the exercises ticked on them.
async function build({ settings2 = {}, tests = CLEAN, inBuild = 0, weeks = 12, did = {}, seed = {} } = {}){
  const compliance = {}, extra = {};
  for(let i = 1; i <= weeks * 7; i++) compliance[add(MON, -i)] = { ...done, ...(i % 7 === 5 ? { acc: true, land: true } : {}) };
  for(const [ago, ids] of Object.entries(did)){
    const date = add(MON, -ago);
    extra['plan:' + date] = { v: 2, scale: 1, tier: 'build', counts: { red: 3 }, prehab: [], rest: false,
      rows: ids.map(id => ({ slotKey: 'x:' + id, exId: id, color: 'red', catKey: 'top_speed', occurrence: 0, orderRank: 0, orderIndex: 1 })) };
    extra['check:' + date] = ids.map(id => 'x:' + id);
  }
  return openApp({ now: MON + 'T09:00', seed: { progressionStart: START, compliance, tests, ...extra, ...seed,
    settings2: { foundationStart: START, checklistDateKeyedSince: START, seasonPhase: 'offseason', tier: 'build', buildSince: add(MON, -7 * inBuild), ...settings2 } } });
}
// Work of every step, done `ago` days before this Monday and the week before that.
const ALL = ['r27', 'r29', 'r25', CUTS, TURNS];
const allDone = (ago = 6) => ({ [ago]: ALL, [ago + 7]: ALL });
const SETTLED = { inBuild: 6, did: { ...allDone(), 20: ALL, 27: ALL } };

// ---------- the steps ----------
test('living in Build adds one kind of work a week, in order, and 20 m sprints last', async () => {
  const app = await build(), first = {};
  for(let week = 0; week < 8; week++){
    const monday = add(MON, 7 * week);
    await app.liveThrough(monday, add(monday, 6), () => true);
    for(const id of idsIn(await app.openWeek(monday))) if(NEW.includes(id) && first[id] === undefined) first[id] = week;
  }
  assert.deepEqual([first.r27, first.r28], [0, 0]);
  assert.deepEqual([first.r29, first.r30], [1, 1]);
  assert.deepEqual([first.r25, first[CUTS], first[TURNS]], [2, 3, 4]);
  assert.equal(first.r26, 6, 'after four fast sessions');
});

test('nothing opens without a clean check, or before four landing sessions', async () => {
  const none = async opts => { const app = await build(opts), w = await app.openWeek(MON); return w.days.every(d => !d.openSteps.length) && !idsIn(w).some(id => NEW.includes(id)); };
  assert.equal(await none({ tests: [] }), true);
  assert.equal(await none({ tests: [check(add(MON, -3), { ...YES, hop: false })] }), true);
  assert.equal(await none({ weeks: 3 }), true, 'an override with three landing sessions');
  assert.equal(await none({ weeks: 4 }), false);
  assert.equal(await none({ settings2: { buildBefore: [{ from: add(MON, -40), to: add(MON, -2) }] } }), true, 'back from Foundation on an old check');
});

test('the steps open the day after the check, never on the day', async () => {
  const app = await build({ tests: [check(MON)] });
  assert.deepEqual([await steps(app, MON), await steps(app, add(MON, 1))], [[], ['twoFeet']]);
});

test('a step waits for the one before it, its weeks, and for flying sprints two flying sessions', async () => {
  const open = async (inBuild, did) => (await steps(await build({ inBuild, did }), MON)).join(' ');
  assert.equal(await open(5, {}), 'twoFeet', 'weeks alone open nothing');
  assert.equal(await open(0, { 6: ['r27'] }), 'twoFeet');
  assert.equal(await open(1, { 6: ['r28'] }), 'twoFeet oneLeg');
  assert.equal(await open(2, { 6: ['r27', 'r30'] }), 'twoFeet oneLeg', 'no flying sessions');
  assert.equal(await open(2, { 6: ['r27', 'r30', 'r24'], 13: ['r24'] }), 'twoFeet oneLeg fast');
  assert.equal(await open(2, { 6: ['r27', 'r30', 'r26'] }), 'twoFeet oneLeg fast');
  assert.equal(await open(3, { 6: ['r27', 'r30', 'r26'] }), 'twoFeet oneLeg fast cuts');
  assert.equal(await open(9, allDone()), 'twoFeet oneLeg fast cuts turns');
});

test('work not done for six weeks starts over, one kind at a time', async () => {
  const app = await build({ inBuild: 11, did: { 43: ALL, 50: ALL } });
  assert.deepEqual(await steps(app, MON), ['twoFeet']);
  const cutsOnly = await build({ inBuild: 11, did: { 43: ALL, 6: [CUTS] } });
  assert.deepEqual(await steps(cutsOnly, MON), ['twoFeet', 'cuts'], 'what was kept up stays');
});

test('nothing new starts in the five days before a tournament, and started work carries on', async () => {
  const app = await build({ inBuild: 1, did: { 6: ['r27'] } });
  assert.deepEqual(await steps(app, MON), ['twoFeet', 'oneLeg']);
  await app.addEvent({ start: add(MON, 5), end: add(MON, 6) });
  assert.deepEqual(await steps(app, MON), ['twoFeet']);
  await app.set('events[0].start', add(MON, 6));
  assert.deepEqual(await steps(app, MON), ['twoFeet', 'oneLeg']);
});

test('a step your limits rule out is passed over, and never brings the next one forward', async () => {
  const open = async (inBuild, areas, skipEx = []) => {
    const app = await build({ inBuild, did: { 6: ['r24', ...ALL.filter(id => id !== TURNS)], 13: ['r24'] } });
    await app.setLimits({ areas, skipEx });
    return (await steps(app, MON)).join(' ');
  };
  const NO_JUMPS = { jumping: 'easy' }, NO_SPEED = { speed: 'skip' };
  assert.equal(await open(3, NO_JUMPS), 'fast cuts');
  assert.equal(await open(3, { ...NO_JUMPS, speed: 'easy' }), '', 'sprinting that hurts takes full-speed cuts out too');
  for(const hurts of ['r15', 'r16', 'r24', 'r25']) assert.equal(await open(9, {}, [hurts]), 'twoFeet oneLeg', hurts);
  assert.equal(await open(9, NO_SPEED), 'twoFeet oneLeg', 'neither full-speed cuts nor sharp turns');
  assert.equal(await open(9, {}, [CUTS]), 'twoFeet oneLeg fast', 'cuts that hurt take the sharper turns out too');
  const early = async (inBuild, areas, did = ['r24']) => {
    const app = await build({ inBuild, did: { 6: did, 13: did } });
    await app.setLimits({ areas });
    return [(await steps(app, MON)).join(' '), (await steps(app, add(MON, 7))).join(' ')];
  };
  assert.deepEqual([await early(1, NO_JUMPS), await early(2, NO_JUMPS)], [['', ''], ['', 'fast']], 'from the week after the limit is set');
  assert.deepEqual([await early(2, NO_JUMPS, ['r24', 'r25']), await early(3, NO_JUMPS, ['r24', 'r25'])], [['fast', 'fast'], ['fast', 'fast cuts']]);
  const app = await build({ inBuild: 2, did: { 6: ['r24'], 13: ['r24'] } });
  await app.setLimits({ areas: NO_JUMPS });
  const w = await app.openWeek(add(MON, 7));
  assert.equal(jumpDays(w).length, 0);
  assert.ok(landingDays(w).every(d => rows(w, d).filter(r => r.catKey === 'landing').length > 1), 'Foundation\'s landing block instead');
});

test('"This hurts" never opens the next step in the same week', async () => {
  for(const [did, hurts] of [[['r24', 'r27', 'r29'], 'r15'], [['r24'], 'r27'], [['r24'], 'g18']]){
    const app = await build({ inBuild: 9, did: { 6: did, 13: did } }), before = await steps(app, MON);
    await app.setLimits({ areas: {}, skipEx: [hurts] });
    assert.deepEqual((await steps(app, MON)).filter(k => !before.includes(k)), [], hurts);
  }
});

test('cuts swapped for the moderate ones don\'t count as done', async () => {
  const app = await build({ inBuild: 4, did: { 6: ['r24', 'r27', 'r29', 'r25'], 13: ['r24', 'r27', 'r29', 'r25'] } }), w = await app.openWeek(MON);
  const date = w.days.find(d => d.counts.red > 0).dateStr, slot = rows(w, date).find(r => r.ex.id === CUTS).slotKey;
  app.set("overridesCache['" + date + "']", { [slot]: 'r10' });
  await app.tick(date);
  await goTo(app, add(MON, 7));
  assert.ok(!(await steps(app, add(MON, 7))).includes('turns'));
});

test('leaving Advanced in the previous version also asks for a new check', async () => {
  const app = await build({ settings2: { tier: 'foundation', buildSince: null, advancedBefore: [{ from: add(MON, -60), to: add(MON, -2) }] } });
  await app.call('overrideToBuild');
  assert.equal(app.call('stepsWait', add(MON, 1)), true);
  const down = await build({ ...SETTLED, settings2: { tier: 'advanced', tierUnlockedAt: add(MON, -14) } });
  await down.call('goBackTo', 'build');
  assert.equal(down.call('stepsWait', add(MON, 1)), false, 'from Advanced to Build, Build\'s work carries on');
});

test('Foundation and Advanced have no steps, and Foundation none of the new work', async () => {
  for(const tier of ['foundation', 'advanced']){
    const app = await build({ ...SETTLED, tests: [], settings2: { tier, buildSince: null } }), seen = new Set();
    for(let i = 0; i < 8; i++) idsIn(await app.openWeek(add(MON, 7 * i))).forEach(id => seen.add(id));
    assert.deepEqual(await steps(app, MON), []);
    assert.deepEqual(NEW.filter(id => seen.has(id)), tier === 'advanced' ? [CUTS, TURNS] : [], tier);
  }
});

// ---------- the jumps ----------
test('the first jump week has 35 contacts, then 64 and 74, with 50 in-season', async () => {
  const day = async opts => { const app = await build(opts), w = await app.openWeek(MON), date = jumpDays(w)[0]; return contacts(rows(w, date)); };
  assert.equal(await day({}), 35);
  assert.equal(await day({ inBuild: 1, did: { 6: ['r27'] } }), 64);
  assert.equal(await day(SETTLED), 74);
  assert.equal(await day({ ...SETTLED, settings2: { seasonPhase: 'inseason' } }), 50);
  assert.equal(await day({ inBuild: 8, did: { 30: ALL, 37: ALL } }), 35, 'after four weeks without jumps');
  assert.equal(await day({ settings2: { seasonPhase: 'inseason' } }), 35);
});

test('jumps follow two landing drills and come before the sprints, two-foot ones first', async () => {
  const w = await (await build(SETTLED)).openWeek(MON);
  const speed = w.days.find(d => d.counts.red > 0);
  const list = rows(w, speed.dateStr);
  assert.deepEqual(list.filter(r => r.color === 'red' || r.color === 'prevention').slice(0, 6).map(r => r.catKey),
    ['warm_up', 'landing', 'landing', 'build_jumps', 'build_jumps', 'acceleration']);
  assert.deepEqual([TWO_FEET.includes(list[3].ex.id), ONE_LEG.includes(list[4].ex.id)], [true, true]);
  assert.match(list[3].orderNote, /After the landing drills, before any sprints/);
});

test('over many schedules, jumps stay clear of hard days, lifts, pickups and each other', async () => {
  const schedules = [[], [[1, MEDIUM]], [[2, MEDIUM]], [[1, MEDIUM], [3, MEDIUM]], [[0, MEDIUM], [2, MEDIUM], [5, 4]], [[2, PICKUP], [5, PICKUP]], [[6, MEDIUM]], [[1, 1], [4, 1]]];
  let weeks = 0, days = 0;
  await Promise.all(schedules.flatMap(games => ['offseason', 'inseason'].map(async seasonPhase => {
    const app = await build({ ...SETTLED, settings2: { seasonPhase } }), all = [];
    for(let i = -1; i < 7; i++) for(const [d, level] of games) await app.setGame(add(MON, 7 * i + d), level);
    await app.addEvent({ start: add(MON, 26), end: add(MON, 27), prepDays: 3, recoveryDays: 2 });
    for(let i = 0; i < 6; i++){
      const w = await app.openWeek(add(MON, 7 * i)), about = JSON.stringify(games) + seasonPhase + i, on = jumpDays(w);
      weeks++; days += on.length;
      assert.ok(on.length <= 2, about);
      assert.ok(landingDays(w).length <= (on.length === 2 ? 2 : 3), about + ' landing days');
      for(const date of on){
        const d = w.days.find(x => x.dateStr === date);
        assert.ok(d.cls === 'open' && !app.call('isNearHardDay', d) && !d.isRest, about + ' ' + date);
        assert.ok(d.counts.red > 0 || !d.counts.orange, about + ' ' + date + ' with a lift');
        all.push(date);
      }
    }
    all.sort().forEach((d, i) => assert.ok(!i || app.call('daysBetween', all[i - 1], d) >= 2, all[i - 1] + ' ' + d));
  })));
  assert.ok(days > weeks, days + ' jump days in ' + weeks + ' weeks');
});

test('a low check-in or a sore spot takes the jumps out, and they are not owed', async () => {
  for(const answers of ['lighter', 'easy', 'spot']) for(const after of ['', 'off']){
    const app = await build(SETTLED), [first, second] = jumpDays(await app.openWeek(MON));
    await goTo(app, first);
    await app.checkIn(first, answers);
    let w = await app.openWeek(MON);
    assert.deepEqual(jumpDays(w), [second], answers);
    if(after){
      const d = w.days.find(x => x.dateStr === first), removed = app.call('removedUnits', d);
      assert.equal(removed.jumps, true, answers);
      app.set("dateStatusCache['" + first + "']", { ...app.get("dateStatusCache['" + first + "']"), off: true, removed });
      w = await app.openWeek(MON);
      assert.equal(jumpDays(w).length, 1, answers + ', then marked off');
    }
  }
});

test('a hard day added next to a started jump day takes out what is not ticked', async () => {
  const app = await build(SETTLED), [first] = jumpDays(await app.openWeek(MON));
  await app.tick(first, r => r.catKey === 'warm_up');
  await app.setGame(add(first, 1), MEDIUM);
  assert.ok(!jumpDays(await app.openWeek(MON)).includes(first));
});

test('coming back from time away, jumps wait until easing back is over', async () => {
  for(const away of [15, 30]){
    const app = await build({ inBuild: 6, did: allDone(away + 3) });
    const compliance = app.get('compliance');
    for(let i = 1; i <= away; i++) delete compliance[add(MON, -i)];
    app.set('compliance', compliance);
    for(let i = 0; i < 2; i++){
      const w = await app.openWeek(add(MON, 7 * i));
      assert.ok(w.days.some(d => d.back && d.back.weeks), away + ' days away');
      assert.deepEqual(jumpDays(w), [], away + ', week ' + i);
    }
  }
});

test('after pain, jumps wait for accelerations', async () => {
  const app = await build(SETTLED);
  await app.checkIn(MON, { feel: 1, freshness: 5, cause: 'pain' });
  const w = await app.openWeek(MON), runs = w.days.map(d => d.dateStr).filter(d => d > MON && rows(w, d).some(r => r.catKey === 'acceleration'));
  assert.ok(runs.length > 0);
  assert.deepEqual(jumpDays(w).filter(d => d <= runs[0]), [], 'planned as if the accelerations go well');
  await goTo(app, add(MON, 3));
  assert.ok(!jumpDays(await app.openWeek(MON)).includes(add(MON, 3)), 'and without them they wait');
});

test('after 8 weeks away, jumps also wait for a clean check three weeks in, without box drills', async () => {
  const app = await build(SETTLED), since = add(MON, -10);
  const back = async tests => { app.set('tests', tests); return app.call('returnOn', { idle: 0, ret: null, jumpsFrom: since }, add(MON, 14), false); };
  assert.equal((await back(CLEAN)).noJumps, true);
  assert.equal(await back([...CLEAN, check(add(MON, 12))]), null);
  assert.match(app.call('returnNotes', await back(CLEAN)).join(), /^Harder jumps wait for a new landing check/);
});

test('an unclean check takes the jumps out, and a clean one brings them back the day after', async () => {
  const app = await build({ ...SETTLED, tests: [...CLEAN, check(add(MON, -1), { ...YES, hop: false })] });
  for(let i = 0; i < 3; i++) assert.deepEqual(jumpDays(await app.openWeek(add(MON, 7 * i))), [], 'week ' + i);
  app.set('tests', [...CLEAN, check(add(MON, -1), { ...YES, hop: false }), check(add(MON, 13))]);
  assert.ok(jumpDays(await app.openWeek(add(MON, 14))).length > 0);
});

test('limits: Easier or Skip on jumping takes them out, and so does a jump or a landing drill that hurts', async () => {
  for(const level of ['easy', 'skip']){
    const app = await build(SETTLED);
    await app.setLimits({ areas: { jumping: level } });
    assert.deepEqual(jumpDays(await app.openWeek(MON)), [], level);
  }
  for(const hurts of ['r27', 'r30', 'g18', 'g20']) for(const started of [false, true]){
    const app = await build(SETTLED), [first] = jumpDays(await app.openWeek(MON));
    if(started) await app.tick(first, r => r.catKey === 'warm_up');
    await app.setLimits({ areas: {}, skipEx: [hurts] });
    assert.deepEqual(jumpDays(await app.openWeek(MON)), [], hurts);
  }
  const groin = await build(SETTLED);
  await groin.setLimits({ areas: { groin: 'easy' } });
  const oneLeg = idsIn(await groin.openWeek(MON)).filter(id => ONE_LEG.includes(id));
  assert.ok(oneLeg.length && oneLeg.every(id => id === 'r29'), 'the side bound gives way to its pair');
});

test('a flying sprint that hurts takes out all of them', async () => {
  for(const hurts of ['r24', ...FAST]){
    const app = await build(SETTLED);
    await app.setLimits({ areas: {}, skipEx: [hurts] });
    assert.deepEqual(idsIn(await app.openWeek(MON)).filter(id => ['r24', ...FAST].includes(id)), [], hurts);
  }
});

test('jumps already done are not planned again, whatever becomes of their day', async () => {
  for(const how of ['pickup', 'practice', 'off', 'sunday']){
    const day = how === 'sunday' ? add(MON, 6) : MON, app = await build({ ...SETTLED, seed: how === 'sunday' ? { ['check:' + day]: ['Sunday:red:build_jumps:0'] } : {} });
    if(how !== 'sunday'){
      assert.equal(jumpDays(await app.openWeek(MON))[0], MON);
      await app.tick(MON);
      if(how === 'off') await app.markOff(MON); else await app.setGame(MON, how === 'pickup' ? PICKUP : MEDIUM);
    }
    await goTo(app, add(day, 1));
    const after = jumpDays(await app.openWeek(app.call('mondayOf', add(day, 1)))).filter(d => d > day);
    assert.ok(after.length <= (how === 'sunday' ? 2 : 1), how + ' ' + after);
    assert.ok(after.every(d => app.call('daysBetween', day, d) >= 2), how + ' ' + after);
  }
});

test('layouts and other hard jumping for the disc stay off a jump day', async () => {
  const app = await build(SETTLED);
  let days = 0;
  for(let i = 0; i < 12; i++){
    const w = await app.openWeek(add(MON, 7 * i));
    for(const d of jumpDays(w)){ days++; assert.ok(!rows(w, d).some(r => ['s10', 's11', 's18'].includes(r.ex.id)), d); }
  }
  assert.ok(days > 12);
});

test('jumps never count toward the week, and a stored plan keeps them for the previous version', async () => {
  const app = await build(SETTLED), [first] = jumpDays(await app.openWeek(MON));
  await app.liveThrough(MON, add(first, 1), () => true);
  const plan = app.stored('plan:' + first), w = await app.openWeek(MON), red = rows(w, first).filter(r => r.color === 'red' && !isJump(r)).length;
  assert.deepEqual(plan.rows.filter(r => r.catKey === 'build_jumps').map(r => r.color), ['green', 'green']);
  assert.deepEqual([plan.tier, plan.jumps], ['build', 'full']);
  const score = app.get('compliance')[first];
  assert.deepEqual([score.sp, score.sd], [red, red]);
  assert.deepEqual(rows(w, first).filter(isJump).map(r => r.color), ['red', 'red'], 'on screen they are Red');
});

test('a finished day keeps its jumps and doses in Foundation, and after a later step', async () => {
  const app = await build(SETTLED);
  await app.liveThrough(MON, add(MON, 6), () => true);
  await goTo(app, add(MON, 7));
  const shown = async () => JSON.stringify(allRows(await app.openWeek(MON)).map(r => [r.slotKey, r.ex.id, r.ex.vol]));
  const was = await shown();
  await app.call('goBackTo', 'foundation');
  assert.equal(await shown(), was);
  assert.ok(!idsIn(await app.openWeek(add(MON, 7))).some(id => NEW.includes(id)));
});

// ---------- sprints, cuts and turns ----------
test('fast flying sprints: three over 10 m, four after two sessions, then 20 m, and relaxed while easing back', async () => {
  const fly = async (sessions, back) => {
    const did = { ...allDone() };
    delete did[6]; delete did[13];
    const list = ['r27', 'r29', CUTS, TURNS];
    for(let i = 0; i < sessions; i++) did[6 + 7 * i] = [...list, 'r25'];
    const app = await build({ inBuild: 9, did });
    const w = await app.openWeek(MON), d = w.days.find(x => x.counts.red > 0);
    if(back) return app.call('flyingFor', { ...d, back: { flying: true, top: false } }, { fresh: true, daysToEvent: null }).ex;
    return rows(w, d.dateStr).filter(r => r.catKey === 'top_speed').map(r => r.ex.id + ' ' + r.ex.vol.split(' ')[0]).join();
  };
  assert.deepEqual([await fly(1), await fly(2), await fly(4)], ['r25 3x10m', 'r25 4x10m', 'r26 3x20m']);
  assert.equal(await fly(4, true), 'r24');
});

test('5-10-5s have 2-3 reps in Build and 4-6 in Advanced', async () => {
  const reps = async tier => {
    const app = await build({ ...SETTLED, settings2: { tier } });
    for(let i = 0; i < 6; i++){ const r = allRows(await app.openWeek(add(MON, 7 * i))).find(x => x.ex.id === TURNS); if(r) return r.ex.vol.split(' ')[0]; }
  };
  assert.deepEqual([await reps('build'), await reps('advanced')], ['2-3', '4-6']);
});

test('full-speed cuts take the place of moderate ones, which stay as a swap', async () => {
  const app = await build(SETTLED), html = [];
  for(let i = 0; i < 6; i++){
    const w = await app.openWeek(add(MON, 7 * i));
    assert.ok(!idsIn(w).includes('r10'), 'week ' + i);
    for(const d of w.days) if(rows(w, d.dateStr).some(r => r.ex.id === CUTS)) html.push([d.dateStr, rows(w, d.dateStr).find(r => r.ex.id === CUTS).slotKey, app.call('exerciseRowsHtml', d, rows(w, d.dateStr))]);
  }
  const [date, slot, text] = html[0];
  assert.match(text, /value="r10"/);
  app.set("overridesCache['" + date + "']", { [slot]: 'r10' });
  assert.ok(idsIn(await app.openWeek(app.call('mondayOf', date))).includes('r10'));
  await app.setLimits({ areas: { speed: 'skip' } });
  assert.ok(app.call('catsFor', 'red').find(c => c.key === 'multidirectional_cod').list.some(x => x.id === 'r10'), 'a limit on top speed gives the moderate ones back');
});

test('swap menus offer nothing whose step has not opened', async () => {
  const app = await build(), w = await app.openWeek(MON);
  const html = w.days.map(d => app.call('exerciseRowsHtml', d, rows(w, d.dateStr))).join('');
  for(const id of [...ONE_LEG, ...FAST, CUTS, TURNS]) assert.ok(!html.includes('value="' + id + '"'), id);
  for(const id of TWO_FEET) assert.ok(html.includes('value="' + id + '"'), id);
});

// ---------- between stages ----------
test('Advanced also needs four days with one-leg jumps in the last six weeks', async () => {
  const BOXED = [check(add(MON, -1), YES, { box1: true, box2: true })];
  const tier = async (days, kind = 'r29') => (await build({ weeks: 17, inBuild: 10, tests: BOXED, did: Object.fromEntries([6, 13, 20, 27].slice(0, days).map(ago => [ago, [kind]])) })).get('settings.tier');
  assert.deepEqual([await tier(0), await tier(3), await tier(4), await tier(4, 'r27')], ['build', 'build', 'advanced', 'build']);
  const app = await build({ weeks: 17, inBuild: 10, tests: BOXED });
  assert.equal(app.call('boxOpen'), false);
  assert.match(app.call('gateNote', app.call('tierGateStatus')), /4 days with Build's one-leg jumps/);
});

test('going back a stage takes its unticked work off started and locked days, and ticked work stays', async () => {
  const left = async (from, to, pick) => {
    const app = await build({ ...SETTLED, settings2: { tier: from, tierUnlockedAt: from === 'advanced' ? add(MON, -42) : null } });
    const next = await app.openWeek(add(MON, 7)), locked = next.days.find(d => d.counts.red > 0);
    await app.call('lockDay', locked.dateStr, locked, rows(next, locked.dateStr));
    await app.openWeek(MON);
    await app.tick(MON, pick || (r => r.catKey === 'warm_up'));
    await app.call('goBackTo', to);
    const w = await app.openWeek(MON), later = await app.openWeek(add(MON, 7));
    return rows(w, MON).concat(rows(later, locked.dateStr)).filter(r => app.call('isAboveStage', app.call('findExercise', r.ex.id), app.call('findCategory', r.color, r.catKey))).map(r => r.ex.id);
  };
  assert.deepEqual(await left('build', 'foundation'), []);
  assert.deepEqual(await left('advanced', 'build'), []);
  assert.deepEqual(await left('advanced', 'foundation'), []);
  assert.ok((await left('build', 'foundation', isJump)).length === 2, 'ticked jumps stay');
});

test('ticking what stands in for harder work keeps it, and never counts as the harder exercise', async () => {
  for(const [from, to] of [['build', 'foundation'], ['advanced', 'foundation']]) for(const week of [0, 7, 14]){
    const app = await build({ ...SETTLED, settings2: { tier: from, tierUnlockedAt: from === 'advanced' ? add(MON, -42) : null } });
    const day = add(MON, week);
    await goTo(app, day);
    await app.tick(day, r => r.catKey === 'warm_up');
    await app.call('goBackTo', to);
    const shown = async () => rows(await app.openWeek(day), day).map(r => r.ex.id + ' ' + r.slotKey);
    const before = await shown();
    await app.tick(day);
    assert.deepEqual(await shown(), before, from + ', ticked');
    await goTo(app, add(day, 1));
    assert.deepEqual(await shown(), before, from + ', the day after');
    await goTo(app, add(day, 7));
    for(const id of [CUTS, TURNS]) assert.deepEqual(app.call('daysDone', [id], add(day, 7), 7), [], id);
  }
});

test('from Advanced to Build, a locked day keeps only what Build has open, at Build\'s dose', async () => {
  for(const tests of [[], CLEAN]) for(const week of [7, 14]){
    const app = await build({ ...SETTLED, tests, settings2: { tier: 'advanced', tierUnlockedAt: add(MON, -42) } });
    const w = await app.openWeek(add(MON, week)), d = w.days.find(x => rows(w, x.dateStr).some(r => r.catKey === 'multidirectional_cod'));
    await app.call('lockDay', d.dateStr, d, rows(w, d.dateStr));
    await app.call('goBackTo', 'build');
    const cut = rows(await app.openWeek(add(MON, week)), d.dateStr).find(r => r.catKey === 'multidirectional_cod');
    if(!tests.length) assert.equal(cut.ex.id, 'r10');
    else if(cut.ex.id === TURNS) assert.match(cut.ex.vol, /^2-3 reps/);
  }
});

// ---------- on screen ----------
test('the Athlete tab says what has joined and what comes next', async () => {
  const text = async opts => (await build(opts)).call('buildStepsHtml').replace(/<[^>]+>/g, '|');
  assert.match(await text({ tests: [] }), /Nothing new joins the plan until your landing check is clean/);
  assert.match(await text({}), /Started: \|Two-foot jumps — new now\|/);
  assert.match(await text({ inBuild: 0, did: { 6: ['r27'] } }), /Started: \|Two-foot jumps\|.*\|One-leg jumps — next\|/);
  assert.equal(await text({ tests: [], settings2: { tier: 'foundation' } }), '');
});
