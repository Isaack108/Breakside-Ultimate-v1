'use strict';
// The lifting steps after the first lifts: when barbells are offered and start, how hard they
// get, what limits and going back do, and how they join up with Advanced. The rules are change
// 14 (option B) in docs/research/change-plan.md.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-03-02', WED = '2026-03-04', FRI = '2026-03-06';
const EVERY = ['lift_squat', 'lift_hinge', 'lift_push', 'lift_pull'];
const FIRST = [['o23', 'o25', 'o27', 'o9'], ['o24', 'o1', 'o28', 'o29']], BARBELL = [['o2', 'o31', 'o10', 'o8'], ['o4', 'o1', 'o28', 'o9']];

// The app on Monday 2 March 2026 with a lifting day on each of these dates, all ticked.
async function openWith(dates, settings = {}, extra = {}){
  const app = await openApp({ now: MON + 'T09:00', seed: { settings2: settings, progressionStart: '2025-06-02', ...extra } });
  app.set('settings.foundationStart', '2025-06-02');
  app.set('settings.checklistDateKeyedSince', '2025-06-02');
  app.set('compliance', Object.fromEntries(dates.map(d => [d, { p: 6, d: 6, status: 'complete', op: 4, od: 4 }])));
  app.call('clearProgressionMemo');
  return app;
}
// One lifting day a week for the `n` weeks before 2 March, the latest last.
const weeksBefore = n => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 2, 4 - 7 * (n - i))).toISOString().slice(0, 10));
// A player who has had barbells for `n` weeks, with 8 sessions before them.
const onBarbells = (n, settings, extra) => {
  const all = weeksBefore(n + 8), start = new Date(Date.UTC(2026, 2, 2 - 7 * n)).toISOString().slice(0, 10);
  return openWith(all, { barbellsFrom: start, ...settings }, extra);
};
const liftRows = (w, date) => w.rowsByDate[date].filter(r => r.color === 'orange');
const ids = (w, date) => liftRows(w, date).map(r => r.ex.id);
const liftDays = w => w.days.map(d => ids(w, d.dateStr)).filter(x => x.length);
const doses = (w, date) => Object.fromEntries(liftRows(w, date).map(r => [r.ex.id, r.ex.vol]));
const effort = (app, w, date) => app.call('liftTarget', w.days.find(d => d.dateStr === date)).label;

// ---------- the sessions ----------
test('two lifts a week alternate two sessions of a squat, a hinge, a push and a pull', async () => {
  const first = await openWith([]), barbells = await onBarbells(2);
  // Week 4 of the wave has shorter days: the push is on one and the pull on the other.
  const short = days => [days[0].slice(0, 3), [days[1][0], days[1][1], days[1][3]]];
  for(const m of [MON, '2026-03-09', '2026-03-16', '2026-03-23']) for(const [app, days] of [[first, FIRST], [barbells, BARBELL]]){
    const w = await app.openWeek(m);
    assert.deepEqual(liftDays(w), w.progWeek === 4 ? short(days) : days, m);
  }
  const w = await first.openWeek(MON);
  assert.deepEqual(liftRows(w, WED).map(r => r.catKey), EVERY);
  assert.deepEqual(liftRows(w, WED).map(r => r.orderIndex), [1, 2, 3, 4]);
});

test('over 81 schedules, a week with one lift is the same four lifts, and a week with two trains every kind', async () => {
  const seen = { one: 0, two: 0 };
  await Promise.all(['preseason', 'inseason'].map(async phase => {
    const app = await openWith([], { seasonPhase: phase });
    for(let n = 0; n < 81; n++){
      const games = [1, 3, 5, 6].map((i, k) => [app.call('addDays', MON, i), [0, 3, 4][Math.floor(n / 3 ** k) % 3]]);
      for(const [date, level] of games) await app.setGame(date, level);
      const w = await app.openWeek(MON), days = liftDays(w), about = phase + ' ' + games.map(g => g[1]).join('/');
      const units = w.days.map(d => d.counts.orange).filter(Boolean);
      if(days.length === 1){
        seen.one++;
        assert.deepEqual(days[0], units[0] >= 2 ? FIRST[0] : FIRST[0].slice(0, 2), about);
      } else if(days.length === 2){
        seen.two++;
        const kinds = new Set(days.flat().map(id => app.call('liftKindOf', id)));
        if(units[0] + units[1] >= 4) assert.deepEqual(EVERY.filter(k => !kinds.has(k)), [], about);
        assert.ok(kinds.has('lift_squat') && kinds.has('lift_hinge'), about);
      }
    }
  }));
  assert.ok(seen.one > 20 && seen.two > 20, JSON.stringify(seen));
});

test('no core lifts or carries before Advanced, and Advanced is as it was', async () => {
  const app = await openWith([], { tier: 'advanced', tierUnlockedAt: '2025-12-01' });
  assert.deepEqual(liftDays(await app.openWeek(MON)), [['o20', 'o4', 'o8', 'o10', 'o12', 'o14'], ['o21', 'o5', 'o9', 'o11', 'o13', 'o15']]);
  assert.equal(app.call('canChooseBarbells'), false);
  assert.equal(app.call('liftingStepsHtml'), '');
});

// ---------- the steps ----------
test('barbells: four light weeks, a wave at RPE 8 at most, then RPE 8-9 in week 3', async () => {
  const app = await onBarbells(0), seen = [];
  app.set('settings.barbellsFrom', MON);
  app.set('settings.seasonPhase', 'offseason');
  let monday = MON;
  for(let i = 0; i < 13; i++){
    const w = await app.openWeek(monday), wed = app.call('addDays', monday, 2);
    seen.push([w.progWeek, app.call('liftingStep', monday), effort(app, w, wed), doses(w, wed).o2].join(' '));
    const next = app.call('addDays', monday, 7);
    await app.liveThrough(monday, next, r => r.color === 'orange');
    monday = next;
  }
  const wave = seen.map(s => s.split(' ')[0]).join('');
  assert.deepEqual(seen.slice(0, 4).map(s => s.slice(2)), Array(4).fill('learn RPE 6-7 3x8'));
  const later = seen.slice(4).map(s => s.split(' '));
  assert.match(wave.slice(4), /3.*3/, 'two heavy weeks after the light ones: ' + wave);
  let heavy = 0;
  later.forEach(([week, step, , label, vol]) => {
    assert.equal(vol, '3x6');
    if(week === '3') assert.equal(label, heavy++ ? '8-9' : '7-8', 'week 3 number ' + heavy);
    else assert.equal(label, week === '2' ? '7-8' : '6-7', step);
  });
});

test('the doses of barbell lifts, and in-season effort that stays at RPE 7-8', async () => {
  const learning = await onBarbells(1), after = await onBarbells(12, { seasonPhase: 'inseason' });
  const a = await learning.openWeek(MON), b = await after.openWeek(MON);
  assert.deepEqual(liftRows(a, WED).map(r => r.ex.vol), ['3x8', '3x8', '3x8', '3x8']);
  assert.equal(effort(learning, a, WED), 'RPE 6-7');
  const wave = [];
  for(const m of [MON, '2026-03-09', '2026-03-16', '2026-03-23']){
    const w = await after.openWeek(m), day = w.days.find(d => d.counts.orange > 0);
    wave.push(effort(after, w, day.dateStr));
    assert.equal(doses(w, day.dateStr).o2, '3x6');
  }
  assert.deepEqual(wave, Array(4).fill('RPE 7-8'));
  assert.ok(b.days.length);
});

test('tournaments that pause the wave do not let RPE 8-9 in before a whole wave is done', async () => {
  // Lifting every week, but tournaments hold the wave at week 2 for three of them.
  const events = [2, 3, 4].map(n => ({ id: 'e' + n, name: 'T', type: 'Tournament', start: weeksBefore(n)[0], end: weeksBefore(n)[0], prepDays: 1, recoveryDays: 0 }));
  const app = await onBarbells(9, { seasonPhase: 'offseason' }, { events });
  assert.deepEqual([app.call('getProgressionWeek', MON), app.call('liftingStep', MON)], [3, 'steady']);
  const clear = await onBarbells(10, { seasonPhase: 'offseason' });
  assert.deepEqual([clear.call('getProgressionWeek', MON), clear.call('liftingStep', MON)], [3, 'heavy']);
});

// ---------- the question ----------
test('Today asks after 8 lifting sessions, and not on a cut-back day, with a leg limit or while easing back', async () => {
  const asks = async (n, set) => {
    const app = await openWith(weeksBefore(n));
    if(set) await set(app);
    const d = (await app.openWeek(MON)).days[0];
    return app.call('barbellsCardHtml', d) !== '';
  };
  assert.deepEqual([await asks(7), await asks(8)], [false, true]);
  assert.equal(await asks(8, app => app.checkIn(MON, 'lighter')), false);
  assert.equal(await asks(8, app => app.setLimits({ areas: { squat: 'easy' } })), false);
  assert.equal(await asks(8, app => app.setLimits({ areas: {}, skipEx: ['o23'] })), false);
  assert.equal(await asks(8, app => app.setLimits({ areas: { throwing: 'skip' } })), true, 'a sore finger does not matter');
  const away = await openWith(weeksBefore(12).slice(0, 8));
  assert.equal(away.call('barbellsCardHtml', (await away.openWeek(MON)).days[0]), '', 'four weeks away');
  assert.match(away.call('liftingStepsHtml'), /eased back in/);
  assert.doesNotMatch(away.call('liftingStepsHtml'), /data-barbells/);
});

test('the answers: yes starts on Monday, not yet asks in two weeks, and no barbells stops asking and drops the trap bar', async () => {
  const open = () => openWith(weeksBefore(8));
  const yes = await open();
  await yes.call('answerBarbells', 'yes');
  assert.equal(yes.call('barbellsStart'), '2026-03-09');
  assert.deepEqual(liftDays(await yes.openWeek(MON)), FIRST, 'this week stays as it is');
  assert.deepEqual(liftDays(await yes.openWeek('2026-03-09')), BARBELL);
  assert.equal(yes.stored('settings2').barbellsFrom, '2026-03-09');

  const later = await open(), due = (app, date) => { app.setClock(date + 'T09:00'); return app.noticeNewDay().then(() => app.openWeek(app.call('mondayOf', date))).then(w => app.call('barbellsDue', w.days.find(d => d.dateStr === date))); };
  await later.call('answerBarbells', 'later');
  assert.deepEqual(liftDays(await later.openWeek('2026-03-09')), FIRST);
  assert.equal(later.get('settings').barbellsAsked, '2026-03-16');
  assert.equal(await due(later, '2026-03-04'), false);

  const never = await open();
  await never.call('answerBarbells', 'never');
  assert.deepEqual(liftDays(await never.openWeek(MON)), [FIRST[0], ['o24', 'o25', 'o28', 'o29']]);
  assert.equal(never.call('barbellsCardHtml', (await never.openWeek(MON)).days[0]), '');
  assert.match(never.call('liftingStepsHtml'), /data-barbells="yes"/, 'the Athlete tab still offers them');
});

test('nobody who has not answered gets a barbell squat, RDL or pull-up, planned or offered', async () => {
  for(const tier of ['foundation', 'build']){
    const app = await openWith(weeksBefore(20), { tier, buildSince: tier === 'build' ? '2026-01-05' : null });
    for(const m of [MON, '2026-03-09', '2026-03-16', '2026-03-23']){
      const w = await app.openWeek(m);
      for(const d of w.days) for(const r of liftRows(w, d.dateStr)){
        const offered = app.call('swapList', d, r, true).map(ex => ex.id);
        for(const id of [r.ex.id, ...offered]) assert.ok(app.call('isFirstLift', id), tier + ' ' + d.dateStr + ' ' + id);
        assert.ok(offered.length > 1);
      }
    }
  }
});

// ---------- when they start ----------
test('a tournament or a leg limit added after the answer still holds barbells back', async () => {
  const start = async (then, monday = '2026-03-09') => {
    const app = await openWith(weeksBefore(8));
    await app.call('answerBarbells', 'yes');
    await then(app);
    return [app.call('barbellsStart'), app.call('liftingStep', monday)];
  };
  // One in the week itself, one the week after, and one far enough away.
  assert.deepEqual(await start(app => app.addEvent({ start: '2026-03-14', end: '2026-03-15' })), ['2026-03-23', 'later']);
  assert.deepEqual(await start(app => app.addEvent({ start: '2026-03-21', end: '2026-03-22' })), ['2026-03-30', 'later']);
  assert.deepEqual(await start(app => app.addEvent({ start: '2026-04-04', end: '2026-04-05' })), ['2026-03-09', 'learn']);
  assert.equal((await start(app => app.setLimits({ areas: { hinge: 'easy' } })))[1], 'later');
  const app = await openWith(weeksBefore(8), { barbellsFrom: MON });
  await app.setLimits({ areas: { squat: 'skip' } });
  await app.setLimits({ areas: {} });
  assert.deepEqual([MON, '2026-03-09'].map(m => app.call('liftingStep', m)), ['later', 'learn'], 'the week a limit was cleared stays on the first lifts');
  assert.equal(app.call('barbellsStart'), '2026-03-09');
});

test('once a barbell squat or hinge is ticked they carry on through a tournament and a limit', async () => {
  const app = await openWith(weeksBefore(8), { barbellsFrom: MON });
  await app.liveThrough(MON, WED, r => r.color === 'orange');
  await app.addEvent({ start: '2026-03-14', end: '2026-03-15' });
  await app.setLimits({ areas: { squat: 'easy' } });
  assert.equal(app.call('liftingStep', '2026-03-09'), 'learn');
  const wed = liftRows(await app.openWeek(MON), WED);
  assert.deepEqual(wed.map(r => r.ex.id), ['o23', 'o31', 'o10', 'o8'], 'a goblet squat stands in');
  assert.ok(wed.every(r => app.stored('check:' + WED).includes(r.slotKey)), 'and nothing ticked is lost');
});

test('a week of goblet squats and glute bridges under a limit is not a barbell week', async () => {
  const weeks = async ticks => {
    const app = await openWith(weeksBefore(8), {}, ticks ? { 'check:2026-02-25': ticks } : {});
    return app.call('barbellWeeks', '2026-02-23', MON);
  };
  const app = await openWith([]);
  assert.deepEqual(await weeks(null), ['2026-02-23'], 'a score alone counts');
  assert.deepEqual(await weeks(['Wednesday:orange:lift_squat:0', 'Wednesday:orange:lift_push:0']), ['2026-02-23']);
  assert.deepEqual(await weeks(['Wednesday:orange:lift_squat:0:first', 'Wednesday:orange:lift_push:0']), []);
  const slot = (kind, id) => app.call('liftSlot', 'Wednesday', kind, id, 'learn');
  assert.deepEqual([slot('lift_squat', 'o2'), slot('lift_squat', 'o23'), slot('lift_hinge', 'o1'), slot('lift_hinge', 'o26'), slot('lift_push', 'o28')],
    ['Wednesday:orange:lift_squat:0', 'Wednesday:orange:lift_squat:0:first', 'Wednesday:orange:lift_hinge:0', 'Wednesday:orange:lift_hinge:0:first', 'Wednesday:orange:lift_push:0']);
});

test('barbells start on a Monday: not midweek when easing back ends, or a tournament is deleted', async () => {
  // Lives four weeks from a given gap, ticking everything from `start`, and says what each week had.
  const steps = async (dates, settings, start, change) => {
    const app = await openWith(dates, { barbellsFrom: '2026-02-09', seasonPhase: 'offseason', ...settings }), seen = {};
    for(let i = 0, d = MON; i < 42; i++, d = app.call('addDays', d, 1)){
      app.setClock(d + 'T18:00');
      await app.noticeNewDay();
      if(change) await change(app, d);
      const monday = app.call('mondayOf', d), w = await app.openWeek(monday);
      if(ids(w, d).length) (seen[monday] = seen[monday] || new Set()).add(app.call('onBarbells', w.days.find(x => x.dateStr === d).lifts) ? 'barbells' : 'first');
      if(d >= start) await app.tick(d);
    }
    return Object.values(seen).map(x => [...x].join('+'));
  };
  const away = weeksBefore(14).slice(0, 11), recent = weeksBefore(12);
  for(const start of ['2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06']){
    const weeks = await steps(away, {}, start);
    assert.ok(!weeks.includes('first+barbells') && weeks.includes('barbells'), start + ': ' + weeks);
  }
  const hurt = await steps(recent, { barbellsFrom: MON, timeAway: { '2026-03-01': { why: 'injured', days: 3, asked: true } } }, MON);
  assert.deepEqual(hurt.slice(0, 2), ['first', 'barbells'], 'accelerations on Monday end the injury, but not the week');
  const deleted = await steps(recent, { barbellsFrom: MON }, MON, async (app, d) => {
    if(d === MON) await app.addEvent({ start: '2026-03-14', end: '2026-03-15' });
    if(d === '2026-03-05') app.set('events', []);
  });
  assert.deepEqual(deleted.slice(0, 2), ['first', 'barbells']);
});

test('sessions done with goblet squats and dumbbells swapped in are not barbell weeks', async () => {
  const weeks = async (ticks, swaps) => {
    const app = await openWith(weeksBefore(8), {}, { 'check:2026-02-25': ticks, 'swap:2026-02-25': swaps });
    await app.call('loadReturnHistory');
    return app.call('barbellWeeks', '2026-02-23', MON).length;
  };
  const S = 'Wednesday:orange:lift_squat:0', H = 'Wednesday:orange:lift_hinge:0';
  assert.equal(await weeks([S, H], {}), 1);
  assert.equal(await weeks([S, H], { [S]: 'o23', [H]: 'o25' }), 0);
  assert.equal(await weeks([S, H], { [S]: 'o23', [H]: 'o1' }), 1, 'the trap bar is one');
  assert.equal(await weeks([S + ':first'], { [S + ':first']: 'o2' }), 1);
  assert.equal(await weeks([H + ':first'], { [H + ':first']: 'o1' }), 0, 'but not during the first lifts, which have it too');
});

test('a day locked for the heavy week gets easier if the wave slips before it comes', async () => {
  const app = await onBarbells(8, { seasonPhase: 'offseason' });
  const heavy = [0, 1, 2, 3].map(k => app.call('addDays', MON, 7 * k)).find(m => app.call('liftingStep', m) === 'heavy');
  const w = await app.openWeek(heavy), day = w.days.find(d => d.counts.orange > 0), date = day.dateStr;
  await app.call('lockDay', date, day, w.rowsByDate[date]);
  assert.equal(effort(app, await app.openWeek(heavy), date), 'RPE 8-9');
  app.setClock(date + 'T09:00');
  await app.noticeNewDay();
  assert.equal(app.call('liftingStep', date), 'light');
  assert.equal(effort(app, await app.openWeek(heavy), date), 'RPE 6-7');
  await app.tick(date);
  app.setClock(app.call('addDays', date, 1) + 'T09:00');
  await app.noticeNewDay();
  await app.openWeek(heavy);
  assert.equal(app.stored('plan:' + date).lifts, 'light', 'and is kept as it was done');
});

test('ticking a locked day keeps what it shows, whatever happens to the plan after', async () => {
  const app = await openWith(weeksBefore(12), { barbellsFrom: MON, seasonPhase: 'offseason' });
  app.setClock(WED + 'T09:00');
  await app.noticeNewDay();
  let w = await app.openWeek(MON);
  await app.call('lockDay', WED, w.days[2], w.rowsByDate[WED]);
  assert.deepEqual(ids(w, WED), BARBELL[0]);
  await app.addEvent({ start: '2026-03-14', end: '2026-03-15' });
  assert.deepEqual(ids(await app.openWeek(MON), WED), FIRST[0]);
  await app.tick(WED, r => r.color === 'orange');
  app.set('events', []);
  w = await app.openWeek(MON);
  assert.deepEqual(ids(w, WED), FIRST[0]);
  assert.ok(liftRows(w, WED).every(r => app.stored('check:' + WED).includes(r.slotKey)));
  assert.deepEqual(ids(w, FRI), FIRST[1], 'and barbells wait for Monday');
});

test('going back never changes a past day, even one that is not settled yet', async () => {
  const app = await onBarbells(10, { seasonPhase: 'offseason' });
  app.setClock(WED + 'T18:00');
  await app.noticeNewDay();
  await app.tick(WED, r => ['o2', 'o31'].includes(r.ex.id));
  const before = doses(await app.openWeek(MON), WED), label = effort(app, await app.openWeek(MON), WED);
  app.setClock('2026-03-05T09:00');
  app.call('setToday', new Date('2026-03-05T09:00'));
  await app.call('answerBarbells', 'back');
  const w = await app.openWeek(MON);
  assert.deepEqual([doses(w, WED), effort(app, w, WED)], [before, label]);
});

// ---------- limits ----------
test('"this hurts" takes out the harder lifts of a kind, and on a barbell lift all of that kind', async () => {
  const out = async (settings, hurt) => {
    const app = await openWith(weeksBefore(20), settings), kinds = app.get('EXERCISES').orange.filter(c => c.placed).flatMap(c => c.list.map(ex => ex.id));
    await app.setLimits({ areas: {}, skipEx: [hurt] });
    return [...new Set(kinds)].filter(id => app.call('exerciseBlocked', { id })).sort();
  };
  const barbells = { barbellsFrom: '2025-12-01' };
  assert.deepEqual(await out({}, 'o23'), ['o2', 'o23', 'o24', 'o3', 'o4', 'o6', 'o7']);
  assert.deepEqual(await out({}, 'o1'), ['o1', 'o31', 'o5']);
  assert.deepEqual(await out(barbells, 'o2'), ['o2', 'o3', 'o4', 'o6', 'o7']);
  assert.deepEqual(await out(barbells, 'o31'), ['o1', 'o31', 'o5'], 'the trap bar goes too');
  const old = { tier: 'advanced', tierUnlockedAt: '2025-12-01' };
  assert.deepEqual(await out(old, 'o2'), ['o2', 'o3', 'o4', 'o6', 'o7'], 'in Advanced since before the steps too');
  assert.deepEqual(await out(old, 'o20'), ['o2', 'o3', 'o4', 'o6', 'o7'], 'and after a squat and jump pair');
  const app = await onBarbells(6);
  await app.setLimits({ areas: {}, skipEx: ['o2'] });
  assert.deepEqual(liftDays(await app.openWeek(MON)), [['o23', 'o31', 'o10', 'o8'], ['o24', 'o1', 'o28', 'o9']]);
});

test('a barbell lift that hurts stays protected when Advanced\'s lifts start, pairs included', async () => {
  const player = async (skip, extra = {}) => {
    const app = await onBarbells(16, { tier: 'advanced', tierUnlockedAt: '2026-02-23', liftsByStep: true, seasonPhase: 'offseason', ...extra });
    await app.setLimits({ areas: {}, skipEx: [skip] });
    assert.equal(app.call('liftingStep', MON), 'advanced');
    const planned = [];
    for(const m of [MON, '2026-03-09', '2026-03-16', '2026-03-23']) planned.push(...liftDays(await app.openWeek(m)).flat());
    return planned;
  };
  const none = (planned, ids) => assert.deepEqual(planned.filter(id => ids.includes(id)), []);
  none(await player('o2'), ['o2', 'o3', 'o4', 'o6', 'o7', 'o20', 'o22']);
  none(await player('o31'), ['o1', 'o5', 'o31', 'o21']);
});

test('Easier leaves a light lift of every kind', async () => {
  for(const app of [await openWith([]), await onBarbells(6)]){
    for(const [area, id] of [['squat', 'o23'], ['hinge', 'o26'], ['push', 'o27'], ['pull', 'o9']]){
      app.set('settings.limits', { areas: { [area]: 'easy' } });
      const w = await app.openWeek(MON);
      assert.ok(liftDays(w)[0].includes(id), area + ': ' + liftDays(w)[0]);
      assert.equal(liftDays(w)[0].length, 4, area);
    }
  }
});

// ---------- going back ----------
test('going back puts first lifts in place of what is not ticked, on started and locked days too', async () => {
  const app = await onBarbells(6);
  app.setClock(WED + 'T18:00');
  await app.noticeNewDay();
  await app.tick(WED, r => r.ex.id === 'o2');
  const w = await app.openWeek(MON);
  await app.call('lockDay', FRI, w.days[4], w.rowsByDate[FRI]);
  await app.call('answerBarbells', 'back');
  await app.call('refreezeLiveDays');
  const after = await app.openWeek(MON);
  assert.deepEqual(ids(after, WED).slice().sort(), ['o2', 'o25', 'o27', 'o9'].sort(), 'the ticked squat stays, and is the squat');
  assert.deepEqual(ids(after, FRI), FIRST[1]);
  const plan = app.stored('plan:' + FRI);
  assert.equal(plan.lifts, 'later');
  assert.ok(plan.rows.filter(r => r.color === 'orange').every(r => r.slotKey.endsWith(':first')));
  assert.equal(app.get('settings').barbellsAsked, '2026-03-18');
  // Starting again starts with the light weeks.
  await app.call('answerBarbells', 'yes');
  assert.equal(app.call('liftingStep', '2026-03-09'), 'learn');
});

test('finished days keep their lifts and doses after going back, and after a reload', async () => {
  const app = await onBarbells(6);
  await app.liveThrough(MON, '2026-03-05', () => true);
  const before = doses(await app.openWeek(MON), WED);
  assert.deepEqual(Object.keys(before), BARBELL[0]);
  await app.call('answerBarbells', 'back');
  assert.deepEqual(doses(await app.openWeek(MON), WED), before);
  const again = await openApp({ now: '2026-03-05T19:00', storage: app.storage });
  assert.deepEqual(doses(await again.openWeek(MON), WED), before);
});

// ---------- Build and Advanced ----------
test('stages do not change the steps: Build has the same lifts as Foundation', async () => {
  for(const tier of ['foundation', 'build']) assert.deepEqual(liftDays(await (await onBarbells(6, { tier, buildSince: '2026-01-05' })).openWeek(MON)), BARBELL, tier);
});

test('unlocking Advanced later keeps the four lifts until eight barbell weeks and a whole wave are done', async () => {
  const step = async n => (await onBarbells(n, { tier: 'advanced', tierUnlockedAt: '2026-02-23', liftsByStep: true, seasonPhase: 'offseason' })).call('liftingStep', MON);
  assert.deepEqual([await step(0), await step(3)], ['learn', 'learn']);
  assert.ok(['light', 'steady'].includes(await step(6)));
  assert.equal(await step(16), 'advanced');
  const none = await openWith(weeksBefore(20), { tier: 'advanced', liftsByStep: true });
  assert.deepEqual(liftDays(await none.openWeek(MON)), FIRST, 'never on barbells');
  assert.equal(none.call('barbellsDue', (await none.openWeek(MON)).days[0]), true, 'and still asked');
});

test('someone who trained in Advanced keeps barbells when they go back a stage, and their weeks count', async () => {
  const app = await openWith(weeksBefore(20), { tier: 'advanced', tierUnlockedAt: '2025-12-01', seasonPhase: 'offseason' });
  let w = await app.openWeek(MON);
  await app.call('lockDay', FRI, w.days[4], w.rowsByDate[FRI]);
  await app.call('goBackTo', 'build');
  assert.deepEqual(liftDays(await app.openWeek(MON)), BARBELL, 'the locked day too');
  assert.notEqual(app.call('liftingStep', MON), 'learn');
  app.call('liftByStep');
  app.set('settings.tier', 'advanced');
  assert.equal(app.call('liftingStep', MON), 'advanced', 'and nothing to repeat when they come back');
  // Unlocked on a device that is still on the version before the steps, which can't say so.
  const other = await openWith(weeksBefore(20), { tier: 'advanced', tierUnlockedAt: '2026-02-23', barbellsFrom: null });
  assert.equal(other.call('liftingStep', MON), 'later');
  const barely = await openWith(weeksBefore(3), { tier: 'build', advancedBefore: [{ from: '2026-02-02', to: '2026-02-23' }] });
  assert.equal(barely.call('barbellsAgreed'), null, 'an old override with hardly any lifting does not');
});
