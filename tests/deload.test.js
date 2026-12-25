'use strict';
// Deload weeks: who gets one and when, that nothing else is cut on top, and how much each
// exercise keeps. The rules are change 15 (option A) in docs/research/change-plan.md.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MEDIUM = 3;
const MON = '2026-04-06';
const add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const week = n => add(MON, 7 * n);
const DAILY = { p:8, d:8, status:'complete', op:4, od:4, sp:2, sd:2, vp:2, vd:2, acc:true, land:true };
const history = (weeks, pick = () => DAILY) => {
  const days = {};
  for(let w = 1; w <= weeks; w++) for(let n = 0; n < 7; n++){ const day = pick(w, n); if(day) days[add(MON, -7 * w + n)] = day; }
  return days;
};
const PLAYERS = {
  first: { },
  build: { tier: 'build', buildSince: '2025-12-01', barbellsFrom: week(-16) },
  advanced: { tier: 'advanced', tierUnlockedAt: '2025-10-01' }
};
// `weeks` is how many trained weeks came before this one, all of it since `started` weeks ago.
const open = ({ player = 'first', phase = 'offseason', weeks = 20, started = weeks, compliance = history(weeks), now = MON, storage, seed = {}, ...settings } = {}) =>
  openApp({ now: now + 'T09:00', storage, seed: storage ? {} : { settings2: { seasonPhase: phase, foundationStart: week(-30), checklistDateKeyedSince: week(-30), ...PLAYERS[player], ...settings },
    compliance, progressionStart: week(-started), ...seed } });
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
const deloads = (app, from, to) => { const out = []; for(let n = from; n <= to; n++) if(app.call('isDeloadWeek', week(n))) out.push(n); return out; };
const tournament = (app, start, more = {}) => app.addEvent({ start, end: add(start, 1), prepDays: 2, recoveryDays: 2, ...more });
const rowsOf = w => w.days.flatMap(d => w.rowsByDate[d.dateStr].map(r => ({ ...r, day: d.dateStr })));
// What each exercise shows on its card, by exercise.
const shown = (app, w, date) => {
  const d = w.days.find(x => x.dateStr === date), rows = w.rowsByDate[date];
  app.call('annotateRows', d, rows);
  return Object.fromEntries(rows.map(r => [r.ex.id, app.call('exerciseRowsHtml', d, [r]).match(/hp-ex-meta">(.*?)(?: \(trimmed|(?: · ))/)[1]]));
};

// ---------- who gets one, and when ----------
test('outside the season it is every fourth week, once a player has trained for 8 weeks or is on the wave', async () => {
  for(const phase of ['offseason', 'preseason']){
    assert.deepEqual(deloads(await open({ player: 'advanced', phase }), -20, 8), [-17, -13, -9, -5, -1, 3, 7], phase);
    // Barbells began 16 weeks ago, after 4 trained weeks.
    assert.deepEqual(deloads(await open({ player: 'build', phase }), -20, 8), [-9, -5, -1, 3, 7], phase);
  }
  // The first lifts: weeks 4 and 8 are normal, and week 12 has 11 trained weeks behind it.
  assert.deepEqual(deloads(await open({ weeks: 0 }), 0, 20), [11, 15, 19]);
  // The first four barbell weeks have none.
  const after = async n => deloads(await open({ weeks: 19, barbellsFrom: week(-n) }), 0, 0);
  assert.deepEqual([await after(3), await after(4)], [[], [0]]);
});

test('in-season it comes after six full weeks, and a tournament starts the count again', async () => {
  for(const player of ['build', 'advanced']){
    const app = await open({ player, phase: 'inseason', weeks: 20, started: 0 });
    assert.deepEqual(deloads(app, 0, 20), [6, 13, 20], player);
    await tournament(app, add(week(3), 5));
    // Its recovery days reach into the week after, so that one is no full week either.
    assert.deepEqual(deloads(app, 0, 20), [11, 18]);
  }
  const app = await open({ player: 'build', phase: 'inseason', started: 0 });
  await tournament(app, add(week(6), 5), { recoveryDays: 0 });
  assert.deepEqual(deloads(app, 0, 13), [13], 'the tournament is the break');
});

test('a quiet week starts the six again, and so does one with only unticked practices', async () => {
  // A practice is scored as done, ticked or not.
  const played = { p:4, d:4, status:'played', op:0, od:0, sp:0, sd:0, vp:2, vd:0 };
  const at = async quiet => deloads(await open({ player: 'build', phase: 'inseason', weeks: 6, compliance: { ...history(20), ...Object.fromEntries(
    Array.from({ length: 7 }, (_, n) => [add(week(-2), n), quiet(n)])) } }), 0, 6);
  assert.deepEqual(await at(() => DAILY), [0]);
  assert.deepEqual(await at(n => n < 2 ? DAILY : { ...DAILY, d:0, od:0, sd:0, vd:0, status:'missed' }), [5]);
  assert.deepEqual(await at(n => n < 3 ? played : { ...DAILY, d:0, od:0, sd:0, vd:0, status:'missed' }), [5]);
  assert.deepEqual(await at(n => n < 3 ? DAILY : played), [0]);
});

test('the season counts on from the pre-season\'s last deload', async () => {
  const app = await open({ player: 'build', phase: 'auto', seasons: [{ start: week(1), end: week(20) }] });
  assert.deepEqual(deloads(app, -1, 12), [-1, 6]);
});

test('none within three weeks of easing back, which then comes to its own full weeks', async () => {
  const back = (gone, from) => history(20, w => w > from && w <= from + gone ? null : DAILY);
  // Back since two weeks ago after 5 weeks away: 50, 70, 80 and 90% take until week 1.
  const app = await open({ player: 'build', compliance: back(5, 2) });
  assert.equal(app.call('getProgressionWeek', week(1)), 4);
  assert.deepEqual(deloads(app, -2, 8), [5]);
  assert.deepEqual(deloads(await open({ player: 'build', phase: 'inseason', compliance: back(5, 2) }), -2, 12), [8]);
});

test('a main event\'s taper takes its place, this week or the next', async () => {
  const at = async (day, more) => { const app = await open({ player: 'build' }); if(day !== null) await tournament(app, add(week(3), day), more); return deloads(app, 2, 4); };
  assert.deepEqual(await at(null), [3]);
  assert.deepEqual(await at(5), [3], 'a normal tournament does not');
  assert.deepEqual(await at(19, { main: true, taperDays: 10 }), [], 'it starts next week');
  assert.deepEqual(await at(26, { main: true, taperDays: 10 }), [3], 'it starts later');
});

test('nor right after a main event, which was a break of its own', async () => {
  const app = await open({ player: 'build' });
  await tournament(app, add(week(2), 5), { main: true, taperDays: 10 });
  assert.deepEqual([4, 5, 6, 10].map(w => app.call('getProgressionWeek', week(w))), [2, 3, 4, 4]);
  assert.deepEqual(deloads(app, 0, 11), [10], 'week 6 is only the third full week since the event');
});

test('one sick day doesn\'t cancel a deload', async () => {
  const app = await open({ player: 'build', phase: 'inseason', started: 0 });
  await app.checkIn(add(MON, 1), { ill: true });
  await goTo(app, add(MON, 3));
  assert.deepEqual(deloads(app, 0, 7), [6]);
});

test('a tournament in week 4 leaves one deload, not two', async () => {
  const app = await open({ player: 'build' });
  await tournament(app, add(week(3), 5));
  assert.equal(app.call('getProgressionWeek', week(4)), 4, 'the wave waits');
  assert.deepEqual(deloads(app, 0, 6), [3]);
  const w = await app.openWeek(week(4)), d = w.days.find(x => x.counts.orange);
  assert.deepEqual(app.call('liftTarget', d).label, 'RPE 6-7');
});

test('looking at other weeks does not change which weeks are deloads', async () => {
  const app = await open({ player: 'advanced', phase: 'inseason' });
  const before = deloads(app, -4, 16);
  for(const n of [12, -3, 3, 30, 0]) await app.openWeek(week(n));
  assert.deepEqual(deloads(app, -4, 16), before);
});

// ---------- it stays one until Sunday, and is remembered ----------
test('a deload stays one when an event or a season date changes the week', async () => {
  const app = await open({ player: 'build', phase: 'auto', weeks: 19 });
  assert.deepEqual([app.call('activeSeasonPhase', MON), deloads(app, 0, 0)], ['offseason', [0]]);
  await goTo(app, add(MON, 2));
  await tournament(app, add(MON, 26));
  app.call('clearProgressionMemo');
  const w = await app.openWeek(MON);
  assert.equal(w.phase, 'inseason');
  assert.equal(w.deload, true);
  assert.ok(w.days.filter(d => d.dateStr >= add(MON, 2)).every(d => d.deload));
  // Next week counts from it, although it now looks like an in-season week.
  assert.deepEqual(app.get('settings.deloadWeeks.weeks').slice(-1), [MON]);
  await goTo(app, week(1));
  assert.deepEqual(deloads(app, 0, 1), [0]);
});

test('that holds without a signal too, once a day of it has been trained', async () => {
  const app = await open({ player: 'build', phase: 'auto', weeks: 19 });
  await app.tick(MON);
  app.set('settings.deloadWeeks', null);   // never written down
  await tournament(app, add(MON, 26));
  app.call('clearProgressionMemo');
  assert.deepEqual([(await app.openWeek(MON)).phase, deloads(app, 0, 0)], ['inseason', [0]]);
});

test('each one is written down once, and past weeks are read from there', async () => {
  const app = await open({ player: 'build' });
  assert.deepEqual(app.get('settings.deloadWeeks'), { noted: MON, weeks: [-9, -5, -1].map(week) });
  for(let n = 1; n < 5; n++) await app.liveThrough(week(n - 1), add(week(n), -1));
  await goTo(app, week(4));
  assert.deepEqual(app.get('settings.deloadWeeks.weeks').slice(-2), [week(-1), week(3)]);
  await app.call('setSeasonPhase', 'inseason');
  assert.deepEqual(deloads(app, 0, 5), [3], 'a phase set by hand forgets none');
});

// ---------- how much each exercise keeps ----------
test('every exercise stays, with about half the sets', async () => {
  for(const [player, phase] of [['first', 'offseason'], ['build', 'preseason'], ['advanced', 'offseason'], ['build', 'inseason'], ['advanced', 'inseason']]){
    const app = await open({ player, phase, weeks: phase === 'inseason' ? 24 : 19, started: phase === 'inseason' ? 6 : 19 });
    const w = await app.openWeek(MON);
    assert.equal(w.deload, true, player);
    const plain = await open({ player, phase, weeks: phase === 'inseason' ? 24 : 20, started: phase === 'inseason' ? 5 : 20 }), n = await plain.openWeek(MON);
    assert.equal(n.deload, false);
    const sets = (a, x) => {
      const out = { orange: 0, red: 0, blue: 0, skill: 0 };
      for(const d of x.days){ const s = shown(a, x, d.dateStr); for(const r of x.rowsByDate[d.dateStr]) if(r.color in out && r.catKey !== 'throwing_power') out[r.color] += Number((s[r.ex.id].match(/^\d+(?:-(\d+))?/) || [])[1] || (s[r.ex.id].match(/^\d+/) || [0])[0]); }
      return out;
    };
    // Speed is counted by exercise, because Advanced's full weeks can share it between two days.
    const rows = x => ['orange', 'red', 'blue', 'skill'].map(c => { const ids = rowsOf(x).filter(r => r.color === c).map(r => r.ex.id); return c === 'red' ? new Set(ids).size : ids.length; });
    assert.deepEqual(rows(w), rows(n), player + ' ' + phase + ': no exercise goes');
    const half = sets(app, w), full = sets(plain, n);
    for(const c of ['orange', 'red']) assert.ok(half[c] / full[c] >= 0.38 && half[c] / full[c] <= 0.6, [player, phase, c, half[c], full[c]].join(' '));
  }
});

test('odd sets round up for squats, hinges and single-leg lifts, and down elsewhere', async () => {
  const app = await open({ player: 'build', phase: 'preseason', weeks: 19 }), w = await app.openWeek(MON);
  const lift = w.days.find(d => d.counts.orange), s = shown(app, w, lift.dateStr);
  assert.deepEqual(Object.entries(s).filter(([id]) => id.startsWith('o')), [['o2', '2x6'], ['o31', '2x6'], ['o10', '1x8'], ['o8', '1x8']]);
  assert.equal(app.call('adjustVolForReadiness', '8-10 jump catches', 0.5), '4-5 jump catches');
});

test('prevention, landings and throwing are kept in full', async () => {
  const app = await open({ player: 'build', weeks: 19 }), w = await app.openWeek(MON);
  for(const d of w.days) for(const r of w.rowsByDate[d.dateStr]) if(r.color === 'prevention' || r.catKey === 'throwing_power')
    assert.equal(shown(app, w, d.dateStr)[r.ex.id], app.call('volFor', r.ex), r.ex.id);
});

test('the runs that check for pain and the sharpening sprints are never cut', async () => {
  const app = await open({ player: 'build', weeks: 19 });
  const share = (slotKey, id, color = 'red', catKey = 'acceleration') => app.call('setShare', { deload: true }, { slotKey, color, catKey, baseExId: id, ex: { id } });
  assert.equal(share('Monday:red:acceleration:first-runs', 'r15'), 1);
  assert.equal(share('Monday:red:acceleration:0:sharp', 'r15'), 1);
  assert.equal(share('Monday:red:acceleration:0', 'r23'), 1, 'build-up runs');
  assert.equal(share('Monday:red:acceleration:0', 'r24'), 1, 'flying sprints have a dose of their own');
  assert.equal(share('Monday:red:acceleration:0', 'r15'), 0.45);
});

test('nothing is cut twice', async () => {
  const app = await open({ player: 'build', weeks: 19 });
  const share = (d, r) => app.call('setShare', { deload: true, ...d }, { slotKey: 'x', baseExId: r.id, ex: r, ...r });
  const squat = { id: 'o2', color: 'orange', catKey: 'lift_squat' }, jump = { id: 'r27', color: 'red', catKey: 'build_jumps' };
  assert.equal(share({ taperShare: 0.5 }, squat), 0.5);
  assert.equal(share({ back: { share: 0.7 } }, squat), 0.5);
  assert.equal(share({ taperShare: 0.5 }, jump), 1, 'a taper has a small jump dose already');
  // Missed sessions don't shrink the week, so no exercise goes.
  const missed = await open({ player: 'build', weeks: 19, compliance: history(19, (w, n) => w === 1 && n < 4 ? { ...DAILY, d:0, od:0, sd:0, vd:0, status:'missed' } : DAILY) });
  assert.equal(missed.call('missedLoadMultiplier').mult, 0.85);
  missed.set('settings.deloadWeeks', { noted: MON, weeks: [MON] });
  const w = await missed.openWeek(MON);
  assert.deepEqual([w.deload, w.targets], [true, (await app.openWeek(MON)).targets]);
});

test('a Lighter day in a deload takes the bigger cut', async () => {
  const app = await open({ player: 'build', phase: 'preseason', weeks: 19 }), lift = (await app.openWeek(MON)).days.find(d => d.counts.orange).dateStr;
  await goTo(app, lift);
  await app.checkIn(lift, 'lighter');
  assert.equal(shown(app, await app.openWeek(MON), lift).o2, '2x6');
});

test('the day says it is a deload, unless easing back or a taper already says more', async () => {
  const app = await open({ player: 'build', weeks: 19 }), says = d => app.call('inDeload', { deload: true, ...d });
  const rows = [{ color: 'orange', catKey: 'lift_push', slotKey: 'x', ex: { id: 'o10' } }];
  assert.equal(app.call('showsDeload', { deload: true, dateStr: MON, rows }), true);
  assert.equal(app.call('showsDeload', { deload: true, dateStr: MON, rows: [{ color: 'prevention', catKey: 'landing', slotKey: 'x', ex: { id: 'g18' } }] }), false, 'nothing is cut');
  await tournament(app, MON);
  assert.equal(app.call('showsDeload', { deload: true, dateStr: MON, rows }), false, 'a tournament day');
  assert.deepEqual([{}, { back: { weeks: 0, share: 1, noJumps: true } }, { back: { weeks: 2, share: 0.5 } }, { taperShare: 0.5 }].map(says), [true, true, false, false]);
});

// ---------- saved days ----------
test('a finished day keeps its half sets, and one from a normal week keeps its full ones', async () => {
  const app = await open({ player: 'build', phase: 'preseason', weeks: 19 }), lift = (await app.openWeek(MON)).days.find(d => d.counts.orange).dateStr;
  await app.liveThrough(MON, add(MON, 6));
  await goTo(app, week(1));
  assert.equal(app.stored('plan:' + lift).deload, true);
  app.set('settings.deloadWeeks', { noted: week(1), weeks: [] });
  assert.equal(shown(app, await app.openWeek(MON), lift).o2, '2x6');
  await app.liveThrough(week(1), add(week(1), 6));
  await goTo(app, week(2));
  const w = await app.openWeek(week(1)), day = w.days.find(d => d.counts.orange).dateStr;
  assert.equal(app.stored('plan:' + day).deload, undefined);
  assert.equal(shown(app, w, day).o2, '3x6');
});
