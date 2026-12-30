'use strict';
// The easy weeks after a season and the return that follows them. The rules are change 18
// (option A) in docs/research/change-plan.md and docs/plans/pr-19.md.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

// The season ends on Sunday 1 March, so the easy weeks start on 2 and 9 March.
const WEEK1 = '2026-03-02', WEEK2 = '2026-03-09', WEEK3 = '2026-03-16', WEEK4 = '2026-03-23', WEEK5 = '2026-03-30', WEEK6 = '2026-04-06';
const OVER = { start: '2025-12-01', end: '2026-03-01' };
const season = (start, end) => ({ start, end });
const event = (start, end = start, more = {}) => ({ id: 'ev' + start, name: 'Spring Fling', type: 'Tournament', start, end, prepDays: 0, recoveryDays: 0, pointLength: null, ...more });
const open = (settings = {}, seed = {}, now = WEEK1) => openApp({ now: now + 'T09:00', seed: {
  settings2: { seasonsSince: '2026-01-01', foundationStart: '2025-06-02', checklistDateKeyedSince: '2025-06-02', seasons: [OVER], ...settings }, progressionStart: '2025-06-02', ...seed } });
const phase = (app, date) => app.call('activeSeasonPhase', date);
const plus = (app, date, n) => app.call('addDays', date, n);
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
// Opens the app every day up to `date`, resting throughout.
const restUntil = async (app, date) => { for(let d = app.get('todayStr'); d <= date; d = plus(app, d, 1)) await goTo(app, d); };
const allRows = w => w.days.flatMap(d => w.rowsByDate[d.dateStr]);
// What no easy week may hold: speed work, landings, hard throws, or anything that loads sprinting, jumping, cutting or throwing hard.
function checkEasy(app, w, about = ''){
  assert.equal(w.phase, 'postseason', about);
  allRows(w).forEach(r => {
    const says = about + ' ' + r.ex.name;
    assert.ok(r.color !== 'red' && r.color !== 'skill' && r.catKey !== 'landing', says);
    assert.ok(!app.call('isHardWork', r.ex) && !app.call('isHardThrow', r.ex), says);
    assert.notEqual(r.ex.id, 'g27', says + ': build-ups in the practice warm-up');
  });
}
const units = w => ['orange', 'red', 'blue', 'skill'].map(c => w.days.reduce((n, d) => n + d.counts[c], 0));

// ---------- what a week holds ----------
test('an easy week has one light lift, two easy aerobic sessions, short Nordics and a rest day', async () => {
  for(const tier of [{}, { tier: 'build', buildSince: '2025-08-04' }, { tier: 'advanced', tierUnlockedAt: '2025-08-04' }]){
    const app = await open(tier), w = await app.openWeek(WEEK1), rows = allRows(w), about = tier.tier || 'foundation';
    checkEasy(app, w, about);
    assert.deepEqual(units(w), [2, 0, 2, 0], about);
    const lifts = rows.filter(r => r.color === 'orange');
    assert.equal(new Set(w.days.filter(d => d.counts.orange).map(d => d.dateStr)).size, 1);
    assert.deepEqual(lifts.map(r => r.catKey), ['lift_squat', 'lift_hinge', 'lift_push', 'lift_pull'], about);
    assert.ok(rows.filter(r => r.color === 'blue').every(r => r.catKey === 'aerobic_base'), about);
    assert.deepEqual(rows.filter(r => r.catKey === 'posterior_chain_prehab').map(r => r.ex.vol), ['1x3-4 slow', '1x20-30s/side'], about);
    assert.ok(w.restDay && !w.deload);
    assert.ok(w.days.filter(d => !d.isRest).every(d => d.back.post && d.back.share === 0.67));
  }
});

test('lifts are light at every step, and nobody is moved on to barbells or back from them', async () => {
  const at = async settings => { const app = await open(settings), w = await app.openWeek(WEEK1), d = w.days.find(x => x.counts.orange); return [d.lifts, app.call('liftingStep', WEEK1), app.call('readinessRpeCap', app.call('liftTarget', d).label, d.back.share)]; };
  assert.deepEqual(await at({}), ['first', 'first', 'RPE 6']);
  assert.deepEqual(await at({ tier: 'advanced', tierUnlockedAt: '2025-08-04' }), ['light', 'advanced', 'RPE 6']);
  const app = await open();
  app.set('compliance', Object.fromEntries(Array.from({ length: 10 }, (_, i) => [plus(app, '2026-01-05', 3 * i), { p: 6, d: 6, status: 'complete', op: 4, od: 4 }])));
  assert.deepEqual([app.call('liftingStep', WEEK1), app.call('planLifts', WEEK1), app.call('planLifts', WEEK5)], ['later', 'first', 'later']);
  assert.match(app.call('barbellsClosed'), /easy weeks/);
  // Agreed just before the season ended: they start after the return.
  app.set('settings.barbellsFrom', WEEK1);
  assert.equal(app.call('planLifts', WEEK1), 'first');
});

test('practices, limits, low check-ins and tournaments never bring hard work into one', async () => {
  const cases = {
    practices: async app => { for(const i of [1, 3, 5]) await app.setGame(plus(app, WEEK1, i), 4); },
    pickups: async app => { for(const i of [0, 2, 4, 6]) await app.setGame(plus(app, WEEK1, i), 2); },
    limits: app => app.setLimits({ knee: 'skip', running: 'easy' }),
    noRunning: app => app.setLimits({ running: 'skip' }),
    lighter: app => app.checkIn(WEEK1, 'lighter'), easy: app => app.checkIn(WEEK1, 'easy'), spot: app => app.checkIn(WEEK1, 'spot'),
    ill: app => app.checkIn(WEEK1, { feel: 1, freshness: 5, cause: 'ill' }),
    taper: app => app.addEvent({ start: '2026-04-02', end: '2026-04-05', prepDays: 21 })
  };
  for(const tier of [{}, { tier: 'advanced', tierUnlockedAt: '2025-08-04' }]) for(const [name, change] of Object.entries(cases)){
    const app = await open(tier);
    await change(app);
    checkEasy(app, await app.openWeek(WEEK1), name);
    if(phase(app, WEEK2) === 'postseason') checkEasy(app, await app.openWeek(WEEK2), name + ', week 2');
  }
});

test('a practice keeps its warm-up without build-ups or landings, and one session of short Nordics', async () => {
  const app = await open();
  await app.setGame('2026-03-04', 4);
  const w = await app.openWeek(WEEK1), rows = w.rowsByDate['2026-03-04'], d = w.days[2];
  assert.ok(rows.some(r => r.ex.id === 'g28') && rows.some(r => r.ex.id === 'g23'));
  const nordic = rows.find(r => r.ex.id === 'g1');
  assert.equal(nordic.ex.vol, '1x3-4 slow');
  assert.doesNotMatch(nordic.orderNote, /next session/);
  assert.match(app.call('practiceAdvice', d), /keep it relaxed or skip it\. No sprinting, no layouts and no hucks/);
  assert.match(app.call('practiceNotes', d)[0].why, /season is over/);
});

test('a day locked during the season, and a day swapped, hold nothing hard either', async () => {
  const app = await open({ tier: 'advanced', tierUnlockedAt: '2025-08-04' }, {}, '2026-02-26');
  app.set('settings.seasons', []);
  const before = await app.openWeek(WEEK1), hard = before.days.filter(d => d.counts.red || d.counts.skill || d.counts.orange);
  assert.ok(hard.length >= 3);
  for(const d of hard) await app.call('freezeDay', { ...d, plan: null }, before.rowsByDate[d.dateStr], 'locked');
  await app.call('saveSeasons', [OVER]);
  await goTo(app, WEEK1);
  checkEasy(app, await app.openWeek(WEEK1), 'locked');

  for(const color of ['red', 'orange', 'blue', 'skill', 'green']){
    const other = await open();
    const day = (await other.openWeek(WEEK1)).days.find(d => d.counts.blue).dateStr;
    other.set('daySubstitutions', { [day]: { originalColor: 'blue', substituteColor: color, substituteUnits: 3 } });
    checkEasy(other, await other.openWeek(WEEK1), 'swapped to ' + color);
  }
});

test('swap menus offer nothing hard', async () => {
  const app = await open({ tier: 'advanced', tierUnlockedAt: '2025-08-04' }), w = await app.openWeek(WEEK1);
  const bank = app.get('EXERCISES');
  for(const d of w.days.filter(x => x.back)) for(const r of w.rowsByDate[d.dateStr]) (bank[r.color] || []).filter(c => c.key === r.catKey).flatMap(c => c.list).forEach(ex => {
    if(app.call('isHardWork', ex)) assert.equal(app.call('swapFitsCheckIn', d, r, ex), false, ex.name);
  });
});

// ---------- how long it lasts ----------
test('the player can add two weeks, one at a time, and take them back', async () => {
  const app = await open(), now = () => { const p = app.call('postSeasonNow'); return p && [p.week, p.weeks, p.until, p.canAdd, p.ask]; };
  assert.deepEqual(now(), [1, 2, '2026-03-15', true, false]);
  await goTo(app, WEEK2);
  assert.deepEqual(now(), [2, 2, '2026-03-15', true, true]);
  await app.call('changePostWeeks', 1);
  assert.deepEqual(now(), [2, 3, '2026-03-22', true, false]);
  await app.call('changePostWeeks', -1);
  assert.deepEqual(now(), [2, 2, '2026-03-15', true, false], 'and the question has been answered');
  await app.call('changePostWeeks', 1);
  await goTo(app, WEEK3);
  assert.deepEqual(now(), [3, 3, '2026-03-22', true, true]);
  await app.call('changePostWeeks', 0);
  assert.deepEqual(now(), [3, 3, '2026-03-22', true, false], 'I\'m ready');
  await app.call('changePostWeeks', 1);
  await app.call('changePostWeeks', 1);
  assert.deepEqual(now(), [3, 4, '2026-03-29', false, false], 'four at most');
  await goTo(app, WEEK4);
  await app.call('changePostWeeks', -1);
  assert.equal(phase(app, WEEK4), 'postseason', 'a week under way stays easy');
  assert.deepEqual([now(), app.call('postSeasonNow').canTakeBack], [[4, 4, '2026-03-29', false, false], false], 'and the button is gone');
  await goTo(app, WEEK5);
  assert.equal(now(), null);
  await app.call('changePostWeeks', 1);
  assert.equal(phase(app, WEEK5), 'offseason', 'nothing to add to once they are over');
});

test('a tournament outside the season ends added weeks, and one under four weeks away leaves one easy week', async () => {
  const phases = async (events, extra) => { const app = await open({ postExtra: { from: WEEK1, weeks: extra, asked: null }, seasons: [OVER, season('2026-09-07', '2026-11-01')] }, { events }); return [WEEK1, WEEK2, WEEK3, WEEK4, WEEK5, WEEK6].map(d => phase(app, d)); };
  const P = 'postseason', I = 'inseason', O = 'offseason';
  assert.deepEqual(await phases([], 0), [P, P, O, O, O, O]);
  assert.deepEqual(await phases([], 2), [P, P, P, P, O, O]);
  assert.deepEqual(await phases([event('2026-04-04', '2026-04-05')], 2), [P, P, P, P, I, I]);
  assert.deepEqual(await phases([event('2026-03-31')], 2), [P, P, P, I, I, I], 'light days before it');
  assert.deepEqual(await phases([event('2026-03-28', '2026-03-29')], 0), [P, I, I, I, I, O], '27 days after the season');
  assert.deepEqual(await phases([event('2026-03-30')], 0), [P, P, O, I, I, I], '29 days');
});

test('two close seasons have one easy week between them, then a week at half the sets', async () => {
  const app = await open({ seasons: [OVER, season('2026-03-23', '2026-06-07')] });
  assert.deepEqual([WEEK1, WEEK2, WEEK3, WEEK4].map(d => phase(app, d)), ['postseason', 'inseason', 'inseason', 'inseason']);
  assert.deepEqual([app.call('postSeasonNow').canAdd, app.call('postSeasonNow').ask], [false, false]);
  checkEasy(app, await app.openWeek(WEEK1));
  await goTo(app, WEEK2);
  const w = await app.openWeek(WEEK2), back = w.days.find(d => d.back).back;
  assert.deepEqual([back.weeks, back.share, back.flying, back.hard], [1, 0.5, false, false]);
  await app.tick(WEEK2); await goTo(app, '2026-03-11'); await app.tick('2026-03-11');
  await goTo(app, WEEK3);
  assert.equal(app.call('timeAwayToday').back, null, 'over after a week with two days trained');
});

test('another season close behind is mentioned before adding a week', async () => {
  const app = await open({ seasons: [OVER, season('2026-03-30', '2026-06-07')] }, {}, WEEK2);
  assert.match(app.call('postSeasonCardHtml'), /season starts on/);
  assert.doesNotMatch((await open({}, {}, WEEK2)).call('postSeasonCardHtml'), /season starts on/);
});

// ---------- the return ----------
const returnAfter = async (extra, live = restUntil) => {
  const app = await open({ postExtra: { from: WEEK1, weeks: extra, asked: null } });
  const monday = plus(app, WEEK3, 7 * extra);
  await live(app, monday);
  return [app, monday];
};
test('two or three easy weeks lead to a two-week return, and four to a four-week one, even at rest', async () => {
  for(const [extra, weeks, share] of [[0, 2, 0.5], [1, 2, 0.5], [2, 4, 0.5]]){
    const [app, monday] = await returnAfter(extra), back = app.call('timeAwayToday').back;
    assert.deepEqual([back.weeks, back.week, back.share, back.hard, back.top, back.flying], [weeks, 0, share, false, false, false], extra + ' added');
    const w = await app.openWeek(monday);
    assert.equal(w.progWeek, 1);
    assert.ok(allRows(w).filter(r => r.color === 'red').every(r => r.catKey === 'acceleration'));
    // The same return in a week looked at from the start of the easy ones.
    const ahead = await open({ postExtra: { from: WEEK1, weeks: extra, asked: null } });
    assert.deepEqual((await ahead.openWeek(monday)).days.find(d => d.back).back, w.days.find(d => d.back).back);
  }
});

test('a player who does the easy weeks gets the same return, and full training after it', async () => {
  const app = await open();
  await app.liveThrough(WEEK1, '2026-03-15', () => true);
  await goTo(app, WEEK3);
  assert.deepEqual([app.call('timeAwayToday').back.weeks, app.call('timeAwayToday').back.week], [2, 0]);
  await app.liveThrough(WEEK3, '2026-03-29', () => true);
  await goTo(app, WEEK5);
  assert.equal(app.call('timeAwayToday').back, null);
});

test('"I kept training" doesn\'t cancel the return', async () => {
  const [app] = await returnAfter(0);
  app.set('settings.timeAway', { [WEEK3]: { why: 'trained' } });
  const back = app.call('timeAwayToday').back;
  assert.deepEqual([back.weeks, back.week, back.flying], [2, 0, false]);
});

test('rest before and after the easy weeks counts toward the time away', async () => {
  // Nothing since Friday 20 February: 10 days, two easy weeks and 10 more days.
  const app = await open({ foundationStart: '2025-06-02' }, { ['checklist:2026-02-19']: [] }, '2026-02-19');
  app.set('activities', [{ id: 'a', date: '2026-02-19', type: 'Run', min: 30 }]);
  await restUntil(app, '2026-03-26');
  const now = app.call('timeAwayToday');
  assert.deepEqual([now.ask, now.back.weeks], [true, 4]);
});

test('an unfinished four-week return stays at its smaller share and starts again after them', async () => {
  const app = await open({}, {}, '2026-02-23');
  app.set('activities', [{ id: 'a', date: '2026-01-05', type: 'Run', min: 30 }, { id: 'b', date: '2026-02-22', type: 'Run', min: 30 }]);
  assert.deepEqual([app.call('timeAwayToday').back.weeks, app.call('timeAwayToday').back.share], [4, 0.5]);
  await restUntil(app, WEEK1);
  assert.equal(app.call('timeAwayToday').back.share, 0.5);
  await restUntil(app, WEEK3);
  assert.deepEqual([app.call('timeAwayToday').back.weeks, app.call('timeAwayToday').back.week], [4, 0]);
});

test('illness and pain still ease an easy week, and pain still holds sprints back after it', async () => {
  const app = await open();
  await app.checkIn(WEEK1, { feel: 1, freshness: 5, cause: 'ill' });
  await goTo(app, '2026-03-03');
  assert.deepEqual([app.call('timeAwayToday').back.level, app.call('timeAwayToday').back.post], ['easy', true]);
  await app.checkIn('2026-03-03', { feel: 1, freshness: 4, cause: 'pain' });
  await restUntil(app, WEEK3);
  assert.equal(app.call('timeAwayToday').back.hurt, true);
});

// ---------- changes partway ----------
test('nothing makes an easy week harder before Monday, and the return still comes', async () => {
  const changes = {
    'removing the season': app => app.call('saveSeasons', []),
    'a phase set by hand': app => app.call('setSeasonPhase', 'preseason'),
    'a tournament that moves the season\'s end': async app => { app.set('events', [event('2026-03-20', '2026-03-21')]); },
    'a phase set on the version before': async app => { app.set('settings.seasonPhase', 'offseason'); app.set('settings.seasonHeld', { week: WEEK1, phase: 'inseason', from: 'inseason' }); }
  };
  for(const [name, change] of Object.entries(changes)){
    const app = await open({}, {}, '2026-03-04');
    assert.equal(phase(app, WEEK1), 'postseason');
    await change(app);
    checkEasy(app, await app.openWeek(WEEK1), name);
    assert.notEqual(phase(app, WEEK2), 'postseason', name);
    await restUntil(app, WEEK2);
    assert.equal(app.call('timeAwayToday').back.weeks, 1, name);
  }
});

test('a season that has just ended makes this week easy at once', async () => {
  const app = await open({ seasons: [] }, {}, '2026-03-04');
  assert.equal(phase(app, WEEK1), 'offseason');
  await app.call('saveSeasons', [OVER]);
  assert.equal(phase(app, WEEK1), 'postseason');
  assert.deepEqual(app.get('settings.postWeeks'), { noted: WEEK1, weeks: [WEEK1] });
});

test('an old season that is removed keeps its return', async () => {
  const [app] = await returnAfter(0);
  await app.call('saveSeasons', []);
  assert.equal(app.call('timeAwayToday').back.weeks, 2);
});

test('the card says how long the return will be, and the return agrees', async () => {
  // Opened first in the second week, so only that one counts.
  for(const [now, text, weeks] of [[WEEK1, /Then come two weeks/, 2], [WEEK2, /with a week at half the sets/, 1]]){
    const app = await open({}, {}, now);
    assert.match(app.call('postSeasonCardHtml'), text);
    await restUntil(app, WEEK3);
    assert.equal(app.call('timeAwayToday').back.weeks, weeks);
  }
});

test('weeks before this version never cause a return', async () => {
  // It arrives in the third week, or with no season at all.
  const late = await open({}, {}, WEEK3);
  assert.deepEqual([late.get('settings.postWeeks'), late.call('timeAwayToday').back, phase(late, WEEK1)], [{ noted: WEEK3, weeks: [] }, null, 'inseason']);
  const none = await open({ seasons: undefined });
  assert.equal(none.get('settings.postWeeks'), undefined, 'nothing is written without a season');
});

test('easy weeks nobody opened still lead to a return, even with practices on repeat', async () => {
  const app = await open({}, {}, '2026-02-27');
  for(let d = WEEK1; d <= '2026-03-20'; d = plus(app, d, 2)) await app.setGame(d, 3);
  await goTo(app, WEEK3);
  assert.deepEqual(app.get('settings.postWeeks.weeks'), [WEEK1, WEEK2]);
  assert.equal(app.call('timeAwayToday').back.weeks, 2);
});

test('nothing is written down until the player\'s history is confirmed', async () => {
  const app = await open({}, { _linkedUid: '"player"' });
  assert.equal(app.call('historyMode'), 'wait');
  assert.equal(app.get('settings.postWeeks'), undefined);
  assert.equal(phase(app, WEEK1), 'postseason', 'the week is easy all the same');
  await app.historyArrives('cache');
  assert.equal(app.get('settings.postWeeks'), undefined);
  await app.historyArrives('server');
  assert.deepEqual(app.get('settings.postWeeks.weeks'), [WEEK1]);
});

test('a tournament added to an easy week is played as normal, and the rest of the week stays easy', async () => {
  const app = await open({}, {}, '2026-03-04');
  await app.addEvent({ start: '2026-03-07', end: '2026-03-08', prepDays: 0, recoveryDays: 0 });
  const w = await app.openWeek(WEEK1), at = date => w.days.find(d => d.dateStr === date);
  assert.equal(w.phase, 'postseason');
  assert.deepEqual([at('2026-03-07').back, app.call('practiceAdvice', at('2026-03-07'))], [null, '']);
  assert.ok(w.rowsByDate['2026-03-07'].some(r => r.ex.id === 'g27'), 'a full warm-up');
  w.days.filter(d => d.dateStr < '2026-03-07' && d.back).forEach(d => assert.ok(d.back.post));
  assert.match(app.call('postSeasonCardHtml'), /stays easy until/);
});

test('a new stage waits until the return is over', async () => {
  for(const [now, weeks, waits] of [[WEEK1, [], true], [WEEK3, [WEEK1, WEEK2], true], ['2026-02-23', [], false]]){
    const app = await open({ postWeeks: { noted: weeks[1] || '2026-02-16', weeks } }, {}, now);
    assert.equal(app.call('afterSeason'), waits, now);
  }
});

test('the card allows for rest before the season ended', async () => {
  const app = await open({}, {}, WEEK1);
  app.set('activities', [{ id: 'a', date: '2026-02-08', type: 'Run', min: 30 }]);
  assert.match(app.call('postSeasonCardHtml'), /four weeks building back up/);
});

// ---------- scoring ----------
test('resting counts neither as missed days nor for or against trained weeks', async () => {
  const [app] = await returnAfter(0), before = (await open()).call('foundationProgress');
  const dates = Array.from({ length: 14 }, (_, i) => plus(app, WEEK1, i));
  assert.ok(dates.some(d => (app.get('compliance')[d] || {}).status === 'missed'), 'the saved score stays as the version before writes it');
  assert.ok(dates.every(d => { const s = app.call('scoreOn', d); return !s || s.status !== 'missed'; }));
  assert.deepEqual([app.call('missedLoadMultiplier').missed, app.call('foundationProgress').weeksLogged, app.call('timeAwayToday').ask], [0, before.weeksLogged, false]);
  assert.equal((await app.openWeek(WEEK2)).missedDays.length, 0);

  const done = await open();
  await done.liveThrough(WEEK1, '2026-03-15', () => true);
  await goTo(done, WEEK3);
  assert.deepEqual([done.call('foundationProgress').weeksLogged, done.call('foundationProgress').adherentWeeks], [before.weeksLogged, before.adherentWeeks]);
});

test('the app doesn\'t ask about time away in an easy week, but does after five more empty days', async () => {
  const app = await open({}, {}, '2026-03-01');
  await app.tick('2026-03-01');
  for(let d = WEEK1; d <= '2026-03-15'; d = plus(app, d, 1)){ await goTo(app, d); assert.equal(app.call('timeAwayToday').ask, false, d); }
  await restUntil(app, '2026-03-20');
  assert.equal(app.call('timeAwayToday').ask, false);
  await goTo(app, '2026-03-21');
  assert.equal(app.call('timeAwayToday').ask, true);
});

test('tests stay closed, and post-season doesn\'t count as a new season for them', async () => {
  const app = await open({ tier: 'advanced', tierUnlockedAt: '2025-08-04' }), w = await app.openWeek(WEEK1);
  assert.match(app.call('testsClosed', w.days[0]), /easy weeks/);
  assert.equal(app.call('testsDue'), null);
});

// ---------- the version before ----------
test('what is saved is something the version before can open', async () => {
  const app = await open();
  await app.call('changePostWeeks', 1);
  const saved = app.stored('settings2');
  assert.ok(['auto', 'offseason', 'preseason', 'inseason'].includes(saved.seasonPhase));
  assert.equal(saved.seasonHeld.phase, 'inseason', 'it would fail on "postseason"');
});
