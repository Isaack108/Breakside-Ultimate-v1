'use strict';
// The change-day sheet (js/ui/change-day.js): which rows a day has, what each answer saves, and that Undo puts the day back.
// How it opens, moves and closes is checked by `npm run check:screens` and `check:motion`.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-03-09', add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const TUE = add(MON, 1), SUN = add(MON, 6);
// A player with history, so a day has every kind of work.
const TRAINED = { tier: 'build', seasonPhase: 'offseason', equipment: { has: 'gym', since: '2025-06-02' } };
const open = (settings2 = TRAINED, date = MON) => openApp({ now: date + 'T09:00', seed: { settings2 } });
const dayOn = async (app, date) => (await app.openWeek(app.call('mondayOf', date))).days.find(d => d.dateStr === date);
const rows = async (app, date, why) => app.call('rowsToChange', await dayOn(app, date), why);
const keys = async (app, date) => (await rows(app, date)).map(r => r.key);
const row = async (app, date, key) => (await rows(app, date)).find(r => r.key === key);
const words = html => html.replace(/<[^>]*>/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const picks = async (app, date, key) => ((await row(app, date, key)) || { picks: [] }).picks.map(p => p.key);
// What a tap on an answer runs, after the day as it was is kept for Undo.
const say = JSON.stringify;
async function pick(app, date, key){
  app.run('globalThis.weekFor = d => loadWeekData(mondayOf(d)), 0', 'loadWeekData');
  app.run('globalThis.picked = null, (async () => { const d = (await weekFor(' + say(date) + ')).week.days.find(x => x.dateStr === ' + say(date) + '), o = rowsToChange(d).flatMap(r => r.picks || []).find(x => x.key === ' + say(key) +
    '); if(!o) return "not offered"; await (o.on ? o.off : o.apply)(); return "done"; })().then(x => { globalThis.picked = x; }, e => { globalThis.picked = String(e.stack); }), 0', 'openChange');
  while(!app.run('globalThis.picked', 'openChange')) await new Promise(setImmediate);   // app.run doesn't wait
  assert.equal(app.run('globalThis.picked', 'openChange'), 'done', key);
}
const kind = (app, date, state) => app.call('setDayState', date, app.call('changeFor', date, state));
const undo = (app, date, was, left = app.call('dayAsItIs', date)) => app.call('undoDay', date, was, left);
// What the player sees of a day and what is stored for it. What a day was before is kept too, for later, and isn't compared.
async function seen(app, date){
  const d = await dayOn(app, date), week = await app.openWeek(app.call('mondayOf', date)), at = app.call('dayAsItIs', date);
  if(at.plan) delete at.plan.counts;
  return { counts: d.counts, week: week.days.map(x => x.counts), rows: week.rowsByDate[date].map(r => [r.slotKey, r.ex.id, r.checked]), at };
}

// ---------- the rows ----------
test('a training day has every row, and each only when it applies', async () => {
  const app = await open(), week = await app.openWeek(MON), date = week.days.find(d => d.counts.orange && d.dateStr > MON).dateStr;
  const lift = await rows(app, date);
  assert.deepEqual(lift.map(r => r.key), ['gear', 'hurts', 'kind', 'instead'], 'a later day has nothing about time away');
  assert.deepEqual(await picks(app, date, 'gear').then(l => l.slice(0, 3)), ['dumbbells', 'none', 'lift']);
  assert.deepEqual((await keys(app, MON)).filter(k => k === 'away'), ['away'], 'today has');
  assert.deepEqual(await picks(app, MON, 'hurts'), ['sore-today', 'limits']);
  assert.deepEqual(await picks(app, date, 'hurts'), ['limits'], 'a check-in opens on its day');
});
test('a day off, a session, a tournament and a day that is over keep what still applies', async () => {
  const app = await open();
  await app.markOff(TUE);
  assert.deepEqual(await keys(app, TUE), ['hurts', 'kind']);
  await app.tapLevel(TUE, 3);
  assert.deepEqual((await keys(app, TUE)).filter(k => k !== 'gear'), ['hurts', 'kind']);
  assert.match(words((await row(app, TUE, 'kind')).html), /How hard\?.*there is nothing to swap/);
  await app.addEvent({ start: SUN, end: SUN });
  const event = await row(app, SUN, 'kind');
  assert.equal(event.value, 'Tournament');
  assert.match(words(event.html), /Regionals is in your calendar.*open Plan, then Month/);
  assert.doesNotMatch(event.html, /data-state|data-level/);
  assert.ok((await keys(app, SUN)).includes('hurts'));
  app.setClock(TUE + 'T09:00');
  await app.noticeNewDay();
  assert.deepEqual(await keys(app, MON), ['hurts', 'kind']);
});
test('a day off near a tournament says what it still takes out', async () => {
  const app = await open();
  await app.addEvent({ start: SUN, end: SUN, prepDays: 3 });
  await app.markOff(add(SUN, -1));
  assert.match(words((await row(app, add(SUN, -1), 'kind')).html), /Hard work is already off near a tournament/);
});
test('a started day says what stays, and only its gym and field can still change', async () => {
  const app = await open(), week = await app.openWeek(MON), date = week.days.find(d => d.counts.orange).dateStr;
  app.setClock(date + 'T09:00');
  await app.noticeNewDay();
  await app.tick(date, r => r.color === 'orange');
  assert.ok(!(await keys(app, date)).includes('instead'));
  const gear = await row(app, date, 'gear');
  assert.match(words(gear.html), /You have started this day, so what you did stays\./);
  assert.ok(!gear.picks.some(p => p.key === 'lift'));
});
test('a sheet for one question has nothing else', async () => {
  const app = await open(), html = app.call('changeSheetHtml', await dayOn(app, MON), { open: 'away', only: 'away' });
  assert.deepEqual([...html.matchAll(/data-row="(\w+)"/g)].map(m => m[1]), ['away']);
  assert.doesNotMatch(html, /change-keep/);
});
test('time away is asked about on today only, not while the history loads or Today asks it', async () => {
  const app = await open({ ...TRAINED, timeAway: { [MON]: { why: 'ill', days: 5, asked: true } } });
  assert.equal((await row(app, MON, 'away')).value, 'Easing back');
  assert.match((await rows(app, MON, 'ill')).find(r => r.key === 'away').html, /How long were you away\?.*data-away-days="0"/);
  app.run('openQuestion("ill"), 0', 'openQuestion');
  assert.equal(await row(app, MON, 'away'), undefined, 'the card on Today asks how long');
});
test('what is set shows beside its row and on Today', async () => {
  const app = await open(), date = (await app.openWeek(MON)).days.find(d => d.counts.orange).dateStr;
  await pick(app, date, 'dumbbells');
  assert.equal((await row(app, date, 'gear')).value, 'Dumbbells only');
  assert.match((await row(app, date, 'gear')).html, /data-pick="dumbbells" aria-pressed="true".*?Tap again to take it back/);
  assert.equal(app.call('changesInWords', date), 'Dumbbells only');
  await pick(app, date, 'swap-blue');
  assert.equal(app.call('changesInWords', date), 'Conditioning, dumbbells only');
  await app.setLimits({ areas: { squat: 'easy', speed: 'skip' }, skipEx: [], note: '', since: MON });
  assert.equal((await row(app, date, 'hurts')).value, '2 limits');
});
test('the sheet has Mark all done only when it is asked for, and Keep where a workout can be kept', async () => {
  const app = await open(), d = await dayOn(app, MON), html = (day, more) => app.call('changeSheetHtml', day, more);
  assert.match(html(d, { canMarkAll: true }), /id="day-all"/);
  assert.doesNotMatch(html(d), /id="day-all"/);
  assert.match(html(d), /What&#39;s different today\?|What's different today\?/);
  assert.match(html(d), /id="change-keep" role="checkbox" aria-checked="false"/);
  assert.match(html(await dayOn(app, TUE)), /is different on Tuesday, March 10\?/);
  await app.call('keepDay', MON, true);
  assert.match(html(await dayOn(app, MON)), /id="change-keep" role="checkbox" aria-checked="true"/);
  await app.markOff(TUE);
  assert.doesNotMatch(html(await dayOn(app, TUE)), /change-keep/);
});

// ---------- undo ----------
const STARTS = {
  fresh: async () => {},
  'checked in low': (app, date) => app.checkIn(date, 'lighter'),
  kept: (app, date) => app.call('keepDay', date, true),
  'kept after a low check-in': async (app, date) => { await app.checkIn(date, 'lighter'); await app.call('keepDay', date, true); },
  begun: (app, date) => app.tick(date, r => r.color === 'orange' && r.slotKey),
  'already swapped': (app, date) => pick(app, date, 'swap-blue'),
  'no equipment and no field': async (app, date) => { await pick(app, date, 'none'); if((await picks(app, date, 'gear')).includes('field')) await pick(app, date, 'field'); },
  'already off': (app, date) => app.markOff(date),
  'a practice': (app, date) => app.tapLevel(date, 3)
};
for(const [name, start] of Object.entries(STARTS)) test('Undo puts the day back as it was: ' + name, async () => {
  const setUp = async () => {
    const app = await open(), date = (await app.openWeek(MON)).days.find(d => d.counts.orange).dateStr;
    app.setClock(date + 'T09:00');
    await app.noticeNewDay();
    await start(app, date);
    return [app, date];
  };
  const [first, day] = await setUp(), answers = ['training', 'practice', 'game', 'off'].concat((await rows(first, day)).filter(r => r.key !== 'hurts').flatMap(r => (r.picks || []).map(p => p.key)));
  for(const answer of answers){
    const [app, date] = await setUp(), before = await seen(app, date), was = app.call('dayAsItIs', date);
    await (['training', 'practice', 'game', 'off'].includes(answer) ? kind(app, date, answer) : pick(app, date, answer));
    await app.openWeek(MON);
    assert.equal(await undo(app, date, was), true, answer);
    assert.deepEqual(await seen(app, date), before, name + ', ' + answer);
    assert.equal(app.call('isDayAs', date, was), true, answer);
  }
});
test('Undo brings back the workout that was let go, not a new one', async () => {
  const app = await open(), date = MON;
  await app.call('keepDay', date, true);
  await app.checkIn(date, 'easy');
  const before = await seen(app, date), was = app.call('dayAsItIs', date);
  await app.call('keepDay', date, false);
  assert.equal(app.call('isDayLocked', date), false);
  await undo(app, date, was);
  assert.deepEqual(await seen(app, date), before);
});
test('Undo after No equipment never makes a kept lift heavier', async () => {
  const app = await open(), date = (await app.openWeek(MON)).days.find(d => d.counts.orange).dateStr;
  await app.call('keepDay', date, true);
  const was = app.call('dayAsItIs', date);
  assert.equal(was.plan.lifts, 'first');
  app.run('planLifts = () => "light", 0', 'planLifts');   // the player has moved on since the workout was kept
  await pick(app, date, 'none');
  await undo(app, date, was);
  assert.equal(say(app.call("dayAsItIs", date).plan), say(was.plan));
});
test('Undo after Practice and How hard goes back to the day before both', async () => {
  const app = await open(), before = await seen(app, TUE), was = app.call('dayAsItIs', TUE);
  await kind(app, TUE, 'practice');
  await app.call('setDayState', TUE, { level: 5, kind: 'practice', off: false });
  await undo(app, TUE, was);
  assert.deepEqual(await seen(app, TUE), before);
});
test('a day that is over gets its kind back, and its score', async () => {
  const app = await open();
  await app.tick(MON);
  app.setClock(add(MON, 2) + 'T09:00');
  await app.noticeNewDay();
  await app.openWeek(MON);
  const before = await seen(app, MON), score = app.stored('compliance')[MON], was = app.call('dayAsItIs', MON);
  await kind(app, MON, 'off');
  await app.openWeek(MON);
  await undo(app, MON, was);
  assert.deepEqual(await seen(app, MON), before);
  assert.deepEqual(app.stored('compliance')[MON], score);
});
test('Undo changes nothing once something is ticked', async () => {
  const app = await open(), date = (await app.openWeek(MON)).days.find(d => d.counts.orange).dateStr;
  app.setClock(date + 'T09:00');
  await app.noticeNewDay();
  const was = app.call('dayAsItIs', date);
  await pick(app, date, 'dumbbells');
  const left = app.call('dayAsItIs', date);
  await app.tick(date, r => r.catKey === 'warm_up');
  const after = await seen(app, date);
  assert.equal(await undo(app, date, was, left), false);
  assert.deepEqual(await seen(app, date), after);
});

test('Undo changes nothing once the day is changed again', async () => {
  const again = { practice: (app, date) => kind(app, date, 'practice'), kept: (app, date) => app.call('keepDay', date, true), field: (app, date) => app.call('changeDay', date, { noField: true }) };
  for(const [name, change] of Object.entries(again)){
    const app = await open(), date = (await app.openWeek(MON)).days.find(d => d.counts.orange).dateStr, was = app.call('dayAsItIs', date);
    await pick(app, date, 'none');
    const left = app.call('dayAsItIs', date);
    await change(app, date);
    const after = await seen(app, date);
    assert.equal(await undo(app, date, was, left), false, name);
    assert.deepEqual(await seen(app, date), after, name);
  }
});
test('Undo finds a day that is not loaded any more', async () => {
  const app = await open(), date = add(MON, 63);
  await app.openWeek(date);
  const was = app.call('dayAsItIs', date);
  await app.markOff(date);
  const left = app.call('dayAsItIs', date);
  app.call('resetDayCaches');
  assert.equal(await undo(app, date, was, left), true);
  assert.equal(app.stored('daystatus2:' + date).off, false);
});

// ---------- time away ----------
test('an answer about time away is undone alone, with an older one it corrected', async () => {
  const OLD = { [add(MON, -3)]: { why: 'rested', days: 14, asked: true } }, app = await open({ ...TRAINED, timeAway: OLD });
  assert.equal(app.call('needsLength', 'trained'), false);
  const before = await app.call('saveTimeAway', 'partly', 5), after = app.get('settings.timeAway');
  assert.notDeepEqual(after, OLD);
  app.set('settings.timeAway["2026-01-05"]', { why: 'ill', days: 5, asked: true });   // from another device
  await app.call('undoTimeAway', before, after);
  assert.deepEqual(app.stored('settings2').timeAway, { ...OLD, '2026-01-05': { why: 'ill', days: 5, asked: true } });
});
test('an answer dropped to make room for a new one comes back too', async () => {
  const many = Object.fromEntries(Array.from({ length: 21 }, (_, i) => [add('2026-01-01', i), { why: 'trained' }])), app = await open({ ...TRAINED, timeAway: many });
  const before = await app.call('saveTimeAway', 'ill', 5), after = app.get('settings.timeAway');
  assert.equal(after['2026-01-01'], undefined);
  await app.call('undoTimeAway', before, after);
  assert.deepEqual(app.get('settings.timeAway'), many);
});
