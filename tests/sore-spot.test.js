'use strict';
// "All over, or one spot?": what one sore spot in the hip, leg or foot takes out of a day,
// and the follow-up questions. The rules are change 6 in docs/research/change-plan.md.

const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { openApp, idsOn } = require('./load-app.js');

const MON = '2026-03-02', TUE = '2026-03-03', WED = '2026-03-04', THU = '2026-03-05', SAT = '2026-03-07', SUN = '2026-03-08';
const WEEK = [MON, TUE, WED, THU, '2026-03-06', SAT, SUN], NEXT_MON = '2026-03-09';
const SPOT = 'spot', FULL = 'full', NORDICS = ['g1', 'g2'], BUILD_UPS = 'r23', EASY_THROWING = 's19';
const LIGHTER_SPOT = { feel: 2, freshness: 3, soreWhere: 'leg' }, EASY_SPOT = { feel: 1, freshness: 3, soreWhere: 'leg' };

const open = (settings2, now = MON) => openApp({ now: now + 'T09:00', seed: settings2 ? { settings2 } : {} });
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
const ids = (w, date) => idsOn(w, date).split(' ').filter(Boolean);
const day = (w, date) => w.days.find(d => d.dateStr === date);
const html = (app, w, date) => app.list(day(w, date), w.rowsByDate[date]);
// The same with each exercise's sheet, for what no page may say. The sheets repeat every note, so they can't show that the week has one.
const everything = (app, w, date) => app.page(day(w, date), w.rowsByDate[date]);
const others = (w, date) => Object.fromEntries(Object.entries(w.rowsByDate).filter(([d]) => d !== date)
  .map(([d, rows]) => [d, rows.filter(r => !NORDICS.includes(r.ex.id)).map(r => r.ex.id + ' ' + r.ex.vol).join(', ')]));

let app0, tags;
before(async () => { app0 = await open(); tags = app0.get('LIMIT_TAGS'); });
const sprintsJumpsOrCuts = id => id !== 'g15' && ['speed', 'cutting', 'jumping'].some(a => (tags[id] || {})[a]);

// ---------- the questions ----------
const answer = values => ({ ...app0.get('DEFAULT_READINESS'), ...values });
const next = values => app0.call('nextQuestion', answer(values));

test('two taps are enough for a player who is not sore or low', () => {
  assert.equal(next({}), 'feel');
  assert.equal(next({ feel: 4 }), 'freshness');
  assert.equal(next({ freshness: 4 }), 'feel');
  for(const feel of [2, 3, 4, 5]) for(const freshness of [4, 5]) assert.equal(next({ feel, freshness }), null);
});

test('soreness of 3 or lower asks where, and an answer of 1 asks about pain or illness', () => {
  for(const freshness of [2, 3]) assert.equal(next({ feel: 4, freshness }), 'soreWhere');
  assert.equal(next({ feel: 4, freshness: 3, soreWhere: 'all' }), null);
  assert.equal(next({ feel: 1, freshness: 5 }), 'cause');
  assert.equal(next({ feel: 4, freshness: 1 }), 'soreWhere');
  assert.equal(next({ feel: 4, freshness: 1, soreWhere: 'leg' }), 'cause');
  assert.equal(next({ feel: 1, freshness: 1, soreWhere: 'leg', cause: 'pain' }), null);
});

test('one spot in the hip, leg or foot marks the day; all over, or the upper body, does not', () => {
  const spot = values => app0.call('getReadinessScale', answer({ logged: true, ...values })).spot;
  assert.equal(spot({ feel: 5, freshness: 3, soreWhere: 'leg' }), true);
  assert.equal(spot({ feel: 5, freshness: 3, soreWhere: 'upper' }), false);
  assert.equal(spot({ feel: 5, freshness: 3, soreWhere: 'all' }), false);
  assert.equal(spot({ feel: 5, freshness: 4, soreWhere: 'leg' }), false, 'left over from an answer that was changed');
  assert.equal(app0.call('getReadinessScale', answer({ logged: true, feel: 5, freshness: 3, soreWhere: 'leg' })).scale, 1, 'the level is its own rule');
});

test('one sore spot or pain opens the injury limits; anything else does not', () => {
  const opens = values => app0.call('opensLimits', answer(values));
  assert.equal(opens({ feel: 5, freshness: 3, soreWhere: 'leg' }), true);
  assert.equal(opens({ feel: 5, freshness: 3, soreWhere: 'upper' }), true);
  assert.equal(opens({ feel: 1, freshness: 5, cause: 'pain' }), true);
  assert.equal(opens({ feel: 5, freshness: 3, soreWhere: 'all' }), false);
  assert.equal(opens({ feel: 1, freshness: 5, cause: 'ill' }), false);
  assert.equal(opens({ feel: 4, freshness: 5, soreWhere: 'leg', cause: 'pain' }), false, 'left over from answers that were changed');
});

test('pain and illness lead to advice, and nothing else does', () => {
  const advice = values => app0.call('checkInAdvice', answer(values)).join(' ');
  const pain = advice({ feel: 1, freshness: 5, cause: 'pain' }), ill = advice({ feel: 1, freshness: 5, cause: 'ill' });
  assert.match(pain, /concussion.*cleared/i);
  assert.match(pain, /walking, jogging.*pain-free/i);
  assert.match(ill, /fever.*no training/i);
  assert.match(ill, /chest pain.*breathless.*clinician/i);
  assert.equal(advice({ feel: 1, freshness: 5, cause: 'neither' }), '');
  assert.equal(advice({ feel: 3, freshness: 5, cause: 'ill' }), '', 'left over from an answer that was changed');
});

test('the form shows a follow-up only when it applies, and no answer is chosen in advance', () => {
  const form = values => app0.call('readinessFormHtml', answer(values));
  assert.equal(form({}).match(/data-q="feel"/g).length, 5);
  assert.equal(form({}).match(/data-q="freshness"/g).length, 5);
  assert.doesNotMatch(form({}), /aria-pressed="true"|data-q="soreWhere"|data-q="cause"/);
  assert.equal(form({ feel: 4, freshness: 3 }).match(/data-q="soreWhere"/g).length, 3);
  assert.doesNotMatch(form({ feel: 4, freshness: 3 }), /data-q="cause"/);
  assert.equal(form({ feel: 1, freshness: 5 }).match(/data-q="cause"/g).length, 3);
  assert.equal(form({ feel: 1, freshness: 5, cause: 'ill' }).match(/aria-pressed="true"/g).length, 3);
});

test('the form offers the five watch numbers and says they do not change the plan', () => {
  const page = app0.call('readinessFormHtml', answer({}));
  assert.deepEqual(Array.from(page.matchAll(/data-stepper="(\w+)"/g), m => m[1]), ['watchScore', 'sleep', 'hrv', 'restingHr', 'avgStress']);
  assert.match(page, /never change the plan/i);
});

// ---------- what a sore-spot day holds ----------
test('a sore spot takes out sprints, jumps, cuts and Nordics and keeps the rest', async () => {
  const app = await open();
  assert.equal(idsOn(await app.openWeek(MON), MON), 'g15 g17 g18 g20 g22 r15 r7 r10 s2 g13 g14');
  await app.checkIn(MON, SPOT);
  const w = await app.openWeek(MON);
  assert.equal(idsOn(w, MON), 'g15 s2 g13');
  assert.equal(day(w, MON).counts.red, 0);
  assert.equal(day(w, MON).readinessScale.scale, 1);
  assert.doesNotMatch(everything(app, w, MON), /trimmed from/, 'what stays is full size');
  const lifts = await open();
  await goTo(lifts, WED);
  const before = ids(await lifts.openWeek(MON), WED);
  assert.ok(before.includes('g1') && before.includes('g2'));
  await lifts.checkIn(WED, SPOT);
  assert.deepEqual(ids(await lifts.openWeek(MON), WED), before.filter(id => !NORDICS.includes(id)));
});

test('no sore-spot day has sprints, jumps, cuts or Nordics, in any tier, phase or schedule, nor offers them as swaps', async () => {
  await Promise.all(['foundation', 'advanced'].flatMap(tier => ['offseason', 'preseason', 'inseason'].map(async seasonPhase => {
    const app = await open({ tier, seasonPhase });
    for(const date of ['2026-03-10', '2026-03-12']) await app.setGame(date, 3);
    for(const m of [MON, NEXT_MON]){
      const full = (await app.openWeek(m)).rowsByDate;
      for(const answers of [SPOT, LIGHTER_SPOT, EASY_SPOT]){
        for(const date of app.call('weekDates', m)) await app.checkIn(date, answers);
        const w = await app.openWeek(m);
        for(const d of w.days){
          const rows = w.rowsByDate[d.dateStr], about = [tier, seasonPhase, d.dateStr, JSON.stringify(answers)].join(' ');
          for(const r of rows) assert.ok(!sprintsJumpsOrCuts(r.ex.id) && !NORDICS.includes(r.ex.id), about + ': ' + r.ex.id);
          for(const id of rows.flatMap(r => app.swaps(d, rows, r))) assert.ok(!sprintsJumpsOrCuts(id) && !NORDICS.includes(id), about + ': swap ' + id);
          assert.equal(new Set(rows.map(r => r.ex.id)).size, rows.length, about + ': an exercise twice');
          if(answers === SPOT) for(const c of ['orange', 'blue']) assert.equal(rows.some(r => r.color === c), full[d.dateStr].some(r => r.color === c), about + ': ' + c);
          if(full[d.dateStr].length && d.cls === 'open') assert.ok(rows.length, about + ': nothing left');
        }
      }
      for(const date of app.call('weekDates', m)) await app.call('clearReadiness', date);
    }
  })));
});

test('a sore spot adds to a Lighter day, which no longer keeps its accelerations', async () => {
  const app = await open();
  await app.checkIn(MON, LIGHTER_SPOT);
  assert.equal(idsOn(await app.openWeek(MON), MON), 'g15 s19 g13');
});

test('with no training left, the day offers mobility, balance and easy throwing', async () => {
  const app = await open({ seasonPhase: 'inseason' });
  await app.checkIn(MON, SPOT);
  const w = await app.openWeek(MON), left = ids(w, MON);
  assert.ok(left.includes('g13') && left.includes(EASY_THROWING), left.join());
  assert.ok(w.rowsByDate[MON].some(r => r.catKey === 'mobility_joint'));
  assert.equal(left.includes('g15'), false, 'nothing to warm up for');
});

test('soreness all over leaves the plan as it was, and in the upper body changes only the throwing', async () => {
  const app = await open(), full = idsOn(await app.openWeek(MON), MON);
  for(const [soreWhere, want] of [['all', full], ['upper', full.replace(' s2 ', ' s19 ')]]){
    await app.checkIn(MON, { feel: 4, freshness: 3, soreWhere });
    assert.equal(idsOn(await app.openWeek(MON), MON), want, soreWhere);
  }
});

test('the warm-up is easy running with nothing sideways, and says why', async () => {
  const app = await open();
  assert.doesNotMatch(everything(app, await app.openWeek(MON), MON), /sore spot/i);
  await app.checkIn(MON, SPOT);
  const page = html(app, await app.openWeek(MON), MON);
  assert.match(page, /For your sore spot: easy running under 70%, no build-ups and nothing sideways/);
  const sheets = everything(app, await app.openWeek(MON), MON);
  assert.ok(sheets.includes(app.call('esc', app.get('EASY_WARM_UP_STEP'))) && sheets.includes(app.call('esc', app.get('STRAIGHT_WARM_UP_STEP'))), 'the how-to matches');
});

test('the day says what the sore spot took out', async () => {
  const app = await open();
  await app.checkIn(MON, SPOT);
  const d = day(await app.openWeek(MON), MON);
  assert.match(app.about({ ...d, stored: app.get('readinessCache')[MON] }), /Around your sore spot/);
  assert.doesNotMatch(app.about({ ...d, stored: app.get('readinessCache')[MON] }), /Full day/);
  assert.match(app.call('readinessEffectText', d.readinessScale), /no sprints, jumps or cutting/i);
  await app.checkIn(MON, LIGHTER_SPOT);
  const both = app.call('readinessEffectText', day(await app.openWeek(MON), MON).readinessScale);
  assert.match(both, /Lighter day/);
  assert.match(both, /no sprints, jumps or cutting/i);
  assert.doesNotMatch(both, /fewer accelerations/);
});

test('a sore spot says what to do at practice', async () => {
  const app = await open();
  await app.setGame(MON, 3);
  const advice = async answers => { await app.checkIn(MON, answers); return app.call('practiceAdvice', day(await app.openWeek(MON), MON)); };
  assert.equal(await advice(FULL), '');
  assert.match(await advice(SPOT), /throw and walk through only.*no sprinting, jumping or cutting/i);
  assert.match(await advice(LIGHTER_SPOT), /no sprinting, jumping or cutting/i);
  assert.match(await advice(EASY_SPOT), /throw and walk through only.*staying home is fine/i);
});

// ---------- removed for good ----------
for(const tier of ['foundation', 'advanced']) test('work a sore spot removes never turns up on another day: ' + tier, async () => {
  await Promise.all(WEEK.map(async date => {
    const seen = async answers => {
      const app = await open({ tier, seasonPhase: 'preseason' }), out = [];
      await goTo(app, date);
      if(answers) await app.checkIn(date, answers);
      out.push(others(await app.openWeek(MON), date));
      await app.tick(date, (r, i) => i === 0);
      out.push(others(await app.openWeek(MON), date));
      await goTo(app, app.call('addDays', date, 1));
      out.push(others(await app.openWeek(MON), date));
      return out;
    };
    assert.deepEqual(await seen(SPOT), await seen(null), date);
  }));
});

test('marking a sore-spot day off, or swapping it, moves only what was left', async () => {
  const red = w => w.days.reduce((n, d) => n + d.counts.red, 0);
  const off = await open();
  await off.checkIn(MON, SPOT);
  await off.markOff(MON);
  assert.equal(red(await off.openWeek(MON)), 0);
  const swapped = await open();
  await swapped.checkIn(MON, SPOT);
  const d = day(await swapped.openWeek(MON), MON);
  await swapped.call('changeDay', MON, { swap: { originalColor: 'skill', originalUnits: d.counts.skill, substituteColor: 'green', substituteUnits: 1 } });
  assert.equal(red(await swapped.openWeek(MON)), 0);
});

// ---------- started and finished days ----------
test('ticked work stays, and clearing the sore spot brings the day back', async () => {
  const app = await open();
  await app.tick(MON, r => ['g15', 'r15'].includes(r.ex.id));
  const started = idsOn(await app.openWeek(MON), MON);
  await app.checkIn(MON, SPOT);
  assert.equal(idsOn(await app.openWeek(MON), MON), 'g15 r15 s2 g13');
  await app.checkIn(MON, FULL);
  assert.equal(idsOn(await app.openWeek(MON), MON), started);
});

test('a stand-in that is ticked keeps its exercise and tick when the answers change', async () => {
  // Trained every day for a month: point-length repeats need sprints lately.
  const day0 = Date.parse(MON + 'T12:00Z'), before = n => new Date(day0 - n * 864e5).toISOString().slice(0, 10);
  const compliance = Object.fromEntries(Array.from({ length: 28 }, (_, i) => [before(i + 1), { p: 8, d: 8, status: 'complete', acc: true }]));
  const app = await openApp({ now: MON + 'T09:00', seed: { compliance, settings2: { tier: 'advanced', seasonPhase: 'inseason' } } });
  const w0 = await app.openWeek(MON), THAT_DAY = WEEK.find(d => ids(w0, d).some(id => ['b20', 'b22'].includes(id)));
  assert.ok(THAT_DAY, 'a day with point-length repeats');
  await goTo(app, THAT_DAY);
  assert.ok(ids(await app.openWeek(MON), THAT_DAY).some(id => ['b20', 'b22'].includes(id)));
  await app.checkIn(THAT_DAY, SPOT);
  const stand = (await app.openWeek(MON)).rowsByDate[THAT_DAY].find(r => r.color === 'blue').ex.id;
  assert.ok(!sprintsJumpsOrCuts(stand), stand);
  assert.equal(await app.tick(THAT_DAY, r => r.ex.id === stand), 1);
  for(const answers of [FULL, 'lighter', 'easy', LIGHTER_SPOT]){
    await app.checkIn(THAT_DAY, answers);
    const w = await app.openWeek(MON);
    app.call('annotateRows', day(w, THAT_DAY), w.rowsByDate[THAT_DAY]);
    assert.deepEqual(w.rowsByDate[THAT_DAY].filter(r => r.color === 'blue').map(r => r.ex.id), [stand], JSON.stringify(answers));
  }
});

test('a finished day keeps what its sore spot left when the check-in is edited later, and after a reload', async () => {
  for(const [first, later] of [[SPOT, FULL], [FULL, SPOT], [SPOT, 'lighter'], [LIGHTER_SPOT, 'lighter']]) for(const ticks of [true, false]){
    const app = await open();
    await app.checkIn(MON, first);
    if(ticks) await app.tick(MON);
    await goTo(app, TUE);
    const seen = async a => { const w = await a.openWeek(MON), d = day(w, MON); return [html(a, w, MON), a.get('compliance')[MON], d.readinessScale.spot, d.readinessScale.scale]; };
    const before = await seen(app), about = JSON.stringify([first, later, ticks]);
    await app.checkIn(MON, later);
    assert.deepEqual(await seen(app), before, about);
    assert.deepEqual(await seen(await openApp({ now: WED + 'T09:00', storage: app.storage })), before, 'reloaded: ' + about);
  }
});

test('days finished before the 85% level went still open, at full size', async () => {
  const app = await open();
  await app.tick(MON);
  await goTo(app, TUE);
  await app.openWeek(MON);
  app.set("planCache['" + MON + "'].scale", 0.85);
  const d = day(await app.openWeek(MON), MON);
  assert.deepEqual([d.readinessScale.scale, d.readinessScale.label], [1, 'Full']);
});

// ---------- the weeks around it ----------
test('speed days lost to a sore spot bring build-ups, but not on a sore-spot day', async () => {
  const app = await open();
  for(const date of [MON, NEXT_MON]){
    await goTo(app, date);
    await app.checkIn(date, SPOT);
    await app.tick(date);
  }
  const at = w => w.days.filter(d => ids(w, d.dateStr).includes(BUILD_UPS)).map(d => d.dateStr);
  assert.deepEqual(at(await app.openWeek(NEXT_MON)), ['2026-03-11']);
  await goTo(app, '2026-03-11');
  await app.checkIn('2026-03-11', SPOT);
  assert.deepEqual(at(await app.openWeek(NEXT_MON)), ['2026-03-12']);
});

// ---------- sprint cards ----------
test('every sprint card says to stop at any grab, and no other card does', async () => {
  const sprints = ['r1', 'r2', 'r9', 'r11', 'r12', 'r15', 'r16', 'r20', 'r21', 'r22', 'r23', 'r24', 'r25', 'r26', 'r31',
    'g27', 'b1', 'b2', 'b7', 'b8', 'b9', 'b20', 'b21', 'b22', 'b23', 's6', 's8', 's14'].sort();
  const all = ['red', 'orange', 'blue', 'skill', 'prevention', 'green'].flatMap(c => app0.get('EXERCISES')[c].flatMap(cat => cat.list));
  assert.deepEqual(all.filter(ex => app0.call('sprintNote', ex)).map(ex => ex.id).sort(), sprints);
  const app = await open(), w = await app.openWeek(MON);
  const rows = w.rowsByDate[MON], cards = rows.map(r => app.sheets(day(w, MON), rows, [r]));
  const told = cards.filter(c => /Stop at any grab or tightness\.<\/b> Don(?:'|&#39;)t test it\./.test(c)).map(c => c.match(/data-is="(\w+)"/)[1]);
  assert.deepEqual(told, ['r15']);
});

// ---------- the chart ----------
const chart = async days => {
  const app = await open();
  for(const [ago, values] of days) await app.checkIn(app.call('addDays', MON, -ago), values);
  return app.call('checkInChartHtml', MON);
};
const measures = page => Array.from(page.matchAll(/data-measure="(\w+)"/g), m => m[1]);

test('the chart shows each measure that has data, on its own scale, and nothing without check-ins', async () => {
  assert.equal(await chart([]), '');
  assert.deepEqual(measures(await chart([[1, { feel: 4, freshness: 4 }]])), ['feel', 'freshness']);
  const page = await chart([[3, { feel: 4, freshness: 4, watchScore: 60, hrv: 48 }], [1, { feel: 3, freshness: 5, watchScore: 80, sleep: 7.5, restingHr: 52, avgStress: 30 }]]);
  assert.deepEqual(measures(page), ['feel', 'freshness', 'watchScore', 'sleep', 'hrv', 'restingHr', 'avgStress']);
  assert.match(page, /48<small>ms<\/small>/);
  assert.match(page, /never change the plan/i);
});

test('the chart covers 28 days, leaves gaps for days not logged, and never draws a missing value', async () => {
  const page = await chart([[28, { feel: 1, freshness: 1 }], [27, { feel: 4, freshness: 4 }], [26, { feel: 4, freshness: 4 }], [3, { feel: 4, freshness: 4 }], [0, { feel: 3, freshness: 3 }]]);
  const feel = page.split('data-measure="feel"')[1].split('data-measure=')[0];
  assert.equal((feel.match(/<circle/g) || []).length, 4, 'the 29th day back is left out');
  assert.equal((feel.match(/<polyline/g) || []).length, 1, 'only the two days in a row are joined');
  assert.doesNotMatch(page, /NaN|undefined|null/);
});

test('an old check-in with words for answers does not break the chart', async () => {
  const app = await openApp({ now: MON + 'T09:00', seed: { 'readiness:2026-03-01': { logged: true, feel: 'ready', soreness: 3, bodyBattery: 70 } } });
  assert.equal(app.call('checkInChartHtml', MON), '');
});
