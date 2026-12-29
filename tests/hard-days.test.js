'use strict';
// Hard work kept clear of the day before and after a hard day. The rules are in
// docs/training-principles.md ("Placing the week").

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const CHILL = 1, LIGHT = 2, MEDIUM = 3, HIGH = 4;
const MON = '2026-04-06';
const add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
const open = ({ storage, now = MON, tier = 'foundation', seasonPhase = 'offseason', ...settings } = {}) =>
  openApp({ now: now + 'T09:00', storage, seed: { settings2: { tier, seasonPhase, ...settings } } });
const limit = (areas, skipEx = []) => ({ limits: { areas, skipEx, note: '', since: '2026-01-01' } });
const TRAINING = ['red', 'orange', 'blue', 'skill'];
const isHard = (app, r) => TRAINING.includes(r.color) && (app.call('isHardWork', r.ex) || ['s6', 's8', 's12', 's14'].includes(r.ex.id));
const isAcceleration = r => r.catKey === 'acceleration';
const day = (w, date) => w.days.find(d => d.dateStr === date);
const speedDays = w => w.days.filter(d => w.rowsByDate[d.dateStr].some(r => r.color === 'red')).map(d => d.dateStr);
const html = (app, w, date) => app.call('exerciseRowsHtml',  day(w, date), w.rowsByDate[date]);
// The same with each exercise's sheet, for what no page may say. The sheets repeat every note, so they can't show that the week has one.
const everything = (app, w, date) => app.page( day(w, date), w.rowsByDate[date]);
// A week whose Thursday has jump catches (s11), as long as no hard day is near it.
const JUMPS = '2026-04-13', THU = '2026-04-16';
const TIERS = ['foundation', 'advanced'], PHASES = ['offseason', 'preseason', 'inseason'];

// ---------- the whole schedule ----------
for(const tier of TIERS) test('no hard work on, before or after a hard day, over many schedules: ' + tier, async () => {
  let after = 0, clear = 0, hardWork = 0;
  await Promise.all(PHASES.map(async seasonPhase => {
    const app = await open({ tier, seasonPhase });
    for(let n = 0; n < 256; n++){
      const days = [0, 2, 4, 5].map((i, k) => [add(MON, 7 + i + n % 2), [0, CHILL, MEDIUM, HIGH][Math.floor(n / 4 ** k) % 4]]);
      for(const [date, level] of days) await app.setGame(date, level);
      const w = await app.openWeek(add(MON, 7)), about = seasonPhase + ' ' + JSON.stringify(days);
      const level = date => (days.find(x => x[0] === date) || [0, 0])[1], hard = date => level(date) >= MEDIUM;
      for(const { dateStr: date } of w.days){
        const rows = w.rowsByDate[date], near = [date, add(date, -1), add(date, 1)].some(hard);
        if(near) rows.forEach(r => assert.ok(!isHard(app, r), about + ': ' + r.ex.name + ' on ' + date));
        else hardWork += rows.filter(r => isHard(app, r)).length;
        assert.equal(new Set(rows.map(r => r.ex.id)).size, rows.length, about + ': the same exercise twice');
      }
      const speed = speedDays(w);
      assert.ok(speed.length <= 1, about + ': speed is split');
      for(const date of speed){
        assert.ok(!hard(date) && !hard(add(date, 1)), about);
        if(!hard(add(date, -1))){ clear++; continue; }
        after++;
        assert.ok(w.rowsByDate[date].filter(r => r.color === 'red').every(isAcceleration), about + ': more than accelerations');
        const free = w.days.filter(d => !d.isRest && [d.dateStr, add(d.dateStr, -1), add(d.dateStr, 1)].every(x => !hard(x)));
        assert.deepEqual(free.map(d => d.dateStr), [], about + ': a clearer day was free');
      }
      for(const [date] of days) await app.setGame(date, 0);
    }
  }));
  assert.ok(after > 50 && clear > 300 && hardWork > 300, [after, clear, hardWork].join(' '));
});

test('a week with no hard day keeps its hard drills', async () => {
  const app = await open({ now: JUMPS }), w = await app.openWeek(JUMPS);
  assert.ok(w.rowsByDate[THU].some(r => ['s10', 's12'].includes(r.ex.id)));
  assert.deepEqual(w.rowsByDate[speedDays(w)[0]].filter(r => r.color === 'red').map(r => r.catKey), ['acceleration', 'deceleration', 'multidirectional_cod']);
});

test('skill days next to a hard day keep the same number of drills, and throwing', async () => {
  for(const tier of TIERS){
    const app = await open({ tier });
    let swapped = 0;
    for(let week = 0; week < 12; week++){
      const monday = add(MON, 7 * week);
      for(const n of [1, 3]) await app.setGame(add(monday, n), MEDIUM);
      const w = await app.openWeek(monday);
      for(const d of w.days){
        const skill = w.rowsByDate[d.dateStr].filter(r => r.color === 'skill');
        if(!d.counts.skill || d.status.level) continue;
        assert.equal(skill[0].catKey, 'throwing_power', d.dateStr);
        if(d.counts.skill >= 2){ assert.equal(skill.length, 3, tier + ' ' + d.dateStr); swapped++; }
      }
    }
    assert.ok(swapped > 5, String(swapped));
  }
});

// ---------- speed the day after ----------
// Three hard days a week leave no day clear of them.
const crowded = async (app, monday = MON) => { for(const n of [1, 3, 5]) await app.setGame(add(monday, n), HIGH); };

test('speed the day after a hard day is accelerations only, with landings, and the card says so', async () => {
  const app = await open();
  await crowded(app, add(MON, -7));
  await crowded(app);
  const w = await app.openWeek(MON), date = speedDays(w)[0], rows = w.rowsByDate[date];
  assert.ok(day(w, date).prev.meta.blocksHeavy);
  assert.deepEqual(rows.filter(r => r.color === 'red').map(r => r.catKey), ['acceleration']);
  assert.ok(rows.some(r => r.catKey === 'landing'), 'landing drills stay');
  assert.match(html(app, w, date), /Accelerations only, the day after a hard day\. If your legs feel heavy, stop after 4 and still tick it/);
  assert.doesNotMatch(everything(app, w, date), /Relaxed flying sprints/, 'one reason is enough');
});

test('with accelerations skipped there is no speed the day after a hard day', async () => {
  const app = await open(limit({ speed: 'skip' }));
  await crowded(app, add(MON, -7));
  await crowded(app);
  assert.deepEqual(speedDays(await app.openWeek(MON)), []);
  const free = await open(limit({ speed: 'skip' })), w = await free.openWeek(MON);
  assert.equal(speedDays(w).length, 1, 'stops and cuts still go on a clear day');
});

test('doing the short speed day does not bring a second one later in the week', async () => {
  for(const seasonPhase of PHASES){
    const app = await open({ seasonPhase });
    await crowded(app, add(MON, -7));
    await crowded(app);
    const before = speedDays(await app.openWeek(MON));
    assert.equal(before.length, 1);
    await goTo(app, before[0]);
    await app.tick(before[0]);
    assert.deepEqual(speedDays(await app.openWeek(MON)), before, seasonPhase);
    await goTo(app, add(before[0], 1));
    assert.deepEqual(speedDays(await app.openWeek(MON)), before, seasonPhase + ', the next day');
  }
});

test('a clear rest day the player chose is not taken for speed', async () => {
  const app = await open({ restDay: 'Sunday' });
  for(const n of [0, 2, 4]) await app.setGame(add(MON, n), HIGH);
  const w = await app.openWeek(MON);
  assert.equal(w.restDay.dateStr, add(MON, 6));
  assert.equal(speedDays(w).length, 1, 'accelerations on a day after a hard one');
});

// ---------- lifts ----------
test('Advanced lift-and-jump pairs become the plain lift next to a hard day', async () => {
  const app = await open({ tier: 'advanced' });
  for(const n of [1, 3]) await app.setGame(add(MON, n), HIGH);
  let pairs = 0, plain = 0;
  for(let week = 0; week < 6; week++){
    for(const n of [1, 3]) await app.setGame(add(MON, 7 * week + n), HIGH);
    const w = await app.openWeek(add(MON, 7 * week));
    w.days.forEach((d, i) => w.rowsByDate[d.dateStr].filter(r => r.color === 'orange').forEach(r => {
      if(r.catKey === 'contrast_complex') pairs++;
      if(r.catKey === 'squat_hinge'){ plain++; assert.ok(i <= 4, 'only near the hard days'); }
    }));
    w.days.filter(d => d.counts.orange > 0).forEach(d => assert.equal(
      w.rowsByDate[d.dateStr].filter(r => ['contrast_complex', 'squat_hinge'].includes(r.catKey)).length, 1, 'one main lift on ' + d.dateStr));
  }
  assert.ok(plain > 0, pairs + ' ' + plain);
});

// ---------- tournaments and limits ----------
test('taper and recovery days never fall back on a hard drill when throwing is skipped', async () => {
  for(const tier of TIERS) for(let start = 3; start <= 6; start++){
    const app = await open({ tier, ...limit({ throwing: 'skip' }) });
    await app.addEvent({ start: add(MON, 7 + start), end: add(MON, 8 + start), prepDays: 4, recoveryDays: 2 });
    for(const monday of [add(MON, 7), add(MON, 14)]){
      const w = await app.openWeek(monday);
      for(const d of w.days) if(d.status.source !== 'manual') w.rowsByDate[d.dateStr].forEach(r => assert.ok(!isHard(app, r), d.dateStr + ' ' + r.ex.name));
    }
  }
});

// ---------- swaps ----------
test('the swaps leave out hard drills next to a hard day, and a saved swap to one is ignored', async () => {
  const app = await open(), find = w => {
    for(const d of w.days) for(const r of w.rowsByDate[d.dateStr]) if(!d.status.level && r.catKey === 'contested_disc') return [d.dateStr, r];
    return [];
  };
  const [date, row] = find(await app.openWeek(MON));
  app.set("overridesCache['" + date + "']", { [row.slotKey]: 's10' });
  let w = await app.openWeek(MON);
  assert.equal(w.rowsByDate[date].find(r => r.slotKey === row.slotKey).ex.id, 's10');
  assert.match(everything(app, w, date), /data-swap="s12"/);
  await app.setGame(add(date, 1), MEDIUM);
  w = await app.openWeek(MON);
  assert.ok(!w.rowsByDate[date].some(r => isHard(app, r)));
  for(const id of ['s10', 's12', 's7']) assert.ok(!everything(app, w, date).includes('data-swap="' + id + '"'), id);
  await app.setGame(add(date, 1), 0);
  w = await app.openWeek(MON);
  assert.equal(w.rowsByDate[date].find(r => r.slotKey === row.slotKey).ex.id, 's10', 'the swap is back when the game goes');
});

// ---------- started, locked and finished days ----------
test('a started or locked day loses unticked hard work when a hard day appears next to it', async () => {
  for(const how of ['started', 'locked']) for(const side of [-1, 1]){
    const app = await open({ now: JUMPS });
    let w = await app.openWeek(JUMPS);
    const date = THU;
    const hard = w.rowsByDate[date].filter(r => isHard(app, r)), count = w.rowsByDate[date].length;
    if(how === 'started') await app.tick(date, r => r.catKey === 'warm_up');
    else await app.call('lockDay', date, day(w, date), w.rowsByDate[date]);
    await app.setGame(add(date, side), MEDIUM);
    w = await app.openWeek(JUMPS);
    assert.ok(!w.rowsByDate[date].some(r => isHard(app, r)), how + ' ' + side);
    assert.equal(w.rowsByDate[date].length, count, 'something easier stands in');
    assert.match(app.call('tookHardNote', day(w, date)), /hard day next to this one now/);
    await app.setGame(add(date, side), 0);
    w = await app.openWeek(JUMPS);
    assert.deepEqual(w.rowsByDate[date].filter(r => isHard(app, r)).map(r => r.ex.id), hard.map(r => r.ex.id), 'back when it goes');
    assert.equal(app.call('tookHardNote', day(w, date)), '');
  }
});

test('ticked hard work stays, and a tick on the easier drill keeps that drill', async () => {
  const app = await open({ now: JUMPS });
  let w = await app.openWeek(JUMPS);
  const date = THU, hard = w.rowsByDate[date].find(r => isHard(app, r));
  await goTo(app, date);
  await app.tick(date, r => r.slotKey === hard.slotKey);
  await app.setGame(add(date, 1), HIGH);
  w = await app.openWeek(JUMPS);
  assert.ok(w.rowsByDate[date].some(r => r.ex.id === hard.ex.id));

  const other = await open({ now: JUMPS });
  w = await other.openWeek(JUMPS);
  await goTo(other, date);
  await other.tick(date, r => r.catKey === 'warm_up');
  await other.setGame(add(date, 1), HIGH);
  w = await other.openWeek(JUMPS);
  const stand = w.rowsByDate[date].find(r => r.slotKey === hard.slotKey + ':clear');
  await other.tick(date, r => r.slotKey === stand.slotKey);
  await other.setGame(add(date, 1), 0);
  w = await other.openWeek(JUMPS);
  assert.equal(w.rowsByDate[date].find(r => r.slotKey === stand.slotKey).ex.id, stand.ex.id);
  assert.ok(!w.rowsByDate[date].some(r => r.slotKey === hard.slotKey));
});

test('once over, a day keeps what it showed and how it scored', async () => {
  const app = await open({ now: JUMPS });
  const date = THU;
  await goTo(app, date);
  await app.tick(date, r => r.catKey === 'warm_up');
  await app.setGame(add(date, 1), HIGH);
  const show = async () => { const x = await app.openWeek(JUMPS); return x.rowsByDate[date].map(r => r.slotKey + ' ' + r.ex.id); };
  const shown = await show();
  await app.tick(date);
  await goTo(app, add(date, 1));
  assert.deepEqual(await show(), shown);
  const score = app.get('compliance')[date];
  assert.equal(score.status, 'complete');
  await goTo(app, add(date, 2));
  await app.setGame(add(date, 1), 0);
  assert.deepEqual(await show(), shown);
  assert.deepEqual(app.get('compliance')[date], score);
});

test('accelerations and build-ups go too when the hard day is the next day, or the day itself', async () => {
  for(const side of [0, 1]){
    const app = await open({ now: JUMPS });
    let w = await app.openWeek(JUMPS);
    const date = speedDays(w)[0];
    await app.call('lockDay', date, day(w, date), w.rowsByDate[date]);
    await app.setGame(add(date, side), MEDIUM);
    w = await app.openWeek(JUMPS);
    assert.deepEqual(w.rowsByDate[date].filter(r => r.color === 'red').map(r => r.ex.id), [], 'hard day ' + side + ' after');
    await app.setGame(add(date, side), 0);
    assert.ok((await app.openWeek(JUMPS)).rowsByDate[date].some(isAcceleration), 'back when it goes');
  }
});

test('a swap to a hard drill does not come back as the ticked exercise once the day is over', async () => {
  const app = await open({ now: JUMPS });
  let w = await app.openWeek(JUMPS);
  const row = w.rowsByDate[THU].find(r => r.catKey === 'contested_disc');
  await goTo(app, THU);
  app.set("overridesCache['" + THU + "']", { [row.slotKey]: 's10' });
  await app.setGame(add(THU, 1), HIGH);
  w = await app.openWeek(JUMPS);
  const stand = w.rowsByDate[THU].find(r => r.catKey === 'contested_disc');
  assert.equal(stand.ex.id, 's13');
  await app.tick(THU);
  for(const date of [THU, add(THU, 2)]){
    await goTo(app, date);
    assert.equal((await app.openWeek(JUMPS)).rowsByDate[THU].find(r => r.catKey === 'contested_disc').ex.id, 's13', date);
  }
});

test('an exercise whose check-in stand-in is ticked keeps it when a hard day appears', async () => {
  const app = await open({ now: JUMPS });
  await app.openWeek(JUMPS);
  await goTo(app, THU);
  await app.checkIn(THU, 'lighter');
  let w = await app.openWeek(JUMPS);
  const stand = w.rowsByDate[THU].find(r => r.slotKey.endsWith(':easier'));
  await app.tick(THU, r => r.slotKey === stand.slotKey);
  await app.setGame(add(THU, 1), HIGH);
  w = await app.openWeek(JUMPS);
  assert.equal(w.rowsByDate[THU].find(r => r.slotKey === stand.slotKey).ex.id, stand.ex.id);
});

test('a short speed day lost to an Easy check-in is not planned again when the day is marked off', async () => {
  const app = await open();
  await crowded(app, add(MON, -7));
  await crowded(app);
  const date = speedDays(await app.openWeek(MON))[0];
  await goTo(app, date);
  await app.checkIn(date, 'easy');
  await app.openWeek(MON);
  const d = day(await app.openWeek(MON), date);
  assert.ok(app.call('removedUnits', d).red >= 1 + d.unplaced.red, 'what never fitted goes too');
});

test('landing drills get the small dose on a speed day after a hard day, and keep it', async () => {
  const app = await open();
  app.set('settings.foundationStart', '2025-11-03');
  const days = {};
  for(let i = 1; i <= 42; i++) days[add(MON, -i)] = { p: 4, d: 4, status: 'complete', op: 1, od: 1, sp: 1, sd: 1, vp: 2, vd: 2, ...(i % 7 ? {} : { acc: true, land: true }) };
  app.set('compliance', days);
  await app.call('saveCompliance');
  const vols = (w, date) => w.rowsByDate[date].filter(r => r.catKey === 'landing').map(r => r.ex.vol.split(',')[0]);
  let w = await app.openWeek(MON);
  assert.deepEqual(vols(w, speedDays(w)[0]), ['2x5', '3x4', '2x4/side', '2x6'], 'the full dose on a clear day');
  for(const n of [-1, 1, 3, 5]) await app.setGame(add(MON, n), HIGH);
  w = await app.openWeek(MON);
  const date = speedDays(w)[0], small = ['1x5', '2x3', '1x3/side', '1x8'];
  assert.deepEqual(vols(w, date), small);
  await goTo(app, date);
  await app.tick(date);
  await app.setGame(add(date, -1), 0);
  assert.deepEqual(vols(await app.openWeek(MON), date), small, 'a started day keeps its dose');

  const other = await open();
  other.set('settings.foundationStart', '2025-11-03');
  other.set('compliance', days);
  await other.call('saveCompliance');
  await other.tick(MON, r => r.catKey === 'warm_up');
  await other.setGame(add(MON, 1), HIGH);
  assert.deepEqual(vols(await other.openWeek(MON), MON), small, 'a started day drops to it');
  await goTo(other, add(MON, 2));
  await other.openWeek(MON);
  await other.setGame(add(MON, 1), 0);
  assert.deepEqual(vols(await other.openWeek(MON), MON), small, 'and keeps it once it is over');
});

test('speed on a pickup day is a short session', async () => {
  for(const tier of TIERS){
    const app = await open({ tier });
    for(const n of [2, 4, 6]) await app.setGame(add(MON, n), HIGH);
    await app.setGame(MON, CHILL);
    const w = await app.openWeek(MON);
    assert.deepEqual(speedDays(w), [MON]);
    assert.ok(day(w, MON).counts.red <= 2);
    const busy = await open({ tier }), monday = add(MON, 7);
    for(let n = 0; n < 7; n++) await busy.setGame(add(monday, n), n % 2 ? CHILL : 0);
    for(const n of [0, 2, 4, 6]) if(n) await busy.markOff(add(monday, n));
    const v = await busy.openWeek(monday);
    for(const date of speedDays(v)) if(day(v, date).status.level) assert.equal(day(v, date).counts.red, 2, 'also in a week with no hard day');
  }
});

test('a plain lift that stood in for a pair is swapped, not dropped, when a limit rules it out', async () => {
  const app = await open({ tier: 'advanced' });
  for(const n of [1, 3]) await app.setGame(add(MON, n), HIGH);
  let w = await app.openWeek(MON);
  const d = w.days.find(x => w.rowsByDate[x.dateStr].some(r => r.catKey === 'squat_hinge')), lift = w.rowsByDate[d.dateStr].find(r => r.catKey === 'squat_hinge');
  await app.call('lockDay', d.dateStr, d, w.rowsByDate[d.dateStr]);
  await app.setLimits({ areas: {}, skipEx: [lift.ex.id], note: '' });
  w = await app.openWeek(MON);
  const now = w.rowsByDate[d.dateStr].find(r => r.slotKey === lift.slotKey);
  assert.ok(now && now.ex.id !== lift.ex.id && now.catKey === 'squat_hinge');
});

test('short first runs after an injury stay on the practice day they were planned for', async () => {
  const app = await open();
  const d = { dateStr: MON, status: { isOff: false, source: 'manual', meta: { blocksHeavy: true } }, plan: null };
  const row = { color: 'red', catKey: 'acceleration', slotKey: 'Monday:red:acceleration:first-runs', baseExId: 'r15', ex: { id: 'r15' } };
  assert.equal(app.call('clearOfHardDays', d, [row]).length, 1);
  assert.equal(app.call('clearOfHardDays', d, [{ ...row, slotKey: 'Monday:red:acceleration:0' }]).length, 0);
});

test('swapping the day before a hard day to conditioning gives easy running', async () => {
  for(const tier of TIERS) for(const seasonPhase of PHASES) for(let week = 0; week < 3; week++){
    const app = await open({ tier, seasonPhase }), monday = add(MON, 7 * week), date = add(monday, 2);
    await app.setGame(add(date, 1), HIGH);
    await app.call('changeDay', date, { swap: { originalColor: 'orange', originalUnits: 3, substituteColor: 'blue', substituteUnits: 3 } });
    const rows = (await app.openWeek(monday)).rowsByDate[date].filter(r => r.color === 'blue');
    assert.ok(rows.length && rows.every(r => ['tempo', 'aerobic_base'].includes(r.catKey)), tier + ' ' + seasonPhase + ' ' + rows.map(r => r.ex.id));
  }
});

test('speed taken off a started or locked day by a new game goes to a clearer day instead', async () => {
  for(const how of ['started', 'locked']){
    const app = await open();
    let w = await app.openWeek(MON);
    assert.deepEqual(speedDays(w), [MON]);
    if(how === 'started') await app.tick(MON, r => r.catKey === 'warm_up');
    else await app.call('lockDay', MON, day(w, MON), w.rowsByDate[MON]);
    await app.setGame(add(MON, 1), HIGH);
    w = await app.openWeek(MON);
    const next = speedDays(w);
    assert.ok(next.length === 1 && next[0] > add(MON, 2), how + ' ' + next);
    await goTo(app, add(MON, 1));
    assert.deepEqual(speedDays(await app.openWeek(MON)), next, how + ', once the day is over');
    await goTo(app, next[0]);
    await app.tick(next[0]);
    assert.deepEqual(speedDays(await app.openWeek(MON)), next, how + ', once that is done');
  }
});

test('speed an Easy check-in took is not planned again when a game comes up', async () => {
  const app = await open();
  await app.openWeek(MON);
  await app.checkIn(MON, 'easy');
  await app.tick(MON);
  await app.setGame(add(MON, 1), HIGH);
  assert.deepEqual(speedDays(await app.openWeek(MON)), []);
  await goTo(app, add(MON, 1));
  assert.deepEqual(speedDays(await app.openWeek(MON)), [], 'nor the next day');
});

test('ticked speed counts as the week\'s speed even when a game comes up next to it', async () => {
  const app = await open();
  await app.tick(MON, r => r.catKey === 'acceleration');
  await app.setGame(add(MON, 1), HIGH);
  assert.deepEqual(speedDays(await app.openWeek(MON)), [MON]);
});

test('a week whose only clear day is the rest day still has its accelerations', async () => {
  for(const seasonPhase of PHASES){
    const app = await open({ seasonPhase }), monday = add(MON, 7);
    for(const [n, level] of [CHILL, HIGH, CHILL, 0, CHILL, HIGH, CHILL].entries()) await app.setGame(add(monday, n), level);
    const w = await app.openWeek(monday);
    assert.equal(speedDays(w).length, 1, seasonPhase);
    assert.ok(w.restDay, seasonPhase);
  }
});

test('accelerations done after an injury count the same day, even with a practice tomorrow', async () => {
  const app = await open();
  await app.checkIn(MON, { feel: 1, freshness: 5, cause: 'pain' });
  await goTo(app, add(MON, 1));
  let w = await app.openWeek(MON);
  const date = speedDays(w)[0];
  for(let d = add(MON, 1); d < date; d = add(d, 1)){ await goTo(app, d); await app.tick(d); }
  await goTo(app, date);
  await app.tick(date);
  await app.setGame(add(date, 1), HIGH);
  w = await app.openWeek(app.call('mondayOf', add(date, 1)));
  assert.ok(!w.rowsByDate[add(date, 1)].some(isAcceleration), 'no second set of first runs');
});

test('a tick on an easier drill stays with it when the plan is thrown away', async () => {
  let seen = 0;
  for(let week = 0; week < 6; week++) for(const game of [1, 3, 5]){
    const app = await open(), monday = add(MON, 7 * week);
    await app.setGame(add(monday, game), HIGH);
    const w = await app.openWeek(monday), stands = d => w.rowsByDate[d.dateStr].filter(r => r.color === 'skill' && r.slotKey.endsWith(':clear'));
    const d = w.days.find(x => stands(x).length);
    if(!d) continue;
    await app.tick(d.dateStr, r => r.color === 'skill');
    await app.call('unfreezeDay', d.dateStr);
    await app.setGame(add(monday, game), 0);
    const after = await app.openWeek(monday), ticked = app.stored('check:' + d.dateStr);
    const rows = after.rowsByDate[d.dateStr].filter(r => r.color === 'skill' && ticked.includes(r.slotKey));
    rows.forEach(r => assert.ok(w.rowsByDate[d.dateStr].some(x => x.slotKey === r.slotKey && x.ex.id === r.ex.id), d.dateStr + ' ' + r.ex.name));
    seen += rows.filter(r => r.slotKey.endsWith(':clear')).length;
    assert.equal(app.call('tookHardNote', day(after, d.dateStr)), '', 'and the note goes with the game');
  }
  assert.ok(seen > 0);
});

// ---------- pickups and build-ups ----------
test('a pickup day with speed or hard drills says to do them before playing', async () => {
  const app = await open();
  for(const n of [0, 2, 4]) await app.setGame(add(MON, n), HIGH);
  let told = 0;
  for(const level of [CHILL, LIGHT]) for(let n = 0; n < 7; n++){
    const monday = add(MON, 7 * (n + 1));
    await app.setGame(add(monday, n), level);
    const w = await app.openWeek(monday), d = day(w, add(monday, n));
    const wants = w.rowsByDate[d.dateStr].some(r => r.color === 'red' || r.catKey === 'landing' || (TRAINING.includes(r.color) && app.call('isHardWork', r.ex)));
    assert.equal(/before you play, while you are fresh/.test(app.call('dayNoteText', d)), wants, d.dateStr);
    told += wants;
  }
  assert.ok(told > 0);
});

test('build-up runs wait for a day that is not after a hard one', async () => {
  let seen = 0;
  for(const games of [[], [1], [3], [1, 3], [0, 2, 4]]){
    const app = await open(), checkIns = {};
    app.set('settings.foundationStart', '2025-11-03');
    for(let week = 0; week < 3; week++) for(const n of games) await app.setGame(add(MON, 7 * week + n), MEDIUM);
    for(let n = 0; n < 21; n++){
      const date = add(MON, n);
      await goTo(app, date);
      const w = await app.openWeek(add(MON, 7 * Math.floor(n / 7))), rows = w.rowsByDate[date];
      if(rows.some(r => r.ex.id === 'r23')){ seen++; assert.ok(!games.includes((n + 6) % 7) && !games.includes((n + 1) % 7), games + ' day ' + n); }
      if(rows.some(r => r.color === 'red')) await app.checkIn(date, 'lighter');
      await app.tick(date);
    }
  }
  assert.ok(seen > 0);
});
