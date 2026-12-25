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
  // CLAUDE.md allows this only for work that is safe under every limit: easy bike or
  // swim (b10), mobility, bird dogs, breathing, balance (g13), and the gym warm-up (g16),
  // whose how-to says to leave out whatever hurts. The mobility (g24) and balance (g25) parts
  // of the practice warm-up are the same kind of work. A new exercise that lands here needs a tag.
  assert.deepEqual(untagged, ['b10', 'g10', 'g11', 'g12', 'g13', 'g16', 'g24', 'g25', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8']);
});

test('with every area skipped, only untagged work is left: easy bike, balance and mobility', async () => {
  for(const tier of ['foundation', 'advanced']){
    const app = await openMonday();
    app.set('settings.tier', tier);
    await app.setLimits({ areas: Object.fromEntries(app.get('LIMIT_AREAS').map(a => [a.key, 'skip'])) });
    const { planned, offered } = await plannedAndOffered(app), tags = app.get('LIMIT_TAGS');
    assert.deepEqual([...planned, ...offered].filter(id => tags[id]), [], tier);
    const w = await app.openWeek(MON);
    assert.deepEqual(w.days.flatMap(d => w.rowsByDate[d.dateStr]).filter(r => !['prevention', 'green'].includes(r.color)).map(r => r.ex.id), ['b10', 'b10'], tier);
    assert.equal(idsOn(w, '2026-03-05'), 'g16 b10 g13', tier);
  }
});

test('a sore hamstring: sprints go, hinges go with no stand-in and the week keeps its shape', async () => {
  const app = await openMonday();
  const before = await app.openWeek(MON);
  await app.setLimits({ areas: { hinge: 'skip', speed: 'skip' } });
  const after = await app.openWeek(MON);
  assert.deepEqual(summarize(after), summarize(before));
  assert.deepEqual([MON, WED, FRI].map(d => idsOn(before, d)),
    ['g15 g17 g18 g20 g22 r15 r7 r10 s2 g13 g14', 'g16 o23 o25 o27 o9 g1 g2', 'g16 o24 o1 o28 o29 g1 g2 g29 g30 g31']);
  assert.deepEqual([MON, WED, FRI].map(d => idsOn(after, d)),
    ['g15 g17 g18 g20 g22 r7 r10 s2 g13 g14', 'g16 o23 o27 o9 g2', 'g16 o24 o28 o29 g2 g29 g30 g31']);
});

// ---------- the top-speed limit covers every sprint ----------
// A player with a pulled hamstring picks this limit, so it takes out accelerations
// too. In Foundation those are the fastest running there is.
const SPRINTS = ['r15', 'r16'], FLYING = ['r1', 'r2', 'r12', 'r22'], SLEDS = ['r11', 'r21'], DEPTH_JUMP_SPRINT = 'r20';
const PHASES = ['offseason', 'preseason', 'inseason'];
// The card of the first planned day in eight weeks that has this exercise.
async function cardOf(app, id){
  for(let m = MON, i = 0; i < 8; i++, m = app.call('addDays', m, 7)){
    const w = await app.openWeek(m);
    for(const d of w.days){
      const row = w.rowsByDate[d.dateStr].find(r => r.ex.id === id);
      if(row) return app.call('exerciseRowsHtml', d, [row]);
    }
  }
  assert.fail(id + ' was never planned');
}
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
  assert.equal(idsOn(await app.openWeek(MON), MON), 'g15 g17 g18 g20 g22 r7 r10 s2 g13 g14');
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
    // Stops and moderate cuts have a limit of their own, so the speed day is not empty. Full-speed cuts and turns go.
    ['r7', 'r10'].forEach(id => assert.ok(planned.has(id), seasonPhase + ': ' + id + ' stays'));
    ['r31', 'r9'].forEach(id => assert.ok(!planned.has(id) && !offered.has(id), seasonPhase + ': ' + id));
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
  assert.match(shown('foundation'), /accelerations, falling starts, flying sprints and the sprints in disc drills/);
  assert.match(shown('build'), /flying sprints, full-speed cuts, 5-10-5s, repeat sprints and the sprints in disc drills/);
  assert.equal(shown('advanced'), 'flying sprints, accelerations, sled sprints, full-speed cuts, 5-10-5s, repeat sprints and the sprints in disc drills');
  app.set('settings.tier', 'foundation');
  assert.match(app.call('limitsEffectHtml', { areas: { speed: 'skip' }, skipEx: [] }), /Left out \(7\):<\/b> Acceleration Sprints \(10-20m\), Falling Starts to 10m, Cut-Timing Cone Reads, Ladder Footwork to Cut Exit, Throw-and-Chase Continuous, Warm-Up Build-Ups, Relaxed Flying 10s</);
});

// The sprints inside skill drills: cut-timing reads, ladder exits, throw-and-chase.
const DISC_SPRINTS = ['s6', 's8', 's14'];
test('skipping top-speed sprinting takes out skill drills with a sprint in them; Easier trims them', async () => {
  for(const tier of ['foundation', 'advanced']) for(const seasonPhase of PHASES){
    const app = await openMonday(), about = tier + ', ' + seasonPhase + ': ';
    app.set('settings.tier', tier);
    app.set('settings.seasonPhase', seasonPhase);
    const has = async () => { const { planned, offered } = await plannedAndOffered(app); return DISC_SPRINTS.filter(id => planned.has(id) || offered.has(id)); };
    assert.deepEqual(await has(), DISC_SPRINTS, about + 'there with no limits');
    await app.setLimits({ areas: { speed: 'skip' } });
    assert.deepEqual(await has(), [], about + 'Skip');
    await app.setLimits({ areas: { speed: 'easy' } });
    assert.deepEqual(await has(), DISC_SPRINTS, about + 'Easier');
  }
  const app = await openMonday();
  await app.setLimits({ areas: { speed: 'easy' } });
  assert.match(await cardOf(app, 's6'), /5-7 reps[^·]*\(trimmed from 8-10 reps/);
  assert.match(await cardOf(app, 's8'), /3x through[^·]*\(trimmed from 4x/);
  assert.match(await cardOf(app, 's14'), /4x60s[^·]*\(trimmed from 6x60s/);
});

// ---------- groin and inner thigh ----------
// Skip takes out Copenhagens, everything that cuts, turns or shuffles, layouts and
// all-out sprints. Easy straight running, moderate stops and lifts stay.
const BUILD_UPS = 'r23';
const GROIN_HARD = ['g2', 'r8', 'r9', 'r10', 'r30', 'r31', 'b1', 'b7', 'b8', 'b21', 's7', 's17'];
const GROIN_LIGHT = ['r24', 'r25', 'r26', 'g20', 'g26', 'g27', 'b2', 'b9', 'b20', 'b22', 'b23', 's6', 's8', 's9', 's15', 's14', 's10', 's18', BUILD_UPS, ...SPRINTS, ...SLEDS, DEPTH_JUMP_SPRINT, ...FLYING];

test('groin: every cut, turn, shuffle, sprint and layout is tagged; moderate stops are not', async () => {
  const app = await openMonday(), tags = app.get('LIMIT_TAGS');
  const at = n => Object.keys(tags).filter(id => tags[id].groin === n).sort();
  assert.deepEqual(at(2), [...GROIN_HARD].sort());
  assert.deepEqual(at(1), [...GROIN_LIGHT].sort());
  // A new cut or sprint needs a groin tag too. Stops (r7) and the warm-up (g15) are the exceptions.
  assert.deepEqual(Object.keys(tags).filter(id => (tags[id].cutting || tags[id].speed) && !tags[id].groin).sort(), ['g15', 'r7']);
});

test('skipping the groin takes out planks, sideways work, sprints and layouts, and keeps the rest', async () => {
  for(const tier of ['foundation', 'advanced']) for(const seasonPhase of PHASES){
    const app = await openMonday(), about = tier + ', ' + seasonPhase;
    app.set('settings.tier', tier);
    app.set('settings.seasonPhase', seasonPhase);
    const before = await plannedAndOffered(app);
    ['g2', 'r10', 'r15', 's10'].forEach(id => assert.ok(before.planned.has(id) || before.offered.has(id), about + ': ' + id + ' is there with no limits'));
    await app.setLimits({ areas: { groin: 'skip' } });
    const { planned, offered } = await plannedAndOffered(app);
    assert.deepEqual([...GROIN_HARD, ...GROIN_LIGHT].filter(id => planned.has(id) || offered.has(id)), [], about);
    // Moderate stops, tempo runs, a squat, a hinge and Nordics.
    ['r7', 'b3', 'g1'].forEach(id => assert.ok(planned.has(id), about + ': ' + id + ' stays'));
    assert.ok(tier === 'advanced' && seasonPhase !== 'inseason' ? ['o20', 'o21', 'o22'].some(id => planned.has(id)) : ['o1', 'o2', 'o3'].some(id => planned.has(id)), about + ': main lifts stay');
  }
});

test('Easier on the groin drops planks and hard cuts, and trims sprints and layouts', async () => {
  const app = await openMonday();
  await app.setLimits({ areas: { groin: 'easy' } });
  const { planned, offered } = await plannedAndOffered(app);
  assert.deepEqual(GROIN_HARD.filter(id => planned.has(id) || offered.has(id)), []);
  assert.match(await cardOf(app, 'r15'), /4x10m[^·]*\(trimmed from 6x10m/);
  assert.match(await cardOf(app, 's10'), /7-8 reps\/side \(trimmed from 10-12 reps\/side\)/);
  assert.match(await cardOf(app, 's10'), /Lighter for your limit: groin &amp; inner thigh/);
});

test('a groin hurt partway through a day changes what is left, and finished days keep what they had', async () => {
  const app = await openMonday();
  await app.tick(MON, r => r.ex.id === 'r7');
  await app.setLimits({ areas: { groin: 'skip' } });
  assert.equal(idsOn(await app.openWeek(MON), MON), 'g15 g17 g18 g19 g22 r7 s2 g13 g14');

  const later = await openLiftDay();
  const monday = idsOn(await later.openWeek(MON), MON);
  await later.tick(WED, r => r.ex.id === 'o23');
  await later.setLimits({ areas: { groin: 'skip' } });
  assert.equal(await wednesday(later), 'g16 o23 o25 o27 o9 g1');
  assert.equal(idsOn(await later.openWeek(MON), MON), monday);
});

test('a speed day left with only moderate stops or cuts is not called max effort', async () => {
  // Groin skipped leaves the stops; top speed and the stops skipped leaves the planned cuts.
  for(const [limit, left] of [[{ areas: { groin: 'skip' } }, 'r7'], [{ areas: { speed: 'skip' }, skipEx: ['r7'] }, 'r10']]){
    const app = await openMonday();
    await app.setLimits(limit);
    const w = await app.openWeek(MON), rows = w.rowsByDate[MON], d = { ...w.days[0], rows };
    assert.deepEqual(rows.filter(r => r.color === 'red').map(r => r.ex.id), [left]);
    assert.match(app.call('dayChipsHtml', d, true), /Red · 1 exercise/);
    assert.doesNotMatch(app.call('dayChipsHtml', d, true), /max effort/);
    assert.match(app.call('exerciseRowsHtml', d, rows), /Do first \(while fresh\)/);
    assert.doesNotMatch(app.call('exerciseRowsHtml', d, rows), /max CNS/);
  }
});

test('the editor has a groin row that says what it covers', async () => {
  const app = await openMonday();
  const area = app.get('LIMIT_AREAS').find(a => a.key === 'groin');
  assert.equal(area.label, 'Groin & inner thigh');
  assert.equal(app.call('limitHint', area), 'Copenhagen planks, cuts and sideways moves, all-out sprints, layouts');
  const html = app.call('limitsEffectHtml', { areas: { groin: 'skip' }, skipEx: [] });
  ['Copenhagen Plank', 'Cutting Drill vs. Cone', 'Acceleration Sprints', 'Layout Practice'].forEach(name => assert.match(html.split('Lighter')[0], new RegExp(name)));
  assert.doesNotMatch(html, /Deceleration Sprints|Tempo Runs|is planned while this is set/);
});

// ---------- the other gaps ----------
test('skipping squats takes out all-out bike work, and conditioning is still planned', async () => {
  for(const tier of ['foundation', 'advanced']) for(const seasonPhase of PHASES){
    const app = await openMonday(), about = tier + ', ' + seasonPhase;
    app.set('settings.tier', tier);
    app.set('settings.seasonPhase', seasonPhase);
    await app.setLimits({ areas: { squat: 'skip' } });
    const { planned, offered } = await plannedAndOffered(app);
    assert.deepEqual(['b5', 'b6'].filter(id => planned.has(id) || offered.has(id)), [], about);
    assert.ok([...planned].some(id => id.startsWith('b')), about + ': conditioning is left');
  }
  const app = await openMonday();
  app.set('settings.seasonPhase', 'inseason');
  await app.setLimits({ areas: { squat: 'easy' } });
  assert.match(await cardOf(app, 'b5'), /5x15s[^·]*\(trimmed from 8x15s/);
});

test('jumping and landing covers layouts and calf raises', async () => {
  const app = await openMonday();
  app.set('settings.tier', 'advanced');
  const before = await plannedAndOffered(app);
  ['s10', 's18', 'g14'].forEach(id => assert.ok(before.planned.has(id) || before.offered.has(id), id));
  await app.setLimits({ areas: { jumping: 'skip' } });
  const skip = await plannedAndOffered(app);
  assert.deepEqual(['s10', 's18', 'g14'].filter(id => skip.planned.has(id) || skip.offered.has(id)), []);
  assert.ok(skip.planned.has('g13'), 'the balance reach stays');
  await app.setLimits({ areas: { jumping: 'easy' } });
  const easy = await plannedAndOffered(app);
  assert.deepEqual(['s10', 's18'].filter(id => easy.planned.has(id) || easy.offered.has(id)), []);
  assert.ok(easy.planned.has('g14'), 'calf raises stay on Easier');
});

test('the gym warm-up says to leave out what hurts', async () => {
  const app = await openMonday();
  assert.match(app.call('howHtml', { id: 'g16' }, true), /Leave out any warm-up set or movement that hurts/);
});

// ---------- the warm-up while top speed or the groin is skipped ----------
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

test('skipping the groin eases the warm-up\'s running and keeps it straight ahead, in both tiers', async () => {
  const SIDEWAYS = /skips, side shuffles, carioca/;
  for(const tier of ['foundation', 'advanced']){
    const app = await openMonday();
    app.set('settings.tier', tier);
    const bank = () => app.call('howHtml', { id: 'g15' }, true);
    for(const areas of [{}, { groin: 'easy' }, { speed: 'skip' }]){
      await app.setLimits({ areas });
      for(const html of [await fieldWarmUp(app, MON), bank()]) assert.match(html, SIDEWAYS, tier + ' ' + JSON.stringify(areas));
    }
    await app.setLimits({ areas: { groin: 'skip' } });
    for(const html of [await fieldWarmUp(app, MON), bank()]){
      assert.match(html, EASY, tier);
      assert.doesNotMatch(html, FAST, tier);
      assert.doesNotMatch(html, SIDEWAYS, tier);
      assert.match(html, /straight ahead.*Dynamic mobility.*glute bridges/s, tier);
      assert.doesNotMatch(html, /while you skip top-speed sprinting/, tier + ': that is not the limit that is set');
    }
    assert.match((await fieldWarmUp(app, MON)).split('data-swap-panel')[0], /under 70%, no build-ups and nothing sideways/, tier);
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
  // Split squats load it hard, so goblet squats replace them. The trap bar uses it lightly and stays.
  assert.deepEqual([WED, FRI].map(d => idsOn(w, d)), ['g16 o23 o25 o27 o9 g1 g2', 'g16 o23 o1 o28 o29 g1 g2 g29 g30 g31']);
  const html = app.call('exerciseRowsHtml', w.days[2], w.rowsByDate[WED]);
  assert.match(html, /2x6-10 \(trimmed from 3x6-10\)/);
});

test('hurt mid-workout: what is left changes, finished days do not', async () => {
  const app = await openLiftDay();
  const monday = idsOn(await app.openWeek(MON), MON);
  await app.tick(WED, r => r.ex.id === 'o23');
  await app.setLimits({ areas: { hinge: 'skip', jumping: 'skip' } });
  const w = await app.openWeek(MON);
  assert.equal(idsOn(w, WED), 'g16 o23 o27 o9 g2', 'hinge and Nordics dropped');
  assert.equal(idsOn(w, MON), monday, 'Monday keeps its landing drills');
});

test('LOOKS WRONG: tick an exercise, say it hurts, and a different one shows as done', async () => {
  const app = await openLiftDay();
  await app.tick(WED, r => r.ex.id === 'o9');
  await app.call('skipExerciseNamed', 'o9');
  const rows = (await app.openWeek(MON)).rowsByDate[WED];
  const done = rows.filter(r => app.stored('check:' + WED).includes(r.slotKey));
  assert.deepEqual(done.map(r => r.ex.name), ['Backpack Row']);
});

test('LOOKS WRONG: undoing a limit does not bring back a started day\'s exercises', async () => {
  const undone = async started => {
    const app = await openLiftDay();
    if(started) await app.tick(WED, r => r.ex.id === 'o23');
    await app.setLimits({ areas: { hinge: 'skip' } });
    await app.setLimits({ areas: {} });
    return wednesday(app);
  };
  assert.equal(await undone(false), 'g16 o23 o25 o27 o9 g1 g2');
  assert.equal(await undone(true), 'g16 o23 o27 o9 g2');
});

test('LOOKS WRONG: skipping an exercise you swapped in drops the slot instead of restoring the original', async () => {
  const afterSkip = async started => {
    const app = await openLiftDay();
    app.set('settings.tier', 'advanced');
    await app.call('loadDayOverrides', WED);
    app.set("overridesCache['" + WED + "']", { 'Wednesday:orange:upper_pull:0': 'o9' });    // rows instead of pull-ups
    if(started) await app.tick(WED, r => r.ex.id === 'o4');
    await app.call('skipExerciseNamed', 'o9');
    return wednesday(app);
  };
  assert.equal(await afterSkip(false), 'g16 o20 o4 o30 o10 o12 o14 g1 g2');
  assert.equal(await afterSkip(true), 'g16 o20 o4 o10 o12 o14 g1 g2', 'no pulling exercise at all');
});

test('in Advanced, a landing drill that hurts takes out every jump, long ones and box-outs included', async () => {
  const app = await openMonday();
  app.set('settings.tier', 'advanced');
  await app.setLimits({ areas: {}, skipEx: ['g18'] });
  const { planned, offered } = await plannedAndOffered(app);
  assert.deepEqual(['r3', 'r4', 'r5', 'r6', 'r8', 'r13', 'r14', 'o20', 'o21', 'o22', 's10', 's11', 's12', 's18'].filter(id => planned.has(id) || offered.has(id)), []);
  assert.ok(['o1', 'o2', 'o3', 'o4'].some(id => planned.has(id)), 'the plain lift stays');
});
