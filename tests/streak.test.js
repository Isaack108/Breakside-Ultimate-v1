'use strict';
// The streak and the training score: which weeks are on plan, which are held, and that being ill, hurt, away or at a
// tournament never costs anything. The rules are in docs/training-principles.md ("Streak and training score").

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-03-02', TUE = '2026-03-03', WED = '2026-03-04', THU = '2026-03-05', FRI = '2026-03-06', SAT = '2026-03-07', SUN = '2026-03-08';
const NEXT_MON = '2026-03-09', NEXT_SUN = '2026-03-15', THIRD_MON = '2026-03-16';
const MEDIUM = 3, WEEK = [MON, TUE, WED, THU, FRI, SAT, SUN];
const LONG_AGO = { foundationStart: '2025-12-01', checklistDateKeyedSince: '2025-12-01', plansSince: '2025-12-01' };

const open = (settings2 = {}, now = MON, more = {}) => openApp({ now: now + 'T09:00', seed: { settings2, ...more } });
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
const plus = (app, n, from = MON) => app.call('addDays', from, n);
const now = app => app.call('mondayOf', app.get('todayStr'));
// Reads through the app's own week, as a screen would.
const read = async (app, code) => {
  const data = await app.openWeek(now(app));
  return app.call(code, { dates: data.days.map(d => d.dateStr), week: data, rowsByDate: data.rowsByDate });
};
const streakOf = app => read(app, 'streakNow');
const weekOf = app => read(app, 'thisWeek');
const scoreOf = (app, ...on) => app.call('trainingScore', ...on);

// ---------- the rules, from saved scores ----------
const NOTHING = { p: 0, d: 0, status: 'none', op: 0, od: 0, sp: 0, sd: 0, vp: 0, vd: 0 };
const OFF = { ...NOTHING, status: 'off' };
// A training day with this many of its lifts done, a practice with this much of its warm-up, and a day at a tournament's edge.
const lifts = (d, p) => ({ ...NOTHING, p, d, status: d === p ? 'complete' : d ? 'partial' : 'missed', op: p, od: d });
const practice = (d, p) => ({ ...NOTHING, p: 2, d: 2, status: 'played', vp: p, vd: d });
const DONE = lifts(4, 4), MISSED = lifts(0, 4);
// Weeks of saved scores from MON on, seven a week with gaps filled in, opened the Monday after the last one.
async function after(weeks, { settings2 = {}, more = {} } = {}){
  const app = await open({ ...LONG_AGO, ...settings2 }, MON, more), saved = {};
  weeks.forEach((days, w) => { for(let i = 0; i < 7; i++) if(days[i] !== null) saved[plus(app, 7 * w + i)] = days[i] || NOTHING; });
  app.setClock(plus(app, 7 * weeks.length) + 'T09:00');
  app.run('setToday(new Date())', 'setToday');
  app.set('compliance', saved);
  for(const date of Object.keys(saved)) await app.call('loadReadiness', date);   // as starting the app does
  return app;
}
const results = app => app.run('weeksBefore(mondayOf(todayStr)).map(w => w.result)', 'weeksBefore');
const result = async (days, more) => (await results(await after([days], more)))[0];

test('a week is on plan at 75% of what it expected', async () => {
  // Three days missed or under half done, so only the share can carry it.
  const week = big => [lifts(big, 30), lifts(0, 5), lifts(0, 5)];
  assert.equal(await result(week(30)), 'on', '30 of 40');
  assert.equal(await result(week(29)), 'missed', '29 of 40');
});

test('or with no more than one training day missed, and at least one done', async () => {
  assert.equal(await result([DONE, MISSED]), 'on', 'one of a Light week\'s two');
  assert.equal(await result([DONE, MISSED, DONE]), 'on');
  assert.equal(await result([DONE, MISSED, MISSED]), 'missed');
  assert.equal(await result([MISSED]), 'missed', 'the only one');
});

test('a day is done from half of its work, and missed under that', async () => {
  assert.equal(await result([lifts(2, 4), MISSED]), 'on');
  assert.equal(await result([lifts(1, 4), MISSED]), 'missed');
  assert.equal(await result([lifts(1, 4)]), 'missed');
});

test('a practice nobody ticked is neither done nor missed, and its effort says that it was played', async () => {
  assert.equal(await result([DONE, practice(0, 7), practice(0, 7), MISSED]), 'on', 'one training day missed');
  assert.equal(await result([practice(0, 7), practice(0, 7), MISSED]), 'held', 'the app can\'t see whether they were played');
  assert.equal(await result([practice(0, 7), practice(0, 7), MISSED, MISSED]), 'missed');
  assert.equal(await result([practice(4, 7), MISSED]), 'on', 'most of its warm-up was ticked');
  const more = { ['readiness:' + MON]: { logged: false, sessionRpe: 6 } };
  assert.equal(await result([practice(0, 7), practice(0, 7), MISSED], { more }), 'on');
});

test('a day with only Prevention, such as before conditioning, is no training day to miss, and doing it is none done', async () => {
  const ankles = d => ({ ...NOTHING, p: 2, d, status: d ? 'complete' : 'missed', vp: 1, vd: d });
  assert.equal(await result([DONE, MISSED, ankles(0), ankles(0)]), 'on');
  assert.equal(await result([MISSED, ankles(1)]), 'missed');
  assert.equal(await result([ankles(1), ankles(1), ankles(1), ankles(0)]), 'on', 'with limits on everything else, its share still counts');
  assert.equal(await result([ankles(0), ankles(0)]), 'held');
  // Nor does it end the cover of an illness.
  const more = { ['readiness:' + MON]: { logged: true, feel: 1, freshness: 4, cause: 'ill' } };
  assert.equal(await result([undefined, ankles(1), MISSED, MISSED, MISSED], { more }), 'on');
  assert.equal(await result([undefined, DONE, MISSED, MISSED, MISSED], { more }), 'missed');
});

test('one missed day never ends the streak when the rest of the week was excused', async () => {
  assert.equal(await result([MISSED, OFF]), 'held', 'a day off');
  assert.equal(await result([MISSED, undefined], { more: { ['readiness:' + TUE]: { logged: true, feel: 1, freshness: 4, cause: 'neither' } } }), 'held', 'an Easy day');
  assert.equal(await result([MISSED, { ...lifts(0, 4), win: true }]), 'held', 'a taper');
  assert.equal(await result([MISSED, MISSED, OFF, OFF, OFF]), 'missed');
});

test('a week with nothing expected holds the streak: it neither grows nor ends', async () => {
  const good = [DONE, undefined, DONE], idle = [];
  for(const [name, week] of [['rest days', idle], ['days off', [OFF, OFF, OFF, OFF, OFF, OFF, OFF]], ['never opened', Array(7).fill(null)]]){
    const app = await after([good, good, week]);
    assert.deepEqual(await results(app), ['on', 'on', 'held'], name);
    assert.equal(await streakOf(app), 2, name);
  }
  assert.equal(await streakOf(await after([good, good, [MISSED, undefined, MISSED], good])), 1, 'a missed week starts it again');
  assert.equal(await streakOf(await after([good, good, [MISSED, undefined, MISSED]])), 0);
});

test('a day off never costs anything, whatever the rest of the week was', async () => {
  assert.equal(await result([DONE, OFF, OFF, OFF]), 'on');
  assert.equal(await result([DONE, MISSED, OFF, OFF]), 'on');
});

test('a week begun on a Wednesday is held, and one begun on a Tuesday counts', async () => {
  assert.equal(await result([null, DONE, DONE]), 'on');
  assert.equal(await result([null, null, DONE, DONE]), 'held');
});

test('a lift logged by hand is a day done, and excuses only the lifts', async () => {
  assert.equal(await result([{ ...lifts(0, 4), lift: true }]), 'on');
  assert.equal(await result([{ ...lifts(0, 4), lift: true, vp: 4 }, MISSED]), 'on', 'its day was done');
});

test('a day with another activity logged and nothing ticked counts neither way', async () => {
  const activity = { ...lifts(0, 4), status: 'external' };
  assert.equal(await result([activity, activity]), 'held');
  assert.equal(await result([activity, activity, DONE]), 'on');
  assert.equal(scoreOf(await after([[activity, DONE]])), 100);
  assert.equal(await result([MISSED, MISSED, DONE, activity]), 'missed');
});

test('ticking a little beside another activity is never worse than ticking nothing', async () => {
  const pickup = d => ({ id: 'a' + d, date: d, min: 60, name: 'Pickup', source: 'manual' });
  const more = { activities: [TUE, WED, THU].map(pickup) };
  for(const day of [{ ...lifts(0, 4), status: 'external' }, lifts(1, 4)]) assert.equal(await result([DONE, day, day, day], { more }), 'on');
  assert.equal(await result([DONE, lifts(1, 4), lifts(1, 4), lifts(1, 4)]), 'missed', 'without the activities');
});

test('days scored before speed and Prevention were counted go by everything they had', async () => {
  const old = (d, p) => ({ p, d, status: 'partial', op: 0, od: 0 });
  assert.equal(await result([old(8, 10), old(0, 2), old(0, 1)]), 'missed', '8 of 13');
  assert.equal(await result([old(8, 8), old(0, 1), old(0, 1)]), 'on', '8 of 10');
});

// ---------- the training score ----------
test('the score is what was done of the last four weeks\' work, after the first full week', async () => {
  const week = d => [lifts(d, 10)];
  assert.equal(scoreOf(await after([])), null);
  assert.equal(scoreOf(await after([[null, null, null, DONE, DONE]])), null, 'not a full week yet');
  assert.equal(scoreOf(await after([[null, null, null, DONE, DONE], [MISSED, DONE]])), 75, 'then the first days count too');
  assert.equal(scoreOf(await after([week(0), week(10), week(8), week(6), week(4)])), 70, 'the first of five has gone');
  const app = await after([week(10), week(5)]);
  assert.deepEqual([scoreOf(app), scoreOf(app, NEXT_MON), scoreOf(app, MON)], [75, 100, null], 'as it stood on earlier Mondays');
});

test('weeks that expected nothing never lower the score', async () => {
  const good = [lifts(9, 10)], poor = [lifts(5, 10)], ill = [OFF, OFF, OFF, OFF, OFF, OFF, OFF];
  const before = [good, good, poor, poor];
  assert.equal(scoreOf(await after(before)), 70);
  assert.equal(scoreOf(await after([...before, ill, ill, ill, ill, ill])), 70);
});

test('a week cut short by illness uses up only the days that counted', async () => {
  // Four weeks of five counted days and two rest days, then one with only its Monday before the illness.
  const week = d => [lifts(d, 4), lifts(d, 4), undefined, lifts(d, 4), undefined, undefined, undefined];
  const more = { ['readiness:2026-03-31']: { logged: true, feel: 1, freshness: 5, cause: 'ill' } }, before = [week(4), week(2), week(2), week(2)];
  assert.equal(scoreOf(await after(before)), 63);
  const app = await after(before.concat([[DONE, MISSED, undefined, MISSED]]), { more });
  assert.ok(scoreOf(app) >= 63, 'it was ' + scoreOf(app));
  // A bad week that had left the four comes back only for the days that were missing.
  const old = [week(0), week(4), week(4), week(4), week(4)];
  assert.equal(scoreOf(await after(old)), 100);
});

test('both wait for the history, and show from the offline copy', async () => {
  const app = await after([[DONE, undefined, DONE]]);
  const data = await app.openWeek(now(app)), week = { dates: data.days.map(d => d.dateStr), week: data, rowsByDate: data.rowsByDate };
  app.run('metaSet("linkedUid", "u")', 'metaSet');
  assert.deepEqual([app.call('historyMode'), app.call('streakNow', week), scoreOf(app)], ['wait', null, null]);
  app.set('Sync.loaded', 'cache');
  assert.deepEqual([app.call('historyMode'), app.call('streakNow', week), scoreOf(app)], ['preview', 1, 100]);
});

// ---------- lived weeks ----------
// Lives the week that begins on MON and says what it came to on the Monday after.
async function lived(pick, setup, settings2){
  const app = await open(settings2);
  if(setup) await setup(app);
  await app.liveThrough(MON, SUN, pick);
  await goTo(app, NEXT_MON);
  return app;
}
const all = () => true, none = () => false;
const COUNTED = ['orange', 'red', 'prevention'];   // arm care is Prevention too, but isn't counted

test('every goal is judged on its own plan: all of it is 100, and extra work earns nothing', async () => {
  for(const goal of ['competitive', 'regular', 'light']){
    const settings2 = { goalPicks: [{ from: MON, goal }] };
    const full = await lived(r => COUNTED.includes(r.color), null, settings2);
    assert.deepEqual([await results(full), scoreOf(full)], [['on'], 100], goal);
    const extras = await lived(r => !COUNTED.includes(r.color), null, settings2);
    assert.deepEqual([(await results(extras)).pop(), scoreOf(extras)], ['missed', 0], goal + ', only the extras');
  }
});

test('Easy days, ticked or not, expect nothing', async () => {
  for(const pick of [none, all]){
    const app = await lived(pick, async a => { for(const d of WEEK) await a.checkIn(d, 'easy'); });
    assert.deepEqual(await results(app), ['held']);
    assert.equal(scoreOf(app), null);
  }
});

test('what a Lighter day or a sore spot takes out is not expected', async () => {
  for(const answers of ['lighter', 'spot']){
    const app = await lived(all, async a => { for(const d of WEEK) await a.checkIn(d, answers); });
    assert.deepEqual([await results(app), scoreOf(app)], [['on'], 100], answers);
  }
});

test('what a limit takes out is not expected', async () => {
  const setup = app => app.setLimits({ areas: { speed: 'skip', jumping: 'skip', squat: 'skip', hinge: 'skip' }, skipEx: [], note: '', since: MON });
  const app = await lived(all, setup);
  assert.deepEqual([await results(app), scoreOf(app)], [['on'], 100]);
});

test('an ill check-in holds the days before it with nothing logged, and those after it until a day is done', async () => {
  for(const small of [false, true]){
    const app = await open();
    await app.tick(MON);
    await goTo(app, WED);
    await app.checkIn(WED, { feel: 1, freshness: 5, cause: 'ill' });
    // One small thing doesn't end it.
    if(small){ await goTo(app, THU); await app.tick(THU, r => r.color === 'green'); }
    await goTo(app, NEXT_MON);
    assert.deepEqual([await results(app), scoreOf(app)], [['on'], 100], 'Monday was all it expected');
    await goTo(app, THIRD_MON);
    assert.deepEqual([await results(app), await streakOf(app)], [['on', 'held'], 1]);
  }
});

test('a pain check-in holds the days after it too, though they are not Easy, and a day done ends that', async () => {
  const hurt = async pick => {
    const app = await open();
    await app.tick(MON);
    await goTo(app, TUE);
    await app.checkIn(TUE, { feel: 3, freshness: 1, soreWhere: 'leg', cause: 'pain' });
    await goTo(app, NEXT_MON);
    await app.tick(NEXT_MON, pick);
    await goTo(app, THIRD_MON);
    await goTo(app, '2026-03-23');
    return app;
  };
  const app = await hurt(none);
  assert.ok(Object.values(app.get('compliance')).filter(c => c.status === 'missed').length > 2, 'the plan still counts them');
  assert.deepEqual(await results(app), ['on', 'held', 'held']);
  assert.deepEqual(await results(await hurt(all)), ['on', 'missed', 'missed']);
});

const HURT_WAYS = { 'a skip': async (app, rows) => app.call('skipToday', rows.slice(0, 1)), 'a stop': async app => app.call('stopForToday') };
test('after a skip or a stop because it hurt, the rest of that day is not expected, nor are the days after it', async () => {
  for(const [name, say] of Object.entries(HURT_WAYS)) for(const share of [0.2, 0.6]){
    const day = async hurts => {
      const app = await open(), counted = (await app.openWeek(MON)).rowsByDate[MON].filter(r => COUNTED.includes(r.color));
      const done = counted.slice(0, Math.ceil(counted.length * share)).map(r => r.slotKey);
      await app.tick(MON, r => done.includes(r.slotKey));
      if(hurts) await say(app, (await app.openWeek(MON)).rowsByDate[MON].filter(r => counted.slice(-1)[0].slotKey === r.slotKey));
      const plan = JSON.stringify((await app.openWeek(MON)).days.map(d => d.counts));
      await goTo(app, NEXT_MON);
      return { app, plan, day: app.get('compliance')[MON], after: await results(app), score: scoreOf(app) };
    };
    const hurt = await day(true), not = await day(false);
    assert.deepEqual([hurt.after, hurt.score], share > 0.5 ? [['on'], 100] : [['held'], null], name + ' at ' + share);
    assert.deepEqual(not.after, ['missed'], 'without it');
    assert.deepEqual([hurt.plan, hurt.day], [not.plan, not.day], 'the plan and the day\'s own score are the same');
  }
});

test('the mark of a skip goes when the only one is taken back at once, and a check-in never holds it', async () => {
  const app = await open(), mark = () => app.stored('hurt:' + MON);
  const [a, b] = (await app.openWeek(MON)).rowsByDate[MON];
  app.call('skipToday', [a]);
  assert.equal(mark(), true);
  app.call('skipToday', [a], false);
  assert.equal(mark(), undefined);
  app.call('skipToday', [a, b]);
  app.call('skipToday', [a], false);
  assert.equal(mark(), true, 'one is left');
  assert.equal(app.stored('readiness:' + MON), undefined, 'it is no check-in');
  app.call('stopForToday');
  app.call('carryOn');
  app.call('skipToday', [b], false);
  assert.equal(mark(), true, 'after a stop it stays');
});

test('pain on the day of a finished workout covers the days after it', async () => {
  const week = more => result([DONE, MISSED, MISSED, undefined, MISSED], { more });
  assert.equal(await week({}), 'missed');
  assert.equal(await week({ ['readiness:' + MON]: { logged: true, feel: 4, freshness: 1, cause: 'pain' } }), 'on');
  assert.equal(await week({ ['hurt:' + MON]: true }), 'on');
});

test('a little work before telling the app never costs more than none', async () => {
  const ill = { more: { ['readiness:' + THU]: { logged: true, feel: 1, freshness: 5, cause: 'ill' } } }, little = { ...lifts(0, 4), vp: 2, vd: 1, status: 'partial' };
  for(const wed of [undefined, MISSED, little]) assert.equal(await result([MISSED, undefined, wed, MISSED, MISSED], ill), 'held');
});

test('setting a limit says that it hurts, so the days before it are not missed ones', async () => {
  const app = await open({ ...LONG_AGO });
  await goTo(app, FRI);
  assert.equal(app.stored('hurt:' + FRI), undefined);
  await app.setLimits({ areas: { jumping: 'skip' }, skipEx: [], note: '' });
  assert.equal(app.stored('hurt:' + FRI), true);
  const [row] = (await app.openWeek(MON)).rowsByDate[FRI];
  app.call('skipToday', [row]);
  app.call('skipToday', [row], false);
  assert.equal(app.stored('hurt:' + FRI), true, 'a skip taken back leaves it');
  await app.liveThrough(FRI, FRI, all);
  await goTo(app, SAT);
  await app.setLimits({ areas: {}, skipEx: [], note: '' });
  assert.equal(app.stored('hurt:' + SAT), undefined, 'bringing work back says no such thing');
  await goTo(app, NEXT_MON);
  assert.notEqual((await results(app))[0], 'missed');
});

test('a limit taken off again at once leaves no mark, unless something else hurt that day', async () => {
  const one = { areas: { jumping: 'easy' }, skipEx: [], note: '' }, two = { ...one, areas: { jumping: 'easy', hinge: 'skip' } }, none = { ...one, areas: {} };
  const app = await open({ ...LONG_AGO }), mark = () => app.stored('hurt:' + app.get('todayStr'));
  await app.setLimits(two);
  await app.setLimits(one);
  assert.equal(mark(), true, 'one is left');
  await app.setLimits(none);
  assert.equal(mark(), undefined);
  await app.setLimits(one);
  await goTo(app, TUE);
  await app.setLimits(two);
  assert.equal(mark(), true);
  await app.setLimits(one);
  assert.equal(mark(), undefined, 'back to how the day began');
  await app.setLimits(two);
  app.call('stopForToday');
  await app.setLimits(one);
  assert.equal(mark(), true, 'the stop still stands');
});

test('a mis-tap on one device never takes back what another one said', async () => {
  const app = await open({}, MON, { ['hurt:' + MON]: true }), [row] = (await app.openWeek(MON)).rowsByDate[MON];
  app.call('skipToday', [row]);
  app.call('skipToday', [row], false);
  assert.equal(app.stored('hurt:' + MON), true);
});

// ---------- time away ----------
test('days away are held once the player says why, whatever the answer', async () => {
  for(const why of ['trained', 'partly', 'rested', 'ill', 'injured']){
    const app = await open();
    await app.liveThrough(MON, SUN, all);
    await goTo(app, THIRD_MON);
    assert.deepEqual([await results(app), await streakOf(app)], [['on', 'missed'], 0], 'before the answer');
    await app.call('saveTimeAway', why, null);
    assert.deepEqual([await results(app), await streakOf(app)], [['on', 'held'], 1], why);
    assert.equal(scoreOf(app), 100, why);
  }
});

test('a practice nobody ticked doesn\'t end the time away', async () => {
  const app = await open();
  await app.liveThrough(MON, SUN, all);
  for(const i of [8, 10]) await app.setGame(plus(app, i), MEDIUM);
  await goTo(app, THIRD_MON);
  await app.call('saveTimeAway', 'ill', null);
  assert.deepEqual(await results(app), ['on', 'held']);
});

test('time away goes back to the last training day that was done, and at least as far as the player said', async () => {
  const away = answer => ({ settings2: { timeAway: { [NEXT_MON]: { why: 'trained', ...answer } } } });
  const expected = async more => (await after([[MISSED, MISSED, MISSED, lifts(1, 4), DONE, lifts(1, 4), MISSED]], more)).run('weeksBefore(mondayOf(todayStr))[0].sum[1]', 'weeksBefore');
  assert.deepEqual([await expected({}), await expected(away({})), await expected(away({ asked: true, days: 5 }))], [28, 20, 12]);
});

test('an answer given during the time away covers the rest of it, but not for someone who says they train', async () => {
  for(const [why, second] of [['rested', 'held'], ['ill', 'held'], ['injured', 'held'], ['trained', 'missed'], ['partly', 'missed']]){
    const app = await after([[DONE, undefined, DONE], [MISSED, MISSED, MISSED], [DONE, undefined, DONE]], { settings2: { timeAway: { [NEXT_MON]: { why, days: 0, asked: true } } } });
    assert.deepEqual(await results(app), ['on', second, 'on'], why);
  }
  const back = await after([[DONE, undefined, DONE], [DONE, MISSED, MISSED]], { settings2: { timeAway: { [NEXT_MON]: { why: 'rested', days: 0, asked: true } } } });
  assert.deepEqual(await results(back), ['on', 'missed'], 'it ended with the day that was done');
});

// ---------- tournaments and seasons ----------
const tournament = (app, more) => app.addEvent({ start: SAT, end: SUN, prepDays: 2, recoveryDays: 2, ...more });

test('resting around a tournament never ends a streak, and ticking there earns nothing', async () => {
  for(const pick of [none, all]){
    const app = await open();
    await tournament(app);
    await app.liveThrough(MON, WED, all);
    await app.liveThrough(THU, SUN, pick);
    await goTo(app, NEXT_MON);
    assert.deepEqual([await results(app), scoreOf(app)], [['on'], 100]);
  }
  for(const pick of [none, all]){
    const app = await open();
    await tournament(app, { start: WED, prepDays: 3 });
    await app.liveThrough(MON, SUN, pick);
    await goTo(app, NEXT_MON);
    assert.deepEqual(await results(app), ['held'], 'a week of nothing else');
  }
});

test('a tournament added after the weekend, or deleted much later, costs nothing either', async () => {
  const app = await open();
  await app.liveThrough(MON, WED, all);
  await goTo(app, NEXT_MON);
  await tournament(app, { prepDays: 3 });
  assert.equal((await results(app)).pop(), 'on');
  await app.openWeek(MON);
  await goTo(app, '2026-04-06');
  app.set('events', []);
  await app.call('saveEvents');
  assert.equal((await results(app))[0], 'on');
});

test('the easy weeks after a season hold the streak', async () => {
  const app = await after([[DONE, undefined, DONE], [MISSED, MISSED, MISSED]]);
  app.set('settings.postWeeks', { noted: NEXT_MON, weeks: [NEXT_MON] });
  assert.deepEqual(await results(app), ['on', 'held']);
});

// ---------- this week ----------
const states = w => w.days.map(d => d.state);

test('this week fills in day by day, and a rest day only once it is over', async () => {
  const app = await open();
  const { days, rowsByDate } = await app.openWeek(MON), rests = days.map(d => !rowsByDate[d.dateStr].some(r => COUNTED.includes(r.color)));
  for(let i = 0; i < 7; i++){
    await goTo(app, WEEK[i]);
    assert.deepEqual(states(await weekOf(app)), WEEK.map((_, k) => k >= i ? 'ahead' : rests[k] ? 'free' : 'done'), WEEK[i]);
    await app.tick(WEEK[i]);
    if(!rests[i]) assert.equal(states(await weekOf(app))[i], 'done', WEEK[i] + ', ticked');
  }
});

test('it joins the streak with the last work it expects, and not a tick sooner', async () => {
  const app = await open(), { days, rowsByDate } = await app.openWeek(MON);
  const last = days.map(d => d.dateStr).filter(d => rowsByDate[d].some(r => COUNTED.includes(r.color))).pop();
  await app.liveThrough(MON, plus(app, -1, last), all);
  await goTo(app, last);
  assert.deepEqual([(await weekOf(app)).onPlan, await streakOf(app)], [false, 0]);
  let n = 0;
  const counts = r => COUNTED.includes(r.color) && r.catKey !== 'arm_care', work = rowsByDate[last].filter(counts).length;
  await app.tick(last, r => counts(r) && ++n < work);
  assert.equal(await streakOf(app), 0);
  await app.tick(last);
  assert.deepEqual([(await weekOf(app)).onPlan, await streakOf(app)], [true, 1]);
  await goTo(app, NEXT_MON);
  assert.equal(await streakOf(app), 1, 'and it is counted once');
});

test('it never ends a streak before it is over, however it goes', async () => {
  const app = await open();
  await app.liveThrough(MON, SUN, all);
  await goTo(app, NEXT_SUN);
  const w = await weekOf(app);
  assert.ok(states(w).filter(s => s === 'missed').length > 1);
  assert.deepEqual([w.onPlan, await streakOf(app)], [false, 1]);
  await goTo(app, THIRD_MON);
  assert.equal(await streakOf(app), 0);
});

test('after a stop because it hurt, today stays open and the week waits for its end', async () => {
  const app = await open();
  await app.liveThrough(MON, SAT, all);
  await goTo(app, SAT);
  const app2 = await open();
  await app2.setGame(SUN, 1);   // a light practice, so that Sunday has work of its own
  await app2.liveThrough(MON, SAT, all);
  await goTo(app2, SUN);
  app2.call('stopForToday');
  const w = await weekOf(app2);
  assert.equal(states(w)[6], 'ahead');
  assert.equal(w.onPlan, false);
  await goTo(app2, NEXT_MON);
  assert.equal(await streakOf(app2), 1);
});

test('days from before the app was used have no state', async () => {
  const app = await open({}, WED);
  assert.deepEqual(states(await weekOf(app)), [null, null, 'ahead', 'ahead', 'ahead', 'ahead', 'ahead']);
});

// ---------- two devices ----------
test('a week read before midnight on Sunday isn\'t counted again on Monday', async () => {
  const app = await open();
  await app.liveThrough(MON, SUN, all);
  const data = await app.openWeek(MON), sunday = { dates: WEEK, week: data, rowsByDate: data.rowsByDate };
  assert.equal(app.call('streakNow', sunday), 1);
  await goTo(app, NEXT_MON);
  assert.equal(app.call('streakNow', sunday), 1);
  assert.equal(await streakOf(app), 1);
});

test('in any history, telling the app about illness, pain, rest or time off never makes a week worse', async () => {
  let seed = 7;
  const roll = n => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) % n; }, WEEKS = 8, RANK = { missed: 0, held: 1, on: 2 };
  const part = n => [0, n, roll(n + 1)][roll(3)];
  const anyDay = () => { const kind = roll(10), v = roll(5); return kind < 3 ? NOTHING : kind === 3 ? OFF : kind === 4 ? practice(part(5), 5) : { ...lifts(part(4), 4), vp: v, vd: part(v) }; };
  const app = await open(LONG_AGO, '2026-06-01'), read = () => results(app);
  const forget = () => { app.set('readinessCache', {}); app.set('settings.timeAway', {}); app.run('hurtDays.clear()', 'hurtDays'); };
  for(let i = 0; i < 150; i++){
    const from = '2026-04-06', saved = {}, day = plus(app, roll(7 * WEEKS), from);
    for(let n = 0; n < 7 * WEEKS; n++) saved[plus(app, n, from)] = anyDay();
    app.set('compliance', saved);
    forget();
    const base = await read();
    for(const [name, tell] of Object.entries({
      ill: () => app.set('readinessCache', { [day]: { logged: true, feel: 1, freshness: 5, cause: 'ill' } }),
      pain: () => app.set('readinessCache', { [day]: { logged: true, feel: 4, freshness: 1, cause: 'pain' } }),
      hurt: () => app.run('hurtDays.add("' + day + '")', 'hurtDays'),
      rested: () => app.set('settings.timeAway', { [day]: { why: 'rested' } }),
      trained: () => app.set('settings.timeAway', { [day]: { why: 'trained', asked: true, days: 10 } }),
      off: () => { if(!saved[day].od && !saved[day].vd) app.set('compliance', { ...saved, [day]: OFF }); } })){
      tell();
      (await read()).forEach((r, w) => assert.ok(RANK[r] >= RANK[base[w]], [name, day, 'week ' + w, base[w], r, JSON.stringify(Object.entries(saved).slice(7 * w, 7 * w + 7))].join(' ')));
      forget();
      app.set('compliance', saved);
    }
  }
});

test('nothing about the streak or the score is saved, and reading them changes nothing', async () => {
  const app = await open();
  await app.liveThrough(MON, WED, all);
  await goTo(app, NEXT_MON);
  await app.openWeek(NEXT_MON);
  const before = JSON.stringify([...app.storage]);
  await streakOf(app); await weekOf(app); scoreOf(app);
  assert.equal(JSON.stringify([...app.storage]), before);
});

test('a second device with the same history agrees, skips and answers included', async () => {
  const first = await open();
  await first.tick(MON, r => r.catKey === 'warm_up');
  first.call('stopForToday');
  await goTo(first, NEXT_MON);
  const synced = new Map([...first.storage].filter(([k]) => !k.startsWith('husky__')));
  const second = await openApp({ now: NEXT_MON + 'T09:00', storage: synced });
  assert.deepEqual([await results(second), await streakOf(second), scoreOf(second)], [await results(first), await streakOf(first), scoreOf(first)]);
  assert.deepEqual(await results(second), ['held']);
});

test('the mark of a skip merges by day, and leaves another device\'s check-in alone', async () => {
  // This phone had no signal when the tablet logged pain, and somebody skipped something on both.
  const app = await open();
  app.call('stopForToday');
  const mine = { ['hurt:' + MON]: 'true' }, theirs = { ['hurt:' + TUE]: 'true', ['readiness:' + MON]: '{"logged":true,"cause":"pain"}' };
  assert.equal(JSON.stringify(app.stored('hurt:' + MON)), mine['hurt:' + MON]);
  const changed = app.call('changedEntries', {}, app.call('toDocs', mine)), cloud = app.call('toDocs', theirs);
  assert.deepEqual(changed, ['other/hurt:' + MON]);
  assert.deepEqual(Object.keys(cloud).sort(), ['days-2026-03', 'other'], 'the previous version keeps keys it doesn\'t know there too');
});
