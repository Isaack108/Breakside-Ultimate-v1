'use strict';
// The session player: which pages a day has, what its button does, and what happens when something hurts. How it
// looks, moves and closes is checked by `npm run check:screens` and `check:motion`.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-03-02', add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const WED = add(MON, 2);
const HURT = { timeAway: { [MON]: { why: 'injured', days: 5, asked: true } } };
const open = async (settings2 = {}, now = MON, seed = {}) => {
  const app = await openApp({ now: now + 'T09:00', seed: { settings2, ...seed } });
  // Nothing is open over the player but what a test opens.
  app.run('root.querySelector = (real => sel => /open/.test(sel) ? null : real(sel))(root.querySelector), 0', 'root');
  return app;
};
const reach = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
// Code run inside the player's own file. `n` is the day now, and `p` the page it shows.
const inPlayer = (app, code) => app.call('(todayNow, async () => { const n = await todayNow(), p = pageNow(n); ' + code + ' })');
const today = app => inPlayer(app, 'return { ...n, left: pagesLeft(n.d, n.parts) };');
const at = app => inPlayer(app, 'return p && (p.key || p);');
const isOpen = app => app.call('activePanel') === 'player';
const start = async app => { app.call('startPlayer'); await app.call('renderPlayer'); };
// The main button until its page is done: set after set, with no rest and no weight. `answer` is what the player says to
// "Did anything hurt?": without one, it stops there.
const press = (app, answer) => inPlayer(app, `
  if(p !== SESSION_NEXT && painRows(n.d, p).length){ if(!${!!answer}) return "asks"; await completePage(n, p); return "done"; }
  for(let i = 0; i < 20; i++){
    const now = await todayNow(), page = pageNow(now);
    if(activePanel() !== "player" || (page.key || page) !== (p.key || p)) return "done";
    settlesAt = 0;
    const view = viewOf(now.d, page);
    if(view === "rest") stopRest(); else if(view === "log") await finishLog(false); else await finishPage(now, page);
  }
  throw new Error("It never ends: " + p.key);`);
const jump = (app, key) => inPlayer(app, 'goTo(n, n.pages.find(x => x.key === ' + JSON.stringify(key) + ')); await renderPlayer();');
const skip = (app, pick = 0) => inPlayer(app, 'await skipRow(n, p, p.rows[' + pick + ']);');
const ticked = async app => (await today(app)).rows.filter(r => r.checked).map(r => r.slotKey);
const words = s => s.replace(/<[^>]*>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const pageHtml = app => inPlayer(app, 'return playerPageHtml(n, p) + playerDockHtml(n, p, false);');

// ---------- the pages ----------
const LIMITS = { areas: { throwing: 'easy', squat: 'easy', speed: 'easy' }, skipEx: ['g17'] };
const CASES = [
  {}, { games: [[1, 3]] }, { games: [[2, 3, 'game'], [5, 4]] }, { event: true }, { checkIn: 'lighter' }, { checkIn: 'easy' }, { checkIn: 'spot' }, { limits: LIMITS },
  { settings: { equipment: { has: 'none', since: '2025-06-02', gone: '2025-06-02' } } }, { settings: HURT }, { settings: { goalPicks: [{ from: '2025-06-02', goal: 'light' }] } }
];
const STAGES = ['foundation', 'build', 'advanced'], PHASES = ['offseason', 'preseason', 'inseason'];
for(const tier of STAGES) test('every exercise has one page, with its notes, and Done ends where the day does: ' + tier, async () => {
  const seen = { group: 0, asks: 0, session: 0, note: 0 };
  for(const [i, c] of CASES.entries()){
    const app = await open({ tier, seasonPhase: PHASES[(i + STAGES.indexOf(tier)) % 3], ...c.settings });
    for(const [day, level, kind] of c.games || []) await app.setGame(add(MON, day), level, kind);
    if(c.event) await app.addEvent({ start: add(MON, 5), end: add(MON, 6) });
    if(c.limits) await app.setLimits(c.limits);
    for(let day = 0; day < 7; day++){
      const date = add(MON, day), about = [tier, JSON.stringify(c), date].join(' ');
      await reach(app, date);
      if(c.checkIn) await app.checkIn(date, c.checkIn);
      const { d, rows, parts, pages, left } = await today(app), act = app.call('mainAction', d, parts);
      assert.deepEqual(pages.flatMap(p => p.rows.map(r => r.slotKey)).sort(), rows.map(r => r.slotKey).sort(), about + ': each exercise once');
      assert.equal(new Set(pages.map(p => p.key)).size, pages.length, about + ': each page its own key');
      for(const p of pages) assert.ok(!p.group || !p.rows.some(r => r.catKey === 'posterior_chain_prehab' || r.color === 'orange'), about + ': work in sets has its own page');
      if(!act){ await start(app); assert.equal(isOpen(app), false, about + ': there is nothing to play'); continue; }
      await start(app);
      assert.equal(await at(app), left[0].key, about + ': it starts where Today says');
      // What Today shows beside each exercise is on its page.
      for(const p of pages) for(const r of p.rows){
        const html = words(app.call('playerPageHtml', { d, rows, parts, pages }, p) + app.call('playerDockHtml', { d, rows, parts, pages }, p, false));
        assert.ok(html.includes(r.ex.name), about + ': ' + r.ex.name);
        for(const note of app.call('notesOf', d, r, app.call('rowFacts', d, r))){ assert.ok(html.includes(words(note.text)), about + ': ' + note.text); seen.note++; }
        if(p.group) seen.group++;
      }
      // Done, over and over, ticks its own page each time and closes at the end.
      const before = left.filter(p => p.part.key.startsWith('before'));
      for(let n = 0; isOpen(app); n++){
        assert.ok(n < 30, about + ': it never ends');
        const key = await at(app), was = await ticked(app);
        if(key === 'session'){
          seen.session++;
          assert.equal(was.length, before.reduce((sum, p) => sum + p.rows.length, 0), about + ': only the warm-up is done');
          assert.equal(await press(app), 'done');
          assert.equal(isOpen(app), false, about);
          continue;
        }
        const own = pages.find(p => p.key === key).rows.map(r => r.slotKey);
        if(await press(app) === 'asks'){
          assert.deepEqual(await ticked(app), was, about + ': nothing is ticked before the answer');
          seen.asks++;
          await press(app, true);
        }
        assert.deepEqual((await ticked(app)).sort(), Array.from(new Set(was.concat(own))).sort(), about + ': Done on ' + key);
      }
      const end = await today(app);
      if(!before.length) assert.equal(end.left.length, 0, about + ': nothing it asks for is left');
      assert.ok(!end.pages.some(p => p.optional && p.rows.some(r => r.checked)), about + ': optional work is never ticked by it');
    }
  }
  assert.ok(seen.group && seen.session && seen.note && seen.asks, JSON.stringify(seen));
});

test('what Done says', async () => {
  const app = await open(), label = () => inPlayer(app, 'return doneLabel(n.d, n.parts, p, setsOf(n.d, p));');
  await reach(app, WED);
  await start(app);
  assert.equal(await label(), 'Done', 'the warm-up');
  await press(app);
  assert.equal(await label(), 'Set done', 'a lift');
  const { pages } = await today(app);
  await jump(app, pages[0].key);
  assert.equal(await label(), 'Next', 'one that is done');
  await press(app);
  assert.equal(await at(app), pages[1].key);
  assert.equal((await ticked(app)).length, 1, 'looking back ticks nothing');
});

test('the tap that finishes the workout, or the warm-up before practice, says so', async () => {
  const label = app => inPlayer(app, 'return doneLabel(n.d, n.parts, p, setsOf(n.d, p), asksFirst(n.d, p));');
  const app = await open(), last = (await today(app)).pages.filter(p => !p.optional).at(-1);
  await start(app);
  await jump(app, last.key);
  assert.match(await label(app), /^(?:Done|All done|Set done)$/, 'the rest of it is still open');
  await app.tick(MON, r => r.color !== 'green' && !last.rows.some(x => x.slotKey === r.slotKey));
  assert.equal(await label(app), 'Finish workout');
  // A lift asks for its weight first, so its last set doesn't finish anything yet.
  const lift = await open();
  await reach(lift, WED);
  const end = (await today(lift)).pages.find(p => p.rows[0].color === 'orange');
  await lift.tick(WED, r => r.color !== 'green' && r.slotKey !== end.rows[0].slotKey);
  await start(lift);
  await jump(lift, end.key);
  assert.equal(await label(lift), 'Set done');
  const practice = await open();
  await practice.setGame(MON, 3);
  await start(practice);
  assert.equal(await label(practice), 'Finish warm-up');
});

test('Done finishes a group whose drills are half ticked, and Undo takes back only what it ticked', async () => {
  const app = await open(), group = (await today(app)).pages.find(p => p.key === 'landings'), [first, ...others] = group.rows.map(r => r.slotKey);
  await start(app);
  await app.tick(MON, r => r.slotKey === first);
  await jump(app, 'landings');
  assert.equal(await inPlayer(app, 'return doneLabel(n.d, n.parts, p);'), 'All done');
  await press(app);
  assert.deepEqual((await ticked(app)).sort(), [first, ...others].sort());
  await app.call('undoDone');
  assert.deepEqual(await ticked(app), [first]);
  assert.equal(await at(app), 'landings', 'back on its page');
  await app.call('undoDone');
  assert.deepEqual(await ticked(app), [first], 'a second Undo has nothing to take back');
});

test('a tap in the first half second does nothing', async () => {
  const app = await open();
  await start(app);
  await inPlayer(app, 'await finishPage(n, p);');
  assert.deepEqual(await ticked(app), []);
});

test('what was jumped past comes back at the end, but not work that has to be pain-free', async () => {
  const app = await open(HURT), { pages, left } = await today(app), gated = pages.find(p => p.rows.some(r => r.catKey === 'acceleration'));
  assert.ok(gated);
  await start(app);
  await jump(app, left[left.length - 1].key);
  await press(app, true);
  const seen = [];
  while(isOpen(app)){ seen.push(await at(app)); await press(app, true); }
  assert.ok(seen.includes(left[0].key), 'the warm-up is offered again');
  // From an earlier page they are simply the next one, and the question is asked again.
  const other = await open(HURT);
  for(const p of left) if(p.key !== gated.key && p !== left[left.length - 1]) await other.tick(MON, r => p.rows.some(x => x.slotKey === r.slotKey));
  await start(other);
  await jump(other, left[left.length - 1].key);
  await press(other, true);
  assert.equal(isOpen(other), false, 'only the accelerations are left');
  assert.ok(!(await today(other)).rows.find(r => r.catKey === 'acceleration').checked);
});

// ---------- work that has to be pain-free ----------
// The rows whose ticks bring harder work back, written out here and not taken from the app's own rule.
const asksFor = async (app, catKey) => { const { d, pages, parts } = await today(app); return app.call('mainAction', d, parts) ? pages.filter(p => p.rows.some(r => r.catKey === catKey)).map(p => app.call('painRows', d, p).length > 0) : []; };
test('after two weeks or more away the accelerations ask about pain, all through the return', async () => {
  for(const [tier, away] of [['foundation', 14], ['foundation', 28], ['advanced', 14], ['advanced', 28]]){
    const from = '2026-04-06', days = {};
    const app = await openApp({ now: from + 'T09:00', seed: { progressionStart: '2025-11-03', settings2: { tier, foundationStart: '2025-11-03', checklistDateKeyedSince: '2025-11-03' } } });
    for(let i = away + 1; i <= away + 56; i++) days[add(from, -i)] = { p: 4, d: 4, status: 'complete', op: 1, od: 1, sp: 1, sd: 1, vp: 2, vd: 2, ...(i % 3 ? {} : { acc: true }) };
    app.set('progressionStart', '2025-11-03');
    app.set('compliance', days);
    await app.call('saveCompliance');
    app.call('clearProgressionMemo');
    app.set('settings.timeAway', { [from]: { why: 'rested' } });
    let met = 0;
    for(let i = 0; i < 12; i++){
      const date = add(from, i);
      await reach(app, date);
      const asks = await asksFor(app, 'acceleration');
      if(asks.length) met++;
      assert.ok(!asks.includes(false), tier + ' after ' + away + ' days, ' + date);
      // The accelerations stay unticked, as they would if they hurt.
      await app.tick(date, r => r.catKey !== 'acceleration');
    }
    assert.ok(met > 1, tier + ' after ' + away + ' days met ' + met);
  }
});
test('after a sore arm the easy throws ask about pain, whatever else keeps throwing easy', async () => {
  for(const [name, settings, event] of [['alone', {}], ['near a tournament', {}, true], ['on the Light goal', { goalPicks: [{ from: '2025-06-02', goal: 'light' }] }]]){
    const app = await open({ tier: 'build', ...settings, ...HURT });
    if(event) await app.addEvent({ start: add(MON, 5), end: add(MON, 6) });
    let met = 0;
    for(let i = 0; i < 7; i++){
      await reach(app, add(MON, i));
      const asks = await asksFor(app, 'throwing_power');
      met += asks.length;
      assert.ok(!asks.includes(false), name + ', day ' + i);
    }
    assert.ok(met > 0, name + ' met no throwing');
  }
});

// ---------- something hurts ----------
test('a skipped exercise stays unticked and isn\'t asked for again, in the player or on Today', async () => {
  const app = await open();
  await reach(app, WED);
  await start(app);
  await press(app);
  const { pages } = await today(app), lift = pages[1];
  await skip(app);
  assert.equal(await at(app), pages[2].key, 'it moves on');
  assert.deepEqual(await ticked(app), [pages[0].rows[0].slotKey]);
  while(isOpen(app)){ assert.notEqual(await at(app), lift.key); await press(app); }
  const { d, rows, parts } = await today(app);
  assert.equal(rows.find(r => r.slotKey === lift.key).checked, false);
  assert.equal(app.call('mainAction', d, parts), null);
  assert.match(words(app.call('partsListHtml', d, rows, parts)), new RegExp(lift.name + '[^A-Z]*skipped today'));
  assert.equal(app.call('dayEnd', d, rows), 'plain', 'nothing is left, so the day ends in one line');
  assert.equal(app.call('dayEnd', d, rows.map(r => ({ ...r, checked: true }))), 'plain', 'and is never celebrated');
  // What was skipped stays on the device (keys with two underscores). That the day had a skip is saved, for the streak. Tomorrow starts afresh.
  assert.deepEqual(Array.from(app.storage.keys()).filter(k => /hurt/i.test(k)).sort(), ['husky__hurtFrom', 'husky__hurtToday', 'husky_hurt:' + WED]);
  assert.equal(app.stored('hurt:' + WED), true, 'and says nothing more');
  await reach(app, add(WED, 1));
  assert.equal(app.run('hurtToday()', 'hurtToday'), null);
});

test('a skip is undone in one tap, and a mis-tap doesn\'t cost the celebration', async () => {
  const app = await open();
  await reach(app, WED);
  await start(app);
  const key = await at(app);
  await skip(app);
  await app.call('undoDone');
  assert.equal(await at(app), key);
  const { d, rows, left } = await today(app);
  assert.equal(left[0].key, key);
  assert.equal(app.call('dayEnd', d, rows.map(r => ({ ...r, checked: true }))), 'done');
});

test('in a group only the drill that hurts is skipped, and Done leaves it', async () => {
  const app = await open();
  await start(app);
  await jump(app, 'landings');
  const { pages } = await today(app), drills = pages.find(p => p.key === 'landings').rows.map(r => r.slotKey);
  await skip(app, 1);
  assert.equal(await at(app), 'landings', 'the rest is still to do');
  await press(app);
  assert.deepEqual(await ticked(app), drills.filter((x, i) => i !== 1));
  assert.notEqual(await at(app), 'landings');
  // In the whole workout, Undo takes back only the skip while the group isn't finished.
  await inPlayer(app, 'sheet = { now: n, page: p, settlesAt: 0 }; await playerSheetTaps({ target: { closest: s => s === "[data-untick]" ? { dataset: { untick: "landings" } } : null } });');
  assert.deepEqual(await ticked(app), drills.filter((x, i) => i !== 1));
  assert.equal(app.call('isSkippedToday', (await today(app)).d, pages.find(p => p.key === 'landings').rows[1]), false);
  await jump(app, 'landings');
  await skip(app, 1);
  // Another exercise in its place isn't the one that hurt.
  const { d, rows } = await today(app), r = rows.find(x => x.slotKey === drills[1]);
  assert.equal(app.call('isSkippedToday', d, r), true);
  assert.equal(app.call('isSkippedToday', d, { ...r, ex: { ...r.ex, id: 'other' } }), false);
});

test('work that hurt is left unticked and not offered again', async () => {
  const app = await open(HURT), { pages } = await today(app), gated = pages.find(p => p.rows.some(r => r.catKey === 'acceleration'));
  await start(app);
  await jump(app, gated.key);
  assert.equal(await press(app), 'asks');
  assert.match(words(await inPlayer(app, 'return playerSheetHtml("pain", n, p);')), /Did anything hurt\?.*pain-free.*No, nothing hurtYes, something hurt/);
  await inPlayer(app, 'sheet = { now: n, page: p, settlesAt: 0 }; await playerSheetTaps({ target: { closest: s => s === "[data-hurt]" ? { dataset: { hurt: "yes" } } : null } });');
  const { rows, left } = await today(app);
  assert.equal(rows.find(r => r.catKey === 'acceleration').checked, false);
  assert.ok(!left.some(p => p.key === gated.key));
});

test('stopping takes the work off Today until the player carries on, and the day is never celebrated', async () => {
  const app = await open();
  await reach(app, WED);
  await start(app);
  await press(app);
  await inPlayer(app, 'stopForToday(); await renderPlayer();');
  assert.equal(isOpen(app), false);
  let { d, rows, parts } = await today(app);
  assert.equal(app.call('mainAction', d, parts), null);
  assert.deepEqual(app.call('dayLine', d, rows, parts), { strong: 'You stopped for today', rest: 'You did 1 exercise, and it is saved.' });
  assert.equal((await ticked(app)).length, 1);
  await start(app);
  assert.equal(isOpen(app), false, 'nor does the player open by the phone\'s Forward');
  app.call('carryOn');
  assert.match(app.call('mainAction', d, parts).label, /^Resume workout$/);
  assert.equal(app.call('dayEnd', d, rows.map(r => ({ ...r, checked: true }))), 'plain');
  await reach(app, add(WED, 1));
  ({ d, parts } = await today(app));
  assert.ok(app.call('mainAction', d, parts), 'tomorrow is a new day');
});

test('Something hurts? has the advice and the way to stop, however many drills there are', async () => {
  const app = await open();
  await app.setGame(MON, 3);
  await start(app);
  const html = await inPlayer(app, 'return playerSheetHtml("hurts", n, p);'), [body, foot] = html.split('class="sheet-foot"');
  assert.ok((body.match(/data-skip/g) || []).length > 3 && body.includes('data-open-limits'));
  assert.ok(foot.includes('data-stop') && /might have a concussion/.test(foot) && /unusually breathless/.test(foot));
});

// ---------- practice, games and tournaments ----------
test('the warm-up of a practice ends with the practice, and the work after it has its own button', async () => {
  const app = await open();
  await app.setGame(MON, 3);
  await start(app);
  const listed = words(await inPlayer(app, 'return playerSheetHtml("list", n, p);'));
  assert.ok(!/Nordic|Copenhagen/.test(listed), listed);
  while(await at(app) !== 'session') await press(app);
  const text = words(await pageHtml(app));
  assert.match(text, /Have a good practiceStill to do after practiceNordic Curl[^A-Z]*\d.*Back to Today/);
  assert.ok(!/Something hurts/.test(text));
  await press(app);
  const { d, parts } = await today(app);
  assert.deepEqual(app.call('mainAction', d, parts), { label: 'Start after-practice work', wait: 'After practice, not before' });
  await start(app);
  assert.match(words(await pageHtml(app)), /After practice, not before.*Set done/);
  await press(app);
  assert.doesNotMatch(words(await inPlayer(app, 'return playerDockHtml(n, p, false);')), /not before/, 'once it has begun');
});
test('nothing cheerful before a practice for someone who said that something hurts', async () => {
  const app = await open();
  await app.setGame(MON, 3);
  await start(app);
  for(let n = 0; await at(app) !== 'session'; n++) await (n ? press(app) : skip(app));
  assert.match(words(await pageHtml(app)), /^That is all before practice/);
});
test('a tournament\'s warm-up ends with the one for later games', async () => {
  const app = await open(), date = add(MON, 5);
  await app.addEvent({ start: date, end: add(date, 1) });
  await reach(app, date);
  await start(app);
  while(await at(app) !== 'session') await press(app);
  assert.match(words(await pageHtml(app)), /Have a good tournamentBefore each later game: /);
});

test('after the warm-up a reload stays with the practice, and only the button opens the work after it', async () => {
  const app = await open();
  await app.setGame(MON, 3);
  await start(app);
  while(await at(app) !== 'session') await press(app);
  app.call('setPlayerAt', null);   // as a reload leaves it
  await app.call('renderPlayer');
  assert.equal(await at(app), 'session');
  await press(app);
  await start(app);
  assert.match(await at(app), /^hamstrings|^after/);
  // The practice is taken off the day: there is nothing to have a good one of.
  const other = await open();
  await other.setGame(MON, 3);
  await start(other);
  await other.setGame(MON, 0);
  await other.call('renderPlayer');
  assert.notEqual(await at(other), 'session');
  assert.equal(isOpen(other), true);
});
test('what is still to do after a practice is only what Today will ask for', async () => {
  let met = 0;
  for(const tier of STAGES) for(const n of [3, 4]){
    const app = await open({ tier }), date = add(MON, n);
    await app.addEvent({ start: add(MON, 5), end: add(MON, 6) });
    await app.setGame(date, 3);
    await reach(app, date);
    await start(app);
    for(let i = 0; isOpen(app) && await at(app) !== 'session' && i < 9; i++) await press(app);
    if(!isOpen(app)) continue;
    const { pages } = await today(app), said = words(await pageHtml(app));
    for(const p of pages) for(const r of p.rows) if(r.color === 'skill'){ met++; assert.ok(!said.includes(r.ex.name), said); }
  }
  assert.ok(met, 'no practice day had a throwing drill');
});

// ---------- when the day changes behind it ----------
test('it closes at midnight, and when the day stops asking for work', async () => {
  for(const change of [app => reach(app, WED), app => app.checkIn(MON, { feel: 1, freshness: 5, cause: 'ill' }), app => app.markOff(MON)]){
    const app = await open();
    await start(app);
    assert.equal(isOpen(app), true);
    await change(app);
    await app.call('renderPlayer');
    assert.equal(isOpen(app), false);
    assert.deepEqual(await ticked(app), []);
  }
});
test('a tap on a page that is no longer true marks nothing', async () => {
  for(const change of [app => app.checkIn(MON, { feel: 1, freshness: 5, cause: 'ill' }), app => reach(app, add(MON, 1)), app => app.setLimits({ areas: {}, skipEx: ['g17'] })]){
    const app = await open();
    await start(app);
    await app.call('(todayNow, async () => { globalThis.old = await todayNow(); globalThis.page = pageNow(old); })');
    if(!/setLimits/.test(change)) await change(app);
    else await app.call('(todayNow, async () => { page = { ...page, rows: page.rows.map(r => ({ ...r, ex: { ...r.ex, id: "gone" } })) }; })');
    await app.call('(todayNow, async () => { settlesAt = 0; await finishPage(old, page); })');
    assert.deepEqual(await ticked(app), [], String(change));
  }
});
test('it is opened again after a reload on the same day only', async () => {
  const app = await open();
  assert.equal(app.call('canReopen', { name: 'player', day: MON }), true);
  assert.equal(app.call('canReopen', { name: 'player', day: add(MON, -1) }), false);
  assert.equal(app.call('canReopen', { name: 'you' }), true);
});
test('a limit that takes the exercise out moves on, and never ticks what is there instead', async () => {
  const app = await open();
  await reach(app, WED);
  await start(app);
  await press(app);
  const { pages } = await today(app), lift = pages[1];
  await app.setLimits({ areas: {}, skipEx: [lift.rows[0].ex.id] });
  await app.call('renderPlayer');
  assert.equal((await ticked(app)).length, 1);
  assert.ok(app.get('settlesAt') > new Date(WED + 'T09:00').getTime(), 'and its button waits half a second');
  assert.ok(!words(await pageHtml(app)).startsWith(lift.name));
});

test('the screen is kept on for the timer and the player separately', async () => {
  const app = await open();
  app.run('globalThis.locks = [], navigator.wakeLock = { request: async () => { locks.push("on"); return { addEventListener(){}, release: async () => { locks.push("off"); } }; } }, 0', 'keepAwake');
  const hold = async (who, on) => { app.call('keepAwake', who, on); for(let i = 0; i < 8; i++) await null; return app.run('locks.join()', 'keepAwake'); };
  assert.equal(await hold('player', true), 'on');
  assert.equal(await hold('rest', true), 'on');
  assert.equal(await hold('rest', false), 'on', 'the timer ends and the player still wants it');
  assert.equal(await hold('player', false), 'on,off');
});

test('a weight typed on Today is a draft until its own exercise is done', async () => {
  const app = await open();
  await reach(app, WED);
  const { d, rows } = await today(app), [a, b] = rows.filter(r => r.color === 'orange'), panel = r => app.call('logPanelInner', d, r, app.call('rowFacts', d, r));
  const empty = panel(a), other = panel(b);
  app.set('draft', { id: [WED, a.slotKey, a.ex.id].join(' '), w: 135, reps: 6, rpe: 8 });
  assert.match(panel(a), /135/);
  assert.equal(panel(b), other);
  assert.doesNotMatch(panel({ ...a, ex: b.ex }), /135/, 'a swap');
  assert.deepEqual(app.get('overloadLog'), {}, 'nothing is logged');
  app.set('draft', null);
  assert.equal(panel(a), empty);
  // Ticking something else leaves it a draft. Its own tick on Today logs it, and undoing that takes it back.
  const day = JSON.stringify(WED), slot = JSON.stringify(a.slotKey), id = JSON.stringify(a.ex.id);
  const save = `{ slotKey: ${slot}, save: async () => { await logSet(${day}, ${slot}, ${id}, { w: 135, reps: 6, rpe: 8 }); return () => logSet(${day}, ${slot}, ${id}, null); } }`;
  const tickOn = of => { app.run('typed = ' + save + ', 0', 'saveTypedSet'); return inPlayer(app, `globalThis.back = await tick(n.d, n.rows, n.rows.filter(r => r.slotKey === ${JSON.stringify(of.slotKey)}), true);`); };
  await tickOn(b);
  assert.deepEqual(app.get('overloadLog'), {}, 'the other one is not that lift');
  await tickOn(a);
  assert.equal(app.get('overloadLog')[WED][a.slotKey].w, 135);
  await inPlayer(app, 'await back(); await tick(n.d, n.rows, n.rows, false);');
  assert.deepEqual(app.get('overloadLog')[WED] || {}, {});
  // In the player it is in the boxes once the sets are done, and only *Save* logs it.
  app.set('draft', { id: [WED, a.slotKey, a.ex.id].join(' '), w: 135, reps: 6, rpe: 8 });
  await start(app);
  await jump(app, (await today(app)).pages.find(p => p.rows[0].slotKey === a.slotKey).key);
  await inPlayer(app, 'await completePage(n, p);');
  assert.match(await pageHtml(app), /What did you lift\?.*135/);
  assert.deepEqual(app.get('overloadLog')[WED] || {}, {});
});
