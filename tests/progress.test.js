'use strict';
// Progress (js/ui/progress.js, progress-pages.js, chart.js, activities.js and tests.js): what its tab and pages say, from
// what was saved. It plans nothing and scores nothing: the numbers come from the same functions as the rules.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const WED = '2026-03-11', PAGE_NAMES = ['score', 'lifts', 'tests', 'test-form', 'stage', 'check-ins', 'history'];
const add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const BROKEN = /NaN|undefined|\bnull\b|\[object/;
const words = html => html.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
const pageOf = async (app, name) => {
  const loaded = name.startsWith('test') ? await app.call('planForTests') : null;
  return app.run('PROGRESS_PAGES[' + JSON.stringify(name) + '].html(' + JSON.stringify(loaded) + ')', 'PROGRESS_PAGES');
};
const rowsOf = app => ['lifts', 'tests', 'stage', 'checkIns', 'history'].map(n => app.run('trendRowHtml({ id: "x", title: "X", ...' + n + 'Row() })', n + 'Row')).join('') + app.run('scoreHtml(null)', 'scoreHtml');

// Days on which everything was done, but Sundays, which are free.
const FULL = { p: 6, d: 6, status: 'complete', op: 2, od: 2, sp: 2, sd: 2, vp: 2, vd: 2, acc: true, land: true };
const FREE = { p: 0, d: 0, status: 'none', op: 0, od: 0, sp: 0, sd: 0, vp: 0, vd: 0 };
function daysFrom(from, to, how = () => FULL){
  const out = {};
  for(let d = from, i = 0; d < to; d = add(d, 1), i++) out[d] = new Date(d + 'T12:00:00Z').getUTCDay() === 0 ? FREE : how(d, i);
  return out;
}
const TEST = (date, sprint, jump, drills) => ({ id: 't' + date, date, sprint, jump, landing: drills ? { by: 'partner', drills, box: null } : null, season: 'offseason', bw: null, height: null });
const CLEAN = { snap: true, broad: true, hop: true, bound: true, stop: true };
const START = '2026-01-05';
const open = (seed = {}, now = WED) => openApp({ now: now + 'T09:00', seed: { settings2: { foundationStart: START, checklistDateKeyedSince: START, bodyweight: 165 }, progressionStart: START, compliance: daysFrom('2026-01-26', now), ...seed } });
const LIFTS = {
  '2026-03-02': { a: { exId: 'o1', w: 200, reps: 5, rpe: 8 }, b: { exId: 'o1', w: 210, reps: 5, rpe: 8 }, c: { exId: 'o4', w: null, reps: 8, rpe: 8 } },
  '2026-03-09': { a: { exId: 'o1', w: 205, reps: 5, rpe: null }, b: { exId: 'gone', w: 50, reps: 10, rpe: 7 } }
};
const FILLED = { overload: LIFTS, tests: [TEST('2026-02-04', 2.04, 84, { ...CLEAN, stop: false }), TEST('2026-03-04', 1.95, 89)],
  activities: [{ id: 'old', date: '2025-12-20', type: 'Lift', min: 50, hr: null, kcal: null, source: 'manual', name: '' }, { id: 'x', date: '2026-03-07', type: '<Bike>', min: 40, hr: 128, kcal: null, source: 'manual', name: '' }],
  'readiness:2026-03-09': { logged: true, feel: 4, freshness: 4 }, 'readiness:2026-03-10': { logged: true, feel: 2, freshness: 3, soreWhere: 'all' } };

test('every row and page can be drawn for a new player and for one with everything', async () => {
  for(const seed of [{ compliance: {}, progressionStart: WED, settings2: {} }, {}, FILLED, { ...FILLED, settings2: { tier: 'build', buildSince: '2026-02-23' } }, { ...FILLED, settings2: { tier: 'advanced', tierUnlockedAt: '2026-02-02' } }]){
    const app = await open(seed);
    assert.doesNotMatch(rowsOf(app), BROKEN);
    for(const name of PAGE_NAMES) assert.doesNotMatch(await pageOf(app, name), BROKEN, name);
  }
});

// ---------- the training score ----------
test('the line of the score is the training score as it stood after each week', async () => {
  let seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for(let n = 0; n < 12; n++){
    const compliance = daysFrom(add(START, -28 * (n % 3)), WED, () => { const r = random(); return r < 0.55 ? FULL : r < 0.7 ? { ...FULL, d: 2, od: 1, sd: 1, vd: 0, status: 'partial' } : r < 0.85 ? { ...FULL, d: 0, od: 0, sd: 0, vd: 0, status: 'missed' } : r < 0.95 ? { ...FREE, status: 'off' } : null; });
    Object.keys(compliance).forEach(d => { if(!compliance[d]) delete compliance[d]; });
    const app = await open({ compliance });
    for(const w of app.run('scoreWeeks(12)', 'scoreWeeks')) assert.equal(w.score, app.call('trainingScore', add(w.monday, 7)), n + ' ' + w.monday);
    const line = app.call('scoreLine');
    if(line.points.length) assert.equal(line.points.at(-1).v, app.call('trainingScore'));
  }
});

test('a small change of the score looks small, and a low one still fits', async () => {
  const range = async how => (await open({ compliance: daysFrom(START, WED, how) })).call('scoreLine').range;
  assert.deepEqual(await range(), [50, 100]);
  const [low, high] = await range(() => ({ ...FULL, d: 1, od: 1, sd: 0, vd: 0, status: 'partial' }));
  assert.ok(low < 50 && high === 100);
});

test('nothing is said about the score while the history loads, or while it is on hold', async () => {
  const quiet = await open({ compliance: daysFrom(START, WED, d => d < '2026-03-03' ? FULL : { ...FULL, d: 0, od: 0, sd: 0, vd: 0, status: 'missed' }) });
  assert.ok(quiet.call('streakHold'));
  const page = words(await pageOf(quiet, 'score')), row = words(quiet.run('scoreHtml({})', 'scoreHtml'));
  assert.match(page, /On hold/); assert.match(page, /Answer/);
  for(const text of [page, row]) assert.doesNotMatch(text, /\d+%|out of 100\|/);
  const app = await open();
  app.run('historyMode = () => "wait"; 1', 'historyMode');
  assert.equal(app.call('scoreLine'), null);
  assert.match(words(await pageOf(app, 'score')), /still loading/);
  assert.match(words(app.run('scoreHtml(null)', 'scoreHtml')), /still loading/);
});

test('a week says what it was, and one that kept the count is not one that expected nothing', async () => {
  // A full week, one marked off, and one with a few days away.
  const how = d => d >= '2026-02-09' && d < '2026-02-16' ? { ...FREE, status: 'off' } : FULL;
  const app = await open({ compliance: daysFrom(START, WED, how) }), page = words(await pageOf(app, 'score'));
  assert.match(page, /Feb 9 – 15\|Didn't count\|/);
  assert.match(page, /Feb 2 – 8\|On plan\|100%/);
  assert.deepEqual(app.get('WEEK_RESULTS'), { on: 'On plan', missed: 'Not on plan', held: 'Kept your count', free: 'Didn\'t count' });
  assert.match(page, /ill, hurt or away never lower it,\| once the app knows/);
});

test('a week the streak counts never says that it didn\'t count', async () => {
  // Six days off, and a lift done elsewhere on the day with nothing but lifts.
  const LIFT_DAY = { ...FREE, p: 2, op: 2, status: 'external', lift: true }, how = d => d === '2026-02-10' ? LIFT_DAY : d > '2026-02-08' && d < '2026-02-16' ? { ...FREE, status: 'off' } : FULL;
  const app = await open({ compliance: daysFrom(START, WED, how), activities: [{ id: 'l', date: '2026-02-10', type: 'Lift', min: 60, source: 'manual' }] });
  const counted = app.run('weeksBefore(thisMonday()).map(w=>[w.monday, w.result])', 'weeksBefore'), shown = app.run('scoreWeeks(12).map(w=>[w.monday, w.result])', 'scoreWeeks');
  for(const [monday, result] of shown) if(counted.find(w => w[0] === monday)[1] === 'on') assert.equal(result, 'on', monday);
});

// ---------- lifts ----------
test('a lift has one estimate a day, the best of it, and none without a weight', async () => {
  const app = await open(FILLED), lifts = app.call('liftTrends');
  assert.deepEqual(lifts.map(l => l.id), ['o1', 'gone'].sort((a, b) => lifts.findIndex(l => l.id === a) - lifts.findIndex(l => l.id === b)));
  const squat = lifts.find(l => l.id === 'o1');
  assert.deepEqual(squat.line.points.map(p => p.date), ['2026-03-02', '2026-03-09']);
  assert.equal(squat.line.points[0].v, app.call('epley1RM', 210, 5, 8));
  assert.equal(squat.best.w, 210);
  assert.ok(!lifts.some(l => l.id === 'o4'), 'no weight, no estimate');
});

test('the best squat or trap-bar lift stands next to bodyweight, and says which bodyweight', async () => {
  const app = await open(FILLED), best = app.run('bestMainLift(liftTrends())', 'bestMainLift');
  assert.ok(app.get('MAIN_LIFTS').includes(best.id));
  const page = await pageOf(app, 'lifts');
  assert.ok(words(page).includes((best.best.v / 165).toFixed(1) + '×'));
  // The app starts with a guess of 165 lb, so the page says what it used.
  assert.match(words(page), /, for a bodyweight of 165 lb\|Change your bodyweight/);
  assert.match(page, /id="lifts-body"/);
  app.run('settings.bodyweight = null; 1', 'settings');
  const unset = await pageOf(app, 'lifts');
  assert.match(unset, /Add your bodyweight to compare/); assert.doesNotMatch(unset, /Infinity|× *</);
  assert.match(words(await pageOf(await open(), 'lifts')), /None logged yet/);
});

// ---------- the chart ----------
const chart = (app, points, more = {}) => app.call('lineChartHtml', { key: 'k', label: 'L', from: '2026-03-01', to: WED, points: points.map(([date, v]) => ({ date, v, say: String(v) })), ...more });
test('a chart draws equal points and gaps, and says a single point without a line', async () => {
  const app = await open(), one = chart(app, [[WED, 5]]), flat = chart(app, [['2026-03-02', 5], [WED, 5]]);
  assert.doesNotMatch(one, /<svg|NaN/); assert.match(one, />5</);
  assert.match(flat, /<polyline/); assert.doesNotMatch(flat, BROKEN);
  const gap = chart(app, [['2026-03-02', 1], ['2026-03-03', 2], ['2026-03-09', 3], [WED, 4]], { joins: 1 });
  assert.equal(gap.match(/<polyline/g).length, 1);
  assert.equal(gap.match(/<circle/g).length, 4);
  assert.match(gap, /role="slider"[^>]*aria-valuetext="4, Wed, Mar 11"/);
});
test('a better result is drawn higher, for a time as well', async () => {
  const app = await open(FILLED), heights = key => [...app.run('testChart("' + key + '", "x")', 'testChart').matchAll(/<circle cx="[\d.]+" cy="([\d.]+)"/g)].map(m => Number(m[1]));
  for(const key of ['sprint', 'jump']){ const [before, now] = heights(key); assert.ok(now < before, key); }
});

// ---------- check-ins ----------
test('a check-in is said in the player\'s own words', async () => {
  const page = words(await pageOf(await open(FILLED), 'check-ins'));
  assert.match(page, /How you feel\|Tue, Mar 10\|Low\|/);
  assert.match(page, /Awful to Great/);
  assert.match(page, /Only your two answers/);
  assert.doesNotMatch(page, /\/5/);
});

// ---------- tests ----------
// A Monday on which a landing check is due and the plan has speed work.
const SPEED_DAY = '2026-03-16';
const testing = async (more = {}) => open({ compliance: daysFrom(START, SPEED_DAY), ...more }, SPEED_DAY);
const MAIN = /class="button main" id="tests-open">Test now/;
test('the tests are the main thing to do only on a good day for what is due', async () => {
  const app = await testing(), page = await pageOf(app, 'tests');
  assert.match(page, MAIN);
  assert.match(words(page), /After your warm-up, while fresh, and in place of that day's sprints, jumps and landing drills\./);
  await app.checkIn(SPEED_DAY, 'lighter');
  const low = await pageOf(app, 'tests');
  assert.doesNotMatch(low, /tests-open/); assert.match(low, /check-in changed the day/);
  const early = await pageOf(await open({ compliance: daysFrom('2026-03-02', WED) }), 'tests');
  assert.doesNotMatch(early, /tests-open/); assert.match(early, /Tests open after 4 trained weeks/);
});

test('someone something hurts is not asked to test, and neither is someone who has begun the speed work', async () => {
  const app = await testing();
  app.run('noteHurt({})', 'noteHurt');
  const hurt = await pageOf(app, 'tests');
  assert.match(hurt, /something hurts/); assert.doesNotMatch(hurt, /Test now|button main/);
  assert.match(hurt, /Log a landing that wasn&#39;t clean|Log a landing that wasn't clean/);
  const form = await pageOf(app, 'test-form');
  assert.match(form, /something hurts/); assert.match(form, /id="test-hop-false"/); assert.match(form, /test-save/);
  assert.doesNotMatch(form, /id="test-hop-true"|data-stepper="(?:sprint|jump)"/, 'nothing but the landing that was not clean');
  const began = await testing(), { d, rows } = await began.call('planForTests');
  const page = began.call('testsPageHtml', { d, rows: rows.map(r => r.color === 'red' ? { ...r, checked: true } : r) });
  assert.doesNotMatch(page, MAIN); assert.match(page, /begun today&#39;s speed work/); assert.match(page, />Log results</);
});

test('what was typed for the tests lasts until it is saved or the day ends, and is never put over another device\'s answer', async () => {
  const app = await testing(), follow = () => app.call('followTests');
  follow();
  app.run("testDraft.touched['drills.snap'] = true", 'testDraft');
  assert.equal(follow().now['drills.snap'], true);
  // Another device saves a sprint meanwhile: the form has both.
  app.run('tests.push(' + JSON.stringify(TEST(SPEED_DAY, 1.9, null)) + ')', 'tests');
  const now = follow().now;
  assert.deepEqual([now.sprint, now['drills.snap']], [1.9, true]);
  app.setClock('2026-03-17T00:05'); await app.noticeNewDay();
  assert.deepEqual(Object.keys(follow().touched), []);
});

test('a day that closes the tests still takes a landing that was not clean', async () => {
  const app = await testing(), CLOSED = 'Not today: your check-in changed the day.';
  app.call('followTests');
  assert.doesNotMatch(app.call('testFormHtml', CLOSED, app.call('followTests')), /test-save/);
  app.run("testDraft.touched['drills.hop'] = false", 'testDraft');
  const form = app.call('testFormHtml', CLOSED, app.call('followTests', CLOSED));
  assert.match(form, /id="test-hop-false"/); assert.match(form, /test-save/);
  assert.doesNotMatch(form, /id="test-snap-true"|data-stepper="sprint"/);
});

// What the app does when a player taps through the form and saves.
const answer = (app, answers) => app.run('Object.assign(testDraft.touched, ' + JSON.stringify(answers) + '); 1', 'testDraft');
const ALL_CLEAN = { 'drills.snap': true, 'drills.broad': true, 'drills.hop': true, 'drills.bound': true, 'drills.stop': true, by: 'me' };
test('a landing that another device says was not clean is never replaced by an answer from before', async () => {
  const app = await testing();
  app.call('followTests'); answer(app, ALL_CLEAN);
  app.run('tests.push(' + JSON.stringify(TEST(SPEED_DAY, null, null, { snap: true, broad: true, hop: false })) + '); 1', 'tests');
  await app.call('saveResults');
  assert.equal(app.call('lastCheck', SPEED_DAY).landing.drills.hop, false);
  assert.equal(app.call('tierGateStatus').clean, false);
  // Seen, it can be corrected.
  app.call('followTests'); answer(app, ALL_CLEAN);
  await app.call('saveResults');
  assert.equal(app.call('lastCheck', SPEED_DAY).landing.drills.hop, true);
  assert.equal(app.get('tests').length, 1);
});

test('after something hurts, a landing that was not clean is saved, and nothing else is', async () => {
  const app = await testing();
  app.call('followTests'); answer(app, { 'drills.snap': true, sprint: 1.9 });
  app.run('noteHurt({})', 'noteHurt');
  await app.call('saveResults');
  assert.deepEqual(app.get('tests'), [], 'neither half a check nor a sprint');
  answer(app, { 'drills.hop': false, by: 'me' });
  await app.call('saveResults');
  const [saved] = app.get('tests');
  assert.deepEqual([saved.landing.drills, saved.sprint], [{ hop: false }, null]);
});

test('a landing check that can not be finished any more does not hold up a correction', async () => {
  const app = await testing({ tests: [TEST(SPEED_DAY, 1.9, null)] });
  app.call('followTests'); answer(app, { 'drills.snap': true, 'drills.broad': true });
  await app.checkIn(SPEED_DAY, 'lighter');
  app.call('followTests'); answer(app, { sprint: 1.95 });
  await app.call('saveResults');
  assert.deepEqual([app.get('tests').length, app.get('tests')[0].sprint, app.get('tests')[0].landing], [1, 1.95, null]);
});

test('nobody is asked to test again on the day they logged it, or after the speed work when nothing is due', async () => {
  for(const drills of [CLEAN, { snap: true, hop: false }]){
    const page = words(await pageOf(await testing({ tests: [TEST(SPEED_DAY, 1.9, 90, drills)] }), 'tests'));
    assert.match(page, /Logged today\./); assert.doesNotMatch(page, /you can test today|After your warm-up|Test now/);
  }
  const app = await testing({ tests: [TEST('2026-03-04', 1.9, 90, CLEAN)] }), { d, rows } = await app.call('planForTests');
  const page = app.call('testsPageHtml', { d, rows: rows.map(r => r.color === 'red' ? { ...r, checked: true } : r) });
  assert.match(page, /begun today/); assert.doesNotMatch(page, /Test now/);
});

// ---------- the stage ----------
test('the stage page says what the next stage needs, as the gate counts it', async () => {
  const app = await open({ compliance: daysFrom(START, WED, (d, i) => i < 7 ? { ...FULL, acc: false } : FULL) }), gate = app.call('tierGateStatus'), needs = app.run('stageNeeds(tierGateStatus())', 'stageNeeds');
  assert.deepEqual([needs[0].have, needs[0].of], [gate.prog.gateWeeks, gate.weeksNeeded]);
  const page = words(await pageOf(app, 'stage'));
  assert.match(page, /You are here\|Foundation/); assert.match(page, /Landing check\|Not done\|/); assert.match(page, /Skip to Build/);
  const last = words(await pageOf(await open({ settings2: { tier: 'advanced', tierUnlockedAt: '2026-02-02' } }), 'stage'));
  assert.match(last, /You are here since Mon, Feb 2\|Advanced/); assert.doesNotMatch(last, /What it needs|next stage/); assert.match(last, /Return to Build\|Return to Foundation/);
});
test('a clean landing check is not asked for again while the training is what is left', async () => {
  const app = await open({ compliance: daysFrom('2026-02-09', WED), tests: [TEST('2026-03-04', null, null, CLEAN)] }), gate = app.call('tierGateStatus');
  assert.ok(gate.checkMet);
  assert.match(app.call('gateNote', gate), /Your landing check is clean\. The training is what is left/);
});

// ---------- history ----------
test('history says what each of the last four weeks\' days came to, and scores nothing', async () => {
  const how = d => d === '2026-03-05' ? { ...FULL, d: 3, od: 1, sd: 1, vd: 1, status: 'partial' } : d === '2026-03-04' ? { ...FULL, d: 0, od: 0, sd: 0, vd: 0, status: 'missed' } : d === '2026-03-03' ? { ...FREE, status: 'off' } : d === '2026-03-06' ? { ...FREE, status: 'played' } : FULL;
  const app = await open({ ...FILLED, compliance: daysFrom(START, WED, how) }), before = JSON.stringify(app.get('compliance')), page = words(await pageOf(app, 'history'));
  for(const row of [/Wed, Mar 11\|Today\|/, /Tue, Mar 10\|Done\|/, /Sun, Mar 8\|Nothing planned\|/, /Fri, Mar 6\|Practice or game\|/, /Thu, Mar 5\|Partly done\|3\/6\|/, /Wed, Mar 4\|Not done\|/, /Tue, Mar 3\|Doesn't count\|/, /Other activities\|Lift\|Sat, Dec 20, 50 min/]) assert.match(page, row);
  assert.ok((await pageOf(app, 'history')).includes('&lt;Bike&gt;'));
  assert.doesNotMatch(page, /Feb 15/, 'four weeks, and no more');
  assert.equal(JSON.stringify(app.get('compliance')), before);
});

test('an activity is saved as before, its deletion can be undone alone, and none is for a day to come', async () => {
  const app = await open(), LIFT = { kind: 'Lift', name: 'x', date: '2026-03-10', min: 45, hr: 120 }, list = () => app.get('activities');
  await app.call('addActivity', LIFT);
  const [{ id, ...saved }] = list();
  assert.deepEqual(saved, { date: '2026-03-10', type: 'Lift', min: 45, hr: 120, kcal: null, source: 'manual', name: '' });
  assert.match(id, /^mn_\d+$/);
  app.run('offerUndo = (text, undo) => { offerUndo.undoIt = undo; }; 1', 'offerUndo');
  await app.call('deleteActivity', id);
  assert.deepEqual(list(), []);
  // Another device adds one meanwhile.
  app.run("activities.push({ id: 'theirs', date: '2026-03-09', type: 'Run', min: 20 })", 'activities');
  await app.call('offerUndo.undoIt');
  assert.deepEqual(list().map(a => a.id).sort(), [id, 'theirs'].sort());
  for(const date of ['2026-03-12', '0206-03-10', '']) assert.notEqual(app.call('whatIsOff', date), '', date);
  assert.equal(app.call('whatIsOff', WED), '');
});
