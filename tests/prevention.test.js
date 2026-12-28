'use strict';
// Prevention and Recovery, the two pillars that used to be one called Green.
// The rules are "Green splits into Prevention and Recovery" in docs/decisions.md.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp, summarize, idsOn } = require('./load-app.js');

const MON = '2026-03-02', TUE = '2026-03-03', WED = '2026-03-04', SUN = '2026-03-08', NEXT_MON = '2026-03-09';
// Recovery kept the key Green had, because saved days hold it.
const PREVENTION = 'prevention', RECOVERY = 'green';
const PREVENTION_CATS = ['warm_up', 'landing', 'posterior_chain_prehab', 'ankle_calf', 'session_warm_up', 'arm_care'];
const RECOVERY_CATS = ['mobility_joint', 'tissue_prep', 'core_stability_iso', 'downshift'];
const BALANCE = 'g13';

const open = (settings2, now = MON) => openApp({ now: now + 'T09:00', seed: settings2 ? { settings2 } : {} });
const day = (w, date) => w.days.find(d => d.dateStr === date);
const colorsOn = (w, date) => Object.fromEntries(w.rowsByDate[date].map(r => [r.ex.id, r.color]));
const summary = (app, w, date) => app.call('daySummaryText', { ...day(w, date), rows: w.rowsByDate[date] });
const note = (app, w, date) => app.call('dayNoteText', { ...day(w, date), rows: w.rowsByDate[date] });

// ---------- what is in each ----------
test('Prevention holds the work that prevents injuries, and Recovery the rest of what was Green', async () => {
  const bank = (await open()).get('EXERCISES');
  assert.deepEqual(bank[PREVENTION].map(c => c.key), PREVENTION_CATS);
  assert.deepEqual(bank[RECOVERY].map(c => c.key), RECOVERY_CATS);
  assert.deepEqual(bank[PREVENTION].flatMap(c => c.list.map(ex => ex.id)).sort(),
    ['g1', 'g13', 'g14', 'g15', 'g16', 'g17', 'g18', 'g19', 'g2', 'g20', 'g21', 'g22', 'g23', 'g24', 'g25', 'g26', 'g27', 'g28', 'g29', 'g30', 'g31', 'g32']);
  assert.deepEqual(bank[RECOVERY].flatMap(c => c.list.map(ex => ex.id)).sort(),
    ['g10', 'g11', 'g12', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8', 'g9']);
});

test('a category belongs to one pillar, so its key is enough to find it', async () => {
  const app = await open(), bank = app.get('EXERCISES');
  const keys = Object.values(bank).flat().map(c => c.key);
  assert.equal(new Set(keys).size, keys.length);
  for(const color of Object.keys(bank)) for(const cat of bank[color]) assert.equal(app.call('colorOfCategory', cat.key), color);
  assert.equal(app.call('colorOfCategory', 'gone'), undefined);
});

test('every planned exercise is in the pillar its category belongs to, in any tier, phase or schedule', async () => {
  const seen = new Set();
  await Promise.all(['foundation', 'advanced'].flatMap(tier => ['offseason', 'preseason', 'inseason'].map(async seasonPhase => {
    const app = await open({ tier, seasonPhase });
    await app.setGame('2026-03-10', 3);
    await app.setGame('2026-03-12', 4);
    await app.setGame('2026-03-15', 2);
    await app.addEvent({ start: '2026-03-21', end: '2026-03-22' });
    for(const monday of [MON, NEXT_MON, '2026-03-16', '2026-03-23']){
      const w = await app.openWeek(monday);
      for(const d of w.days){
        const about = [tier, seasonPhase, d.dateStr].join(' ');
        for(const r of w.rowsByDate[d.dateStr]){
          seen.add(r.catKey);
          assert.equal(r.color, app.call('colorOfCategory', r.catKey), about + ': ' + r.ex.id);
          assert.ok(r.slotKey.startsWith(d.day + ':' + r.color + ':'), about + ': ' + r.slotKey);
        }
        assert.deepEqual(Object.keys(d.counts).sort(), ['blue', 'green', 'orange', 'red', 'skill'], about + ': Prevention is placed by the week, not counted in units');
      }
    }
  })));
  for(const key of [...PREVENTION_CATS, ...RECOVERY_CATS.slice(0, 3)]) assert.ok(seen.has(key), key + ' is planned somewhere');
});

// ---------- the plan itself is the same ----------
test('a normal week, exercise by exercise, with Nordics after the lifts and arm care last', async () => {
  const app = await open(), w = await app.openWeek(MON);
  assert.deepEqual(app.call('weekDates', MON).map(date => idsOn(w, date)), [
    'g15 g17 g18 g20 g22 r15 r7 r10 s2 g13 g14',
    '',
    'g16 o23 o25 o27 o9 g1 g2',
    'g15 g17 g18 g19 g21 s4 s10 s14 b4 g13 g14',
    'g16 o24 o1 o28 o29 g1 g2 g29 g30 g31',
    'g15 b7 b3',
    'g15 s3 s8 s15 g29 g30 g31'
  ]);
  const wed = colorsOn(w, WED);
  assert.deepEqual([wed.g16, wed.o23, wed.g1, wed.g2], [PREVENTION, 'orange', PREVENTION, PREVENTION]);
});

test('Recovery comes last on a day that has both', async () => {
  const app = await open();
  await app.setGame(TUE, 3);
  await app.addEvent({ start: '2026-03-07', end: SUN });
  const order = (await app.openWeek(MON)).rowsByDate['2026-03-05'].map(r => r.color);
  assert.deepEqual(order, [PREVENTION, 'skill', RECOVERY]);
});

// ---------- what the player reads ----------
test('days say Injury prevention and Recovery, never Green', async () => {
  const app = await open();
  await app.setGame(TUE, 3);
  const w = await app.openWeek(MON);
  assert.match(summary(app, w, WED), /Injury prevention \d exercises?/);
  assert.match(summary(app, w, TUE), /Recovery \d exercises?/);
  for(const d of w.days){
    const chips = app.call('dayChipsHtml', { ...d, rows: w.rowsByDate[d.dateStr] }), text = summary(app, w, d.dateStr);
    assert.doesNotMatch(chips + text, /Green|undefined/, d.day);
  }
  // Before a day's exercises are built there is only a count, and Prevention has none.
  const bare = { ...day(w, WED), rows: undefined };
  assert.doesNotMatch(app.call('dayChipsHtml', bare) + app.call('daySummaryText', bare), /[Pp]revention|undefined/);
});

test('a practice day says when to do its Prevention work, and calls only Recovery optional', async () => {
  const app = await open();
  await app.setGame(TUE, 3);
  const w = await app.openWeek(MON);
  assert.deepEqual([...new Set(Object.values(colorsOn(w, TUE)))], [PREVENTION, RECOVERY]);
  assert.equal(note(app, w, TUE), 'Practice day — it counts as your session. Do the warm-up below first, and the Nordics and Copenhagens after it ends. The Recovery work is optional.');
  // A day saved before practices had a warm-up, without and then with ankle work.
  const recovery = w.rowsByDate[TUE].filter(r => r.color === RECOVERY);
  assert.equal(app.call('dayNoteText', { ...day(w, TUE), rows: recovery }), 'Practice day — it counts as your session. The Recovery work below is optional.');
  const withAnkle = { ...day(w, TUE), rows: [...recovery, { ...recovery[0], color: PREVENTION, catKey: 'ankle_calf' }] };
  assert.equal(app.call('dayNoteText', withAnkle), 'Practice day — it counts as your session. Do the injury prevention work below; the Recovery work is optional.');
});

// ---------- check-ins ----------
test('an Easy day keeps mobility and balance, one from each pillar, and no other Prevention work', async () => {
  const app = await open();
  await app.checkIn(MON, 'easy');
  const w = await app.openWeek(MON);
  assert.deepEqual(colorsOn(w, MON), { g3: RECOVERY, [BALANCE]: PREVENTION, s19: 'skill' });
  assert.deepEqual(day(w, MON).counts, { red: 0, orange: 0, blue: 0, skill: 1, green: 1 });
});

// ---------- saved days ----------
test('a saved day still says green for Prevention, so a device on the version before the split can open it', async () => {
  const app = await open();
  await app.tick(MON, (r, i) => i === 0);
  app.setClock('2026-03-05T09:00');
  await app.noticeNewDay();
  await app.checkIn('2026-03-05', 'easy');
  app.setClock('2026-03-06T09:00');
  await app.noticeNewDay();
  const w = await app.openWeek(MON);
  const saved = [MON, WED, '2026-03-05'].map(date => app.stored('plan:' + date));
  assert.ok(saved[2].shown, 'an Easy day also saves what it showed');
  for(const plan of saved) for(const r of [...plan.rows, ...(plan.shown || [])]) assert.ok(['red', 'skill', 'orange', 'blue', 'green'].includes(r.color), r.slotKey + ': ' + r.color);
  // On screen they are Prevention all the same, before and after a reload.
  const again = await (await openApp({ now: '2026-03-06T09:00', storage: app.storage })).openWeek(MON);
  for(const week of [w, again]){
    assert.equal(colorsOn(week, MON).g15, PREVENTION);
    assert.equal(colorsOn(week, WED).g1, PREVENTION);
    assert.equal(colorsOn(week, '2026-03-05').g13, PREVENTION);
  }
});

test('a day started before the split keeps its exercises, ticks and score', async () => {
  const live = await open();
  await live.tick(MON, r => ['g15', 'r15', 'g13'].includes(r.ex.id));
  const now = await live.openWeek(MON);
  // The same day as the old version stored it: slots in Prevention were named after Green.
  const old = r => ({ ...r, slotKey: r.slotKey.replace(':prevention:', ':green:') });
  const plan = live.stored('plan:' + MON), ticks = live.stored('check:' + MON);
  assert.ok(plan.rows.some(r => r.slotKey.includes(':prevention:')));
  live.storage.set('husky_plan:' + MON, JSON.stringify({ ...plan, rows: plan.rows.map(old) }));
  live.storage.set('husky_check:' + MON, JSON.stringify(ticks.map(k => k.replace(':prevention:', ':green:'))));

  const app = await openApp({ now: MON + 'T12:00', storage: live.storage });
  const w = await app.openWeek(MON);
  assert.equal(idsOn(w, MON), idsOn(now, MON));
  assert.deepEqual(colorsOn(w, MON), colorsOn(now, MON));
  assert.deepEqual(w.rowsByDate[MON].map(r => r.catLabel), now.rowsByDate[MON].map(r => r.catLabel));
  const { total, done } = app.call('annotateRows', day(w, MON), w.rowsByDate[MON]);
  assert.deepEqual([total, done], [11, 3]);
  assert.deepEqual(summarize(w), summarize(now));

  app.setClock(TUE + 'T09:00');
  await app.noticeNewDay();
  await app.openWeek(MON);
  const { p, d, status } = app.get('compliance')[MON];
  assert.deepEqual({ p, d, status }, { p: 11, d: 3, status: 'partial' });
});

test('an exercise stored under a category that is gone keeps the color it had', async () => {
  const storage = new Map([['husky_plan:' + MON, JSON.stringify({ v: 2, why: 'started', tier: 'foundation', prehab: [], rest: false,
    counts: { red: 0, orange: 0, blue: 0, skill: 0, green: 1 },
    rows: [{ slotKey: 'Monday:green:gone:0', exId: 'g3', color: 'green', catKey: 'gone', occurrence: 0, orderRank: 0, orderIndex: 1 }] })]]);
  const w = await (await openApp({ now: MON + 'T09:00', storage })).openWeek(MON);
  assert.deepEqual(colorsOn(w, MON), { g3: 'green' });
});
