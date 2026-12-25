'use strict';
// Tapers before tournaments: main events, half-size training, the sprints that keep legs sharp, and
// what is never planned close to an event. The rules are in docs/training-principles.md ("Tapers").

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MEDIUM = 3;
const MON = '2026-04-06', SAT = '2026-04-18', SUN = '2026-04-19';   // SAT is 12 days on
const add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const out = n => add(SAT, -n);   // the date that many days before the event
const trained = weeks => {
  const days = {};
  for(let w = 1; w <= weeks; w++) for(let n = 0; n < 7; n++)
    days[add(MON, -7 * w + n)] = { p: 8, d: 8, status: 'complete', op: 4, od: 4, sp: 2, sd: 2, vp: 2, vd: 2, acc: true, land: true };
  return days;
};
const open = ({ now = MON, weeks = 10, tier = 'foundation', seed = {}, storage, ...settings } = {}) => openApp({ now: now + 'T09:00', storage,
  seed: { settings2: { tier, seasonPhase: 'inseason', foundationStart: add(MON, -200), buildSince: add(MON, -60), checklistDateKeyedSince: add(MON, -200), ...settings },
    compliance: trained(weeks), progressionStart: add(MON, -200), ...seed } });
const main = (app, more = {}) => app.addEvent({ start: SAT, end: SUN, prepDays: 3, recoveryDays: 2, main: true, ...more });
const normal = (app, more = {}) => app.addEvent({ start: SAT, end: SUN, prepDays: 3, recoveryDays: 2, ...more });
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
// Both weeks as one list of days, each with its rows.
const plan = async app => {
  const weeks = [await app.openWeek(MON), await app.openWeek(add(MON, 7))];
  return weeks.flatMap(w => w.days.map(d => ({ ...d, rows: w.rowsByDate[d.dateStr] })));
};
const on = (days, date) => days.find(d => d.dateStr === date);
const rowsOf = (d, color) => d.rows.filter(r => r.color === color);
const datesWith = (days, fits) => days.filter(d => d.rows.some(fits)).map(d => d.dateStr);
const isSharp = r => r.slotKey.endsWith(':sharp'), isTopUp = r => r.slotKey.endsWith(':top-up'), isFlying = r => ['r24', 'r25', 'r26'].includes(r.ex.id);
const isLift = r => r.color === 'orange';
const shown = (app, d) => app.call('exerciseRowsHtml', d, d.rows);

// ---------- which days ----------
test('a main event tapers for 7 days in Foundation and 10 later, or as long as the player chose', async () => {
  for(const [tier, chosen, first] of [['foundation', undefined, 7], ['build', undefined, 10], ['advanced', undefined, 10], ['advanced', 14, 14], ['foundation', 5, 5]]){
    const app = await open({ tier });
    await main(app, chosen ? { taperDays: chosen } : {});
    assert.equal(app.call('taperOn', out(first)).daysOut, first, tier);
    assert.equal(app.call('taperOn', out(first + 1)), null);
    assert.equal(app.call('taperOn', out(4)).daysOut, 4);
    assert.equal(app.call('taperOn', out(3)), null, 'the last three days have the taper status');
    for(const n of [3, 2, 1]) assert.equal(app.call('getEffectiveStatus', out(n)).source, 'taper');
    assert.equal(app.call('getEffectiveStatus', out(4)).source, 'manual');
    // What the version before this one goes by, and so what a day's saved score says.
    assert.equal(app.call('getEventPhase', out(4)), null);
  }
});
test('a normal event has no early taper days, and one saved with a longer taper trains at half size', async () => {
  const app = await open();
  await normal(app);
  assert.equal(app.call('taperOn', out(4)), null);
  app.set('events', []);
  await normal(app, { prepDays: 9 });
  assert.equal(app.call('taperOn', out(9)).daysOut, 9);
  assert.equal(app.call('getEffectiveStatus', out(4)).source, 'manual');
  assert.ok((await plan(app)).some(d => d.taper && d.rows.some(isLift)));
});

// ---------- what the days hold ----------
for(const tier of ['foundation', 'build', 'advanced']) test('a main taper: ' + tier, async () => {
  const app = await open({ tier });
  await main(app);
  const days = await plan(app), early = days.filter(d => d.taper);
  assert.equal(early.length, tier === 'foundation' ? 4 : 7);
  for(const d of early){
    assert.equal(d.taperShare, 0.5);
    assert.ok(d.rows.filter(r => r.color === 'blue').every(isTopUp), 'practice is the conditioning');
    assert.ok(rowsOf(d, 'skill').length <= 1 && !d.hardThrows && d.throwStep <= 1, 'throwing is short and easy');
    if(d.taper.daysOut < 5) assert.deepEqual(rowsOf(d, 'orange'), [], 'no lifts in the last days');
    if(d.taper.daysOut < 7) assert.deepEqual(rowsOf(d, 'red'), [], 'sharpening is the last speed session');
  }
  const lifts = datesWith(days, isLift);
  assert.ok(lifts.some(date => date >= out(7) && date <= out(5)), 'a last lift 5-7 days out: ' + lifts);
  // Three accelerations three days out, and half the flying sprints for those who have them.
  assert.deepEqual(datesWith(days, isSharp), [out(3)]);
  assert.deepEqual(rowsOf(on(days, out(3)), 'red').map(r => r.ex.vol), tier === 'advanced' ? ['3x20m, 90-120s rest', '2x20m fly, 5 min rest'] : ['3x20m, 90-120s rest']);
  assert.deepEqual(days.filter(d => d.taper || d.status.source === 'taper').flatMap(d => d.unplaced ? Object.values(d.unplaced) : []).filter(Boolean), [], 'nothing is called trimmed');
});

test('half the sets at the same weight, and never half of a half', async () => {
  const app = await open({ tier: 'advanced' });
  await main(app);
  const lift = (await plan(app)).find(d => d.taper && d.rows.some(isLift)), html = await shown(app, lift);
  assert.match(html, /2x6-8[^<]*\(trimmed from 4x6-8\)/);
  assert.deepEqual(app.call('liftTarget', lift), { label: 'RPE 7-8', desc: '(same weight as last time, fewer sets)' });
  assert.doesNotMatch(html, /RPE \d+ max/);
  const eased = r => app.call('setShare', { ...lift, back: { share: r } }, lift.rows.find(isLift));
  assert.equal(eased(0.7), 0.5);
  assert.equal(eased(0.4), 0.4);
});

test('a main taper cuts the work by about half over its days', async () => {
  const sets = async (app, days) => {
    let total = 0;
    for(const d of days) for(const m of (await shown(app, { ...d, rows: d.rows.filter(r => ['orange', 'red'].includes(r.color)) })).matchAll(/hp-ex-meta">(\d+)(?:-(\d+))?/g)) total += (Number(m[1]) + Number(m[2] || m[1])) / 2;
    return total;
  };
  for(const [tier, length] of [['foundation', 7], ['build', 10], ['advanced', 10]]){
    const inTaper = d => d.dateStr >= out(length) && d.dateStr < SAT;
    const app = await open({ tier }), usual = await sets(app, (await plan(app)).filter(inTaper));
    await main(app);
    const share = await sets(app, (await plan(app)).filter(inTaper)) / usual;
    assert.ok(share > 0.35 && share < 0.65, tier + ' ' + share);
  }
});

test('no practice in a main taper gives one short run 5 or 6 days out, once', async () => {
  const runs = async (setUp, options) => { const app = await open(options); await main(app); await setUp(app); return datesWith(await plan(app), isTopUp); };
  assert.deepEqual(await runs(() => {}), [out(5)]);
  assert.deepEqual(await runs(app => app.markOff(out(5))), [out(6)], 'Sunday when Monday is off');
  assert.deepEqual(await runs(app => app.setGame(out(4), MEDIUM)), []);
  assert.deepEqual(await runs(app => app.setGame(out(1), 2)), [], 'a light practice is running too');
  assert.deepEqual(await runs(() => {}, { weeks: 3 }), [], 'not before four trained weeks');
  assert.deepEqual(await runs(app => app.setLimits({ areas: { running: 'skip' } })), []);
  const app = await open();
  await main(app);
  const row = on(await plan(app), out(5)).rows.find(isTopUp);
  assert.equal(row.ex.vol, '6x20m, 40-60s rest');
  assert.equal(app.call('setShare', { taperShare: 0.5 }, row), 1);
});

// ---------- the 48 hours before any event ----------
test('no lift in the 48 hours before an event, whatever its taper', async () => {
  for(const tier of ['foundation', 'advanced']) for(const prepDays of [0, 1, 2, 3]) for(const at of [3, 4, 5, 6]){
    const app = await open({ tier });
    const start = add(MON, 7 + at);
    await app.addEvent({ start, end: start, prepDays, recoveryDays: 0 });
    const days = await plan(app);
    for(const n of [1, 2]) assert.deepEqual(rowsOf(on(days, add(start, -n)), 'orange'), [], [tier, prepDays, at, n].join(' '));
    assert.ok(days.some(d => d.dateStr >= add(MON, 7) && d.rows.some(isLift)), 'the week still has a lift');
  }
});
test('a lift locked before the event was added comes off, unless it is ticked', async () => {
  for(const ticked of [false, true]){
    const app = await open({ now: add(MON, 7) });
    const first = (await app.openWeek(add(MON, 7))), date = first.days.find(d => first.rowsByDate[d.dateStr].some(isLift)).dateStr;
    if(ticked) await app.tick(date, isLift);
    else await app.call('toggleDayLock', first.days.find(d => d.dateStr === date), first.rowsByDate[date]);
    await app.addEvent({ start: add(date, 2), end: add(date, 2), prepDays: 0, recoveryDays: 0 });
    const w = await app.openWeek(add(MON, 7)), d = w.days.find(x => x.dateStr === date);
    assert.equal(w.rowsByDate[date].some(isLift), ticked);
    assert.equal(!!app.call('tookHardNote', d), !ticked);
  }
});

// ---------- the sharpening sprints ----------
test('sharpening goes 3 days out or 2, clear of practices, days off and other events', async () => {
  const sharp = async (setUp, options) => { const app = await open(options); await normal(app); await setUp(app); return datesWith(await plan(app), isSharp); };
  assert.deepEqual(await sharp(() => {}), [out(3)]);
  assert.deepEqual(await sharp(app => app.setGame(out(3), MEDIUM)), [out(2)]);
  assert.deepEqual(await sharp(app => app.setGame(out(2), MEDIUM)), []);
  assert.deepEqual(await sharp(app => app.setGame(out(1), MEDIUM)), [out(3)]);
  assert.deepEqual(await sharp(async app => { app.set("dateStatusCache['" + out(3) + "']", { level: 0, off: true }); }), [out(2)]);
  assert.deepEqual(await sharp(app => app.addEvent({ id: 'x', start: out(5), end: out(4), prepDays: 0, recoveryDays: 2 })), [], 'just after another event');
  assert.deepEqual(await sharp(() => {}, { weeks: 0 }), [], 'never for someone who has not been sprinting');
  assert.deepEqual(await sharp(app => app.setLimits({ areas: { speed: 'skip' } })), []);
  assert.deepEqual(await sharp(app => app.setLimits({ areas: {}, skipEx: ['r15'] })), []);
});
test('sharpening comes once, also when its two days are in different weeks', async () => {
  for(let at = 7; at < 14; at++) for(const isMain of [false, true]){
    const app = await open({ tier: 'build' }), start = add(MON, at);
    await app.addEvent({ start, end: start, prepDays: 3, recoveryDays: 1, main: isMain });
    const days = await plan(app);
    assert.deepEqual(datesWith(days, isSharp), [add(start, -3)], at + ' ' + isMain);
    if(isMain) assert.deepEqual(days.filter(d => d.counts.red > 0 && d.dateStr > add(start, -7) && d.dateStr < start), [], 'and is the only speed session');
  }
});
test('two events on the same days share one sharpening day', async () => {
  const app = await open({ tier: 'build' });
  await normal(app, { id: 'a', prepDays: 2 });
  await normal(app, { id: 'b' });
  assert.deepEqual(datesWith(await plan(app), isSharp), [out(3)]);
});
test('flying sprints before a main event never follow a practice', async () => {
  const app = await open({ tier: 'advanced' });
  await main(app);
  await app.setGame(out(3), MEDIUM);
  const days = await plan(app);
  assert.deepEqual(datesWith(days, isSharp), [out(2)]);
  assert.deepEqual(datesWith(days.filter(d => d.dateStr >= out(7)), isFlying), []);
});
test('a check-in trims the sharpening sprints or takes them out', async () => {
  const rows = async answers => {
    const app = await open({ now: out(3) });
    app.set('compliance', trained(12));
    for(let n = 1; n < 10; n++) app.set("compliance['" + add(out(3), -n) + "']", trained(1)[add(MON, -1)]);
    await normal(app);
    if(answers) await app.checkIn(out(3), answers);
    const d = on(await plan(app), out(3));
    return { sharp: d.rows.some(isSharp), html: await shown(app, d) };
  };
  assert.ok((await rows()).sharp);
  const lighter = await rows('lighter');
  assert.ok(lighter.sharp);
  assert.match(lighter.html, /2x20m/);
  assert.ok(!(await rows('easy')).sharp);
  assert.ok(!(await rows('spot')).sharp);
});
test('a locked day loses its sharpening when a practice is added the day after', async () => {
  const app = await open({ now: add(MON, 7) });
  app.set('compliance', { ...trained(10), ...Object.fromEntries(Object.entries(trained(1)).map(([d, c]) => [add(d, 7), c])) });
  await normal(app);
  const w = await app.openWeek(add(MON, 7));
  await app.call('toggleDayLock', w.days.find(d => d.dateStr === out(3)), w.rowsByDate[out(3)]);
  assert.deepEqual(datesWith(await plan(app), isSharp), [out(3)]);
  await app.setGame(out(2), MEDIUM);
  assert.deepEqual(datesWith(await plan(app), isSharp), []);
});

// ---------- nothing new, and the wave ----------
test('nothing new starts in a main taper', async () => {
  const app = await open({ tier: 'build', now: out(9) });
  await main(app);
  assert.ok(app.call('nearTournament', out(9)));
  assert.ok(app.call('inMainTaper', out(9)));
  assert.ok(app.call('inMainTaper', out(1)));
  assert.ok(app.call('startsNearEvent', MON));
  assert.match(app.call('testsClosed', on(await plan(app), out(9))), /in its taper/);
  assert.deepEqual((await plan(app)).filter(d => d.dateStr >= out(9) && d.taper && d.rows.some(r => r.ex.id === 'g1')).map(d => d.dateStr), [], 'nor a first Nordic');
  // The exercises are those of the week before.
  assert.equal(app.call('weekBeforeTaper', add(MON, 7)), add(MON, -7));
  assert.equal(app.call('weekBeforeTaper', add(MON, 14)), null);
});
test('the wave waits for a main taper, and its easy week never comes on top', async () => {
  const app = await open({ progressionStart: undefined, seed: { progressionStart: add(MON, -21) } });
  assert.equal(app.call('getProgressionWeek', add(MON, 7)), 1);
  await main(app, { taperDays: 7 });
  app.call('clearProgressionMemo');
  const first = await app.openWeek(MON), second = await app.openWeek(add(MON, 7));
  // A weekend of taper leaves the easy week as it is; after it the wave moves on.
  assert.deepEqual([first.progWeek, second.progWeek], [4, 1]);
  assert.deepEqual([first.isDeload, second.isDeload], [true, false]);
});

test('a week that is mostly taper takes the place of the easy week', async () => {
  const app = await open({ tier: 'build', seed: { progressionStart: add(MON, -21) } });
  await main(app, { taperDays: 12 });
  const first = await app.openWeek(MON);
  assert.deepEqual([first.progWeek, first.isDeload, first.taperFor.name], [4, false, 'Regionals']);
  assert.equal((await app.openWeek(add(MON, 14))).progWeek, 1, 'and there is no easy week after the event');
});
test('Nordics and Copenhagens: only the ones already done, at no more sets, until the event', async () => {
  const rowsWith = async (done, setUp = () => {}) => {
    const app = await open({ tier: 'advanced', now: out(12), seed: Object.fromEntries([1, 2, 3, 4].map(w => ['check:' + add(MON, -7 * w + 2), done.map(n => 'Wednesday:prevention:posterior_chain_prehab:' + n)])) });
    for(let w = 1; w <= 4; w++) await app.call('loadDayChecklist', add(MON, -7 * w + 2));
    await main(app);
    await app.setGame(out(3), MEDIUM);
    await setUp(app);
    return (await plan(app)).filter(d => d.taper || d.status.source === 'taper').flatMap(d => d.rows.filter(r => ['g1', 'g2'].includes(r.ex.id)).map(r => r.ex.id));
  };
  assert.deepEqual(await rowsWith([]), []);
  assert.deepEqual([...new Set(await rowsWith([1]))], ['g2']);
  assert.deepEqual([...new Set(await rowsWith([1], app => app.setLimits({ areas: {}, skipEx: ['g1'] })))], ['g2']);
  assert.deepEqual([...new Set(await rowsWith([0, 1]))], ['g1', 'g2']);
});

// ---------- low check-ins near an event ----------
// Trained up to today, so recent weeks count.
const near = async (n, options = {}) => {
  const app = await open({ tier: 'build', now: out(n), ...options }), extra = trained(1);
  for(let i = 1; i <= 12 - n; i++) app.set("compliance['" + add(out(n), -i) + "']", extra[add(MON, -1)]);
  await main(app);
  return app;
};
test('a sore leg in the last week never brings a speed session', async () => {
  const app = await near(6);
  await app.checkIn(out(6), 'spot');
  assert.deepEqual(datesWith((await plan(app)).filter(d => d.dateStr >= out(6) && d.dateStr < out(3)), r => r.color === 'red'), []);
});
test('what a low check-in took out does not come back when the day is marked off', async () => {
  const app = await near(3);
  assert.deepEqual(datesWith(await plan(app), isSharp), [out(3)]);
  await app.checkIn(out(3), 'easy');
  await app.call('toggleDayOff', out(3));
  assert.deepEqual(datesWith(await plan(app), isSharp), []);
  // Without the check-in the sprints move to the next day.
  const well = await near(3);
  await well.call('toggleDayOff', out(3));
  assert.deepEqual(datesWith(await plan(well), isSharp), [out(2)]);
});
test('the 6 x 20 m run is not moved by an Easy day, and a sore leg takes it out', async () => {
  const runs = async answers => {
    const app = await open({ tier: 'build', now: '2026-04-17' });
    for(let i = 1; i <= 11; i++) app.set("compliance['" + add('2026-04-17', -i) + "']", trained(1)[add(MON, -1)]);
    await app.addEvent({ start: '2026-04-23', end: '2026-04-23', prepDays: 3, recoveryDays: 0, main: true });
    const before = datesWith(await plan(app), isTopUp);
    await app.checkIn('2026-04-17', answers);
    if(answers === 'easy') await app.call('toggleDayOff', '2026-04-17');
    return [before, datesWith(await plan(app), r => r.color === 'blue' && r.slotKey.includes(':top-up'))];
  };
  assert.deepEqual(await runs('easy'), [['2026-04-17'], []]);
  assert.deepEqual(await runs('spot'), [['2026-04-17'], []]);
});

// ---------- practices ----------
test('practice days in any taper say to shorten practice and add nothing', async () => {
  const app = await open();
  await main(app);
  for(const n of [4, 1]) await app.setGame(out(n), MEDIUM);
  const days = await plan(app), says = n => app.call('practiceAdvice', on(days, out(n)));
  for(const n of [4, 1]) assert.match(says(n), /Ask your captain to shorten practice, and don't add sessions\./);
  assert.equal(says(6), '');
  assert.match(app.call('dayNoteText', on(days, out(6))), /6 days to Regionals: about half the sets/);
});

// ---------- how many ----------
test('two main events a season, five weeks apart', async () => {
  const app = await open({ seasons: [{ start: '2026-03-01', end: '2026-08-01' }] });
  const ev = (id, start, isMain = true) => ({ id, name: id, type: 'Tournament', start, end: add(start, 1), prepDays: 3, recoveryDays: 2, main: isMain });
  const problem = e => app.call('mainEventProblem', e);
  app.set('events', [ev('A', '2026-04-18'), ev('C', '2026-05-02', false)]);
  assert.match(problem(ev('B', '2026-05-16')), /five weeks.*A is closer/);
  assert.equal(problem(ev('B', add('2026-04-19', 35))), '');
  assert.match(problem(ev('B', add('2026-04-19', 34))), /five weeks/);
  assert.equal(problem(ev('A', '2026-04-18')), '', 'an event is not too close to itself');
  app.set('events', [ev('A', '2026-04-18'), ev('B', '2026-05-30')]);
  assert.match(problem(ev('D', '2026-07-18')), /Two main events a season.*A and B/);
  assert.equal(problem(ev('D', '2026-10-10')), '', 'outside the season');
});

// ---------- saved data ----------
test('a finished day keeps its half sets when the event is deleted, and a later event changes nothing', async () => {
  const app = await open({ now: out(5) });
  await main(app);
  await app.tick(out(5), isLift);
  await goTo(app, out(4));
  await app.openWeek(add(MON, 7));
  assert.equal(app.stored('plan:' + out(5)).taper, 0.5);
  app.set('events', []);
  assert.equal(on(await plan(app), out(5)).taperShare, 0.5);
  await main(app);
  // A day finished without one stays full size.
  assert.equal(app.stored('plan:' + out(9)) && app.stored('plan:' + out(9)).taper, undefined);
});
test('a finished day is no taper day when the event is added later', async () => {
  const app = await open({ now: out(3) });
  await app.openWeek(MON);
  await main(app);
  for(const d of (await plan(app)).filter(x => x.dateStr < out(3))) assert.deepEqual([d.taper, d.taperShare], [null, 1], d.dateStr);
});
test('a day off in an old long taper keeps the score the previous version gave it', async () => {
  const app = await open({ now: out(6) });
  await normal(app, { prepDays: 9 });
  await app.call('toggleDayOff', out(6));
  const old = { p: 3, d: 0, status: 'missed', op: 0, od: 0, sp: 0, sd: 0, vp: 1, vd: 0, win: true };
  app.set("compliance['" + out(6) + "']", old);
  await goTo(app, out(5));
  await app.openWeek(MON);
  await app.openWeek(add(MON, 7));
  assert.deepEqual(app.get('compliance')[out(6)], old);
});
test('a lift day swapped for skill in a taper has one light throwing block', async () => {
  const app = await open({ tier: 'advanced' });
  await main(app);
  const lift = (await plan(app)).find(d => d.taper && d.rows.some(isLift));
  await app.call('setDaySubstitution', lift.dateStr, { originalColor: 'orange', originalUnits: 3, substituteColor: 'skill', substituteUnits: 3 });
  assert.equal(rowsOf(on(await plan(app), lift.dateStr), 'skill').length, 1);
});
test('early days owe their work, and an older long taper keeps its mark in the score', async () => {
  for(const [more, win] of [[{ main: true }, undefined], [{ prepDays: 9 }, true]]){
    const app = await open({ now: out(5) });
    await normal(app, more);
    await app.tick(out(5));
    await goTo(app, out(4));
    await app.openWeek(add(MON, 7));
    assert.equal(app.stored('compliance')[out(5)].win, win);
  }
});
