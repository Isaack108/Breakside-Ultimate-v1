'use strict';
// Foundation's speed days and conditioning without top speed or 180° turns, rest
// times, and the runs offered to players with no group or no bike.
// The rules are changes 4 and 7 in docs/research/change-plan.md.

const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { openApp, idsOn } = require('./load-app.js');

const MON = '2026-03-02';
const TOP_SPEED = ['r1', 'r2'], TURNS = ['r9', 'b2', 'b8', 'b9'], REPEAT_SPRINTS = ['b1', 'b8'];
const GONE = [...new Set([...TOP_SPEED, ...TURNS, ...REPEAT_SPRINTS])];
const TEMPO = 'b3', EASY_RUN = 'b4', GAMES = 'b7', SOLO = 'b23', BIKES = ['b5', 'b6'];
const NOTE = /Accelerations only for now\. Relaxed flying sprints come after 4 trained weeks and 4 acceleration sessions/;
const PHASES = ['offseason', 'preseason', 'inseason'];

// The app on Monday 2 March 2026 with `n` finished weeks of training behind it.
async function trainedFor(n, settings = {}){
  const app = await openApp({ now: MON + 'T09:00', seed: { settings2: settings } });
  app.set('settings.foundationStart', '2025-11-03');
  app.set('settings.checklistDateKeyedSince', '2025-11-03');
  app.set('compliance', Object.fromEntries(Array.from({ length: n }, (_, i) =>
    [app.call('addDays', MON, -7 * (i + 1)), { p: 10, d: 8, status: 'complete', op: 5, od: 5 }])));
  return app;
}
const rowsOf = week => week.days.flatMap(d => week.rowsByDate[d.dateStr]);
// Every day with an exercise whose id `match` accepts, as { d, rows, row }.
const find = (week, match) => week.days.flatMap(d => week.rowsByDate[d.dateStr].filter(r => match(r.ex.id)).map(row => ({ d, rows: week.rowsByDate[d.dateStr], row })));
// What a row's swap menu offers.
function menu(app, { d, rows, row }){
  const panel = app.call('exerciseRowsHtml', d, rows).split('data-swap-panel="' + row.slotKey + '"')[1].split('</select>')[0];
  return Array.from(panel.matchAll(/<option value="(\w+)"/g), m => m[1]);
}
async function swap(app, { d, row }, id){
  await app.call('loadDayOverrides', d.dateStr);
  app.set("overridesCache['" + d.dateStr + "']", { [row.slotKey]: id });
  await app.call('saveDayOverrides', d.dateStr);
}
// Four weeks in a row, one step of every rotation at a time.
async function* weeks(app, n = 4){ for(let i = 0; i < n; i++) yield app.openWeek(app.call('addDays', MON, 7 * i)); }
// The first planned day holding one of `ids`, within a few weeks.
async function firstWith(app, ids){
  for await(const w of weeks(app, 8)){ const hit = find(w, id => ids.includes(id))[0]; if(hit) return hit; }
  assert.fail('no day with ' + ids);
}

// Foundation weeks in each season phase, at three amounts of training, over 27 schedules.
const plans = [];
before(async () => {
  for(const phase of PHASES) for(const trained of [0, 3, 5]){
    const app = await trainedFor(trained, { seasonPhase: phase });
    for(let n = 0; n < 27; n++){
      const monday = app.call('addDays', MON, 7 * (n % 4));
      const games = [1, 3, 6].map((day, i) => [app.call('addDays', monday, day), [0, 3, 4][Math.floor(n / 3 ** i) % 3]]);
      for(const [date, level] of games) await app.setGame(date, level);
      const week = await app.openWeek(monday);
      const offered = week.days.flatMap(d => Array.from(app.call('exerciseRowsHtml', d, week.rowsByDate[d.dateStr]).matchAll(/<option value="(\w+)"/g), m => m[1]));
      plans.push({ about: phase + ', ' + trained + ' weeks trained, ' + monday + ', Tue/Thu/Sun ' + games.map(g => g[1]).join('/'), phase, week, offered });
      for(const [date] of games) await app.setGame(date, 0);
    }
  }
});

// ---------- what Foundation no longer has ----------
test('no Foundation plan or swap menu has top speed, 180° turns or repeat sprints', async () => {
  const bank = Object.values((await trainedFor(0)).get('EXERCISES')).flat();
  for(const id of GONE) assert.ok(bank.some(c => c.list.some(ex => ex.id === id && (c.tier || ex.tier) === 'advanced')), id + ' is Advanced');
  assert.equal(plans.length, 243);
  for(const { about, week, offered } of plans){
    assert.deepEqual(rowsOf(week).map(r => r.ex.id).filter(id => GONE.includes(id)), [], about);
    assert.deepEqual(offered.filter(id => GONE.includes(id)), [], about + ', swap menus');
  }
});

test('a Foundation speed day is accelerations, then stopping, then cone cuts', () => {
  let days = 0;
  for(const { about, week } of plans) for(const d of week.days.filter(x => x.counts.red >= 2)){
    days++;
    assert.deepEqual(week.rowsByDate[d.dateStr].filter(r => r.color === 'red').map(r => r.catKey),
      ['acceleration', 'deceleration', 'multidirectional_cod'], about + ', ' + d.day);
  }
  assert.ok(days > 100);
});

test('Foundation conditioning is small-sided games, tempo, bike and easy aerobic work, and never empty', () => {
  const seen = Object.fromEntries(PHASES.map(p => [p, new Set()]));
  for(const { about, phase, week } of plans) for(const d of week.days.filter(x => x.counts.blue)){
    const cats = week.rowsByDate[d.dateStr].filter(r => r.color === 'blue').map(r => r.catKey);
    assert.ok(cats.length, about + ': nothing on ' + d.day);
    cats.forEach(c => { assert.ok(['game_specific', 'tempo', 'alt_modality', 'aerobic_base'].includes(c), about + ': ' + c); seen[phase].add(c); });
  }
  assert.ok(seen.preseason.has('game_specific') && seen.preseason.has('alt_modality'));
  assert.ok(seen.inseason.has('alt_modality') && !seen.inseason.has('game_specific'), 'practices supply the games in-season');
});

test('cone cuts are planned and at moderate speed', async () => {
  const how = (await trainedFor(0)).get('HOW_TO').r10.join(' ');
  assert.match(how, /moderate speed/);
  assert.match(how, /45° or 90°/);
  assert.doesNotMatch(how, /sprint at/);
});

test('Advanced keeps top speed, 5-10-5s and shuttles', async () => {
  const app = await trainedFor(12, { tier: 'advanced', seasonPhase: 'preseason' });
  const seen = new Set();
  for await(const w of weeks(app, 12)) rowsOf(w).forEach(r => seen.add(r.ex.id));
  assert.deepEqual(['r1', 'r2', 'r9', 'b2', 'b9'].filter(id => !seen.has(id)), []);
  // Advanced's point-length intervals replace these two, as before. They wait for the Build stage.
  assert.deepEqual(REPEAT_SPRINTS.filter(id => seen.has(id)), []);
});

// ---------- accelerations ----------
test('acceleration distance grows from 10 to 20 m over the first four trained weeks', async () => {
  const shown = [];
  for(const n of [0, 1, 2, 3, 9]) shown.push((await firstWith(await trainedFor(n), ['r15'])).row.ex.vol);
  assert.deepEqual(shown, ['6x10m', '6x10m', '6x15m', '6x20m', '6x20m'].map(v => v + ', 90-120s rest'));
  assert.match((await firstWith(await trainedFor(0), ['r16'])).row.ex.vol, /^6x10m, 90-120s rest$/);
});

test('a finished day keeps its distance, even after unlocking Advanced', async () => {
  const app = await openApp({ now: MON + 'T09:00' });
  const shown = async () => rowsOf(await app.openWeek(MON)).filter(r => r.catKey === 'acceleration').map(r => r.ex.id + ' ' + r.ex.vol);
  const first = await shown();
  assert.match(first[0], /6x10m/);
  await app.liveThrough(MON, '2026-03-29', () => true);
  assert.deepEqual(await shown(), first);
  app.set('settings.tier', 'advanced');
  assert.deepEqual(await shown(), first);
});

test('the acceleration card says there is no top speed yet, in Foundation only', async () => {
  const app = await trainedFor(0);
  const note = async () => rowsOf(await app.openWeek(MON)).find(r => r.catKey === 'acceleration').orderNote;
  const fresh = await note();
  assert.match(fresh, NOTE);
  assert.match(fresh, /^Do first/);
  await app.tick(MON, r => r.catKey === 'acceleration');
  assert.equal(await note(), fresh, 'the same after the first tick');
  const adv = await trainedFor(12, { tier: 'advanced' });
  const rows = rowsOf(await adv.openWeek(MON)).filter(r => r.catKey === 'acceleration');
  assert.equal(rows.length, 1);
  assert.doesNotMatch(rows[0].orderNote, NOTE);
});

// ---------- rest times ----------
test('the rest timer: 90-120 s after accelerations, 4 minutes after top-speed sprints', async () => {
  const app = await trainedFor(0);
  const rest = id => app.call('restSecondsFor', app.call('findExercise', id), id[0] === 'r' ? 'red' : 'blue');
  assert.deepEqual(['r15', 'r16'].map(rest), [105, 105], 'a range starts in the middle');
  assert.deepEqual(['r1', 'r2', 'r12', 'r22'].map(rest), [240, 240, 240, 240]);
  assert.equal((await firstWith(app, ['r15'])).row.ex.vol.includes('90-120s rest'), true, 'the planned dose keeps it');
  assert.deepEqual([rest(TEMPO), rest('b5'), rest(SOLO)], [30, 45, 50]);
});

// ---------- nobody to play with ----------
test('the solo runs are offered in place of small-sided games after four trained weeks', async () => {
  for(const [n, want] of [[0, [GAMES]], [3, [GAMES]], [4, [GAMES, SOLO]], [9, [GAMES, SOLO]]]){
    const app = await trainedFor(n);
    assert.deepEqual(menu(app, await firstWith(app, [GAMES])), want, n + ' weeks');
  }
});

test('the solo runs are never planned unasked, even when small-sided games are ruled out', async () => {
  for(const { about, week } of plans) assert.ok(!rowsOf(week).some(r => r.ex.id === SOLO), about);
  for(const started of [false, true]){
    const app = await trainedFor(5);
    const day = await firstWith(app, [GAMES]);
    if(started) await app.tick(day.d.dateStr, r => r.color !== 'blue');
    await app.setLimits({ skipEx: [GAMES] });
    const ids = idsOn(await app.openWeek(app.call('mondayOf', day.d.dateStr)), day.d.dateStr).split(' ');
    assert.ok(!ids.includes(GAMES) && !ids.includes(SOLO), 'started: ' + started + ': ' + ids);
  }
});

test('the solo runs can be swapped in, and an injury limit takes them out again', async () => {
  const app = await trainedFor(5);
  const day = await firstWith(app, [GAMES]), monday = app.call('mondayOf', day.d.dateStr);
  const ids = async () => idsOn(await app.openWeek(monday), day.d.dateStr).split(' ');
  await swap(app, day, SOLO);
  assert.ok((await ids()).includes(SOLO));
  await app.setLimits({ areas: { cutting: 'skip' } });
  assert.ok(!(await ids()).includes(SOLO));
});

// ---------- nobody without a bike is stuck ----------
test('every bike session offers a run that needs no equipment and is not already on that day', async () => {
  for(const tier of ['foundation', 'advanced']) for(const seasonPhase of PHASES) for(const areas of [{}, { running: 'easy' }]){
    const app = await trainedFor(5, { tier, seasonPhase });
    await app.setLimits({ areas });
    let bikes = 0;
    for await(const w of weeks(app, 6)) for(const hit of find(w, id => BIKES.includes(id))){
      bikes++;
      const about = [tier, seasonPhase, JSON.stringify(areas), hit.d.dateStr].join(', ');
      const others = hit.rows.filter(r => r !== hit.row).map(r => r.ex.id);
      const runs = menu(app, hit).filter(id => [TEMPO, EASY_RUN].includes(id));
      assert.ok(runs.length, about + ': no run offered');
      assert.deepEqual(runs.filter(id => others.includes(id)), [], about + ': already on the day');
      if(!others.includes(TEMPO)) assert.ok(runs.includes(TEMPO), about + ': tempo runs');
    }
    // Advanced plans the bike only off-season, or when a limit rules other work out.
    if(tier === 'foundation' || seasonPhase === 'offseason') assert.ok(bikes > 0, tier + ', ' + seasonPhase + ' has bike sessions');
  }
});

test('a run swapped in for the bike stays after the first tick, a reload and once the day is over', async () => {
  const app = await trainedFor(5, { seasonPhase: 'inseason' });
  const day = await firstWith(app, BIKES), date = day.d.dateStr, monday = app.call('mondayOf', date);
  const blue = async a => (await a.openWeek(monday)).rowsByDate[date].filter(r => r.color === 'blue').map(r => r.ex.id);
  assert.deepEqual(await blue(app), [day.row.ex.id], 'the bike is that day\'s only conditioning');
  await swap(app, day, TEMPO);
  assert.deepEqual(await blue(app), [TEMPO]);
  const shown = find(await app.openWeek(monday), id => id === TEMPO).find(x => x.d.dateStr === date);
  assert.ok(menu(app, shown).includes(TEMPO), 'the menu still shows the choice');
  await app.tick(date, r => r.color === 'blue');
  assert.deepEqual(await blue(app), [TEMPO]);
  const reopened = await openApp({ now: app.call('addDays', date, 1) + 'T09:00', storage: app.storage });
  assert.deepEqual(await blue(reopened), [TEMPO]);
});

test('with running skipped, a bike session offers no run, and a run already swapped in goes', async () => {
  const app = await trainedFor(5, { seasonPhase: 'inseason' });
  const day = await firstWith(app, BIKES), monday = app.call('mondayOf', day.d.dateStr);
  await swap(app, day, TEMPO);
  await app.setLimits({ areas: { running: 'skip' } });
  const w = await app.openWeek(monday);
  assert.ok(!rowsOf(w).some(r => [TEMPO, EASY_RUN, SOLO].includes(r.ex.id)));
  const bikes = find(w, id => BIKES.includes(id));
  assert.ok(bikes.length > 0);
  bikes.forEach(hit => assert.deepEqual(menu(app, hit), BIKES));
});

test('the bike and small-sided games how-tos point to the swap, and the solo runs are fully described', async () => {
  const app = await trainedFor(0);
  for(const id of BIKES) assert.match(app.get('HOW_TO')[id].join(' '), /No bike.*[Ss]wap/, id);
  assert.match(app.get('HOW_TO')[GAMES].join(' '), /swap/i);
  assert.ok(app.get('HOW_TO')[SOLO].length >= 3);
  assert.ok(app.get('EST_MIN')[SOLO] > 0);
  assert.equal(app.get('LIMIT_TAGS')[SOLO].running, 2);
});
