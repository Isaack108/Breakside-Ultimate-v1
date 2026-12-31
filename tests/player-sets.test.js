'use strict';
// Set by set in the player: which work has sets, what a tap on *Set done* saves, the rest between sets, and the weight
// afterwards. What it looks like is checked by `npm run check:screens`, and double taps by `check:motion`.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-03-02', add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const WED = add(MON, 2);
const HURT = { timeAway: { [MON]: { why: 'injured', days: 5, asked: true } } };
const open = async (settings2 = {}, now = MON, more = {}) => {
  const app = await openApp({ now: now + 'T09:00', seed: { settings2 }, ...more });
  app.run('root.querySelector = (real => sel => /open/.test(sel) ? null : real(sel))(root.querySelector), 0', 'root');
  return app;
};
// The app opened on Monday and still open on Wednesday, a lifting day.
const openWed = async more => { const app = await open({}, MON, more); app.setClock(WED + 'T09:00'); await app.noticeNewDay(); return app; };
const inPlayer = (app, code) => app.call('(todayNow, async () => { const n = await todayNow(), p = pageNow(n); ' + code + ' })');
const today = app => inPlayer(app, 'return { ...n, left: pagesLeft(n.d, n.parts) };');
const at = app => inPlayer(app, 'return p && (p.key || p);');
const view = app => inPlayer(app, 'return viewOf(n.d, p);');
const sets = app => inPlayer(app, 'return setsOf(n.d, p);');
const isOpen = app => app.call('activePanel') === 'player';
const jump = (app, key) => inPlayer(app, 'goTo(n, n.pages.find(x => x.key === ' + JSON.stringify(key) + ')); await renderPlayer();');
const start = async (app, key) => { app.call('startPlayer'); await app.call('renderPlayer'); if(key) await jump(app, key); };
// One tap on the main button, on *All sets done* or *Finish at N*, and on *Skip rest*.
const setDone = app => inPlayer(app, 'settlesAt = 0; await finishPage(n, p);');
const allDone = app => inPlayer(app, 'settlesAt = 0; await finishPage(n, p, true);');
const skipRest = async app => { app.call('stopRest'); await app.call('renderPlayer'); };
const undo = app => app.call('undoDone');
const hurts = (app, answer) => inPlayer(app, 'sheet = { now: n, page: p, settlesAt: 0 }; await playerSheetTaps({ target: { closest: s => s === "[data-hurt]" ? { dataset: { hurt: "' + answer + '" } } : null } });');
const words = s => s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const pageText = async app => words(await inPlayer(app, 'return playerPageHtml(n, p) + playerDockHtml(n, p, !!undo);'));
const isTicked = async (app, page) => (await today(app)).rows.filter(r => page.rows.some(x => x.slotKey === r.slotKey)).every(r => r.checked);
const lifts = async app => (await today(app)).pages.filter(p => p.rows[0].color === 'orange');
const clock = (app, date, seconds) => app.setClock(date + 'T' + new Date(Date.UTC(2026, 0, 1, 9, 0, seconds)).toISOString().slice(11, 19));
const paint = async app => { app.call('paintRest'); await new Promise(done => setImmediate(done)); await app.call('renderPlayer'); };
// How often the phone has buzzed.
const listen = app => app.run('globalThis.buzzes = 0, navigator.vibrate = () => { buzzes++; return true; }, 0', 'startRest');
const heard = app => app.run('buzzes', 'startRest');
const logged = app => (app.get('overloadLog')[WED] || {});
// A lift's sets, up to and with the last one.
const finishLift = async app => { const { most, done } = await sets(app); for(let i = done; i < most; i++){ await setDone(app); if(i < most - 1) await skipRest(app); } };

// ---------- which work has sets ----------
test('what a dose says about its sets', async () => {
  const app = await open(), read = (vol, color, catKey = '') => { const s = app.call('setsIn', { color, catKey }, vol); return s && [s.least, s.most, s.amount].join('|'); };
  assert.equal(read('6x10m, 90-120s rest', 'red'), '6|6|10 m');
  assert.equal(read('4-6x, 3-5min rest', 'red'), '4|6|');
  assert.equal(read('4x(3 squat @85% + 3 jumps)', 'orange'), '4|4|3 squat @85% + 3 jumps');
  assert.equal(read('2x8', 'orange'), '2|2|8 reps');
  assert.equal(read('2x3-5 slow', 'prevention', 'posterior_chain_prehab'), '2|2|3–5 slow');
  // In reps, with a walk back for a rest, or another kind of work.
  for(const [vol, color] of [['6-8 reps', 'red'], ['3x30-40m, walk-back rest', 'red'], ['3x8/side', 'green'], ['4x4 min, 2 min rest', 'blue'], ['2x12/side', 'prevention'], ['', 'red'], [undefined, 'orange']]) assert.equal(read(vol, color), null, String(vol));
});

const CASES = [{}, { checkIn: 'lighter' }, { checkIn: 'spot' }, { games: [[1, 3], [5, 4, 'game']] }, { settings: { equipment: { has: 'none', since: '2025-06-02', gone: '2025-06-02' } } }, { settings: HURT }];
for(const tier of ['foundation', 'build', 'advanced']) test('every lift, sprint, jump, Nordic and Copenhagen has as many sets as its dose says, and nothing else has any: ' + tier, async () => {
  const seen = { sets: 0, none: 0 };
  for(const [i, c] of CASES.entries()){
    const app = await open({ tier, seasonPhase: ['offseason', 'preseason', 'inseason'][i % 3], ...c.settings });
    for(const [day, level, kind] of c.games || []) await app.setGame(add(MON, day), level, kind);
    for(let day = 0; day < 7; day++){
      app.setClock(add(MON, day) + 'T09:00'); await app.noticeNewDay();
      if(c.checkIn) await app.checkIn(add(MON, day), c.checkIn);
      const { d, pages } = await today(app);
      for(const p of pages) for(const r of p.rows){
        const vol = app.call('rowFacts', d, r).shownVol, s = app.call('setsNow', d, r, vol), about = [tier, JSON.stringify(c), day, r.ex.name, vol].join(', ');
        const inSets = /^\d+(-\d+)?x/.test(vol) && !/walk-back/.test(vol) && (r.color === 'orange' || r.color === 'red' || r.catKey === 'posterior_chain_prehab');
        assert.equal(!!s, inSets, about);
        if(!s){ seen.none++; continue; }
        seen.sets++;
        assert.ok(!p.group, about + ': it has a page of its own');
        assert.equal(s.least + (s.most > s.least ? '-' + s.most : ''), vol.split('x')[0], about);
        const html = app.call('setsHtml', s);
        assert.equal((html.match(/class="set-mark[ "]/g) || []).length, s.most === 1 ? 0 : s.most, about);
      }
    }
  }
  assert.ok(seen.sets && seen.none, JSON.stringify(seen));
});

// ---------- set by set ----------
test('Set done counts a set and rests, and only the last one ticks', async () => {
  const app = await openWed(), [lift, next] = await lifts(app);
  await start(app, lift.key);
  assert.match(await pageText(app), /Set 1 of 2 .*How to Swap Set done/);
  await setDone(app);
  assert.equal(await view(app), 'rest');
  assert.equal(await isTicked(app, lift), false);
  assert.match(await pageText(app), /1:30 Next: set 2 of 2 8 reps.*\+30 s How to Skip rest Undo set 1 Something hurts\?/);
  assert.match(words(await inPlayer(app, 'return playerSheetHtml("list", n, p);')), /You are here, 1 of 2 sets done/);
  await skipRest(app);
  assert.match(await pageText(app), /Set 2 of 2/);
  await setDone(app);
  assert.equal(await isTicked(app, lift), true);
  assert.equal(await view(app), 'log', 'it asks what was lifted');
  assert.equal(app.get('restTimer'), null, 'nothing rests after the last set');
  await app.call('finishLog', false);
  assert.equal(await at(app), next.key);
  assert.deepEqual(logged(app), {}, 'Skip saves none');
  assert.equal(app.stored('_setsToday'), null, 'the tick says it from here on');
});
test('a second tap within half a second does nothing', async () => {
  const app = await openWed(), [lift] = await lifts(app);
  await start(app, lift.key);
  await setDone(app);
  await inPlayer(app, 'await finishPage(n, p);');
  assert.equal((await sets(app)).done, 1);
  await skipRest(app);
  await inPlayer(app, 'await finishPage(n, p);');
  assert.equal((await sets(app)).done, 1, 'nor when the rest has just ended');
});
test('Undo takes back one set, or the last one with its tick', async () => {
  const app = await openWed(), [lift] = await lifts(app);
  await start(app, lift.key);
  await setDone(app);
  await undo(app);
  assert.equal((await sets(app)).done, 0);
  assert.equal(await view(app), 'work', 'and its rest');
  assert.equal(app.get('restTimer'), null);
  await finishLift(app);
  await undo(app);
  assert.equal(await isTicked(app, lift), false);
  assert.deepEqual([await at(app), await view(app), (await sets(app)).done], [lift.key, 'work', 1]);
  // From the next page as well.
  await setDone(app);
  await app.call('finishLog', false);
  assert.notEqual(await at(app), lift.key);
  await undo(app);
  assert.deepEqual([await at(app), await isTicked(app, lift), (await sets(app)).done], [lift.key, false, 1]);
});
test('All sets done finishes a lift from its first set', async () => {
  const app = await openWed(), [lift] = await lifts(app);
  await start(app, lift.key);
  await allDone(app);
  assert.equal(await isTicked(app, lift), true);
  await undo(app);
  assert.equal((await sets(app)).done, 0, 'and Undo goes back to none');
});
test('the first set settles the day, as a tick does', async () => {
  const app = await openWed(), [lift] = await lifts(app);
  await start(app, lift.key);
  const before = await today(app);
  assert.equal(app.stored('plan:' + WED), undefined);
  await setDone(app);
  assert.equal(app.stored('plan:' + WED).why, 'started');
  // A game added tomorrow would have changed today's plan.
  await app.setGame(add(WED, 1), 4, 'game');
  assert.deepEqual((await today(app)).rows.map(r => r.slotKey + r.ex.id), before.rows.map(r => r.slotKey + r.ex.id));
});

// ---------- the counts ----------
test('sets are kept through a reload, for one exercise in its place, and until midnight', async () => {
  const storage = new Map(), app = await openWed({ storage }), [lift] = await lifts(app);
  await start(app, lift.key);
  await setDone(app);
  const again = await openApp({ now: WED + 'T09:01', storage }), count = async (a, change = {}) => { const { d, rows } = await today(a), r = { ...rows.find(x => x.slotKey === lift.rows[0].slotKey), ...change }; return a.call('setsNow', d, r, '2x8').done; };
  assert.equal(await count(again), 1);
  assert.equal(await count(again, { ex: { ...lift.rows[0].ex, id: 'o4' } }), 0, 'a swap starts at set 1');
  const { d, parts, rows } = await today(again);
  assert.match(again.call('mainAction', d, parts).label, /^Resume workout$/);
  assert.match(words(again.call('partsListHtml', d, rows, parts)), /1 of 2 sets done/);
  // It is only on this device.
  assert.deepEqual(Array.from(storage.keys()).filter(k => /setsToday|rest$/.test(k)).sort(), ['husky__rest', 'husky__setsToday']);
  again.setClock(add(WED, 1) + 'T09:00'); await again.noticeNewDay();
  assert.equal(again.call('countOf', lift.rows[0]), 0);
});
test('unticking a finished lift starts it again', async () => {
  const app = await openWed(), [lift] = await lifts(app);
  await start(app, lift.key);
  await finishLift(app);
  await app.call('finishLog', false);
  await app.untick(WED, r => r.slotKey === lift.rows[0].slotKey);
  await jump(app, lift.key);
  assert.equal((await sets(app)).done, 0);
});
test('fewer sets than are done ask for no more', async () => {
  const app = await openWed(), [lift] = await lifts(app);
  await start(app, lift.key);
  app.call('saveCount', lift.rows[0], 5);
  await app.call('renderPlayer');
  const { most, done } = await sets(app);
  assert.equal(done, most);
  assert.match(await pageText(app), /2 × 8|2×8/);
  assert.match(words(await inPlayer(app, 'return playerDockHtml(n, p, false);')), /^ ?Finish exercise/);
  await setDone(app);
  assert.equal(await isTicked(app, lift), true);
});

test('Resume goes on with the exercise that was begun last', async () => {
  const app = await openWed(), [first, second] = await lifts(app);
  await start(app, first.key);
  await setDone(app);
  await jump(app, second.key);
  await setDone(app);
  const { d, parts } = await today(app);
  assert.equal(app.call('mainAction', d, parts).label, 'Resume workout', 'although the warm-up is not ticked');
  await start(app);
  assert.equal(await at(app), second.key);
  await jump(app, first.key);
  await skipRest(app);
  await undo(app);
  await jump(app, second.key);
  await finishLift(app);
  await app.call('finishLog', false);
  const after = await today(app);
  assert.equal(app.call('mainAction', after.d, after.parts).label, 'Resume workout');
});
test('a reload during a lift after practice stays with the lift', async () => {
  const app = await openWed();
  await app.setGame(WED, 3);
  const page = (await today(app)).pages.find(p => p.rows[0].catKey === 'posterior_chain_prehab');
  await start(app);
  while(await at(app) !== 'session') await setDone(app);
  await setDone(app);
  app.call('saveCount', page.rows[0], 1);
  app.call('setPlayerAt', null);   // as a reload leaves it
  assert.equal(await at(app), page.key);
  const { d, parts } = await today(app);
  assert.doesNotMatch(app.call('mainAction', d, parts).label, /^Start/);
});
test('Undo says and does the same thing', async () => {
  const app = await openWed(), [first, second] = await lifts(app);
  await start(app, second.key);
  await setDone(app);
  await skipRest(app);
  await jump(app, first.key);
  await allDone(app);
  typeWeight(app, first.rows[0], 25);
  await app.call('finishLog', true);
  assert.equal(await at(app), second.key);
  assert.match(await inPlayer(app, 'return playerDockHtml(n, p, !!undo);'), new RegExp('Undo ' + first.name));
  await undo(app);
  assert.deepEqual([await at(app), await isTicked(app, first), logged(app)], [first.key, false, {}]);
  await jump(app, second.key);
  assert.match(await pageText(app), /Undo set 1/);
  await undo(app);
  assert.equal((await sets(app)).done, 0);
});
test('Undo after the lift was unticked elsewhere does nothing', async () => {
  const app = await openWed(), [lift] = await lifts(app), slot = JSON.stringify(lift.rows[0].slotKey);
  await inPlayer(app, `await takeBack({ date: n.d.dateStr, slots: [${slot}], skips: [], count: 1 });`);
  assert.equal(await isTicked(app, lift), false);
});

// ---------- a range ----------
test('a range that is skipped or ticked asks for no more sets, and doesn\'t say how many were done', async () => {
  const app = await open({ tier: 'advanced', foundationStart: '2025-01-06' }), page = (await today(app)).pages.find(p => p.rows[0].color === 'red');
  const buttons = change => inPlayer(app, `const page = { ...n.pages.find(x => x.key === ${JSON.stringify(page.key)}) }; page.rows = [{ ...page.rows[0], ex: { ...findExercise('r1') } }]; saveCount(page.rows[0], 4); ${change} return playerDockHtml(n, page, false) + '|' + playerPageHtml(n, page);`);
  app.run('globalThis.findExercise = findExercise, 0', 'findExercise');
  assert.match(await buttons(''), /id="player-done">Finish exercise.*id="player-one-more">Set 5 done/s);
  assert.doesNotMatch(await buttons('skipToday(page.rows);'), /Finish exercise|Set (?:5 )?done/);
  assert.doesNotMatch(await buttons('page.rows[0].checked = true;'), /Finish exercise|Set (?:5 )?done|6 of 6/);
});
test('from its low end a range can stop, and neither button pushes the player on', async () => {
  const app = await openWed(), text = done => { const s = { least: 4, most: 6, amount: '', done }; return [words(app.call('setsHtml', s)).trim(), app.call('isEnough', s)]; };
  assert.deepEqual([0, 3, 4, 5, 6].map(text), [['Set 1 of 4 to 6', false], ['Set 4 of 4 to 6', false], ['Set 5 of 6, only if you are still fresh', true], ['Set 6 of 6, only if you are still fresh', true], ['', false]]);
  assert.equal((app.call('marksHtml', { least: 4, most: 6, done: 4 }).match(/extra/g) || []).length, 2);
});

// ---------- work that has to be pain-free ----------
test('pain-free work still asks before it ticks, and the set counts whatever the answer is', async () => {
  const app = await open(HURT), page = (await today(app)).pages.find(p => p.rows.some(r => r.catKey === 'acceleration'));
  await start(app, page.key);
  await finishLift(app);
  const { most, done } = await sets(app);
  assert.equal(done, most, 'the last set is done');
  assert.equal(await isTicked(app, page), false, 'and nothing is ticked before the answer');
  assert.ok(app.run('sheet && sheet.kind', 'openPlayerSheet') === 'pain');
  // Closed without an answer: the button asks again.
  app.run('sheet = null, 0', 'openPlayerSheet');
  assert.match(words(await inPlayer(app, 'return playerDockHtml(n, p, false);')), /Finish exercise/);
  await setDone(app);
  assert.equal(await isTicked(app, page), false);
  await hurts(app, 'no');
  assert.equal(await isTicked(app, page), true);
});

// ---------- the rest ----------
test('a rest is as long as the dose says, and longest of the injury prevention after Nordics, then Copenhagens', async () => {
  const app = await open(), secs = (id, color) => app.call('restSecondsFor', app.call('findExercise', id), color);
  assert.deepEqual([secs('g1', 'prevention'), secs('g2', 'prevention')], [90, 60]);
  assert.equal(secs('r1', 'red'), 240, 'the middle of 3 to 5 minutes');
  assert.equal(secs('r16', 'red'), 105);
  assert.equal(secs('r2', 'red'), 240);
  assert.equal(secs('o1', 'orange'), 180);
  assert.equal(secs('o23', 'orange'), 90);
});
test('the rest goes by the clock, ends by itself and brings the next set', async () => {
  const app = await openWed(), [lift] = await lifts(app);
  clock(app, WED, 0);
  await start(app, lift.key);
  await setDone(app);
  clock(app, WED, 60);
  assert.match(words(app.call('restDiscHtml')), /0:30/);
  app.call('addRest');
  assert.match(words(app.call('restDiscHtml')), /1:00/);
  clock(app, WED, 119); await paint(app);
  assert.equal(await view(app), 'rest');
  clock(app, WED, 120); await paint(app);
  assert.equal(await view(app), 'go');
  assert.equal(app.get('restTimer'), null, 'no bar is left over it');
  assert.match(await pageText(app), /Go Set 2 of 2 8 reps.*Set done/);
  // It says so until the next set is done, or the last one is undone, however late the player looks.
  clock(app, WED, 900); await paint(app);
  assert.equal(await view(app), 'go');
  await undo(app);
  assert.equal(await view(app), 'work');
});
test('a rest carries on after a reload, and one that has ended is gone', async () => {
  const storage = new Map(), app = await openWed({ storage }), [lift] = await lifts(app);
  clock(app, WED, 0);
  await start(app, lift.key);
  await setDone(app);
  const again = await openApp({ now: WED + 'T09:00:30', storage });
  assert.match(words(again.call('restDiscHtml')), /1:00/);
  assert.equal(again.call('isRestBetween', again.call('restKey', lift.rows[0])), true);
  const late = await openApp({ now: WED + 'T09:05', storage });
  assert.equal(late.get('restTimer'), null);
});
test('a rest stops when its exercise is no longer asked for', async () => {
  const ways = {
    'ticked on Today': (app, r) => app.tick(WED, x => x.slotKey === r.slotKey),
    'taken out by a limit': (app, r) => app.setLimits({ areas: {}, skipEx: [r.ex.id] }),
    'an Easy day': app => app.checkIn(WED, 'easy'),
    'skipped': (app, r) => app.call('skipToday', [r]),
    'stopped for today': app => app.call('stopForToday'),
    'midnight': async app => { app.setClock(add(WED, 1) + 'T00:00:30'); await app.noticeNewDay(); }
  };
  for(const [name, change] of Object.entries(ways)){
    const app = await openWed(), [lift] = await lifts(app);
    app.setClock(name === 'midnight' ? WED + 'T23:59:30' : WED + 'T09:00');
    await start(app, lift.key);
    await setDone(app);
    await app.call('checkRest');
    assert.ok(app.get('restTimer'), name + ': it goes on until then');
    await change(app, lift.rows[0]);
    await app.call('checkRest');
    assert.equal(app.get('restTimer'), null, name);
  }
  // One started by hand, for a drill or on Today, isn't the player's to stop.
  const app = await openWed();
  app.call('startRest', 60, 'Goblet Squat');
  await app.tick(WED);
  await app.call('checkRest');
  assert.ok(app.get('restTimer'));
});
test('a limit that takes out the last set ends its rest, and nothing says Go', async () => {
  const app = await openWed(), [lift] = await lifts(app);
  await start(app, lift.key);
  await setDone(app);
  app.call('saveCount', lift.rows[0], 2);   // as if two were asked for, and all are done
  assert.equal(await view(app), 'work');
  await app.call('checkRest');
  assert.equal(app.get('restTimer'), null);
  assert.doesNotMatch(await pageText(app), /\bGo\b|set 3/);
});
test('a rest that was skipped never says Go, even after an earlier one ran out', async () => {
  const app = await openWed(), [lift] = await lifts(app);
  clock(app, WED, 0);
  await start(app, lift.key);
  await setDone(app);
  clock(app, WED, 90); await paint(app);
  assert.equal(await view(app), 'go');
  await undo(app);
  await setDone(app);
  await skipRest(app);
  assert.equal(await view(app), 'work');
});
test('a rest never ends with a beep for work that has gone, even before anything is drawn again', async () => {
  for(const [name, change, beeps] of [['nothing changed', () => {}, 1], ['pain', app => app.call('logCheckIn', WED, { ...app.get('DEFAULT_READINESS'), feel: 1, freshness: 3, soreWhere: 'leg', cause: 'pain' }), 0], ['skipped', (app, r) => app.call('skipToday', [r]), 0]]){
    const app = await openWed(), [lift] = await lifts(app);
    clock(app, WED, 0);
    await start(app, lift.key);
    await setDone(app);
    await change(app, lift.rows[0]);
    listen(app);
    clock(app, WED, 90);
    app.call('paintRest'); await new Promise(done => setImmediate(done));
    assert.equal(heard(app), beeps, name);
    assert.equal(app.get('restTimer'), null, name);
  }
});
test('a rest ends quietly while the player says what hurts', async () => {
  const app = await openWed(), [lift] = await lifts(app);
  clock(app, WED, 0);
  await start(app, lift.key);
  await setDone(app);
  app.run('sheet = { kind: "hurts" }, 0', 'openPlayerSheet');
  assert.equal(app.run('player.quiet()', 'endRest'), true);
  app.run('sheet = null, 0', 'openPlayerSheet');
  assert.equal(app.run('player.quiet()', 'endRest'), false);
});
test('Today and Plan end a rest for work that has gone when they are drawn', async () => {
  for(const draw of ['renderDay', 'renderDays']){
    const app = await openWed(), [lift] = await lifts(app);
    await start(app, lift.key);
    await setDone(app);
    app.call('setDayViewDate', WED);
    await app.tick(WED, r => r.slotKey === lift.rows[0].slotKey);
    await app.run(draw + '().then(() => 0, () => 0), 0', draw); await new Promise(done => setTimeout(done, 50));
    assert.equal(app.get('restTimer'), null, draw);
  }
});
test('skipping what hurts ends its rest', async () => {
  const app = await openWed(), [lift] = await lifts(app);
  await start(app, lift.key);
  await setDone(app);
  await inPlayer(app, 'await skipRow(n, p, p.rows[0]);');
  assert.equal(app.get('restTimer'), null);
  assert.equal(await isTicked(app, lift), false);
});
test('another page can be looked at during a rest, and the rest is there on the way back', async () => {
  const app = await openWed(), [lift, other] = await lifts(app);
  await start(app, lift.key);
  await setDone(app);
  await jump(app, other.key);
  assert.equal(await view(app), 'work');
  assert.ok(app.get('restTimer'), 'the bar has it');
  await jump(app, lift.key);
  assert.equal(await view(app), 'rest');
});

// ---------- its sound ----------
// A sound file, Web Audio and Safari's switch between them, which only write down what they are asked. `refuses` is a
// phone that lets nothing sound.
const fakeSound = (app, refuses = false) => app.run(`globalThis.did = []; globalThis.refuses = ${refuses}; globalThis.URL = { createObjectURL: () => 'blob:beep' }; globalThis.Blob = class {};
  document.visibilityState = 'visible';
  globalThis.setTimeout = (act, ms) => { if(ms < 100) Promise.resolve().then(act); return 0; };
  let kind = 'auto'; navigator.audioSession = { get type(){ return kind; }, set type(v){ did.push(v); kind = v; } };
  // Its time goes on with every look at it. \`stuck\` is a phone that says it plays, and doesn't.
  globalThis.stuck = false;
  globalThis.Audio = class { constructor(){ this.paused = true; this.off = false; this.at = 0; } get currentTime(){ if(!this.paused && !stuck) this.at += 0.05; return this.at; } set currentTime(v){ this.at = v; } removeAttribute(){ did.push('empty'); } load(){} get muted(){ return this.off; } set muted(v){ if(v !== this.off) did.push(v ? 'off' : 'on'); this.off = v; }
    play(){ did.push(this.off ? 'unlock' : 'file'); if(refuses && !(this.off && refuses !== 'all')) return Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' })); this.paused = false; return Promise.resolve(); } pause(){ this.paused = true; } };
  const node = { connect(){}, start(){ did.push('beep'); }, stop(){}, frequency: {}, gain: { setValueAtTime(){}, exponentialRampToValueAtTime(){} } };
  window.AudioContext = class { constructor(){ did.push('context'); this.state = 'running'; this.currentTime = 0; } resume(){ this.state = 'running'; return Promise.resolve(); } suspend(){ this.state = 'suspended'; } close(){ did.push('close'); } createOscillator(){ return node; } createGain(){ return node; } }; 0`, 'playSound');
const didSo = app => Array.from(app.run('did.splice(0)', 'playSound')), aTurn = () => new Promise(done => setImmediate(done));
const withSound = async (choice, { way, refuses } = {}) => {
  const app = await open();
  fakeSound(app, refuses);
  if(choice) app.call('metaSet', 'restSound', choice);
  if(way) app.call('setWay', way);
  return app;
};
// What the phone is asked when a rest starts, and when it ends.
const restOn = async app => {
  didSo(app);
  app.call('startRest', 60, 'Goblet Squat');
  await aTurn();
  const start = didSo(app);
  await app.call('playSound');
  return { start, end: didSo(app) };
};
const BEEPED = ['beep', 'beep', 'beep'], UNLOCKED = ['off', 'unlock'];
// The same with the clock at two seconds before the end, when the file starts running.
const rolled = async app => { app.run('restTimer.endAt = Date.now() + 2000; paintRest(); 0', 'startRest'); await aTurn(); };
test('unless the player chooses otherwise, a rest ends with the sound file that also plays on silent', async () => {
  // Names from earlier tries count for nothing, so everyone starts with what was heard.
  for(const choice of [null, 'mixed', 'loud', 'silent']) assert.deepEqual(await restOn(await withSound(choice)), { start: UNLOCKED, end: ['on', 'file'] }, choice + '');
});
test('the tap that starts a rest unlocks the file, and turns no sound on', async () => {
  for(const [choice, way] of [['always'], ['always', 1], ['over']]){
    const app = await withSound(choice, { way }), { start } = await restOn(app);
    assert.ok(start.includes('unlock') && !start.includes('on') && !start.includes('file'), choice + ': ' + start);
    assert.equal(app.run('unlocked', 'playSound'), true);
  }
});
test('the file runs muted before the end, and its sound comes on at most 0.2 seconds before the beep', async () => {
  const app = await withSound();
  app.call('startRest', 60, 'Goblet Squat');
  await aTurn(); didSo(app);
  await rolled(app);
  assert.deepEqual(didSo(app), ['unlock'], 'muted, so the music goes on');
  const played = app.call('playSound');
  assert.equal(await played, true);
  assert.deepEqual(didSo(app), ['on'], 'the running file, and not a new start');
  const before = app.run('LEAD + BEEPS[0][0] - clip.at', 'playSound');
  assert.ok(before > 0 && before <= 0.2, before + ' s without music before the beep');
});
test('once it has played, the phone gets its sound back whole, and the next tap makes it ready again', async () => {
  const app = await withSound();
  await restOn(app);
  app.run('clip.paused = true, clip.onended(), 0', 'playSound');
  assert.deepEqual(didSo(app), ['off', 'empty']);
  assert.deepEqual(await restOn(app), { start: [], end: ['on', 'file'] }, 'and it needs no second unlocking');
});
test('no rest ends mute because a beep came just before it, from the last rest or from a test', async () => {
  for(const from of ['the last rest', 'the test in You']){
    const app = await withSound(), ends = () => app.run('clip.paused = true, clip.onended(), 0', 'playSound');
    app.call('startRest', 60, '');
    await aTurn();
    if(from === 'the last rest') await rolled(app); else app.run('rollSound(Date.now() + 2000); 0', 'playSound');
    await aTurn();
    await app.call('playSound');
    if(from === 'the last rest') app.call('startRest', 60, '');   // while the beep still plays
    ends(); didSo(app);
    await rolled(app);
    assert.deepEqual(didSo(app), ['unlock'], from + ': it runs muted again');
    assert.equal(await app.call('playSound'), true);
    assert.deepEqual(didSo(app), ['on'], from);
  }
});
test('a muted file that ran out while the app was away is played again', async () => {
  const app = await withSound();
  app.call('startRest', 60, '');
  await aTurn(); await rolled(app);
  app.run('clip.paused = true, clip.onended(), 0', 'playSound'); didSo(app);
  assert.equal(await app.call('playSound'), true);
  assert.deepEqual(didSo(app), ['on', 'file']);
});
test('a rest that is stopped or made longer in its last seconds stops the file unheard', async () => {
  for(const act of [['stopRest'], ['addRest'], ['startRest', 60, '']]){
    const app = await withSound();
    app.call('startRest', 60, 'Goblet Squat');
    await aTurn();
    await rolled(app); didSo(app);
    app.call(...act);
    assert.equal(app.run('clip.paused && clip.muted && !rolling', 'playSound'), true, act[0]);
    assert.ok(!didSo(app).includes('on'), act[0]);
    if(act[0] === 'stopRest') continue;
    await rolled(app);
    assert.equal(app.run('!!rolling', 'playSound'), true, act[0] + ': and it runs again for the new end');
  }
  // One that has begun to sound goes on.
  const app = await withSound();
  app.call('startRest', 60, '');
  await aTurn(); await rolled(app);
  await app.call('playSound');
  app.call('stopRest');
  assert.equal(app.run('clip.paused', 'playSound'), false);
});
test('a phone that won\'t start the file early is asked at the end', async () => {
  const app = await withSound();
  app.call('startRest', 60, '');
  await aTurn(); app.run('refuses = "all"; 0', 'playSound');
  await rolled(app);
  app.run('refuses = false; 0', 'playSound'); didSo(app);
  assert.equal(await app.call('playSound'), true);
  assert.deepEqual(didSo(app), ['on', 'file']);
});
test('mixing plays the same file, and tells Safari to mix before it', async () => {
  const app = await withSound('over');
  assert.deepEqual(await restOn(app), { start: ['ambient', ...UNLOCKED], end: ['on', 'file'] });
  app.run('clip.paused = true, clip.onended(), 0', 'playSound');
  app.call('metaSet', 'restSound', 'always');
  assert.equal((await restOn(app)).start[0], 'auto', 'and back again');
});
test('the second way of each choice starts the file at the end, and is Web Audio', async () => {
  const app = await withSound('always', { way: 1 });
  app.call('startRest', 60, '');
  await aTurn(); didSo(app);
  await rolled(app);
  assert.deepEqual(didSo(app), [], 'nothing runs before the end');
  assert.deepEqual(await restOn(await withSound('always', { way: 1 })), { start: UNLOCKED, end: ['on', 'file'] });
  assert.deepEqual(await restOn(await withSound('over', { way: 1 })), { start: ['context'], end: BEEPED });
});
test('without a beep the phone is asked for no sound, and the screen has the words instead', async () => {
  const app = await withSound('off');
  assert.deepEqual(await restOn(app), { start: [], end: [] });
  // The screen itself is in tools/check-motion.mjs.
  const says = (label, enough = false) => app.call('overWord', { label, enough }) + ': ' + app.call('overLabel', { label, enough });
  assert.equal(says('Goblet Squat'), 'Go: Goblet Squat, next set');
  assert.equal(says(''), 'Go: Next set');
  assert.equal(says('Flying Sprint', true), 'Rested: Flying Sprint', 'after enough of a range nothing calls for another');
});
test('a phone that refuses the sound is asked again at the next tap, and the way stays the player\'s', async () => {
  const app = await withSound(null, { refuses: true });
  await restOn(app);
  assert.equal(app.run('wayNow()', 'playSound'), 'rolling');
  assert.deepEqual((await restOn(app)).start, UNLOCKED);
});
test('a file that the phone held back doesn\'t sound in the next set', async () => {
  const app = await withSound();
  await restOn(app);
  app.run('stuck = true, clip.paused = false, clip.currentTime = 0', 'playSound');
  app.call('startRest', 60, '');
  assert.equal(app.run('clip.paused && clip.muted', 'playSound'), true);
});
test('a phone that holds Web Audio back gets no late beep in the next set', async () => {
  const app = await withSound('over', { way: 1 });
  app.call('startRest', 60, 'Goblet Squat');
  app.run('audioCtx.resume = async () => {}, audioCtx.state = "suspended", 0', 'playSound');
  didSo(app);
  assert.equal(await app.call('playSound'), false);
  assert.deepEqual(didSo(app), []);
});

// ---------- the weight ----------
// The boxes are on the screen, which these tests don't have: this is what *Save* gets from them.
const typeWeight = (app, r, w) => app.run(`boxes = async () => { typed = draft = null; await logSet(${JSON.stringify(WED)}, ${JSON.stringify(r.slotKey)}, ${JSON.stringify(r.ex.id)}, { w: ${w}, reps: 8, rpe: 7 }); return async () => { await logSet(${JSON.stringify(WED)}, ${JSON.stringify(r.slotKey)}, ${JSON.stringify(r.ex.id)}, null); }; }, 0`, 'saveBoxes');
test('Save logs one entry for the lift and goes on, and Undo takes it back', async () => {
  const app = await openWed(), [lift, next] = await lifts(app), r = lift.rows[0];
  await start(app, lift.key);
  await finishLift(app);
  assert.match(await pageText(app), /What did you lift\?.*save the heaviest.*Skip Save weight/);
  typeWeight(app, r, 40);
  await app.call('finishLog', true);
  assert.deepEqual(Object.keys(logged(app)), [r.slotKey]);
  assert.equal(logged(app)[r.slotKey].w, 40);
  assert.equal(await at(app), next.key);
  await undo(app);
  assert.deepEqual(logged(app), {});
  assert.equal(await isTicked(app, lift), false);
});
test('Save without a weight says so and stays', async () => {
  const app = await openWed(), [lift] = await lifts(app);
  await start(app, lift.key);
  await finishLift(app);
  app.run('boxes = async () => false, 0', 'saveBoxes');
  await app.call('finishLog', true);
  assert.deepEqual([await at(app), await view(app)], [lift.key, 'log']);
});
test('a lift that is done or begun can have its weight logged, and Back returns to it', async () => {
  const app = await openWed(), [lift] = await lifts(app);
  await start(app, lift.key);
  assert.doesNotMatch(await pageText(app), /Log weight/, 'not before it has begun');
  await setDone(app);
  await skipRest(app);
  assert.match(await pageText(app), /Log weight/);
  await inPlayer(app, 'logging = { key: p.key, did: null }; await renderPlayer();');
  assert.match(await pageText(app), /Back Save/);
  await app.call('finishLog', false);
  assert.deepEqual([await at(app), await view(app), (await sets(app)).done], [lift.key, 'work', 1], 'no set is lost');
  await finishLift(app);
  typeWeight(app, lift.rows[0], 40);
  await app.call('finishLog', true);
  await jump(app, lift.key);
  assert.match(await pageText(app), /Logged: 40 x 8.*Change weight/);
  await inPlayer(app, 'logging = { key: p.key, did: null }; await renderPlayer();');
  await app.call('finishLog', false);
  assert.equal(await isTicked(app, lift), true);
});
test('push-ups are only asked about if a weight was logged before', async () => {
  const app = await openWed(), { d, rows } = await today(app), lift = rows.find(r => r.color === 'orange' && r.ex.id !== 'o27');
  const asks = (r, facts) => app.call('asksWeight', d, r, { loggable: true, logRec: null, prevLog: null, ...facts }), pushUp = { ...lift, ex: { ...lift.ex, id: 'o27' } };
  assert.equal(asks(lift), true);
  assert.equal(asks(lift, { logRec: { w: 40, reps: 8, rpe: 7 } }), false, 'logged already');
  assert.equal(asks(pushUp), false);
  assert.equal(asks(pushUp, { prevLog: { w: 20, reps: 8, rpe: 7 } }), true);
});
test('the player walks a whole day set by set, and closes', async () => {
  const app = await openWed();
  await start(app);
  for(let i = 0; isOpen(app); i++){
    assert.ok(i < 60, 'it never ends');
    const v = await view(app);
    if(v === 'rest') await skipRest(app); else if(v === 'log') await app.call('finishLog', false); else await setDone(app);
  }
  assert.ok((await today(app)).rows.every(r => r.checked));
  assert.equal(app.get('restTimer'), null);
});
