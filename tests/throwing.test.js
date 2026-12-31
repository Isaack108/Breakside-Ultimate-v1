'use strict';
// One hard throwing day a week, how throwing builds up, and arm care. The rules are in
// docs/training-principles.md ("Throwing and arm care").

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const CHILL = 1, MEDIUM = 3, HIGH = 4;
const MON = '2026-04-06';
const HARD = ['s1', 's2', 's5', 's16'], FULL_EFFORT = ['s5', 's16'], EASY_THROWING = 's19', ARM = 'arm_care';
const TIERS = ['foundation', 'advanced'], PHASES = ['offseason', 'preseason', 'inseason'];
const add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const between = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
// Picks another exercise for a row.
const swap = async (app, date, slot, id) => { await app.call('loadDayOverrides', date); app.set("overridesCache['" + date + "']", { [slot]: id }); };
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
const limit = (areas, skipEx = []) => ({ limits: { areas, skipEx, note: '', since: '2026-01-01' } });
// Finished weeks of training behind the player, on record as days with everything done.
const trained = weeks => {
  const out = {};
  for(let w = 1; w <= weeks; w++) for(let n = 0; n < 7; n++)
    out[add(MON, -7 * w + n)] = { p: 8, d: 8, status: 'complete', op: 4, od: 4, sp: 2, sd: 2, vp: 2, vd: 2, acc: true };
  return out;
};
const open = ({ storage, now = MON, weeks = 0, tier = 'foundation', seasonPhase = 'offseason', ...settings } = {}) => openApp({ now: now + 'T09:00', storage,
  seed: { settings2: { tier, seasonPhase, foundationStart: add(MON, -200), checklistDateKeyedSince: add(MON, -200), ...settings }, compliance: trained(weeks), progressionStart: add(MON, -200) } });
const day = (w, date) => w.days.find(d => d.dateStr === date);
const isThrowing = r => r.catKey === 'throwing_power';
const datesWith = (w, test) => w.days.filter(d => w.rowsByDate[d.dateStr].some(test)).map(d => d.dateStr);
const hardDays = w => datesWith(w, r => HARD.includes(r.ex.id));
const armDays = w => datesWith(w, r => r.catKey === ARM);
const throwingOn = (w, date) => w.rowsByDate[date].filter(isThrowing);
const html = (app, w, date) => app.call('exerciseRowsHtml', day(w, date), w.rowsByDate[date]);
const UPPER = { feel: 4, freshness: 3, soreWhere: 'upper' };

// ---------- the whole schedule ----------
for(const tier of TIERS) test('one hard throwing day a week, clear of tournaments, and arm care once or twice: ' + tier, async () => {
  let hard = 0, twice = 0, weeks = 0;
  await Promise.all(PHASES.map(async seasonPhase => {
    const app = await open({ tier, seasonPhase, weeks: 10 });
    for(let n = 0; n < 192; n++){
      const monday = add(MON, 7 + 7 * (n % 5)), days = [0, 2, 4, 5].map((i, k) => [add(monday, i + n % 2), [0, CHILL, MEDIUM, HIGH][Math.floor(n / 4 ** k) % 4]]);
      for(const [date, level] of days) await app.setGame(date, level);
      const start = n % 3 ? null : add(monday, n % 12);
      if(start) await app.addEvent({ start, end: add(start, 1), prepDays: n % 4, recoveryDays: 1 });
      const w = await app.openWeek(monday), found = hardDays(w), about = [seasonPhase, n, found].join(' ');
      weeks++;
      assert.ok(found.length <= 1, about);
      if(!start){ assert.equal(found.length, 1, about + ': no hard throwing at all'); hard++; }
      if(start && start <= add(monday, 6)) assert.deepEqual(found, [], about);
      if(start) found.forEach(d => assert.ok(between(d, start) >= 4, about + ' ' + start));
      const arm = armDays(w);
      assert.ok(arm.length <= 2 && (start || arm.length), about + ' arm ' + arm);
      if(arm.length === 2){ twice++; assert.ok(between(arm[0], arm[1]) >= 2, about); }
      for(const date of arm){
        const d = day(w, date), rows = w.rowsByDate[date];
        assert.ok(!d.isRest && d.status.source === 'manual', about);
        assert.ok(rows.slice(rows.findIndex(r => r.catKey === ARM)).every(r => ['prevention', 'green'].includes(r.color)), about + ': arm care before training');
      }
      if(start){ app.set('events', []); await app.call('saveEvents'); }
      for(const [date] of days) await app.setGame(date, 0);
    }
  }));
  assert.ok(hard > 300 && twice > weeks * 0.7, [hard, twice, weeks].join(' '));
});

test('the hard throwing takes turns through all of it, even with a tournament every second weekend', async () => {
  for(const every of [1, 2]) for(const [tier, weeks, want] of [['foundation', 0, 's1 s2'], ['foundation', 10, 's1 s2 s5'], ['advanced', 10, 's1 s16 s2 s5']]){
    const app = await open({ tier, weeks }), seen = new Set();
    for(let n = 1; n <= 12; n++){
      if(n % every) continue;
      const w = await app.openWeek(add(MON, 7 * n));
      hardDays(w).forEach(d => throwingOn(w, d).forEach(r => seen.add(r.ex.id)));
    }
    assert.equal([...seen].sort().join(' '), want, tier + ' ' + weeks + ' every ' + every);
  }
});

test('hard throwing is days apart across weeks, and one done is remembered when its day is planned again', async () => {
  const app = await open({ weeks: 10 });
  let w = await app.openWeek(MON);
  const [date] = hardDays(w), slot = throwingOn(w, date)[0].slotKey;
  assert.ok(slot.endsWith(':hard'));
  await app.tick(MON);   // so it isn't the first day back after a gap
  await goTo(app, date);
  await app.tick(date, isThrowing);
  await app.setGame(date, CHILL);
  w = await app.openWeek(MON);
  assert.deepEqual(hardDays(w).filter(d => d !== date), [], 'no second one');
  await app.markOff(date);
  assert.deepEqual(hardDays(await app.openWeek(MON)), [], 'nor when the day is marked off');

  // Everything but Sunday taken, so it falls there; the next week's waits until Thursday.
  const other = await open({ weeks: 10 });
  for(const n of [0, 1, 2, 3, 4, 5]) await other.setGame(add(MON, n), HIGH);
  await goTo(other, add(MON, 6));
  await other.call('changeDay', add(MON, 6), { swap: { originalColor: 'orange', originalUnits: 2, substituteColor: 'skill', substituteUnits: 2 } });
  assert.deepEqual(hardDays(await other.openWeek(MON)), [add(MON, 6)]);
  await other.tick(add(MON, 6), isThrowing);
  await goTo(other, add(MON, 7));
  const next = hardDays(await other.openWeek(add(MON, 7)));
  assert.ok(next.every(d => between(add(MON, 6), d) >= 4), String(next));
});

// ---------- building up ----------
const doses = async (weeks, more = {}) => {
  const app = await open({ weeks, ...more }), out = {};
  for(let n = 1; n <= 6; n++){
    const w = await app.openWeek(add(MON, 7 * n));
    for(const d of w.days) for(const r of throwingOn(w, d.dateStr)) out[r.ex.id] = r.ex.vol;
  }
  return out;
};
test('throwing builds up with trained weeks', async () => {
  assert.deepEqual(await doses(0), { s1: '4x6 throws, 10 to 25yd', s2: '4x6 throws, 10 to 25yd', s3: '3x5/side', s4: '3x5 each shape' });
  assert.deepEqual(await doses(3), await doses(0));
  assert.deepEqual(await doses(4), { s1: '5x6 throws, 15 to 35yd', s2: '5x6 throws, 15 to 35yd', s3: '3x8/side', s4: '3x10 each shape', s5: '6-8 pulls, full rest' });
  assert.deepEqual(await doses(8), { s1: '5x6 throws, 20 to 45yd', s2: '5x6 throws, 15 to 40yd', s3: '4x10/side', s4: '3x15 each shape', s5: '12-15 pulls, full rest' });
});

test('a day that was over before this keeps its old doses, and a started one keeps its own', async () => {
  const app = await open();
  let w = await app.openWeek(MON);
  const date = datesWith(w, isThrowing)[0];
  await goTo(app, date);
  await app.tick(date, isThrowing);
  const key = 'husky_plan:' + date, plan = JSON.parse(app.storage.get(key));
  assert.equal(plan.throwStep, 0);
  await goTo(app, add(date, 1));
  await app.openWeek(MON);
  const done = JSON.parse(app.storage.get(key));
  assert.equal(done.throwStep, 0);
  delete done.throwStep;
  app.storage.set(key, JSON.stringify(done));
  const again = await openApp({ now: add(date, 1) + 'T09:00', storage: app.storage });
  w = await again.openWeek(MON);
  throwingOn(w, date).forEach(r => assert.equal(r.ex.vol, again.call('findExercise', r.ex.id).vol));
});

test('after two weeks away, throws stay short for two weeks and on the middle step for a third', async () => {
  const app = await open({ weeks: 12, now: add(MON, -7) });
  await app.tick(add(MON, -7));
  await goTo(app, add(MON, 14));
  const seen = {};
  for(let n = 0; n < 30; n++){
    const date = add(MON, 14 + n);
    await goTo(app, date);
    const w = await app.openWeek(app.call('mondayOf', date)), d = day(w, date);
    if(throwingOn(w, date).length) (seen[Math.floor(n / 7)] ||= new Set()).add(d.throwStep);
    await app.tick(date);
  }
  assert.deepEqual(Object.values(seen).slice(0, 4).map(s => [...s].join()), ['0', '0', '1', '2']);
});

// ---------- a sore or injured arm ----------
test('one sore spot above the hip leaves only easy throwing and no arm care, and nothing moves', async () => {
  for(const tier of TIERS) for(let n = 0; n < 7; n++){
    const app = await open({ tier, weeks: 10 }), date = add(MON, n);
    await goTo(app, date);
    const before = await app.openWeek(MON);
    await app.checkIn(date, UPPER);
    let w = await app.openWeek(MON);
    w.rowsByDate[date].forEach(r => assert.ok(r.catKey !== ARM && (!isThrowing(r) || r.ex.id === EASY_THROWING) && r.ex.id !== 's14', r.ex.name));
    assert.equal(throwingOn(w, date).length, throwingOn(before, date).length);
    const others = list => list.filter(d => d !== date);
    assert.ok(others(armDays(w)).length <= others(armDays(before)).length, 'arm care');
    if(hardDays(before).includes(date)) assert.deepEqual(hardDays(w), []);
    await app.markOff(date);
    w = await app.openWeek(MON);
    assert.ok(armDays(w).length <= others(armDays(before)).length, 'arm care taken out comes back');
    if(hardDays(before).includes(date)) assert.deepEqual(hardDays(w), [], 'hard throwing taken out comes back');
  }
});

test('a Lighter day has easy throwing instead of hard, and an Easy day no arm care', async () => {
  for(let n = 0; n < 7; n++) for(const answer of ['lighter', 'easy']){
    const app = await open({ weeks: 10 }), date = add(MON, n);
    await goTo(app, date);
    const before = await app.openWeek(MON);
    await app.checkIn(date, answer);
    const w = await app.openWeek(MON);
    assert.ok(!hardDays(w).includes(date));
    assert.equal(armDays(w).includes(date), answer === 'lighter' && armDays(before).includes(date));
    if(!hardDays(before).includes(date)) continue;
    assert.deepEqual(hardDays(w), [], 'not on another day');
    assert.deepEqual(throwingOn(w, date).map(r => r.ex.id), [EASY_THROWING]);
    await app.tick(date, isThrowing);
    await app.checkIn(date, 'full');
    assert.deepEqual(throwingOn(await app.openWeek(MON), date).filter(r => r.ex.id === EASY_THROWING).length, 1, 'ticked, so it stays');
  }
});

const nextThrows = async (app, count) => {
  const out = [];
  for(let n = 1; out.length < count && n < 60; n++){
    const date = add(MON, n);
    await goTo(app, date);
    const w = await app.openWeek(app.call('mondayOf', date));
    if(!throwingOn(w, date).length) continue;
    out.push(day(w, date).throwStep);
    if(day(w, date).throwStep < 0) assert.ok(!throwingOn(w, date).some(r => HARD.includes(r.ex.id)));
    if(day(w, date).throwStep === 0) assert.ok(!throwingOn(w, date).some(r => FULL_EFFORT.includes(r.ex.id)));
    await app.tick(date);
  }
  return out.join(' ');
};
test('after an arm problem, throwing builds up again with the throwing days ticked', async () => {
  const pain = { feel: 1, freshness: 5, cause: 'pain' }, slow = '-1 0 0 1 1 2 2';
  const after = async (doIt, more) => { const app = await open({ weeks: 10, ...more }); await app.openWeek(MON); await doIt(app); return nextThrows(app, 7); };
  assert.equal(await after(app => app.checkIn(MON, pain)), slow, 'pain');
  assert.equal(await after(app => app.checkIn(MON, { feel: 4, freshness: 1, soreWhere: 'leg', cause: 'pain' })), '2 2 2 2 2 2 2', 'pain in the leg');
  assert.equal(await after(app => app.checkIn(MON, UPPER)), '-1 2 2 2 2 2 2', 'a sore spot');
  for(const area of ['throwing', 'push', 'pull']) for(const level of ['easy', 'skip'])
    assert.equal(await after(app => app.setLimits({ areas: {}, skipEx: [] }), limit({ [area]: level })), slow, area + ' ' + level);
  assert.equal(await after(app => app.setLimits({ areas: {}, skipEx: [] }), limit({ squat: 'skip' })), '2 2 2 2 2 2 2', 'a leg limit');
  assert.equal(await after(() => {}, { timeAway: { [MON]: { why: 'injured', days: 6 } } }), slow, 'said they were injured');
});

test('limits on the arm take hard throwing and arm care out, and one hard throw that hurts takes them all', async () => {
  for(const tier of TIERS) for(const [L, arm, throws] of [
    [{ throwing: 'skip' }, '', ''], [{ push: 'skip' }, 'g31', 's3 s4'], [{ pull: 'skip' }, '', 's3 s4'], [{ push: 'easy' }, 'g29 g30 g31', 's3 s4']]){
    const app = await open({ tier, weeks: 10, ...limit(L) }), seen = new Set();
    for(let n = 1; n <= 3; n++) Object.values((await app.openWeek(add(MON, 7 * n))).rowsByDate).flat().forEach(r => { if(isThrowing(r) || r.catKey === ARM) seen.add(r.ex.id); });
    assert.equal([...seen].sort().join(' '), [arm, throws].filter(Boolean).join(' '), tier + ' ' + JSON.stringify(L));
  }
  const app = await open({ weeks: 10 });
  let w = await app.openWeek(MON);
  const [date] = hardDays(w), row = throwingOn(w, date)[0];
  await goTo(app, date);
  await app.tick(date, r => r.catKey === 'warm_up');
  await app.setLimits({ areas: {}, skipEx: [row.ex.id] });
  for(let n = 0; n < 4; n++) assert.deepEqual(hardDays(await app.openWeek(add(MON, 7 * n))), []);
});

// ---------- swaps, and days already started ----------
test('hard throwing is only offered on its day, and a saved swap to it is ignored elsewhere', async () => {
  const app = await open({ weeks: 10 });
  let w = await app.openWeek(MON);
  const [date] = hardDays(w), other = datesWith(w, isThrowing).find(d => d !== date), row = throwingOn(w, other)[0];
  const offered = date => throwingOn(w, date).flatMap(r => app.swaps(day(w, date), w.rowsByDate[date], r).concat(r.ex.id));
  const rowsOnly = d => app.call('exerciseRowsHtml', day(w, d), throwingOn(w, d));
  assert.ok(HARD.slice(0, 3).every(id => offered(date).includes(id)));
  assert.ok(HARD.every(id => !offered(other).includes(id)));
  assert.match(app.sheets(day(w, other), w.rowsByDate[other], throwingOn(w, other)), /Hard throwing isn't offered today/);
  assert.match(rowsOnly(date), /Your one hard throwing day this week.*Swap this for Break-Mark/);
  assert.match(rowsOnly(other), /Stop if your shoulder or elbow hurts/);
  await swap(app, other, row.slotKey, 's5');
  w = await app.openWeek(MON);
  assert.deepEqual(hardDays(w), [date]);
  assert.deepEqual(throwingOn(w, other).map(r => r.ex.id), [row.ex.id]);
});

test('a tournament added later takes hard throwing off a started or locked day, and finished days keep theirs', async () => {
  for(const how of ['started', 'locked', 'ticked', 'finished']){
    const app = await open({ weeks: 10 });
    let w = await app.openWeek(MON);
    const [date] = hardDays(w);
    if(date !== MON) await app.tick(MON);
    await goTo(app, date);
    if(how === 'started') await app.tick(date, r => r.catKey === 'warm_up');
    if(how === 'locked') await app.call('lockDay', date, day(w, date), w.rowsByDate[date]);
    if(how === 'ticked' || how === 'finished') await app.tick(date, isThrowing);
    if(how === 'finished'){ await goTo(app, add(date, 1)); await app.openWeek(MON); }
    await app.addEvent({ start: add(date, 3), end: add(date, 4), prepDays: 1 });
    w = await app.openWeek(MON);
    const stays = how === 'ticked' || how === 'finished';
    assert.deepEqual(hardDays(w), stays ? [date] : [], how);
    assert.equal(throwingOn(w, date).length, 1, how);
    assert.match(app.call('tookThrowsNote', day(w, date)), stays ? /^$/ : /tournament/, how);
  }
});

// ---------- arm care ----------
test('arm care is fully described, has a version with no band, and comes after practice', async () => {
  const app = await open({ weeks: 10 });
  for(const id of ['g29', 'g30', 'g31', 'g32']){
    assert.equal(app.get('HOW_TO')[id].length, 3, id);
    assert.ok(app.get('EST_MIN')[id], id);
  }
  for(const n of [0, 1, 2, 3, 4]) await app.setGame(add(MON, n), HIGH);
  let w = await app.openWeek(MON);
  const date = armDays(w).find(d => day(w, d).session === 'practice');
  assert.ok(date);
  assert.match(html(app, w, date), /After practice, not before/);
  const row = w.rowsByDate[date].find(r => r.ex.id === 'g29');
  assert.match(app.sheets(day(w, date), w.rowsByDate[date], [row]), /data-swap="g32"/);
  await swap(app, date, row.slotKey, 'g32');
  w = await app.openWeek(MON);
  assert.deepEqual(w.rowsByDate[date].filter(r => r.catKey === ARM).map(r => r.ex.id), ['g32', 'g30', 'g31']);
});

test('arm care counts in the day, but not toward a trained week', async () => {
  const app = await open({ weeks: 10 }), w = await app.openWeek(MON), [date] = armDays(w);
  await goTo(app, date);
  await app.tick(date, r => r.catKey !== ARM);
  await goTo(app, add(date, 1));
  await app.openWeek(MON);
  const c = app.get('compliance')[date], rows = w.rowsByDate[date];
  assert.equal(c.p - c.d, 3);
  assert.equal(c.vp, rows.filter(r => r.color === 'prevention' && r.catKey !== ARM).length);
  assert.equal(c.vd, c.vp);
});

// ---------- found in review ----------
test('easy throws ticked on the day of an injury answer or a cleared limit count, unless they came first', async () => {
  for(const how of ['answer', 'limit']) for(const first of [false, true]){
    const app = await open({ weeks: 10, ...(how === 'limit' ? limit({ throwing: 'skip' }) : {}) });
    let w = await app.openWeek(MON), date = MON;
    while(how === 'answer' ? !throwingOn(w, date).length : date === MON && day(w, date).counts.skill > 0 && first){
      await app.tick(date); date = add(date, 1); await goTo(app, date); w = await app.openWeek(MON);
    }
    if(how === 'answer'){
      if(first) await app.tick(date, isThrowing);
      app.set('settings.timeAway', { [date]: { why: 'injured', days: 0, ...app.call('tickedToday') } });
      await app.call('saveSettings');
    } else await app.setLimits({ areas: {}, skipEx: [] });
    w = await app.openWeek(MON);
    if(!throwingOn(w, date).length) continue;
    assert.equal(day(w, date).throwStep, -1, how);
    if(!first) await app.tick(date, isThrowing);
    for(let n = 1; n < 7; n++){
      const later = add(date, n);
      await goTo(app, later);
      const next = await app.openWeek(app.call('mondayOf', later));
      if(!throwingOn(next, later).length){ await app.tick(later); continue; }
      assert.equal(day(next, later).throwStep, first ? -1 : 0, how + ' first ' + first);
      break;
    }
  }
});

test('practice advice mentions the arm whenever a sore spot is above the hip', async () => {
  for(const answers of [UPPER, { ...UPPER, feel: 2 }, { feel: 1, freshness: 1, soreWhere: 'upper', cause: 'pain' }]) for(const back of [false, true]){
    const app = await open({ weeks: 10, ...(back ? { timeAway: { [MON]: { why: 'injured', days: 6 } } } : {}) });
    await app.setGame(MON, HIGH);
    await app.checkIn(MON, answers);
    assert.match(app.call('practiceAdvice', day(await app.openWeek(MON), MON)), /^Practice today: .*no hucks or pulls\. Stop throwing if your shoulder or elbow hurts\./i);
    assert.match(app.call('practiceNotes', day(await app.openWeek(MON), MON))[0].does, /no hucks or pulls\. Stop throwing if your shoulder or elbow hurts\.$/i, 'always in sight');
  }
});

test('a finished day keeps what it did when its check-in says a sore arm later', async () => {
  const app = await open({ weeks: 10 }), said = async () => day(await app.openWeek(MON), MON).readinessScale.upper;
  await app.tick(MON);
  await goTo(app, add(MON, 1));
  await app.openWeek(MON);
  await app.checkIn(MON, UPPER);
  assert.equal(await said(), false);
  await app.checkIn(add(MON, 1), UPPER);
  await app.tick(add(MON, 1));
  await goTo(app, add(MON, 2));
  assert.equal(day(await app.openWeek(MON), add(MON, 1)).readinessScale.upper, true);
});

test('the sheet says hard throwing is out only when it is', async () => {
  const app = await open({ weeks: 10 });
  let w = await app.openWeek(MON);
  const [date] = hardDays(w), hint = () => app.page(day(w, date), throwingOn(w, date)).includes('Hard throwing isn');
  await swap(app, date, throwingOn(w, date)[0].slotKey, 's3');
  w = await app.openWeek(MON);
  assert.deepEqual(throwingOn(w, date).map(r => r.ex.id), ['s3']);
  assert.equal(hint(), false);
});

test('an eased first day back that is marked off does not give its hard throwing or arm care to another day', async () => {
  let checked = 0;
  for(const gap of [6, 8, 12]) for(let n = 0; n < 6; n++){
    const app = await open({ weeks: 10, now: add(MON, n - gap) }), date = add(MON, n);
    await app.tick(add(MON, n - gap));
    await goTo(app, date);
    const before = await app.openWeek(MON), d = day(before, date);
    if(!d.back || d.back.level !== 'lighter' || !d.hardThrows) continue;
    checked++;
    await app.markOff(date);
    assert.deepEqual(hardDays(await app.openWeek(MON)), [], gap + ' ' + date);
  }
  assert.ok(checked > 1);
});
