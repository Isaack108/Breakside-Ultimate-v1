'use strict';
// What a low check-in takes out of the plan, and that it never comes back.
// The rules are change 3 in docs/research/change-plan.md.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp, summarize, idsOn } = require('./load-app.js');

const MON = '2026-03-02', TUE = '2026-03-03', WED = '2026-03-04', THU = '2026-03-05', FRI = '2026-03-06', SAT = '2026-03-07', SUN = '2026-03-08';
const WEEK = [MON, TUE, WED, THU, FRI, SAT, SUN], NEXT_MON = '2026-03-09';
const DELOAD = '2026-03-23', DELOAD_WED = '2026-03-25';   // in-season, this week has one lift, on Wednesday
const FULL = 'full', LIGHTER = 'lighter', EASY = 'easy';   // see ANSWERS in load-app.js
const BUILD_UPS = 'r23', EASY_THROWING = 's19', BALANCE = 'g13', CALF = 'g14';
const NORDICS = ['g1', 'g2'];
// Exercises that load jumping, cutting or top speed hard.
const HARD = ['r1', 'r2', 'r12', 'r24', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'r9', 'r10', 'r20', 'r22', 'r13', 'r14',
  'o20', 'o21', 'o22', 'b7', 'b8', 'b21', 's7', 's17', 's10', 's11', 's18'];

const open = (settings2, now = MON) => openApp({ now: now + 'T09:00', seed: settings2 ? { settings2 } : {} });
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
const ids = (w, date) => idsOn(w, date).split(' ').filter(Boolean);
const colors = (w, date) => w.rowsByDate[date].map(r => r.color);
const day = (w, date) => w.days.find(d => d.dateStr === date);
const html = (app, w, date) => app.call('exerciseRowsHtml', day(w, date), w.rowsByDate[date]);
// The same with each exercise's sheet, for what no page may say. The sheets repeat every note, so they can't show that the week has one.
const everything = (app, w, date) => app.page(day(w, date), w.rowsByDate[date]);
const monday = (app, date) => app.call('mondayOf', date);
// Every other day's exercises and sets. Nordics may move to another day, because they
// are never done on a low day, and a missed sprint can bring build-ups.
const others = (w, date) => Object.fromEntries(Object.entries(w.rowsByDate).filter(([d]) => d !== date)
  .map(([d, rows]) => [d, rows.filter(r => !NORDICS.includes(r.ex.id)).map(r => r.ex.id + ' ' + r.ex.vol).join(', ')]));

// ---------- removed for good ----------
for(const [name, settings2] of [['Foundation', { seasonPhase: 'offseason' }], ['Advanced', { seasonPhase: 'preseason', tier: 'advanced' }]]){
  test('removed work never turns up on another day: ' + name, async () => {
    await Promise.all(WEEK.flatMap(date => [LIGHTER, EASY].map(async level => {
      const seen = async low => {
        const app = await open(settings2), out = [];
        await goTo(app, date);
        if(low) await app.checkIn(date, level);
        out.push(others(await app.openWeek(MON), date));
        await app.tick(date, (r, i) => i === 0);
        out.push(others(await app.openWeek(MON), date));
        await goTo(app, app.call('addDays', date, 1));
        out.push(others(await app.openWeek(MON), date));
        return out;
      };
      const [full, low] = [await seen(false), await seen(true)];
      ['before a tick', 'after a tick', 'the next day'].forEach((when, i) => assert.deepEqual(low[i], full[i], date + ' at ' + level + ', ' + when));
    })));
  });
}

test('the removed units count as used, whatever the week looks like', async () => {
  const app = await open();
  for(const date of ['2026-03-10', '2026-03-12']) await app.setGame(date, 3);
  await goTo(app, NEXT_MON);
  for(const date of app.call('weekDates', NEXT_MON)){
    await goTo(app, date);
    await app.checkIn(date, EASY);
    await app.tick(date, (r, i) => i === 0);
  }
  const w = await app.openWeek(NEXT_MON);
  for(const d of w.days) assert.deepEqual([d.counts.red, d.counts.orange, d.counts.blue], [0, 0, 0], d.day);
});

// ---------- what a Lighter day holds ----------
test('a Lighter speed day keeps the accelerations and landing drills, and drops stops and cuts', async () => {
  const app = await open();
  const full = await app.openWeek(MON);
  await app.checkIn(MON, LIGHTER);
  const w = await app.openWeek(MON);
  assert.equal(idsOn(full, MON), 'g15 g17 g18 g20 g22 r15 r7 r10 s2 g13 g14');
  assert.equal(idsOn(w, MON), 'g15 g17 g18 g20 g22 r15 s19 g13 g14');
  assert.match(html(app, w, MON), /4x10m[^·]*trimmed from 6x10m/, 'fewer accelerations');
  assert.equal(day(w, MON).counts.red, 1);
});

test('no Lighter or Easy day has top speed, hard jumps or hard cuts, in any tier, phase or schedule', async () => {
  await Promise.all(['foundation', 'advanced'].flatMap(tier => ['offseason', 'preseason', 'inseason'].map(async seasonPhase => {
    const app = await open({ tier, seasonPhase });
    for(const date of ['2026-03-10', '2026-03-12', '2026-03-17']) await app.setGame(date, 3);
    const full = {};
    for(const m of [MON, NEXT_MON, '2026-03-16', DELOAD]) Object.assign(full, (await app.openWeek(m)).rowsByDate);
    for(const [level, isEasy] of [[LIGHTER, false], [EASY, true]]){
      for(const m of [MON, NEXT_MON, '2026-03-16', DELOAD]){
        for(const date of app.call('weekDates', m)) await app.checkIn(date, level);
        const w = await app.openWeek(m);
        for(const d of w.days){
          const about = [tier, seasonPhase, d.dateStr, level].join(' '), rows = w.rowsByDate[d.dateStr], had = full[d.dateStr];
          for(const r of rows) assert.ok(!HARD.includes(r.ex.id) && !NORDICS.includes(r.ex.id), about + ': ' + r.ex.id);
          assert.equal(new Set(rows.map(r => r.slotKey)).size, rows.length, about + ': two rows share a slot');
          assert.equal(new Set(rows.map(r => r.ex.id)).size, rows.length, about + ': an exercise twice');
          if(isEasy) assert.ok(rows.every(r => ['prevention', 'green'].includes(r.color) || r.ex.id === EASY_THROWING), about + ': ' + rows.map(r => r.ex.id));
          else for(const c of ['orange', 'blue', 'skill']) assert.equal(rows.some(r => r.color === c), had.some(r => r.color === c), about + ': ' + c);
          if(!isEasy) assert.equal(rows.filter(r => r.catKey === 'landing').length, had.filter(r => r.catKey === 'landing').length, about + ': landing stays');
        }
        // One low week at a time: two in a row halve the next week's conditioning.
        for(const date of app.call('weekDates', m)) await app.call('clearReadiness', date);
      }
    }
  })));
});

test('on a Lighter day tempo stands in for small-sided games, and is not added twice', async () => {
  const app = await open({ seasonPhase: 'preseason' });
  await goTo(app, SAT);
  assert.equal(idsOn(await app.openWeek(MON), SAT), 'g15 b7');
  await app.checkIn(SAT, LIGHTER);
  assert.equal(idsOn(await app.openWeek(MON), SAT), 'g15 b3');
  const other = await open();                            // Saturday is games and then tempo
  await goTo(other, SAT);
  await other.checkIn(SAT, LIGHTER);
  assert.equal(idsOn(await other.openWeek(MON), SAT), 'g15 b3');
});

test('a Lighter day trims conditioning and skill to about two-thirds, minutes included', async () => {
  const app = await open();
  await goTo(app, THU);
  await app.checkIn(THU, LIGHTER);
  const w = await app.openWeek(MON);
  assert.deepEqual(ids(w, THU).filter(id => /^[sb]/.test(id)), ['s4', 's12', 's14', 'b4']);
  const page = html(app, w, THU);
  assert.deepEqual(day(w, THU).counts, { red: 0, orange: 0, blue: 3, skill: 2, green: 0 });
  assert.match(page, /20-27 min Z2 \(trimmed from 30-40 min Z2\)/);
  assert.match(page, /4x60s, 60s rest \(trimmed from 6x60s\)/);
});

test('an Advanced lift-and-jump pair becomes a plain lift on a Lighter day', async () => {
  const app = await open({ tier: 'advanced', seasonPhase: 'offseason' });
  await goTo(app, WED);
  assert.equal(ids(await app.openWeek(MON), WED)[1], 'o20');
  await app.checkIn(WED, LIGHTER);
  const w = await app.openWeek(MON), row = w.rowsByDate[WED][1];
  assert.ok(['o1', 'o2', 'o3'].includes(row.ex.id), row.ex.id);
  assert.equal(row.catKey, 'squat_hinge');
  assert.equal(w.rowsByDate[WED].filter(r => r.color === 'orange').length, 6, 'no lift is lost');
  assert.ok(app.swaps(day(w, WED), w.rowsByDate[WED], row).some(id => ['o1', 'o2', 'o3'].includes(id)), 'its swaps are plain lifts');
});

test('swaps on a low day do not offer what the check-in took out', async () => {
  for(const tier of ['foundation', 'advanced']) for(const level of [LIGHTER, EASY]){
    const app = await open({ tier });
    for(const date of WEEK) await app.checkIn(date, level);
    const w = await app.openWeek(MON);
    for(const id of app.offered(w)) assert.ok(!HARD.includes(id), [tier, level, id].join(' '));
  }
});

// ---------- what an Easy day holds ----------
test('an Easy day offers mobility, balance and easy throwing, and nothing else', async () => {
  for(const [date, want] of [[MON, 'g3 g13 s19'], [TUE, ''], [WED, 'g5 g13 s19'], [SAT, 'g4 g13 s19']]){
    const app = await open();
    await goTo(app, date);
    await app.checkIn(date, EASY);
    const w = await app.openWeek(MON);
    assert.equal(idsOn(w, date), want, date);
    assert.doesNotMatch(everything(app, w, date), /trimmed from/);
  }
});

test('Easy days respect injury limits', async () => {
  const app = await open();
  await app.setLimits({ areas: { throwing: 'skip' }, skipEx: [BALANCE] });
  await app.checkIn(MON, EASY);
  assert.equal(idsOn(await app.openWeek(MON), MON), 'g3');
});

test('a skipped jumping or cutting limit still holds on a Lighter day', async () => {
  const app = await open();
  await app.setLimits({ areas: { running: 'skip', cutting: 'skip', speed: 'skip' } });
  for(const date of WEEK) await app.checkIn(date, LIGHTER);
  const w = await app.openWeek(MON);
  for(const date of WEEK) for(const r of w.rowsByDate[date]) assert.equal(app.call('exerciseBlocked', r.ex), false, date + ' ' + r.ex.id);
});

test('a tournament window keeps its recovery work, with easy throwing', async () => {
  const app = await open();
  await app.addEvent({ start: SAT, end: SUN });
  await goTo(app, THU);
  assert.deepEqual(colors(await app.openWeek(MON), THU).sort(), ['green', 'prevention', 'skill']);
  await app.checkIn(THU, EASY);
  const w = await app.openWeek(MON);
  assert.equal(ids(w, THU).filter(id => id.startsWith('s')).join(), EASY_THROWING);
  assert.equal(ids(w, THU).some(id => id === 'g15'), false);
});

test('easy throwing and build-ups are never planned unasked, and are fully described', async () => {
  for(const tier of ['foundation', 'advanced']){
    const app = await open({ tier });
    for(let m = MON; m < '2026-06-01'; m = app.call('addDays', m, 7)){
      const w = await app.openWeek(m);
      for(const d of w.days) for(const id of ids(w, d.dateStr)) assert.ok(id !== BUILD_UPS && id !== EASY_THROWING, d.dateStr);
    }
    for(const id of [BUILD_UPS, EASY_THROWING]){
      assert.ok(app.get('HOW_TO')[id].length >= 3, id);
      assert.ok(app.get('EST_MIN')[id] > 0, id);
      assert.ok(app.get('LIMIT_TAGS')[id], id);
    }
  }
});

test('a Lighter speed day is not called max effort', async () => {
  const app = await open();
  await app.checkIn(MON, LIGHTER);
  const d = day(await app.openWeek(MON), MON);
  const chips = app.call('dayChipsHtml', d);
  assert.match(chips, /Speed · /);
  assert.doesNotMatch(chips, /max effort/);
});

// ---------- practices and games ----------
test('a low check-in says what to do at practice', async () => {
  const app = await open();
  await app.setGame(MON, 3);
  await app.setGame(TUE, 2);
  const advice = async (date, level) => { await app.checkIn(date, level); return app.call('practiceAdvice', day(await app.openWeek(MON), date)); };
  assert.equal(await advice(MON, FULL), '');
  assert.match(await advice(MON, LIGHTER), /^Practice today: warm up fully, sit out about a third, and no layouts\. Tell your captain\.$/);
  assert.match(await advice(MON, EASY), /throw and walk through only\..*staying home is fine/i);
  assert.match(await advice(TUE, EASY), /staying home is fine/i, 'pickup counts too');
  assert.equal(await advice(WED, EASY), '', 'nothing to say with no practice');
});

// ---------- the week's only lift ----------
const liftDays = w => w.days.filter(d => d.counts.orange).map(d => [d.day.slice(0, 3), d.counts.orange]);
// Two practices and a Sunday game: Friday's lift can only go on Saturday, before the game.
const busyFriday = async () => {
  const app = await open({ seasonPhase: 'inseason' });
  for(const week of [-7, 0, 7, 14]) for(const [date, level] of [['2026-03-10', 3], ['2026-03-12', 3], ['2026-03-15', 4]]) await app.setGame(app.call('addDays', date, week), level);
  await goTo(app, '2026-03-13');
  return app;
};
const oneLift = async () => { const app = await open({ seasonPhase: 'inseason' }); await goTo(app, DELOAD_WED); return app; };

test('an Easy day moves the week\'s only lift to a later free day, with the same exercises', async () => {
  const app = await oneLift();
  const before = await app.openWeek(DELOAD);
  const lifts = (w, date) => ids(w, date).filter(id => id.startsWith('o')).join(' ');
  assert.deepEqual(liftDays(before).map(l => l[0]), ['Wed']);
  await app.checkIn(DELOAD_WED, EASY);
  const w = await app.openWeek(DELOAD);
  assert.equal(liftDays(w).length, 1);
  const to = w.days.find(d => d.counts.orange);
  assert.ok(to.dateStr > DELOAD_WED);
  assert.equal(lifts(w, to.dateStr), lifts(before, DELOAD_WED));
  // It stays there once the days are ticked and over, and never moves twice.
  await app.tick(DELOAD_WED, (r, i) => i === 0);
  assert.deepEqual(liftDays(await app.openWeek(DELOAD)), liftDays(w));
  await goTo(app, to.dateStr);
  assert.deepEqual(liftDays(await app.openWeek(DELOAD)), liftDays(w));
  await app.tick(to.dateStr);
  assert.deepEqual(liftDays(await app.openWeek(DELOAD)), liftDays(w));
  await app.checkIn(to.dateStr, EASY);
  assert.deepEqual(liftDays(await app.openWeek(DELOAD)), liftDays(w), 'ticked lifts stay');
});

test('the lift goes back when the check-in is corrected', async () => {
  const app = await oneLift();
  const before = summarize(await app.openWeek(DELOAD));
  await app.checkIn(DELOAD_WED, EASY);
  assert.notDeepEqual(summarize(await app.openWeek(DELOAD)), before);
  await app.checkIn(DELOAD_WED, FULL);
  assert.deepEqual(summarize(await app.openWeek(DELOAD)), before);
});

test('a Lighter day keeps its lift', async () => {
  const app = await oneLift();
  const before = liftDays(await app.openWeek(DELOAD));
  await app.checkIn(DELOAD_WED, LIGHTER);
  assert.deepEqual(liftDays(await app.openWeek(DELOAD)), before);
});

test('the lift is dropped when another is planned, or no later day is safe', async () => {
  const two = await open();
  await goTo(two, WED);
  await two.checkIn(WED, EASY);
  assert.deepEqual(liftDays(await two.openWeek(MON)), [['Fri', 3]]);
  const busy = await busyFriday();
  assert.deepEqual(liftDays(await busy.openWeek(NEXT_MON)), [['Fri', 2]]);
  await busy.checkIn('2026-03-13', EASY);
  assert.deepEqual(liftDays(await busy.openWeek(NEXT_MON)), []);
});

test('a moved lift is never the day before a hard day, on a rest or speed day, or within two days of a tournament', async () => {
  let moved = 0;
  await Promise.all([0, 1, 2, 3].map(async part => {
    const app = await open({ seasonPhase: 'inseason' });
    for(let n = part; n < 81; n += 4){
      const games = [1, 3, 5, 6].map((i, k) => [app.call('addDays', DELOAD, i), [0, 3, 4][Math.floor(n / 3 ** k) % 3]]);
      for(const [date, level] of games) await app.setGame(date, level);
      app.set('events', n % 2 ? [{ id: 'e', name: 'T', type: 'Tournament', start: '2026-03-30', end: '2026-03-30', prepDays: 0, recoveryDays: 1 }] : []);
      const before = await app.openWeek(DELOAD), from = before.days.filter(d => d.counts.orange);
      if(from.length === 1){
        await app.checkIn(from[0].dateStr, EASY);
        const w = await app.openWeek(DELOAD), to = w.days.find(d => d.counts.orange), about = games.map(g => g[1]).join('/') + ' event ' + n % 2;
        if(to){
          moved++;
          const next = w.days[to.idx + 1];
          assert.ok(to.idx > from[0].idx && to.status.level === 0 && !to.isRest && !to.counts.red, about);
          assert.ok(!next || next.status.level < 3, about + ': the day before a hard day');
          if(n % 2) assert.ok(to.dateStr < '2026-03-28', about + ': within two days of the tournament');
        }
        await app.call('clearReadiness', from[0].dateStr);
      }
    }
  }));
  assert.ok(moved > 10, 'the lift moved in ' + moved + ' schedules');
});

// ---------- always a bit sore ----------
const stayActive = async (app, date) => { await goTo(app, date); await app.tick(date, r => r.color === 'prevention'); };
// Lives the first `weeks` weeks, checking in at `level` on each speed day.
async function speedDaysAt(...levels){
  const app = await open();
  let date = MON;
  for(const level of levels){
    // Something midweek, so that the days in between don't count as time away.
    if(date !== MON) await stayActive(app, app.call('addDays', date, -4));
    await goTo(app, date);
    assert.ok(day(await app.openWeek(date), date).counts.red > 0, date + ' is the speed day');
    await app.checkIn(date, level);
    await app.tick(date);
    date = app.call('addDays', date, 7);
  }
  return app;
}
const buildUpDays = w => w.days.filter(d => ids(w, d.dateStr).includes(BUILD_UPS)).map(d => d.dateStr);

test('after two trimmed speed days in a row, the next untrimmed training day has build-ups, once', async () => {
  assert.deepEqual(buildUpDays(await (await speedDaysAt(LIGHTER)).openWeek(MON)), []);
  assert.deepEqual(buildUpDays(await (await speedDaysAt(LIGHTER, FULL)).openWeek(NEXT_MON)), []);
  const app = await speedDaysAt(LIGHTER, EASY);
  const w = await app.openWeek(NEXT_MON);
  assert.deepEqual(buildUpDays(w), ['2026-03-11'], 'Tuesday is the rest day');
  assert.equal(ids(w, '2026-03-11')[0], 'g15', 'on the field, after a field warm-up');
  assert.equal(ids(w, '2026-03-11')[1], BUILD_UPS);
  assert.doesNotMatch(app.call('dayChipsHtml', day(w, '2026-03-11')), /max effort/);
  assert.doesNotMatch(everything(app, w, '2026-03-11'), /Accelerations only for now|data-swap="r1[56]"/);
  // That day is low too, so they wait for the next one.
  await goTo(app, '2026-03-11');
  await app.checkIn('2026-03-11', LIGHTER);
  assert.deepEqual(buildUpDays(await app.openWeek(NEXT_MON)), ['2026-03-12']);
  // Once done, they are not repeated.
  await goTo(app, '2026-03-12');
  await app.tick('2026-03-12');
  await goTo(app, '2026-03-13');
  assert.deepEqual(buildUpDays(await app.openWeek(NEXT_MON)), ['2026-03-12']);
  await goTo(app, '2026-03-16');
  assert.deepEqual(buildUpDays(await app.openWeek('2026-03-16')), []);
});

test('build-ups wait into the next week, and a full speed day makes them unnecessary', async () => {
  const app = await speedDaysAt(EASY, EASY);
  for(const i of [1, 2, 3, 4, 5, 6]){
    const date = app.call('addDays', NEXT_MON, i);
    await goTo(app, date);
    await app.checkIn(date, LIGHTER);
    if(i === 6) await app.tick(date, r => r.color === 'prevention');
  }
  assert.deepEqual(buildUpDays(await app.openWeek(NEXT_MON)), []);
  await goTo(app, '2026-03-16');
  assert.deepEqual(buildUpDays(await app.openWeek('2026-03-16')), [], 'Monday is a full speed day');
  await app.checkIn('2026-03-16', LIGHTER);
  assert.deepEqual(buildUpDays(await app.openWeek('2026-03-16')), ['2026-03-18']);
});

test('build-ups are left out when a limit skips sprinting', async () => {
  const app = await speedDaysAt(LIGHTER, LIGHTER);
  await app.setLimits({ areas: { speed: 'skip' } });
  assert.deepEqual(buildUpDays(await app.openWeek(NEXT_MON)), []);
});

test('with half of the last 14 days trimmed, the week has half the conditioning', async () => {
  const withLowDays = async (n, level = LIGHTER) => {
    const app = await open();
    for(let i = 1; i <= n; i++) await app.checkIn(app.call('addDays', MON, -i), level);
    const w = await app.openWeek(MON), later = await app.openWeek('2026-03-23');
    return { blue: w.targets.blueTarget, later: later.targets.blueTarget, weeks: w.lowWeeks };
  };
  assert.deepEqual(await withLowDays(6), { blue: 6, later: 6, weeks: 0 });
  assert.deepEqual(await withLowDays(7), { blue: 3, later: 6, weeks: 1 });
  assert.deepEqual(await withLowDays(14, EASY), { blue: 3, later: 6, weeks: 2 });
  assert.deepEqual(await withLowDays(14, 'spot'), { blue: 6, later: 6, weeks: 0 }, 'a sore spot is not a trim');
  assert.equal((await withLowDays(28)).weeks, 3);
});

test('the halving is settled on Monday and does not change midweek', async () => {
  const app = await open();
  for(let i = 1; i <= 6; i++) await app.checkIn(app.call('addDays', MON, -i), LIGHTER);
  await app.checkIn(MON, LIGHTER);
  assert.equal((await app.openWeek(MON)).targets.blueTarget, 6);
});

test('needing easier days three weeks running suggests a clinician', async () => {
  const app = await open();
  const said = weeks => app.call('lowWeeksNote', weeks), advice = weeks => app.call('lowWeeksAdvice', weeks);
  assert.equal(said(0), '');
  assert.match(said(1), /conditioning is halved/i);
  assert.doesNotMatch(said(2) + said(3), /clinician/i, 'what to do is on its own, so it never hides');
  assert.deepEqual([advice(0), advice(2)], ['', '']);
  assert.match(advice(3), /see a clinician/i);
});

// ---------- started, locked and finished days ----------
test('a check-in after the first tick takes out hard work, keeps what is ticked, and can be undone', async () => {
  const app = await open();
  await app.tick(MON, r => ['g15', 'r7'].includes(r.ex.id));
  const started = idsOn(await app.openWeek(MON), MON);
  await app.checkIn(MON, LIGHTER);
  assert.equal(idsOn(await app.openWeek(MON), MON), 'g15 g17 g18 g20 g22 r15 r7 s19 g13 g14');
  await app.checkIn(MON, EASY);
  assert.deepEqual(ids(await app.openWeek(MON), MON).sort(), ['g13', 'g15', 'g3', 'r7', 's19']);
  await app.checkIn(MON, FULL);
  assert.equal(idsOn(await app.openWeek(MON), MON), started);
});

test('easier work that is ticked stays when the check-in is raised', async () => {
  const app = await open({ seasonPhase: 'preseason' });
  await goTo(app, SAT);
  await app.checkIn(SAT, LIGHTER);
  assert.equal(await app.tick(SAT, r => r.ex.id === 'b3'), 1);
  await app.checkIn(SAT, FULL);
  const w = await app.openWeek(MON);
  assert.equal(idsOn(w, SAT), 'g15 b3');
  await goTo(app, SUN);
  assert.equal(app.get('compliance')[SAT].d, 1);
  const easy = await open();
  await easy.checkIn(MON, EASY);
  await easy.tick(MON, r => r.ex.id === EASY_THROWING);
  await easy.checkIn(MON, FULL);
  assert.ok(ids(await easy.openWeek(MON), MON).includes(EASY_THROWING));
});

test('a finished day keeps its exercises, sets and score when its check-in is edited later', async () => {
  for(const [first, later] of [[LIGHTER, FULL], [EASY, FULL], [FULL, EASY], [LIGHTER, EASY]]) for(const ticks of [true, false]){
    const app = await open();
    await app.checkIn(MON, first);
    if(ticks) await app.tick(MON);
    await goTo(app, TUE);
    const seen = async a => { const w = await a.openWeek(MON); return [html(a, w, MON), a.get('compliance')[MON], others(w, MON)]; };
    const before = await seen(app);
    await app.checkIn(MON, later);
    assert.deepEqual(await seen(app), before, [first, later, ticks].join(' '));
    const reopened = await openApp({ now: WED + 'T09:00', storage: app.storage });
    assert.deepEqual((await seen(reopened)).slice(0, 2), before.slice(0, 2), 'reloaded: ' + [first, later, ticks].join(' '));
  }
});

test('a locked day follows the check-in too, and unlocks unharmed', async () => {
  const app = await open();
  const w = await app.openWeek(MON);
  await app.call('lockDay', MON, day(w, MON), w.rowsByDate[MON]);
  await app.checkIn(MON, EASY);
  assert.equal(idsOn(await app.openWeek(MON), MON), 'g3 g13 s19');
  await app.checkIn(MON, FULL);
  assert.equal(idsOn(await app.openWeek(MON), MON), idsOn(w, MON));
});

test('a plan frozen before this rule is shown as it was', async () => {
  const app = await open();
  await app.checkIn(MON, EASY);
  const row = (color, catKey, exId) => ({ slotKey: ['Monday', color, catKey, 0].join(':'), exId, color, catKey, occurrence: 0, orderRank: 0, orderIndex: 1 });
  app.set("planCache['" + MON + "']", { v: 1, why: 'started', tier: 'foundation', counts: { red: 2, orange: 0, blue: 0, skill: 0, green: 0 }, prehab: [], rest: false,
    rows: [row('green', 'warm_up', 'g15'), row('red', 'acceleration', 'r15'), row('red', 'deceleration', 'r7')] });
  assert.equal(idsOn(await app.openWeek(MON), MON), 'g15 r15 r7');
  await goTo(app, TUE);
  assert.equal(idsOn(await app.openWeek(MON), MON), 'g15 r15 r7');
});

test('swapping away a low day moves only what the check-in left', async () => {
  const redAfterSwap = async level => {
    const app = await open();
    await app.checkIn(MON, level);
    const d = day(await app.openWeek(MON), MON), units = d.counts.red || d.counts.skill;
    await app.call('changeDay', MON, { swap: { originalColor: d.counts.red ? 'red' : 'skill', originalUnits: units,
      substituteColor: 'green', substituteUnits: units } });
    return (await app.openWeek(MON)).days.reduce((n, x) => n + x.counts.red, 0);
  };
  assert.equal(await redAfterSwap(FULL), 5);
  assert.equal(await redAfterSwap(LIGHTER), 1);
  assert.equal(await redAfterSwap(EASY), 0);
});

// ---------- a low day marked off ----------
const KINDS = ['red', 'orange', 'blue', 'skill'];
const total = (w, kind, except) => w.days.reduce((n, d) => n + (d.dateStr === except ? 0 : d.counts[kind]), 0);

test('marking a low day off moves only what the check-in left', async () => {
  const sprintsElsewhere = async level => {
    const app = await open();
    await app.checkIn(MON, level);
    await app.openWeek(MON);
    await app.markOff(MON);
    return total(await app.openWeek(MON), 'red', MON);
  };
  assert.equal(await sprintsElsewhere(FULL), 5);
  assert.equal(await sprintsElsewhere(LIGHTER), 1);
  assert.equal(await sprintsElsewhere(EASY), 0);
});

for(const tier of ['foundation', 'advanced']) for(const games of [[], [[TUE, 3], [SUN, 4]], [[TUE, 3], [THU, 3], [SAT, 3]]]){
  test('a low day marked off adds no cut work to the week: ' + tier + ', ' + games.length + ' games', async () => {
    await Promise.all(WEEK.flatMap(date => [LIGHTER, EASY].map(async level => {
      const app = await open({ tier, seasonPhase: 'offseason' });
      for(const [on, level] of games) await app.setGame(on, level);
      await goTo(app, date);
      await app.checkIn(date, level);
      const before = await app.openWeek(MON), d = day(before, date);
      await app.markOff(date);
      const after = await app.openWeek(MON);
      for(const kind of KINDS){
        if(d.planned[kind] <= d.counts[kind]) continue;
        const most = total(before, kind, date) + d.counts[kind];
        assert.ok(total(after, kind, date) <= most, [kind, date, level, total(after, kind, date), 'over', most].join(' '));
      }
    })));
  });
}

test('the only lift of an Easy day marked off still moves once, and a dropped one stays dropped', async () => {
  const app = await oneLift();
  await app.checkIn(DELOAD_WED, EASY);
  const moved = total(await app.openWeek(DELOAD), 'orange', DELOAD_WED);
  assert.ok(moved > 0, 'the lift moves');
  await app.markOff(DELOAD_WED);
  assert.equal(total(await app.openWeek(DELOAD), 'orange', DELOAD_WED), moved);

  const busy = await busyFriday();
  await busy.checkIn('2026-03-13', EASY);
  assert.deepEqual(liftDays(await busy.openWeek(NEXT_MON)), []);
  await busy.markOff('2026-03-13');
  assert.deepEqual(liftDays(await busy.openWeek(NEXT_MON)), []);
});

test('a low day marked off can be corrected, unmarked and saved again', async () => {
  const app = await open();
  const full = await app.openWeek(MON);
  await app.checkIn(MON, EASY);
  const easy = await app.openWeek(MON);
  await app.markOff(MON);
  const off = summarize(await app.openWeek(MON));
  // "Clear games" and the week presets save an off day again as off.
  await app.call('changeDay', MON, { level: 0 });
  assert.deepEqual(summarize(await app.openWeek(MON)), off, 'saved again');
  await goTo(app, TUE);
  app.call('resetDayCaches');
  assert.equal(total(await app.openWeek(MON), 'red'), 0, 'read back the next day');

  await app.checkIn(MON, FULL);
  assert.equal(total(await app.openWeek(MON), 'red'), 5, 'a raised check-in lets the sprints move');

  const again = await open();
  await again.checkIn(MON, EASY);
  await again.markOff(MON);
  await again.markOff(MON);
  assert.deepEqual(summarize(await again.openWeek(MON)), summarize(easy), 'unmarked');
  assert.equal(again.stored('daystatus2:' + MON).removed, undefined);
  await again.checkIn(MON, FULL);
  assert.deepEqual(summarize(await again.openWeek(MON)), summarize(full));
});

test('a low day that was started, then marked off, moves only what the check-in left', async () => {
  const app = await open();
  await app.tick(MON, r => r.catKey === 'warm_up');
  await app.checkIn(MON, EASY);
  await app.markOff(MON);
  assert.equal(total(await app.openWeek(MON), 'red', MON), 0);
});

test('a locked day marked off is planned around like any other day off, low or not', async () => {
  const liftsElsewhere = async (level, locked) => {
    const app = await open();
    await goTo(app, WED);
    const w = await app.openWeek(MON);
    if(locked) await app.call('lockDay', WED, day(w, WED), w.rowsByDate[WED]);
    await app.checkIn(WED, level);
    await app.markOff(WED);
    return total(await app.openWeek(MON), 'orange', WED);
  };
  for(const [level, left] of [[EASY, 3], [FULL, 7]]) assert.deepEqual([await liftsElsewhere(level, true), await liftsElsewhere(level, false)], [left, left], level);
});

test('speed a low check-in took out stays out when the week\'s target goes up afterwards', async () => {
  for(const [level, left] of [[EASY, 0], [LIGHTER, 1]]) for(const seasonPhase of ['offseason', 'preseason']){
    // Four missed sessions lower the target. One of them is then ticked after all.
    const missed = ['2026-02-24', '2026-02-25', '2026-02-27', '2026-02-28'];
    const app = await openApp({ now: MON + 'T09:00', seed: { settings2: { seasonPhase }, compliance: Object.fromEntries(missed.map(d => [d, { p: 5, d: 0, status: 'missed' }])) } });
    assert.equal(day(await app.openWeek(MON), MON).counts.red, 4);
    await app.checkIn(MON, level);
    await app.openWeek(MON);
    await app.markOff(MON);
    assert.equal(total(await app.openWeek(MON), 'red', MON), left, level);
    app.set('compliance', { ...app.get('compliance'), [missed[0]]: { p: 5, d: 5, status: 'complete' } });
    const w = await app.openWeek(MON);
    assert.equal(w.targets.redTarget, 5);
    assert.equal(total(w, 'red', MON), left, level + ' ' + seasonPhase);
  }
});

test('nor does conditioning or lifting, off-season or pre-season', async () => {
  const missed = n => Object.fromEntries(['2026-02-24', '2026-02-25', '2026-02-27', '2026-02-28'].slice(0, n).map(d => [d, { p: 5, d: 0, status: 'missed' }]));
  for(const seasonPhase of ['offseason', 'preseason']) for(const color of ['blue', 'orange']) for(const [before, after] of [[2, 0], [4, 0]]) for(const level of [EASY, LIGHTER]){
    const app = await openApp({ now: MON + 'T09:00', seed: { settings2: { seasonPhase }, compliance: missed(before) } });
    const date = (await app.openWeek(MON)).days.find(d => d.counts[color]).dateStr;
    await app.checkIn(date, level);
    const w = await app.openWeek(MON), allowed = total(w, color, date) + day(w, date).counts[color];
    if(day(w, date).counts[color] === day(w, date).planned[color]) continue;   // it only cut the sets
    await app.markOff(date);
    app.set('compliance', missed(after));
    assert.ok(total(await app.openWeek(MON), color, date) <= allowed, [seasonPhase, color, before, after, level].join(' '));
  }
});

// Before PR 25 a pre-season week asked for 6 Red and 7 Blue units, and took off what is saved here.
test('what a low check-in took out of a pre-season day is saved with the unit older versions ask for', async () => {
  for(const [color, asked] of [['red', 6], ['blue', 7]]){
    const app = await open({ seasonPhase: 'preseason' }), date = (await app.openWeek(MON)).days.find(d => d.counts[color]).dateStr;
    await app.checkIn(date, EASY);
    const w = await app.openWeek(MON), planned = day(w, date).planned[color];
    const elsewhere = w.days.reduce((n, d) => n + d.planned[color], 0) - planned;
    assert.equal(app.call('removedUnits', day(w, date))[color], asked - elsewhere);
    await app.markOff(date);
    assert.equal(total(await app.openWeek(MON), color, date), elsewhere, color);
  }
});

test('two low conditioning days marked off leave no conditioning, saved by this version or the one before', async () => {
  for(const older of [false, true]){
    const app = await open({ seasonPhase: 'preseason' }), dates = [];
    for(let n = 0; n < 2; n++){
      const date = (await app.openWeek(MON)).days.find(d => d.counts.blue).dateStr;
      await app.checkIn(date, EASY);
      await app.openWeek(MON);
      await app.markOff(date);
      dates.push(date);
    }
    // The first has the extra unit, and the second doesn't.
    assert.deepEqual(dates.map(date => app.stored('daystatus2:' + date).removed.blue), [4, 3]);
    if(older) for(const date of dates){ const { removed } = app.get('dateStatusCache')[date]; delete removed.asked; delete removed.over; }
    assert.equal(total(await app.openWeek(MON), 'blue'), 0, older ? 'older' : 'this version');
  }
});

test('ticking a day conditioning was swapped into doesn\'t take another conditioning day away', async () => {
  const app = await open();
  await app.checkIn(MON, LIGHTER);
  const d = day(await app.openWeek(MON), MON);
  await app.call('changeDay', MON, { swap: { originalColor: 'red', originalUnits: 1, substituteColor: 'blue', substituteUnits: 1 } });
  const days = w => w.days.map(d => d.counts.blue > 0), before = days(await app.openWeek(MON));
  assert.equal(before.filter(Boolean).length, 3);
  await app.tick(MON);
  assert.deepEqual(days(await app.openWeek(MON)), before);
});

// ---------- the day is marked off first, then checked in low ----------
test('a low check-in counts the same before or after the day is marked off', async () => {
  const low = [LIGHTER, EASY, { feel: 3, freshness: 1, soreWhere: 'legs' }];
  const setups = [[{ seasonPhase: 'offseason' }, {}], [{ seasonPhase: 'preseason', tier: 'advanced' }, {}], [{ seasonPhase: 'inseason' }, { [TUE]: 3, [SAT]: 4 }]];
  await Promise.all(setups.flatMap(([settings2, games]) => WEEK.flatMap(date => low.map(async answers => {
    const run = async offFirst => {
      const app = await open(settings2);
      for(const [d, level] of Object.entries(games)) await app.setGame(d, level);
      await goTo(app, date);
      await app.openWeek(MON);
      if(offFirst) await app.markOff(date);
      await app.checkIn(date, answers);
      if(!offFirst) await app.markOff(date);
      const w = await app.openWeek(MON), { repeats, speedPart } = app.stored('readiness:' + date);
      return [summarize(w), WEEK.map(d => idsOn(w, d)), app.stored('daystatus2:' + date).removed || null, repeats, speedPart];
    };
    assert.deepEqual(await run(true), await run(false), date + ' ' + JSON.stringify([settings2, answers]));
  }))));
});

test('what a low check-in took out stays out when the day becomes a practice, a game or a pickup', async () => {
  for(const settings2 of [{ seasonPhase: 'offseason' }, { seasonPhase: 'preseason' }, { seasonPhase: 'inseason' }, { seasonPhase: 'offseason', tier: 'advanced' }]){
    for(const date of [MON, TUE, WED, THU]) for(const answers of [LIGHTER, EASY]) for(const level of [2, 3, 4]){
      const app = await open(settings2);
      await goTo(app, date);
      await app.checkIn(date, answers);
      const before = await app.openWeek(MON);
      await app.tapLevel(date, level);
      const after = await app.openWeek(MON), about = JSON.stringify([settings2, date, answers, level]);
      // Only what the check-in left may move to another day.
      for(const c of ['red', 'orange', 'blue']) assert.ok(total(after, c, date) <= total(before, c, date) + day(before, date).counts[c], about + ' ' + c + ': ' + [total(before, c, date), day(before, date).counts[c], total(after, c, date)]);
      // Marked off as well, and then put right.
      await app.markOff(date);
      const off = await app.openWeek(MON);
      for(const c of ['red', 'orange', 'blue']) assert.ok(total(off, c, date) <= total(before, c, date) + day(before, date).counts[c], about + ' off ' + c);
      await app.tapLevel(date, 0);
      assert.deepEqual(summarize(await app.openWeek(MON)), summarize(before), about);
      assert.deepEqual(app.stored('daystatus2:' + date), { level: 0, off: false });
    }
  }
});

test('after a low check-in, the way a day was changed makes no difference', async () => {
  // [season, the week's games, the day, the taps, the direct way to the same place]
  const off = { off: true }, on = { off: false }, to = level => ({ level, off: false });
  const cases = [
    [WED, {}, [EASY, to(3), off, EASY], [EASY, off]],
    [WED, {}, [EASY, to(3), off, EASY, on], [EASY, to(3)]],
    [WED, {}, [EASY, to(3), FULL, off, EASY], [EASY, off]],
    [WED, {}, [EASY, to(3), FULL, EASY], [EASY, to(3)]],
    [WED, {}, [EASY, to(3), FULL], [FULL, to(3)]],
    [WED, {}, [LIGHTER, to(3), to(0), EASY, to(3)], [EASY, to(3)]],
    [WED, {}, [LIGHTER, to(3), EASY], [EASY, to(3)]],
    [MON, { [SAT]: 4 }, [EASY, to(1), to(3)], [EASY, to(3)]],
    [MON, { [SAT]: 4 }, [EASY, to(1), off], [EASY, off]],
    [WED, {}, [EASY, to(3), to(0), [THU, to(3)], to(3)], [EASY, [THU, to(3)], to(3)]],
    [TUE, {}, [EASY, to(3), to(0), [THU, off], to(3)], [EASY, [THU, off], to(3)]]
  ];
  for(const seasonPhase of ['offseason', 'inseason']) for(const [date, games, taps, direct] of cases){
    const run = async list => {
      const app = await open({ seasonPhase });
      for(const [d, level] of Object.entries(games)) await app.setGame(d, level);
      await goTo(app, date);
      for(const x of list){
        if(Array.isArray(x)) await app.call('changeDay', ...x);
        else if('level' in Object(x) || 'off' in Object(x)) await app.call('changeDay', date, x);
        else await app.checkIn(date, x);
        await app.openWeek(MON);
      }
      return summarize(await app.openWeek(MON));
    };
    assert.deepEqual(await run(taps), await run(direct), JSON.stringify([seasonPhase, date, taps]));
  }
});

test('a low check-in logged days later goes by the workout the day had', async () => {
  // Wednesday's lift moved to Thursday and was done there. Sunday's work was never Wednesday's.
  const app = await open();
  await goTo(app, WED);
  await app.markOff(WED);
  await goTo(app, THU);
  await app.tick(THU);
  await goTo(app, FRI);
  const colorsLeft = w => ['red', 'blue', 'skill'].map(c => total(w, c, WED));
  const before = colorsLeft(await app.openWeek(MON));
  await app.checkIn(WED, EASY);
  assert.deepEqual(colorsLeft(await app.openWeek(MON)), before);
  assert.deepEqual(Object.keys(app.stored('daystatus2:' + WED).removed).filter(k => k === 'red' || k === 'blue' || k === 'skill'), []);
  assert.ok(app.stored('daystatus2:' + WED).removed.orange >= 4);
  assert.deepEqual(app.get('planCache')[WED], null, 'the day is still off');
});

test('raising the check-in on a day off lets its work move, and a note changes nothing', async () => {
  const app = await open();
  await app.markOff(MON);
  const full = summarize(await app.openWeek(MON));
  await app.checkIn(MON, EASY);
  const easy = summarize(await app.openWeek(MON));
  assert.notDeepEqual(easy, full);
  await app.checkIn(MON, { ...app.get('readinessCache')[MON], note: 'headache' });
  assert.deepEqual(summarize(await app.openWeek(MON)), easy);
  await app.checkIn(MON, FULL);
  assert.deepEqual(summarize(await app.openWeek(MON)), full);
});

test('a finished day that was missed, then checked in low and marked off, owes nothing it couldn\'t have done', async () => {
  for(const offFirst of [false, true]){
    const app = await open();
    await goTo(app, TUE);
    await app.openWeek(MON);
    if(offFirst) await app.markOff(MON);
    await app.checkIn(MON, EASY);
    if(!offFirst) await app.markOff(MON);
    assert.equal(total(await app.openWeek(MON), 'red', MON), 0, offFirst ? 'off first' : 'check-in first');
    assert.equal(app.get('compliance')[MON].status, 'off');
  }
});

// ---------- scoring ----------
test('an Easy day with nothing ticked is not scored, and anything ticked counts', async () => {
  const scoreAfter = async (level, pick) => {
    const app = await open();
    await app.checkIn(MON, level);
    if(pick) await app.tick(MON, pick);
    await goTo(app, TUE);
    const { p, d, status } = app.get('compliance')[MON];
    return [p, d, status];
  };
  assert.deepEqual(await scoreAfter(EASY), [0, 0, 'none']);
  assert.deepEqual(await scoreAfter(EASY, r => r.ex.id === EASY_THROWING), [3, 1, 'partial']);
  assert.deepEqual(await scoreAfter(EASY, () => true), [3, 3, 'complete']);
  assert.deepEqual((await scoreAfter(LIGHTER))[2], 'missed');
});

test('a practice on an Easy day still counts as played', async () => {
  const app = await open();
  await app.setGame(MON, 3);
  await app.checkIn(MON, EASY);
  await goTo(app, TUE);
  assert.equal(app.get('compliance')[MON].status, 'played');
});
