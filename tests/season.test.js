'use strict';
// Season dates: what the phase is each week, how events move a season's edges, and when the
// app asks. The rules are change 13 (option B) in docs/research/change-plan.md and docs/plans/pr-18.md.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-03-02', LATER = '2026-06-01';
// Opened on 2 March. `seasonsSince` in the past means the week this version arrived is over.
const open = (settings = {}, seed = {}, now = MON) => openApp({ now: now + 'T09:00', seed: { settings2: { seasonsSince: '2026-01-01', foundationStart: '2025-06-02', checklistDateKeyedSince: '2025-06-02', ...settings }, ...seed } });
const phase = (app, date) => app.call('activeSeasonPhase', date);
const why = (app, date) => app.call('seasonNow', date).why;
const season = (start, end) => ({ start, end });
const event = (start, end = start, more = {}) => ({ id: 'ev' + start, name: 'Spring Fling', type: 'Tournament', start, end, prepDays: 0, recoveryDays: 0, pointLength: null, ...more });

// ---------- the phase ----------
test('a season sets the weeks before, during and after it', async () => {
  // Wednesday 6 May to Sunday 28 June.
  const app = await open({ seasons: [season('2026-05-06', '2026-06-28')] });
  const expected = [
    [MON, 'offseason', 'before'], ['2026-03-09', 'offseason', 'before'],
    ['2026-03-16', 'preseason', 'preseason'], ['2026-04-27', 'preseason', 'preseason'],   // 51 and 9 days before
    ['2026-05-04', 'inseason', 'season'], ['2026-06-22', 'inseason', 'season'],
    ['2026-06-29', 'postseason', 'after'], ['2026-07-06', 'postseason', 'after'],
    ['2026-07-13', 'offseason', 'events']
  ];
  expected.forEach(([date, p, w]) => assert.deepEqual([phase(app, date), why(app, date)], [p, w], date));
  assert.equal(phase(app, '2026-05-10'), 'inseason', 'any day of the week gives the week\'s phase');
});

test('pre-season is exactly eight weeks when a season starts on a Monday', async () => {
  const app = await open({ seasons: [season('2026-06-01', '2026-08-02')] });
  assert.deepEqual(['2026-03-30', '2026-04-06', '2026-05-25', '2026-06-01'].map(d => phase(app, d)), ['offseason', 'preseason', 'preseason', 'inseason']);
});

test('seasons under four weeks apart have one easy week between them, and four weeks leaves room for two and pre-season', async () => {
  const gap = async start => { const app = await open({ seasons: [season(start, '2026-08-30'), season('2026-03-09', '2026-05-03')] }); return ['2026-05-04', '2026-05-11', '2026-05-18', '2026-05-25'].map(d => why(app, d)); };
  const app = await open({ seasons: [season('2026-05-31', '2026-08-30'), season('2026-03-09', '2026-05-03')] });
  assert.deepEqual(['2026-05-04', '2026-05-11', '2026-05-18', '2026-05-25'].map(d => phase(app, d)), ['postseason', 'inseason', 'inseason', 'inseason']);
  assert.deepEqual(await gap('2026-05-31'), ['between', 'between', 'between', 'season'], '27 days');
  assert.deepEqual(await gap('2026-06-01'), ['after', 'after', 'preseason', 'preseason'], '28 days');
});

test('overlapping seasons are one, and in-season beats another season\'s pre-season', async () => {
  const app = await open({ seasons: [season('2026-03-09', '2026-05-03'), season('2026-04-13', '2026-06-07'), season('2026-04-20', '2026-04-26')] });
  for(let d = '2026-03-09'; d <= '2026-06-01'; d = app.call('addDays', d, 7)) assert.equal(why(app, d), 'season', d);
  assert.equal(app.call('joinedSeasons').length, 1);
});

test('an event up to three weeks away moves the edge of a season, and only from the player\'s own dates', async () => {
  const seasons = [season('2026-05-25', '2026-06-28')], first = async events => { const app = await open({ seasons }, { events }); return app.call('joinedSeasons')[0]; };
  assert.equal((await first([event('2026-05-02', '2026-05-04')])).start, '2026-05-02', 'three weeks from its nearest day');
  assert.equal((await first([event('2026-05-02', '2026-05-03')])).start, '2026-05-25', '22 days');
  assert.equal((await first([event('2026-05-09'), event('2026-04-25')])).start, '2026-05-09', 'the second is not pulled in by the first');
  assert.equal((await first([event('2026-07-19', '2026-07-20')])).end, '2026-07-20', 'after');
  assert.equal((await first([event('2026-07-20')])).end, '2026-06-28', '22 days after');
});

test('an event between two seasons is part of the first, and the easy week comes after it', async () => {
  const app = await open({ seasons: [season('2026-03-09', '2026-04-05'), season('2026-05-18', '2026-07-05')] }, { events: [event('2026-04-25', '2026-04-26')] });
  assert.deepEqual(['2026-04-06', '2026-04-20', '2026-04-27', '2026-05-11'].map(d => phase(app, d)), ['inseason', 'inseason', 'postseason', 'inseason'], 'only the gap after it has an easy week');
});

test('weeks around an event outside every season get in-season amounts, and nothing else does', async () => {
  const seasons = [season('2026-09-07', '2026-11-01')];
  const weeks = async ev => { const app = await open({ seasons }, { events: [ev] }); return ['2026-03-23', '2026-03-30', '2026-04-06', '2026-04-13', '2026-04-20'].map(d => why(app, d)); };
  assert.deepEqual(await weeks(event('2026-04-11', '2026-04-12')), ['before', 'before', 'event', 'event', 'before'], 'a weekend, and the week after');
  assert.deepEqual(await weeks(event('2026-04-06')), ['before', 'event', 'event', 'event', 'before'], 'a Monday: the weekend before it too');
  assert.deepEqual(await weeks(event('2026-04-11', '2026-04-12', { prepDays: 7, recoveryDays: 9 })), ['before', 'event', 'event', 'event', 'event'], 'its taper and recovery days');
});

test('with no season ahead, events decide alone, as they always have', async () => {
  for(const settings of [{}, { seasons: [] }, { seasons: [season('2025-05-01', '2025-10-19')] }]){
    const app = await open(settings), at = start => { app.set('events', [event(start)]); return phase(app, MON); };
    assert.deepEqual(['2026-02-19', '2026-02-20', '2026-03-30', '2026-03-31', '2026-05-11', '2026-05-12'].map(at),
      ['offseason', 'inseason', 'inseason', 'preseason', 'preseason', 'offseason'], JSON.stringify(settings));
  }
});

test('practices and league games never decide the season', async () => {
  const app = await open();
  for(const [week, days] of [[0, [1, 3, 5, 6]], [7, [1, 3, 5, 6]], [14, [1, 3]]]) for(const i of days) await app.setGame(app.call('addDays', MON, week + i), 4);
  assert.equal(phase(app, MON), 'offseason');
  assert.equal((await app.openWeek('2026-03-09')).phase, 'offseason');
});

test('a phase set by hand wins over the dates', async () => {
  const app = await open({ seasonPhase: 'preseason', seasons: [season(MON, '2026-05-03')] });
  assert.deepEqual([phase(app, MON), why(app, MON)], ['preseason', 'hand']);
});

test('broken saved dates are ignored', async () => {
  for(const seasons of [null, 'x', {}, [null, 3, {}, { start: 'x', end: '2026-05-03' }, { start: MON }, season('2026-05-03', MON)]]){
    const app = await open({ seasons });
    assert.deepEqual([phase(app, MON), app.call('joinedSeasons').length], ['offseason', 0], JSON.stringify(seasons));
  }
});

// ---------- the week under way ----------
test('the week this version arrives keeps counting practices, and the next one does not', async () => {
  const app = await open({ seasonsSince: undefined });
  assert.equal(app.get('settings.seasonsSince'), MON);
  for(const week of [0, 7]) for(const i of [1, 3, 5]) await app.setGame(app.call('addDays', MON, week + i), 3);
  assert.deepEqual([phase(app, MON), phase(app, '2026-03-09')], ['inseason', 'offseason']);
});

test('new dates make this week easier at once, and harder only from Monday', async () => {
  const app = await open({}, { events: [event('2026-03-14')] }, '2026-03-04');
  assert.equal(phase(app, MON), 'inseason');
  await app.call('saveSeasons', [season('2026-09-07', '2026-11-01')]);
  // The tournament is on Saturday 14 March, so next week is light anyway.
  assert.deepEqual(['2026-03-04', '2026-03-09', '2026-03-16', '2026-03-23'].map(d => phase(app, d)), ['inseason', 'inseason', 'inseason', 'offseason']);
  assert.equal(why(app, MON), 'held');

  const other = await open({}, {}, '2026-03-04');
  await other.call('saveSeasons', [season('2026-04-06', '2026-05-31')]);
  assert.deepEqual([MON, '2026-03-09'].map(d => phase(other, d)), ['offseason', 'preseason'], 'pre-season waits too');
  await other.call('saveSeasons', [season('2026-03-01', '2026-05-31')]);
  assert.equal(phase(other, MON), 'inseason', 'in-season does not wait');
  await other.call('saveSeasons', []);
  assert.deepEqual([MON, '2026-03-09'].map(d => phase(other, d)), ['inseason', 'offseason'], 'nor does removing it bring the harder week back');
});

test('using the dates instead of a phase set by hand waits for Monday, and keeping it changes nothing', async () => {
  const dates = [season('2026-09-07', '2026-11-01')], app = await open({ seasonPhase: 'inseason' });
  await app.call('saveSeasons', dates, false);
  assert.deepEqual([phase(app, MON), phase(app, '2026-03-09'), app.get('settings.seasonPhase')], ['inseason', 'inseason', 'inseason']);
  await app.call('saveSeasons', dates, true);
  assert.deepEqual([phase(app, MON), phase(app, '2026-03-09'), app.get('settings.seasonPhase')], ['inseason', 'offseason', 'auto']);
});

test('going back to Auto by hand waits for Monday too', async () => {
  const app = await open({ seasonPhase: 'inseason', seasons: [season('2026-09-07', '2026-11-01')] });
  await app.call('setSeasonPhase', 'auto');
  assert.deepEqual([phase(app, MON), phase(app, '2026-03-09')], ['inseason', 'offseason']);
  await app.call('setSeasonPhase', 'offseason');
  assert.equal(phase(app, MON), 'offseason', 'a phase chosen by hand starts at once');
});

test('a season under way outranks the old practice rule, so the reason shown is right', async () => {
  const app = await open({ seasonsSince: undefined, seasons: [season('2026-02-02', '2026-05-31')] });
  for(const i of [1, 3, 5]) await app.setGame(app.call('addDays', MON, i), 3);
  assert.equal(why(app, MON), 'season');
});

test('a light lifting week keeps its effort when it turns in-season partway through', async () => {
  const back = n => new Date(Date.UTC(2026, 2, 4 - 7 * n)).toISOString().slice(0, 10), weeks = Array.from({ length: 16 }, (_, i) => back(16 - i));
  const app = await open({ barbellsFrom: '2026-01-05' }, { progressionStart: '2025-06-02' }, '2026-03-04');
  app.set('compliance', Object.fromEntries(weeks.map(d => [d, { p: 6, d: 6, status: 'complete', op: 4, od: 4 }]))); app.call('clearProgressionMemo');
  const steps = {};
  for(const monday of [MON, '2026-03-09', '2026-03-16', '2026-03-23']){
    app.setClock(app.call('addDays', monday, 2) + 'T09:00'); await app.noticeNewDay();
    app.set('compliance', Object.fromEntries(weeks.concat([MON, '2026-03-09', '2026-03-16'].filter(m => m < monday).map(m => app.call('addDays', m, 2))).map(d => [d, { p: 6, d: 6, status: 'complete', op: 4, od: 4 }]))); app.call('clearProgressionMemo');
    await app.call('saveSeasons', []);
    const before = app.call('liftingStep', monday);
    await app.call('saveSeasons', [season(monday, '2026-07-05')]);
    await app.call('saveSeasons', [season(monday, '2026-07-05'), season('2026-09-07', '2026-11-01')]);
    const step = app.call('liftingStep', monday), order = ['light', 'steady', 'heavy'];
    assert.equal(phase(app, monday), 'inseason');
    assert.ok(order.indexOf(step) <= order.indexOf(before), monday + ' ' + before + ' to ' + step);
    steps[before] = step;
    assert.equal(app.call('liftingStep', app.call('addDays', monday, 7)), 'steady', 'the next week is the usual in-season one');
    await app.call('saveSeasons', []); app.set('settings.seasonHeld', null);
  }
  assert.equal(steps.light, 'light');
});

test('signed in, the card and the end of the old practice rule wait for the history to load', async () => {
  const app = await openApp({ now: MON + 'T09:00', storage: new Map([['husky__linkedUid', '"player"']]) });
  assert.equal(app.call('historyMode'), 'wait');
  assert.deepEqual([app.call('seasonDue'), app.call('seasonCardWaiting'), app.get('settings.seasonsSince')], [false, false, undefined]);
  app.set('Sync.loaded', 'server');
  assert.equal(app.call('seasonCardWaiting'), true, 'Today was drawn without it');
  await app.historyArrives('server');
  assert.equal(app.get('settings.seasonsSince'), MON);
  app.call('seasonCardHtml');
  assert.equal(app.call('seasonCardWaiting'), false);
});

test('the preview says what saving does', async () => {
  const dates = [season('2026-04-06', '2026-05-31')];
  for(const settings of [{}, { seasonPhase: 'inseason' }, { seasons: [season('2026-02-02', '2026-04-05')] }, { seasons: [season('2026-01-05', '2026-02-22')] }]){
    const app = await open(settings), { thisWeek, nextWeek } = app.call('previewSeasons', dates);
    await app.call('saveSeasons', dates, true);
    assert.deepEqual([thisWeek, nextWeek], [phase(app, MON), phase(app, '2026-03-09')], JSON.stringify(settings));
  }
  const app = await open({}, { events: [event('2026-03-14'), event('2026-03-20'), event('2026-05-02')] });
  assert.deepEqual(app.call('previewSeasons', dates).outside.map(e => e.start), ['2026-03-14'], 'the second is within three weeks, the last too far to matter now');
});

// ---------- asking ----------
test('the app asks until it has dates, waits eight weeks after "Not sure", and asks again after the last season', async () => {
  const app = await open(), due = () => app.call('seasonDue');
  assert.equal(due(), true);
  await app.call('askSeasonLater');
  assert.deepEqual([due(), app.get('settings.seasonAskOn')], [false, '2026-04-27']);
  await app.call('saveSeasons', [season('2026-03-09', '2026-04-05')]);
  app.setClock('2026-04-05T09:00'); await app.noticeNewDay();
  assert.equal(due(), false);
  app.setClock('2026-04-06T09:00'); await app.noticeNewDay();
  assert.equal(due(), true);
  app.set('events', [event('2026-04-18')]);
  assert.equal(due(), false, 'an event has moved the end');
  assert.equal((await open({ seasonPhase: 'offseason' })).call('seasonDue'), false, 'set by hand');
  assert.equal((await open({ seasons: [season(LATER, '2026-08-01')] })).call('seasonDue'), false);
});

test('dates that cannot be right are refused', async () => {
  const app = await open(), problem = (a, b) => app.call('seasonProblem', a, b);
  assert.equal(problem('2026-01-05', '2026-05-31'), '');
  assert.equal(problem(MON, MON), '');
  assert.equal(problem('2025-10-01', '2026-02-16'), '', 'one that just ended still eases out');
  for(const [a, b] of [['', '2026-05-31'], [MON, ''], ['2026-05-31', MON], ['2025-10-01', '2026-02-15'], ['2026-03-02', '2027-01-01']]) assert.notEqual(problem(a, b), '', a + ' ' + b);
});

// ---------- the plan ----------
test('each phase from dates plans the same week as that phase set by hand', async () => {
  const cases = { inseason: [season(MON, '2026-05-03')], preseason: [season('2026-04-20', '2026-06-28')], offseason: [season('2026-09-07', '2026-11-01')] };
  for(const [name, seasons] of Object.entries(cases)) for(const games of [[], [[1, 3], [3, 3]], [[1, 4], [3, 3], [5, 3]]]){
    const plan = async settings => {
      const app = await open(settings);
      for(const [i, level] of games) await app.setGame(app.call('addDays', '2026-03-09', i), level);
      const w = await app.openWeek('2026-03-09');
      return w.days.map(d => (w.rowsByDate[d.dateStr] || []).map(r => r.ex.id + ' ' + r.ex.vol));
    };
    assert.deepEqual(await plan({ seasons }), await plan({ seasonPhase: name }), name + ' ' + JSON.stringify(games));
  }
});
