'use strict';
// Foundation's relaxed flying 10s: when they start, how they grow, and everything that keeps
// them away. The rules are in docs/training-principles.md ("Placing the week", Speed).

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const FLYING = 'r24', MEDIUM = 3, HIGH = 4;
const MON = '2026-04-06';
const add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
const flying = (w, date) => w.rowsByDate[date].find(r => r.ex.id === FLYING);
const accel = (w, date) => w.rowsByDate[date].find(r => r.catKey === 'acceleration');
const flyingDays = w => w.days.filter(d => flying(w, d.dateStr)).map(d => d.dateStr);
const speedDay = w => (w.days.find(d => accel(w, d.dateStr)) || {}).dateStr;
const reps = (w, date) => { const r = date && flying(w, date); return r ? Number(r.ex.vol.split('x')[0]) : 0; };

// A Monday with this many trained weeks behind it, all of them scored days. `runs` are the
// acceleration sessions, in days before that Monday; by default one a week, on Mondays.
async function trained({ weeks = 5, runs, settings = {}, storage } = {}){
  const app = await openApp({ now: MON + 'T09:00', seed: { settings2: settings }, storage });
  app.set('settings.foundationStart', '2025-11-03');
  app.set('settings.checklistDateKeyedSince', '2025-11-03');
  const sessions = runs || Array.from({ length: weeks }, (_, i) => 7 * (i + 1)), days = {};
  for(let i = 1; i <= 7 * weeks; i++) days[add(MON, -i)] = { p: 4, d: 4, status: 'complete', op: 1, od: 1, sp: 1, sd: 1, vp: 2, vd: 2 };
  sessions.forEach(n => { days[add(MON, -n)] = { p: 4, d: 4, status: 'complete', op: 1, od: 1, sp: 1, sd: 1, vp: 2, vd: 2, acc: true }; });
  app.set('compliance', days);
  await app.call('saveCompliance');
  return app;
}
const note = async app => { const w = await app.openWeek(MON); return accel(w, speedDay(w)).orderNote; };

// ---------- when they start ----------
test('flying 10s need four trained weeks and four acceleration sessions', async () => {
  for(const [weeks, runs, want] of [[3, [1, 7, 8, 14, 21], 0], [4, [7, 14, 21], 0], [4, [7, 14, 21, 28], 1], [6, [7, 14], 0], [6, [7, 14, 21, 28], 1]]){
    const app = await trained({ weeks, runs }), w = await app.openWeek(MON);
    assert.equal(flyingDays(w).length, want, weeks + ' weeks, sessions ' + runs);
    if(!want) assert.match(await note(app), /Relaxed flying sprints come after 4 trained weeks and 4 acceleration sessions/);
    else assert.doesNotMatch(await note(app), /Accelerations only/);
  }
});

test('they come right after the accelerations, with the dose and rest on the card', async () => {
  const app = await trained(), w = await app.openWeek(MON), date = speedDay(w);
  const red = w.rowsByDate[date].filter(r => r.color === 'red');
  assert.deepEqual(red.map(r => [r.catKey, r.orderIndex]), [['acceleration', 1], ['top_speed', 2], ['deceleration', 3], ['multidirectional_cod', 4]]);
  assert.equal(red[1].ex.vol, '2x10m fly, 4 min rest');
  assert.equal(red[1].advanced, false);
  assert.equal(app.call('restSecondsFor', red[1].ex, 'red'), 240);
  const how = app.get('HOW_TO')[FLYING].join(' ');
  assert.match(how, /relaxed/);
  assert.match(how, /20 m/);
  assert.match(app.call('exerciseRowsHtml', w.days.find(d => d.dateStr === date), w.rowsByDate[date]).split('data-exid="' + FLYING)[1], /Stop at any grab or tightness/);
});

test('nothing else in the week moves, and the day keeps the same units', async () => {
  for(const seasonPhase of ['offseason', 'preseason', 'inseason']) for(const games of [[], [1, 3], [2]]){
    const plan = async runs => {
      const app = await trained({ runs, settings: { seasonPhase } });
      for(const i of games) await app.setGame(add(MON, i), MEDIUM);
      const w = await app.openWeek(MON);
      return { n: flyingDays(w).length, days: w.days.map(d => [d.counts, d.prehab, d.isRest, w.rowsByDate[d.dateStr].filter(r => r.ex.id !== FLYING).map(r => r.slotKey + r.ex.id + r.ex.vol)]) };
    };
    const without = await plan([7, 14, 21]), withThem = await plan([7, 14, 21, 28]);
    assert.deepEqual([without.n, withThem.n], [0, 1], seasonPhase + ' ' + games);
    assert.deepEqual(withThem.days, without.days, seasonPhase + ' ' + games);
  }
});

test('Advanced never gets them, and nobody is offered them as a swap', async () => {
  const adv = await trained({ settings: { tier: 'advanced' } });
  for(let i = 0; i < 6; i++) assert.deepEqual(flyingDays(await adv.openWeek(add(MON, 7 * i))), []);
  for(const app of [adv, await trained({ weeks: 2 })]){
    const w = await app.openWeek(MON);
    for(const d of w.days) assert.doesNotMatch(app.call('exerciseRowsHtml', d, w.rowsByDate[d.dateStr]), new RegExp('<option value="' + FLYING));
  }
});

test('Foundation still never gets the maximal sprints', async () => {
  const app = await trained(), top = app.get('EXERCISES').red.find(c => c.key === 'top_speed');
  assert.deepEqual(top.list.filter(ex => !ex.tier).map(ex => ex.id), [FLYING]);
  assert.ok(!app.call('catsFor', 'red').some(c => c.key === 'top_speed'));
  // A swap saved on that day while in Advanced must not take the slot.
  const date = speedDay(await app.openWeek(MON)), day = app.call('dayOfWeekName', date);
  app.set("overridesCache['" + date + "']", { [day + ':red:top_speed:0']: 'r2' });
  await app.tick(date, r => r.catKey === 'warm_up');
  assert.deepEqual((await app.openWeek(MON)).rowsByDate[date].filter(r => r.catKey === 'top_speed').map(r => r.ex.id), [FLYING]);
});

// ---------- how they grow ----------
test('they grow from 2 to 4, one for every two sessions done, and not when skipped', async () => {
  const lives = async pick => {
    const app = await trained(), shown = [];
    for(let i = 0; i < 7; i++){
      const monday = add(MON, 7 * i);
      await goTo(app, monday);
      const w = await app.openWeek(monday);
      shown.push(reps(w, flyingDays(w)[0]));
      await app.liveThrough(monday, add(monday, 6), pick);
    }
    return shown;
  };
  // The fourth week is a deload, with half of them.
  assert.deepEqual(await lives(() => true), [2, 2, 3, 1, 4, 4, 4]);
  assert.deepEqual(await lives(r => r.ex.id !== FLYING), [2, 2, 2, 1, 2, 2, 2]);
});

test('the count does not depend on which weeks were opened', async () => {
  const app = await trained();
  await app.liveThrough(MON, add(MON, 27), () => true);
  const next = add(MON, 28), again = await openApp({ now: next + 'T09:00', storage: app.storage });
  const w = await again.openWeek(next);
  assert.equal(reps(w, flyingDays(w)[0]), 4);
});

test('a finished day keeps the runs it had', async () => {
  const app = await trained(), w = await app.openWeek(MON), date = flyingDays(w)[0];
  await app.liveThrough(MON, add(MON, 20), () => true);
  const shown = async () => { const x = await app.openWeek(MON); return x.rowsByDate[date].map(r => r.ex.id + ' ' + r.ex.vol); };
  const before = await shown();
  assert.ok(before.includes(FLYING + ' 2x10m fly, 4 min rest'));
  await app.setGame(add(date, 1), HIGH);
  await app.setLimits({ areas: { speed: 'skip' } });
  app.set('settings.tier', 'advanced');
  assert.deepEqual(await shown(), before);
});

// ---------- fresh legs ----------
test('never on a hard day, the day before or after one, or a pickup day, over many schedules', async () => {
  let seen = 0, onlyAfterHard = 0;
  await Promise.all(['offseason', 'preseason', 'inseason'].map(async seasonPhase => {
    const app = await trained({ settings: { seasonPhase } });
    for(let n = 0; n < 256; n++){
      const days = [0, 2, 4, 5].map((i, k) => [add(MON, i + (n % 2)), [0, 1, MEDIUM, HIGH][Math.floor(n / 4 ** k) % 4]]);
      for(const [date, level] of days) await app.setGame(date, level);
      const w = await app.openWeek(MON), level = date => (days.find(x => x[0] === date) || [0, 0])[1];
      for(const date of flyingDays(w)){
        seen++;
        assert.deepEqual([level(date), level(add(date, -1)) >= MEDIUM, level(add(date, 1)) >= MEDIUM], [0, false, false], seasonPhase + ' ' + JSON.stringify(days));
      }
      const day = speedDay(w);
      if(day && level(add(day, -1)) >= MEDIUM){ onlyAfterHard++; assert.match(accel(w, day).orderNote, /Accelerations only, the day after a hard day/); }
      for(const [date] of days) await app.setGame(date, 0);
    }
  }));
  assert.ok(seen > 200 && onlyAfterHard > 50, seen + ' and ' + onlyAfterHard);
});

test('a started or locked day loses them when a hard game appears next to it, unless they are ticked', async () => {
  for(const side of [-1, 1]) for(const ticked of [false, true]){
    const app = await trained(), date = flyingDays(await app.openWeek(MON))[0], other = add(date, side);
    const isTick = r => r.catKey === 'warm_up' || (ticked && r.ex.id === FLYING);
    await app.tick(date, isTick);
    if(other < MON) continue;
    await app.setGame(other, HIGH);
    // The day loses its speed too, which may move to a later day (see hard-days.test.js).
    assert.equal(flyingDays(await app.openWeek(MON)).includes(date), ticked, side + ' ' + ticked);
    await app.setGame(other, 0);
    assert.deepEqual(flyingDays(await app.openWeek(MON)), [date], 'back when the game goes');
  }
});

test('once such a day is over it stays without them, and they are not owed', async () => {
  const app = await trained(), date = flyingDays(await app.openWeek(MON))[0];
  await app.tick(date, r => r.ex.id !== FLYING);
  await app.setGame(add(date, 1), HIGH);
  await goTo(app, add(date, 2));
  const c = app.get('compliance')[date];
  assert.equal(c.sp, 3);
  assert.equal(c.status, 'complete');
  assert.match(accel(await app.openWeek(MON), date).orderNote, /fresher legs/, 'and still says why');
  await app.setGame(add(date, 1), 0);
  assert.deepEqual(flyingDays(await app.openWeek(MON)), []);
});

// ---------- tournaments ----------
test('they never start in the five days before a tournament, but carry on there', async () => {
  const gap = async (days, done) => {
    const app = await trained();
    if(done){ await app.liveThrough(MON, add(MON, 6), () => true); await goTo(app, add(MON, 7)); }
    const monday = done ? add(MON, 7) : MON, date = flyingDays(await app.openWeek(monday))[0];
    await app.addEvent({ start: add(date, days), end: add(date, days + 1), prepDays: 2, recoveryDays: 1 });
    const w = await app.openWeek(monday);
    assert.equal(speedDay(w), date, 'the speed day stays');
    if(!flyingDays(w).length) assert.match(accel(w, date).orderNote, /after your tournament/);
    return flyingDays(w).length;
  };
  assert.deepEqual([await gap(5), await gap(6), await gap(5, true)], [0, 1, 1]);
});

test('Tuesday and Thursday practice with a tournament every second weekend still leads to flying 10s', async () => {
  const app = await openApp({ now: '2026-03-02T09:00' });
  for(let i = 0; i < 16; i++) for(const d of [1, 3]) await app.setGame(add('2026-03-02', 7 * i + d), MEDIUM);
  app.set('events', Array.from({ length: 8 }, (_, i) => ({ id: 'e' + i, name: 'T' + i, type: 'Tournament', start: add('2026-03-02', 14 * i + 12), end: add('2026-03-02', 14 * i + 13), prepDays: 3, recoveryDays: 2 })));
  await app.call('saveEvents');
  let first = null, n = 0;
  for(let i = 0; i < 16; i++){
    const monday = add('2026-03-02', 7 * i);
    await app.liveThrough(monday, add(monday, 6), () => true);
    if(flyingDays(await app.openWeek(monday)).length){ n++; first = first || i + 1; }
  }
  assert.ok(n >= 3, n + ' weeks with them, first in week ' + first);
});

// ---------- after time away, pain or illness ----------
test('they need one acceleration session in two weeks and two in four', async () => {
  for(const [runs, want] of [[[7, 14, 21, 28], 1], [[14, 28, 35, 42], 1], [[15, 21, 28, 35], 0], [[7, 29, 36, 43], 0], [[29, 36, 43, 50], 0]]){
    const app = await trained({ weeks: 8, runs });
    // The quiet-days rule is tested below: here every day had something done.
    assert.equal(flyingDays(await app.openWeek(MON)).length, want, 'sessions ' + runs);
    if(!want) assert.match(await note(app), /ease back into sprinting/);
  }
});

test('coming back after a break: back in the third week after four weeks away, and at two runs', async () => {
  const app = await trained();
  await app.liveThrough(MON, add(MON, 34), () => true);
  const back = add(MON, 63), shown = [];
  for(let i = 0; i < 4; i++){
    const monday = add(back, 7 * i);
    await goTo(app, monday);
    const w = await app.openWeek(monday);
    shown.push(reps(w, flyingDays(w)[0]));
    await app.liveThrough(monday, add(monday, 6), () => true);
  }
  assert.deepEqual(shown, [0, 0, 2, 2]);
});

test('five quiet days in a row since the last accelerations mean accelerations first', async () => {
  for(const [quiet, want] of [[4, 1], [5, 0], [10, 0]]){
    const app = await trained({ runs: [13, 20, 27, 34] }), days = app.get('compliance');
    for(let i = 1; i <= quiet; i++) days[add(MON, -i)] = { p: 4, d: 0, status: 'missed', op: 1, od: 0, sp: 1, sd: 0, vp: 2, vd: 0 };
    app.set('compliance', days);
    assert.equal(flyingDays(await app.openWeek(MON)).length, want, quiet + ' quiet days');
  }
});

test('after pain, illness or a sore spot in the leg, accelerations come back first', async () => {
  const cases = [[{ feel: 1, freshness: 4, cause: 'pain' }, 0], [{ feel: 1, freshness: 4, cause: 'ill' }, 0], [{ feel: 4, freshness: 3, soreWhere: 'leg' }, 0],
    [{ feel: 4, freshness: 3, soreWhere: 'upper' }, 1], [{ feel: 1, freshness: 4, cause: 'neither' }, 1], [{ feel: 2, freshness: 4 }, 1]];
  for(const [answers, want] of cases){
    const app = await trained();
    await app.checkIn(add(MON, -2), answers);
    assert.equal(flyingDays(await app.openWeek(MON)).length, want, JSON.stringify(answers));
    if(want) continue;
    await app.liveThrough(MON, add(MON, 6), () => true);
    await goTo(app, add(MON, 7));
    assert.equal(flyingDays(await app.openWeek(add(MON, 7))).length, 1, 'back after one speed day: ' + JSON.stringify(answers));
  }
});

test('a started day loses them when pain is logged on an earlier day', async () => {
  const app = await trained({ settings: { restDay: 'Monday' } }), date = flyingDays(await app.openWeek(MON))[0];
  assert.ok(date > MON);
  await app.tick(date, r => r.catKey === 'warm_up');
  await app.checkIn(MON, { feel: 1, freshness: 4, cause: 'pain' });
  assert.deepEqual(flyingDays(await app.openWeek(MON)), []);
});

test('after an injury limit on sprints is cleared, accelerations come back first; undoing a mis-tap changes nothing', async () => {
  for(const limits of [{ areas: { speed: 'skip', cutting: 'skip', hinge: 'easy' } }, { areas: { speed: 'easy' } }, { areas: { hinge: 'skip' } }, { skipEx: ['r15'] }]){
    const app = await trained();
    await app.setLimits({ areas: {}, skipEx: [], ...limits });
    await goTo(app, add(MON, 2));
    await app.setLimits({ areas: {}, skipEx: [] });
    const first = await app.openWeek(add(MON, 7));
    assert.deepEqual(flyingDays(first), [], JSON.stringify(limits));
    assert.match(accel(first, speedDay(first)).orderNote, /ease back into sprinting/);
    await app.liveThrough(add(MON, 2), add(MON, 13), () => true);
    await goTo(app, add(MON, 14));
    assert.equal(flyingDays(await app.openWeek(add(MON, 14))).length, 1, 'back after a speed day: ' + JSON.stringify(limits));
  }
  const app = await trained();
  await app.setLimits({ areas: { speed: 'skip' }, skipEx: [] });
  await app.setLimits({ areas: {}, skipEx: [] });
  assert.equal(flyingDays(await app.openWeek(MON)).length, 1, 'undone the same day');
});

test('a blocked flying 10s row is dropped, never swapped for an all-out sprint', async () => {
  const app = await trained(), date = flyingDays(await app.openWeek(MON))[0];
  await app.tick(date, r => r.catKey === 'warm_up');
  app.set('settings.tier', 'advanced');
  await app.setLimits({ areas: { cutting: 'skip' }, skipEx: [] });
  assert.deepEqual((await app.openWeek(MON)).rowsByDate[date].filter(r => r.catKey === 'top_speed').map(r => r.ex.id), []);
});

test('a day locked weeks ahead has no more runs than the player is ready for when it comes', async () => {
  const app = await trained(), at = add(MON, 56);
  await app.liveThrough(MON, add(MON, 27), () => true);
  await goTo(app, add(MON, 28));
  const w = await app.openWeek(at), date = flyingDays(w)[0];
  assert.equal(reps(w, date), 4);
  await app.call('freezeDay', w.days.find(d => d.dateStr === date), w.rowsByDate[date], 'locked');
  await app.liveThrough(add(MON, 28), add(MON, 55), r => r.ex.id !== FLYING);   // speed days, but no flying 10s
  await goTo(app, at);
  assert.equal(reps(await app.openWeek(at), date), 3);
  await goTo(app, add(date, 1));
  assert.equal(reps(await app.openWeek(at), date), 3, 'and it keeps that once it is over');
});

test('weeks ahead are planned as if training goes on', async () => {
  const app = await trained();
  for(const i of [1, 4, 10]) assert.equal(flyingDays(await app.openWeek(add(MON, 7 * i))).length, 1, i + ' weeks ahead');
});

// ---------- check-ins and limits ----------
test('Lighter, Easy and sore-spot days have none', async () => {
  for(const kind of ['lighter', 'easy', 'spot']) for(const started of [false, true]){
    const app = await trained(), date = flyingDays(await app.openWeek(MON))[0];
    if(started) await app.tick(date, r => r.catKey === 'warm_up');
    await app.checkIn(date, kind);
    assert.deepEqual(flyingDays(await app.openWeek(MON)), [], kind);
    await app.checkIn(date, 'full');
    assert.deepEqual(flyingDays(await app.openWeek(MON)), [date], 'back when the check-in is corrected');
  }
});

test('limits take them out, before and after the day has started, and so does losing the accelerations', async () => {
  const cases = [{ areas: { speed: 'skip' } }, { areas: { speed: 'easy' } }, { areas: { cutting: 'skip' } }, { areas: { groin: 'skip' } }, { areas: { hinge: 'skip' } }, { areas: { hinge: 'easy' } }, { skipEx: [FLYING] }, { skipEx: ['r15', 'r16'] }, { skipEx: ['r15'] }];
  for(const limits of cases) for(const started of [false, true]){
    const app = await trained(), date = flyingDays(await app.openWeek(MON))[0];
    if(started) await app.tick(date, r => r.catKey === 'warm_up');
    await app.setLimits({ areas: {}, skipEx: [], ...limits });
    assert.deepEqual(flyingDays(await app.openWeek(MON)), [], JSON.stringify(limits) + ', started: ' + started);
  }
  assert.match((await trained()).call('limitsEffectHtml', { areas: { speed: 'easy' }, skipEx: [] }), /Left out[^<]*<\/b>[^<]*Relaxed Flying 10s/);
});

// ---------- tempo ----------
test('tempo runs are easy running, under 70%', async () => {
  const app = await trained();
  assert.match(app.call('findExercise', 'b3').name, /under 70%/);
  assert.match(app.get('HOW_TO').b3.join(' '), /under 70%/);
  assert.doesNotMatch(app.get('HOW_TO').b3.join(' '), /about 70%/);
});

// ---------- found on the way ----------
test('a swap saved in Advanced does not come back in Foundation, even once that day is started', async () => {
  const app = await trained(), w = await app.openWeek(MON), date = speedDay(w);
  const slot = w.rowsByDate[date].find(r => r.catKey === 'deceleration').slotKey;
  app.set("overridesCache['" + date + "']", { [slot]: 'r6' });
  const stop = async () => (await app.openWeek(MON)).rowsByDate[date].find(r => r.catKey === 'deceleration').ex.id;
  assert.equal(await stop(), 'r7', 'an Advanced jump is not planned in Foundation');
  await app.tick(date, r => r.catKey === 'warm_up');
  assert.equal(await stop(), 'r7');
  app.setClock(add(date, 1) + 'T09:00');
  await app.noticeNewDay();
  assert.equal(await stop(), 'r7', 'nor once it is over');
});
