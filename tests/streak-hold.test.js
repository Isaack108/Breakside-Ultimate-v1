'use strict';
// The streak on screen: it is on hold, never shown as broken, until the player has said what kept them away, and a week
// is celebrated once. The rules are in docs/training-principles.md ("Streak and training score").

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const START = '2026-01-05';   // a Monday
const add = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Nothing says since when ticks are kept, so the app takes the scores as they are.
const LONG_AGO = { foundationStart: '2025-11-03' };
const NOTHING = { p: 0, d: 0, status: 'none', op: 0, od: 0, sp: 0, sd: 0, vp: 0, vd: 0 };
const lifts = d => ({ ...NOTHING, p: 4, d, status: d === 4 ? 'complete' : 'missed', op: 4, od: d });
const PLAYED = { ...NOTHING, p: 2, d: 2, status: 'played', vp: 2 };   // with a warm-up nobody ticked
// Lifts on Monday, Tuesday, Thursday and Saturday, and the other three days free.
const WEEKDAYS = [0, 1, 3, 5];
// Six weeks done, and then `away` days with nothing ticked before today. `practices` are days ago with one nobody ticked.
async function back(away, { practices = [], more = {}, days: change, now } = {}){
  const today = now || add(START, 42 + away), saved = {};
  for(let i = 0; add(START, i) < today; i++) saved[add(START, i)] = WEEKDAYS.includes(i % 7) ? lifts(i < 42 ? 4 : 0) : { ...NOTHING };
  practices.forEach(n => { saved[add(today, -n)] = { ...PLAYED }; });
  // The day before the time away is a day trained, so that it is as long as it says.
  saved[add(START, 41)] = lifts(4);
  if(change) change(saved, today);
  const app = await openApp({ now: today + 'T09:00', seed: { settings2: LONG_AGO, progressionStart: '2025-11-03', compliance: saved, ...more } });
  app.set('progressionStart', '2025-11-03');
  app.set('compliance', saved);
  for(const date of Object.keys(saved)) await app.call('loadReadiness', date);
  app.call('clearProgressionMemo');
  return { app, today };
}
const read = async (app, code) => {
  const data = await app.openWeek(app.call('mondayOf', app.get('todayStr')));
  return app.call(code, { dates: data.days.map(d => d.dateStr), week: data, rowsByDate: data.rowsByDate });
};
const streak = app => read(app, 'streakNow'), hold = app => read(app, 'streakHold');
const goTo = async (app, date) => { app.setClock(date + 'T09:00'); await app.noticeNewDay(); };
const WHYS = ['trained', 'partly', 'rested', 'ill', 'injured'];

// ---------- when it is on hold ----------
test('after a week with nothing ticked the streak is on hold, and any answer brings it back', async () => {
  for(const why of WHYS){
    const { app } = await back(7);
    assert.equal(app.call('timeAwayToday').ask, true);
    assert.equal((await hold(app)).why, 'ask');
    await app.call('saveTimeAway', why, null);
    assert.equal(await hold(app), null, why);
    assert.equal(await streak(app), 6, why);
  }
});

test('practices on the calendar that nobody ticked no longer put the question off for two weeks', async () => {
  const practices = [1, 3, 5, 7];
  for(const [away, ask] of [[6, false], [7, true], [9, true]]){
    const { app } = await back(away, { practices: practices.filter(n => n <= away) });
    assert.equal(app.call('timeAwayToday').ask, ask, away + ' days');
    if(ask) assert.equal(app.call('timeAwayToday').away, away);
  }
});

test('saying how hard a practice was is enough to know that the player was there', async () => {
  const { app, today } = await back(9, { practices: [1, 3, 5, 7] });
  await app.call('saveEffort', add(today, -3), 6);
  assert.equal(app.call('timeAwayToday').ask, false);
});

test('before an answer nothing in the plan changes, and after one the first day back is eased as by any short gap', async () => {
  const { app } = await back(8, { practices: [1, 3, 6] });
  const backs = async () => (await app.openWeek(app.get('todayStr'))).days.filter(d => d.back && d.back.level).map(d => d.back.level);
  const plan = async () => JSON.stringify((await app.openWeek(app.get('todayStr'))).rowsByDate);
  const before = await plan();
  assert.deepEqual(await backs(), []);
  await app.call('saveTimeAway', 'trained', null);
  assert.equal(await plan(), before, 'someone who kept training');
  await app.call('undoTimeAway', {}, app.get('settings.timeAway'));
  await app.call('saveTimeAway', 'rested', null);
  assert.deepEqual(await backs(), ['lighter']);
  await app.call('undoTimeAway', {}, app.get('settings.timeAway'));
  await app.call('saveTimeAway', 'ill', null);
  assert.deepEqual(await backs(), ['easy', 'lighter']);
});

test('an answer keeps the question away for two weeks, as before', async () => {
  const { app, today } = await back(7, { practices: [2, 5] });
  await app.call('saveTimeAway', 'trained', null);
  await app.setGame(add(today, 3), 3, 'practice');
  for(const [n, ask] of [[7, false], [13, false], [14, true]]){
    await goTo(app, add(today, n));
    assert.equal(app.call('timeAwayToday').ask, ask, n + ' days later');
  }
});

test('ticking something without answering leaves it on hold, and a late answer still counts', async () => {
  for(const why of WHYS){
    const { app, today } = await back(9);
    await app.tick(today);
    assert.equal((await hold(app)).why, 'ask', 'still the same day');
    await app.liveThrough(add(today, 1), add(today, 2), () => true);
    await goTo(app, add(today, 3));
    assert.equal(app.call('timeAwayToday').ask, false);
    assert.deepEqual(await hold(app), { why: 'spell', on: today, also: [] });
    await app.call('saveSpellAnswer', why, { on: today });
    assert.equal(await hold(app), null, why);
    assert.ok(await streak(app) >= 6, why);
    assert.equal(app.get('settings.timeAway')[today].why, why, 'saved where every version reads it');
  }
});

test('ill or injured, said after training again, eases the plan from today, and Undo takes all of it back', async () => {
  const late = async (why, days = 3) => {
    const { app, today } = await back(9);
    await app.liveThrough(today, add(today, days - 1), () => true);
    await goTo(app, add(today, days));
    const { before } = await app.call('saveSpellAnswer', why, { on: today });
    return { app, today, before, back: app.call('timeAwayToday').back, now: app.get('todayStr') };
  };
  const ill = await late('ill');
  assert.equal(ill.back.level, 'easy');
  assert.equal((await late('injured')).back.hurt, true);
  assert.equal((await late('injured', 20)).back.hurt, true);
  assert.equal((await late('ill', 20)).back, null, 'an illness that is long over changes only the count');
  await ill.app.call('undoTimeAway', ill.before, ill.app.get('settings.timeAway'));
  assert.deepEqual(ill.app.get('settings.timeAway') || {}, {});
  assert.deepEqual(await hold(ill.app), { why: 'spell', on: ill.today, also: [] });
});

test('"I kept training" in the panel never ends a return under way', async () => {
  const { app, today } = await back(30);
  await app.liveThrough(today, add(today, 1), () => true);
  await goTo(app, add(today, 2));
  const before = app.call('timeAwayToday').back;
  assert.equal(before.share, 0.5);
  await app.call('saveSpellAnswer', 'trained', await hold(app));
  assert.deepEqual(app.call('timeAwayToday').back, before);
  assert.equal(await hold(app), null);
});

test('it stays on hold until there is an answer, however long that takes', async () => {
  const { app, today } = await back(9);
  await app.liveThrough(today, add(today, 40), () => true);
  await goTo(app, add(today, 41));
  assert.deepEqual(await hold(app), { why: 'spell', on: today, also: [] });
  await app.call('saveSpellAnswer', 'rested', { on: today });
  assert.ok(await streak(app) >= 10);
});

test('one activity or an effort answer in between doesn\'t split the time away', async () => {
  const { app, today } = await back(10, { more: { activities: [{ id: 'a', date: add(START, 47), type: 'Easy bike', min: 30 }] } });
  await app.tick(today);
  await goTo(app, add(today, 1));
  assert.deepEqual(await hold(app), { why: 'spell', on: today, also: [] });
});

test('with several gaps it asks about the latest one that matters, one at a time', async () => {
  // Six weeks, a week of nothing, a week on plan, a week of nothing, and trained since Monday.
  const { app, today } = await back(28, { days: saved => { for(let i = 42; i < 70; i++) if(saved[add(START, i)].p) saved[add(START, i)] = lifts(i < 49 || (i >= 56 && i < 63) ? 0 : 4); } });
  assert.deepEqual(await hold(app), { why: 'spell', on: add(START, 63), also: [] });
  await app.call('saveSpellAnswer', 'rested', { on: add(START, 63) });
  assert.deepEqual(await hold(app), { why: 'spell', on: add(START, 49), also: [] });
  await app.call('saveSpellAnswer', 'rested', { on: add(START, 49) });
  assert.equal(await hold(app), null);
  assert.equal(await streak(app), 8);
  assert.ok(today);
});

test('it is on hold only when an answer can help', async () => {
  // Training days missed here and there, and trained in between.
  const lazy = await back(7, { days: saved => { for(const i of [43, 45, 47]) saved[add(START, i)] = lifts(i === 45 || i === 43 ? 0 : 4); saved[add(START, 42)] = lifts(4); saved[add(START, 44)] = { ...lifts(4) }; } });
  assert.equal(await streak(lazy.app), 0);
  assert.equal(await hold(lazy.app), null);
  const good = await back(0);
  assert.equal(await hold(good.app), null);
  assert.equal(await streak(good.app), 6);
});

test('a week that ends in a few days of nothing is asked about before it shows as broken', async () => {
  // Trained on Monday and Tuesday, and nothing from Wednesday on.
  const { app, today } = await back(7, { days: saved => { for(const i of [42, 43]) saved[add(START, i)] = lifts(4); } });
  assert.equal(await streak(app), 0);
  assert.equal(app.call('timeAwayToday').ask, true, 'five days is time away already');
  const four = await back(7, { days: saved => { for(const i of [42, 43]) saved[add(START, i)] = lifts(4); saved[add(START, 44)] = lifts(4); } });
  assert.equal(four.app.call('timeAwayToday').ask, false);
  assert.deepEqual(await hold(four.app), { why: 'spell', on: four.today, also: [] });
  await four.app.tick(four.today);
  await goTo(four.app, add(four.today, 1));
  assert.deepEqual(await hold(four.app), { why: 'spell', on: four.today, also: [] }, 'and a tick doesn\'t take it away');
  await four.app.call('saveSpellAnswer', 'rested', { on: four.today });
  assert.equal(await streak(four.app), 7, 'the three days it had were all done');
  assert.ok(today);
});

test('nothing is said while the history loads', async () => {
  const { app } = await back(9);
  app.run('metaSet("linkedUid", "u")', 'metaSet');
  assert.equal(await hold(app), null);
  assert.equal(await streak(app), null);
});

test('the previous version eases the same first day after 7 to 13 days with practices', async () => {
  const { app, today } = await back(8, { practices: [1, 3, 6] });
  await app.call('saveTimeAway', 'rested', null);
  assert.deepEqual(app.get('settings.timeAway')[today], { why: 'rested', days: 8, asked: true });
});

// ---------- the flame ----------
test('the number burns from the second week, higher every two weeks up to ten, and is the same when ill', async () => {
  const { app } = await back(0);
  const draw = (count, unwell = false) => app.call('weeksHtml', { count, held: null, week: { days: [] } }, unwell), size = html => Number((html.match(/data-fire="(\d)"/) || [])[1] || 0);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 104].map(n => size(draw(n))), [0, 0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 5]);
  assert.deepEqual([draw(1), draw(2)].map(html => (html.match(/<svg class="flames"/g) || []).length), [0, 1]);
  assert.match(draw(7), /aria-hidden="true">.*<span data-count="weeks">7<\/span>/s, 'the number that is counted holds nothing else');
  assert.equal(size(draw(6, true)), 3);
  assert.match(draw(6, true), /class="weeks calm"/);
  assert.match(app.call('newWeekHtml', 12), /day-end-number two" data-fire="5"/);
  assert.doesNotMatch(app.call('newWeekHtml', 1), /data-fire|flames/);
  const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '../css/system.css'), 'utf8');
  const up = [1, 2, 3, 4, 5].map(n => Number(css.match(new RegExp('\\[data-fire="' + n + '"\\] \\{ --up:([\\d.]+)em'))[1]));
  assert.deepEqual(up, [...up].sort((a, b) => a - b), 'each size is taller');
});

// ---------- a week celebrated ----------
test('a celebrated week stays on the count when a practice is added to it', async () => {
  const { app, today } = await back(0);
  await app.liveThrough(today, add(today, 4), () => true);
  const sat = add(today, 5);
  await goTo(app, sat);
  await app.tick(sat); await app.tick(add(sat, 1)).catch(() => 0);
  const week = async () => (await read(app, 'thisWeek')).onPlan;
  if(!await week()) { await goTo(app, add(sat, 1)); await app.tick(add(sat, 1)); }
  assert.equal(await week(), true);
  await app.setGame(add(sat, 1), 3, 'practice');
  assert.equal(await week(), false);
  app.set('settings.weekCelebrated', today);
  assert.equal(await week(), true);
});

// ---------- what the panel says ----------
const words = html => html.replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const panel = async (app, unwell = false) => {
  const data = await app.openWeek(app.call('mondayOf', app.get('todayStr')));
  return app.call('weeksHtml', app.call('readWeeks', { dates: data.days.map(d => d.dateStr), week: data, rowsByDate: data.rowsByDate }), unwell);
};
test('the panel has the count and what each day of this week came to', async () => {
  const { app, today } = await back(0);
  await app.tick(today);
  await goTo(app, add(today, 3));
  const html = await panel(app), days = Array.from(html.matchAll(/<span class="sr-only">(.*?)<\/span>/g), m => m[1]);
  assert.match(words(html), /^6 weeks on plan/);
  assert.deepEqual(days.slice(0, 5), ['Monday: done', 'Tuesday: nothing planned', 'Wednesday: not done', 'Thursday, today: to come', 'Friday: to come']);
  assert.equal((html.match(/data-ticked="true"/g) || []).length, 2, 'a missed day looks like one to come');
  assert.doesNotMatch(html, /alert|caution|missed/);
  assert.equal(words(await panel(app, true)).endsWith('Days you are ill or hurt never count against this.'), true);
});

test('on hold it has no number and no week, and says when the player came back', async () => {
  const { app, today } = await back(9), asked = await panel(app);
  assert.equal(words(asked), 'Weeks on plan On hold Say what kept you away, and your count is back. Answer');
  assert.doesNotMatch(asked, /weeks-number|week-dots|flames/);
  await app.tick(today);
  await goTo(app, add(today, 1));
  assert.match(words(await panel(app)), /^Weeks on plan On hold You came back on \w+, Feb 25 after a few days with nothing ticked\. Say why, and your count is back\. Answer$/);
});

test('a week is new only once, only with nothing left to do in it, and never on hold', async () => {
  const { app, today } = await back(0);
  const newWeek = async a => a.call('newWeek', await read(a, 'readWeeks')), isNew = async () => !!await newWeek(app);
  for(let i = 0; i < 7; i++){
    await goTo(app, add(today, i));
    await app.tick(add(today, i));
    if(i < 3) assert.equal(await isNew(), false, 'day ' + i);
  }
  assert.equal(await isNew(), true);
  assert.equal((await newWeek(app)).words, '7 weeks on plan.');
  app.set('settings.weekCelebrated', today);
  assert.equal(await isNew(), false);
  assert.equal(await streak(app), 7);
  const held = await back(9);
  for(let i = 0; i < 5; i++){ await goTo(held.app, add(held.today, i)); await held.app.tick(add(held.today, i)); }
  assert.equal(await newWeek(held.app), null);
});

test('two gaps over the same lost days are asked about once each, and the count comes back', async () => {
  // Monday and Tuesday missed, a little on Thursday, and trained again from the next Monday on.
  const { app } = await back(21, { days: saved => {
    for(let i = 42; i < 63; i++) saved[add(START, i)] = [0, 1, 3].includes(i % 7) ? lifts(i < 44 ? 0 : 4) : { ...NOTHING };
    for(const i of [39, 40, 41]) saved[add(START, i)] = { ...NOTHING };
    saved[add(START, 45)] = { ...lifts(1), status: 'partial' };
  } });
  let asked = 0;
  for(let held; (held = await hold(app)); asked++){
    assert.ok(asked < 3, 'it asks for ever');
    await app.call('saveSpellAnswer', 'rested', held);
  }
  assert.ok(asked > 0);
  assert.ok(await streak(app) >= 8);
});

test('a practice whose effort was answered doesn\'t end what an answer covers', async () => {
  const { app, today } = await back(9, { days: saved => { saved[add(START, 46)] = { ...PLAYED }; for(const i of [42, 43, 44, 45, 47, 48]) saved[add(START, i)] = lifts(0); } });
  await app.call('saveEffort', add(START, 46), 6);
  await app.tick(today);
  await goTo(app, add(today, 1));
  const held = await hold(app);
  assert.deepEqual([held.why, held.on, held.also], ['spell', today, [add(START, 46)]]);
  await app.call('saveSpellAnswer', 'ill', held);
  assert.equal(await hold(app), null);
  assert.ok(await streak(app) >= 6);
});

test('an answer about an older gap never takes away what today\'s answer does', async () => {
  const two = async (why, days, late) => {
    const { app, today } = await back(9);
    await app.liveThrough(today, add(today, 2), () => true);
    await goTo(app, add(today, 3));
    await app.call('saveTimeAway', why, days);
    const before = app.call('timeAwayToday').back;
    await app.call('saveSpellAnswer', late, { on: today });
    return [before, app.call('timeAwayToday').back];
  };
  const [rest, both] = await two('rested', 14, 'injured');
  assert.deepEqual([rest.share, both.share, both.hurt], [0.5, 0.5, true]);
  const [ill, illHurt] = await two('ill', 0, 'injured');
  assert.deepEqual([ill.level, illHurt.level, illHurt.hurt], ['easy', 'easy', true]);
  const [hurt, hurtIll] = await two('injured', 0, 'ill');
  assert.deepEqual([hurt.hurt, hurtIll.hurt, hurtIll.level], [true, true, 'easy']);
});

test('in any history, a count is shown only when no answer about days with nothing ticked would raise it', async () => {
  let seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  let held = 0, shown = 0;
  for(let n = 0; n < 24; n++){
    let quiet = 0;
    const { app } = await back(21, { days: saved => {
      for(const date of Object.keys(saved)){
        if(quiet) quiet--; else if(random() < 0.02) quiet = 2 + Math.floor(random() * 12);
        const kind = random();
        saved[date] = kind < 0.25 ? { ...NOTHING } : kind < 0.35 ? { ...PLAYED } : lifts(!quiet && random() < 0.9 ? 4 : 0);
      }

    } });
    for(const date of Object.keys(app.get('compliance'))) if(random() < 0.05) await app.call('saveEffort', date, 6);
    let was = await streak(app), now = null, asks = 0;
    while((now = await hold(app)) && now.why === 'spell'){
      assert.ok(asks++ < 12, 'history ' + n + ' asks for ever');
      await app.call('saveSpellAnswer', 'rested', now);
      const then = await streak(app);
      assert.ok(then >= was, 'history ' + n + ': an answer costs weeks');
      was = then;
    }
    if(asks) held++; else shown++;
    if(now) continue;
    for(const { on } of app.call('untickedSpells')) await app.call('saveSpellAnswer', 'rested', { on });
    assert.equal(await streak(app), was, 'history ' + n);
  }
  assert.ok(held > 2 && shown > 2, held + ' held, ' + shown + ' shown');
});
