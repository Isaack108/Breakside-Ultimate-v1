'use strict';
// getReadinessScale, and what a low check-in does to the plan.
// Records what the app does today; "LOOKS WRONG" marks a probable bug.

const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { openApp, summarize, idsOn } = require('./load-app.js');

const MON = '2026-03-02';
let app;
before(async () => { app = await openApp({ now: MON + 'T09:00' }); });
const scale = (values, date) => app.call('getReadinessScale', { logged: true, sleep: 8, soreness: 0, feel: 'ready', ...values }, date);
const percent = (values, date) => scale(values, date).scale;

test('no check-in means a full session', () => {
  assert.deepEqual([app.call('getReadinessScale', null), app.call('getReadinessScale', { logged: false, bodyBattery: 5, sleep: 2, soreness: 10 })]
    .map(r => [r.scale, r.source]), [[1, 'default'], [1, 'default']]);
});

test('Body Battery bands', () => {
  const at = bb => percent({ bodyBattery: bb });
  assert.deepEqual([100, 65, 64, 45, 44, 30, 29, 0].map(at), [1, 1, 0.85, 0.85, 0.67, 0.67, 0.4, 0.4]);
  assert.deepEqual([65, 45, 30, 0].map(bb => scale({ bodyBattery: bb }).label), ['Full', 'Trimmed', 'Lighter', 'Easy']);
});

test('without Body Battery, sleep minus half of soreness decides', () => {
  const at = ([sleep, soreness]) => percent({ sleep, soreness });
  assert.equal(at([7, 3]), 1, 'an ordinary day');
  assert.deepEqual([[5, 0], [6, 2.5], [6, 5], [6, 5.5], [6, 8], [6, 8.5], [4, 10]].map(at), [1, 0.85, 0.85, 0.67, 0.67, 0.4, 0.4]);
});

test('Body Battery outranks sleep and soreness', () => {
  assert.equal(percent({ bodyBattery: 80, sleep: 7, soreness: 10 }), 1);
});

test('"off today" caps the day at 67% but never raises it', () => {
  assert.equal(percent({ bodyBattery: 90, feel: 'off' }), 0.67);
  assert.equal(percent({ bodyBattery: 10, feel: 'off' }), 0.4);
});

test('under 6 hours of sleep caps the day at 85%, only when Body Battery is logged', () => {
  assert.equal(percent({ bodyBattery: 90, sleep: 5.5 }), 0.85);
  assert.equal(percent({ bodyBattery: 90, sleep: 6 }), 1);
  // Documented in training-principles.md, but it means five hours of sleep with
  // no soreness is a full session for anyone without a watch.
  assert.equal(percent({ sleep: 5, soreness: 0 }), 1);
});

test('resting heart rate 5+ above the four-week median caps the day at 85%', async () => {
  const hr = await openApp({ now: MON + 'T09:00' });
  const today = restingHr => hr.call('getReadinessScale', { logged: true, bodyBattery: 90, sleep: 8, soreness: 0, restingHr }, MON).scale;
  const mornings = [50, 50, 51, 52, 90];            // one bad night does not move the median
  for(let i = 0; i < 4; i++) await hr.checkIn(hr.call('addDays', MON, -1 - i), { restingHr: mornings[i] });
  assert.equal(today(80), 1, 'four mornings are not enough for a baseline');
  await hr.checkIn(hr.call('addDays', MON, -5), { restingHr: mornings[4] });
  assert.equal(hr.call('restingHrBaseline', MON), 51);
  assert.deepEqual([55, 56].map(today), [1, 0.85]);
});

test('recovery hours and stress are mentioned but do not change the day', () => {
  const r = scale({ bodyBattery: 90, recoveryHours: 48, avgStress: 80 });
  assert.equal(r.scale, 1);
  assert.match(r.note, /48h recovery left/);
  assert.match(r.note, /stress averaged 80 \(high\)/);
});

test('low readiness cuts sets and caps lift effort', () => {
  const sets = s => ['4x5', '3x8/side', '4-6x, 3-5min rest', '30-40 min Z2'].map(v => app.call('adjustVolForReadiness', v, s));
  assert.deepEqual(sets(1), ['4x5', '3x8/side', '4-6x, 3-5min rest', '30-40 min Z2']);
  assert.deepEqual(sets(0.85), ['3x5', '3x8/side', '3-5x, 3-5min rest', '30-40 min Z2']);
  assert.deepEqual(sets(0.67), ['3x5', '2x8/side', '3-4x, 3-5min rest', '30-40 min Z2']);
  assert.deepEqual(sets(0.4), ['2x5', '1x8/side', '2x, 3-5min rest', '30-40 min Z2']);
  const cap = s => ['RPE 6-7', 'RPE 7-8', 'RPE 8-9'].map(label => app.call('readinessRpeCap', label, s));
  assert.deepEqual(cap(0.85), ['RPE 6', 'RPE 7', 'RPE 8']);
  assert.deepEqual(cap(0.67), ['RPE 6', 'RPE 7', 'RPE 7']);
  assert.deepEqual(cap(0.4), ['RPE 6', 'RPE 6', 'RPE 6']);
});

// Monday is the week's speed day, Wednesday a lift day.
const mondayAfterCheckIn = async bodyBattery => {
  const a = await openApp({ now: MON + 'T09:00' });
  await a.checkIn(MON, { bodyBattery });
  const w = await a.openWeek(MON);
  return { app: a, week: w, line: summarize(w)[0] };
};

test('units planned on a speed day at each readiness level', async () => {
  const lines = [];
  for(const bb of [90, 50, 35, 10]) lines.push((await mondayAfterCheckIn(bb)).line);
  assert.deepEqual(lines, [
    'Mon open: red 5, skill 1 +ankle',
    'Mon open: red 5, skill 1 +ankle',
    'Mon open: red 1, skill 1 +ankle',
    'Mon open: skill 1, green 1 +ankle'      // easy throwing and mobility
  ]);
});

test('a lift day keeps its lifts at 67% and loses them only at 40%', async () => {
  const lifts = [];
  for(const bb of [90, 35, 10]){
    const a = await openApp({ now: MON + 'T09:00' });
    a.setClock('2026-03-04T09:00');
    await a.noticeNewDay();
    await a.checkIn('2026-03-04', { bodyBattery: bb });
    lifts.push(summarize(await a.openWeek(MON))[2]);
  }
  assert.deepEqual(lifts, ['Wed open: orange 4 +hamstring', 'Wed open: orange 4', 'Wed open: skill 1, green 1']);
});

test('at 67% a speed day keeps only the accelerations of its three speed exercises', async () => {
  const speed = async bb => (await mondayAfterCheckIn(bb)).week.rowsByDate[MON].filter(r => r.color === 'red').map(r => r.ex.id).join(' ');
  assert.equal(await speed(90), 'r15 r7 r10');
  assert.equal(await speed(50), 'r15 r7 r10');
  assert.equal(await speed(35), 'r15');
});

test('a low check-in on a speed day never brings a second speed session', async () => {
  const redAfterTicking = async bodyBattery => {
    const { app: a } = await mondayAfterCheckIn(bodyBattery);
    await a.tick(MON);
    const w = await a.openWeek(MON);
    return { units: w.days.map(d => d.counts.red).join(' '), tuesday: idsOn(w, '2026-03-03') };
  };
  assert.deepEqual(await redAfterTicking(90), { units: '5 0 0 0 0 0 0', tuesday: '' });
  assert.deepEqual(await redAfterTicking(35), { units: '1 0 0 0 0 0 0', tuesday: '' });
  assert.deepEqual(await redAfterTicking(10), { units: '0 0 0 0 0 0 0', tuesday: '' });
});
