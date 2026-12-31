'use strict';
// How a day ends: which days are done and when, what Today calls them, and the question of how hard it was. The
// celebration itself is watched by `npm run check:motion`, and what never gets one is also in motion.test.js.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const DAY = '2026-03-11';   // a Wednesday, with a lift
const add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const SETTINGS = { tier: 'foundation', foundationStart: '2026-01-05', goal: 'competitive' };
const open = (seed = {}, now = DAY) => openApp({ now: now + 'T19:00', seed: { settings2: SETTINGS, ...seed } });
async function today(app, date = DAY){
  const w = await app.openWeek(app.call('mondayOf', date)), d = w.days.find(x => x.dateStr === date), rows = w.rowsByDate[date];
  return { d, rows, parts: app.call('annotateRows', d, rows).parts };
}
const end = async app => { const { d, rows } = await today(app); return app.call('dayEnd', d, rows); };
const title = async app => { const { d, rows } = await today(app); return app.call('finishedTitle', d, rows); };
const button = async app => { const { d, parts } = await today(app); return app.call('mainAction', d, parts); };
const answer = (app, n) => app.call('saveEffort', DAY, n);
const saved = app => JSON.parse(app.storage.get('husky_readiness:' + DAY));
const words = html => html.replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const plainEnd = async app => { const { d, rows } = await today(app); return words(app.call('dayEndHtml', d, rows)); };
async function screen(app){
  app.run('root.querySelector = (real => sel => sel === "#panel-day" ? (globalThis.dayPanel ||= real(sel)) : real(sel))(root.querySelector), 0', 'root');
  await app.call('renderDay');
  return app.run('globalThis.dayPanel.innerHTML', 'renderDay');
}
// The warm-up before a session, and the work that waits until after it.
async function split(app){
  const { parts, rows } = await today(app), slots = f => parts.filter(p => !p.optional && f(p)).flatMap(p => p.rows.map(r => r.slotKey));
  return { before: slots(p => app.call('isBeforeSession', p)), after: slots(p => !app.call('isBeforeSession', p) && p.rows[0].color !== 'skill'), rows };
}

// ---------- practice, games and pickup ----------
for(const [level, kind, name] of [[3, 'practice', 'Practice day done'], [4, 'game', 'Game day done']]){
  test('a ' + kind + ' day is done once it says how hard that was and nothing is left', async () => {
    const app = await open();
    await app.setGame(DAY, level, kind);
    const slots = await split(app);
    await app.tick(DAY, r => slots.before.includes(r.slotKey) || slots.after.includes(r.slotKey) && kind === 'game');
    if(kind === 'practice'){
      assert.equal(await end(app), '', 'the warm-up alone says nothing about the practice');
      if(slots.after.length){
        await answer(app, 7);
        assert.equal(await end(app), '', 'with the work after it still to do');
        await app.tick(DAY, r => slots.after.includes(r.slotKey));
      }
    }
    await answer(app, 7);
    assert.equal(await end(app), 'done');
    assert.equal(await title(app), name);
    assert.equal(await button(app), null);
  });
}

test('with the warm-up left out, it ends in one plain line', async () => {
  const app = await open();
  await app.setGame(DAY, 3, 'practice');
  const slots = await split(app);
  await app.tick(DAY, r => slots.after.includes(r.slotKey) || r.slotKey === slots.before[0]);
  await answer(app, 5);
  assert.equal(await end(app), 'plain');
  assert.equal(await plainEnd(app), 'You did ' + (slots.after.length + 1) + ' exercise' + (slots.after.length ? 's' : '') + ' and practiced.');
});

test('a practice that the app adds nothing to ends with the answer', async () => {
  const app = await open({ settings2: { ...SETTINGS, limits: { areas: Object.fromEntries(['speed', 'jumping', 'squat', 'hinge', 'hamstring', 'groin', 'ankle', 'throwing'].map(a => [a, 'skip'])), skipEx: [], note: '', since: '2026-03-01' } } });
  await app.setGame(DAY, 3, 'practice');
  const { d } = await today(app);
  assert.equal(app.call('doneLine', d, []), 'You practiced.');
  assert.equal(app.call('dayEnd', d, []), '', 'not before it');
  await answer(app, 5);
  assert.equal(app.call('dayEnd', d, []), 'plain');
});

test('an answer never takes the warm-up away: it may be a mis-tap, or from before the practice was added', async () => {
  const app = await open();
  await app.setGame(DAY, 3, 'practice');
  const asked = await button(app);
  assert.equal(asked.label, 'Start warm-up');
  await answer(app, 6);
  assert.equal(await end(app), '');
  assert.deepEqual(await button(app), asked);
  assert.match(await screen(app), /id="day-main"/);
  // The work after it still says to wait.
  const slots = await split(app);
  await app.tick(DAY, r => slots.before.includes(r.slotKey));
  if(slots.after.length) assert.deepEqual(await button(app), { label: 'Start after-practice work', wait: 'After practice, not before' });
});

test('a game answered with its warm-up unticked can still be changed, and asks for the one tap that finishes it', async () => {
  const app = await open();
  await app.setGame(DAY, 4, 'game');
  const asks = async () => { const { d, rows } = await today(app); return app.call('untickedWarmUp', d, rows).map(r => r.slotKey); };
  assert.deepEqual(await asks(), [], 'not before the game');
  await answer(app, 7);
  const html = await screen(app), { before } = await split(app);
  assert.match(html, /id="status-change"/, 'a mis-tap: the day can go back to training');
  assert.match(html, /Did you warm up\?.*id="day-warmed"/s);
  assert.deepEqual(await asks(), before);
  await app.tick(DAY, r => before.includes(r.slotKey));
  assert.equal(await end(app), 'done');
  assert.deepEqual(await asks(), []);
  // With some of it ticked nobody is asked, and it is still the player's to finish.
  await app.call('saveEffort', DAY, null);
  assert.equal(await end(app), '');
});

test('the warm-up is not asked about after stopping, on an Easy day, or for someone ill', async () => {
  for(const set of [app => app.call('stopForToday'), app => app.checkIn(DAY, 'easy'), app => app.checkIn(DAY, { feel: 1, freshness: 5, cause: 'ill' })]){
    const app = await open();
    await app.setGame(DAY, 4, 'game');
    await set(app);
    await answer(app, 7);
    assert.doesNotMatch(await screen(app), /day-warmed/);
  }
});

test('a practice added after the day\'s training is not asked about before it was played', async () => {
  const app = await open();
  await app.tick(DAY, r => r.color !== 'green');
  await app.setGame(DAY, 3, 'practice');
  const { d, rows } = await today(app);
  assert.deepEqual(app.call('untickedWarmUp', d, rows), []);
  assert.doesNotMatch(await screen(app), /day-warmed/);
});

test('landings are named when the tap ticks them too, because they count for harder jumps', async () => {
  const app = await open();
  await app.setGame(DAY, 3, 'practice');
  const { after } = await split(app);
  await app.tick(DAY, r => after.includes(r.slotKey));
  await answer(app, 7);
  const { d, rows } = await today(app);
  assert.ok(app.call('untickedWarmUp', d, rows).some(r => r.catKey === app.get('LANDING_CAT')));
  assert.match(await screen(app), /Did you do the warm-up and the landings\?/);
});

test('a game whose whole warm-up was skipped because it hurts ends plainly', async () => {
  const app = await open();
  await app.setGame(DAY, 4, 'game');
  const { before, rows } = await split(app);
  app.call('skipToday', rows.filter(r => before.includes(r.slotKey)));
  await answer(app, 7);
  assert.equal(await end(app), 'plain');
  assert.match(await screen(app), /Does anything hurt now\?/);
});

test('an answer taken back is asked for again once the day is done', async () => {
  const app = await open();
  await app.setGame(DAY, 3, 'practice');
  await answer(app, 7);
  await answer(app, null);
  await app.tick(DAY, r => r.color !== 'green');
  assert.equal(await end(app), 'done');
  assert.match(await screen(app), /id="effort-skip"/);
});

test('the circle of today\'s practice or game can be tapped, and no other day\'s', async () => {
  const app = await open(), next = add(DAY, 1), list = async date => { const { d, rows } = await today(app, date); return app.list(d, rows); };
  for(const date of [DAY, next]) await app.setGame(date, 4, 'game');
  const circle = html => (html.match(/data-role="session-tick"[^>]*aria-checked="(\w+)"/) || [])[1];
  assert.equal(circle(await list(DAY)), 'false');
  await answer(app, 7);
  assert.equal(circle(await list(DAY)), 'true');
  await answer(app, null);
  assert.equal(circle(await list(DAY)), 'false');
  assert.equal(circle(await list(next)), undefined);
});

test('a throwing drill near a tournament isn\'t asked for, so leaving it out costs nothing', async () => {
  const app = await open({ events: [{ id: 'e', name: 'Regionals', type: 'Tournament', start: add(DAY, 4), end: add(DAY, 5), prepDays: 7, recoveryDays: 2 }] });
  await app.setGame(DAY, 3, 'practice');
  await app.tick(DAY, r => r.color !== 'skill' && r.color !== 'green');
  await answer(app, 6);
  assert.equal(await end(app), 'done');
});

test('an Easy practice is never celebrated, because the advice was to throw and walk only', async () => {
  const app = await open({ ['readiness:' + DAY]: { logged: true, feel: 2, freshness: 2, soreWhere: 'all' }, ['daystatus2:' + DAY]: { level: 3, kind: 'practice', off: false } });
  await app.tick(DAY);
  await answer(app, 3);
  assert.notEqual(await end(app), 'done');
});

test('someone ill or hurt who played gets no finish in place of the advice', async () => {
  const app = await open({ ['readiness:' + DAY]: { logged: true, feel: 1, freshness: 5, cause: 'ill' }, ['daystatus2:' + DAY]: { level: 3, kind: 'practice', off: false } });
  await answer(app, 8);
  assert.equal(await end(app), '');
  assert.match(await screen(app), /Fever/);
});

// ---------- what it is called ----------
test('every kind of day has a name for when it is done', async () => {
  const cases = [
    ['a training day', {}, / done$/],
    ['an Easy day', { ['readiness:' + DAY]: { logged: true, feel: 2, freshness: 2, soreWhere: 'all' } }, /^Easy day done$/],
    ['pickup', { ['daystatus2:' + DAY]: { level: 1, kind: 'practice', off: false } }, /^Pickup day done$/],
    ['resting up', { events: [{ id: 'e', name: 'Regionals', type: 'Tournament', start: add(DAY, 3), end: add(DAY, 4), prepDays: 5, recoveryDays: 2 }] }, /^Done for today$/],
    ['a tournament of two days', { events: [{ id: 'e', name: 'Regionals', type: 'Tournament', start: add(DAY, -1), end: DAY, prepDays: 5, recoveryDays: 2 }] }, /^Day 2 done$/],
    ['one of one day', { events: [{ id: 'e', name: 'Regionals', type: 'Tournament', start: DAY, end: DAY, prepDays: 5, recoveryDays: 2 }] }, /^Tournament done$/]
  ];
  for(const [what, seed, name] of cases) assert.match(await title(await open(seed)), name, what);
});

test('a camp or a tryout is not called games', async () => {
  for(const [type, block, line] of [['Tournament', 'the games', 'played'], ['Camp', 'the camp', 'were at the camp'], ['Tryout', 'the tryout', 'were at the tryout'], ['Other', 'the event', 'were at the event']]){
    const app = await open({ events: [{ id: 'e', name: 'Regionals', type, start: DAY, end: DAY, prepDays: 5, recoveryDays: 2 }] });
    await app.tick(DAY, r => r.color !== 'green');
    await answer(app, 7);
    const { d, rows } = await today(app);
    assert.equal(app.call('playedName', d), block, type);
    assert.match(app.call('doneLine', d, rows), new RegExp(' and ' + line + '\\.$'), type);
    assert.match(words(await screen(app)), new RegExp('exercises? ?and ' + block), type);
  }
});

test('another question waits until this one is answered', async () => {
  const app = await open(), season = async () => /When is your season\?/.test(words(await screen(app)));
  assert.equal(await season(), true);
  await app.tick(DAY, r => r.color !== 'green');
  assert.equal(await season(), false);
  await answer(app, 7);
  assert.equal(await season(), true);
});

// ---------- how hard it was ----------
test('the question waits until the work is done, and asks once', async () => {
  const app = await open(), asks = async () => /class="scale"/.test((await screen(app)).replace(/style="display:none".*/s, ''));
  assert.doesNotMatch(await screen(app), /id="day-effort"/, 'nothing has been done yet');
  await app.tick(DAY, r => r.catKey === 'warm_up');
  assert.match(await screen(app), /id="day-effort"/, 'it can be answered early');
  assert.equal(await asks(), false, 'and stays closed');
  await app.tick(DAY, r => r.color !== 'green');
  assert.equal(await asks(), true);
  app.call('skipEffort');
  assert.equal(await asks(), false, 'after Skip');
  assert.match(words(await screen(app)), /How hard was that\? Add/);
  assert.deepEqual(Array.from(app.storage.keys()).filter(k => /effort/i.test(k)), ['husky__effortSkipped'], 'on this phone only');
});

test('an answer is one whole number, shows on its row, and can be changed or cleared', async () => {
  const app = await open();
  await app.tick(DAY, r => r.color !== 'green');
  const html = await screen(app), values = Array.from(html.matchAll(/data-effort="(\d+)"/g), m => Number(m[1]));
  assert.deepEqual(values, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.match(html, /aria-label="7 of 10"/);
  await answer(app, 7);
  assert.equal(saved(app).sessionRpe, 7);
  assert.equal(saved(app).logged, false, 'it is no check-in');
  const row = words(await screen(app));
  assert.match(row, /How hard was that\? 7 of 10/);
  await answer(app, 4);
  assert.equal(saved(app).sessionRpe, 4);
  await app.call('clearEffort', DAY);
  assert.equal(saved(app).sessionRpe, null);
  assert.match(words(await screen(app)), /How hard was that\? Add/, 'and it isn\'t asked again');
});

test('it keeps the rest of the check-in, and a half step from before still shows', async () => {
  const app = await open({ ['readiness:' + DAY]: { logged: true, feel: 4, freshness: 5, note: 'Bus', sessionRpe: 7.5 } });
  await app.tick(DAY, r => r.color !== 'green');
  const html = await screen(app);
  assert.match(words(html), /7\.5 of 10/);
  assert.doesNotMatch(html, /data-effort="\d+"[^>]*aria-pressed="true"/);
  await answer(app, 8);
  assert.deepEqual([saved(app).feel, saved(app).note, saved(app).logged, saved(app).sessionRpe], [4, 'Bus', true, 8]);
});

test('the words name what was played', async () => {
  for(const [level, kind, asked] of [[3, 'practice', /How hard was practice\?/], [4, 'game', /How hard was the game\?/], [1, 'practice', /How hard was pickup\?/]]){
    const app = await open({ ['daystatus2:' + DAY]: { level, kind, off: false } });
    assert.match(words(await screen(app)), asked);
  }
});

test('after stopping, it is a closed row and never a question in the way', async () => {
  const app = await open();
  await app.tick(DAY, r => r.catKey === 'warm_up');
  app.call('stopForToday');
  await app.tick(DAY, r => r.color !== 'green');
  assert.equal(await end(app), '', 'stopping wins, whatever is ticked');
  const html = await screen(app);
  assert.match(html, /id="day-effort"[^>]*aria-expanded="false"/);
  assert.ok(html.indexOf('You stopped for today') < html.indexOf('id="day-effort"'));
});
