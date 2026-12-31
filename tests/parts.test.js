'use strict';
// How a day's exercises are grouped into the parts Today and the player show. The rule is in
// docs/specs/screen-map.md ("Grouped parts").

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-03-02', add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const TUE = add(MON, 1), WED = add(MON, 2);
const STAGES = ['foundation', 'build', 'advanced'], PHASES = ['offseason', 'preseason', 'inseason'];
const open = (settings2 = {}, now = MON) => openApp({ now: now + 'T09:00', seed: { settings2 } });
const day = (w, date) => w.days.find(d => d.dateStr === date);
const reach = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
const slots = rows => rows.map(r => r.slotKey);
// A date's parts, as the app counts them.
const partsOn = async (app, date) => { const w = await app.openWeek(app.call('mondayOf', date)); return app.call('annotateRows', day(w, date), w.rowsByDate[date]).parts; };
const part = (parts, key) => parts.find(p => p.key === key);
// "Landings: g17 g18" for a group, and only the exercise for work on its own.
const lines = parts => parts.map(p => /:/.test(p.key) ? p.rows[0].ex.id : p.name + ': ' + p.rows.map(r => r.ex.id).join(' '));

// The categories each group may hold. Everything else is alone.
const HOLDS = {
  'warm-up': ['warm_up'], landings: ['landing'], before: ['session_warm_up', 'landing'], after: ['posterior_chain_prehab'],
  hamstrings: ['posterior_chain_prehab'], ankles: ['ankle_calf'], 'arm-care': ['arm_care']
};
const isRecovery = key => key === 'recovery' || key === 'mobility';

// ---------- over many weeks ----------
// [days from Monday, level, kind]
const SCHEDULES = [[], [[1, 3]], [[2, 3, 'game']], [[1, 1], [3, 2], [5, 4, 'game']], [[0, 3], [1, 3], [3, 3], [5, 4]]];
const EXTRAS = [
  {}, { event: true }, { checkIn: 'lighter' }, { checkIn: 'easy' }, { checkIn: 'spot' }, { checkIn: 'easy', tickFirst: true },
  { settings: { equipment: { has: 'none', since: '2025-06-02', gone: '2025-06-02' } } }, { settings: { goalPicks: [{ from: '2025-06-02', goal: 'light' }] } }, { limits: true }
];
async function checkDay(app, d, rows, about){
  const before = JSON.stringify(rows.map(r => Object.assign({}, r, { checked: undefined, progWeek: undefined, rpeTarget: undefined })));
  const { parts, total, done } = app.call('annotateRows', d, rows);
  assert.deepEqual(slots(parts.flatMap(p => p.rows)), slots(rows), about + ': every exercise once, in the day\'s order');
  assert.equal(JSON.stringify(parts.flatMap(p => p.rows).map(r => Object.assign({}, r, { checked: undefined, progWeek: undefined, rpeTarget: undefined }))), before, about + ': unchanged');
  assert.equal(new Set(parts.map(p => p.key)).size, parts.length, about + ': ' + parts.map(p => p.key));
  // Only work ticked before a low check-in can split a group.
  if(!done) assert.ok(parts.every(p => !/-2$/.test(p.key)), about + ': each group once');
  assert.deepEqual([parts.reduce((s, p) => s + p.total, 0), parts.reduce((s, p) => s + p.done, 0)], [total, done], about);
  for(const p of parts){
    const where = about + ' ' + p.key, group = p.key.replace(/-2$/, '');
    assert.ok(p.rows.length > 0 && p.name && p.minutes > 0, where);
    assert.equal(p.optional, p.rows.every(r => r.color === 'green'), where + ': only Recovery is optional');
    if(isRecovery(group)) assert.ok(p.rows.every(r => r.color === 'green'), where);
    else if(HOLDS[group]) assert.ok(p.rows.every(r => HOLDS[group].includes(r.catKey)), where);
    else {
      assert.equal(p.rows.length, 1, where);
      assert.deepEqual([p.key, p.name], [p.rows[0].slotKey, p.rows[0].ex.name], where);
      assert.ok(['red', 'orange', 'blue', 'skill'].includes(p.rows[0].color), where);
    }
  }
}
for(const tier of STAGES) test('every week splits into parts with nothing lost, moved or mixed: ' + tier, async () => {
  let days = 0, n = 0;
  for(const seasonPhase of PHASES) for(const games of SCHEDULES){
    // Each schedule meets every extra across the stages and phases.
    for(let k = 0; k < 2; k++){
      const extra = EXTRAS[(n++ + STAGES.indexOf(tier)) % EXTRAS.length];
      const app = await open({ tier, seasonPhase, ...extra.settings }), about = [tier, seasonPhase, JSON.stringify(games), JSON.stringify(extra)].join(' ');
      for(const [at, level, kind] of games) await app.setGame(add(MON, at), level, kind);
      if(extra.event) await app.addEvent({ start: add(MON, 5), end: add(MON, 6) });
      if(extra.limits) await app.setLimits({ areas: { throwing: 'easy' }, skipEx: ['g17', 'g2', 'g23'] });
      if(extra.checkIn) for(let i = 0; i < 7; i++){
        await reach(app, add(MON, i));
        // Work already ticked stays, whatever the answers.
        if(extra.tickFirst) await app.tick(add(MON, i), r => i % 2 ? r.catKey === 'ankle_calf' : r.color === 'prevention');
        await app.checkIn(add(MON, i), extra.checkIn);
      }
      const w = await app.openWeek(MON);
      for(const d of w.days){ days++; await checkDay(app, d, w.rowsByDate[d.dateStr], about + ' ' + d.day); }
    }
  }
  assert.equal(days, PHASES.length * SCHEDULES.length * 2 * 7);
});

// ---------- days written out ----------
test('a speed day, a lift day and a rest day', async () => {
  const app = await open();
  assert.deepEqual(lines(await partsOn(app, MON)), ['Field Warm-Up: g15', 'Landings: g17 g18 g20 g22', 'r15', 'r7', 'r10', 's2', 'Ankles: g13 g14']);
  assert.deepEqual(await partsOn(app, TUE), []);
  assert.deepEqual(lines(await partsOn(app, WED)), ['Gym Warm-Up: g16', 'o23', 'o25', 'o27', 'o9', 'Hamstrings and groin: g1 g2']);
});

test('a practice has its landings inside the warm-up, and its Nordics after', async () => {
  const app = await open();
  for(const date of [TUE, add(MON, 3)]) await app.setGame(date, 3);
  const parts = await partsOn(app, TUE);
  assert.deepEqual(lines(parts), ['Before practice: g23 g24 g25 g17 g18 g20 g22 g26 g27', 'After practice: g1 g2', 'Optional recovery: g5 g7 g9']);
  assert.deepEqual(parts.map(p => p.optional), [false, false, true]);
  // With every other part of the warm-up skipped, the landings still belong before practice.
  await app.setLimits({ areas: {}, skipEx: ['g23', 'g24', 'g25', 'g26', 'g27', 'g28'] });
  assert.equal(lines(await partsOn(app, TUE))[0], 'Before practice: g17 g18 g20 g22');
});

test('a lift after practice keeps a warm-up of its own', async () => {
  const app = await open({ tier: 'advanced', seasonPhase: 'preseason', foundationStart: '2025-06-02' });
  for(const [at, level] of SCHEDULES[4]) await app.setGame(add(MON, at), level);
  assert.ok(day(await app.openWeek(MON), TUE).counts.orange, 'the week has no better day for its lift');
  const parts = await partsOn(app, TUE), names = parts.map(p => p.name);
  assert.equal(names[0], 'Before practice');
  assert.deepEqual([names[1], parts[1].when], ['Gym Warm-Up', 'After practice'], 'so the lift doesn\'t look like it comes first');
  assert.equal(parts[2].rows[0].color, 'orange');
  assert.ok(names.includes('After practice'));
});

test('a game the player set and a tournament are named apart', async () => {
  const app = await open();
  await app.setGame(WED, 3, 'game');
  assert.deepEqual(lines(await partsOn(app, WED)), ['Before the game: g23 g24 g26 g27', 'Optional recovery: g5 g7 g9']);
  await app.addEvent({ start: add(MON, 5), end: add(MON, 6) });
  assert.deepEqual((await partsOn(app, add(MON, 5))).map(p => p.name), ['Before your first game', 'Optional recovery']);
});

test('an Easy day opens with mobility, which isn\'t called recovery twice', async () => {
  const app = await open();
  await app.setGame(TUE, 3);
  await reach(app, TUE);
  await app.checkIn(TUE, 'easy');
  assert.deepEqual(lines(await partsOn(app, TUE)), ['Thoracic Spine Rotation: g5', 'Single-Leg Balance: g25', 'Optional recovery: g7 g9']);
  // Ticking mobility sends it back to its place on the day. It stays a part of its own there.
  await app.tick(TUE, r => r.ex.id === 'g5');
  const ticked = await partsOn(app, TUE);
  assert.deepEqual(lines(ticked), ['Single-Leg Balance: g25', 'Thoracic Spine Rotation: g5', 'Optional recovery: g7 g9']);
  assert.deepEqual(ticked.map(p => [p.key, p.done, p.total]), [['before', 0, 1], ['mobility', 1, 1], ['recovery', 0, 2]]);
  await reach(app, add(TUE, 6));
  assert.deepEqual((await partsOn(app, TUE)).map(p => p.key), ticked.map(p => p.key));
  const plain = await open();
  await plain.tick(MON, r => r.ex.id === 'g14');
  await plain.checkIn(MON, 'easy');
  assert.deepEqual(lines(await partsOn(plain, MON)), ['90/90 Hip Switches: g3', 'Ankles: g13 g14', 's19']);
});

// ---------- ticks, swaps and limits ----------
test('a sore spot that empties the day opens it with mobility too, ticked or not', async () => {
  const app = await open();
  await app.setLimits({ areas: { throwing: 'skip' }, skipEx: [] });
  await app.checkIn(MON, 'spot');
  const keys = async () => (await partsOn(app, MON)).map(p => p.key), before = await keys();
  assert.equal(before[0], 'mobility');
  await app.tick(MON, r => r.catKey === 'mobility_joint');
  assert.deepEqual((await keys()).sort(), before.sort());
  // A practice day with nothing else on it has lost none.
  const plain = await open();
  await plain.setGame(TUE, 3);
  await reach(plain, TUE);
  await plain.checkIn(TUE, 'spot');
  assert.deepEqual((await partsOn(plain, TUE)).map(p => p.key).filter(isRecovery), ['recovery']);
});

test('a group counts its ticks, and is full only with all of them', async () => {
  const app = await open(), counts = async () => { const p = part(await partsOn(app, MON), 'landings'); return [p.done, p.total]; };
  assert.deepEqual(await counts(), [0, 4]);
  await app.tick(MON, r => ['g17', 'g18'].includes(r.ex.id));
  assert.deepEqual(await counts(), [2, 4]);
  await app.tick(MON, r => r.catKey === 'landing');
  assert.deepEqual(await counts(), [4, 4]);
  await app.untick(MON, r => r.ex.id === 'g17');
  assert.deepEqual(await counts(), [3, 4]);
});

test('skipping or swapping one drill leaves the rest of its group, and its key', async () => {
  const app = await open(), before = await partsOn(app, MON);
  await app.setLimits({ areas: {}, skipEx: ['g18'] });
  const parts = await partsOn(app, MON);
  assert.deepEqual(parts.map(p => p.key), before.map(p => p.key));
  assert.deepEqual(part(parts, 'landings').rows.map(r => r.ex.id), ['g17', 'g20', 'g22']);
  await app.setLimits({ areas: {}, skipEx: [] });
  await app.call('saveSwap', MON, part(before, 'landings').rows[2], 'g19');
  assert.deepEqual(part(await partsOn(app, MON), 'landings').rows.map(r => r.ex.id), ['g17', 'g18', 'g19', 'g22']);
  // A sprint swapped for another has the new name under the same key.
  const sprint = before.find(p => p.rows[0].ex.id === 'r15');
  await app.call('saveSwap', MON, sprint.rows[0], 'r16');
  assert.equal(part(await partsOn(app, MON), sprint.key).name, 'Falling Starts to 10m');
});

test('two of a kind with something between them stay two parts, in the day\'s order', async () => {
  const app = await open(), w = await app.openWeek(MON), [a, b] = w.rowsByDate[MON].filter(r => r.catKey === 'ankle_calf'), sprint = w.rowsByDate[MON].find(r => r.color === 'red');
  const { parts } = app.call('annotateRows', day(w, MON), [a, sprint, b]);
  assert.deepEqual(parts.map(p => p.key), ['ankles', sprint.slotKey, 'ankles-2']);
  assert.deepEqual(slots(parts.flatMap(p => p.rows)), slots([a, sprint, b]));
});

test('a finished day keeps the parts it had', async () => {
  const app = await open();
  for(const date of [TUE, add(MON, 3)]) await app.setGame(date, 3);
  await reach(app, TUE);
  await app.tick(TUE, r => r.catKey !== 'mobility_joint');
  const then = await partsOn(app, TUE);
  await reach(app, add(TUE, 6));
  assert.deepEqual((await partsOn(app, TUE)).map(p => [p.key, p.name, p.done, p.total]), then.map(p => [p.key, p.name, p.done, p.total]));
});
