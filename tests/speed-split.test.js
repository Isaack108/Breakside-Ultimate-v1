'use strict';
// Advanced's speed day as two shorter ones: which weeks have them, what each holds, and that work
// a low check-in takes out never comes back. The rules are change 17 in docs/research/change-plan.md.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-04-06', START = '2025-09-01';
const LIGHT = 1, PICKUP = 2, MEDIUM = 3, HIGH = 4;
const add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const [TUE, WED, THU, FRI, SAT, SUN] = [1, 2, 3, 4, 5, 6].map(n => add(MON, n));
const DAILY = { p:8, d:8, status:'complete', op:4, od:4, sp:2, sd:2, vp:2, vd:2, acc:true, land:true };
async function open({ tier = 'advanced', phase = 'offseason', games = [], change = {}, now = MON, seed = {}, ...settings } = {}){
  const compliance = {};
  for(let i = 1; i <= 56; i++) compliance[add(MON, -i)] = DAILY;
  const app = await openApp({ now: now + 'T09:00', seed: { compliance: { ...compliance, ...change }, progressionStart: add(MON, -56), ...seed,
    settings2: { tier, seasonPhase: phase, foundationStart: START, checklistDateKeyedSince: START, ...(tier === 'build' ? { buildSince: add(MON, -70) } : tier === 'advanced' ? { tierUnlockedAt: '2026-01-05' } : {}), ...settings } } });
  for(const [date, level] of games) await app.setGame(date, level);
  return app;
}
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
const reds = (w, date) => w.rowsByDate[date].filter(r => r.color === 'red');
const speedDays = w => w.days.filter(d => reds(w, d.dateStr).length).map(d => d.dateStr);
const parts = w => speedDays(w).map(date => w.days.find(d => d.dateStr === date).speedPart || 0);
const cats = (w, date) => reds(w, date).map(r => r.catKey);
const lead = r => r.ex.vol.match(/^\d+(-\d+)?(?=x)/)[0].split('-').map(Number);
const FIRST = ['acceleration', 'contrast_reactive', 'top_speed', 'deceleration'], SECOND = ['acceleration', 'top_speed', 'multidirectional_cod'];
const gap = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
// Drops a day's work as the buttons do.
const drop = async (app, date, how) => {
  const d = (await app.openWeek(MON)).days.find(x => x.dateStr === date), removed = app.call('removedUnits', d);
  if(how === 'off') await app.call('saveDateStatus', date, { level: 0, off: true, removed });
  else await app.call('setDaySubstitution', date, { originalColor: 'red', originalUnits: d.counts.red, substituteColor: 'skill', substituteUnits: 1, removed });
};
// Where the free week's two days fall.
const [ONE, TWO] = [MON, SAT];

// ---------- who and when ----------
test('Advanced has two short speed days off-season and in-season, and everyone else one', async () => {
  for(const phase of ['offseason', 'inseason', 'preseason']) for(const tier of ['advanced', 'build', 'foundation']){
    const w = await (await open({ tier, phase })).openWeek(MON);
    assert.deepEqual(parts(w), tier === 'advanced' && phase !== 'preseason' ? [1, 2] : [0], tier + ' ' + phase);
  }
});

test('the two share one speed day\'s work: the same exercises, and as many sprints', async () => {
  for(let week = 0; week < 3; week++){
    const monday = add(MON, 7 * week);
    const two = await (await open()).openWeek(monday), whole = await (await open({ games: [[add(monday, 2), PICKUP]] })).openWeek(monday);
    const [a, b] = speedDays(two), [one] = speedDays(whole);
    assert.deepEqual([parts(two), parts(whole)], [[1, 2], [0]]);
    assert.deepEqual([cats(two, a), cats(two, b)], [FIRST, SECOND]);
    assert.deepEqual([...new Set([...reds(two, a), ...reds(two, b)].map(r => r.ex.id))].sort(), reds(whole, one).map(r => r.ex.id).sort());
    for(const cat of ['acceleration', 'top_speed']){
      const [x, y, all] = [reds(two, a), reds(two, b), reds(whole, one)].map(list => lead(list.find(r => r.catKey === cat)));
      assert.deepEqual(x.map((n, i) => n + y[i]), all, cat);
    }
    assert.ok(reds(two, a)[0].orderNote.includes('split in two'));
    assert.ok(!(reds(whole, one)[0].orderNote || '').includes('split in two'));
  }
});

test('they are 48 hours apart, never on or after a lift, next to a hard day or on Sunday, and cost nothing else', async () => {
  let split = 0;
  for(const phase of ['offseason', 'inseason']) for(const level of [0, PICKUP, MEDIUM]) for(let day = 0; day < (level ? 7 : 1); day++){
    const label = [phase, level, day].join(' ');
    const w = await (await open({ phase, games: level ? [[add(MON, day), level]] : [] })).openWeek(MON);
    assert.ok(speedDays(w).length >= 1, label);
    if(speedDays(w).length < 2) continue;
    split++;
    const [a, b] = speedDays(w);
    assert.ok(gap(a, b) >= 2, label);
    for(const date of [a, b]){
      const i = w.days.findIndex(d => d.dateStr === date), before = w.days[i - 1], after = w.days[i + 1];
      assert.ok(i < 6 && !w.days[i].counts.orange && !(before && before.counts.orange) && !w.days[i].status.level, label);
      assert.ok(![before, after].some(d => d && d.status.level >= MEDIUM), label);
    }
    assert.ok(!w.days[6].counts.orange, label);
    assert.equal(w.days.filter(d => d.counts.orange).length, 2, label);
    assert.deepEqual(w.unplaced, { orange: 0, red: 0, blue: 0, skill: 0 }, label);
  }
  assert.ok(split >= 8, 'the rule comes up: ' + split);
});

test('a second hard day, a third day of playing, a tournament, a limit on sprints or a long break means one', async () => {
  const single = async (app, label) => assert.ok(!parts(await app.openWeek(MON)).some(p => p), label);
  await single(await open({ games: [[TUE, MEDIUM], [SUN, MEDIUM]] }), 'two hard days');
  await single(await open({ games: [[MON, LIGHT], [WED, LIGHT], [FRI, LIGHT]] }), 'three days of playing');
  const event = await open();
  await event.addEvent({ start: add(MON, 9), end: add(MON, 10) });
  await single(event, 'tournament');
  for(const areas of [{ speed: 'skip' }, { speed: 'easy' }]){
    const app = await open();
    await app.setLimits({ areas });
    await single(app, JSON.stringify(areas));
  }
  const quiet = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [add(MON, -1 - i), { p: 8, d: 0, status: 'missed' }]));
  await single(await open({ change: quiet }), 'no sprints lately');
  await single(await open({ deloadWeeks: { noted: MON, weeks: [MON] } }), 'deload');
});

// ---------- through the week ----------
test('the plan holds from day to day, whether or not the first day is done', async () => {
  // Each has a day off or a pickup that once moved a lift after the second day.
  for(const [phase, off, games, done] of [['offseason', null, [], true], ['inseason', null, [], false], ['offseason', THU, [], true], ['offseason', TUE, [], true], ['inseason', TUE, [], true], ['inseason', TUE, [[SAT, PICKUP]], true]]){
    const app = await open({ phase, games }), plan = w => w.days.map(d => [d.counts.red, d.counts.orange, d.speedPart || 0, !!d.isRest]);
    if(off) await app.markOff(off);
    const start = await app.openWeek(MON);
    assert.deepEqual(parts(start), [1, 2]);
    for(const date of [MON, TUE, WED, THU, FRI, SAT, SUN]){
      await goTo(app, date);
      assert.deepEqual(plan(await app.openWeek(MON)), plan(start), [phase, off, date].join(' '));
      if(date !== off && (done || date !== ONE)) await app.tick(date);
    }
  }
});

test('a hard day added after the first half takes the second away when the week no longer allows two', async () => {
  const app = await open({ games: [[TUE, LIGHT]] });
  const [a, b] = speedDays(await app.openWeek(MON));
  await app.liveThrough(MON, a, () => true);
  await goTo(app, add(a, 1));
  await app.setGame(add(b, 1), HIGH);
  const w = await app.openWeek(MON);
  assert.ok(!speedDays(w).includes(b), 'not the day before a game');
  assert.ok(speedDays(w).every(date => date === a || gap(a, date) >= 2));
  assert.equal(w.unplaced.red, 0, 'not called trimmed');
});

test('a second hard practice added midweek leaves only the half that was done', async () => {
  const app = await open();
  await app.liveThrough(MON, MON, () => true);
  await goTo(app, TUE);
  await app.setGame(THU, MEDIUM);
  await app.setGame(SUN, MEDIUM);
  assert.deepEqual(speedDays(await app.openWeek(MON)), [MON]);
});

test('a half marked off or swapped without a low check-in finds another day', async () => {
  for(const how of ['off', 'swap']){
    // Nothing done yet: the whole week's work is planned on the days left.
    const app = await open();
    await drop(app, ONE, how);
    const w = await app.openWeek(MON), had = parts(w);
    assert.ok(!speedDays(w).includes(ONE), how);
    assert.ok(had.join() === '1,2' || had.join() === '0', how + ' ' + had);
    // First half done: only the second is planned again.
    const later = await open(), [a, b] = speedDays(await later.openWeek(MON));
    await later.tick(a);
    await goTo(later, TUE);
    await drop(later, b, how);
    const after = await later.openWeek(MON), days = speedDays(after);
    // The day off moves the lifts too. A swap leaves no day clear of them, so the second half goes.
    assert.deepEqual(parts(after), how === 'off' ? [1, 2] : [1], how);
    assert.ok(!days.includes(b) && days.slice(1).every(date => gap(a, date) >= 2), how);
  }
});

test('the first day is never the day after last week\'s Sunday lift', async () => {
  const app = await open({ now: add(MON, -7), games: [[add(MON, -5), MEDIUM], [add(MON, -3), MEDIUM]] });
  await app.liveThrough(add(MON, -7), add(MON, -1), () => true);
  await goTo(app, MON);
  assert.ok(app.stored('plan:' + add(MON, -1)).counts.orange > 0, 'there was a lift');
  assert.notEqual((await app.openWeek(MON)).days[0].speedPart || 0, 1);
});

test('once the first half is done, the second goes rather than cost conditioning or disc work', async () => {
  for(const level of [LIGHT, PICKUP, MEDIUM]) for(const date of [TUE, WED, THU, FRI, SAT, SUN]){
    const app = await open();
    await app.tick(MON);
    await goTo(app, TUE);
    await app.setGame(date, level);
    const w = await app.openWeek(MON);
    assert.deepEqual(w.unplaced, { orange: 0, red: 0, blue: 0, skill: 0 }, level + ' ' + date);
    assert.ok(!w.days.some(d => d.speedPart && d.counts.blue), level + ' ' + date);
  }
});

test('an old low check-in that was corrected has no say in a later one', async () => {
  const app = await open();
  await app.checkIn(MON, 'lighter');
  await app.checkIn(MON, { feel: 5, freshness: 5 });
  await app.setGame(TUE, MEDIUM);
  const before = await app.openWeek(MON);
  assert.deepEqual(parts(before), [0], 'one speed day, moved away from the practice');
  await app.checkIn(MON, 'lighter');
  const w = await app.openWeek(MON);
  assert.deepEqual(speedDays(w).map(date => cats(w, date)), speedDays(before).map(date => cats(before, date)));
});

// ---------- low check-ins ----------
const sprintsFrom = (w, date) => w.days.filter(d => d.dateStr >= date).flatMap(d => reds(w, d.dateStr)).filter(r => r.catKey !== 'acceleration');
test('a low check-in on the first half leaves the second as it was, whatever happens next', async () => {
  for(const answers of ['lighter', 'easy', 'spot']) for(const then of ['nothing', 'off', 'swap', 'game', 'dayoff', 'again']){
    const label = answers + ' then ' + then, app = await open();
    await app.checkIn(ONE, answers);
    const low = await app.openWeek(MON);
    assert.ok(reds(low, ONE).every(r => r.catKey === 'acceleration'), label);
    if(then === 'off' || then === 'swap') await drop(app, ONE, then);
    if(then === 'game') await app.setGame(TUE, MEDIUM);
    if(then === 'dayoff') await app.markOff(WED);
    if(then === 'again') await app.checkIn(ONE, 'easy');
    const again = await openApp({ now: ONE + 'T10:00', storage: app.storage });
    for(const w of [await app.openWeek(MON), await again.openWeek(MON)]){
      const later = speedDays(w).filter(date => date > ONE);
      assert.ok(later.length <= 1, label);
      later.forEach(date => {
        assert.equal(w.days.find(d => d.dateStr === date).speedPart, 2, label);
        // After a sore spot, accelerations have to go well before anything faster.
        assert.deepEqual(cats(w, date), answers === 'spot' && then !== 'again' ? ['acceleration'] : SECOND, label);
      });
      if(['nothing', 'off', 'swap', 'again'].includes(then)) assert.equal(later.length, 1, label);
    }
  }
});

test('a low check-in on the second half isn\'t owed either', async () => {
  for(const answers of ['lighter', 'easy', 'spot']) for(const then of ['off', 'swap', 'dayoff']){
    const app = await open({ games: [[MON, LIGHT]] }), [a, b] = speedDays(await app.openWeek(MON));
    await app.liveThrough(MON, add(b, -1), () => true);
    await goTo(app, b);
    await app.checkIn(b, answers);
    if(then === 'dayoff') await app.markOff(add(b, 1));
    else await drop(app, b, then);
    const w = await app.openWeek(MON);
    assert.equal(sprintsFrom(w, b).length, 0, answers + ' ' + then);
    assert.ok(speedDays(w).every(date => date === a || date === b), answers + ' ' + then);
  }
});

test('a whole speed day cut short by a low check-in doesn\'t come back when another day changes, in any stage', async () => {
  for(const tier of ['foundation', 'build', 'advanced']) for(const answers of ['lighter', 'easy', 'spot']){
    const app = await open({ tier, phase: 'preseason' }), [day] = speedDays(await app.openWeek(MON));
    assert.equal(day, MON);
    await app.checkIn(MON, answers);
    await app.setGame(TUE, MEDIUM);
    assert.deepEqual(speedDays(await app.openWeek(MON)).filter(date => date > MON), [], tier + ' ' + answers);
    // Taking the practice off again, or better answers, puts the plan back.
    await app.checkIn(MON, { feel: 5, freshness: 5 });
    assert.equal(speedDays(await app.openWeek(MON)).length, 1);
  }
});

test('correcting a low check-in gives both halves back', async () => {
  for(const answers of ['lighter', 'easy', 'spot']){
    const app = await open(), before = await app.openWeek(MON);
    await app.checkIn(ONE, answers);
    await app.checkIn(ONE, { feel: 5, freshness: 5 });
    const w = await app.openWeek(MON);
    assert.deepEqual(speedDays(w).map(date => cats(w, date)), speedDays(before).map(date => cats(before, date)), answers);
  }
});

test('a sore spot on a day without speed leaves the later half accelerations only', async () => {
  const app = await open();
  await app.liveThrough(MON, TUE, () => true);
  await goTo(app, WED);
  await app.checkIn(WED, 'spot');
  const w = await app.openWeek(MON);
  assert.deepEqual(speedDays(w), [ONE, TWO]);
  assert.deepEqual(cats(w, TWO), ['acceleration']);
  // The same on a day already locked, except for what is ticked.
  const locked = await open();
  await locked.liveThrough(MON, TUE, () => true);
  const week = await locked.openWeek(MON);
  await locked.call('lockDay', TWO, week.days.find(d => d.dateStr === TWO), week.rowsByDate[TWO]);
  await goTo(locked, WED);
  assert.deepEqual(cats(await locked.openWeek(MON), TWO), SECOND);
  await locked.checkIn(WED, 'spot');
  assert.deepEqual(cats(await locked.openWeek(MON), TWO), ['acceleration']);
});

test('two lost halves count as one lost speed day', async () => {
  const app = await open(), lost = (n, half) => app.call('speedDaysLost', n, { red: 2, trimmed: true, plan: null, half });
  assert.equal(lost(lost(0, 1), 2), 1);
  assert.equal(lost(0, 0), 1);
});

// ---------- saved days ----------
test('a finished half keeps its exercises and its sprints', async () => {
  const app = await open();
  const before = (await app.openWeek(MON)).rowsByDate[ONE].map(r => r.ex.id + ' ' + r.ex.vol);
  await app.liveThrough(MON, TUE, () => true);
  assert.equal(app.stored('plan:' + ONE).speedPart, 1);
  await app.call('setSeasonPhase', 'preseason');
  const later = await openApp({ now: add(MON, 9) + 'T09:00', storage: app.storage });
  assert.deepEqual((await later.openWeek(MON)).rowsByDate[ONE].filter(r => r.color === 'red').map(r => r.ex.id + ' ' + r.ex.vol), before.filter(x => /^r/.test(x)));
});
