'use strict';
// Easing back after time away, illness or injury (js/engine/time-away.js). The rules are in
// docs/training-principles.md ("Coming back").

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-04-06', FLYING = 'r24', MEDIUM = 3;
const add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
const done = (more = {}) => ({ p: 4, d: 4, status: 'complete', op: 1, od: 1, sp: 1, sd: 1, vp: 2, vd: 2, ...more });
const day = (w, date) => w.days.find(d => d.dateStr === date);
const rows = (w, date) => w.rowsByDate[date];
const allRows = w => w.days.flatMap(d => rows(w, d.dateStr));
const html = (app, w, date) => app.page(day(w, date), rows(w, date));
// The same with each exercise's sheet, for what no page may say. The sheets repeat every note, so they can't show that the week has one.
const everything = (app, w, date) => app.page(day(w, date), rows(w, date));
const backs = w => w.days.map(d => d.back && (d.back.level || d.back.share));
const training = w => w.days.filter(d => !d.isRest && !d.status.isOff);
const HARD_AREAS = ['speed', 'cutting', 'jumping'];

// On Monday 6 April, after eight weeks trained every day and then `away` days with nothing.
async function after(away, { settings = {}, seed = {}, before } = {}){
  const app = await openApp({ now: MON + 'T09:00', seed: { progressionStart: '2025-11-03', settings2: settings, ...seed } });
  app.set('settings.foundationStart', '2025-11-03');
  app.set('settings.checklistDateKeyedSince', '2025-11-03');
  const days = {};
  for(let i = away + 1; i <= away + 56; i++) days[add(MON, -i)] = done(i % 3 ? {} : { acc: true });
  if(before) before(days);
  app.set('progressionStart', '2025-11-03');
  app.set('compliance', days);
  await app.call('saveCompliance');
  app.call('clearProgressionMemo');
  return app;
}
const answer = (app, why, days = 0, date = MON) => { app.set('settings.timeAway', { ...(app.get('settings.timeAway') || {}), [date]: days ? { why, days, asked: true } : { why } }); };
const hardIn = (app, w, dates) => dates.flatMap(d => rows(w, d)).filter(r => ['red', 'orange', 'blue', 'skill'].includes(r.color) &&
  HARD_AREAS.some(a => ((app.get('LIMIT_TAGS')[r.ex.id] || {})[a]) === 2) && r.catKey !== 'acceleration' && r.ex.id !== FLYING);

// ---------- by the time away ----------
test('no gap, no change', async () => {
  for(const away of [0, 1, 4]){
    const app = await after(away), w = await app.openWeek(MON);
    assert.deepEqual(backs(w), Array(7).fill(null), away + ' empty days');
    assert.equal(app.call('timeAwayToday').ask, false);
  }
});

test('5 to 13 empty days: the first training day is Lighter, then as planned', async () => {
  for(const away of [5, 13]){
    const app = await after(away), w = await app.openWeek(MON), first = training(w)[0];
    assert.equal(first.readinessScale.scale, 0.67);
    assert.equal(first.readinessScale.source, 'back');
    assert.deepEqual(backs(w).filter(Boolean), ['lighter']);
    assert.equal(hardIn(app, w, [first.dateStr]).length, 0);
    assert.equal(app.call('timeAwayToday').away, away);
  }
});

test('2 to 3 weeks: half the sets, then 70%; 4 or more: 50, 70, 80 and 90%', async () => {
  for(const [away, shares] of [[14, [0.5, 0.7]], [27, [0.5, 0.7]], [28, [0.5, 0.7, 0.8, 0.9]], [120, [0.5, 0.7, 0.8, 0.9]]]){
    const app = await after(away);
    for(let i = 0; i <= shares.length; i++){
      const w = await app.openWeek(add(MON, 7 * i)), seen = Array.from(new Set(backs(w).filter(Boolean)));
      assert.deepEqual(seen, i < shares.length ? [shares[i]] : [], away + ' days, week ' + (i + 1));
    }
  }
});

test('the return is the same when it is lived day by day', async () => {
  const app = await after(30), shares = [];
  for(let i = 0; i < 5; i++){
    const w = await app.openWeek(add(MON, 7 * i));
    shares.push(Array.from(new Set(backs(w).filter(Boolean))).join());
    await app.liveThrough(add(MON, 7 * i), add(MON, 7 * i + 6));
    app.setClock(add(MON, 7 * i + 7) + 'T09:00');
    await app.noticeNewDay();
  }
  assert.deepEqual(shares, ['0.5', '0.7', '0.8', '0.9', '']);
});

test('hard work and top speed wait for their week, and accelerations stay', async () => {
  for(const tier of ['foundation', 'advanced']) for(const seasonPhase of ['offseason', 'preseason', 'inseason']) for(const [away, weeks] of [[14, 2], [28, 4]]){
    const app = await after(away, { settings: { tier, seasonPhase } });
    for(let i = 0; i < weeks; i++){
      const w = await app.openWeek(add(MON, 7 * i)), about = [tier, seasonPhase, away, 'week', i + 1].join(' ');
      const hard = hardIn(app, w, w.days.map(d => d.dateStr)).map(r => r.ex.id), waits = weeks === 2 || i < 3;
      if(waits) assert.deepEqual(hard, [], about);
      const top = allRows(w).filter(r => r.catKey === 'top_speed').map(r => r.ex.id);
      assert.ok(top.every(id => id === FLYING), about + ': no maximal sprints');
      if(i < weeks / 2) assert.deepEqual(top, [], about + ': no flying 10s yet');
      assert.ok(allRows(w).some(r => r.catKey === 'acceleration'), about + ': accelerations');
      assert.ok(!allRows(w).some(r => waits && ['b1', 'b2', 'b5', 'b6', 'b8', 'b9', 'b20', 'b21', 'b22', 'r23'].includes(r.ex.id)), about + ': no hard intervals');
    }
  }
});

test('accelerations go back to 10 m, then 15 m', async () => {
  const app = await after(28), seen = [];
  for(let i = 0; i < 3; i++){
    const w = await app.openWeek(add(MON, 7 * i)), r = allRows(w).find(x => x.ex.id === 'r15');
    seen.push(r ? r.ex.vol.match(/x(\d+)m/)[1] : null);
  }
  for(const [i, metres] of ['10', '15'].entries()) if(seen[i]) assert.equal(seen[i], metres);
  assert.ok(seen[0] || seen[1]);
});

test('sets are cut to the share, and Nordics and Copenhagens are kept', async () => {
  const app = await after(30), w = await app.openWeek(MON);
  const lift = w.days.find(d => rows(w, d.dateStr).some(r => r.color === 'orange'));
  assert.match(app.doses(lift, rows(w, lift.dateStr)), /trimmed from 3x/);
  assert.match(html(app, w, lift.dateStr), /lift less than last time, stop with at least 3 reps left/);
  assert.doesNotMatch(everything(app, w, lift.dateStr), /Add weight once/);
  const advanced = await after(30, { settings: { tier: 'advanced' } }), a = await advanced.openWeek(MON);
  const heavy = a.days.find(d => d.counts.orange > 0);
  advanced.call('annotateRows', heavy, rows(a, heavy.dateStr));
  assert.match(html(advanced, a, heavy.dateStr), /stop with at least 4 reps left/);
  const nordics = allRows(w).filter(r => ['g1', 'g2'].includes(r.ex.id));
  assert.ok(nordics.length && nordics.every(r => r.ex.vol.startsWith('1x')));
  const next = await app.openWeek(add(MON, 7));
  assert.ok(allRows(next).filter(r => r.ex.id === 'g1').every(r => /^[12]x/.test(r.ex.vol)));
});

test('Advanced has two landing drills a day, and all four while easing back', async () => {
  const landings = w => Math.max(...w.days.map(d => rows(w, d.dateStr).filter(r => r.catKey === 'landing').length));
  const settings = { tier: 'advanced' };
  assert.equal(landings(await (await after(0, { settings })).openWeek(MON)), 2);
  assert.equal(landings(await (await after(20, { settings })).openWeek(MON)), 4);
});

test('warm-ups have no build-ups to 90% until flying 10s are back', async () => {
  const app = await after(30);
  await app.setGame(add(MON, 1), MEDIUM);
  await app.setGame(add(MON, 15), MEDIUM);
  const w = await app.openWeek(MON), ids = rows(w, add(MON, 1)).map(r => r.ex.id);
  assert.ok(!ids.includes('g27') && ids.includes('g28'), ids.join());
  assert.match(app.call('practiceAdvice', day(w, add(MON, 1))), /sit out about half, and no layouts/);
  const later = await app.openWeek(add(MON, 14));
  assert.ok(rows(later, add(MON, 15)).some(r => r.ex.id === 'g27'));
  assert.match(html(app, w, w.days.find(d => rows(w, d.dateStr).some(r => r.ex.id === 'g15')).dateStr), /While you ease back: easy running under 70%, no build-ups/);
});

test('after 8 weeks, Advanced reactive jumps wait for a landing check three weeks in', async () => {
  const jumps = (app, w) => hardIn(app, w, w.days.map(d => d.dateStr)).filter(r => ['red', 'orange'].includes(r.color) && app.get('LIMIT_TAGS')[r.ex.id].jumping === 2).length;
  const settings = { tier: 'advanced', seasonPhase: 'offseason' };
  const total = async (away, tests) => {
    const app = await after(away, { settings });
    if(tests) app.set('tests', tests);
    let n = 0;
    for(const i of [35, 42, 49]) n += jumps(app, await app.openWeek(add(MON, i)));
    return n;
  };
  assert.ok(await total(40) > 0, 'four weeks away: they are back');
  assert.equal(await total(60), 0);
  assert.equal(await total(60, [{ date: add(MON, -70), landA: true, landB: true, landC: true }]), 0, 'an old check does not count');
});

// ---------- what counts as training ----------
test('a week with training on one day repeats', async () => {
  const app = await after(20);
  await goTo(app, MON);
  await app.tick(MON);
  for(let i = 1; i < 5; i++) await goTo(app, add(MON, i));
  await goTo(app, add(MON, 7));
  const w = await app.openWeek(add(MON, 7));
  assert.ok(backs(w).filter(b => b !== 'lighter').every(b => b === null || b === 0.5), JSON.stringify(backs(w)));
});

test('a day with only conditioning or throwing ticked counts as training', async () => {
  const app = await after(0, { before: days => { days[add(MON, -2)] = done({ d: 1, od: 0, sd: 0, vd: 0 }); for(const i of [1, 3, 4, 5, 6, 7]) delete days[add(MON, -i)]; } });
  assert.equal(app.call('timeAwayToday').away, 0);
});

test('practices nobody ticked keep a gap from starting, but the app still asks', async () => {
  const app = await after(0, { before: days => {
    for(let i = 1; i <= 16; i++) delete days[add(MON, -i)];
    for(const i of [2, 5, 9, 12, 16]) days[add(MON, -i)] = { p: 0, d: 0, status: 'played', op: 0, od: 0, sp: 0, sd: 0, vp: 0, vd: 0 };
  } });
  const w = await app.openWeek(MON);
  assert.deepEqual(backs(w), Array(7).fill(null));
  assert.equal(app.call('timeAwayToday').ask, true);
  answer(app, 'ill', app.call('timeAwayToday').away);
  const eased = await app.openWeek(MON), first = training(eased).slice(0, 2);
  assert.deepEqual(first.map(d => d.back.level), ['easy', 'lighter']);
  assert.equal(first[0].back.share, 0.5);
  assert.equal(app.call('timeAwayToday').ask, false);
});

test('a practice nobody ticked cannot end two weeks away', async () => {
  const app = await after(20, { before: days => { days[add(MON, -1)] = { p: 0, d: 0, status: 'played', op: 0, od: 0, sp: 0, sd: 0, vp: 0, vd: 0 }; } });
  assert.ok(app.call('timeAwayToday').away >= 14);
  assert.equal(training(await app.openWeek(MON))[0].back.share, 0.5);
});

test('a weekly player who ticks nothing is never eased back on practice day', async () => {
  const app = await openApp({ now: MON + 'T09:00' });
  for(let i = 0; i < 10; i++) await app.setGame(add(MON, 7 * i + 2), MEDIUM);
  for(let i = 0; i < 9; i++){
    for(let n = 0; n < 7; n++) await goTo(app, add(MON, 7 * i + n));
    const w = await app.openWeek(add(MON, 7 * i)), practice = day(w, add(MON, 7 * i + 2));
    assert.equal(practice.back || null, null, 'week ' + (i + 1));
  }
});

test('someone who has never trained in the app is not coming back', async () => {
  const app = await openApp({ now: MON + 'T09:00' });
  for(let i = 1; i <= 30; i++) await goTo(app, add(MON, i));
  assert.equal(app.call('timeAwayToday').ask, false);
  assert.deepEqual(backs(await app.openWeek(add(MON, 28))), Array(7).fill(null));
  // They can still say so themselves.
  answer(app, 'rested', 28, add(MON, 30));
  assert.ok(backs(await app.openWeek(add(MON, 28))).includes(0.5));
});

test('a second gap during a four-week return does not shorten it', async () => {
  const app = await after(30);
  await app.liveThrough(MON, add(MON, 6));
  await goTo(app, add(MON, 23));   // 16 more empty days
  const w = await app.openWeek(add(MON, 28)), b = w.days.map(d => d.back).find(Boolean);
  assert.equal(b.weeks, 4);
});

test('taper and recovery around a tournament are not time away', async () => {
  const app = await after(0, { before: days => { for(let i = 1; i <= 6; i++) delete days[add(MON, -i)]; } });
  await app.addEvent({ start: add(MON, -4), end: add(MON, -3), prepDays: 2, recoveryDays: 2 });
  assert.equal(app.call('timeAwayToday').ask, false);
});

// ---------- the answers ----------
test('kept training with both: nothing is eased, and it lasts 14 days', async () => {
  const app = await after(20);
  answer(app, 'trained');
  assert.deepEqual(backs(await app.openWeek(MON)), Array(7).fill(null));
  assert.equal(app.call('timeAwayToday').ask, false);
  await goTo(app, add(MON, 13));
  assert.equal(app.call('timeAwayToday').ask, false);
  await goTo(app, add(MON, 14));
  assert.equal(app.call('timeAwayToday').ask, true);
});

test('kept training but not both, or rest: eased by the time away', async () => {
  for(const why of ['partly', 'rested']){
    const app = await after(20);
    answer(app, why, 20);
    assert.equal(training(await app.openWeek(MON))[0].back.share, 0.5, why);
  }
});

test('ill: an Easy day and a Lighter day, counted by days trained', async () => {
  const app = await after(6);
  answer(app, 'ill', 6);
  const w = await app.openWeek(MON), days = training(w);
  assert.deepEqual(days.slice(0, 3).map(d => d.back && d.back.level), ['easy', 'lighter', null]);
  assert.ok(!rows(w, days[0].dateStr).some(r => ['red', 'orange', 'blue', 'skill'].includes(r.color) && !/s19|b10|b4/.test(r.ex.id)));
  // Two days later with nothing done, the Easy day is still to come.
  await goTo(app, add(MON, 2));
  const later = await app.openWeek(MON);
  assert.equal(later.days.find(d => d.dateStr >= add(MON, 2) && !d.isRest).back.level, 'easy');
});

test('an "I\'m ill" check-in brings the same two days, and answers the question', async () => {
  const app = await after(0);
  await app.checkIn(MON, { feel: 1, freshness: 5, cause: 'ill' });
  const w = await app.openWeek(MON), days = training(w).filter(d => d.dateStr > MON);
  assert.deepEqual(days.slice(0, 2).map(d => d.back && d.back.level), ['easy', 'lighter']);
  await goTo(app, add(MON, 7));
  assert.equal(app.call('timeAwayToday').ask, false);
  assert.ok(app.call('timeAwayToday').away >= 5);
});

test('injured, or pain at a check-in: hard work waits for one acceleration session, however long that takes', async () => {
  for(const tier of ['foundation', 'advanced']) for(const how of ['answer', 'check-in']){
    const app = await after(0, { settings: { tier } });
    if(how === 'answer') answer(app, 'injured');
    else await app.checkIn(add(MON, -1), { feel: 1, freshness: 5, cause: 'pain' });
    const w = await app.openWeek(MON), at = w.days.find(d => rows(w, d.dateStr).some(r => r.catKey === 'acceleration'));
    assert.ok(at, tier + ' ' + how + ': the week has accelerations');
    const until = w.days.filter(d => d.dateStr <= at.dateStr).map(d => d.dateStr);
    assert.deepEqual(hardIn(app, w, until).map(r => r.ex.id), [], tier + ' ' + how);
    assert.ok(!until.flatMap(d => rows(w, d)).some(r => r.catKey === 'landing' || r.catKey === 'top_speed' || r.ex.id === 'g26'));
    // Six weeks of everything else doesn't lift it.
    await app.liveThrough(MON, add(MON, 41), r => r.catKey !== 'acceleration');
    await goTo(app, add(MON, 42));
    assert.equal(app.call('timeAwayToday').back.hurt, true, tier + ' ' + how);
    // One session does.
    const now = await app.openWeek(add(MON, 42)), next = now.days.find(d => rows(now, d.dateStr).some(r => r.catKey === 'acceleration'));
    await goTo(app, next.dateStr);
    await app.tick(next.dateStr);
    await goTo(app, add(next.dateStr, 1));
    assert.equal((app.call('timeAwayToday').back || {}).hurt || false, false, tier + ' ' + how);
  }
});

test('clearing any limit on the legs holds hard work until accelerations are done', async () => {
  for(const area of ['speed', 'cutting', 'jumping', 'running', 'groin', 'squat', 'hinge']){
    const app = await after(0, { settings: { tier: 'advanced' } });
    await app.setLimits({ areas: { [area]: 'skip' } });
    await goTo(app, add(MON, 7));
    await app.tick(add(MON, 7), r => r.catKey !== 'acceleration');
    await app.setLimits({ areas: {} });
    assert.equal(app.call('timeAwayToday').back.hurt, true, area);
  }
  const app = await after(0);
  await app.setLimits({ areas: { shoulder: 'skip' } });
  await goTo(app, add(MON, 1));
  await app.setLimits({ areas: {} });
  assert.equal(app.call('timeAwayToday').back, null);
});

test('after two weeks away, hard work also waits for one acceleration session', async () => {
  const app = await after(16, { settings: { tier: 'advanced' } });
  await app.liveThrough(MON, add(MON, 20), r => r.catKey !== 'acceleration');
  await goTo(app, add(MON, 21));
  const back = app.call('timeAwayToday').back;
  assert.deepEqual([back.weeks, back.wait, back.hard, back.top], [0, true, false, false]);
});

// Answers as the card's buttons save them.
const tap = async (app, why, days = null) => { await app.call('answerTimeAway', why, days); };

test('an answer given after the accelerations were ticked still holds the next day', async () => {
  for(const how of ['answer', 'limit']){
    const app = await after(0, { settings: { tier: 'advanced' } });
    const at = (await app.openWeek(MON)).days.find(d => d.counts.red).dateStr;
    if(how === 'limit') await app.setLimits({ areas: { groin: 'easy' } });
    await goTo(app, add(at, 7));
    await app.tick(add(at, 7), r => r.catKey === 'acceleration' || r.catKey === 'warm_up');
    if(how === 'answer') await tap(app, 'injured', 0);
    else await app.setLimits({ areas: {} });
    assert.equal(app.call('timeAwayToday').back.hurt, true, how);
    await goTo(app, add(at, 8));
    assert.equal(app.call('timeAwayToday').back.hurt, true, how + ', next day');
  }
  const app = await after(0);
  await app.tick(MON);
  await tap(app, 'ill', 0);
  await goTo(app, add(MON, 1));
  assert.equal(app.call('timeAwayToday').back.level, 'easy', 'the session already done is not the Easy day');
});

test('a hold is still there after weeks, however the app is opened', async () => {
  const app = await after(0, { settings: { tier: 'advanced' } });
  await app.checkIn(MON, { feel: 1, freshness: 5, cause: 'pain' });
  await app.liveThrough(MON, add(MON, 69), r => r.catKey !== 'acceleration');
  const again = await openApp({ now: add(MON, 70) + 'T09:00', storage: app.storage });
  assert.equal(again.call('timeAwayToday').back.hurt, true);
});

test('a week with no room for speed work still has accelerations to end the wait', async () => {
  const schedules = { 'four practices': [1, 3, 5, 6], 'every day but two': [0, 1, 3, 4, 6] };
  for(const tier of ['foundation', 'advanced']) for(const [name, games] of Object.entries(schedules)) for(const how of ['pain', 'gap']){
    const app = await after(how === 'gap' ? 20 : 0, { settings: { tier } });
    for(let w = 0; w < 6; w++) for(const i of games) await app.setGame(add(MON, 7 * w + i), MEDIUM);
    if(how === 'pain') await app.checkIn(MON, { feel: 1, freshness: 5, cause: 'pain' });
    const about = [tier, name, how].join(', '), w = await app.openWeek(MON);
    const runs = allRows(w).filter(r => r.catKey === 'acceleration' && r.ex.id !== 'r23');
    assert.ok(runs.length, about);
    if(runs[0].slotKey.endsWith('first-runs')) assert.equal(runs[0].ex.vol, '3x10m, 90-120s rest');
    await app.liveThrough(add(MON, 1), add(MON, 27));
    await goTo(app, add(MON, 28));
    const back = app.call('timeAwayToday').back;
    assert.ok(!back || (!back.hurt && !back.wait), about + ': the wait ends');
  }
});

test('the first runs are left out while limits rule them out, and the card says so', async () => {
  const app = await after(0);
  await app.setLimits({ areas: { cutting: 'skip' } });
  answer(app, 'injured');
  assert.ok(!allRows(await app.openWeek(MON)).some(r => r.catKey === 'acceleration'));
  assert.match(app.call('returnNotes', app.call('timeAwayToday').back).join(' '), /wait for accelerations, which your limits leave out/);
});

test('a ticked Easy practice counts as a day back after illness', async () => {
  const app = await after(0);
  await app.setGame(add(MON, 1), MEDIUM);
  await app.setGame(add(MON, 3), MEDIUM);
  await app.checkIn(MON, { feel: 1, freshness: 5, cause: 'ill' });
  await goTo(app, add(MON, 1));
  assert.equal(app.call('timeAwayToday').back.level, 'easy');
  await app.tick(add(MON, 1));
  await goTo(app, add(MON, 2));
  assert.equal(app.call('timeAwayToday').back.level, 'lighter');
});

test('an eased day nobody started stays eased once it is over', async () => {
  const app = await after(0);
  answer(app, 'ill');
  const before = rows(await app.openWeek(MON), MON).map(r => r.ex.id);
  await goTo(app, add(MON, 1));
  assert.deepEqual(rows(await app.openWeek(MON), MON).map(r => r.ex.id), before);
  assert.equal(app.get('compliance')[MON].status, 'none', 'resting when ill is not a missed session');
});

test('a wrong answer can be corrected on a later day', async () => {
  const app = await after(0);
  await tap(app, 'injured', 56);
  await goTo(app, add(MON, 1));
  assert.equal(app.call('timeAwayToday').answeredOn, MON);
  await tap(app, 'rested', 5);
  assert.deepEqual(Object.keys(app.get('settings.timeAway')), [MON]);
  const back = app.call('timeAwayToday').back;
  assert.deepEqual([back.level, back.weeks, back.hurt], ['lighter', 0, false]);
  // Illness or injury only ever adds, so an earlier one is never lost.
  await tap(app, 'injured', 0);
  await goTo(app, add(MON, 2));
  await tap(app, 'ill', 0);
  assert.equal(app.call('timeAwayToday').back.hurt, true);
});

test('a length taken from the days on record follows them when they change', async () => {
  const app = await after(20);
  await tap(app, 'rested');
  assert.equal(app.call('timeAwayToday').back.weeks, 2);
  // Another device's training arrives.
  app.set('compliance', { ...app.get('compliance'), ...Object.fromEntries(Array.from({ length: 20 }, (_, i) => i + 1).map(i => [add(MON, -i), done()])) });
  assert.equal(app.call('timeAwayToday').back, null);
});

// ---------- with the rest of the app ----------
test('a check-in and easing back do not multiply: the lower one holds', async () => {
  const app = await after(20);
  await app.checkIn(MON, 'lighter');
  const w = await app.openWeek(MON), d = day(w, MON);
  assert.equal(d.readinessScale.scale, 0.67);
  assert.equal(d.back.share, 0.5);
  assert.doesNotMatch(everything(app, w, MON), /0x/);
});

test('a finished day keeps how it was eased, and a finished day without it is left alone', async () => {
  const app = await after(20);
  await app.tick(MON);
  await goTo(app, add(MON, 1));
  const w = await app.openWeek(MON);
  assert.equal(day(w, MON).back.share, 0.5);
  assert.equal(app.stored('plan:' + MON) ? app.stored('plan:' + MON).back.share : app.get('planCache')[MON].back.share, 0.5);
  answer(app, 'trained', 0, add(MON, 1));
  assert.equal(day(await app.openWeek(MON), MON).back.share, 0.5, 'a later answer does not change it');
});

test('past days that were never opened are left as planned', async () => {
  const app = await after(20);
  await goTo(app, add(MON, 3));
  const w = await app.openWeek(MON);
  for(const d of w.days.slice(0, 3)) assert.equal(d.back || null, null, d.dateStr);
});

test('day scores gain no field', async () => {
  const known = new Set(['p', 'd', 'status', 'op', 'od', 'sp', 'sd', 'vp', 'vd', 'acc', 'land', 'lift', 'win']);
  const app = await after(20);
  await app.liveThrough(MON, add(MON, 6));
  await goTo(app, add(MON, 7));
  await app.openWeek(add(MON, 7));
  Object.values(app.get('compliance')).forEach(c => Object.keys(c).forEach(k => assert.ok(known.has(k), k)));
});

test('what a first day back removes is not owed again when the day is marked off', async () => {
  const app = await after(6), before = await app.openWeek(MON);
  const first = training(before)[0].dateStr;
  await goTo(app, first);
  const w1 = await app.openWeek(MON), total = w => w.days.filter(d => d.dateStr !== first).reduce((n, d) => n + d.counts.red + d.counts.blue, 0);
  await app.markOff(first);
  const w2 = await app.openWeek(MON), eased = day(w1, first), given = (eased.counts.red || 0) + (eased.counts.blue || 0);
  assert.ok(total(w2) <= total(w1) + given, total(w1) + ' + ' + given + ' -> ' + total(w2));
});
