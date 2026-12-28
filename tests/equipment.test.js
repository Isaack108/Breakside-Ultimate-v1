'use strict';
// Plans for a full gym, dumbbells only or no gym: what each leaves in plans and swaps, a change
// partway through a week, and barbells stopping and coming back. The rules are in
// docs/training-principles.md ("Equipment").

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-03-02', WED = '2026-03-04', NEXT_MON = '2026-03-09';
const LACKING = ['dumbbells', 'none'];
const HOME = { has: 'none', since: '2026-02-01', gone: '2026-02-01', was: null };
const without = (has, date = '2026-02-01') => ({ ...HOME, has, since: date, gone: date });
const all = w => w.days.flatMap(d => w.rowsByDate[d.dateStr]);
const ids = (w, date) => w.rowsByDate[date].map(r => r.ex.id);
const lifts = (w, date) => w.rowsByDate[date].filter(r => r.color === 'orange');
const liftIds = (w, date) => lifts(w, date).map(r => r.ex.id);
const liftDates = w => w.days.map(d => d.dateStr).filter(d => lifts(w, d).length);
const steps = w => [...new Set(w.days.filter(d => d.counts.orange > 0).map(d => d.lifts))];

// ---------- the list ----------
test('every exercise has been checked for what it needs', async () => {
  const app = await openApp({ now: MON + 'T09:00' }), found = {};
  const bank = Object.values(app.get('EXERCISES')).flat().flatMap(c => c.list);
  new Map(bank.map(ex => [ex.id, ex])).forEach(ex => { const k = app.call('equipmentNeeded', ex) || 'nothing'; (found[k] = found[k] || []).push(ex.id); });
  const sorted = list => list.sort((a, b) => a[0].localeCompare(b[0]) || a.slice(1) - b.slice(1)).join(' ');
  // Adding an exercise? Decide what it needs (NEEDS in js/engine/equipment.js), then list it here.
  assert.equal(sorted(found.gym), 'b5 b6 b10 g7 g9 g11 g22 g29 o1 o2 o3 o6 o8 o10 o11 o12 o13 o16 o20 o21 o29 o31 r3 r11 r12 r13 r14 r20 r21 r22');
  assert.equal(sorted(found.dumbbells), 'o4 o5 o7 o9 o14 o15 o22 o25 o28');
  assert.equal(sorted(found.nothing), 'b1 b2 b3 b4 b7 b8 b9 b20 b21 b22 b23 g1 g2 g3 g4 g5 g6 g8 g10 g12 g13 g14 g15 g16 g17 g18 g19 g20 g21 g23 g24 g25 g26 g27 g28 g30 g31 g32 ' +
    'o23 o24 o26 o27 o30 r1 r2 r4 r5 r6 r7 r8 r9 r10 r15 r16 r23 r24 r25 r26 r27 r28 r29 r30 r31 s1 s2 s3 s4 s5 s6 s7 s8 s9 s10 s11 s12 s13 s14 s15 s16 s17 s18 s19');
});

test('how-tos that need nothing special give something from home for a bench or a band', async () => {
  const app = await openApp({ now: MON + 'T09:00' }), how = app.get('HOW_TO');
  for(const [id, steps] of Object.entries(how)){
    if(app.call('equipmentNeeded', { id }) === 'gym' || id === 'o4') continue;   // Bulgarian split squats come with barbells
    const text = steps.join(' ');
    if(/\bbench\b/.test(text)) assert.match(text, /chair|sofa|table/, id);
    if(/\bband\b/.test(text)) assert.match(text, /without one|or 10 lateral lunges|no band/, id);
    if(/dumbbell/.test(text) && !app.call('equipmentNeeded', { id })) assert.match(text, /backpack|bottle/, id);
  }
});

// ---------- the plans ----------
// Everything a week shows and offers as a swap.
const offered = (app, w) => {
  const names = new Map(Object.values(app.get('EXERCISES')).flat().flatMap(c => c.list).map(ex => [ex.id, ex]));
  return [...new Set(w.days.flatMap(d => (app.call('exerciseRowsHtml', d, w.rowsByDate[d.dateStr]).match(/<option value="(\w+)"/g) || []).map(s => s.split('"')[1])))].map(id => names.get(id));
};
const SCHEDULES = [[], [[2, 3]], [[1, 1], [3, 3]], [[1, 3], [3, 3], [5, 4]]];
test('no plan or swap needs what the player lacks, at any stage, phase, goal or limit', async () => {
  let weeks = 0;
  await Promise.all(['foundation', 'build', 'advanced'].map(async tier => {
    for(const seasonPhase of ['offseason', 'preseason', 'inseason']) for(const goal of ['competitive', 'light']) for(const limited of [{}, { running: 'skip' }, { squat: 'easy' }, { hinge: 'skip', jumping: 'easy' }]){
      const full = await openApp({ now: MON + 'T09:00', seed: { settings2: { tier, seasonPhase, goalPicks: [{ from: '2025-06-02', goal }], limits: { areas: limited, skipEx: [] } } } });
      for(const [n, games] of SCHEDULES.entries()){
        for(const d of [1, 2, 3, 5]) await full.setGame(full.call('addDays', MON, d), (games.find(g => g[0] === d) || [0, 0])[1]);
        full.set('settings.equipment', null);
        const gym = await full.openWeek(MON);
        for(const has of LACKING){
          full.set('settings.equipment', without(has));
          const w = await full.openWeek(MON), about = [tier, seasonPhase, goal, JSON.stringify(limited), n, has].join(' ');
          weeks++;
          assert.deepEqual(all(w).map(r => r.ex).concat(offered(full, w)).filter(ex => full.call('lacksEquipment', ex)).map(ex => ex.id), [], about);
          for(const d of w.days){
            const rows = w.rowsByDate[d.dateStr], seen = rows.map(r => r.ex.id);
            assert.equal(new Set(seen).size, seen.length, about + ': the same exercise twice on ' + d.dateStr);
            if(d.counts.orange >= 3 && !limited.hinge) assert.deepEqual(lifts(w, d.dateStr).map(r => r.catKey), ['lift_squat', 'lift_hinge', 'lift_push', 'lift_pull'], about);
          }
          // The bones of the week are the same.
          const kept = x => all(x).filter(r => ['g1', 'g2', 'g17', 'g18', 'g19', 'g20'].includes(r.ex.id)).length;
          assert.equal(kept(w), kept(gym), about + ': Nordics, Copenhagens and landings');
          // Easier squats still leave a squat.
          if(limited.squat && w.days.some(d => d.counts.orange >= 3)) assert.ok(all(w).some(r => r.ex.id === 'o23'), about);
        }
      }
    }
  }));
  assert.ok(weeks > 500);
});

test('the lifts with dumbbells and without a gym', async () => {
  const app = await openApp({ now: MON + 'T09:00' });
  const week = async has => { app.set('settings.equipment', without(has)); const w = await app.openWeek(MON); return liftDates(w).map(d => liftIds(w, d)); };
  assert.deepEqual(await week('dumbbells'), [['o23', 'o25', 'o27', 'o9'], ['o24', 'o25', 'o28', 'o9']]);
  assert.deepEqual(await week('none'), [['o23', 'o26', 'o27', 'o30'], ['o24', 'o26', 'o27', 'o30']]);
});

test('without a bike a tempo run takes its place, never two on one day, and arm care needs no band', async () => {
  const seen = new Set();
  for(const seasonPhase of ['offseason', 'preseason', 'inseason']){
    const app = await openApp({ now: MON + 'T09:00', seed: { settings2: { tier: 'build', seasonPhase, equipment: HOME } } });
    for(const m of [MON, NEXT_MON, '2026-03-16']) for(const swapped of [null, WED]){
      if(swapped) await app.swapDay(app.call('addDays', m, 2), 'blue').catch(() => {});
      const w = await app.openWeek(m);
      for(const d of w.days){
        const blue = w.rowsByDate[d.dateStr].filter(r => r.color === 'blue');
        blue.filter(r => r.catKey === 'alt_modality').forEach(r => seen.add(r.ex.id));
        assert.ok(blue.filter(r => r.ex.id === 'b3').length <= 1);
        const arm = w.rowsByDate[d.dateStr].filter(r => r.catKey === 'arm_care').map(r => r.ex.id);
        if(arm.length) assert.deepEqual(arm.sort(), ['g30', 'g31', 'g32']);
      }
    }
  }
  assert.deepEqual([...seen], ['b3']);
});

test('a day swapped to conditioning still opens when limits leave no conditioning', async () => {
  for(const has of ['gym', 'dumbbells']){
    const app = await openApp({ now: MON + 'T09:00', seed: { settings2: { equipment: has === 'gym' ? null : without(has), limits: { areas: { running: 'skip' }, skipEx: ['b5', 'b6', 'b10'] } } } });
    await app.setGame('2026-03-03', 4);
    await app.openWeek(MON);
    app.set('daySubstitutions["' + WED + '"]', { originalColor: 'orange', originalUnits: 3, substituteColor: 'blue', substituteUnits: 3 });
    const w = await app.openWeek(MON);
    assert.ok(all(w).every(r => r.color !== 'blue'));
  }
});

// ---------- a change partway through a week ----------
const started = async (settings = {}) => {
  const app = await openApp({ now: MON + 'T09:00', seed: { settings2: settings } });
  const w = await app.openWeek(MON), day = liftDates(w)[0];
  app.setClock(day + 'T18:00');
  await app.noticeNewDay();
  return { app, day };
};
const change = async (app, has) => { await app.call('changeEquipment', has); await app.call('limitLiveDays'); };

for(const tier of ['foundation', 'advanced']) test('a started day changes what is not ticked, and has it back the same day: ' + tier, async () => {
  const { app, day } = await started({ tier });
  const before = await app.openWeek(MON), first = lifts(before, day)[0];
  await app.tick(day, r => r.ex.id === first.ex.id);
  const plan = app.stored('plan:' + day);
  await change(app, 'none');
  let w = await app.openWeek(MON);
  const now = lifts(w, day), left = now.slice(1);
  assert.equal(now[0].ex.id, first.ex.id, 'the ticked lift stays');
  assert.ok(left.length >= 3, 'the others have stand-ins: ' + now.map(r => r.ex.id));
  assert.ok(left.every(r => !app.call('lacksEquipment', r.ex)));
  if(tier === 'advanced') assert.ok(left.some(r => ['o26'].includes(r.ex.id)), 'a hinge is among them');
  await change(app, 'dumbbells');
  await change(app, 'gym');
  assert.equal(app.get('settings.equipment'), null);
  w = await app.openWeek(MON);
  assert.deepEqual(ids(w, day), ids(before, day));
  assert.deepEqual(app.stored('plan:' + day).rows, plan.rows);
});

test('finished days keep what they had, and a kept day takes the change', async () => {
  const { app, day } = await started({ tier: 'advanced' });
  await app.tick(day);
  const done = ids(await app.openWeek(MON), day), next = liftDates(await app.openWeek(NEXT_MON))[0];
  await app.call('keepDay', next, true);
  app.setClock(app.call('addDays', day, 1) + 'T09:00');
  await app.noticeNewDay();
  await change(app, 'none');
  assert.deepEqual(ids(await app.openWeek(MON), day), done);
  const w = await app.openWeek(NEXT_MON);
  assert.ok(liftIds(w, next).length >= 3);
  assert.ok(w.rowsByDate[next].every(r => !app.call('lacksEquipment', r.ex)));
});

test('taking a tick back without a gym brings in the stand-in', async () => {
  const { app, day } = await started();
  const w0 = await app.openWeek(MON), pull = lifts(w0, day).find(r => r.catKey === 'lift_pull');
  assert.equal(pull.ex.id, 'o9');
  await app.tick(day, r => r.slotKey === pull.slotKey);
  await change(app, 'none');
  assert.ok(liftIds(await app.openWeek(MON), day).includes('o9'));
  await app.untick(day, r => r.slotKey === pull.slotKey);
  assert.ok(liftIds(await app.openWeek(MON), day).includes('o30'));
});

// ---------- barbells ----------
// A player on 2 March with a lifting day in each of the `n` weeks before, on barbells after 8.
const day = (n, d = 0) => new Date(Date.UTC(2026, 2, 2 + 7 * n + d)).toISOString().slice(0, 10);
async function onBarbells(n, settings = {}, extra = {}){
  const dates = Array.from({ length: n + 8 }, (_, i) => day(i - n - 8, 2));
  const app = await openApp({ now: MON + 'T09:00', seed: { settings2: { barbellsFrom: day(-n), ...settings }, progressionStart: '2025-06-02', ...extra } });
  app.set('settings.foundationStart', '2025-06-02');
  app.set('settings.checklistDateKeyedSince', '2025-06-02');
  app.set('compliance', Object.fromEntries(dates.map(d => [d, { p: 6, d: 6, status: 'complete', op: 4, od: 4 }])));
  app.call('clearProgressionMemo');
  return app;
}
// Moves on to a date, doing everything planned on the way.
const goTo = async (app, date) => {
  await app.liveThrough(app.get('todayStr'), app.call('addDays', date, -1));
  app.setClock(date + 'T09:00');
  await app.noticeNewDay();
};
const stepsFor = async (app, n, from = 0) => { const out = []; for(let i = from; i < from + n; i++) out.push(...steps(await app.openWeek(day(i)))); return out; };

test('without a gym there are no barbells, no question about them, and no way to start them', async () => {
  const app = await onBarbells(12);
  assert.notEqual(steps(await app.openWeek(MON))[0], 'later');
  await change(app, 'dumbbells');
  assert.deepEqual(await stepsFor(app, 3), ['later', 'later', 'later']);
  assert.equal(app.call('barbellsClosed'), 'Barbells need a full gym.');
  const card = app.call('liftingStepsHtml');
  assert.match(card, /Barbells need a full gym/);
  assert.doesNotMatch(card, /data-barbells/);
  // Someone who was never asked isn't asked now.
  const other = await onBarbells(4, { barbellsFrom: undefined });
  const w = await other.openWeek(MON);
  assert.equal(other.call('barbellsDue', w.days[0]), true);
  await change(other, 'none');
  assert.equal(other.call('barbellsDue', (await other.openWeek(MON)).days[0]), false);
});

test('a gym back within a week changes nothing after it', async () => {
  const app = await onBarbells(12), before = await stepsFor(app, 4);
  await change(app, 'none');
  await goTo(app, day(0, 6));
  await change(app, 'gym');
  assert.deepEqual(await stepsFor(app, 3, 1), before.slice(1));
  assert.equal(app.call('gymBackFrom'), null);
});

test('after a shorter break barbells come back on a Monday, light, then not heavy', async () => {
  const seen = new Set();
  for(const [away, n] of [[1, 12], [1, 13], [1, 14], [1, 15], [3, 12]]){   // every week of the wave
    const app = await onBarbells(n), stayed = await onBarbells(n);
    await goTo(stayed, day(away, 1));
    const plain = [...Array(away).fill(''), ...await stepsFor(stayed, 3, away)];
    await change(app, 'none');
    await goTo(app, day(away, 1));
    assert.deepEqual(steps(await app.openWeek(day(away))), ['later']);
    await change(app, 'gym');
    assert.deepEqual(await stepsFor(app, 3, away), ['later', 'light', plain[away + 2] === 'heavy' ? 'steady' : plain[away + 2]], away + ' weeks away, ' + n);
    seen.add(plain[away + 2]);
    assert.equal(app.call('barbellsStart'), day(away + 1));
  }
  assert.ok(seen.has('heavy'));
});

test('back on a Monday, barbells are back that day', async () => {
  const app = await onBarbells(12);
  await change(app, 'none');
  await goTo(app, day(2));
  await change(app, 'gym');
  assert.deepEqual(steps(await app.openWeek(day(2))), ['light']);
});

test('losing the gym for a day or two doesn\'t cancel the light return', async () => {
  for(const [at, n] of [[3, 0], [7, 1]]){   // on the Thursday of the light week, and on the Monday after it
    const app = await onBarbells(13);
    await change(app, 'none');
    await goTo(app, day(2, 1));
    await change(app, 'gym');
    assert.deepEqual(await stepsFor(app, 2, 3), ['light', 'steady']);
    await goTo(app, day(3, at));
    await change(app, 'dumbbells');
    await goTo(app, day(3, at + 1));
    await change(app, 'gym');
    assert.deepEqual(await stepsFor(app, 2 - n, 3 + n), ['light', 'steady'].slice(n), 'lost on day ' + at);
  }
});

test('after a shorter break barbells wait out a taper, then start light', async () => {
  const app = await onBarbells(16);
  await app.addEvent({ start: day(4, 5), end: day(4, 6), main: true, prepDays: 14 });
  await change(app, 'none');
  await goTo(app, day(3, 2));
  await change(app, 'gym');
  const start = app.call('barbellsStart');
  assert.ok(start > day(4, 6), start);
  for(const m of [day(3), day(4)]) assert.ok((await stepsFor(app, 1, m === day(3) ? 3 : 4)).every(s => s === 'later'), m);
  await goTo(app, start);
  assert.deepEqual(steps(await app.openWeek(start)), ['light']);
});

test('the day barbells come back is the day the card gives, also when they were agreed but not begun', async () => {
  const app = await onBarbells(0, { barbellsFrom: day(1) });
  await change(app, 'none');
  await goTo(app, day(2, 1));
  await change(app, 'gym');
  assert.equal(app.call('barbellsStart'), day(3));
  assert.match(app.call('liftingStepsHtml'), /Barbell lifts start on <b>Mon, Mar 23/);
  assert.deepEqual(await stepsFor(app, 2, 2), ['later', 'learn']);
});

test('a kept heavy day is not heavy without a gym', async () => {
  const app = await onBarbells(16);
  let n = 0;
  while((await stepsFor(app, 1, n))[0] !== 'heavy') n++;
  const kept = liftDates(await app.openWeek(day(n)))[0];
  await app.call('keepDay', kept, true);
  await change(app, 'none');
  const w = await app.openWeek(day(n)), d = w.days.find(x => x.dateStr === kept);
  assert.ok(d.plan);
  assert.equal(app.call('liftTarget', d).label, 'RPE 7-8');
  assert.doesNotMatch(app.call('exerciseRowsHtml', d, w.rowsByDate[kept]), /safety pins|1-2 reps left/);
  await change(app, 'gym');
  assert.deepEqual(steps(await app.openWeek(day(n))), ['heavy']);
});

test('after four weeks away barbells start again, with the first-time rules', async () => {
  const app = await onBarbells(16);
  await change(app, 'dumbbells');
  await goTo(app, day(4));
  await app.addEvent({ start: day(4, 5), end: day(4, 6) });
  await change(app, 'gym');
  assert.deepEqual(steps(await app.openWeek(day(4))).filter(s => s !== 'later'), [], 'not in a tournament week');
  const start = app.call('barbellsStart');
  assert.ok(start > day(4));
  // Four easy weeks from the first session, then a wave without a heavy week.
  await goTo(app, start);
  const got = [];
  for(let i = 0; i < 9; i++){
    const monday = app.call('addDays', start, 7 * i);
    await goTo(app, monday);
    got.push(steps(await app.openWeek(monday))[0]);
  }
  assert.deepEqual(got.slice(0, 4), ['learn', 'learn', 'learn', 'learn']);
  assert.ok(!got.slice(0, 8).includes('heavy'), got.join(' '));
});

test('a leg limit holds the restart, and two breaks with no barbells between count as one', async () => {
  const app = await onBarbells(16);
  await change(app, 'none');
  await goTo(app, day(3));
  await change(app, 'gym');
  assert.equal(app.call('barbellsRestart'), null);
  await goTo(app, day(3, 1));
  await change(app, 'none');
  await goTo(app, day(5));
  await change(app, 'gym');
  assert.equal(app.call('barbellsRestart'), day(5));
  assert.deepEqual(steps(await app.openWeek(day(5))), ['learn']);
  await app.setLimits({ areas: { squat: 'easy' }, skipEx: [] });
  assert.deepEqual(steps(await app.openWeek(day(5))), ['later']);
  // Leaving again before a barbell session keeps the restart, and coming straight back too.
  await app.setLimits({ areas: {}, skipEx: [] });
  await goTo(app, day(6));
  await change(app, 'dumbbells');
  await goTo(app, day(7));
  await change(app, 'gym');
  assert.ok(!(await stepsFor(app, 3, 7)).some(s => ['light', 'steady', 'heavy'].includes(s)));
});

test('a gym lost during the four easy weeks leaves the rest of them to do', async () => {
  const app = await onBarbells(2);
  await change(app, 'none');
  await goTo(app, day(2));
  await change(app, 'gym');
  assert.deepEqual(await stepsFor(app, 2, 2), ['learn', 'learn']);
});

test('Advanced from before the steps loses its lifts with the gym, and gets them back', async () => {
  const old = { tier: 'advanced', tierUnlockedAt: '2025-06-02', barbellsFrom: undefined };
  const app = await onBarbells(12, old);
  assert.deepEqual(steps(await app.openWeek(MON)), ['advanced']);
  await change(app, 'none');
  assert.deepEqual(steps(await app.openWeek(MON)), ['later']);
  await goTo(app, day(2));
  await change(app, 'gym');
  assert.deepEqual((await stepsFor(app, 2, 2)), ['light', 'advanced']);
  // After a long time it goes through the steps.
  const long = await onBarbells(12, old);
  await change(long, 'none');
  await goTo(long, day(8));
  await change(long, 'gym');
  assert.deepEqual(steps(await long.openWeek(day(8))), ['learn']);
});

// ---------- the setting ----------
test('a broken or missing setting means a full gym', async () => {
  const app = await openApp({ now: MON + 'T09:00' });
  for(const bad of [null, undefined, 'none', {}, { has: 'none' }, { has: 'garage', since: MON, gone: MON }, { has: 'none', since: MON, gone: '2027-01-01' }, { has: 'none', since: 5, gone: 5 }]){
    app.set('settings.equipment', bad === undefined ? null : bad);
    assert.equal(app.call('hasGym'), true, JSON.stringify(bad));
  }
});

test('a change after travelling west, where it is still yesterday, is kept', async () => {
  const app = await openApp({ now: MON + 'T09:00', seed: { settings2: { equipment: without('none', '2026-03-03') } } });
  await app.call('changeEquipment', 'dumbbells');
  assert.equal(app.call('equipmentEntry').has, 'dumbbells');
  await app.call('changeEquipment', 'gym');
  assert.equal(app.call('hasGym'), true);
  assert.equal(app.call('gymBackFrom'), null);
});

test('the bank and the limits editor say equipment is the reason, not an injury', async () => {
  const app = await openApp({ now: MON + 'T09:00', seed: { settings2: { equipment: HOME } } });
  const text = app.call('limitsEffectHtml', { areas: { hinge: 'skip' }, skipEx: [] });
  assert.match(text, /Single-Leg Glute Bridge/);
  assert.doesNotMatch(text, /Trap Bar|Dumbbell|Bike/);
  assert.equal(app.call('limitsEffectHtml', { areas: {}, skipEx: [] }), 'Nothing is limited: you get the full plan.');
});
