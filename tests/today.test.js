'use strict';
// What Today shows and what its taps do: the day's name, its parts, the notes that stay in sight, and
// the main button. The screens themselves are checked by `npm run check:screens` and `check:motion`.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { openApp } = require('./load-app.js');

const MON = '2026-03-02', add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const TUE = add(MON, 1), WED = add(MON, 2);
const open = (settings2 = {}, now = MON, seed = {}) => openApp({ now: now + 'T09:00', seed: { settings2, ...seed } });
const reach = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
async function on(app, date){
  const w = await app.openWeek(app.call('mondayOf', date)), d = w.days.find(x => x.dateStr === date), rows = w.rowsByDate[date];
  return { d, rows, parts: app.call('annotateRows', d, rows).parts };
}
const action = async (app, date) => { const { d, parts } = await on(app, date); return app.call('mainAction', d, parts); };
// The part the player would open at.
const nextPart = async (app, date) => { const { d, parts } = await on(app, date); return (app.call('workLeft', d, parts)[0] || { key: null }).key; };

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
for(const tier of STAGES) test('nothing is lost or hidden: ' + tier, async () => {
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
      // Every exercise is on the page once, with a tick and a way to its sheet, which has its swaps and *This hurts* (exercise-sheet.test.js).
      assert.equal((list.match(/data-role="part-tick"/g) || []).length, parts.length, about);
      assert.equal((list.match(/data-role="drill-tick"/g) || []).length, parts.filter(p => p.total > 1).reduce((n, p) => n + p.total, 0), about);
      assert.equal((list.match(/data-role="exercise-open"/g) || []).length, rows.length, about + ': one way to each sheet');
      assert.equal((list.match(/data-load-panel=/g) || []).length, rows.filter(r => r.color === 'orange').length, about + ': weights');
      // Every note an exercise's sheet has is in the list too. The ones that keep a player safe need no tap.
      for(const [, note] of app.sheets(d, rows).matchAll(/<div class="(?:hp-ex-tip|caution)">(.*?)<\/div>(?=<div|<\/div>)/g)){
        // What the path shows by its order isn't said again.
        const text = words(app.call('offPath', plainText(note.replace(/<[^>]*>/g, '')))), order = rows.some(r => r.orderNote && words(r.orderNote) === text) && app.call('isOrderOnly', text);
        assert.ok((order ? words(app.sheets(d, rows)) : sight).includes(text), about + ': "' + text + '"');
        seen.add(text);
      }
      // The button only opens the player (tests/player.test.js), at work the day asks for.
      const act = app.call('mainAction', d, parts), next = app.call('workLeft', d, parts)[0];
      if(act){
        assert.deepEqual(Object.keys(act).filter(k => k !== 'wait'), ['label'], about);
        assert.match(act.label, /^(?:Start|Resume)/, about);
        assert.ok(!next.optional || next.key === (app.call('opensDay', d, parts) || {}).key, about + ': ' + act.label);
      }
      assert.ok(app.call('dayTitle', d, rows).length > 5, about);
    }
  }
  for(const note of [/^Stop at any grab/, /^Stop if your shoulder/, /^Lighter for your limit/, /^While you ease back/]) assert.ok(Array.from(seen).some(t => note.test(t)), 'the cases never met ' + note);
});

test('no dose loses a word or a number', async () => {
  const app = await open(), doses = app.run('Object.values(EXERCISES).flat().flatMap(c => c.list || []).map(e => e.vol)', 'EXERCISES');
  const plain = s => s.replace(/a side/g, '/side').replace(/sec/g, 's').replace(/[–-]/g, '-').replace(/×/g, 'x').replace(/[\s,()]/g, '');
  assert.ok(doses.length > 100, doses.length + ' doses');
  for(const vol of doses.concat('4x6x2', '6x10m, 90-120s rest', '3x(5x20m), 2 min rest', '10-12 min', '')){
    const { big, unit, rest } = app.call('splitDose', vol);
    // It gets a unit where it has none, and the × before one goes.
    const own = /rep/.test(vol) ? unit : unit.replace(/^reps/, '');
    assert.equal(plain(big + (own === 'sets' ? 'x' : own.trim().replace('sec', 's')) + rest), plain(vol), vol);
    if(big) assert.ok(unit, vol + ': every number has its unit under it');
    assert.ok(unit.length <= 14, vol + ': ' + unit);
  }
  assert.deepEqual(app.call('splitDose', '6x10m, 90-120s rest'), { big: '6×10', unit: 'm', rest: '90–120 s rest' });
  assert.deepEqual(app.call('splitDose', '2x8'), { big: '2×8', unit: 'reps', rest: '' });
  assert.deepEqual(app.call('splitDose', '4-6x, 3-5min rest'), { big: '4–6', unit: 'sets', rest: '3–5 min rest' });
  assert.deepEqual(app.call('splitDose', '2x8/side'), { big: '2×8', unit: 'reps a side', rest: '' });
  assert.deepEqual(app.call('splitDose', '3x20-30s/side'), { big: '3×20–30', unit: 'sec a side', rest: '' });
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

test('the days around a tournament, and days that are two kinds at once', async () => {
  const app = await open(), day = async n => { const { d, rows, parts } = await on(app, add(MON, n)), l = app.call('dayLine', d, rows, parts); return [app.call('dayTitle', d, rows), (l.strong + '. ' + l.rest).replace(/\d+ min/g, 'N min')]; };
  await app.addEvent({ name: 'Regionals', type: 'Tournament', start: add(MON, 4), end: add(MON, 5), prepDays: 3, recoveryDays: 1 });
  assert.deepEqual(await day(3), ['Resting up', 'About N min. Field']);
  const before = (await on(app, add(MON, 3))).d;
  assert.equal(app.call('dayKeptNote', before), 'No lifts or hard work, so you arrive fresh.', 'what not to add stays in sight');
  assert.equal(words(app.call('dayFactsHtml', before)), 'Regionals, 1 day to go');
  assert.deepEqual(await day(5), ['Tournament', 'Regionals. Day 2 of 2.']);
  assert.deepEqual(await day(6), ['Recovery day', 'Rest is part of your plan. You are recovering from Regionals.']);
  // A practice keeps its warm-up and its stop, and the line says which tournament.
  for(const n of [2, 6]){
    await app.setGame(add(MON, n), 3);
    const today = await on(app, add(MON, n)), [title, line] = await day(n);
    assert.equal(title, 'Practice day');
    assert.match(line, /N min\. Field$|your training for the day/);
    assert.match(words(app.call('dayFactsHtml', today.d)), /Regionals/);
    assert.match(words(drawList(app, today)), /PracticeMedium/);
  }
  await app.setGame(add(MON, 2), 0);
  await reach(app, add(MON, 2));
  await app.checkIn(add(MON, 2), 'easy');
  assert.equal((await day(2))[0], 'Easy day');
  const other = await open();
  await other.addEvent({ name: 'Beach week', type: 'Other', start: MON, end: MON });
  const { d, rows, parts } = await on(other, MON);
  assert.deepEqual([other.call('dayTitle', d, rows), other.call('dayLine', d, rows, parts).strong], ['Event day', 'Beach week']);
  assert.match(words(other.call('previewHtml', d, rows, parts, 'Tomorrow')), /Event day.*Beach week/, 'and the day before says which');
  const event = await on(app, add(MON, 4));
  assert.match(words(app.call('previewHtml', event.d, event.rows, event.parts, 'Tomorrow')), /Tournament.*Regionals/);
});

test('near a tournament the button doesn\'t add throwing to a practice', async () => {
  const app = await open();
  await app.addEvent({ start: add(MON, 4), end: add(MON, 5), prepDays: 3, recoveryDays: 1 });
  let met = 0;
  for(const n of [1, 2, 3]){
    const date = add(MON, n);
    await app.setGame(date, 3);
    await reach(app, date);
    const today = await on(app, date), left = app.call('workLeft', today.d, today.parts);
    met += today.parts.some(p => p.rows[0].color === 'skill');
    assert.ok(left.length && left.every(p => p.rows[0].color !== 'skill'), date);
  }
  assert.ok(met, 'a day had some');
});

test('under how long it takes is only where to do it', async () => {
  const app = await open(), line = async date => { const { d, rows, parts } = await on(app, date), l = app.call('dayLine', d, rows, parts); return [l.strong.replace(/\d+/, 'N'), l.rest]; };
  assert.deepEqual(await line(MON), ['About N min', 'Field']);
  assert.deepEqual(await line(WED), ['About N min', 'Gym']);
  assert.deepEqual(await line(TUE), ['Rest is part of your plan', ''], 'a rest day');
  await app.setGame(add(MON, 3), 3);
  assert.deepEqual(await line(MON), ['About N min', 'Field'], 'nothing about what is coming');
  assert.deepEqual(await line(add(MON, 3)), ['About N min', 'Field'], 'a practice');
  // A sled is in a gym, and the sprints are on a field.
  const { d, rows, parts } = await on(app, MON), sled = app.get('EXERCISES').red.flatMap(c => c.list).find(ex => ex.id === 'r11');
  const withSled = parts.map((p, i) => i ? p : { ...p, rows: [...p.rows, { ...rows.find(r => r.color === 'red'), ex: sled }] });
  assert.equal(app.call('dayLine', d, rows, withSled).rest, 'Field and gym');
  // Any day with a length, whatever it is.
  for(const setUp of [app => app.checkIn(MON, 'easy'), app => app.checkIn(MON, 'lighter'), app => app.setGame(MON, 2), app => app.setGame(MON, 3), app => app.setGame(MON, 4, 'game'), app => app.addEvent({ start: add(MON, 2), end: add(MON, 2), prepDays: 2 })]){
    const other = await open();
    await setUp(other);
    for(let n = 0; n < 7; n++){
      const { d, rows, parts } = await on(other, add(MON, n)), l = other.call('dayLine', d, rows, parts);
      if(/^About/.test(l.strong)) assert.match(l.rest, /^(Field|Gym|Field and gym|)$/);
    }
  }
});

// ---------- the main button ----------
test('the main button starts the day, resumes it at what is left, and never offers Recovery', async () => {
  const app = await open(), { parts } = await on(app, MON);
  assert.deepEqual(await action(app, MON), { label: 'Start workout' });
  for(const [i, p] of parts.entries()){
    assert.equal(await nextPart(app, MON), p.key);
    await app.tick(MON, r => p.rows.some(x => x.slotKey === r.slotKey));
    if(!i) assert.deepEqual(await action(app, MON), { label: 'Resume workout' });
  }
  assert.equal(await action(app, MON), null);
});

test('no main button on another day, a rest day or a day off', async () => {
  const app = await open();
  assert.equal(await action(app, WED), null, 'a day to come');
  await app.checkIn(MON, 'lighter');
  assert.ok(await action(app, MON), 'a Lighter day trains');
  await reach(app, TUE);
  assert.equal(await action(app, TUE), null, 'a rest day');
  await reach(app, WED);
  await app.markOff(WED);
  assert.equal(await action(app, WED), null, 'a day off');
});

const tickPart = async (app, date, key) => { const { parts } = await on(app, date), p = parts.find(x => x.key === key); await app.tick(date, r => p.rows.some(x => x.slotKey === r.slotKey)); };
for(const [kind, name] of [['practice', 'practice'], ['game', 'game']]) test('on a ' + name + ' day the button stops at the ' + name + ', then starts the work after it', async () => {
  const app = await open(kind === 'game' ? { tier: 'advanced', seasonPhase: 'preseason', foundationStart: '2025-06-02' } : {});
  // Practices all week leave a lift no better day than one of them.
  for(const at of kind === 'game' ? [0, 1, 2, 3, 4, 5, 6] : [0]) await app.setGame(add(MON, at), 3, kind === 'game' ? 'game' : undefined);
  let date = MON;
  while(!(await on(app, date)).parts.some(p => !p.optional && !p.key.startsWith('before'))){ date = add(date, 1); await reach(app, date); }
  const after = (await on(app, date)).parts.filter(p => !p.optional && !p.key.startsWith('before'));
  assert.deepEqual(await action(app, date), { label: 'Start warm-up' });
  await tickPart(app, date, 'before');
  assert.deepEqual(await action(app, date), { wait: 'After ' + (name === 'game' ? 'the game' : 'practice') + ', not before', label: 'Start after-' + name + ' work' });
  assert.equal(await nextPart(app, date), after[0].key);
  for(const p of after) await tickPart(app, date, p.key);
  assert.equal(await action(app, date), null);
});

test('after the practice the warm-up is no longer offered, but ankles in the morning don\'t mean it is over', async () => {
  const app = await open();
  await app.setGame(MON, 3);
  const today = await on(app, MON), over = (ticked) => app.call('sessionOver', today.d, today.parts.map(p => ({ ...p, rows: p.rows.map(r => ({ ...r, checked: ticked(r) })) })));
  assert.equal(over(r => r.catKey === 'session_warm_up' || r.catKey === 'ankle_calf' || r.catKey === 'arm_care'), false);
  assert.equal(over(r => r.catKey === 'posterior_chain_prehab'), true);
  await app.tick(MON, r => r.catKey === 'posterior_chain_prehab');
  assert.equal(await action(app, MON), null);
});

test('a tournament has a stop for its later games, by the warm-up that is left', async () => {
  const app = await open();
  await app.addEvent({ start: add(MON, 5), end: add(MON, 6) });
  const date = add(MON, 5);
  await reach(app, date);
  const today = await on(app, date), list = words(drawList(app, today));
  assert.match(list, /Later gamesBefore each later game: 4–5 minutes of jogging and mobility, then two build-ups\./);
  assert.equal((list.match(/later game:/g) || []).length, 1);
  assert.deepEqual(await action(app, date), { label: 'Start warm-up' });
  const text = ids => app.call('laterGamesText', ids.map(id => ({ catKey: 'session_warm_up', ex: { id } })));
  assert.match(text(['g23', 'g28']), /then two easy runs\.$/);
  assert.match(text(['g23']), /jogging and mobility\.$/);
  assert.equal(text([]), '', 'no warm-up left: the advice is to throw and walk through only');
  await app.checkIn(date, 'easy');
  assert.doesNotMatch(words(drawList(app, await on(app, date))), /Later games|build-ups/);
  assert.equal(await action(app, date), null, 'an Easy tournament');
});

test('an Easy day starts with mobility, and says resting counts as well', async () => {
  const app = await open();
  await app.checkIn(MON, 'easy');
  const today = await on(app, MON), dock = async () => { const { d, parts } = await on(app, MON); return words(app.call('mainButtonHtml', d, parts)); };
  assert.equal(await dock(), 'Start easy workRest today');
  const said = app.call('dayLine', today.d, today.rows, today.parts);
  assert.match(said.strong, /^About \d+ min$/);
  assert.equal(said.rest, 'Field');
  assert.ok(app.call('dayLevel', today.d, { logged: true }).paras.includes('You can rest instead. It won\'t count as missed.'), 'a tap away');
  assert.doesNotMatch(drawList(app, today), /data-next/, 'neither is pushed');
  await tickPart(app, MON, 'mobility');
  assert.equal(await dock(), 'Resume easy work', 'one of them, once work has started');
  assert.match(drawList(app, await on(app, MON)), /^<ol class="stops"><li class="stop done"[^>]*data-key="mobility"/, 'mobility stays where it was');
  // Work done without it needs no warm-up any more.
  const other = await open();
  await other.checkIn(MON, 'easy');
  await tickPart(other, MON, 'ankles');
  assert.equal((await nextPart(other, MON)).includes('mobility'), false);
});

test('nothing asks an ill or hurt player for easy work', async () => {
  const away = why => ({ timeAway: { [MON]: { why, days: 5, asked: true } } });
  for(const [name, settings, answers] of [['ill', {}, { feel: 1, freshness: 5, cause: 'ill' }], ['pain', {}, { feel: 1, freshness: 5, cause: 'pain' }],
    ['was ill', away('ill'), { feel: 2, freshness: 2, soreWhere: 'all' }], ['was injured', away('injured'), { feel: 2, freshness: 2, soreWhere: 'all' }]]){
    const app = await open(settings, MON, { ['readiness:' + MON]: { logged: true, ...answers } });
    const { d, rows, parts } = await on(app, MON);
    assert.equal(app.call('kindOfDay', d), 'easy', name);
    assert.equal(app.call('mainButtonHtml', d, parts), '', name);
    assert.deepEqual({ ...app.call('dayLine', d, rows, parts) }, { strong: '', rest: 'See below when it is safe to train again.' }, name);
    assert.equal(app.call('dayLevel', d, { logged: true }).words, 'Rest first', name);
    assert.doesNotMatch(await screen(app), /id="day-all"|id="day-rest"|id="day-main"/, name);
  }
});

test('a day off stays a day off near a tournament', async () => {
  for(const off of [2, 6]){
    const app = await open(), date = add(MON, off);
    await app.addEvent({ name: 'Regionals', start: add(MON, 4), end: add(MON, 5), prepDays: 3, recoveryDays: 2 });
    await app.call('changeDay', date, { off: true });
    await reach(app, date);
    const { d, rows, parts } = await on(app, date);
    assert.deepEqual([app.call('kindOfDay', d), app.call('dayTitle', d, rows), app.call('mainButtonHtml', d, parts)], ['off', 'Day off', ''], date);
    assert.match(await screen(app), /id="day-undo"/, date);
  }
});

test('with a sore leg or when hurt, nothing on the path says to play hard or run', async () => {
  const sore = { feel: 4, freshness: 3, soreWhere: 'leg' };
  const practice = await open();
  await practice.setGame(MON, 4);
  assert.match(words(drawList(practice, await on(practice, MON))), /Your main training of the day/);
  await practice.checkIn(MON, sore);
  assert.doesNotMatch(words(drawList(practice, await on(practice, MON))), /Your main training of the day/);
  // The warm-up was done before the player said so, so its rows are still there.
  for(const [answers, settings] of [[sore, {}], [{ feel: 1, freshness: 5, cause: 'pain' }, {}], [{ feel: 1, freshness: 5, cause: 'ill' }, {}]]){
    const app = await open(settings), date = add(MON, 5);
    await app.addEvent({ start: date, end: add(MON, 6) });
    await reach(app, date);
    await tickPart(app, date, 'before');
    await app.checkIn(date, answers);
    assert.doesNotMatch(words(drawList(app, await on(app, date))), /Later games/, JSON.stringify(answers));
  }
  const text = practice.call('laterGamesText', [{ catKey: 'session_warm_up', ex: { id: 'g27' } }], true);
  assert.match(text, /jogging and mobility\.$/);
});

test('an ill player still sees which tournament it is, and no word that a pickup counts', async () => {
  const ILL = { feel: 1, freshness: 5, cause: 'ill' }, app = await open(), date = add(MON, 5);
  await app.addEvent({ name: 'Regionals', start: date, end: add(MON, 6) });
  await reach(app, date);
  await app.checkIn(date, ILL);
  assert.match(await screen(app), /Regionals/);
  const pickup = await open();
  await pickup.setGame(MON, 1);
  await pickup.checkIn(MON, ILL);
  const html = await screen(pickup);
  assert.doesNotMatch(html, /still counts/);
  // What to do when ill comes before anything about the day's work.
  assert.ok(html.indexOf('day-safety urgent') > 0 && html.indexOf('day-safety urgent') < html.indexOf('id="status-'));
});

test('a done part shows its notes again when it is open', async () => {
  const app = await open(), { d, rows, parts } = await on(app, MON), p = parts.find(x => x.rows[0].color === 'orange' || x.rows[0].color === 'red');
  await tickPart(app, MON, p.key);
  const today = await on(app, MON), notes = () => (drawList(app, today).split('data-key="' + p.key + '"')[1] || '').match(/<div class="line-notes">(.*?)<\/div>/)[1];
  const closed = notes();
  app.call('setOpenPart', app.call('partId', today.d, today.parts.find(x => x.key === p.key)));
  assert.ok(notes().length > closed.length);
});

test('an open notice isn\'t replaced by one that ranks higher', async () => {
  const app = await open(), slot = () => app.run('noticeSlotHtml(() => [noticeHtml("new", "New", ""), noticeHtml("season", "Season", "")])', 'noticeSlotHtml', 'noticeHtml');
  assert.match(slot(), /data-notice="new"/);
  app.call('setOpenNotice', 'season');
  assert.match(slot(), /data-notice="season"/);
});

test('an event\'s type can\'t put markup on the page', async () => {
  const app = await open();
  await app.addEvent({ type: '<img src=x>', start: MON, end: MON });
  assert.doesNotMatch(await screen(app), /<img/);
});

test('Easy practices, games and pickups get no button', async () => {
  for(const [level, kind] of [[3], [4, 'game'], [1]]){
    const app = await open();
    await app.setGame(MON, level, kind);
    await app.checkIn(MON, 'easy');
    assert.equal(await action(app, MON), null, kind || 'level ' + level);
  }
});

test('after an injury Today says why the accelerations come first', async () => {
  const app = await open({ timeAway: { [MON]: { why: 'injured', days: 5, asked: true } } });
  const today = await on(app, MON), part = today.parts.find(p => p.rows.some(r => r.catKey === 'acceleration'));
  assert.ok(part, 'the day has accelerations');
  assert.match(inSight(drawList(app, today)), /Tick the accelerations once they are/);
});

// The question the player asks before it ticks them is in player.test.js.
const has = ({ parts }, catKey) => parts.some(p => p.rows.some(r => r.catKey === catKey));
test('after two weeks or more away the accelerations say why they come first, all through the return', async () => {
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
      const today = await on(app, date), about = tier + ' after ' + away + ' days, ' + date;
      if(has(today, 'acceleration') && app.call('mainAction', today.d, today.parts)){
        met++;
        assert.match(inSight(drawList(app, today)), /pain-free/, about + ': it says why');
      }
      // The accelerations stay unticked, as they would if they hurt.
      await app.tick(date, r => r.catKey !== 'acceleration');
    }
    assert.ok(met > 1, tier + ' after ' + away + ' days met ' + met);
  }
});

test('after a sore arm the easy throws say why, whatever else keeps throwing easy', async () => {
  for(const [name, settings, event] of [['alone', {}], ['near a tournament', {}, true], ['on the Light goal', { goalPicks: [{ from: '2025-06-02', goal: 'light' }] }]]){
    const app = await open({ tier: 'build', ...settings, timeAway: { [MON]: { why: 'injured', days: 5, asked: true } } });
    if(event) await app.addEvent({ start: add(MON, 5), end: add(MON, 6) });
    let met = 0;
    for(let i = 0; i < 7; i++){
      const date = add(MON, i);
      await reach(app, date);
      const today = await on(app, date);
      if(!has(today, 'throwing_power') || !app.call('mainAction', today.d, today.parts)) continue;
      met++;
      assert.match(inSight(drawList(app, today)), /Tick (?:them|these) once they are done without pain/, name + ', ' + date);
    }
    assert.ok(met > 0, name + ' met no throwing');
  }
});

// ---------- the whole screen ----------
async function screen(app){
  app.run('root.querySelector = (real => sel => /^#panel-da(?:y|te)$/.test(sel) ? ((globalThis.dayPanels ||= {})[sel] ||= real(sel)) : real(sel))(root.querySelector), 0', 'root');
  await app.call('renderDay');
  return app.run('globalThis.dayPanels["#panel-" + dayPanel()].innerHTML', 'renderDay');
}
test('every control the old Today had is still there', async () => {
  const app = await open(), html = await screen(app);
  for(const control of ['data-check-in', 'data-change', 'id="day-level"', 'id="day-main"', 'data-rest']) assert.ok(html.includes(control), control);
  const sheet = app.call('changeSheetHtml', (await on(app, MON)).d, { canMarkAll: true });
  for(const control of ['id="day-all"', 'data-state="practice"', 'data-state="off"', 'data-pick="none"', 'data-pick="swap-', 'data-pick="sore-today"', 'data-pick="limits"', 'data-away-why="ill"', 'id="change-keep"', 'data-way-out']) assert.ok(sheet.includes(control), control);
  assert.ok(!html.includes('id="day-effort"'), 'effort waits until something is ticked');
  await app.tick(MON, r => r.catKey === 'warm_up');
  assert.ok((await screen(app)).includes('id="day-effort"'));
  app.openDay(WED);
  const other = await screen(app);
  assert.ok(other.includes('id="day-before"') && other.includes('id="day-after"') && other.includes('Wednesday') && !other.includes('id="day-main"'));
  assert.equal(app.run('globalThis.dayPanels["#panel-day"].innerHTML', 'renderDay'), '', 'its ids are only on the screen that is open');
  assert.ok(other.includes('data-role="load-save"') && !other.includes('data-q='), 'a check-in opens on its day');
});

test('that a check-in made the day smaller, and that limits are set, show without a tap', async () => {
  const app = await open();
  await app.setLimits(LIMITS);
  await app.checkIn(MON, 'lighter');
  const sight = inSight(await screen(app));
  assert.match(sight, /Lighter day/);
  assert.doesNotMatch(sight, /You said|No top speed/, 'the reasons are in the sheet');
  assert.match(sight, new RegExp('Injury' + app.call('limitCount') + ' limits'));
  const back = await open({ timeAway: { [MON]: { why: 'injured', days: 5, asked: true } } });
  assert.match(inSight(await screen(back)), /Easing back/);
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
  const app = await open(), said = (feel, freshness) => app.call('shortCheckIn', { feel, freshness });
  assert.equal(said(4, 4), 'Good, barely sore');
  assert.equal(said(1, 1), 'Awful, very sore');
  assert.equal(said(5, 5), 'Great, not sore');
});

// ---------- the card about the player ----------
// Its rows in order, each as { key, label, value, opens }.
const card = html => Array.from(html.matchAll(/<button type="button" class="row tap" id="status-([\w-]+)"[^>]*? (data-check-in|data-open-limits|data-change|data-why="[\w-]+") aria-haspopup="dialog">(.*?)<\/button>/g),
  ([, key, opens, inside]) => ({ key, label: words(inside.match(/<b.*?<\/b>/)[0]), value: words(inside.match(/<span class="quiet">.*?<\/span>/)[0]), opens }));
const levelIn = html => words((html.match(/<button[^>]*id="day-level".*?<\/button>/) || [''])[0]);
const rowsOf = async app => card(await screen(app));
const brief = rows => rows.map(r => [r.label, r.value].filter(Boolean).join(': '));
// Goes to the week's first day with sprints.
const speedDay = async app => { for(let i = 0; i < 7; i++) if((await on(app, add(MON, i))).d.counts.red > 0){ await reach(app, add(MON, i)); return add(MON, i); } };
const SCALE = [1, 2, 3, 4, 5];
test('the sheet asks only the questions that apply, and changing an answer drops a follow-up', async () => {
  const app = await open();
  for(const feel of SCALE) for(const freshness of SCALE) for(const soreWhere of freshness <= 3 ? ['all', 'leg', 'upper'] : [null]) for(const cause of feel === 1 || freshness === 1 ? ['neither', 'pain', 'ill'] : [null]){
    app.run('globalThis.answers = readinessState(null), 0', 'readinessState');
    const given = Object.entries({ feel, freshness, soreWhere, cause }).filter(([, v]) => v !== null), about = JSON.stringify(given);
    given.forEach(([key, value]) => {
      assert.equal(app.run('nextQuestion(globalThis.answers)', 'readinessState'), key, about);
      app.run('setAnswer(globalThis.answers, ' + JSON.stringify(key) + ', ' + JSON.stringify(String(value)) + '), 0', 'setAnswer');
    });
    const state = app.run('globalThis.answers', 'setAnswer');
    assert.equal(app.call('nextQuestion', state), null, about);
    assert.deepEqual([state.feel, state.freshness, state.soreWhere, state.cause], [feel, freshness, soreWhere, cause], about);
  }
});

const CHANGE = { key: 'change', label: 'Change today', value: 'Swap, rest', opens: 'data-change' };
test('the card has a row only for what applies, each opening its own sheet, and Change today is last', async () => {
  const app = await open(), LIMITS = { areas: { squat: 'easy' }, skipEx: [], note: '', since: MON };
  assert.deepEqual(await rowsOf(app), [{ key: 'check-in', label: 'How do you feel?', value: 'Check in', opens: 'data-check-in' }, CHANGE]);
  await app.checkIn(MON, { feel: 5, freshness: 5 });
  assert.deepEqual(brief(await rowsOf(app)), ['Check-in: Great, not sore', 'Change today: Swap, rest']);
  await app.checkIn(MON, { feel: 2, freshness: 2, soreWhere: 'upper' });
  await app.setLimits(LIMITS);
  assert.deepEqual(await rowsOf(app), [{ key: 'check-in', label: 'Check-in', value: 'Low, sore spot', opens: 'data-check-in' },
    { key: 'injury', label: 'Injury', value: '1 limit', opens: 'data-open-limits' }, CHANGE]);
  await app.setLimits({ ...LIMITS, areas: { squat: 'easy', speed: 'skip' } });
  assert.equal((await rowsOf(app)).at(-2).value, '2 limits');
  // Limits are for today on, later days too, and a check-in opens on its day.
  await reach(app, WED);
  app.openDay(MON);
  assert.deepEqual(brief(await rowsOf(app)), ['Check-in: Low, sore spot', 'Change this day: Swap, rest']);
  app.openDay(TUE);
  assert.deepEqual(brief(await rowsOf(app)), ['Check-in: None', 'Change this day: Swap, rest']);
  app.openDay(add(WED, 1));
  assert.deepEqual(brief(await rowsOf(app)), ['Injury: 2 limits', 'Change this day: Swap, rest']);
});

test('the level stands after the length, and follows the check-in and the limits', async () => {
  const app = await open(), LIMITS = { areas: { squat: 'easy', speed: 'skip' }, skipEx: ['g17'], note: '', since: MON }, why = () => words(app.call('whySheetHtml', 'level'));
  const line = async () => words((await screen(app)).match(/<div class="day-size[^"]*">.*?<\/div><\/div>/)[0]).replace(/\d+/, 'N');
  assert.equal(await line(), 'About N minFull day');
  assert.match(why(), /Nothing is taken out/);
  await app.checkIn(MON, 'lighter');
  assert.equal(await line(), 'About N minLighter day');
  await app.checkIn(MON, 'full');
  await app.setLimits(LIMITS);
  assert.equal(await line(), 'About N minWithin your limits');
  assert.match(why(), /sprinting: skip.*: easier, 1 exercise skipped\./);
  await app.checkIn(MON, 'lighter');
  assert.equal(await line(), 'About N minLighter day');
  assert.match(why(), /Your injury limits count as well/);
  // A day with nothing to do has no level.
  await app.setLimits({ areas: {}, skipEx: [], note: '', since: null });
  await reach(app, TUE);
  app.openDay(TUE);
  assert.equal(levelIn(await screen(app)), '');
});

test('the preview says what kind of day comes next, with its pillars, its length and no exercises', async () => {
  const app = await open(), DAYS = [['Speed day', 'red'], ['Strength day', 'orange'], ['Conditioning day', 'blue'], ['Throwing day', 'skill'], ['Skills day', 'skill'], ['Speed and strength', 'red', 'orange']], met = new Set();
  await app.setGame(add(MON, 5), 3);
  for(let i = 0; i < 28; i++){
    const { d, rows, parts } = await on(app, add(MON, i)), html = app.call('previewHtml', d, rows, parts, 'Tomorrow'), title = app.call('dayTitle', d, rows), about = title + ' on ' + d.dateStr;
    assert.ok(words(html).includes('Tomorrow' + title), about);
    assert.doesNotMatch(html, /<button|<input|data-role/, about + ': nothing to tap');
    const named = DAYS.find(x => x[0] === title);
    for(const r of rows) assert.ok(!html.includes(r.ex.name), about + ' names no exercise');
    assert.doesNotMatch(html, /<li/, about);
    if(named){
      met.add(title);
      const marks = html.match(/preview-marks">(.*?)<\/div>/)[1];
      assert.ok(named.slice(1).includes(marks.match(/data-pillar="(\w+)"/)[1]), about + ' starts with its own pillar');
      for(const r of rows.filter(r => r.color !== 'green')) assert.ok(marks.includes('data-pillar="' + r.color + '"'), about + ' shows ' + r.color);
      assert.equal(words(html).match(/About \d+ min/)[0], app.call('dayLine', d, rows, parts).strong, about);
    }
    if(title === 'Practice day') assert.match(words(html), /Medium intensity, plus about \d+ min in the app$/);
  }
  assert.ok(met.size >= 3, [...met].join());
});

test('the level is never "Full day" when something else took work out, or near a tournament', async () => {
  const app = await open(), { d } = await on(app, MON), level = (day, low) => { const l = app.call('dayLevel', day, { logged: false }, low); return l && l.words; };
  assert.equal(level(d, 0), 'Full day');
  assert.equal(level(d, 2), 'Slightly lighter', 'after low weeks');
  await app.addEvent({ name: 'Regionals', type: 'Tournament', start: add(MON, 2), end: add(MON, 3), prepDays: 3, recoveryDays: 1 });
  const before = (await on(app, MON)).d;
  assert.equal(app.call('kindOfDay', before), 'taper');
  assert.equal(level(before, 0), null);
  const off = await open();
  await off.checkIn(MON, 'lighter');
  await off.markOff(MON);
  assert.equal(levelIn(await screen(off)), '', 'a day off');
});

test('someone who should rest sees only the name of the day ahead, and nothing to do in it', async () => {
  for(const answers of [{ feel: 1, freshness: 5, cause: 'pain' }, { feel: 1, freshness: 5, cause: 'ill' }]){
    const app = await open({}, MON);
    await app.setGame(TUE, 3);
    await app.checkIn(MON, answers);
    const ahead = (await screen(app)).match(/<section class="panel preview".*?<\/section>/)[0];
    assert.match(words(ahead), /^Tomorrow.+Only if you are better\. Check in first\.$/, answers.cause);
    assert.doesNotMatch(ahead, /<li|min|data-pillar/);
  }
});

test('a check-in is short in its row, and pain and illness are always said', async () => {
  const app = await open(), short = r => app.call('shortCheckIn', { logged: true, ...r });
  assert.equal(short({ feel: 4, freshness: 4 }), 'Good, barely sore');
  assert.equal(short({ feel: 2, freshness: 3, soreWhere: 'leg' }), 'Low, sore spot');
  assert.equal(short({ feel: 1, freshness: 1, soreWhere: 'upper', cause: 'pain' }), 'Awful, pain');
  assert.equal(short({ feel: 1, freshness: 5, cause: 'ill' }), 'Awful, ill');
  assert.equal(short({}), 'Checked in');
  for(const feel of SCALE) for(const freshness of SCALE) for(const soreWhere of [null, 'all', 'leg']) for(const cause of [null, 'neither', 'pain', 'ill']) assert.ok(short({ feel, freshness, soreWhere, cause }).length <= 18);
});

test('saying no to the check-in takes the dot off the tab for the day, and saves nothing', async () => {
  const app = await open();
  assert.equal(app.call('wantsCheckIn'), true);
  app.call('skipCheckIn');
  assert.equal(app.call('wantsCheckIn'), false);
  assert.deepEqual(brief(await rowsOf(app)), ['How do you feel?: Check in', 'Change today: Swap, rest'], 'the row stays');
  assert.equal(app.stored('readiness:' + MON), undefined);
  await reach(app, TUE);
  assert.equal(app.call('wantsCheckIn'), true, 'the next day asks again');
});

test('changing a check-in to a good one brings back what the first took out', async () => {
  const app = await open(), ids = async () => (await on(app, MON)).rows.map(r => r.ex.id).join(' '), full = await ids();
  await app.checkIn(MON, 'lighter');
  assert.notEqual(await ids(), full);
  await app.checkIn(MON, 'full');
  assert.equal(await ids(), full);
});

test('new answers keep what another device saved in the meantime', async () => {
  const app = await open();
  const saved = app.call('withAnswers', { logged: true, feel: 5, freshness: 5, sleep: 6.5, note: 'Bus', sessionRpe: 7 }, { ...app.call('readinessState', null), feel: 2, freshness: 4 });
  assert.deepEqual([saved.feel, saved.freshness, saved.sleep, saved.note, saved.sessionRpe], [2, 4, 6.5, 'Bus', 7]);
});

test('watch numbers change no answer, and what a low check-in cut short stays written down', async () => {
  const app = await open(), DAY = await speedDay(app);
  await app.checkIn(DAY, 'spot');
  const before = app.stored('readiness:' + DAY), ids = (await on(app, DAY)).rows.map(r => r.ex.id).join(' ');
  assert.notEqual(before.speedPart, undefined);
  const opened = app.call('readinessState', before);
  // Another device added a resting heart rate while the sheet was open.
  await app.call('logCheckIn', DAY, app.call('withExtras', { ...before, restingHr: 51 }, { ...opened, sleep: 5, watchScore: 20, note: 'Tired', feel: 5 }, opened));
  const after = app.stored('readiness:' + DAY);
  assert.deepEqual(after, { ...before, restingHr: 51, sleep: 5, watchScore: 20, note: 'Tired' });
  assert.equal((await on(app, DAY)).rows.map(r => r.ex.id).join(' '), ids);
});

test('the check-in sheet saves only what was changed in it, and answers only once the last one is there', async () => {
  const app = await open(), before = { logged: true, feel: 2, freshness: 5, soreWhere: null, cause: null };
  await app.checkIn(MON, before);
  const opened = app.call('readinessState', app.stored('readiness:' + MON)), save = change => app.call('saveSheet', MON, { ...opened, ...change }, opened);
  const now = () => { const r = app.stored('readiness:' + MON); return [r.logged, r.feel, r.freshness, r.sleep, r.note, r.restingHr].join(); };
  // Another device added a heart rate while it was open.
  await app.call('logCheckIn', MON, { ...app.stored('readiness:' + MON), restingHr: 51 });
  assert.equal(await save({}), false, 'nothing was changed');
  assert.equal(await save({ note: 'Late bus' }), true);
  assert.equal(now(), 'true,2,5,,Late bus,51');
  assert.equal(await save({ feel: 4, sleep: 7 }), true);
  assert.equal(now(), 'true,4,5,7,Late bus,51');
  assert.equal(await save({ feel: 1 }), false, 'pain or illness is still to be answered');
  assert.equal(await save({ freshness: 2, sleep: 8 }), true, 'a number is saved while an answer is missing');
  assert.equal(now(), 'true,4,5,8,Late bus,51');
  // Closing the sheet saves what was typed, and never an answer.
  await app.call('saveSheet', MON, { ...opened, feel: 5, note: 'Rain' }, opened, true);
  assert.equal(now(), 'true,4,5,8,Rain,51');
  // Cleared on another device: a note alone isn't a check-in, and all the answers are.
  await app.call('clearReadiness', MON);
  assert.equal(await save({ freshness: null, note: 'Bus' }), false, 'an answer is missing');
  assert.equal(await app.call('saveSheet', MON, { ...opened, note: 'Bus' }, opened, true), false, 'closing it never brings the answers back');
  assert.equal(await save({ note: 'Bus' }), true);
  assert.equal(now(), 'true,2,5,,Bus,');
});

test('undoing a check-in brings back the day and the answers from before it, and loses no numbers', async () => {
  const app = await open(), day = async () => (await on(app, MON)).rows.map(r => r.ex.id + r.prescription).join(' '), full = await day(), answers = { feel: 1, freshness: 2, soreWhere: 'leg', cause: 'ill' };
  const take = async state => { const before = { ...app.get('readinessCache')[MON] }; await app.call('logCheckIn', MON, state); return before; };
  const first = await take({ ...answers, sleep: 6 });
  assert.notEqual(await day(), full);
  await app.call('undoCheckIn', MON, first);
  const back = app.stored('readiness:' + MON);
  assert.deepEqual([back.logged, back.feel, back.freshness, back.soreWhere, back.cause, back.sleep], [false, null, null, null, null, 6]);
  assert.equal(await day(), full);
  // A changed one goes back to the one before.
  await app.call('logCheckIn', MON, { feel: 4, freshness: 5, note: 'Fine' });
  const changed = await take({ ...answers, note: 'Fine' });
  await app.call('undoCheckIn', MON, changed);
  const again = app.stored('readiness:' + MON);
  assert.deepEqual([again.logged, again.feel, again.freshness, again.cause, again.note], [true, 4, 5, null, 'Fine']);
  assert.equal(await day(), full);
});

test('the reasons for a smaller day and a gentler practice are one tap away', async () => {
  const app = await open();
  await app.setGame(MON, 3);
  await app.checkIn(MON, { feel: 2, freshness: 2, soreWhere: 'upper' });
  const html = await screen(app), sheet = key => words(app.call('whySheetHtml', key));
  assert.match(inSight(html), /Practice today: throw and walk through only\. No hucks or pulls\. Stop throwing if your shoulder or elbow hurts\./);
  assert.doesNotMatch(inSight(html), /Staying home is fine|You said/);
  assert.match(html, /<div class="caution why-line">.*?data-why="session-0"/);
  assert.equal(levelIn(html), 'Only easy work');
  assert.ok(html.indexOf('data-why="session-0"') > html.lastIndexOf('id="status-'), 'the practice line is outside the card');
  assert.match(sheet('session-0'), /Staying home is fine too.*is full of them/);
  assert.match(sheet('level'), /No speed, jumps, lifts or conditioning.*You said: low, sore in one spot/i);
  // Someone ill is told to stay home without a tap.
  await app.checkIn(MON, { feel: 1, freshness: 5, cause: 'ill' });
  assert.match(inSight(await screen(app)), /throw and walk through only, or stay home\./);
});

test('for someone who was ill, when not to train comes before the card, which never offers easy work', async () => {
  const app = await open({ timeAway: { [MON]: { why: 'ill', days: 5, asked: true } } });
  const html = await screen(app);
  assert.ok(html.indexOf('id="hp-away-card"') >= 0 && html.indexOf('id="hp-away-card"') < html.indexOf('id="status-check-in"'), 'the advice is first');
  assert.equal(html.split('id="hp-away-card"').length, 2, 'and there once');
  assert.deepEqual(brief(await rowsOf(app)), ['How do you feel?: Check in', 'Change today: Swap, rest']);
  assert.equal(levelIn(html), 'Rest first');
});

test('a lift taken out by a tournament added later is not called speed', async () => {
  const app = await open(), lifts = (await app.call('loadWeekData', MON)).week.days.find(d => d.counts.orange && d.dateStr > MON).dateStr;
  await reach(app, lifts);
  await app.tick(lifts, r => r.catKey === 'warm_up');
  await app.addEvent({ name: 'Regionals', start: add(lifts, 2), end: add(lifts, 3), prepDays: 1, recoveryDays: 2 });
  app.openDay(lifts);
  const rows = brief(await rowsOf(app));
  assert.ok(rows.includes('Tournament soon: Less work'), rows.join('; '));
  assert.ok(!rows.some(r => /^Speed/.test(r)), rows.join('; '));
});

test('a day eased after time away says so once, whatever the check-in', async () => {
  const app = await open({ timeAway: { [MON]: { why: 'injured', days: 5, asked: true } } });
  await app.checkIn(MON, 'full');
  const sight = inSight(await screen(app));
  assert.equal((sight.match(/Lighter day|Easy day/g) || []).length, 1, sight.slice(0, 600));
});

test('a past day whose check-in is changed says that it keeps its plan', async () => {
  const app = await open();
  await app.tick(MON, r => r.catKey === 'warm_up');
  await reach(app, WED);
  await app.openWeek(MON);
  await app.checkIn(MON, 'easy');
  app.openDay(MON);
  assert.deepEqual(brief(await rowsOf(app)), ['Check-in: Awful, not sore', 'Change this day: Swap, rest']);
  assert.equal(levelIn(await screen(app)), 'Kept as planned');
  assert.match(words(app.call('whySheetHtml', 'level')), /This day is over, so it keeps the plan it had\./);
  await app.checkIn(MON, { feel: 1, freshness: 5, cause: 'pain' });
  assert.match(inSight(await screen(app)), /concussion\?.*pain-free.*Chest pain/);
});

// ---------- a day that asks for nothing, a finished one, and notices ----------
test('resting on an Easy day closes the work, changes nothing saved, and ends when the day does', async () => {
  const app = await open();
  await app.checkIn(MON, 'easy');
  const before = Array.from(app.storage.keys()).sort().join();
  app.run('metaSet("restingOn", todayStr), 0', 'renderDay');
  const html = await screen(app);
  assert.match(words(html), /Resting today.*It won't count as missed\./);
  assert.doesNotMatch(html, /data-role="part-tick"|id="day-all"|id="day-main"/);
  assert.match(html, /id="day-work"/);
  assert.match(words(html), /WednesdayStrength day.*About \d+ min/, 'and what is next');
  assert.equal(Array.from(app.storage.keys()).sort().join(), [before, 'husky__restingOn'].join().split(',').sort().join(), 'only on this device');
  // A better check-in brings the work back, and it stays back.
  await app.checkIn(MON, 'lighter');
  assert.match(await screen(app), /data-role="part-tick"/);
  await app.checkIn(MON, 'easy');
  assert.match(await screen(app), /data-role="part-tick"/);
  // So does a tick made in Plan.
  app.run('metaSet("restingOn", todayStr), 0', 'renderDay');
  await app.tick(MON, r => r.catKey === 'ankle_calf');
  assert.match(await screen(app), /data-role="part-tick"/);
});

test('a day off can be undone from Today, and a practice marked off comes back', async () => {
  const app = await open();
  await app.setGame(MON, 4, 'game');
  await app.markOff(MON);
  const html = await screen(app);
  assert.match(html, /id="day-undo"/);
  assert.match(words(html), /Day offNothing is planned/);
  await app.call('changeDay', MON, { off: false });
  assert.deepEqual([app.call('sessionOn', MON), app.call('levelSet', MON)], ['game', 4]);
  assert.doesNotMatch(await screen(app), /id="day-undo"/);
});

test('a finished day starts with its end, and what was done follows without its notes', async () => {
  const app = await open();
  await app.tick(MON, r => r.color !== 'green');
  const html = await screen(app), at = text => html.indexOf(text);
  assert.ok(at('class="day-end"') > 0 && at('class="day-end"') < at('id="day-effort"') && at('id="day-effort"') < at('data-role="part-tick"'));
  assert.doesNotMatch(html, /id="day-all"|class="flight-curve"/);
  assert.doesNotMatch(inSight(html), /Stop at any grab/);
});

// ---------- once the workout is over ----------
const later = async app => /id="day-hurts" data-open-limits="later"/.test(await screen(app));
test('once the workout is done the check-in and Change today are gone, and a way to say what hurts stays', async () => {
  const app = await open();
  assert.equal(await later(app), false, 'not before');
  assert.equal(app.call('wantsCheckIn'), true);
  await app.tick(MON, r => r.color !== 'green');
  const html = await screen(app);
  assert.deepEqual(brief(card(html)), []);
  assert.doesNotMatch(html, /data-check-in|data-change/);
  assert.ok(html.indexOf('id="day-hurts"') > html.indexOf('id="day-effort"') && html.indexOf('id="day-hurts"') < html.indexOf('class="day-after"'));
  assert.equal(app.call('wantsCheckIn'), false, 'nor is there a dot on the tab for it');
  // Something unticked again brings them back, and so does the next morning.
  const { d, rows } = await on(app, MON);
  await app.call('tickRows', d, rows, [rows.find(r => r.color !== 'green')], false);
  assert.deepEqual(brief(await rowsOf(app)), ['How do you feel?: Check in', 'Change today: Swap, rest']);
  assert.equal(app.call('wantsCheckIn'), true);
  assert.equal(await later(app), false);
});
test('a strain that shows up after the workout protects tomorrow, and takes nothing from today', async () => {
  const app = await open(), LIMITS = { areas: { squat: 'skip', speed: 'skip', jumping: 'skip' }, skipEx: [], note: '' };
  // Lifts today, and hops tomorrow.
  const today = WED, tomorrow = add(WED, 1), names = async date => (await on(app, date)).rows.map(r => r.ex.name);
  await reach(app, today);
  await app.tick(today, r => r.color !== 'green');
  const before = { done: (await on(app, today)).rows.filter(r => r.checked).map(r => r.ex.name), next: await names(tomorrow) };
  assert.equal(await later(app), true);
  await app.setLimits(LIMITS);
  const after = await on(app, today);
  assert.deepEqual(after.rows.filter(r => r.checked).map(r => r.ex.name), before.done, 'what was done stays');
  assert.equal(app.call('isDayOver', after.d, after.rows), true, 'and nothing new is asked for today');
  assert.notDeepEqual(await names(tomorrow), before.next, 'tomorrow works around it');
  assert.deepEqual(brief(await rowsOf(app)), ['Injury: 3 limits'], 'which shows');
  assert.equal(await later(app), true, 'and more can still be said');
});
test('a workout with something skipped is over too, but not one that was stopped or never begun', async () => {
  const app = await open(), { d, rows } = await on(app, MON), work = rows.filter(r => r.color !== 'green'), skipped = work.at(-1), over = async () => { const x = await on(app, MON); return app.call('isDayOver', x.d, x.rows); };
  app.call('skipToday', work);
  assert.equal(await over(), false, 'all of it skipped, so the day may still change');
  app.call('skipToday', work, false);
  app.call('skipToday', [skipped]);
  await app.tick(MON, r => r.color !== 'green' && r.slotKey !== skipped.slotKey);
  assert.equal(await over(), true);
  app.call('stopForToday');
  assert.equal(await over(), false);
  assert.match(await screen(app), /id="day-carry-on"/);
  assert.equal(app.call('isDayOver', { ...d, dateStr: TUE }, rows.map(r => ({ ...r, checked: true }))), false, 'only today');
});
test('on a practice day they stay until the work after the practice is done', async () => {
  const app = await open();
  await app.setGame(MON, 3, 'practice');
  const { d, parts } = await on(app, MON), after = parts.filter(p => p.key === 'after' || (!p.optional && !app.call('isBeforeSession', p) && p.rows[0].color !== 'skill')), slots = after.flatMap(p => p.rows.map(r => r.slotKey));
  assert.ok(d.session && slots.length);
  await app.tick(MON, r => app.call('isBeforeSession', parts.find(p => p.rows.some(x => x.slotKey === r.slotKey))));
  assert.deepEqual(brief(await rowsOf(app)), ['How do you feel?: Check in', 'Change today: Swap, rest'], 'the practice may still be called off');
  await app.tick(MON, r => slots.includes(r.slotKey));
  assert.deepEqual(brief(await rowsOf(app)), []);
  assert.equal(await later(app), true);
});

test('work ticked before a practice was added doesn\'t mean that the practice is over', async () => {
  const app = await open();
  await reach(app, WED);
  await app.tick(WED, r => r.color !== 'green');
  assert.deepEqual(brief(await rowsOf(app)), []);
  await app.setGame(WED, 3, 'practice');
  assert.ok((await rowsOf(app)).some(r => r.key === 'change'), 'it may still be called off');
});
test('logging the session effort says that a practice, a game or a pickup is over', async () => {
  for(const [level, kind] of [[1, 'practice'], [3, 'practice'], [5, 'game']]){
    const app = await open(), over = async () => { const x = await on(app, MON); return app.call('isDayOver', x.d, x.rows); };
    await app.setGame(MON, level, kind);
    await app.tick(MON, r => r.color !== 'green');
    await app.checkIn(MON, { sessionRpe: 7 });
    assert.equal(await over(), true, level + kind);
    const { d, rows, parts } = await on(app, MON), after = parts.find(p => !p.optional && !app.call('isBeforeSession', p) && p.rows[0].color !== 'skill');
    if(!d.session || !after) continue;
    await app.call('tickRows', d, rows, after.rows.map(r => rows.find(x => x.slotKey === r.slotKey)), false);
    assert.equal(await over(), false, level + kind + ': not with its work still to do');
  }
});

test('a day says in words what its name and its path do not show', async () => {
  const kept = new Set();
  for(const c of [{}, { tier: 'advanced', seasonPhase: 'preseason', foundationStart: '2025-06-02', practices: true }, { pickup: true }, { lacks: true }, { event: true }, { main: true, tier: 'advanced' }, { deload: true }]){
    const { practices, pickup, lacks, event, main, deload, ...settings } = c, app = await open(settings);
    for(let i = 0; i < 7; i++){ if(practices) await app.setGame(add(MON, i), 3); if(pickup) await app.setGame(add(MON, i), 1); if(lacks) await app.call('changeDay', add(MON, i), { noField: true }); }
    if(lacks) for(let i = 0; i < 7; i++) await app.call('setGear', add(MON, i), 'none');
    if(event || main) await app.addEvent({ name: 'Regionals', start: add(MON, main ? 9 : 4), end: add(MON, main ? 10 : 5), prepDays: 3, recoveryDays: 1, ...(main ? { main: true, taperDays: 10 } : {}) });
    const w = await app.openWeek(MON);
    for(const day of w.days){
      const d = deload ? { ...day, deload: true } : day;
      for(const text of app.call('dayKeptNote', d).split(/(?<=[.:]) (?=[A-Z])/)) kept.add(text);
    }
  }
  for(const note of [/^A short lift is added/, /pickup is not the whole workout/, /^No field/, /^No gym/, /days? to Regionals: about half/, /^Lighter week/, /^Nothing extra/]) assert.ok(Array.from(kept).some(t => note.test(t)), 'the cases never met ' + note);
});

test('one notice at a time, and every safety card outside it', async () => {
  const app = await open({ seasonsSince: undefined }), slot = list => app.run('noticeSlotHtml(() => ' + JSON.stringify(list) + ')', 'noticeSlotHtml');
  assert.match(slot(['', 'a', 'b']), />a<\/div>$/);
  assert.match(slot(['', '']), /id="day-notice"><\/div>$/, 'nothing to say');
  app.set('settings.timeAway', { [MON]: { why: 'injured', days: 5, asked: true } });
  await app.setLimits(LIMITS);
  app.run('newVersionReady(() => {}), 0', 'newVersionReady');
  const html = await screen(app), notice = html.slice(html.indexOf('id="day-notice"'));
  assert.equal((html.match(/data-notice="/g) || []).length, 1);
  assert.match(notice, /^id="day-notice"><div class="notice" data-notice="new-version"/, 'before the season question');
  assert.equal(app.call('seasonCardWaiting'), false, 'the question behind it was asked for, so a reconnect doesn\'t redraw');
  assert.match(html, /Easing back/);
  assert.ok(html.indexOf('id="status-injury"') > 0 && html.indexOf('id="status-injury"') < html.indexOf('id="day-notice"'));
  assert.ok(html.indexOf('Easing back') < html.indexOf('id="day-notice"'));
});
