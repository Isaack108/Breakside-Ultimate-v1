'use strict';
// The warm-up before a practice or game, and Nordics after practice.
// The rules are change 1 in docs/research/change-plan.md.

const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { openApp, idsOn } = require('./load-app.js');

const MON = '2026-03-02', TUE = '2026-03-03', WED = '2026-03-04', THU = '2026-03-05', FRI = '2026-03-06', SAT = '2026-03-07', SUN = '2026-03-08';
const NEXT_MON = '2026-03-09';
const JOG = 'g23', MOBILITY = 'g24', BALANCE = 'g25', CUTS = 'g26', BUILD_UPS = 'g27', EASY_RUNS = 'g28';
const PARTS = [JOG, MOBILITY, BALANCE, CUTS, BUILD_UPS, EASY_RUNS];
const GAME = [JOG, MOBILITY, CUTS, BUILD_UPS];
const NORDIC = 'g1', COPENHAGEN = 'g2', FIELD_WARM_UP = 'g15', GYM_WARM_UP = 'g16', REACH = 'g13';
const MEDIUM = 3;

const open = (settings2, now = MON) => openApp({ now: now + 'T09:00', seed: settings2 ? { settings2 } : {} });
const add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
const ids = (w, date) => idsOn(w, date).split(' ').filter(Boolean);
const day = (w, date) => w.days.find(d => d.dateStr === date);
const partsOn = (w, date) => ids(w, date).filter(id => PARTS.includes(id));
const landingOn = (w, date) => w.rowsByDate[date].filter(r => r.catKey === 'landing').map(r => r.ex.id);
const nordicRow = (w, date) => w.rowsByDate[date].find(r => r.ex.id === NORDIC);
const nordicDays = w => w.days.filter(d => nordicRow(w, d.dateStr)).map(d => d.dateStr);
const html = (app, w, date) => app.page(day(w, date), w.rowsByDate[date]);
// The day's path, as the parts before, at and after the session: "before session after".
const path = (app, w, date) => Array.from(app.call('partsListHtml', day(w, date), w.rowsByDate[date], app.call('partsOf', day(w, date), w.rowsByDate[date])).matchAll(/<li class="stop[^>]*? data-part="\S+ ([^"]+)"/g), m => m[1]).filter(k => ['before', 'session', 'after'].includes(k)).join(' ');
const title = (app, w, date) => app.call('dayTitle', day(w, date), w.rowsByDate[date]);
const tournament = (app, start, end = start, more = {}) => app.addEvent({ id: 'ev' + start, start, end, prepDays: 3, recoveryDays: 2, ...more });
// `n` finished weeks of training behind Monday 2 March.
// `prehab` is which of the Nordics (0) and Copenhagens (1) were ticked each week.
async function trainedFor(n, settings2, prehab = [0, 1]){
  const ticks = Array.from({ length: n }, (_, i) => ['check:' + add(MON, -7 * (i + 1)), prehab.map(k => 'Mon:prevention:posterior_chain_prehab:' + k)]);
  const app = await openApp({ now: MON + 'T09:00', seed: { progressionStart: '2025-11-03', ...(settings2 ? { settings2 } : {}), ...Object.fromEntries(ticks) } });
  app.set('settings.foundationStart', '2025-11-03');
  app.set('settings.checklistDateKeyedSince', '2025-11-03');
  app.set('compliance', Object.fromEntries(Array.from({ length: n }, (_, i) =>
    [app.call('addDays', MON, -7 * (i + 1)), { p: 10, d: 10, status: 'complete', op: 5, od: 5 }])));
  return app;
}

// Every mix of rest, pickup, practice and hard practice on four days, in each phase, with
// and without a tournament the weekend after.
const plans = [];
before(async () => {
  await Promise.all(['offseason', 'preseason', 'inseason'].flatMap(seasonPhase => [false, true].map(async withEvent => {
    const app = await trainedFor(4, { seasonPhase });
    if(withEvent) await tournament(app, '2026-03-14', '2026-03-15');
    for(let n = 0; n < 81; n++){
      const levels = [1, 3, 5, 6].map((i, k) => [app.call('addDays', NEXT_MON, i), [0, 3, 4][Math.floor(n / 3 ** k) % 3]]);
      for(const [date, level] of levels) await app.setGame(date, level);
      const week = await app.openWeek(NEXT_MON);
      // A practice on a day counts even when a taper hides it.
      const hard = new Set(levels.filter(l => l[1]).map(l => l[0]).concat(withEvent ? ['2026-03-14', '2026-03-15'] : []));
      plans.push({ week, hard, seasonPhase, event: withEvent ? '2026-03-14' : null, about: seasonPhase + ', Tue/Thu/Sat/Sun ' + levels.map(l => l[1]).join('/') + (withEvent ? ', tournament' : '') });
    }
  })));
});

// ---------- before practice ----------
test('a practice starts with the warm-up, in order, one tick for each part', async () => {
  const app = await open();
  await app.setGame(TUE, MEDIUM);
  const w = await app.openWeek(MON), rows = w.rowsByDate[TUE];
  const landing = landingOn(w, TUE);
  assert.deepEqual(rows.slice(0, 5 + landing.length).map(r => r.ex.id), [JOG, MOBILITY, BALANCE, ...landing, CUTS, BUILD_UPS]);
  assert.equal(new Set(rows.map(r => r.slotKey)).size, rows.length);
  assert.match(rows[0].orderNote, /before practice/i);
  assert.ok(rows.every(r => r.color === 'prevention' || r.color === 'green'));
  assert.match(rows.find(r => r.ex.id === BUILD_UPS).ex.vol, /^3x30-40m/);
  assert.match(app.get('HOW_TO')[BUILD_UPS].join(' '), /80%.*85%.*90%/);
  assert.match(app.get('HOW_TO')[JOG].join(' '), /team.*own warm-up/i);
});

test('every Medium-or-harder practice has the warm-up, in both tiers', async () => {
  for(const tier of ['foundation', 'advanced']) for(const level of [3, 4, 5]){
    const app = await open({ tier });
    await app.setGame(TUE, level);
    assert.deepEqual(partsOn(await app.openWeek(MON), TUE), [JOG, MOBILITY, BALANCE, CUTS, BUILD_UPS], tier + ' ' + level);
  }
});

test('days with no practice or game never have it', () => {
  for(const { about, week, hard } of plans) for(const d of week.days){
    if(!hard.has(d.dateStr)) assert.deepEqual(partsOn(week, d.dateStr), [], about + ': ' + d.day);
  }
});

test('landings go on the speed day, then practices, two or three days a week and never back to back', async () => {
  let onPractice = 0;
  for(const { about, week } of plans){
    const days = week.days.filter(d => landingOn(week, d.dateStr).length);
    assert.ok(days.length <= 3, about);
    days.forEach((d, i) => {
      if(i) assert.ok(d.idx - days[i - 1].idx >= 2, about + ': ' + days[i - 1].day + ' and ' + d.day);
      assert.ok(!d.status.isOff && !d.isRest && d.status.source === 'manual', about + ': ' + d.day);
      if(d.cls === 'blocked') onPractice++;
    });
  }
  assert.ok(onPractice > 100, onPractice + ' practices with landings');
  const app = await open();
  for(const date of [TUE, THU]) await app.setGame(date, MEDIUM);
  const w = await app.openWeek(MON), on = w.days.filter(d => landingOn(w, d.dateStr).length);
  assert.ok(on.some(d => d.counts.red) && on.some(d => d.cls === 'blocked'), on.map(d => d.day).join());
});

test('a practice with a short lift after it warms up for each, in turn', () => {
  let found = 0;
  for(const { about, week } of plans) for(const d of week.days.filter(x => x.cls === 'blocked' && x.counts.orange)){
    const on = ids(week, d.dateStr), gym = on.indexOf(GYM_WARM_UP);
    found++;
    assert.equal(on[0], JOG, about);
    assert.ok(gym > on.indexOf(BUILD_UPS) && on[gym + 1].startsWith('o'), about + ': ' + on.join(' '));
    assert.match(week.rowsByDate[d.dateStr][gym].orderNote, /after practice/i);
  }
  assert.ok(found > 0, 'some schedule has a lift after practice');
});

test('a light practice always opens with the field warm-up', async () => {
  const app = await open();
  for(let i = 0; i < 7; i++) await app.setGame(app.call('addDays', MON, i), 2);
  const w = await app.openWeek(MON);
  for(const d of w.days) assert.equal(ids(w, d.dateStr)[0], FIELD_WARM_UP, d.day);
});

test('no day has an exercise twice, or two balance drills', async () => {
  for(const { about, week } of plans) for(const d of week.days){
    const on = ids(week, d.dateStr);
    assert.equal(new Set(on).size, on.length, about + ': ' + on.join(' '));
    assert.ok(!(on.includes(REACH) && on.includes(BALANCE)), about + ': ' + on.join(' '));
  }
});

// ---------- games, tapers and recovery ----------
test('game days get the shorter warm-up, with a reminder for each later game', async () => {
  const app = await open();
  await tournament(app, SAT, SUN);
  const w = await app.openWeek(MON);
  for(const date of [SAT, SUN]){
    assert.deepEqual(ids(w, date).slice(0, 4), GAME);
    assert.deepEqual(landingOn(w, date), []);
    assert.ok(!nordicRow(w, date));
    const last = w.rowsByDate[date][3];
    assert.match(last.orderNote, /before each later game: 4–5 minutes.*two build-ups/i);
    assert.match(w.rowsByDate[date][0].orderNote, /game/i);
  }
});

test('a practice inside a taper or recovery window keeps a short warm-up', async () => {
  const app = await open();
  await tournament(app, SAT, SUN);
  const bare = await app.openWeek(MON);
  assert.deepEqual(partsOn(bare, THU), [], 'no practice, no warm-up for one');
  assert.equal(path(app, bare, THU), '');
  await app.setGame(THU, MEDIUM);
  await app.setGame('2026-03-10', MEDIUM);
  const taper = await app.openWeek(MON), recovery = await app.openWeek(NEXT_MON);
  assert.deepEqual([day(taper, THU).status.source, day(recovery, '2026-03-10').status.source], ['taper', 'recovery']);
  for(const [w, date] of [[taper, THU], [recovery, '2026-03-10']]){
    assert.deepEqual(ids(w, date).slice(0, 4), GAME, date);
    assert.ok(!ids(w, date).includes(FIELD_WARM_UP), date + ': one warm-up');
    assert.deepEqual(landingOn(w, date), []);
    assert.match(w.rowsByDate[date][0].orderNote, /before practice/i);
    assert.match(path(app, w, date), /^before session/, 'the warm-up, then practice');
  }
});

test('a practice in a taper can be told apart from a day marked off', async () => {
  const app = await open();
  await tournament(app, SAT, SUN);
  await app.setGame(THU, MEDIUM);
  await app.call('saveDateStatus', THU, { level: 3, off: true });
  assert.deepEqual(partsOn(await app.openWeek(MON), THU), []);
});

test('a league game gets the game warm-up, with no balance or landings, and its notes say "game"', async () => {
  for(const [level, kind, parts, word] of [[4, 'game', GAME, 'the game'], [4, undefined, PARTS.slice(0, 5), 'practice']]){
    const app = await open({ seasonPhase: 'inseason' });
    await app.setGame(THU, level, kind);
    const w = await app.openWeek(MON), rows = w.rowsByDate[THU];
    assert.deepEqual(partsOn(w, THU), parts);
    assert.ok(rows[0].orderNote.startsWith('Before ' + word + '.'), rows[0].orderNote);
    assert.doesNotMatch(rows.map(r => r.orderNote).join(' '), /first game|later game/);
    assert.equal(title(app, w, THU), kind ? 'Game day' : 'Practice day');
    if(kind) assert.deepEqual(landingOn(w, THU), []);
  }
});

test('a lift or arm care on a game day comes after the game', async () => {
  const app = await trainedFor(4, { seasonPhase: 'offseason' }), seen = [];
  // With games most days, a lift and arm care have to share one.
  for(const i of [0, 1, 2, 6]) await app.setGame(add(NEXT_MON, i), MEDIUM, 'game');
  const w = await app.openWeek(NEXT_MON);
  w.days.filter(d => d.session === 'game').forEach(d => w.rowsByDate[d.dateStr].forEach(r => {
    if(r.ex.id === GYM_WARM_UP){ assert.equal(r.orderNote, 'After the game, before you lift'); seen.push('lift'); }
    if(r.catKey === 'arm_care' && r.orderNote){ assert.equal(r.orderNote, 'After the game, not before'); seen.push('arm'); }
  }));
  assert.ok(seen.includes('lift') && seen.includes('arm'), seen.join());
});

test('games change the prevention work around them and nothing else', async () => {
  const app = await open({ seasonPhase: 'inseason' }), without = {};
  for(const days of [[1], [5], [1, 3], [2, 5], [1, 3, 5], [0, 2, 4], [1, 2, 5, 6], [0, 1, 2, 3]]) for(const level of [3, 4]){
    const plan = async kind => { for(let i = 0; i < 7; i++) await app.setGame(add(NEXT_MON, i), days.includes(i) ? level : 0, days.includes(i) ? kind : undefined); return app.openWeek(NEXT_MON); };
    const practice = await plan(), game = await plan('game'), about = days + ' at ' + level;
    const work = w => w.days.map(d => [d.counts.red, d.counts.orange, d.counts.blue, d.counts.skill, d.isRest].join());
    assert.deepEqual(work(game), work(practice), about);
    const has = (w, cat) => w.days.filter(d => d.prehab.includes(cat)).length;
    assert.ok(has(game, 'posterior_chain_prehab') >= 1 && has(game, 'ankle_calf') >= 1, about);
    game.days.filter(d => d.session === 'game').forEach(d => {
      assert.ok(!d.landing && !d.prehab.includes('ankle_calf'), about);
      if(d.prehab.includes('posterior_chain_prehab')) assert.equal(d.nordicShort, true, about);
    });
    // Two landing days, unless no two open training days are far enough apart.
    const lands = game.days.filter(d => d.landing), open2 = game.days.filter(d => d.cls === 'open' && !d.isRest);
    if(!open2.some(a => open2.some(b => b.idx - a.idx >= 2))) without[about] = true;
    else assert.ok(lands.length >= 2, about + ': ' + lands.map(d => d.day));
  }
  assert.ok(Object.keys(without).length < 8);
});

test('a regular game schedule keeps two landing days week after week, on every goal', async () => {
  // [game days, what the goal is]
  for(const [days, goal] of [[[4, 5]], [[1, 4]], [[1, 3], 'light'], [[0, 5], 'regular']]){
    const app = await open({ seasonPhase: 'inseason', ...(goal ? { goalPicks: [{ from: '2026-01-05', goal }] } : {}) });
    for(let w = 0; w < 4; w++) for(const i of days) await app.setGame(add(MON, 7 * w + i), 4, 'game');
    for(let w = 0; w < 3; w++){
      const mon = add(MON, 7 * w), about = days + ' ' + goal + ', week ' + (w + 1);
      await goTo(app, mon);
      const first = await app.openWeek(mon), next = await app.openWeek(add(mon, 7));
      assert.ok(!(first.days[6].landing && next.days[0].landing), about + ': Sunday and Monday');
      await goTo(app, add(mon, 6));
      const lived = (await app.openWeek(mon)).days;
      assert.ok(lived.filter(d => d.landing).length >= 2, about);
      assert.ok(!lived.some(d => d.cls === 'open' && d.counts.red > 0 && !d.landing), about + ': a speed day without landings');
    }
  }
});

test('a finished tournament day still says "first game" after its event is deleted', async () => {
  const app = await open();
  await tournament(app, TUE);
  await app.openWeek(MON);
  await goTo(app, THU);
  await app.openWeek(MON);
  app.set('events', []);
  assert.equal((await app.openWeek(MON)).rowsByDate[TUE][0].orderNote, 'Before your first game');
});

test('a game inside a taper has its warm-up, and advice for a game', async () => {
  const app = await open();
  await tournament(app, SAT, SUN);
  await app.setGame(THU, MEDIUM, 'game');
  const w = await app.openWeek(MON);
  assert.deepEqual(partsOn(w, THU), GAME);
  assert.equal(title(app, w, THU), 'Game day');
  assert.match(path(app, w, THU), /^before session/);
  assert.match(app.call('practiceAdvice', day(w, THU)), /Play fewer points/);
});

// ---------- Nordics ----------
test('Nordics are twice a week at most, two days apart, and clear of what comes next', () => {
  let after = 0, short = 0;
  for(const { about, week, hard, event } of plans){
    const days = nordicDays(week), idx = days.map(date => day(week, date).idx);
    assert.ok(days.length <= 2, about + ': ' + days.join());
    if(days.length === 2) assert.ok(idx[1] - idx[0] >= 2, about + ': ' + days.join());
    for(const date of days){
      const d = day(week, date), row = nordicRow(week, date), next = week.days[d.idx + 1];
      assert.ok(ids(week, date).includes(COPENHAGEN), about);
      assert.ok(!d.isRest && !d.status.isOff && !['event', 'recovery'].includes(d.status.source), about + ': ' + date);
      if(event) assert.ok(date < '2026-03-12', about + ': ' + date + ' is within two days of the tournament');
      if(hard.has(date)){ after++; assert.match(row.orderNote, /after practice/i, about); }
      if(/^1x3-4/.test(row.ex.vol)){
        short++;
        assert.equal(days.length, 1, about);
        assert.ok(hard.has(date), about + ': the short set goes after a practice');
        const later = week.days.filter(x => x.idx > d.idx && hard.has(x.dateStr) && x.status.source === 'manual');
        if(!event) assert.deepEqual(later.map(x => x.day), [], about + ': after the last practice');
      } else assert.ok(!next || !hard.has(next.dateStr), about + ': ' + date + ' is the day before a hard one');
    }
  }
  assert.ok(after > 100, after + ' after a practice');
});

test('Nordics go after practice before they go on a lift day', async () => {
  const app = await open({ seasonPhase: 'offseason' });
  await app.setGame(TUE, MEDIUM);
  const w = await app.openWeek(MON), days = nordicDays(w);
  assert.equal(days[0], TUE);
  assert.equal(days.length, 2);
  const on = ids(w, TUE);
  assert.ok(on.indexOf(NORDIC) > on.indexOf(BUILD_UPS));
  assert.equal(path(app, w, TUE), 'before session after');
});

test('Nordics go after the practice that is not the evening before sprints, when there are two', async () => {
  const app = await open({ seasonPhase: 'inseason' });
  for(const date of [TUE, THU, SUN, '2026-03-10']) await app.setGame(date, MEDIUM);
  const w = await app.openWeek(MON);
  assert.ok(day(w, FRI).counts.red > 0, 'sprints on Friday');
  assert.deepEqual(nordicDays(w), [TUE]);
});

test('in-season is twice a week, or once with two or more practices, games or tournament days', async () => {
  const count = async games => {
    const app = await open({ seasonPhase: 'inseason' });
    for(const date of games) await app.setGame(date, MEDIUM);
    return nordicDays(await app.openWeek(MON)).length;
  };
  assert.deepEqual([await count([]), await count([TUE]), await count([TUE, SAT]), await count([TUE, THU, SUN])], [2, 2, 1, 1]);
});

test('practices on Tuesday and Thursday and a tournament every 2nd, 3rd or 4th weekend: one Nordic session in each tournament week', async () => {
  await Promise.all([2, 3, 4].map(async every => {
    const app = await open();
    const mondays = Array.from({ length: 8 }, (_, i) => app.call('addDays', MON, 7 * i));
    for(const m of mondays) for(const i of [1, 3]) await app.setGame(app.call('addDays', m, i), MEDIUM);
    const playing = mondays.filter((_, i) => (i + 1) % every === 0);
    for(const m of playing) await tournament(app, app.call('addDays', m, 5), app.call('addDays', m, 6));
    for(const m of playing) assert.deepEqual(nordicDays(await app.openWeek(m)), [app.call('addDays', m, 1)], 'every ' + every + ', ' + m);
  }));
});

test('with no day clear of the next session, one short set follows the last practice', async () => {
  const app = await open();
  for(let i = 0; i < 8; i++) await app.setGame(app.call('addDays', MON, i), MEDIUM);
  const w = await app.openWeek(MON);
  assert.deepEqual(nordicDays(w), [SUN]);
  assert.equal(nordicRow(w, SUN).ex.vol, '1x3-4 slow');
  assert.match(nordicRow(w, SUN).orderNote, /after practice.*one short set/i);
  await tournament(app, '2026-03-10', '2026-03-10', { prepDays: 0 });
  assert.deepEqual(nordicDays(await app.openWeek(MON)).includes(SUN), false, 'the tournament is two days away');
});

test('Nordics after a Sunday practice keep Monday clear of more', async () => {
  const app = await open();
  await app.setGame(SUN, MEDIUM);
  await goTo(app, SUN);
  assert.ok(nordicDays(await app.openWeek(MON)).includes(SUN));
  await app.tick(SUN);
  await goTo(app, NEXT_MON);
  await app.setGame(NEXT_MON, MEDIUM);
  const next = nordicDays(await app.openWeek(NEXT_MON));
  assert.ok(next.length && !next.includes(NEXT_MON), next.join());
});

test('Nordics and Copenhagens start at one set and reach three by the fourth trained week', async () => {
  const doses = async n => {
    const w = await (await trainedFor(n)).openWeek(MON), date = nordicDays(w)[0];
    return w.rowsByDate[date].filter(r => [NORDIC, COPENHAGEN].includes(r.ex.id)).map(r => r.ex.vol);
  };
  for(const [n, sets] of [[0, 1], [1, 2], [2, 2], [3, 3], [9, 3]]) assert.deepEqual(await doses(n), [sets + 'x3-5 slow', sets + 'x20-30s/side'], n + ' weeks');
});

test('Nordic and Copenhagen sets each follow the weeks that had them', async () => {
  const doses = async prehab => {
    const w = await (await trainedFor(4, {}, prehab)).openWeek(MON), date = nordicDays(w)[0];
    return [NORDIC, COPENHAGEN].map(id => w.rowsByDate[date].find(r => r.ex.id === id).ex.vol[0]).join('');
  };
  assert.deepEqual([await doses([]), await doses([0]), await doses([1]), await doses([0, 1])], ['11', '31', '13', '33']);
});

test('a swap shows today\'s Nordic dose', async () => {
  const app = await open(), w = await app.openWeek(MON);
  const rows = w.rowsByDate[WED], [nordic] = app.call('swapChoices', day(w, WED), rows.find(r => r.ex.id === COPENHAGEN), rows).filter(x => x.ex.id === NORDIC);
  assert.equal(nordic.dose, '1x3-5 slow');
});

// ---------- check-ins ----------
test('a Lighter day keeps the whole warm-up, an Easy day only balance, and a sore spot what is easy', async () => {
  const app = await trainedFor(4);
  await app.setGame(MON, MEDIUM);
  await app.setGame(TUE, MEDIUM);
  await goTo(app, TUE);
  const full = await app.openWeek(MON);
  assert.ok(landingOn(full, TUE).length, 'a landing day');
  const left = async answers => { await app.checkIn(TUE, answers); const w = await app.openWeek(MON); return [partsOn(w, TUE), landingOn(w, TUE).length, !!nordicRow(w, TUE)]; };
  assert.deepEqual(await left('lighter'), [[JOG, MOBILITY, BALANCE, CUTS, BUILD_UPS], 4, false]);
  assert.deepEqual(await left('easy'), [[BALANCE], 0, false]);
  assert.deepEqual(await left('spot'), [[JOG, MOBILITY, BALANCE], 0, false]);
  assert.deepEqual((await left('full'))[0], [JOG, MOBILITY, BALANCE, CUTS, BUILD_UPS]);
});

test('a low check-in says what to do at a practice inside a taper too', async () => {
  const app = await open();
  await tournament(app, THU);
  await app.checkIn(MON, 'easy');
  assert.equal(app.call('practiceAdvice', day(await app.openWeek(MON), MON)), '');
  await app.setGame(MON, MEDIUM);
  assert.match(app.call('practiceAdvice', day(await app.openWeek(MON), MON)), /staying home is fine/i);
});

test('Nordics a low check-in takes out of one practice can follow the next', async () => {
  const app = await open({ seasonPhase: 'inseason' });
  for(const date of [TUE, THU]) await app.setGame(date, MEDIUM);
  await goTo(app, THU);
  await app.checkIn(THU, 'lighter');
  assert.ok(!nordicDays(await app.openWeek(MON)).includes(THU));
});

// ---------- injury limits ----------
test('each part goes by itself when a limit skips it', async () => {
  const left = async (areas, settings2) => {
    const app = await open(settings2);
    await app.setGame(TUE, MEDIUM);
    await app.setLimits({ areas });
    const w = await app.openWeek(MON);
    return partsOn(w, TUE).concat(landingOn(w, TUE).length ? 'landing' : []);
  };
  assert.deepEqual(await left({ jumping: 'skip' }), [JOG, MOBILITY, BALANCE, CUTS, BUILD_UPS]);
  assert.deepEqual(await left({ speed: 'skip' }), [JOG, MOBILITY, BALANCE, CUTS, EASY_RUNS, 'landing']);
  assert.deepEqual(await left({ groin: 'skip' }), [JOG, MOBILITY, BALANCE, EASY_RUNS, 'landing']);
  assert.deepEqual(await left({ cutting: 'skip' }), [JOG, MOBILITY, BALANCE, BUILD_UPS, 'landing']);
  assert.deepEqual(await left({ running: 'skip' }), [MOBILITY, BALANCE, CUTS, 'landing']);
});

test('a limit set partway through practice changes only what it covers', async () => {
  const app = await open();
  await app.setGame(MON, MEDIUM);
  await app.tick(MON, r => r.ex.id === JOG);
  await app.setLimits({ areas: { groin: 'skip' } });
  const w = await app.openWeek(MON);
  assert.deepEqual(partsOn(w, MON), [JOG, MOBILITY, BALANCE, EASY_RUNS]);
  assert.ok(!ids(w, MON).includes(COPENHAGEN));
});

test('the reminder for later games follows a sprint limit', async () => {
  const app = await open();
  await tournament(app, SAT);
  await app.setLimits({ areas: { speed: 'skip' } });
  const last = (await app.openWeek(MON)).rowsByDate[SAT].find(r => r.ex.id === EASY_RUNS);
  assert.match(last.orderNote, /before each later game.*two easy runs/i);
  assert.doesNotMatch(last.orderNote, /two build-ups/i);
});

test('swaps are only for the same part of the warm-up', async () => {
  const app = await open();
  await app.setGame(TUE, MEDIUM);
  const w = await app.openWeek(MON);
  for(const [id, want] of [[JOG, []], [BALANCE, []], [CUTS, []], [BUILD_UPS, [EASY_RUNS]]]){
    assert.deepEqual(app.swaps(day(w, TUE), w.rowsByDate[TUE], w.rowsByDate[TUE].find(r => r.ex.id === id)), want);
  }
});

test('every new exercise is fully described', async () => {
  const app = await open();
  for(const id of PARTS){
    assert.ok(app.get('HOW_TO')[id].length >= 3, id);
    assert.ok(app.get('EST_MIN')[id] > 0, id);
  }
  const minutes = [JOG, MOBILITY, BALANCE, CUTS, BUILD_UPS].reduce((n, id) => n + app.get('EST_MIN')[id], 0);
  assert.ok(minutes >= 10 && minutes <= 12, minutes + ' minutes without landings');
});

// ---------- started and finished days ----------
test('a finished practice keeps its warm-up, Nordics and dose, whatever changes later', async () => {
  const app = await open();
  await app.setGame(MON, MEDIUM);
  const shown = async a => html(a, await a.openWeek(MON), MON);
  await app.tick(MON);
  assert.match(await shown(app), /1x3-5 slow/);
  await goTo(app, TUE);
  const done = await shown(app);
  app.set('settings.foundationStart', '2025-11-03');
  app.set('compliance', { ...app.get('compliance'), ...Object.fromEntries([1, 2, 3, 4].map(i => [app.call('addDays', MON, -7 * i), { p: 10, d: 10, status: 'complete', op: 5, od: 5 }])) });
  await app.setGame(WED, 5);
  assert.equal(await shown(app), done);
  await app.call('saveCompliance');
  assert.equal(await shown(await openApp({ now: TUE + 'T09:00', storage: app.storage })), done);
});

test('the short set stays short on a day that has started', async () => {
  const app = await open();
  for(let i = 0; i < 8; i++) await app.setGame(app.call('addDays', MON, i), MEDIUM);
  await goTo(app, SUN);
  await app.tick(SUN, r => r.ex.id === JOG);
  await app.setGame(NEXT_MON, 0);
  assert.equal(nordicRow(await app.openWeek(MON), SUN).ex.vol, '1x3-4 slow');
});

test('Nordics saved before they had a build-up keep the three sets they showed', async () => {
  const app = await open();
  await goTo(app, WED);
  await app.tick(WED);
  const plan = app.stored('plan:' + WED);
  delete plan.nordicSets;
  app.storage.set('husky_plan:' + WED, JSON.stringify(plan));
  const w = await (await openApp({ now: THU + 'T09:00', storage: app.storage })).openWeek(MON);
  assert.equal(nordicRow(w, WED).ex.vol, '3x3-5 slow');
});

// ---------- scoring ----------
test('the warm-up and Nordics add nothing to a practice day\'s own score, ticked or not', async () => {
  for(const ticks of [true, false]){
    const app = await open();
    await app.setGame(MON, MEDIUM);
    const w = await app.openWeek(MON);
    assert.ok(partsOn(w, MON).length && nordicRow(w, MON));
    const p = w.rowsByDate[MON].filter(r => !['session_warm_up', 'landing', 'posterior_chain_prehab'].includes(r.catKey)).length;
    if(ticks) await app.tick(MON);
    await goTo(app, TUE);
    const { p: planned, d, status, op, od } = app.get('compliance')[MON];
    assert.deepEqual({ planned, d, status, op, od }, { planned: p, d: p, status: 'played', op: 0, od: 0 }, 'ticks: ' + ticks);
  }
});

test('a practice inside a taper counts as played, and an empty taper day is not scored', async () => {
  for(const [level, want] of [[MEDIUM, 'played'], [0, 'none']]){
    const app = await open();
    await tournament(app, THU);
    await app.setGame(MON, level);
    await goTo(app, TUE);
    assert.equal(app.call('scoreOn', MON).status, want);
  }
});
