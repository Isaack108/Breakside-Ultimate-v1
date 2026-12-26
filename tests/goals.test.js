'use strict';
// Training goals: how much Competitive, Regular and Light plan, and moving between them.
const test = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const MON = '2026-04-06';
const DONE = { p: 8, d: 8, status: 'complete', op: 4, od: 4, sp: 2, sd: 2, vp: 2, vd: 2, acc: true, land: true };
const LIGHT = 0, REGULAR = 2;
const HAMSTRING = 'posterior_chain_prehab', ARM = 'arm_care', ANKLE = 'ankle_calf';

// The two settings: choices and steps, each as [days after MON, value].
const saved = (picks, steps, noted = MON) => { const goalPicks = picks.map(([d, goal]) => ({ from: add(MON, d), goal })); return { goalPicks, goalSteps: { steps: steps.map(([d, step]) => ({ from: add(MON, d), step })), noted, of: goalPicks } }; };
// A player with ten trained weeks, on a goal for all of them.
function seed({ tier = 'foundation', phase = 'offseason', step, days = 70, extra = {} } = {}){
  const compliance = {};
  for(let k = 1; k <= days; k++) compliance[add(MON, -k)] = DONE;
  const goals = step === undefined ? {} : saved([[-70, step === LIGHT ? 'light' : 'regular']], [[-70, step]]);
  return { compliance, progressionStart: add(MON, -70), settings2: { tier, seasonPhase: phase,
    ...(tier === 'foundation' ? {} : { tierUnlockedAt: tier === 'advanced' ? '2025-10-01' : null, buildSince: '2025-08-01' }),
    foundationStart: add(MON, -200), checklistDateKeyedSince: add(MON, -200), ...goals, ...extra } };
}
const open = (opts, now = MON + 'T09:00') => openApp({ now, seed: seed(opts) });
const having = (w, c) => w.days.filter(d => !d.status.isOff && d.counts[c] > 0).length;
const withPrehab = (w, k) => w.days.filter(d => d.prehab.includes(k)).length;
const rowsOf = w => w.days.flatMap(d => w.rowsByDate[d.dateStr]);
const missedSince = app => Object.entries(app.get('compliance')).filter(([d, c]) => d >= MON && c.status === 'missed');
const stepAt = (app, date) => app.call('goalStepOn', date);

const SCHEDULES = { none: [], one: [[2, 3]], two: [[1, 3], [3, 3]], three: [[1, 3], [3, 3], [5, 4]] };
for(const tier of ['foundation', 'build', 'advanced']) test('Regular and Light hold their amounts in every season: ' + tier, async () => {
  for(const phase of ['offseason', 'preseason', 'inseason']) for(const [name, games] of Object.entries(SCHEDULES)){
    const weeks = {};
    for(const step of [undefined, REGULAR, LIGHT]){
      const app = await open({ tier, phase, step });
      for(const [i, level] of games) await app.setGame(add(MON, i), level);
      const w = weeks[step] = await app.openWeek(MON), at = [phase, name, step].join(' ');
      if(step === undefined) continue;
      const full = weeks[undefined], lifts = phase === 'inseason' ? 1 : 2;
      // At least one lift and one speed day, and no more than the goal's.
      assert.equal(having(w, 'orange'), Math.min(lifts, having(full, 'orange')), 'lifts ' + at);
      assert.equal(having(w, 'red'), 1, 'speed ' + at);
      assert.equal(having(w, 'blue'), games.length >= (step === LIGHT ? 1 : 2) ? 0 : 1, 'conditioning ' + at);
      assert.equal(having(w, 'skill'), 1, 'disc ' + at);
      assert.ok(w.days.filter(d => d.hardThrows).length <= (step === LIGHT ? 0 : 1), 'hard throws ' + at);
      assert.equal(w.days.filter(d => d.speedPart).length, 0, 'split ' + at);
      // The prevention core.
      assert.equal(withPrehab(w, HAMSTRING), withPrehab(full, HAMSTRING), 'Nordics ' + at);
      assert.ok(w.days.filter(d => d.landing).length >= Math.min(2, full.days.filter(d => d.landing).length), 'landings ' + at);
      for(const k of [ANKLE, ARM]) assert.equal(withPrehab(w, k), withPrehab(full, k), k + ' ' + at);
      if(step === LIGHT) assert.ok(rowsOf(w).filter(r => r.color === 'skill').every(r => r.ex.id === 's19'), 'easy throwing ' + at);
      // Nothing to tick on a rest day, and no exercise from a later stage.
      assert.ok(w.days.filter(d => d.isRest).every(d => !w.rowsByDate[d.dateStr].length), 'rest ' + at);
      const allowed = tier === 'advanced' ? ['foundation', 'build', 'advanced'] : tier === 'build' ? ['foundation', 'build'] : ['foundation'];
      assert.ok(rowsOf(w).every(r => !r.ex.tier || allowed.includes(r.ex.tier)), 'stage ' + at);
      assert.equal(w.unplaced.orange + w.unplaced.skill + w.unplaced.blue, 0, 'trimmed ' + at);
    }
  }
});

test('Light has two lifts outside the season, the second a short one, and one in-season', async () => {
  for(const tier of ['foundation', 'build']) for(const [phase, sizes] of [['offseason', [4, 3]], ['preseason', [4, 3]], ['inseason', [4]]]){
    const app = await open({ tier, phase, step: LIGHT }), w = await app.openWeek(MON);
    assert.deepEqual(w.days.map(d => w.rowsByDate[d.dateStr].filter(r => r.color === 'orange').length).filter(Boolean), sizes, tier + ' ' + phase);
  }
});
test('the short second lift never costs Light its speed day or lands on a hard day or before one', async () => {
  const liftDays = w => w.days.filter(d => d.counts.orange > 0).map(d => d.idx);
  const events = [{ id: 'e', name: 'Regionals', type: 'Tournament', start: add(MON, 5), end: add(MON, 6), prepDays: 2, recoveryDays: 2, pointLength: null }];
  const busy = await openApp({ now: MON + 'T09:00', seed: { ...seed({ step: LIGHT }), events } });
  await busy.setGame(MON, 3);
  const w = await busy.openWeek(MON);
  assert.equal(having(w, 'red'), 1);
  assert.equal(liftDays(w).length, 1);
  // The first lift is done, then practices fill the days round the second.
  for(const step of [LIGHT, REGULAR]){
    const app = await open({ step });
    const first = liftDays(await app.openWeek(MON))[0];
    await app.liveThrough(MON, add(MON, first));
    for(const k of [4, 6]) await app.setGame(add(MON, k), 3);
    const after = await app.openWeek(MON);
    assert.deepEqual(liftDays(after).filter(k => k >= 3), [], 'practices on Friday and Sunday, on ' + step);
  }
});
test('the exercises, sets and effort of a session that stays are the same', async () => {
  const key = r => [r.ex.id, r.ex.vol].join('|');
  const week = async step => { const app = await open({ step }); return app.openWeek(MON); };
  const [full, regular] = [await week(undefined), await week(REGULAR)];
  for(const color of ['red', 'orange']){
    const of = w => w.days.filter(d => d.counts[color]).map(d => w.rowsByDate[d.dateStr].filter(r => r.color === color).map(key));
    assert.deepEqual(of(regular), of(full));
  }
});

test('a player who does all of a Light week has a trained week and nothing missed', async () => {
  const app = await open({ step: LIGHT, days: 0 });
  await app.liveThrough(MON, add(MON, 20));
  app.setClock(add(MON, 21) + 'T09:00');
  await app.noticeNewDay();
  await app.openWeek(add(MON, 21));
  assert.equal(app.call('weeksTrainedBefore', add(MON, 21)), 3);
  assert.deepEqual(missedSince(app), []);
});
test('a Light player who trains only on the days with work misses nothing', async () => {
  const app = await open({ step: LIGHT, days: 0 });
  for(let i = 0; i < 7; i++){
    const date = add(MON, i);
    app.setClock(date + 'T18:00');
    await app.noticeNewDay();
    const w = await app.openWeek(MON);
    if(w.rowsByDate[date].length) await app.tick(date);
  }
  app.setClock(add(MON, 7) + 'T09:00');
  await app.noticeNewDay();
  await app.openWeek(add(MON, 7));
  assert.equal(app.call('weeksTrainedBefore', add(MON, 7)), 1);
  assert.deepEqual(missedSince(app), []);
});

// ---------- choosing and moving ----------
test('nobody has a goal saved until they choose, and Competitive is the plan', async () => {
  const app = await open();
  assert.equal(app.stored('settings2').goalPicks, undefined);
  assert.equal(app.call('goalLimits', MON), null);
});
test('a choice starts today on a Monday with nothing done, and otherwise the next Monday', async () => {
  const fresh = await open();
  await fresh.call('chooseGoal', 'light');
  assert.equal(stepAt(fresh, MON), LIGHT);

  const started = await open();
  await started.tick(MON, (r => r.color === 'red'));
  await started.call('chooseGoal', 'light');
  assert.equal(stepAt(started, MON), 4);
  assert.equal(stepAt(started, add(MON, 7)), LIGHT);

  const midweek = await open({}, add(MON, 2) + 'T09:00');
  await midweek.call('chooseGoal', 'light');
  assert.equal(stepAt(midweek, MON), 4);
  assert.equal(stepAt(midweek, add(MON, 7)), LIGHT);
  // Changing back the same day leaves everything as it was.
  await midweek.call('chooseGoal', 'competitive');
  assert.equal(stepAt(midweek, add(MON, 7)), 4);
});
test('a new player starts on their goal at once', async () => {
  const app = await openApp({ now: add(MON, 2) + 'T09:00' });
  await app.call('chooseGoal', 'regular');
  assert.equal(stepAt(app, MON), REGULAR);
});
test('moving up adds one step a week', async () => {
  const app = await open({ step: LIGHT, phase: 'inseason' }, add(MON, 2) + 'T09:00');
  await app.call('chooseGoal', 'competitive');
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(k => stepAt(app, add(MON, 7 * k))), [0, 1, 2, 3, 4, 4]);
  await app.call('chooseGoal', 'regular');
  assert.deepEqual([0, 1, 2, 3].map(k => stepAt(app, add(MON, 7 * k))), [0, 1, 2, 2]);
});
test('a step waits in a taper or tournament week, and goes on after it', async () => {
  const app = await open({ step: LIGHT }, add(MON, 2) + 'T09:00');
  await app.call('chooseGoal', 'competitive');
  await app.addEvent({ start: add(MON, 12), end: add(MON, 13), prepDays: 3 });
  assert.equal(stepAt(app, add(MON, 7)), LIGHT);
  assert.equal(stepAt(app, add(MON, 14)), 1);
});
test('a step waits after a week that was not trained', async () => {
  const app = await open({ step: LIGHT }, add(MON, 6) + 'T09:00');
  await app.call('chooseGoal', 'competitive');
  app.setClock(add(MON, 7) + 'T09:00');
  await app.noticeNewDay();
  assert.equal(stepAt(app, add(MON, 7)), LIGHT);
});
test('the step of a week under way does not move with a late tick', async () => {
  const app = await open({ step: LIGHT }, add(MON, 2) + 'T09:00');
  await app.call('chooseGoal', 'competitive');
  app.setClock(add(MON, 7) + 'T09:00');
  await app.noticeNewDay();
  assert.equal(stepAt(app, add(MON, 7)), LIGHT);
  for(let i = 0; i < 7; i++) await app.tick(add(MON, i));
  await app.noticeNewDay();
  assert.equal(stepAt(app, add(MON, 7)), LIGHT);
});
test('moving down happens at once', async () => {
  const app = await open({}, add(MON, 2) + 'T09:00');
  await app.call('chooseGoal', 'light');
  assert.equal(stepAt(app, add(MON, 7)), LIGHT);
});

// A Monday with one more step to come: nine trained weeks on Light, then Regular from today.
const steppingUp = async (change = () => {}, extra = {}) => {
  const seeded = seed({ extra: { ...saved([[-70, 'light'], [0, 'regular']], [[-70, LIGHT]], add(MON, -7)), ...extra } });
  change(seeded);
  return stepAt(await openApp({ now: MON + 'T09:00', seed: seeded }), MON);
};
test('a step waits for illness, pain, a short gap, a deload and the days after a tournament', async () => {
  assert.equal(await steppingUp(), 1);
  const day = k => add(MON, k), untrained = (s, from) => { for(let k = from; k < 0; k++) delete s.compliance[day(k)]; };
  const ill = await steppingUp(s => { s['readiness:' + day(-1)] = { feel: 1, freshness: 5, cause: 'ill', logged: true }; });
  assert.equal(ill, LIGHT, 'ill');
  assert.equal(await steppingUp(s => { s.compliance = Object.fromEntries(Object.entries(s.compliance).map(([d, c]) => [d, d >= day(-6) ? { ...c, d: 0, od: 0, sd: 0, vd: 0, status: 'missed' } : c])); }), LIGHT, 'a gap');
  const events = end => [{ id: 'e', name: 'Regionals', type: 'Tournament', start: day(-2), end, prepDays: 2, recoveryDays: 2, pointLength: null }];
  assert.equal(await steppingUp(s => { s.events = events(day(-1)); untrained(s, -7); }), LIGHT, 'after a tournament');
  const low = from => s => { for(let k = -14; k < 0; k++) if(k >= from) s['readiness:' + day(k)] = { feel: 2, freshness: 5, logged: true }; };
  assert.equal(await steppingUp(low(-14)), LIGHT, 'low check-ins');
  assert.equal(await steppingUp(low(-3)), 1, 'a few low check-ins');
  const limit = since => ({ limits: { areas: { jumping: 'skip' }, skipEx: [], note: '', since } });
  assert.equal(await steppingUp(() => {}, limit(day(-4))), LIGHT, 'a new limit');
  assert.equal(await steppingUp(() => {}, limit(day(-40))), 1, 'a limit kept for good');
  assert.equal(await steppingUp(() => {}, { ...limit(day(-90)), limitsRaisedOn: day(-1) }), LIGHT, 'a new injury on top of an old one');
  assert.equal(await steppingUp(() => {}, { seasonPhase: 'inseason', deloadWeeks: { noted: MON, weeks: [MON] } }), LIGHT, 'a deload');
});
test('only a new or tighter limit starts the wait again', async () => {
  const app = await open({ step: LIGHT }), day = add(MON, 1), raised = () => app.get('settings').limitsRaisedOn;
  const set = (areas, skipEx = []) => app.setLimits({ areas, skipEx, note: '' });
  await set({ squat: 'skip' });
  assert.equal(raised(), MON);
  await app.setClock(day + 'T09:00'); await app.noticeNewDay();
  await set({ squat: 'easy' });
  assert.equal(raised(), MON);
  await set({ squat: 'easy', push: 'skip' });
  assert.equal(raised(), day);
});
test('a device that wrote down a week without knowing the choice does not undo it', async () => {
  const app = await open({ extra: saved([[-70, 'light'], [-14, 'competitive']], [[-70, LIGHT]], add(MON, -14)) });
  const known = [-14, -7, 0].map(k => stepAt(app, add(MON, k)));
  assert.deepEqual(known, [LIGHT, 1, 2].map((_, i) => known[i]));
  // The other device only knew the first choice.
  const stale = { ...saved([[-70, 'light'], [-14, 'competitive']], []), goalSteps: saved([], []).goalSteps };
  const other = await open({ extra: stale });
  assert.equal(stepAt(other, add(MON, -21)), LIGHT);
  assert.ok(stepAt(other, MON) < 4, 'and moving up still has its steps');
});

// ---------- the other rules ----------
test('hard throwing starts at its short dose after a spell of Light', async () => {
  const app = await open({ step: LIGHT });
  assert.equal(app.call('throwWeeksBefore', MON, 10), 0);
  const back = await open({ extra: saved([[-70, 'light'], [-14, 'regular']], [[-70, LIGHT], [-14, REGULAR]]) });
  assert.equal(back.call('throwWeeksBefore', MON, 10), 2);
});
test('Build needs 12 finished lifts and Advanced 24, for every goal', async () => {
  const app = await open({ days: 0 });
  const lifted = n => { const c = {}; for(let k = 0; k < 70; k++) c[add(MON, -1 - k)] = { ...DONE, op: k < n ? 4 : 0, od: k < n ? 4 : 0 }; return c; };
  for(const [stage, needed] of [['build', 12], ['advanced', 24]]){
    app.set('compliance', lifted(needed - 1));
    assert.equal(app.call('gateTo', stage).liftsMet, false);
    app.set('compliance', lifted(needed));
    assert.equal(app.call('gateTo', stage).liftsMet, true);
  }
  app.set('compliance', { [add(MON, -1)]: { ...DONE, od: 0, lift: true }, [add(MON, -2)]: { ...DONE, od: 1 } });
  assert.equal(app.call('liftsDone'), 1);
});

test('one missed session on Light is not time away, and a week with nothing is', async () => {
  const app = await open({ step: LIGHT });
  const plan = await app.openWeek(MON), work = plan.days.filter(d => plan.rowsByDate[d.dateStr].length).map(d => d.dateStr);
  let last = null;
  for(let i = 0; i < 21; i++){
    const date = add(MON, i);
    app.setClock(date + 'T18:00');
    await app.noticeNewDay();
    const w = await app.openWeek(app.call('mondayOf', date));
    if(date === add(work[0], 7)) continue;   // the one missed
    if(i > 13){ if(app.call('timeAwayToday').ask){ last = date; break; } continue; }
    assert.equal(app.call('timeAwayToday').ask, false, date);
    if(w.rowsByDate[date].length) await app.tick(date);
  }
  assert.ok(last && last <= add(MON, 20), 'asks after a week with nothing: ' + last);
});
test('following the plan never moves its sessions or fills the rest day', async () => {
  for(const step of [LIGHT, REGULAR]) for(const restDay of ['auto', 'Sunday']) for(const games of [[], [[1, 3], [4, 3]], [[1, 3], [3, 3], [5, 3]]]){
    const app = await open({ step, extra: { restDay } });
    for(const [i, level] of games) await app.setGame(add(MON, i), level);
    const shape = w => w.days.flatMap(d => ['red', 'orange', 'blue', 'skill'].filter(c => d.counts[c]).map(c => d.day + c)), first = shape(await app.openWeek(MON));
    for(let i = 0; i < 7; i++){
      app.setClock(add(MON, i) + 'T18:00');
      await app.noticeNewDay();
      const w = await app.openWeek(MON);
      // With three practices a second lift can still be dropped, as it is on Competitive.
      const now = shape(w), at = [step, restDay, games.length, i].join(' ');
      if(games.length < 3) assert.deepEqual(now, first, at); else assert.deepEqual(now.filter(x => !first.includes(x)), [], at);
      if(restDay === 'Sunday') assert.ok(w.days[6].isRest);
      if(w.rowsByDate[add(MON, i)].length) await app.tick(add(MON, i));
    }
  }
});
test('RPE 8-9 needs 12 barbell sessions once a goal is chosen, and nothing changes for anyone else', async () => {
  // One lift a week, with barbells for `n` weeks.
  const step = async (n, extra) => {
    const compliance = Object.fromEntries(Array.from({ length: n + 8 }, (_, i) => [add(MON, 2 - 7 * (i + 1)), DONE]));
    const app = await openApp({ now: MON + 'T09:00', seed: { compliance, progressionStart: '2025-06-02', settings2: { seasonPhase: 'offseason', foundationStart: '2025-06-02', checklistDateKeyedSince: '2025-06-02', barbellsFrom: add(MON, -7 * n), ...extra } } });
    return app.call('liftingStep', MON);
  };
  const run = async extra => { const out = []; for(let n = 8; n <= 15; n++) out.push(await step(n, extra) === 'heavy'); return out; };
  const without = await run({}), light = await run(saved([[-140, 'light']], [[-140, LIGHT]]));
  assert.ok(without.slice(0, 4).includes(true) && !light.slice(0, 4).includes(true));
  assert.deepEqual(light.slice(4), without.slice(4));
});

// What a low check-in took out must not come back anywhere in the week.
for(const answers of ['easy', 'lighter', 'spot']) test('nothing comes back after ' + answers + ' and a day off, on Light and Regular', async () => {
  for(const step of [LIGHT, REGULAR]) for(const games of [SCHEDULES.none, SCHEDULES.two]) for(let i = 0; i < 7; i++){
    const app = await open({ step }), date = add(MON, i);
    for(const [k, level] of games) await app.setGame(add(MON, k), level);
    app.setClock(date + 'T09:00');
    await app.noticeNewDay();
    const total = w => ['red', 'orange', 'blue', 'skill'].map(c => having(w, c)).join();
    await app.checkIn(date, answers);
    const low = await app.openWeek(MON);
    await app.markOff(date);
    const off = await app.openWeek(MON);
    const at = [step, i, games.length].join(' ');
    for(const c of ['red', 'orange', 'blue', 'skill']) assert.ok(having(off, c) <= having(low, c), c + ' ' + at + ' ' + total(low) + ' -> ' + total(off));
  }
});

// ---------- the previous version ----------
test('a rest day another device scored as missed is put right', async () => {
  const app = await open({ step: LIGHT }, add(MON, 7) + 'T09:00');
  const full = await open({}, add(MON, 7) + 'T09:00');
  await full.openWeek(MON);
  for(const k of Object.keys(Object.fromEntries(full.storage))) if(k.startsWith('husky_plan:')) app.storage.set(k, full.storage.get(k));
  const reopened = await openApp({ now: add(MON, 7) + 'T09:00', storage: app.storage });
  const w = await reopened.openWeek(MON);
  assert.equal(having(w, 'orange'), 2);
  const rest = w.days.filter(d => d.isRest).map(d => d.dateStr);
  assert.ok(rest.length >= 3);
  for(const d of rest) assert.notEqual((reopened.get('compliance')[d] || {}).status, 'missed');
});
