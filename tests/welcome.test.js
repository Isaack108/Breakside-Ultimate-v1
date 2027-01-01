'use strict';
// The welcome line on Today: js/ui/welcome.js. It greets by the clock and the name, and adds a sentence only on a day
// that nothing has changed. Around pain, illness, limits and easing back it says hello, or nothing.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { openApp } = require('./load-app.js');

const TODAY = '2026-03-11';   // a Wednesday
const add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const base = { tier: 'foundation', foundationStart: '2026-01-05', goal: 'competitive', name: 'Sam' };
const checkIn = (answers, date = TODAY) => ({ ['readiness:' + date]: { logged: true, ...answers } });
const GOOD = checkIn({ feel: 4, freshness: 4 });
const session = (date, kind, level = 3) => ({ ['daystatus2:' + date]: { level, kind, off: false } });
const event = (type, start, more = {}) => ({ events: [{ id: 'ev', name: 'Regionals', type, start, end: start, prepDays: 3, recoveryDays: 1, pointLength: null, ...more }] });
const open = ({ date = TODAY, time = '17:10', seed = {}, ...settings } = {}) => openApp({ now: date + 'T' + time, seed: { settings2: { ...base, ...settings }, ...seed } });

// The line on the drawn screen, as its two halves. null for no line.
const text = html => html.replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
async function screen(app){
  app.run('root.querySelector = (real => sel => /^#panel-da(?:y|te)$/.test(sel) ? ((globalThis.dayPanels ||= {})[sel] ||= real(sel)) : real(sel))(root.querySelector), 0', 'root');
  await app.call('renderDay');
  return app.run('globalThis.dayPanels["#panel-" + dayPanel()].innerHTML', 'renderDay');
}
async function line(app){
  const html = (await screen(app)).match(/<p class="welcome"[^>]*>(<span[^>]*>.*?<\/span>)(.*?)<\/p>/);
  return html && { hello: text(html[1]), says: text(html[2]).trim() };
}
async function lineOn(options){ return line(await open(options)); }
const alone = { hello: 'Evening, Sam.', says: '' };
const with_ = says => ({ hello: 'Evening, Sam.', says });

// Today's day and rows, to ask about a day that is hard to reach through the calendar.
async function today(app, date = TODAY){
  const w = await app.openWeek(app.call('mondayOf', date)), d = w.days.find(x => x.dateStr === date), rows = w.rowsByDate[date];
  return { d, rows, ask: (change = {}, own = rows, stored = { logged: false }, low = 0) => app.call('welcomeWords', { ...d, ...change }, own, stored, low, null) };
}

// ---------- the greeting ----------
test('it greets by the clock, and after midnight with one that suits any hour', async () => {
  for(const [time, word] of [['00:30', 'Hi'], ['04:59', 'Hi'], ['05:00', 'Morning'], ['11:59', 'Morning'], ['12:00', 'Afternoon'], ['16:59', 'Afternoon'], ['17:00', 'Evening'], ['23:59', 'Evening']]){
    assert.equal((await lineOn({ time })).hello, word + ', Sam.', time);
  }
});

test('the greeting follows the clock without a redraw, which would clear a weight being typed', async () => {
  const app = await open({ time: '11:58' });
  app.run('root.querySelector = (real => sel => /data-greeting/.test(sel) ? (globalThis.greeting ||= { textContent: "Morning, Sam." }) : real(sel))(root.querySelector), 0', 'root');
  app.run('renderDay = () => { throw new Error("redrawn"); }, 0', 'renderDay');
  app.setClock(TODAY + 'T12:01');
  assert.equal(await app.noticeNewDay(), false);
  assert.equal(app.run('globalThis.greeting.textContent', 'renderDay'), 'Afternoon, Sam.');
});

test('it works without a name, and a name is only ever text', async () => {
  assert.equal((await lineOn({ name: undefined })).hello, 'Evening.');
  assert.equal((await lineOn({ name: '   ' })).hello, 'Evening.');
  const app = await open({ name: '<b onclick="x">O\'Neil & co' }), html = await screen(app);
  assert.doesNotMatch(html, /<b onclick/);
  assert.equal((await line(app)).hello, 'Evening, <b onclick="x">O\'Neil & co.');
  assert.equal((await lineOn({ name: 'Maximiliana-Alexandra O’Connor' })).hello, 'Evening, Maximiliana-Alexandra O’Connor.');
});

// ---------- the sentence ----------
const row = (color, catKey, id) => ({ color, catKey, slotKey: color + catKey + id, ex: { id, name: id }, checked: false });
const WARM = row('prevention', 'warm_up', 'g15'), SPRINT = row('red', 'acceleration', 'r15'), JUMP = row('red', 'build_jumps', 'r27'), LIFT = row('orange', 'lift_squat', 'o23'), RUN = row('blue', 'rsa', 'b1'), BIKE = row('blue', 'alt_modality', 'b5'), THROW = row('skill', 'throwing_power', 's1');

test('on a full training day it goes by the exercises, not the name of the day', async () => {
  const app = await open(), { ask } = await today(app), fresh = { logged: true, feel: 5, freshness: 4 };
  const cases = [
    [[WARM, SPRINT, LIFT], 'The fast work comes before the lifts.', 'Fresh legs, good day to sprint.'],
    [[WARM, SPRINT, THROW], 'Take your full rest, so every sprint is fast.', 'Fresh legs, good day to sprint.'],
    [[WARM, JUMP, THROW], 'Take your full rest, so every jump is sharp.', 'Fresh legs, good day to jump.'],
    [[WARM, row('red', 'acceleration', 'r23'), THROW], '', ''],   // build-up runs, after speed days lost to soreness
    [[WARM, LIFT, RUN], 'Clean reps count more than heavy ones.', 'Fresh legs, good day to lift.'],
    [[WARM, RUN, THROW], 'Today is for the long points.', 'Fresh legs, good day to run.'],
    [[WARM, BIKE], 'Today is for the long points.', 'Today is for the long points.'],
    [[WARM, THROW], 'Bring a disc.', 'Bring a disc.'],
    [[WARM], 'This is the work that helps keep you playing.', 'This is the work that helps keep you playing.']
  ];
  for(const [rows, before, after] of cases){
    const names = rows.map(r => r.ex.id).join(' ');
    assert.equal(ask({}, rows).words, before, names);
    assert.equal(ask({}, rows, fresh).words, after, names + ', fresh');
    assert.equal(ask({}, rows, { logged: true, feel: 5, freshness: 3, soreWhere: 'all' }).words, before, names + ', a bit sore all over');
    assert.equal(ask({}, rows, { logged: true, feel: 3, freshness: 5 }).words, before, names + ', feels okay');
  }
});

test('the real Today has it, and a good check-in changes it', async () => {
  const app = await open(), before = await line(app);
  assert.equal(before.hello, 'Evening, Sam.');
  assert.ok(before.says);
  assert.deepEqual(await line(app), before, 'the same every time');
  assert.match((await lineOn({ seed: GOOD })).says, /^Fresh legs, good day to (?:sprint|lift|run)\.$/);
});

test('the fast work does come first on a day that says so', async () => {
  for(const more of [{}, { tier: 'build', buildSince: '2025-11-03', foundationStart: '2025-06-02' }, { tier: 'advanced', foundationStart: '2025-06-02' }]){
    const app = await open({ ...more });
    for(let week = 0; week < 6; week++){
      const w = await app.openWeek(add('2026-03-09', 7 * week));
      for(const d of w.days){
        const rows = w.rowsByDate[d.dateStr], red = rows.findLastIndex(r => r.color === 'red'), lift = rows.findIndex(r => r.color === 'orange');
        if(red >= 0 && lift >= 0) assert.ok(red < lift, d.dateStr);
      }
    }
  }
});

test('practices, games, events and the days before one', async () => {
  for(const [name, options, want] of [
    ['practice', { seed: session(TODAY, 'practice') }, 'Today you train with your team.'],
    ['game', { seed: session(TODAY, 'game', 4) }, 'This is what you train for.'],
    ['tournament', { seed: event('Tournament', TODAY) }, 'This is what you train for.'],
    ['tryout', { seed: event('Tryout', TODAY) }, 'This is what you train for.'],
    ['camp', { seed: event('Camp', TODAY) }, ''],
    ['another event', { seed: event('Other', TODAY) }, ''],
    ['just before a tournament', { seed: event('Tournament', '2026-03-13') }, 'Not long now.']
  ]) assert.deepEqual(await lineOn(options), with_(want), name);
  const { ask } = await today(await open({ seed: session(TODAY, 'practice') }));
  assert.equal(ask({ cls: 'semi', session: null }).words, 'Playing is training too.');
});

test('a day of rest names what is next, in its own word', async () => {
  const rest = { restDay: 'Wednesday' };
  for(const [name, seed, want] of [
    ['practice', session('2026-03-12', 'practice'), 'Rest up for tomorrow\'s practice.'],
    ['game', session('2026-03-12', 'game', 4), 'Rest up for tomorrow\'s game.'],
    ['training', {}, 'Rest up for tomorrow\'s training.']
  ]) assert.deepEqual(await lineOn({ ...rest, seed }), with_(want), name);
  const app = await open(rest), { d, rows } = await today(app), ahead = more => app.call('welcomeWords', d, rows, { logged: false }, 0, { d: { ...d, isRest: false, dateStr: '2026-03-12', ...more } }).words;
  assert.equal(ahead({ dateStr: '2026-03-14', session: 'game' }), 'Rest up for Saturday\'s game.');
  assert.equal(app.call('welcomeWords', d, rows, { logged: false }, 0, null).words, '', 'nothing within a week');
  const ev = type => ({ status: { source: 'event', event: { type, start: '2026-03-12', end: '2026-03-12' } }, session: 'game' });
  assert.deepEqual(['Tournament', 'Tryout', 'Camp', 'Other', undefined].map(type => ahead(ev(type))), ['Rest up for tomorrow\'s tournament.', 'Rest up for tomorrow\'s tryout.', '', '', '']);
  assert.equal(ahead({ cls: 'semi', session: null }), 'Rest up for tomorrow\'s pickup.');
  assert.equal(ahead({ session: 'practice', back: { level: 'lighter' } }), '', 'easing back');
});

test('less because of how the player feels is part of the plan, once every question is answered', async () => {
  for(const [name, answers, want] of [
    ['lighter', { feel: 2, freshness: 5 }, 'Doing a bit less is part of the plan.'],
    ['sore all over', { feel: 4, freshness: 2, soreWhere: 'all' }, 'Doing a bit less is part of the plan.'],
    ['easy', { feel: 1, freshness: 4, cause: 'tired' }, 'Doing a bit less is part of the plan.'],
    ['why not answered', { feel: 1, freshness: 4 }, ''],
    ['where not answered', { feel: 4, freshness: 2 }, '']
  ]) assert.deepEqual(await lineOn({ seed: checkIn(answers) }), with_(want), name);
  for(const seed of [session(TODAY, 'practice'), session(TODAY, 'game', 4), event('Tournament', TODAY)]) assert.deepEqual(await lineOn({ seed: { ...seed, ...checkIn({ feel: 2, freshness: 5 }) } }), alone);
});

// ---------- the first day ----------
test('the first day of the plan has its own', async () => {
  const first = { setupDone: TODAY, adult: true, foundationStart: TODAY, plansSince: TODAY };
  assert.deepEqual(await lineOn(first), { hello: 'Welcome, Sam.', says: 'Your plan starts today.' });
  assert.deepEqual(await lineOn({ ...first, seed: session(TODAY, 'practice') }), { hello: 'Welcome, Sam.', says: 'Today you train with your team.' });
  // Another phone of someone who has trained for months, and someone who already trained when setup was new.
  assert.equal((await lineOn({ plansSince: TODAY })).hello, 'Evening, Sam.');
  assert.equal((await lineOn({ setupDone: TODAY, adult: true })).hello, 'Evening, Sam.');
});

// ---------- only the greeting ----------
test('nothing is added around pain, limits, easing back or a day the plan has made smaller', async () => {
  const limits = { areas: { throwing: 'easy' }, skipEx: [], note: '', since: '2026-03-01' };
  const lowWeeks = n => Object.assign({}, ...Array.from({ length: 7 * n }, (_, i) => checkIn({ feel: 2, freshness: 4 }, add('2026-03-08', -i))));
  for(const [name, options] of [
    ['a sore leg', { seed: checkIn({ feel: 4, freshness: 3, soreWhere: 'leg' }) }], ['a sore shoulder', { seed: checkIn({ feel: 4, freshness: 3, soreWhere: 'upper' }) }],
    ['injury limits', { limits }], ['injury limits and a good check-in', { limits, seed: GOOD }],
    ['pain yesterday', { seed: { 'hurt:2026-03-10': true, ...GOOD } }], ['something hurt today', { seed: { 'hurt:2026-03-11': true, ...GOOD } }],
    ['one low week', { seed: { ...lowWeeks(1), ...GOOD } }], ['two', { seed: { ...lowWeeks(2), ...GOOD } }], ['three', { seed: { ...lowWeeks(3), ...GOOD } }],
    ['a day off', { seed: { ['daystatus2:' + TODAY]: { level: 0, off: true } } }]
  ]) assert.deepEqual(await lineOn(options), alone, name);
  const app = await open(), { ask, rows } = await today(app);
  for(const [name, change] of [
    ...[{ level: 'lighter' }, { weeks: 2, share: 0.5 }, { post: true }, { wait: true }, { needsRuns: true }, { noJumps: true }].map(back => ['easing back: ' + Object.keys(back)[0], { back }]),
    ['a deload', { deload: true }], ['an early taper day', { taper: { daysOut: 9, event: { name: 'Regionals' } }, taperShare: 0.5 }],
    ['a hard day next to it', { tookLate: true }], ['hard throws wait', { tookThrows: true, throwsOff: 'arm' }], ['a new plan after a sore arm', { throwsOff: 'arm' }], ['the same, easier', { throwStep: -1 }]
  ]) for(const stored of [{ logged: false }, { logged: true, feel: 5, freshness: 5 }]) assert.equal(ask(change, rows, stored).words, '', name);
});

test('a practice or game close to a tournament, where the advice is to do less, gets only the greeting', async () => {
  const soon = event('Tournament', '2026-03-13'), over = event('Tournament', '2026-03-10', { recoveryDays: 2 });
  for(const near of [soon, over]) for(const play of [session(TODAY, 'practice'), session(TODAY, 'game', 4)]) for(const more of [{}, GOOD]) assert.deepEqual(await lineOn({ seed: { ...near, ...play, ...more } }), alone);
});

test('the days after a sore arm get only the greeting while hard throws wait', async () => {
  const seed = checkIn({ feel: 4, freshness: 2, soreWhere: 'upper' }, '2026-03-10'), app = await open({ seed }), { d } = await today(app);
  assert.ok(d.throwsOff === 'arm' || d.throwStep < 0, 'hard throws wait');
  assert.deepEqual(await line(app), alone);
});

test('the question about days away comes alone', async () => {
  const app = await open({ seed: GOOD });
  app.run('timeAwayToday = () => ({ ask: true }), 0', 'timeAwayToday');
  assert.deepEqual(await line(app), alone);
});

// ---------- no line ----------
test('someone who should rest first, or who stopped, gets the advice and no greeting', async () => {
  for(const cause of ['pain', 'ill']) for(const more of [{}, session(TODAY, 'practice')]) assert.equal(await lineOn({ seed: { ...more, ...checkIn({ feel: 1, freshness: 4, cause }) } }), null, cause);
  const app = await open({ seed: GOOD });
  app.call('stopForToday');
  assert.equal(await line(app), null);
  app.call('carryOn');
  assert.deepEqual(await line(app), alone, 'carried on');
});

test('it stays the same until the day is done, so that a tick never moves the list under the next one', async () => {
  const app = await open({ seed: GOOD }), first = await line(app), { rows } = await today(app);
  assert.ok(first.says);
  for(const r of rows.slice(0, -1)){
    await app.tick(TODAY, x => x.slotKey === r.slotKey && x.ex.id === r.ex.id);
    assert.deepEqual(await line(app), first, r.ex.name);
  }
  await app.tick(TODAY);
  assert.equal(await line(app), null, 'all done');
});

test('only the Today tab has it, not the same day in Plan nor another day', async () => {
  const app = await open({ seed: GOOD });
  for(const date of [TODAY, '2026-03-10', '2026-03-12']){
    app.openDay(date);
    assert.equal(await line(app), null, date);
  }
});

// ---------- the words ----------
test('it never pushes, and never promises', () => {
  const code = fs.readFileSync(path.join(__dirname, '..', 'js/ui/welcome.js'), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(code, /Math\.random|!'|streak|missed|more sets|push|harder/i);
});
