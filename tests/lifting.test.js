'use strict';
// The first lifts: sets, reps and effort for a beginner, and when they step up. The rules are
// change 14 in docs/research/change-plan.md. Barbells are in barbells.test.js.

const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-03-02', WED = '2026-03-04';
const WAVE = [MON, '2026-03-09', '2026-03-16', '2026-03-23'];   // weeks 1 to 4 of the wave
const EASY = 'RPE 6-7 (stop with 3-4 reps left)', STEADY = 'RPE 7-8 (stop with 2-3 reps left)';
const NO_FAILURE = /Never lift to failure\./;
// Thrown or carried: there are no "reps left" to judge, and the reps or distance never change.
const NOT_REPS = ['o16', 'o14', 'o15'];
// No weight to add, so they have more reps to grow into.
const BODYWEIGHT = ['o26', 'o27'];

// The app on Monday 2 March 2026 after `n` finished lifting days, one a week, each
// with `done` of its 6 lifts ticked.
async function lifted(n, settings = {}, done = 6){
  const app = await openApp({ now: MON + 'T09:00', seed: { settings2: settings } });
  app.set('settings.foundationStart', '2025-06-02');
  app.set('settings.checklistDateKeyedSince', '2025-06-02');
  app.set('compliance', Object.fromEntries(Array.from({ length: n }, (_, i) =>
    [app.call('addDays', MON, -7 * (i + 1)), { p: 10, d: 9, status: 'complete', op: 6, od: done }])));
  return app;
}
const lifts = rows => rows.filter(r => r.color === 'orange');
const label = r => (r.rpeTarget.label + ' ' + r.rpeTarget.desc).trim();
// One day as the screen gets it: its rows with ticks and effort added.
async function day(app, date = WED){
  const w = await app.openWeek(app.call('mondayOf', date));
  const d = w.days.find(x => x.dateStr === date), rows = w.rowsByDate[date];
  app.call('annotateRows', d, rows);
  return { d, rows, lifts: lifts(rows) };
}
const doses = x => Object.fromEntries(x.lifts.map(r => [r.ex.id, r.ex.vol]));
// A lift's card, and what it can be swapped for.
const card = (app, x, id) => app.page(x.d, x.rows.filter(r => r.ex.id === id));
const menu = (app, x, id) => Object.fromEntries(app.call('swapChoices', x.d, x.rows.find(r => r.ex.id === id), x.rows).map(c => [c.ex.id, c.dose]));
const WEDNESDAY_START = { o23: '2x8', o25: '2x8', o27: '2x6-12', o9: '2x8/side' };
const WEDNESDAY_LATER = { o23: '3x6-10', o25: '3x6-10', o27: '3x8-15', o9: '3x6-10/side' };
const WEDNESDAY_ADVANCED = { o20: '4x(3 squat @85% + 3 jumps)', o4: '4x6/side, 3010', o8: '4x6-8', o10: '4x8', o12: '3x10/side', o14: '3x40m' };

// Every lift in Foundation weeks: each season phase, each week of the wave, before and
// after the step up, over 27 schedules.
const planned = [];
before(async () => {
  await Promise.all(['offseason', 'preseason', 'inseason'].flatMap(phase => [0, 3, 4, 12].map(async sessions => {
    const app = await lifted(sessions, { seasonPhase: phase });
    for(let n = 0; n < 27; n++){
      const monday = WAVE[n % 4];
      const games = [1, 3, 6].map((i, k) => [app.call('addDays', monday, i), [0, 3, 4][Math.floor(n / 3 ** k) % 3]]);
      for(const [date, level] of games) await app.setGame(date, level);
      const w = await app.openWeek(monday);
      for(const d of w.days){
        const rows = w.rowsByDate[d.dateStr];
        app.call('annotateRows', d, rows);
        if(lifts(rows).length) planned.push({ about: [phase, sessions + ' sessions', d.dateStr, 'games ' + games.map(g => g[1]).join('/')].join(', '), sessions, wave: w.progWeek, deload: w.deload, lifts: lifts(rows) });
      }
      for(const [date] of games) await app.setGame(date, 0);
    }
  })));
});

// ---------- the dose ----------
test('every Foundation lift is 2 sets at first, then 3, in every week of the wave', () => {
  assert.ok(planned.length > 400, planned.length + ' lift days');
  assert.deepEqual([...new Set(planned.map(p => p.wave))].sort(), [1, 2, 3, 4]);
  for(const p of planned) for(const r of p.lifts){
    assert.match(r.ex.vol, p.sessions < 4 ? /^2x/ : /^3x/, p.about + ': ' + r.ex.name);
  }
});

test('Foundation effort is RPE 6-7 for four sessions, then 7-8, and never 8-9', () => {
  for(const p of planned) for(const r of p.lifts.filter(x => !NOT_REPS.includes(x.ex.id))){
    assert.equal(label(r), p.sessions < 4 ? EASY : STEADY, p.about + ', wave week ' + p.wave + ': ' + r.ex.name);
  }
  for(const p of planned) for(const r of p.lifts.filter(x => NOT_REPS.includes(x.ex.id))){
    assert.equal(label(r), p.sessions < 4 ? 'RPE 6-7' : 'RPE 7-8', p.about + ': no reps to count for ' + r.ex.name);
  }
});

test('the first lift of a Foundation session says how to pick the weight and never to go to failure', () => {
  for(const p of planned){
    const notes = p.lifts.filter(r => !BODYWEIGHT.includes(r.ex.id)).map(r => r.orderNote).filter(Boolean);
    for(const r of p.lifts.filter(x => BODYWEIGHT.includes(x.ex.id))) assert.match(r.orderNote, /^Too hard\? .* is easy\? /, p.about);
    assert.equal(notes.length, 1, p.about);
    assert.equal(p.lifts[0].orderNote, notes[0], p.about);
    assert.match(notes[0], NO_FAILURE);
    assert.match(notes[0], p.deload ? /^A lighter week: / : p.sessions < 4 ? /could lift 11 or 12 times/ : /Add weight once every set reaches 10 reps/);
  }
});

test('the exact dose of each lift in a session', async () => {
  assert.deepEqual(doses(await day(await lifted(0))), WEDNESDAY_START);
  assert.deepEqual(doses(await day(await lifted(4))), WEDNESDAY_LATER);
  const all = async n => { const app = await lifted(n); return id => app.call('doseLift', app.call('findExercise', id), { dateStr: WED }).vol; };
  const start = await all(0), later = await all(4);
  for(const id of ['o1', 'o2', 'o3', 'o8', 'o10']) assert.deepEqual([start(id), later(id)], ['2x8', '3x6-10'], id);
  for(const id of ['o5', 'o6', 'o7', 'o9', 'o11', 'o12', 'o13']) assert.deepEqual([start(id), later(id)], ['2x8/side', '3x6-10/side'], id);
  for(const id of ['o23', 'o25', 'o28', 'o29', 'o31']) assert.deepEqual([start(id), later(id)], ['2x8', '3x6-10'], id);
  for(const id of ['o24', 'o30']) assert.deepEqual([start(id), later(id)], ['2x8/side', '3x6-10/side'], id);
  assert.deepEqual(BODYWEIGHT.map(later), ['3x8-15/side', '3x8-15'], 'push-ups and bridges get reps instead of weight');
  assert.deepEqual(NOT_REPS.map(start), ['2x5/side', '2x40m', '2x30m/side'], 'throws stay fast and carries keep their distance');
  assert.deepEqual(NOT_REPS.map(later), ['3x5/side', '3x40m', '3x30m/side']);
  assert.deepEqual(['r15', 'g1', 'b3', 'o20'].map(later), ['6x10-20m, 90-120s rest', '3x3-5 slow', '10x100m, 30s rest', '4x(3 squat @85% + 3 jumps)'], 'nothing else changes');
});

// ---------- when it steps up ----------
test('the step up needs four finished lifting sessions with at least half the lifts ticked', async () => {
  const steps = [];
  for(const [n, done] of [[3, 6], [4, 6], [4, 3], [4, 2], [9, 0]]) steps.push(doses(await day(await lifted(n, {}, done))).o23);
  assert.deepEqual(steps, ['2x8', '3x6-10', '3x6-10', '2x8', '2x8']);
});

test('living through it: two lifts a week step up in the third week, never partway through one', async () => {
  const app = await openApp({ now: MON + 'T09:00' });
  const shown = async () => {
    const out = [];
    for(const m of WAVE.slice(0, 3)){
      const w = await app.openWeek(m);
      out.push(...w.days.flatMap(d => lifts(w.rowsByDate[d.dateStr]).slice(0, 1).map(r => r.ex.vol)));
    }
    return out;
  };
  const early = ['2x8', '2x8/side', '2x8', '2x8/side'];   // goblet squats, then split squats
  assert.deepEqual(await shown(), [...early, '2x8', '2x8/side'], 'weeks ahead show the step reached so far');
  await app.liveThrough(MON, '2026-03-14', () => true);
  assert.deepEqual((await shown()).slice(0, 4), early, 'four sessions done, but the week is not over');
  await app.liveThrough('2026-03-15', '2026-03-16', () => true);
  assert.deepEqual(await shown(), [...early, '3x6-10', '3x6-10/side'], 'finished days keep what they had');
});

// ---------- the same dose everywhere it is shown ----------
test('the card, the swaps and the exercise bank show the same dose', async () => {
  for(const [n, main, target] of [[0, '2x8', 'stop with 3-4 reps left'], [4, '3x6-10', 'stop with 2-3 reps left']]){
    const app = await lifted(n), x = await day(app), html = card(app, x, 'o23');
    assert.equal(app.doses(x.d, x.rows.filter(r => r.ex.id === 'o23')), main);
    assert.ok(html.includes(target));
    assert.match(html, NO_FAILURE);
    assert.deepEqual(menu(app, x, 'o23'), { o24: main + '/side' });
    assert.equal(app.call('bankVol', app.call('findExercise', 'o25')), main);
    assert.equal(app.call('bankVol', app.call('findExercise', 'o2')), '3x8', 'a barbell lift shows the dose it starts with');
    assert.equal(app.call('bankVol', app.call('findExercise', 'b3')), '10x100m, 30s rest');
    assert.equal(x.rows.filter(r => r.color === 'orange').length, 4);
  }
});

test('a lift swapped in gets the beginner dose too', async () => {
  const app = await lifted(0), slot = (await day(app)).lifts[0].slotKey;
  app.set("overridesCache['" + WED + "']", { [slot]: 'o24' });
  assert.equal(doses(await day(app)).o24, '2x8/side');
  await app.tick(MON);
  assert.equal(doses(await day(app)).o24, '2x8/side');
});

test('how-tos do not name a number of reps that differs from the dose', async () => {
  const how = (await lifted(0)).get('HOW_TO');
  assert.doesNotMatch(how.o7.join(' '), /\b10 steps\b/);
});

// ---------- trims ----------
test('a low check-in trims the lighter dose and never raises it', async () => {
  const shown = async (sessions, answers) => {
    const app = await lifted(sessions);
    await app.checkIn(WED, answers);
    const x = await day(app);
    return [app.doses(x.d, x.rows.filter(r => r.ex.id === 'o23')).split(' ')[0], card(app, x, 'o23').match(/(?:Today|This day):<\/b> stop with at least (\d) reps left/)[1]];
  };
  assert.deepEqual(await shown(0, 'lighter'), ['2x8', '4']);
  assert.deepEqual(await shown(4, 'lighter'), ['2x6-10', '3']);
  // An Easy day has no lifts, unless one was already ticked.
  const app = await lifted(4);
  await app.tick(WED, r => r.ex.id === 'o23');
  await app.checkIn(WED, 'easy');
  const easy = await day(app);
  assert.deepEqual(easy.lifts.map(r => r.ex.id), ['o23']);
  assert.match(app.doses(easy.d, easy.lifts), /^1x6-10/);
  assert.match(card(app, easy, 'o23'), /(?:Today|This day):<\/b> stop with at least 4 reps left/);
});

// ---------- finished and started days ----------
test('finished and started days keep their dose and effort after unlocking Advanced, and after a reload', async () => {
  const app = await openApp({ now: MON + 'T09:00' });
  await app.liveThrough(MON, '2026-03-05', () => true);
  app.setClock('2026-03-06T18:00');
  await app.noticeNewDay();
  const friday = '2026-03-06', seen = async a => { const out = []; for(const d of [WED, friday]){ const x = await day(a, d); out.push([doses(x), x.lifts.map(label), x.lifts[0].orderNote]); } return out; };
  await app.tick(friday, r => r.color === 'orange');
  const before = await seen(app);
  assert.equal(before[0][0].o23, '2x8');
  app.set('settings.tier', 'advanced');
  await app.call('saveSettings');
  assert.deepEqual(await seen(app), before);
  const reopened = await openApp({ now: friday + 'T19:00', storage: app.storage });
  assert.equal(reopened.get('settings').tier, 'advanced');
  assert.deepEqual(await seen(reopened), before);
  const next = await day(reopened, '2026-03-11');
  assert.equal(doses(next).o4, '4x6/side, 3010', 'days still ahead are Advanced');
});

test('a finished Advanced day keeps its dose after going back to Foundation', async () => {
  const app = await lifted(0, { tier: 'advanced' });
  await app.liveThrough(MON, '2026-03-05', () => true);
  assert.deepEqual(doses(await day(app)), WEDNESDAY_ADVANCED);
  app.set('settings.tier', 'foundation');
  assert.deepEqual(doses(await day(app)), WEDNESDAY_ADVANCED);
  assert.deepEqual(doses(await day(app, '2026-03-11')), WEDNESDAY_START);
});

// ---------- Advanced ----------
test('Advanced keeps its sets, the heavy third week and no beginner notes', async () => {
  const app = await lifted(0, { tier: 'advanced' });
  const seen = [];
  for(const m of WAVE){
    const x = await day(app, app.call('addDays', m, 2));
    if(m !== WAVE[3]) assert.deepEqual(doses(x), WEDNESDAY_ADVANCED);
    assert.deepEqual(x.lifts.filter(r => r.orderNote), []);
    seen.push(...new Set(x.lifts.map(label)));
  }
  assert.deepEqual(seen, ['RPE 6-7 (light, learn form)', 'RPE 7-8 (moderate)', 'RPE 8-9 (heavy)', 'RPE 6-7 (lighter week)']);
  assert.equal(app.call('bankVol', app.call('findExercise', 'o1')), '4x5');
});

// ---------- logging and time ----------
test('logging a set starts from the dose: 8 reps at RPE 7 in Foundation, 5 at RPE 8 in Advanced', async () => {
  const defaults = async (tier, id) => {
    const app = await lifted(0, { tier }), html = card(app, await day(app), id).split('data-load-panel')[1];
    return ['reps', 'rpe'].map(f => Number(html.match(new RegExp('data-stepper="' + f + '".*?data-default="([\\d.]+)".*?value="([\\d.]+)"'))[2]));
  };
  assert.deepEqual(await defaults('foundation', 'o23'), [8, 7]);
  assert.deepEqual(await defaults('advanced', 'o4'), [5, 8]);
});

test('the time estimate shrinks with the sets', async () => {
  const minutes = async (n, settings) => { const app = await lifted(n, settings); return app.call('estMinutes', (await day(app)).lifts); };
  // Bank times for these four lifts add up to 29 minutes, at 3 sets.
  assert.deepEqual([await minutes(0), await minutes(4)], [19, 29]);
  assert.equal(await minutes(0, { tier: 'advanced' }), 55, 'Advanced is unchanged');
});

test('a lighter week does not promise a drop in effort that Foundation does not have', async () => {
  const text = async tier => { const app = await lifted(0, { tier }), level = app.call('weekLevel', { ...await app.openWeek(MON), deload: true }); return level.says + ' ' + level.paras.join(' '); };
  assert.match(await text('advanced'), /lifts stop with 3-4 reps left/);
  assert.doesNotMatch(await text('foundation'), /3-4 reps left|week 3/);
  assert.match(await text('foundation'), /half the sets.*usual weights and effort/);
});
