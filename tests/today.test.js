'use strict';
// What Today shows and what its taps do: the day's name, its parts, the notes that stay in sight, and
// the main button. The screens themselves are checked by `npm run check:screens` and `check:motion`.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-03-02', add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const TUE = add(MON, 1), WED = add(MON, 2);
const open = (settings2 = {}, now = MON, seed = {}) => openApp({ now: now + 'T09:00', seed: { settings2, ...seed } });
const reach = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
async function on(app, date){
  const w = await app.openWeek(app.call('mondayOf', date)), d = w.days.find(x => x.dateStr === date), rows = w.rowsByDate[date];
  return { d, rows, parts: app.call('annotateRows', d, rows).parts };
}
const action = async (app, date, openPart = null) => { const { d, parts } = await on(app, date); return app.call('mainAction', d, parts, openPart); };

// The list as text, with everything inside a closed fold taken out: what is in sight without a tap.
function inSight(html){
  let out = '', depth = 0, hidden = 0;
  for(const [, tag, words] of html.matchAll(/(<[^>]*>)|([^<]+)/g)){
    if(words){ if(!hidden) out += words; continue; }
    if(/^<div/.test(tag)){ depth++; if(!hidden && /data-fold=/.test(tag) && /display:none/.test(tag)) hidden = depth; }
    else if(tag === '</div>'){ if(hidden === depth) hidden = 0; depth--; }
  }
  return plainText(out);
}
const plainText = s => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const words = html => plainText(html.replace(/<[^>]*>/g, ''));
const drawList = (app, { d, rows, parts }) => app.call('partsListHtml', d, rows, parts);

// ---------- over many weeks ----------
const LIMITS = { areas: { throwing: 'easy', squat: 'easy', speed: 'easy' }, skipEx: ['g17'] };
const CASES = [
  {}, { games: [[1, 3]] }, { games: [[2, 3, 'game'], [5, 4]] }, { event: true }, { checkIn: 'lighter' }, { checkIn: 'easy' }, { checkIn: 'spot' }, { limits: LIMITS },
  { settings: { equipment: { has: 'none', since: '2025-06-02', gone: '2025-06-02' } } }, { hurt: true }, { settings: { goalPicks: [{ from: '2025-06-02', goal: 'light' }] } }
];
const STAGES = ['foundation', 'build', 'advanced'], PHASES = ['offseason', 'preseason', 'inseason'];
for(const tier of STAGES) test('nothing is lost, hidden or ticked by the wrong tap: ' + tier, async () => {
  const seen = new Set();
  // Each case meets every season across the three stages.
  for(const [n, c] of CASES.entries()){
    const seasonPhase = PHASES[(n + STAGES.indexOf(tier)) % 3];
    const app = await open({ tier, seasonPhase, ...c.settings, ...(c.hurt ? { timeAway: { [MON]: { why: 'injured', days: 5, asked: true } } } : {}) });
    for(const [at, level, kind] of c.games || []) await app.setGame(add(MON, at), level, kind);
    if(c.event) await app.addEvent({ start: add(MON, 5), end: add(MON, 6) });
    if(c.limits) await app.setLimits(c.limits);
    for(let i = 0; i < 7; i++){
      const date = add(MON, i), about = [tier, seasonPhase, JSON.stringify(c), date].join(' ');
      await reach(app, date);
      if(c.checkIn) await app.checkIn(date, c.checkIn);
      const today = await on(app, date), { d, rows, parts } = today, list = drawList(app, today), sight = inSight(list);
      // Every exercise is on the page once, with a tick, its swaps and its rest timer.
      assert.equal((list.match(/data-role="part-tick"/g) || []).length, parts.length, about);
      assert.equal((list.match(/data-role="drill-tick"/g) || []).length, parts.filter(p => p.total > 1).reduce((n, p) => n + p.total, 0), about);
      assert.equal((list.match(/data-role="swap-select"/g) || []).length, rows.length, about + ': swaps');
      assert.equal((list.match(/data-skip-ex=/g) || []).length, rows.length, about + ': This hurts');
      assert.equal((list.match(/data-load-panel=/g) || []).length, rows.filter(r => r.color === 'orange').length, about + ': weights');
      // Every note the week shows is here too. The ones that keep a player safe need no tap.
      for(const [, note] of app.call('exerciseRowsHtml', d, rows).matchAll(/<div class="(?:hp-ex-tip|caution)">(.*?)<\/div>(?=<div|<\/div>)/g)){
        const text = words(note), order = rows.some(r => r.orderNote && words(r.orderNote) === text) && app.call('isOrderOnly', text);
        assert.ok((order ? words(list) : sight).includes(text), about + ': "' + text + '"');
        seen.add(text);
      }
      // The button only ever does what it says, and never lifts a safety limit.
      for(const key of [null, ...parts.map(p => p.key)]){
        const act = app.call('mainAction', d, parts, key);
        if(!act) continue;
        const p = parts.find(x => x.key === act.key);
        assert.ok(p && !p.optional && p.done < p.total, about + ': ' + act.label);
        if(act.does === 'tick'){
          assert.equal(act.key, key, about + ': it ticks only the open part');
          assert.ok(!p.rows.some(r => app.call('liftsALimit', d, r)), about + ': ' + act.label);
        }
      }
      assert.ok(app.call('dayTitle', d, rows).length > 5, about);
    }
  }
  for(const note of [/^Stop at any grab/, /^Stop if your shoulder/, /^Lighter for your limit/, /^While you ease back/]) assert.ok(Array.from(seen).some(t => note.test(t)), 'the cases never met ' + note);
});

test('no dose loses a word or a number', async () => {
  const app = await open(), doses = app.run('Object.values(EXERCISES).flat().flatMap(c => c.list || []).map(e => e.vol)', 'EXERCISES');
  const plain = s => s.replace(/a side/g, '/side').replace(/[–-]/g, '-').replace(/×/g, 'x').replace(/[\s,()]/g, '');
  assert.ok(doses.length > 100, doses.length + ' doses');
  for(const vol of doses.concat('4x6x2', '6x10m, 90-120s rest', '3x(5x20m), 2 min rest', '10-12 min', '')){
    const { big, unit, rest } = app.call('splitDose', vol);
    assert.equal(plain(big + unit + rest), plain(vol), vol);
    assert.ok(unit.length <= 12, vol + ': ' + unit);
  }
  assert.deepEqual(app.call('splitDose', '6x10m, 90-120s rest'), { big: '6×10', unit: 'm', rest: '90–120 s rest' });
  assert.deepEqual(app.call('splitDose', '2x8/side'), { big: '2×8', unit: 'a side', rest: '' });
});

test('only notes about order or progress wait behind a tap', async () => {
  const app = await open(), waits = note => app.call('isOrderOnly', note);
  for(const note of ['Do first', 'Do first (the fastest work, while fresh)', 'Easy pace to finish', 'Right after the warm-up, while fresh']) assert.ok(waits(note), note);
  for(const note of ['Do first. Stop if it hurts', 'Easy throws only', 'After practice, not before', 'Anything new']) assert.ok(!waits(note), note);
});

// ---------- the day's name ----------
test('the day is called what it is', async () => {
  const app = await open(), title = async date => { const { d, rows } = await on(app, date); return app.call('dayTitle', d, rows); };
  assert.deepEqual([await title(MON), await title(TUE), await title(WED)], ['Speed day', 'Rest day', 'Strength day']);
  await app.setGame(TUE, 3);
  assert.equal(await title(TUE), 'Practice day');
  await app.setGame(WED, 3, 'game');
  assert.equal(await title(WED), 'Game day');
  const other = await open(), called = async () => { const { d, rows } = await on(other, MON); return other.call('dayTitle', d, rows); };
  await other.checkIn(MON, 'easy');
  assert.equal(await called(), 'Easy day');
  await other.markOff(MON);
  assert.equal(await called(), 'Day off');
});

test('the line under it says how long, where, and what is coming', async () => {
  const app = await open(), line = async date => { const { d, rows } = await on(app, date), l = app.call('dayLine', d, rows); return [l.strong.replace(/\d+/, 'N'), l.rest]; };
  assert.deepEqual(await line(MON), ['About N min', ' on the field.']);
  assert.deepEqual(await line(WED), ['About N min', ' in the gym.']);
  assert.deepEqual(await line(TUE), ['', ''], 'a rest day');
  await app.setGame(add(MON, 3), 3);
  assert.deepEqual(await line(MON), ['About N min', ' on the field. Practice is Thursday.']);
});

// ---------- the main button ----------
test('the main button walks through the day and never offers Recovery', async () => {
  const app = await open();
  assert.deepEqual(await action(app, MON), { does: 'open', key: 'warm-up', label: 'Start warm-up' });
  let at = 'warm-up';
  const { parts } = await on(app, MON);
  for(let i = 0; i < parts.length; i++){
    const act = await action(app, MON, at);
    assert.deepEqual([act.does, act.key], ['tick', at]);
    await app.tick(MON, r => parts.find(p => p.key === at).rows.some(x => x.slotKey === r.slotKey));
    if(!i) assert.equal((await action(app, MON)).label, 'Resume: landings');
    at = act.next;
  }
  assert.equal(at, null);
  assert.equal(await action(app, MON), null);
});

test('no main button on another day, or an Easy, practice, game or rest day', async () => {
  const app = await open();
  assert.equal(await action(app, WED), null, 'a day to come');
  assert.equal(await action(app, TUE), null, 'a rest day');
  await app.checkIn(MON, 'lighter');
  assert.ok(await action(app, MON), 'a Lighter day trains');
  await app.checkIn(MON, 'easy');
  assert.equal(await action(app, MON), null, 'an Easy day');
  for(const kind of ['practice', 'game']){
    const other = await open();
    await other.setGame(MON, 3, kind === 'game' ? 'game' : undefined);
    assert.equal(await action(other, MON), null, kind);
  }
});

test('after an injury the main button opens the accelerations, says why, and leaves the tick to the player', async () => {
  const app = await open({ timeAway: { [MON]: { why: 'injured', days: 5, asked: true } } });
  const today = await on(app, MON), part = today.parts.find(p => p.rows.some(r => r.catKey === 'acceleration'));
  assert.ok(part, 'the day has accelerations');
  const act = app.call('mainAction', today.d, today.parts, part.key);
  assert.ok(!act || (act.does === 'open' && /^Next: /.test(act.label) && act.key !== part.key), JSON.stringify(act));
  assert.match(inSight(drawList(app, today)), /Tick the accelerations once they are/);
});

// The parts whose ticks bring harder work back: they are written out here, not taken from the app's own rule.
const buttonTicks = (app, { d, parts }, catKey) => parts.filter(p => p.rows.some(r => r.catKey === catKey)).map(p => (app.call('mainAction', d, parts, p.key) || {}).does === 'tick');
test('after two weeks or more away the accelerations are the player\'s to tick, all through the return', async () => {
  for(const [tier, away] of [['foundation', 14], ['foundation', 28], ['advanced', 14], ['advanced', 28]]){
    const start = '2026-04-06', days = {};
    const app = await openApp({ now: start + 'T09:00', seed: { progressionStart: '2025-11-03', settings2: { tier, foundationStart: '2025-11-03', checklistDateKeyedSince: '2025-11-03' } } });
    for(let i = away + 1; i <= away + 56; i++) days[add(start, -i)] = { p: 4, d: 4, status: 'complete', op: 1, od: 1, sp: 1, sd: 1, vp: 2, vd: 2, ...(i % 3 ? {} : { acc: true }) };
    app.set('progressionStart', '2025-11-03');
    app.set('compliance', days);
    await app.call('saveCompliance');
    app.call('clearProgressionMemo');
    app.set('settings.timeAway', { [start]: { why: 'rested' } });
    let met = 0;
    for(let i = 0; i < 12; i++){
      const date = add(start, i);
      await reach(app, date);
      const today = await on(app, date), about = tier + ' after ' + away + ' days, ' + date, ticks = buttonTicks(app, today, 'acceleration');
      if(ticks.length && app.call('mainAction', today.d, today.parts, null)){
        met++;
        assert.ok(!ticks.includes(true), about);
        assert.match(inSight(drawList(app, today)), /pain-free/, about + ': it says why');
      }
      // The accelerations stay unticked, as they would if they hurt.
      await app.tick(date, r => r.catKey !== 'acceleration');
    }
    assert.ok(met > 1, tier + ' after ' + away + ' days met ' + met);
  }
});

test('after a sore arm the easy throws are the player\'s to tick, whatever else keeps throwing easy', async () => {
  for(const [name, settings, event] of [['alone', {}], ['near a tournament', {}, true], ['on the Light goal', { goalPicks: [{ from: '2025-06-02', goal: 'light' }] }]]){
    const app = await open({ tier: 'build', ...settings, timeAway: { [MON]: { why: 'injured', days: 5, asked: true } } });
    if(event) await app.addEvent({ start: add(MON, 5), end: add(MON, 6) });
    let met = 0;
    for(let i = 0; i < 7; i++){
      const date = add(MON, i);
      await reach(app, date);
      const today = await on(app, date), ticks = buttonTicks(app, today, 'throwing_power');
      if(!ticks.length || !app.call('mainAction', today.d, today.parts, null)) continue;
      met++;
      assert.ok(!ticks.includes(true), name + ', ' + date);
      assert.match(inSight(drawList(app, today)), /Tick (?:them|these) once they are done without pain/, name + ', ' + date);
    }
    assert.ok(met > 0, name + ' met no throwing');
  }
});

test('another day asks before it drops answers that aren\'t saved', async () => {
  const app = await open();
  app.set('dayForm.dirty', true);
  app.run('confirm = () => false, 0', 'showDay');
  app.call('showDay', WED);
  assert.equal(app.get('dayViewDate'), MON);
  app.run('confirm = () => true, 0', 'showDay');
  app.call('showDay', WED);
  assert.equal(app.get('dayViewDate'), WED);
});

test('a lift is marked done once all its sets are', async () => {
  const app = await open();
  await reach(app, WED);
  const { parts } = await on(app, WED), lift = parts.find(p => p.rows[0].color === 'orange');
  assert.equal((await action(app, WED, lift.key)).label, 'Mark all sets of ' + lift.name + ' done');
  assert.equal((await action(app, WED, 'warm-up')).label, 'Mark warm-up done');
});

// ---------- the whole screen ----------
async function screen(app){
  app.run('root.querySelector = (real => sel => sel === "#panel-day" ? (globalThis.dayPanel ||= real(sel)) : real(sel))(root.querySelector), 0', 'root');
  await app.call('renderDay');
  return app.run('globalThis.dayPanel.innerHTML', 'renderDay');
}
test('every control the old Today had is still there', async () => {
  const app = await open(), html = await screen(app);
  for(const control of ['id="day-all"', 'id="day-change"', 'data-role="day-state"', 'data-role="substitute-day"', 'data-open-limits', 'data-away-open', 'id="day-feel-line"', 'id="day-save"', 'id="day-main"', 'data-rest'])
    assert.ok(html.includes(control), control);
  assert.ok(!html.includes('id="day-effort"'), 'effort waits until something is ticked');
  await app.tick(MON, r => r.catKey === 'warm_up');
  assert.ok((await screen(app)).includes('id="day-effort"'));
  app.set('dayViewDate', WED);
  const other = await screen(app);
  assert.ok(other.includes('id="day-today"') && other.includes('Wednesday') && !other.includes('id="day-main"'));
  assert.ok(other.includes('data-role="load-save"') && !other.includes('id="day-save"'), 'a check-in opens on its day');
});

test('what the check-in took out and what limits do show without a tap', async () => {
  const app = await open();
  await app.setLimits(LIMITS);
  await app.checkIn(MON, 'lighter');
  const sight = inSight(await screen(app));
  assert.match(sight, /This is a Lighter day/);
  assert.match(sight, /Working around/);
  const back = await open({ timeAway: { [MON]: { why: 'injured', days: 5, asked: true } } });
  assert.match(inSight(await screen(back)), /Easing back/);
});

test('a tap on the Today tab goes back to today, and asks before it drops answers', async () => {
  const app = await open();
  app.set('dayViewDate', WED);
  app.call('backToToday');
  assert.equal(app.get('dayViewDate'), MON);
  app.set('dayViewDate', WED);
  app.set('dayForm.dirty', true);
  app.run('confirm = () => false, 0', 'backToToday');
  app.call('backToToday');
  assert.equal(app.get('dayViewDate'), WED);
});

test('an open part is closed the next morning', async () => {
  const app = await open(), { d, parts } = await on(app, MON);
  app.set('openPart', MON + ' ' + parts[0].key);
  assert.equal(app.call('openKey', d, parts), parts[0].key);
  const later = await on(app, WED);
  assert.equal(app.call('openKey', later.d, later.parts), null);
  await reach(app, TUE);
  assert.equal(app.get('openPart'), null);
});

test('a check-in reads as words', async () => {
  const app = await open(), said = (feel, freshness) => app.call('checkInWords', { feel, freshness });
  assert.equal(said(4, 4), 'Good, barely sore');
  assert.equal(said(1, 1), 'Awful, very sore');
  assert.equal(said(5, 5), 'Great, not sore');
});
