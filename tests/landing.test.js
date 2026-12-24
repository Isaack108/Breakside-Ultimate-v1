'use strict';
// Foundation's landing block, and the reactive jumps it replaced.
// The rules are change 2 in docs/research/change-plan.md.

const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { openApp, idsOn } = require('./load-app.js');

const MON = '2026-03-02', TUE = '2026-03-03', SUN = '2026-03-08', NEXT_MON = '2026-03-09';
const SNAP = 'g17', STICK = 'g18', HOP = 'g19', SKATER = 'g20', POGO = 'g21', BOX = 'g22';
const DRILLS = [SNAP, STICK, HOP, SKATER, POGO, BOX];
const REACTIVE = ['r3', 'r4', 'r5'];

const landingOn = (week, date) => week.rowsByDate[date].filter(r => r.catKey === 'landing');
const landingDays = week => week.days.filter(d => landingOn(week, d.dateStr).length);
const drillsOn = (week, date) => landingOn(week, date).map(r => r.ex.id);
// Foot contacts in a prescription: "2x3/side, 60s rest" is 12, "2x5, 60s rest" is 10.
function contacts(vol){
  const m = String(vol).match(/^(\d+)x(\d+)(\/side)?/);
  assert.ok(m, 'cannot count the landings in "' + vol + '"');
  return m[1] * m[2] * (m[3] ? 2 : 1);
}
const contactsOn = (week, date) => landingOn(week, date).reduce((n, r) => n + contacts(r.ex.vol), 0);

// The app on Monday 2 March 2026 with `n` finished weeks of training behind it.
// `skipped` weeks, in between, had under 80% done.
async function trainedFor(n, { skipped = 0, seed } = {}){
  const app = await openApp({ now: MON + 'T09:00', seed });
  app.set('settings.foundationStart', '2025-11-03');
  app.set('settings.checklistDateKeyedSince', '2025-11-03');
  app.set('compliance', Object.fromEntries(Array.from({ length: n + skipped }, (_, i) =>
    [app.call('addDays', MON, -7 * (i + 1)), i < n ? { p: 10, d: 8, status: 'complete', op: 5, od: 5 } : { p: 10, d: 7, status: 'partial', op: 5, od: 5 }])));
  return app;
}

// 256 schedules in each season phase, spread over four weeks and three amounts of training.
const plans = [];
before(async () => {
  const levels = [0, 2, 3, 5];
  for(const phase of ['offseason', 'preseason', 'inseason']){
    for(const [t, trained] of [0, 2, 4].entries()){
      const app = await trainedFor(trained, { seed: { settings2: { seasonPhase: phase } } });
      for(let n = t; n < 256; n += 3){
        const monday = app.call('addDays', MON, 7 * (n % 4));
        const schedule = [1, 3, 5, 6].map((day, i) => [day, levels[Math.floor(n / 4 ** i) % 4]]);
        for(const [day, level] of schedule) await app.setGame(app.call('addDays', monday, day), level);
        const week = await app.openWeek(monday);
        plans.push({ about: phase + ', ' + trained + ' weeks trained, ' + monday + ', Tue/Thu/Sat/Sun ' + schedule.map(s => s[1]).join('/'), trained, week });
        for(const [day] of schedule) await app.setGame(app.call('addDays', monday, day), 0);
      }
    }
  }
});

// ---------- what Foundation no longer has ----------
test('no Foundation plan has a reactive jump, or any other Advanced exercise', async () => {
  const app = await trainedFor(0);
  const advanced = Object.values(app.get('EXERCISES')).flat().flatMap(c => c.list.filter(ex => c.tier || ex.tier).map(ex => ex.id));
  for(const id of [...REACTIVE, 'r6', 'r8']) assert.ok(advanced.includes(id), id + ' is Advanced');
  assert.equal(plans.length, 768);
  for(const { about, week } of plans){
    const bad = week.days.flatMap(d => week.rowsByDate[d.dateStr]).map(r => r.ex.id).filter(id => advanced.includes(id));
    assert.deepEqual(bad, [], about);
  }
});

test('no swap menu offers a reactive jump in Foundation', async () => {
  const app = await trainedFor(0);
  const w = await app.openWeek(MON);
  const offered = w.days.flatMap(d => Array.from(app.call('exerciseRowsHtml', d, w.rowsByDate[d.dateStr]).matchAll(/<option value="(\w+)"/g), m => m[1]));
  assert.ok(offered.includes('r16'), 'the menus were read');
  assert.deepEqual(offered.filter(id => [...REACTIVE, 'r6', 'r8'].includes(id)), []);
});

test('the reactive jumps can all still appear in Advanced, whose landing block is a two-foot and a one-leg drill', async () => {
  const app = await openApp({ now: MON + 'T09:00', seed: { settings2: { tier: 'advanced' } } });
  const seen = new Set();
  for(let i = 0; i < 30; i++){
    const w = await app.openWeek(app.call('addDays', MON, 7 * i));
    w.days.forEach(d => idsOn(w, d.dateStr).split(' ').forEach(id => seen.add(id)));
  }
  assert.deepEqual(REACTIVE.filter(id => !seen.has(id)), []);
  assert.deepEqual(DRILLS.filter(id => seen.has(id)), ['g18', 'g19', 'g20']);
});

// ---------- which days ----------
test('landing days are never back to back, on a rest or tournament day, or more often than the weeks trained allow', () => {
  assert.ok(plans.filter(p => landingDays(p.week).length).length > 500, 'most weeks have landings');
  for(const { about, trained, week } of plans){
    const days = landingDays(week);
    assert.ok(days.length <= (trained < 4 ? 2 : 3), about + ': ' + days.length + ' landing days');
    days.forEach((d, i) => {
      if(i) assert.ok(d.idx - days[i - 1].idx >= 2, about + ': landings on ' + days[i - 1].day + ' and ' + d.day);
      assert.ok(d.status.source === 'manual' && !d.isRest && !d.status.isOff, about + ': landings on ' + d.day);
      if(d.counts.red) return;
      // Extra days stay off the ends of the week, so they can't meet the next week's.
      assert.ok(d.idx >= 1 && d.idx <= 5 && (d.cls === 'open' || d.session === 'practice'), about + ': extra landings on ' + d.day);
      if(d.cls === 'open') assert.ok(d.counts.blue + d.counts.skill > 0, about + ': landings on a gym day, ' + d.day);
    });
  }
});

test('every speed day has the block, however short the session', () => {
  let squeezed = 0;
  for(const { about, week } of plans){
    for(const d of week.days.filter(x => x.counts.red)){
      assert.equal(landingOn(week, d.dateStr).length, 4, about + ': ' + d.day);
      if(d.counts.red <= 2) squeezed++;
    }
  }
  assert.ok(squeezed > 20, 'the schedules include squeezed speed days');
});

test('an empty week: two landing days at first, three after four trained weeks', async () => {
  const days = async n => { const w = await (await trainedFor(n)).openWeek(MON); return landingDays(w).map(d => d.day); };
  assert.deepEqual(await days(0), ['Monday', 'Thursday']);
  assert.deepEqual(await days(3), ['Monday', 'Thursday']);
  assert.deepEqual(await days(4), ['Monday', 'Thursday', 'Saturday']);
});

test('a tournament week keeps landings out of the taper, the event and the recovery days', async () => {
  const app = await trainedFor(4);
  await app.addEvent({ start: '2026-03-07', end: SUN });
  for(const m of [MON, NEXT_MON]){
    const w = await app.openWeek(m);
    assert.ok(landingDays(w).length > 0, m + ' has landings');
    landingDays(w).forEach(d => assert.equal(d.status.source, 'manual', d.dateStr));
  }
});

test('a Monday speed day after Sunday landings leaves them out', async () => {
  // Practices all week push the speed day to Sunday; the next week's falls on Monday.
  const app = await trainedFor(0);
  await app.markOff(MON);
  for(let i = 1; i < 5; i++) await app.setGame(app.call('addDays', MON, i), 3);
  await app.setGame('2026-03-07', 1);
  const w = await app.openWeek(MON);
  assert.ok(w.days[6].counts.red > 0 && landingOn(w, SUN).length === 4, 'Sunday is the speed day');
  app.setClock(SUN + 'T09:00');
  await app.noticeNewDay();
  await app.tick(SUN);
  const next = await app.openWeek(NEXT_MON);
  assert.ok(next.days[0].counts.red > 0, 'Monday is the next speed day');
  assert.deepEqual(drillsOn(next, NEXT_MON), []);
  assert.ok(landingDays(next).length > 0, 'later days still have landings');
  // Opening the app fresh on Monday must know it too.
  const reopened = await openApp({ now: NEXT_MON + 'T09:00', storage: app.storage });
  assert.deepEqual(drillsOn(await reopened.openWeek(NEXT_MON), NEXT_MON), []);
});

// ---------- how much ----------
test('foot contacts follow the weeks trained', async () => {
  const byDay = async (n, opts) => {
    const w = await (await trainedFor(n, opts)).openWeek(MON);
    return landingDays(w).map(d => contactsOn(w, d.dateStr));
  };
  assert.deepEqual(await byDay(0), [28, 28]);
  assert.deepEqual(await byDay(1), [28, 28]);
  assert.deepEqual(await byDay(2), [40, 25]);
  assert.deepEqual(await byDay(3), [40, 25]);
  assert.deepEqual(await byDay(4), [50, 25, 25]);
  assert.deepEqual(await byDay(9), [50, 25, 25]);
  assert.deepEqual(await byDay(1, { skipped: 5 }), [28, 28], 'weeks under 80% do not count');
});

test('the dose holds all week, and a finished day keeps its drills and dose', async () => {
  const app = await openApp({ now: MON + 'T09:00' });
  const shown = async () => landingOn(await app.openWeek(MON), MON).map(r => r.ex.id + ' ' + r.ex.vol);
  const first = await shown();
  assert.equal(first.length, 4);
  await app.liveThrough(MON, '2026-03-16', () => true);
  assert.deepEqual(await shown(), first);
  const third = await app.openWeek('2026-03-16');
  assert.equal(contactsOn(third, '2026-03-16'), 40, 'two weeks trained');
});

test('the block comes after the warm-up and before the sprints', async () => {
  const w = await (await trainedFor(0)).openWeek(MON);
  const rows = w.rowsByDate[MON];
  assert.deepEqual(rows.slice(0, 6).map(r => r.catKey), ['warm_up', 'landing', 'landing', 'landing', 'landing', 'acceleration']);
  assert.equal(new Set(rows.map(r => r.slotKey)).size, rows.length, 'every row has its own tick');
});

test('a day looks the same after the first tick', async () => {
  const app = await trainedFor(0);
  const shown = async () => landingOn(await app.openWeek(MON), MON).map(r => [r.ex.id, r.ex.vol, r.orderNote]);
  const before = await shown();
  assert.match(before[0][2], /after the warm-up/);
  await app.tick(MON, r => r.ex.id === SNAP);
  assert.deepEqual(await shown(), before);
});

// ---------- sideways landings ----------
test('every week with two landing days has both the forward hop and the skater hop', () => {
  let weeks = 0;
  for(const { about, week } of plans){
    const days = landingDays(week);
    days.forEach(d => assert.equal(drillsOn(week, d.dateStr).filter(id => id === HOP || id === SKATER).length, 1, about + ': one of the pair on ' + d.day));
    if(days.length < 2) continue;
    weeks++;
    const all = days.flatMap(d => drillsOn(week, d.dateStr));
    assert.ok(all.includes(HOP) && all.includes(SKATER), about + ': ' + all.join(' '));
  }
  assert.ok(weeks > 200, 'plenty of weeks had two');
});

test('with one landing day a week, the skater hop comes every second week, across clock changes too', async () => {
  for(const [tz, from] of [['America/New_York', MON], ['Pacific/Auckland', '2026-09-14'], ['Pacific/Auckland', '2026-03-23']]){
    const app = await openApp({ now: from + 'T09:00', tz });
    const got = [];
    for(let i = 0; i < 6; i++){
      const m = app.call('addDays', from, 7 * i);
      await app.markOff(app.call('addDays', m, 1));                              // only Monday has landings
      for(let d = 2; d < 7; d++) await app.setGame(app.call('addDays', m, d), 1);   // pickups never have landings
      const w = await app.openWeek(m);
      assert.equal(landingDays(w).length, 1);
      got.push(drillsOn(w, m).find(id => id === HOP || id === SKATER));
    }
    got.forEach((id, i) => { if(i) assert.notEqual(id, got[i - 1], tz + ': ' + got.join(' ')); });
  }
});

test('swapping the forward hop and the skater hop never changes the contact total', async () => {
  for(const n of [0, 2, 4]){
    const app = await trainedFor(n);
    const w = await app.openWeek(MON);
    assert.ok(landingDays(w).length >= 2);
    for(const d of landingDays(w)){
      const row = landingOn(w, d.dateStr).find(r => r.ex.id === HOP || r.ex.id === SKATER);
      const other = row.ex.id === HOP ? SKATER : HOP;
      await app.call('loadDayOverrides', d.dateStr);
      app.set("overridesCache['" + d.dateStr + "']", { [row.slotKey]: other });
      const swapped = await app.openWeek(MON);
      assert.ok(drillsOn(swapped, d.dateStr).includes(other));
      assert.equal(contactsOn(swapped, d.dateStr), contactsOn(w, d.dateStr), n + ' weeks, ' + d.day);
    }
  }
});

test('the skater hop is short and sideways, and held', async () => {
  const app = await trainedFor(0);
  const how = app.get('HOW_TO')[SKATER].join(' ');
  assert.match(how, /sideways/i);
  assert.match(how, /short/i);
  assert.match(how, /hold/i);
});

test('a swap menu offers only drills for the same slot, so a block never doubles up', async () => {
  const app = await trainedFor(0);
  const w = await app.openWeek(MON);
  const menus = landingOn(w, MON).map(r =>
    [r.ex.id, Array.from(app.call('exerciseRowsHtml', w.days[0], [r]).matchAll(/<option value="(\w+)"/g), m => m[1])]);
  assert.equal(menus.length, 4);
  for(const [id, offered] of menus) assert.deepEqual(offered, [[SNAP], [STICK], [HOP, SKATER], [POGO, BOX]].find(s => s.includes(id)));
});

// ---------- injury limits and low check-ins ----------
test('Skip removes the block; Easier removes the one-leg drills and trims the rest', async () => {
  const app = await trainedFor(2);
  await app.setLimits({ areas: { jumping: 'skip' } });
  assert.equal(landingDays(await app.openWeek(MON)).length, 0);
  await app.setLimits({ areas: { jumping: 'easy' } });
  const w = await app.openWeek(MON);
  assert.deepEqual(landingDays(w).length, 2);
  for(const d of landingDays(w)){
    const ids = drillsOn(w, d.dateStr);
    assert.deepEqual([ids[0], ids[1], ids.length], [SNAP, STICK, 3]);
    assert.ok(ids[2] === POGO || ids[2] === BOX);
  }
});

test('when one of the one-leg pair is ruled out, the other takes its place, even mid-workout', async () => {
  const pair = (w, d) => drillsOn(w, d).filter(id => id === HOP || id === SKATER);
  const cases = [[HOP, { skipEx: [HOP] }, SKATER], [SKATER, { skipEx: [SKATER] }, HOP], [SKATER, { areas: { cutting: 'skip' } }, HOP]];
  for(const started of [false, true]) for(const [out, limit, instead] of cases){
    const app = await trainedFor(4);
    if(started){
      // Freeze every landing day of the week, whichever of the pair it holds.
      const w = await app.openWeek(MON);
      for(const d of landingDays(w)) await app.tick(d.dateStr, r => r.ex.id === SNAP);
    }
    await app.setLimits(limit);
    const w = await app.openWeek(MON);
    assert.ok(landingDays(w).length >= 2, 'landing days left');
    for(const d of landingDays(w)) assert.deepEqual([d.day, pair(w, d.dateStr)], [d.day, [instead]], out + ' ruled out, started: ' + started);
  }
});

test('a one-leg drill you swapped in and then ruled out goes back to the planned one', async () => {
  for(const started of [false, true]){
    const app = await trainedFor(0);
    const row = landingOn(await app.openWeek(MON), MON)[2], other = row.ex.id === HOP ? SKATER : HOP;
    await app.call('loadDayOverrides', MON);
    app.set("overridesCache['" + MON + "']", { [row.slotKey]: other });
    if(started) await app.tick(MON, r => r.ex.id === SNAP);
    await app.setLimits({ skipEx: [other] });
    assert.equal(drillsOn(await app.openWeek(MON), MON)[2], row.ex.id, 'started: ' + started);
  }
});

test('a low check-in trims landing sets with the rest of the day', async () => {
  const app = await trainedFor(4);
  await app.checkIn(MON, 'lighter');
  const w = await app.openWeek(MON);
  assert.equal(landingOn(w, MON).length, 4, 'landing stays when the day is cut');
  assert.match(app.call('exerciseRowsHtml', w.days[0], landingOn(w, MON)), /2x4[^·]*trimmed from 3x4/);
});

test('landing days still open with a warm-up when a low check-in cuts the rest', async () => {
  const app = await trainedFor(4);
  const w = await app.openWeek(MON);
  assert.equal(landingDays(w).length, 3);
  for(const d of landingDays(w)){
    await app.checkIn(d.dateStr, 'lighter');
    const rows = (await app.openWeek(MON)).rowsByDate[d.dateStr];
    assert.ok(rows.some(r => r.catKey === 'landing'), d.day);
    assert.equal(rows[0].ex.id, 'g15', d.day);
  }
});

test('every drill has a how-to, a time estimate and a limit tag', async () => {
  const app = await trainedFor(0);
  for(const id of DRILLS){
    assert.ok(app.get('HOW_TO')[id].length >= 3, id);
    assert.ok(app.get('EST_MIN')[id] > 0, id);
    assert.ok(app.get('LIMIT_TAGS')[id].jumping >= 1, id);
  }
  assert.ok(app.get('LIMIT_TAGS')[SKATER].cutting, 'sideways work counts as cutting');
});
