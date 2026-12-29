'use strict';
// The sheet behind an exercise: how to do it, its safety notes, what it can be swapped for, and what
// to do if it hurts. Opening, closing and swiping are checked by `npm run check:motion`.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-03-02', add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const WED = add(MON, 2), THU = add(MON, 3);   // Wednesday has the lifts
const open = (settings2 = {}, seed = {}) => openApp({ now: MON + 'T09:00', seed: { settings2, ...seed } });
const reach = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
async function on(app, date){
  const w = await app.openWeek(app.call('mondayOf', date)), d = w.days.find(x => x.dateStr === date), rows = w.rowsByDate[date];
  app.call('annotateRows', d, rows);
  return { d, rows };
}
const plain = html => html.replace(/<[^>]*>/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const sheet = (app, { d, rows }, r, more = {}) => app.call('exerciseSheetHtml', d, rows, r, more);
const lift = ({ rows }) => rows.find(r => r.color === 'orange');
const again = async (app, date, slotKey) => { const day = await on(app, date); return { day, r: day.rows.find(x => x.slotKey === slotKey) }; };

const LIMITS = { areas: { throwing: 'easy', squat: 'easy' }, skipEx: ['g17'] };
const CASES = [{}, { checkIn: 'lighter' }, { checkIn: 'easy' }, { checkIn: 'spot' }, { limits: LIMITS }, { games: [[2, 3, 'game'], [5, 4]] },
  { settings: { equipment: { has: 'none', since: '2025-06-02', gone: '2025-06-02' } } }];
const PHASES = ['offseason', 'preseason', 'inseason'];
for(const tier of ['foundation', 'build', 'advanced']) test('every sheet says how, how much and what to watch for, and lists the dose you get: ' + tier, async () => {
  let tried = 0;
  for(const [n, c] of CASES.entries()){
    const app = await open({ tier, seasonPhase: PHASES[n % 3], ...c.settings });
    for(const [at, level, kind] of c.games || []) await app.setGame(add(MON, at), level, kind);
    if(c.limits) await app.setLimits(c.limits);
    for(let i = 0; i < 7; i++){
      const date = add(MON, i);
      await reach(app, date);
      if(c.checkIn) await app.checkIn(date, c.checkIn);
      const day = await on(app, date);
      for(const r of day.rows){
        const about = [tier, JSON.stringify(c), date, r.ex.name].join(' '), html = sheet(app, day, r), text = plain(html), facts = app.call('rowFacts', day.d, r);
        assert.ok(text.includes(r.ex.name), about);
        for(const bit of Object.values(app.call('splitDose', facts.shownVol)).filter(Boolean)) assert.ok(text.includes(bit), about + ': ' + bit);
        for(const step of app.call('howToSteps', r.ex, facts.live, facts.soreSpot, day.d.back)) assert.ok(text.includes(step), about + ': ' + step);
        // An order note can be split: what to do now is at the top, and why it is in this order further down.
        for(const note of [facts.stop, facts.stopThrow, facts.warmUp, r.orderNote].filter(Boolean).flatMap(n => n.split(/(?<=[.:]) /))) assert.ok(text.replace(/ /g, '').includes(note.replace(/ /g, '')), about + ': ' + note);
        assert.ok(html.includes('data-skip="' + r.ex.id + '"') && html.includes('data-open-limits'), about);
        const choices = app.call('swapChoices', day.d, r, day.rows);
        assert.equal((html.match(/data-swap="\w+"/g) || []).length, choices.length, about);
        assert.ok(choices.every(x => x.ex.id !== r.ex.id), about + ': it offers itself');
        if(!choices.length) assert.match(text, /Nothing else fits/, about);
        // One a day is enough: the dose in the list is the one you get.
        const pick = choices[(n + i) % (choices.length || 1)];
        if(!pick || tried % 3 && i % 2){ tried++; continue; }
        tried++;
        await app.call('saveSwap', date, r, pick.ex.id);
        const { day: now, r: got } = await again(app, date, r.slotKey);
        assert.equal(got && got.ex.id, pick.ex.id, about + ' to ' + pick.ex.name);
        assert.equal(app.call('rowFacts', now.d, got).shownVol, pick.dose, about + ' to ' + pick.ex.name);
        await app.call('saveSwap', date, got, null);
      }
    }
  }
});

const opened = async () => { const app = await open(); await reach(app, WED); return app; };
test('Back to planned shows only on a swap, says what it replaced, and undoes it', async () => {
  const app = await opened(), day = await on(app, WED), r = lift(day), choices = app.call('swapChoices', day.d, r, day.rows);
  assert.doesNotMatch(sheet(app, day, r), /Back to planned/);
  await app.call('saveSwap', WED, r, choices[0].ex.id);
  const { day: swapped, r: now } = await again(app, WED, r.slotKey);
  assert.equal(now.ex.id, choices[0].ex.id);
  assert.match(plain(sheet(app, swapped, now)), new RegExp('Instead of ' + r.ex.name + '.*Back to planned'));
  assert.ok(!app.call('swapChoices', swapped.d, now, swapped.rows).some(x => x.ex.id === r.ex.id), 'only one way back');
  await app.call('saveSwap', WED, now, null);
  assert.equal((await again(app, WED, r.slotKey)).r.ex.id, r.ex.id);
  assert.deepEqual(app.get('overridesCache')[WED], {});
});

test('swapping a ticked exercise says it records what was done, and does', async () => {
  const app = await opened(), slot = lift(await on(app, WED)).slotKey;
  await app.tick(WED, r => r.slotKey === slot);
  const { day, r } = await again(app, WED, slot), [other] = app.call('swapChoices', day.d, r, day.rows);
  assert.match(plain(sheet(app, day, r)), /Did something else\?/);
  await app.call('saveSwap', WED, r, other.ex.id);
  const { r: now } = await again(app, WED, slot);
  assert.ok(now.checked);
  assert.equal(now.ex.id, other.ex.id);
  assert.equal(app.call('didOn', WED, slot), other.ex.id);
});

test('a finished day has swaps, and no This hurts, rest timer or stop note', async () => {
  const app = await opened();
  await app.tick(WED);
  await reach(app, THU);
  const day = await on(app, WED), html = sheet(app, day, lift(day), { rest: true });
  assert.match(html, /data-swap=/);
  assert.doesNotMatch(html, /data-skip=|data-open-limits|data-rest=/);
});

test('an exercise already skipped says so instead of offering it', async () => {
  const app = await opened(), slot = lift(await on(app, WED)).slotKey;
  await app.tick(WED, r => r.slotKey === slot);
  const { r } = await again(app, WED, slot);
  await app.setLimits({ areas: {}, skipEx: [r.ex.id] });
  const { day, r: held } = await again(app, WED, slot);
  assert.equal(held.ex.id, r.ex.id, 'a ticked exercise stays');
  const html = sheet(app, day, held);
  assert.match(plain(html), /You skip this one from now on/);
  assert.doesNotMatch(html, /data-skip=/);
});

test('the rest timer is in the sheet only where nothing else has it', async () => {
  const app = await opened(), day = await on(app, WED), r = lift(day);
  assert.match(sheet(app, day, r, { rest: true }), /data-rest=/);
  assert.doesNotMatch(sheet(app, day, r), /data-rest=/);
});

// ---------- something rules it out after the swap ----------
for(const tier of ['foundation', 'build', 'advanced']) test('Back to planned is there only if the planned exercise would come back: ' + tier, async () => {
  let kept = 0, gone = 0;
  for(let i = 0; i < 7; i++) for(const then of ['skip', 'lighter', 'arm']){
    const app = await open({ tier, foundationStart: '2025-06-02' }), date = add(MON, i);
    await reach(app, date);
    // A day that has been started keeps its rows.
    await app.tick(date, r => /warm/.test(r.catKey));
    const start = await on(app, date), swapped = [];
    for(const r of start.rows.filter(x => !x.checked)){
      const day = await on(app, date), now = day.rows.find(x => x.slotKey === r.slotKey), [pick] = now ? app.call('swapChoices', day.d, now, day.rows) : [];
      if(pick){ await app.call('saveSwap', date, now, pick.ex.id); swapped.push(r); }
    }
    if(then === 'skip') await app.setLimits({ areas: {}, skipEx: swapped.map(r => r.baseExId) });
    else await app.checkIn(date, then === 'arm' ? { feel: 4, freshness: 3, soreWhere: 'arm' } : then);
    for(const was of swapped){
      const { day, r } = await again(app, date, was.slotKey);
      if(!r || r.ex.id === r.baseExId) continue;
      const html = sheet(app, day, r), about = [tier, date, then, r.ex.name].join(' ');
      if(!html.includes('Instead of ')) continue;
      if(!html.includes('data-swap-back')){ gone++; assert.match(plain(html), /which doesn't fit today/, about); continue; }
      kept++;
      await app.call('saveSwap', date, r, null);
      const back = (await again(app, date, was.slotKey)).r;
      assert.equal(back && back.ex.id, r.baseExId, about);
      await app.call('saveSwap', date, r, r.ex.id);
    }
  }
  assert.ok(kept && gone, 'both were met: ' + kept + ', ' + gone);
});

test('a row that holds one exercise whatever is swapped in offers nothing', async () => {
  const app = await open({ foundationStart: '2025-06-02' });
  let tried = 0;
  for(let i = 0; i < 7; i++){
    const date = add(MON, i);
    await reach(app, date);
    await app.checkIn(date, 'lighter');
    const day = await on(app, date);
    for(const r of day.rows.filter(x => x.slotKey.endsWith(':arm') && x.catKey === 'throwing_power')){ tried++; assert.deepEqual(app.swaps(day.d, day.rows, r), []); }
  }
  assert.ok(tried);
});
