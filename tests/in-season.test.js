'use strict';
// Lifting in-season: the same heavy session every week, one lift in a week with a tournament,
// and Advanced's own lifts back afterwards. The rules are change 12 (option A) in
// docs/research/change-plan.md.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-04-06';
const add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const WEEKS = [0, 1, 2, 3].map(n => add(MON, 7 * n));
const DAILY = { p:8, d:8, status:'complete', op:4, od:4, sp:2, sd:2, vp:2, vd:2, acc:true, land:true };
// 20 weeks of steady training. `old` is a player in Advanced since before the lifting steps, `earned` one who came through them.
const PLAYERS = {
  old: { tier: 'advanced', tierUnlockedAt: '2025-10-01' },
  earned: { tier: 'advanced', tierUnlockedAt: '2026-02-23', liftsByStep: true, barbellsFrom: add(MON, -112) },
  build: { tier: 'build', buildSince: '2025-12-01', barbellsFrom: add(MON, -112) },
  first: {}
};
const open = (player, more = {}, now = MON) => openApp({ now: now + 'T09:00', seed: {
  settings2: { seasonPhase: 'inseason', foundationStart: '2025-06-02', checklistDateKeyedSince: '2025-06-02', ...PLAYERS[player], ...more },
  compliance: Object.fromEntries(Array.from({ length: 140 }, (_, i) => [add(MON, -1 - i), DAILY])), progressionStart: '2025-11-17' } });
const lifts = (w, d) => w.rowsByDate[d.dateStr].filter(r => r.color === 'orange');
const liftDays = w => w.days.filter(d => lifts(w, d).length);
const sessions = w => liftDays(w).map(d => lifts(w, d).map(r => r.ex.id + ' ' + r.ex.vol));
const tournament = (app, start, more = {}) => app.addEvent({ start, end: add(start, 1), prepDays: 2, recoveryDays: 2, ...more });
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };

const OLD = ['o2 3x6', 'o1 3x6', 'o10 3x8', 'o8 3x8'], STEPS = ['o2 3x6', 'o31 3x6', 'o10 3x8', 'o8 3x8'];

test('Advanced and Build lift the same heavy session through a whole wave, at RPE 7-8', async () => {
  for(const [player, session] of [['old', OLD], ['earned', STEPS], ['build', STEPS]]){
    const app = await open(player), waves = [];
    for(const m of WEEKS){
      const w = await app.openWeek(m);
      waves.push(w.progWeek);
      assert.ok(liftDays(w).length, player + ' ' + m);
      sessions(w).forEach(s => assert.ok(s.every(x => session.includes(x)), player + ' ' + s));
      liftDays(w).forEach(d => { assert.equal(d.lifts, 'steady'); assert.equal(app.call('liftTarget', d).label, 'RPE 7-8'); });
    }
    assert.deepEqual(waves.sort(), [1, 2, 3, 4], player);
  }
});

test('a second lift repeats the first one\'s lifts, shorter, and the first lifts still alternate', async () => {
  const w = await (await open('old')).openWeek(MON), [a, b] = sessions(w);
  assert.equal(liftDays(w).length, 2);
  assert.ok(a.length + b.length <= 7, a + ' / ' + b);
  assert.deepEqual([...new Set(a.concat(b))].sort(), OLD.slice().sort());
  const first = await (await open('first')).openWeek(MON);
  assert.notDeepEqual(sessions(first)[0], sessions(first)[1]);
});

test('off-season Advanced keeps its own lifts and the wave', async () => {
  const app = await open('old', { seasonPhase: 'offseason' }), w = await app.openWeek(MON);
  assert.ok(liftDays(w).every(d => d.lifts === 'advanced'));
  assert.ok(sessions(w).flat().some(x => x.startsWith('o20') || x.startsWith('o22')));
});

test('a week with a tournament has one lift on barbells, and the first lifts are left alone', async () => {
  for(const player of ['old', 'earned', 'build']) for(const day of [5, 6, 2]){
    const app = await open(player);
    await tournament(app, add(MON, day));
    const w = await app.openWeek(MON);
    assert.ok(liftDays(w).length <= 1, player + ' ' + day + ': ' + liftDays(w).length);
    if(day >= 5) assert.equal(lifts(w, liftDays(w)[0]).length, 4, player);
  }
});

test('a tournament added after the week\'s lift adds no second one', async () => {
  const app = await open('old');
  const first = liftDays(await app.openWeek(MON))[0].dateStr;
  await goTo(app, first);
  await app.tick(first, r => r.color === 'orange');
  await goTo(app, add(first, 1));
  await tournament(app, add(MON, 6));
  assert.deepEqual(liftDays(await app.openWeek(MON)).map(d => d.dateStr), [first]);
});

test('a season that starts in a main event\'s taper leaves that taper\'s lifts alone', async () => {
  const start = add(MON, 14), app = await open('old', { seasonPhase: 'auto', seasons: [{ start, end: add(MON, 80) }] });
  await tournament(app, add(MON, 19), { main: true });
  assert.equal(app.call('activeSeasonPhase', start), 'inseason');
  assert.deepEqual([0, 7, 14, 21].map(n => app.call('liftingStep', add(MON, n))), ['advanced', 'advanced', 'advanced', 'light']);
});

// Lives through `weeks` whole weeks from MON, ticking every lift.
const liveWeeks = async (app, from, weeks) => { for(let i = from; i < from + weeks; i++) await app.liveThrough(add(MON, 7 * i), add(MON, 7 * i + 7), r => r.color === 'orange'); };

test('Advanced\'s first week with the season\'s lifts is light, whatever starts it', async () => {
  const event = app => tournament(app, add(MON, 19)), byHand = app => app.call('setSeasonPhase', 'inseason');
  for(const [name, start] of [['a tournament added that week', event], ['set by hand', byHand]]){
    const app = await open('old', name === 'set by hand' ? { seasonPhase: 'offseason' } : { seasonPhase: 'auto' });
    await liveWeeks(app, 0, 2);
    const week = add(MON, 14);
    assert.equal(app.call('liftingStep', week), 'advanced', name);
    await start(app);
    assert.equal(app.call('activeSeasonPhase', week), 'inseason', name);
    const w = await app.openWeek(week);
    liftDays(w).forEach(d => assert.deepEqual([d.lifts, app.call('liftTarget', d).label], ['light', 'RPE 6-7'], name));
    assert.ok(liftDays(w).length, name);
    assert.equal(app.call('liftingStep', add(week, 7)), 'steady', name);
    if(name === 'set by hand'){
      await liveWeeks(app, 2, 1);
      assert.equal(app.call('liftingStep', add(week, 7)), 'steady', 'and once it is lived');
      assert.equal(app.call('liftingStep', week), 'light', 'a past week keeps its step');
    }
  }
});

test('Advanced\'s own lifts build back up after the season: RPE 6-7, then 7-8, then the wave', async () => {
  const label = (app, date) => Number(app.call('liftTarget', { dateStr: date, lifts: 'advanced' }).label.slice(-1)), wave = [7, 8, 9, 7];
  // From each week of the wave, so one of them comes back in the heavy week.
  const starts = await Promise.all([1, 2, 3, 4].map(async n => {
    const app = await open('old');
    await liveWeeks(app, 0, n);
    await app.call('setSeasonPhase', 'offseason');
    const back = add(MON, 7 * n), week = app.call('getProgressionWeek', back);
    assert.equal(app.call('liftingStep', back), 'advanced');
    [7, 8, 9].forEach((max, i) => { const d = add(back, 7 * i); assert.equal(label(app, d), Math.min(max, wave[app.call('getProgressionWeek', d) - 1]), n + ' ' + i); });
    await liveWeeks(app, n, 1);
    assert.equal(label(app, add(back, 7)), Math.min(8, wave[app.call('getProgressionWeek', add(back, 7)) - 1]), 'and once the first is lived');
    return week;
  }));
  assert.ok(starts.includes(3), String(starts));
});

test('after a season\'s easy weeks the jump pairs build up too, though the return holds them back', async () => {
  for(const player of ['old', 'earned']){
    const app = await open(player, { seasonPhase: 'auto', seasons: [{ start: add(MON, -60), end: add(MON, 13) }] }), pairs = [];
    for(let n = 0; n < 10; n++){
      const m = add(MON, 7 * n), w = await app.openWeek(m);
      const seen = liftDays(w).flatMap(d => lifts(w, d).filter(r => ['o20', 'o21', 'o22'].includes(r.ex.id)).map(r => app.call('liftTarget', d, r.ex).label));
      if(seen.length) pairs.push(seen[0]);
      await liveWeeks(app, n, 1);
    }
    assert.ok(pairs.length >= 3, player + ' ' + pairs);
    assert.equal(pairs[0], 'RPE 6-7', player);
    assert.notEqual(pairs[1], 'RPE 8-9', player);
  }
});

test('a tournament just after Sunday also leaves one lift, even with no taper days', async () => {
  for(const [start, prepDays] of [[7, 0], [8, 1], [9, 0]]){
    const app = await open('old');
    await tournament(app, add(MON, start), { prepDays });
    assert.equal(liftDays(await app.openWeek(MON)).length, 1, start + '/' + prepDays);
  }
});

test('"this hurts" in Advanced\'s own plan leaves an easier lift of every kind', async () => {
  const kinds = { lift_squat: ['o20', 'o2', 'o4'], lift_hinge: ['o21', 'o1', 'o5'], lift_push: ['o10', 'o11'], lift_pull: ['o8', 'o9'] };
  const sets = [['o10'], ['o9'], ['o2'], ['o31'], ['o2', 'o31'], ['o20'], ['o21'], ['o20', 'o21']];
  await Promise.all(sets.map(async skipEx => {
    const app = await open('old', { seasonPhase: 'offseason' });
    await app.setLimits({ areas: {}, skipEx });
    const w = await app.openWeek(MON), rows = liftDays(w).flatMap(d => lifts(w, d).map(r => [d, r])), ids = rows.map(([, r]) => r.ex.id);
    for(const kind of Object.keys(kinds)) assert.ok(ids.some(id => kinds[kind].includes(id) || app.call('liftKindOf', id) === kind), skipEx + ' has no ' + kind + ': ' + ids);
    assert.deepEqual(ids.filter(id => app.call('exerciseBlocked', { id })), [], String(skipEx));
    if(skipEx[0] === 'o20') assert.ok(!ids.some(id => ['o20', 'o21', 'o22'].includes(id)), 'no other pair: ' + ids);
    rows.filter(([, r]) => app.call('isStandIn', r.ex.id)).forEach(([d, r]) => { assert.match(r.ex.vol, /^3x8/); assert.notEqual(app.call('liftTarget', d, r.ex).label, 'RPE 8-9'); });
    // A day that was locked keeps what it showed.
    const day = liftDays(w)[0], before = lifts(w, day).map(r => r.ex.id + r.ex.vol);
    await app.call('lockDay', day.dateStr, day, w.rowsByDate[day.dateStr]);
    assert.deepEqual(lifts(await app.openWeek(MON), day).map(r => r.ex.id + r.ex.vol), before, String(skipEx));
  }));
});

test('a main taper after a close season keeps the season\'s lifts, not the jump pairs', async () => {
  const app = await open('old', { seasonPhase: 'auto', seasons: [{ start: add(MON, -40), end: add(MON, 6) }] });
  await tournament(app, add(MON, 26), { main: true, taperDays: 12 });
  for(const n of [0, 1, 2, 3]) assert.notEqual(app.call('planLifts', add(MON, 7 * n)), 'advanced', 'week ' + n);
});

test('a missed lift in a tournament week doesn\'t take away what the week still owes', async () => {
  const app = await open('old');
  await tournament(app, add(MON, 6), { prepDays: 1 });
  const first = liftDays(await app.openWeek(MON))[0].dateStr;
  const targets = async () => { const w = await app.openWeek(MON); return w.unplaced.orange + w.days.reduce((n, d) => n + d.counts.orange, 0); };
  const before = await targets();
  await goTo(app, add(first, 1));
  assert.ok(await targets() >= before);
});

test('turning in-season midweek changes lifts that haven\'t started, at a light effort, and never a started session', async () => {
  for(const started of [false, true]){
    const app = await open('old', { seasonPhase: 'offseason' });
    let w = await app.openWeek(MON);
    const day = liftDays(w)[0], before = sessions(w)[0];
    await goTo(app, day.dateStr);
    w = await app.openWeek(MON);
    const d = w.days.find(x => x.dateStr === day.dateStr);
    if(started) await app.tick(d.dateStr, r => r.slotKey === lifts(w, d)[0].slotKey);
    else await app.call('lockDay', d.dateStr, d, w.rowsByDate[d.dateStr]);
    await app.call('setSeasonPhase', 'inseason');
    w = await app.openWeek(MON);
    const now = lifts(w, w.days.find(x => x.dateStr === d.dateStr)).map(r => r.ex.id + ' ' + r.ex.vol);
    if(started) assert.deepEqual(now, before);
    else assert.ok(now.length && now.every(x => OLD.includes(x)), String(now));
    assert.equal(app.call('liftingStep', MON), 'light');
  }
});

test('Advanced in-season isn\'t asked about barbells or shown as locked out of its own lifts', async () => {
  const app = await open('old'), w = await app.openWeek(MON);
  assert.equal(app.call('canChooseBarbells'), false);
  assert.equal(app.call('barbellsDue', w.days[0]), false);
  assert.equal(app.call('liftingStepsHtml'), '');
  assert.equal(app.call('hasAdvancedLifts'), true);
});

test('a limit in-season gives an easier lift of the same kind', async () => {
  const app = await open('old');
  await app.setLimits({ areas: { squat: 'skip' } });
  const ids = sessions(await app.openWeek(MON)).flat().map(x => x.split(' ')[0]);
  assert.ok(ids.length && !ids.includes('o2'), String(ids));
});

test('the card says In-season instead of the week of the wave', async () => {
  const card = async phase => {
    const app = await open('old', { seasonPhase: phase }), w = await app.openWeek(MON), d = liftDays(w)[0];
    app.call('annotateRows', d, w.rowsByDate[d.dateStr]);
    return app.call('exerciseRowsHtml', d, lifts(w, d)).replace(/<select[^]*?<\/select>/g, '');
  };
  assert.match(await card('inseason'), /<b>In-season:<\/b> [Ss]top with 2-3 reps left/);
  assert.match(await card('offseason'), /<b>Week \d:<\/b>/);
});
