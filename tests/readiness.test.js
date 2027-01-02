'use strict';
// getReadinessScale, and what a low check-in does to the plan.
// The two-answer rules are change 6 in docs/research/change-plan.md.

const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { openApp, summarize, idsOn } = require('./load-app.js');

const MON = '2026-03-02';
let app;
before(async () => { app = await openApp({ now: MON + 'T09:00' }); });
const scale = values => app.call('getReadinessScale', { logged: true, ...values });
const percent = values => scale(values).scale;
const FULL = 1, LIGHTER = 0.67, EASY = 0.4;
const RATINGS = [1, 2, 3, 4, 5];

// ---------- the two answers ----------
test('no check-in means a full session', () => {
  assert.deepEqual([app.call('getReadinessScale', null), app.call('getReadinessScale', { logged: false, feel: 1, freshness: 1, soreWhere: 'leg' })]
    .map(r => [r.scale, r.source, r.spot]), [[1, 'default', false], [1, 'default', false]]);
});

test('either answer at 2 makes a Lighter day; either at 1, or both at 2, an Easy one', () => {
  const E = EASY, L = LIGHTER, F = FULL;
  assert.deepEqual(RATINGS.map(feel => RATINGS.map(freshness => percent({ feel, freshness }))), [
    // soreness 1 to 5, 5 is not sore
    [E, E, E, E, E],   // feel 1
    [E, E, L, L, L],   // feel 2
    [E, L, F, F, F],   // feel 3
    [E, L, F, F, F],
    [E, L, F, F, F]
  ]);
  assert.deepEqual([[5, 5], [2, 5], [1, 5]].map(([feel, freshness]) => scale({ feel, freshness }).label), ['Full', 'Lighter', 'Easy']);
});

test('the note says the answers in the words the player tapped', () => {
  const note = values => scale(values).note;
  assert.equal(note({ feel: 2, freshness: 4 }), 'You said: low, barely sore.');
  assert.equal(note({ feel: 4, freshness: 2, soreWhere: 'leg' }), 'You said: good, sore in one spot.');
  assert.equal(note({ feel: 1, freshness: 1, soreWhere: 'all', cause: 'pain' }), 'You said: awful, very sore, pain.');
  assert.equal(note({ feel: 1, freshness: 5, cause: 'ill' }), 'You said: awful, not sore, ill.');
  assert.equal(note({ feel: 4, freshness: 5, soreWhere: 'leg', cause: 'pain' }), 'You said: good, not sore.', 'left over from answers that were changed');
});

test('an answer that is missing, or is from the old check-in, is not a low one', () => {
  for(const values of [{}, { feel: null, freshness: null }, { feel: 5 }, { freshness: 4 },
    { feel: 'off', soreness: 10, sleep: 3, bodyBattery: 5 }, { feel: 0, freshness: 9 }, { feel: '1', freshness: '1' }]) assert.equal(percent(values), 1, JSON.stringify(values));
  assert.equal(percent({ freshness: 2 }), LIGHTER, 'one answer still counts');
});

test('a check-in saved by the old form opens as a full day with nothing answered', async () => {
  const old = { logged: true, feel: 'off', soreness: 2, sleep: 4, bodyBattery: 10, note: 'tired' };
  const a = await openApp({ now: MON + 'T09:00', seed: { ['readiness:' + MON]: old } });
  assert.equal((await a.openWeek(MON)).days[0].readinessScale.scale, 1);
  const state = a.call('readinessState', a.get('readinessCache')[MON]);
  assert.deepEqual([state.feel, state.freshness, state.note], [null, null, 'tired']);
  assert.equal(a.call('nextQuestion', state), 'feel');
});

// ---------- the watch ----------
const WATCH = { watchScore: [1, 100], sleep: [0, 12], restingHr: [30, 120], avgStress: [0, 100], hrv: [5, 250] };

test('no watch number changes the day, alone or together', () => {
  for(const answers of [{ feel: 5, freshness: 5 }, { feel: 2, freshness: 4 }, { feel: 1, freshness: 1 }, {}]){
    const plain = scale(answers);
    for(const [key, ends] of Object.entries(WATCH)) for(const v of ends) assert.deepEqual(scale({ ...answers, [key]: v }), plain, key + ' ' + v);
    for(const i of [0, 1]) assert.deepEqual(scale({ ...answers, ...Object.fromEntries(Object.entries(WATCH).map(([k, ends]) => [k, ends[i]])) }), plain);
  }
});

test('four bad weeks on the watch leave the plan exactly as it was', async () => {
  const week = async watch => {
    const a = await openApp({ now: MON + 'T09:00' });
    for(let i = 0; i <= 28; i++) await a.checkIn(a.call('addDays', MON, -i), { feel: 4, freshness: 4, ...watch });
    const w = await a.openWeek(MON);
    return [w.targets, w.lowWeeks, summarize(w), w.days.map(d => idsOn(w, d.dateStr))];
  };
  assert.deepEqual(await week({ watchScore: 5, sleep: 3, restingHr: 90, avgStress: 95, hrv: 12 }), await week({}));
});

test('nothing is filled in until the player answers', () => {
  const { logged, note, ...rest } = app.get('DEFAULT_READINESS');
  assert.equal(logged, false);
  assert.equal(note, '');
  assert.deepEqual(Object.keys(rest).sort(), ['avgStress', 'cause', 'feel', 'freshness', 'hrv', 'restingHr', 'sessionRpe', 'sleep', 'soreWhere', 'watchScore']);
  for(const [k, v] of Object.entries(rest)) assert.equal(v, null, k);
});

test('four weeks of check-ins are loaded, which the count of low weeks needs', async () => {
  const seed = Object.fromEntries(Array.from({ length: 28 }, (_, i) => ['readiness:' + app.call('addDays', MON, -1 - i), { logged: true, feel: 2, freshness: 4 }]));
  const a = await openApp({ now: MON + 'T09:00', seed });
  assert.equal((await a.openWeek(MON)).lowWeeks, 3);
});

// ---------- trims ----------
test('low readiness cuts sets and caps lift effort', () => {
  const sets = s => ['4x5', '3x8/side', '4-6x, 3-5min rest', '30-40 min easy'].map(v => app.call('adjustVolForReadiness', v, s));
  assert.deepEqual(sets(1), ['4x5', '3x8/side', '4-6x, 3-5min rest', '30-40 min easy']);
  assert.deepEqual(sets(0.67), ['3x5', '2x8/side', '3-4x, 3-5min rest', '30-40 min easy']);
  assert.deepEqual(sets(0.4), ['2x5', '1x8/side', '2x, 3-5min rest', '30-40 min easy']);
  const cap = s => ['RPE 6-7', 'RPE 7-8', 'RPE 8-9'].map(label => app.call('readinessRpeCap', label, s));
  assert.deepEqual(cap(0.67), ['RPE 6', 'RPE 7', 'RPE 7']);
  assert.deepEqual(cap(0.4), ['RPE 6', 'RPE 6', 'RPE 6']);
});

// Monday is the week's speed day, Wednesday a lift day.
const mondayAfterCheckIn = async level => {
  const a = await openApp({ now: MON + 'T09:00' });
  await a.checkIn(MON, level);
  const w = await a.openWeek(MON);
  return { app: a, week: w, line: summarize(w)[0] };
};

test('units planned on a speed day at each readiness level', async () => {
  const lines = [];
  for(const level of ['full', 'lighter', 'easy']) lines.push((await mondayAfterCheckIn(level)).line);
  assert.deepEqual(lines, [
    'Mon open: red 5, skill 1 +ankle',
    'Mon open: red 1, skill 1 +ankle',
    'Mon open: skill 1, green 1 +ankle'      // easy throwing and mobility
  ]);
});

test('a lift day keeps its lifts when Lighter and loses them only when Easy', async () => {
  const lifts = [];
  for(const level of ['full', 'lighter', 'easy']){
    const a = await openApp({ now: MON + 'T09:00' });
    a.setClock('2026-03-04T09:00');
    await a.noticeNewDay();
    await a.checkIn('2026-03-04', level);
    lifts.push(summarize(await a.openWeek(MON))[2]);
  }
  assert.deepEqual(lifts, ['Wed open: orange 4 +hamstring', 'Wed open: orange 4', 'Wed open: skill 1, green 1']);
});

test('a Lighter speed day keeps only the accelerations of its three speed exercises', async () => {
  const speed = async level => (await mondayAfterCheckIn(level)).week.rowsByDate[MON].filter(r => r.color === 'red').map(r => r.ex.id).join(' ');
  assert.equal(await speed('full'), 'r15 r7 r10');
  assert.equal(await speed('lighter'), 'r15');
});

test('a low check-in on a speed day never brings a second speed session', async () => {
  const redAfterTicking = async level => {
    const { app: a } = await mondayAfterCheckIn(level);
    await a.tick(MON);
    const w = await a.openWeek(MON);
    return { units: w.days.map(d => d.counts.red).join(' '), tuesday: idsOn(w, '2026-03-03') };
  };
  assert.deepEqual(await redAfterTicking('full'), { units: '5 0 0 0 0 0 0', tuesday: '' });
  assert.deepEqual(await redAfterTicking('lighter'), { units: '1 0 0 0 0 0 0', tuesday: '' });
  assert.deepEqual(await redAfterTicking('easy'), { units: '0 0 0 0 0 0 0', tuesday: '' });
});
