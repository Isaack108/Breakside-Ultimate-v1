'use strict';
// A day without a gym or a field, a lift moved to another day, and a day swapped for other work.
// The rules are in docs/training-principles.md ("Substitutions").

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp, summarize } = require('./load-app.js');

const MON = '2026-03-02', TUE = '2026-03-03', WED = '2026-03-04', THU = '2026-03-05';
const STAGES = ['foundation', 'build', 'advanced'], PHASES = ['offseason', 'preseason', 'inseason'];
const SCHEDULES = [[], [[2, 3]], [[1, 1], [3, 3]], [[0, 3], [2, 3], [5, 4]]];
const open = (settings2 = {}, now = MON) => openApp({ now: now + 'T09:00', seed: { settings2 } });
const day = (w, date) => w.days.find(d => d.dateStr === date);
const ids = (w, date) => w.rowsByDate[date].map(r => r.ex.id);
const lifts = (w, date) => w.rowsByDate[date].filter(r => r.color === 'orange');
const liftDays = w => w.days.filter(d => lifts(w, d.dateStr).length).map(d => d.dateStr);
const units = (w, not) => w.days.filter(d => d.dateStr !== not).map(d => JSON.stringify(d.counts));
const total = (w, c) => w.days.reduce((s, d) => s + d.counts[c], 0);
const gear = (app, date, has) => app.call('setGear', date, has);
const change = (app, date, to) => app.call('changeDay', date, to);
const reach = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
// Every stage, phase and schedule.
const everyWeek = async fn => {
  for(const tier of STAGES) for(const seasonPhase of PHASES) for(const [n, games] of SCHEDULES.entries()){
    const app = await open({ tier, seasonPhase });
    for(const [i, level] of games) await app.setGame(app.call('addDays', MON, i), level);
    await fn(app, [tier, seasonPhase, n].join(' '));
  }
};

// ---------- no gym ----------
test('a day without a gym keeps its lifts in versions that fit, and moves no work', async () => {
  await everyWeek(async (app, about) => {
    const before = await app.openWeek(MON);
    for(const date of liftDays(before)) for(const has of ['dumbbells', 'none']){
      await gear(app, date, has);
      const w = await app.openWeek(MON), needs = w.rowsByDate[date].map(r => app.call('equipmentNeeded', r.ex));
      assert.ok(needs.every(k => !k || (has === 'dumbbells' && k === 'dumbbells')), about + ' ' + ids(w, date));
      assert.ok(lifts(w, date).length >= Math.min(4, lifts(before, date).length), about);
      assert.deepEqual(units(w), units(before), about);
      assert.ok(['first', 'later'].includes(day(w, date).lifts), about);
      const html = app.page( day(w, date), w.rowsByDate[date]);
      assert.doesNotMatch(html, /empty bar|safety pins|1-2 reps left/, about);
      for(const r of w.rowsByDate[date]) for(const id of app.swaps(day(w, date), w.rowsByDate[date], r)) assert.ok(!['gym'].concat(has === 'none' ? 'dumbbells' : []).includes(app.call('equipmentNeeded', { id })), about + ' swap ' + id);
      await gear(app, date, null);
      assert.deepEqual(summarize(await app.openWeek(MON)), summarize(before));
    }
  });
});

test('the gym lifts come back after a tick or a kept workout, and a ticked one stays', async () => {
  for(const tier of STAGES) for(const how of ['tick', 'keep', 'before']){
    const app = await open({ tier }), was = await app.openWeek(MON);
    const date = liftDays(was)[0], full = lifts(was, date).map(r => r.slotKey + r.ex.id), step = day(was, date).lifts;
    await reach(app, date);
    if(how === 'before') await app.tick(date, r => r.catKey === 'warm_up');
    await gear(app, date, 'none');
    if(how === 'tick') await app.tick(date, r => r.catKey === 'warm_up');
    if(how === 'keep') await app.call('keepDay', date, true);
    assert.ok(lifts(await app.openWeek(MON), date).every(r => !app.call('equipmentNeeded', r.ex)), tier + how);
    await gear(app, date, null);
    const w = await app.openWeek(MON);
    assert.deepEqual(lifts(w, date).map(r => r.slotKey + r.ex.id), full, tier + ' ' + how);
    assert.equal(day(w, date).lifts, step, tier + ' ' + how);
  }
});

test('with a lift ticked, only the others change', async () => {
  const app = await open({ tier: 'advanced' }), date = liftDays(await app.openWeek(MON))[0];
  await reach(app, date);
  const first = lifts(await app.openWeek(MON), date)[0];
  await app.tick(date, r => r.slotKey === first.slotKey);
  await gear(app, date, 'none');
  const now = lifts(await app.openWeek(MON), date);
  assert.equal(now[0].ex.id, first.ex.id);
  assert.ok(now.length > 1 && now.slice(1).every(r => !app.call('equipmentNeeded', r.ex)));
});

test('the day has the lesser of what the player has and what they said for it', async () => {
  const lacks = { since: '2026-02-01', gone: '2026-02-01', was: null };
  for(const [mine, today, left] of [['none', 'dumbbells', ''], ['dumbbells', 'none', ''], ['dumbbells', 'dumbbells', 'dumbbells']]){
    const app = await open({ equipment: { ...lacks, has: mine } }), date = liftDays(await app.openWeek(MON))[0];
    await gear(app, date, today);
    const needs = new Set(lifts(await app.openWeek(MON), date).map(r => app.call('equipmentNeeded', r.ex)));
    assert.ok([...needs].every(k => !k || k === left), mine + ' ' + today);
  }
});

// ---------- no field ----------
test('what needs a field: sprints, jumps, disc work and conditioning with cones or other players', async () => {
  const app = await open(), found = Object.entries(app.get('EXERCISES')).flatMap(([color, cats]) => cats.map(c => [color, c.key, c.list.filter(ex => app.call('needsField', ex)).length, c.list.length]));
  const which = color => found.filter(f => f[0] === color && f[2]).map(f => f[1]);
  assert.ok(found.every(f => f[2] === 0 || f[2] === f[3]));
  assert.deepEqual(which('blue'), ['rsa', 'shuttle_conditioning', 'game_specific', 'game_sim_rsa']);
  for(const color of ['orange', 'green', 'prevention']) assert.deepEqual(which(color), []);
  for(const color of ['red', 'skill']) assert.equal(which(color).length, app.get('EXERCISES')[color].length);
});

test('a day without a field has nothing that needs one, and the week gains no work', async () => {
  await everyWeek(async (app, about) => {
    const before = await app.openWeek(MON);
    for(const d of before.days.filter(x => x.cls === 'open' && !x.isRest)){
      await change(app, d.dateStr, { noField: true });
      const w = await app.openWeek(MON), rows = w.rowsByDate[d.dateStr];
      assert.ok(rows.every(r => !app.call('needsField', r.ex)), about + ' ' + d.dateStr + ' ' + ids(w, d.dateStr));
      assert.equal(new Set(rows.map(r => r.ex.id)).size, rows.length, about);
      assert.ok(!rows.some(r => ['b5', 'b6'].includes(r.ex.id)) || before.days.some(x => ids(before, x.dateStr).some(id => ['b5', 'b6'].includes(id))), about + ': all-out bike work');
      for(const c of ['red', 'orange', 'blue', 'skill']) assert.ok(total(w, c) <= total(before, c) + (c === 'skill' ? 1 : 0), about + ' ' + d.dateStr + ' ' + c);
      assert.ok(liftDays(w).length <= Math.max(2, liftDays(before).length), about);
      await change(app, d.dateStr, { noField: false });
      assert.deepEqual(summarize(await app.openWeek(MON)), summarize(before), about);
    }
  });
});

test('sprints never land on another day without a field', async () => {
  const app = await open(), was = await app.openWeek(MON);
  assert.ok(day(was, MON).counts.red > 0);
  await change(app, TUE, { noField: true });
  await change(app, MON, { noField: true });
  const w = await app.openWeek(MON);
  for(const date of [MON, TUE]) assert.equal(day(w, date).counts.red + day(w, date).counts.skill, 0);
  assert.equal(total(w, 'red'), total(was, 'red'));
});

test('a speed day already begun keeps what is ticked and owes nothing', async () => {
  for(const tier of STAGES){
    const app = await open({ tier }), was = await app.openWeek(MON);
    const done = was.rowsByDate[MON].filter(r => r.catKey === 'warm_up' || r.catKey === 'acceleration').map(r => r.slotKey);
    await app.tick(MON, r => done.includes(r.slotKey));
    const rest = units(await app.openWeek(MON), MON), all = ids(await app.openWeek(MON), MON);
    await change(app, MON, { noField: true });
    let w = await app.openWeek(MON);
    assert.deepEqual(units(w, MON), rest, tier);
    assert.ok(done.every(k => w.rowsByDate[MON].some(r => r.slotKey === k)), tier);
    assert.ok(w.rowsByDate[MON].every(r => !app.call('needsField', r.ex) || done.includes(r.slotKey)), tier);
    assert.ok(w.rowsByDate[MON].some(r => r.catKey === 'landing'), tier + ': landings stay');
    await change(app, MON, { noField: false });
    assert.deepEqual(ids(await app.openWeek(MON), MON), all, tier);
  }
});

test('a started conditioning day gets a tempo run for its games, which never counts as repeat sprints', async () => {
  let seen = 0;
  for(const tier of STAGES) for(const seasonPhase of PHASES){
    const app = await open({ tier, seasonPhase }), was = await app.openWeek(MON);
    for(const d of was.days.filter(x => x.counts.blue > 0 && was.rowsByDate[x.dateStr].filter(r => r.color === 'blue').some(r => app.call('needsField', r.ex)))){
      const other = was.rowsByDate[d.dateStr].find(r => r.color !== 'blue' && r.catKey !== 'warm_up');
      if(!other) continue;
      await app.call('tickRows', d, was.rowsByDate[d.dateStr], [other], true);
      await change(app, d.dateStr, { noField: true });
      const blue = (await app.openWeek(MON)).rowsByDate[d.dateStr].filter(r => r.color === 'blue');
      assert.ok(blue.some(r => r.ex.id === 'b3') && blue.every(r => !app.call('needsField', r.ex)), tier + seasonPhase);
      await app.tick(d.dateStr, r => r.ex.id === 'b3');
      assert.equal(app.call('tickedRepeats', d.dateStr), false);
      seen++;
      break;
    }
  }
  assert.ok(seen > 2, String(seen));
});

// ---------- lift another day ----------
test('a lift moved off a day goes to a safe one, or nowhere', async () => {
  await everyWeek(async (app, about) => {
    const before = await app.openWeek(MON);
    for(const date of liftDays(before)){
      await change(app, date, { noLifts: true });
      const w = await app.openWeek(MON);
      assert.deepEqual(lifts(w, date), [], about);
      assert.ok(liftDays(w).length <= liftDays(before).length && total(w, 'orange') <= total(before, 'orange'), about);
      await change(app, date, { noLifts: false });
      assert.deepEqual(summarize(await app.openWeek(MON)), summarize(before), about);
    }
  });
});

// ---------- together with everything else ----------
test('no gym and no field together, with limits, check-ins, a day off and another kind of day', async () => {
  for(const tier of STAGES) for(const answers of ['lighter', 'easy']) for(const limits of [{}, { running: 'skip' }]){
    const app = await open({ tier, limits: { areas: limits, skipEx: [] } });
    await change(app, MON, { noField: true });
    await gear(app, MON, 'none');
    const fits = async () => { const w = await app.openWeek(MON); return w.rowsByDate[MON].every(r => !app.call('needsField', r.ex) && !app.call('equipmentNeeded', r.ex)); };
    assert.ok(await fits());
    await app.checkIn(MON, answers);
    assert.ok(await fits(), tier + answers);
    await app.markOff(MON);
    await app.markOff(MON);
    assert.ok(await fits(), 'after a day off');
    await app.tapLevel(MON, 3);
    assert.deepEqual([app.stored('daystatus2:' + MON).noField, app.stored('daystatus2:' + MON).gear], [undefined, 'none']);
    await app.tapLevel(MON, 0);
    assert.ok((await app.openWeek(MON)).rowsByDate[MON].every(r => !app.call('equipmentNeeded', r.ex)));
  }
});

test('a day keeps what it was once it is over', async () => {
  const app = await open(), date = liftDays(await app.openWeek(MON))[0];
  await gear(app, date, 'none');
  await reach(app, date);
  const had = ids(await app.openWeek(MON), date);
  await app.tick(date, () => true);
  await reach(app, app.call('addDays', date, 3));
  await app.openWeek(MON);
  assert.deepEqual(ids(await app.openWeek(MON), date), had);
  assert.equal(app.stored('plan:' + date).whole, undefined);
});

// ---------- swapping the whole day ----------
test('a lift swapped in is one of the week\'s lifts', async () => {
  let seen = 0;
  await everyWeek(async (app, about) => {
    const before = await app.openWeek(MON);
    for(const d of before.days.filter(x => x.cls === 'open' && x.counts.blue > 0 && !x.counts.orange && !x.counts.red)){
      await app.swapDay(d.dateStr, 'orange');
      const w = await app.openWeek(MON);
      assert.ok(lifts(w, d.dateStr).length, about);
      assert.ok(liftDays(w).length <= Math.max(1, liftDays(before).length), about + ' ' + d.dateStr + ': ' + summarize(w).join(' | '));
      seen++;
      await app.swapDay(d.dateStr, null);
      assert.deepEqual(summarize(await app.openWeek(MON)), summarize(before), about);
    }
  });
  assert.ok(seen > 30, String(seen));
});

test('a low check-in leaves the same work owed before a change and after it', async () => {
  const CHANGES = {
    recovery: app => app.swapDay(MON, 'green'), conditioning: app => app.swapDay(MON, 'blue'),
    field: app => change(app, MON, { noField: true })
  };
  for(const tier of STAGES) for(const answers of ['lighter', 'easy']) for(const [name, apply] of Object.entries(CHANGES)){
    const week = async (app, steps) => { await app.openWeek(MON); for(const step of steps) await step(app); return units(await app.openWeek(MON), MON); };
    const check = app => app.checkIn(MON, answers);
    const first = await week(await open({ tier }), [check, apply]), after = await week(await open({ tier }), [apply, check]);
    assert.deepEqual(after, first, [tier, answers, name].join(' '));
  }
});

test('taking a change back, or raising the check-in, gives the whole day back', async () => {
  for(const to of [{ noField: true }, { noField: true, noLifts: true }]){
    const app = await open(), was = summarize(await app.openWeek(MON));
    await change(app, MON, to);
    await app.checkIn(MON, 'easy');
    await app.checkIn(MON, { feel: 5, freshness: 5 });
    await change(app, MON, { noField: false, noLifts: false });
    assert.deepEqual(summarize(await app.openWeek(MON)), was);
  }
});

// ---------- what the dialog offers ----------
// The choices on a day, as the dialog works them out.
const offers = async (app, date) => {
  const w = await app.openWeek(app.call('mondayOf', date)), d = day(w, date), begun = await app.call('dayBegun', date);
  const primary = ['orange', 'red', 'blue', 'skill'].find(c => d.counts[c] > 0);
  return app.call('onDay', date, () => app.call('gymChoices', d, begun).concat(app.call('fieldChoices', d, begun), begun || !primary ? [] : app.call('pillarChoices', d, primary)).map(c => c.key));
};

test('a day counts as started by a check-in\'s stand-in or a logged set, and then owes nothing', async () => {
  const START = {
    'a stand-in': async (app, date) => { await app.checkIn(date, 'lighter'); await app.tick(date, r => r.color === 'orange' && /:easier$/.test(r.slotKey)); },
    'a logged set': async (app, date) => { const r = lifts(await app.openWeek(MON), date)[0]; await app.call('logSet', date, r.slotKey, r.ex.id, { weight: 60, reps: 6 }); }
  };
  for(const [name, start] of Object.entries(START)){
    const app = await open({ tier: 'advanced' }), date = liftDays(await app.openWeek(MON))[0];
    await reach(app, date);
    assert.equal(await app.call('dayBegun', date), false);
    await start(app, date);
    assert.equal(await app.call('dayBegun', date), true, name);
    const rest = units(await app.openWeek(MON), date);
    assert.ok(!(await offers(app, date)).some(k => k === 'lift' || k.startsWith('swap-')), name);
    await change(app, date, { noField: true });
    const w = await app.openWeek(MON);
    assert.deepEqual(units(w, date), rest, name);
    assert.ok(lifts(w, date).length, name + ': the lifts stay');
  }
});

test('a lift is offered only while the week has one left to place, and not next to another', async () => {
  for(const settings of [{ tier: 'build' }, { tier: 'build', seasonPhase: 'inseason', goalPicks: [{ from: '2025-06-02', goal: 'light' }] }]){
    const app = await open(settings);
    let most = liftDays(await app.openWeek(MON)).length, seen = 0;
    for(let i = 0; i < 7; i++){
      const date = app.call('addDays', MON, i);
      await reach(app, date);
      const w = await app.openWeek(MON);
      if(day(w, date).counts.blue > 0 && !day(w, date).counts.orange){
        seen++;
        if((await offers(app, date)).includes('swap-orange')){
          await app.swapDay(date, 'orange');
          const after = await app.openWeek(MON), had = liftDays(after);
          assert.ok(had.length <= most, date + ' ' + summarize(after).join(' | '));
          assert.ok(!had.includes(app.call('addDays', date, -1)), date + ': the day after a lift');
          await app.swapDay(date, null);
        }
      }
      await app.tick(date, () => true);
    }
    assert.ok(seen, 'some conditioning');
  }
});

test('the dialog offers what fits the day', async () => {
  const app = await open({ tier: 'build' }), w = await app.openWeek(MON), date = liftDays(w)[0];
  const got = await offers(app, date);
  for(const k of ['dumbbells', 'none', 'lift']) assert.ok(got.includes(k), k);
  assert.ok((await offers(app, MON)).includes('field'));
  // With no lifts, no talk of dumbbell lifts.
  for(const d of w.days.filter(x => !lifts(w, x.dateStr).length)) assert.ok(!(await offers(app, d.dateStr)).some(k => k === 'dumbbells' || k === 'lift'), d.dateStr);
  // A choice made before the day started can't be taken back once it has.
  await change(app, MON, { noField: true });
  assert.ok((await offers(app, MON)).includes('field'));
  await change(app, date, { noLifts: true });
  assert.ok((await offers(app, date)).includes('lift'));
  await reach(app, date);
  await app.tick(date, r => !['warm_up'].includes(r.catKey));
  assert.ok(!(await offers(app, date)).includes('lift'));
  // One made after can, because the day still holds the work.
  const later = await open();
  await later.openWeek(MON);
  await later.tick(MON, r => r.catKey === 'acceleration');
  await change(later, MON, { noField: true });
  assert.ok((await offers(later, MON)).includes('field'));
});
