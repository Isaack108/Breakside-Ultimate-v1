'use strict';
// Plan's month and an event's page: what each day says, which events are listed, and what adding, changing and deleting an event
// saves. npm run check:motion taps through the pages.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const day = n => '2026-03-' + String(n).padStart(2, '0'), MON = day(16), WED = day(18), MARCH = day(1);
const LIMITS = { areas: { speed: 'skip' }, skipEx: [], note: '', since: MON };
const EVENT = { id: 'ev_1', name: 'Regionals', type: 'Tournament', start: day(28), end: day(29), prepDays: 3, recoveryDays: 2, pointLength: null };
const open = ({ now = WED, events = [EVENT], seed = {}, ...settings } = {}) => openApp({ now: now + 'T12:00', seed: { settings2: { tier: 'build', foundationStart: '2025-10-02', buildSince: '2026-01-01', seasonsSince: '2026-01-01', ...settings }, events, ...seed } });
const words = html => html.replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
// What Plan's month and an event's page draw.
async function draw(app, month = MARCH){
  app.run('root.querySelector = (real => sel => /^#(?:plan-month|event-around)$/.test(sel) ? ((globalThis.boxes ||= {})[sel] ||= real(sel)) : real(sel))(root.querySelector), 0', 'root');
  app.set('calMonthAnchor', month);
  await app.call('renderMonth');
  return app.run('globalThis.boxes["#plan-month"].innerHTML', 'renderMonth');
}
const cellOf = (html, date) => html.match(new RegExp('<button type="button" class="([^"]*)" id="month-' + date + '".*?</button>'));
const keyOf = html => Array.from((html.match(/<div class="month-key".*?<\/div>/) || [''])[0].matchAll(/<\/(?:svg|i)>([^<]+)<\/span>/g), m => m[1]);
// An event's page, without the browser: what is typed, and the main button.
function eventPage(app, id = 'new'){
  app.run('(pages = [{ name: "event", y: 0, day: todayStr, on: null, id: ' + JSON.stringify(id) + ' }], 0)', 'openPage');
  app.call('renderEvent');
  return {
    answer: change => app.call('answer', change), now: () => app.get('eventDraft').now, save: () => app.call('saveEvent')
  };
}
const toasts = app => { app.run('globalThis.said = [], toast = text => { said.push(text); }, 0', 'toast'); return () => app.run('globalThis.said', 'toast'); };

// ---------- a day ----------
test('a day of the month says what it is, and a practice shows even where a rest-up or recovery plans the day', async () => {
  const app = await open({ seed: { ['daystatus2:' + day(17)]: { level: 3, kind: 'practice', off: false }, ['daystatus2:' + day(22)]: { level: 4, kind: 'game', off: false }, ['daystatus2:' + day(20)]: { level: 0, off: true },
    ['daystatus2:' + day(26)]: { level: 2, kind: 'practice', off: false }, ['daystatus2:' + day(27)]: { level: 0, off: true }, ['daystatus2:' + day(28)]: { level: 3, kind: 'practice', off: false } } });
  await draw(app);
  const is = n => { const d = app.call('monthDay', day(n)); return [d.is, d.onPath]; };
  for(const [n, want] of [[17, 'practice', false], [18, '', false], [20, 'off', false], [22, 'game', false], [24, '', false], [25, 'taper', true], [26, 'practice', true], [27, 'off', true], [28, 'event', true], [30, 'recovery', true], [31, 'recovery', true]].map(([n, ...w]) => [n, w])) assert.deepEqual(is(n), want, 'March ' + n);
  const says = n => app.call('monthDay', day(n)).says;
  assert.equal(says(18), 'Wednesday, March 18, today');
  assert.equal(says(17), 'Tuesday, March 17, Practice, Medium intensity, done');
  assert.equal(says(26), 'Thursday, March 26, Practice, Light intensity, Resting up for Regionals, 2 days to go');
  assert.equal(says(28), 'Saturday, March 28, Tournament: Regionals');
});

test('a finished day says how it went, and one that owed nothing says nothing', async () => {
  const app = await open({ seed: { compliance: Object.fromEntries([['09', 'complete', 3, 3], ['10', 'played', 0, 0], ['11', 'partial', 1, 3], ['12', 'missed', 0, 3], ['13', 'none', 0, 0], ['14', 'external', 0, 0]].map(([n, status, d, p]) => ['2026-03-' + n, { status, d, p }])) } });
  assert.deepEqual([9, 10, 11, 12, 13, 14].map(n => app.call('monthDay', day(n)).result), ['done', 'done', 'partly', 'missed', '', '']);
});

test('a main event has the path under all of its rest-up, not only the last days', async () => {
  const app = await open({ events: [{ ...EVENT, main: true }] });
  assert.deepEqual([17, 18, 27, 28].map(n => app.call('monthDay', day(n)).onPath), [false, true, true, true]);
  assert.match(app.call('monthDay', day(18)).says, /Resting up for Regionals, 10 days to go/);
});

test('the bandage is on the same days as in the week', async () => {
  const seed = { ['daystatus2:' + day(20)]: { level: 0, off: true }, ['daystatus2:' + day(24)]: { level: 3, kind: 'practice', off: false } };
  const app = await open({ limits: LIMITS, seed }), html = await draw(app);
  let some = 0, none = 0;
  for(const monday of [MON, day(23)]) for(const d of (await app.openWeek(monday)).days){
    app.call('annotateRows', d, d.rows);
    const { limited } = app.call('dayInWords', d, d.rows);
    assert.equal(/within your injury limits/.test(cellOf(html, d.dateStr)[0]), limited, d.dateStr);
    if(limited) some++; else none++;
  }
  assert.ok(some > 3 && none > 3);
  assert.match(html, /id="status-month-injury"/);
  const past = await draw(app, '2026-02-01');
  assert.doesNotMatch(past, /within your injury limits|month-injury/, 'limits are for today on');
  assert.doesNotMatch(await draw(await open()), /month-injury|bandage/);
});

test('without limits the month plans nothing, and with them only from this week on', async () => {
  const plansFor = async options => {
    const app = await open(options);
    app.run('globalThis.planned = [], loadWeekData = (real => m => { planned.push(m); return real(m); })(loadWeekData), 0', 'loadWeekData');
    await draw(app);
    return app.run('globalThis.planned', 'loadWeekData');
  };
  assert.deepEqual(await plansFor({}), []);
  assert.deepEqual(await plansFor({ limits: LIMITS }), [MON, day(23), day(30)]);
});

// ---------- the month ----------
test('the month has every day once under its weekday, today marked, and one main button', async () => {
  const app = await open(), html = await draw(app);
  assert.deepEqual(Array.from(html.matchAll(/data-day="(.*?)"/g), m => m[1]), Array.from({ length: 31 }, (_, i) => day(i + 1)));
  assert.equal(html.match(/<i><\/i>/g).length, 6, 'March 2026 starts on a Sunday');
  assert.deepEqual(Array.from(html.matchAll(/id="month-([\d-]+)"[^>]*aria-current="date"/g), m => m[1]), [WED]);
  assert.equal(html.split('button main').length, 2);
  assert.doesNotMatch(html, /This month<|undefined|NaN|Invalid/);
  const next = await draw(app, '2026-04-01');
  assert.match(words(next), /2026 This month April/);
  assert.doesNotMatch(next, /aria-current/);
});

test('the key names only what is in the month', async () => {
  const app = await open({ seed: { ['daystatus2:' + day(17)]: { level: 3, kind: 'practice', off: false }, compliance: { [day(12)]: { status: 'missed', d: 0, p: 3 } } } });
  assert.deepEqual(keyOf(await draw(app)), ['Practice', 'Event', 'Resting up', 'Recovery', 'Done', 'Missed']);
  assert.deepEqual(keyOf(await draw(app, '2026-05-01')), []);
});

test('a path or a band that goes on into the next month is not closed off at its edge', async () => {
  const app = await open({ events: [{ ...EVENT, start: day(31), end: '2026-04-01' }] });
  assert.doesNotMatch(cellOf(await draw(app), day(31))[1], /event-end|path-end/);
  assert.match(cellOf(await draw(app, '2026-04-01'), '2026-04-01')[1], /event-end/);
  assert.doesNotMatch(cellOf(await draw(app, '2026-04-01'), '2026-04-01')[1], /event-start|path-start/);
});

// ---------- the events in it ----------
test('coming up lists what is not over yet, soonest first, and a past event is in its own month', async () => {
  const late = { ...EVENT, id: 'late', name: 'Nationals', start: '2026-05-02', end: '2026-05-03', main: true }, over = { ...EVENT, id: 'over', name: 'Fools', start: day(7), end: day(8) }, healing = { ...EVENT, id: 'healing', name: 'Warmup', start: MON, end: day(17) };
  const app = await open({ events: [late, EVENT, over, healing] }), ids = month => { const { coming, past } = app.call('eventsFor', month); return [coming.map(e => e.id), past.map(e => e.id)]; };
  assert.deepEqual(ids(MARCH), [['healing', 'ev_1', 'late'], ['over']]);
  assert.deepEqual(ids('2026-04-01'), [['healing', 'ev_1', 'late'], []]);
  assert.match(words(await draw(app)), /Coming up.*Tournament, Mar 28 – 29 Regionals Rest up from Wed, Mar 25 10 days.*Main event, rest up from Wed, Apr 22 45 days.*Earlier in March.*Fools/);
  app.setClock('2026-04-08T12:00'); app.run('setToday(new Date())', 'setToday');
  const html = words(await draw(app));
  assert.ok(html.indexOf('In March') < html.indexOf('Coming up'), 'a month that is over starts with what was in it');
});

test('an event says where it stands', async () => {
  const app = await open(), says = ev => app.call('eventSays', { ...EVENT, ...ev });
  assert.equal(says({}), 'Rest up from Wed, Mar 25');
  assert.equal(says({ main: true }), 'Main event, resting up now');
  assert.equal(says({ start: day(20), end: day(20) }), 'Resting up now');
  assert.equal(says({ prepDays: 0 }), '');
  assert.equal(says({ start: day(17), end: day(19) }), 'On now, day 2 of 3');
  assert.equal(says({ start: WED, end: WED }), 'Today');
  assert.equal(says({ start: MON, end: day(17) }), 'Recover until Thu, Mar 19');
  assert.equal(says({ start: day(7), end: day(8) }), '');
});

test('an event name is shown as text, and two main events too close say so on their rows', async () => {
  const app = await open({ events: [{ ...EVENT, name: '<img src=x>', main: true }, { ...EVENT, id: 'b', name: 'Second', start: '2026-04-11', end: '2026-04-12', main: true }] }), html = await draw(app);
  assert.doesNotMatch(html, /<img/);
  assert.equal(html.match(/five weeks between them/g).length, 2);
});

// ---------- adding one ----------
test('a name and a first day are enough, and the event is saved as the version before this one saved it', async () => {
  const app = await open({ events: [] }), page = eventPage(app);
  page.answer({ name: '  Fall Tryouts ' }); page.answer({ start: day(28) });
  assert.equal(page.now().end, day(28));
  await page.save();
  const [ev] = app.stored('events');
  assert.match(ev.id, /^ev_\d+$/);
  assert.deepEqual({ ...ev, id: '' }, { id: '', name: 'Fall Tryouts', type: 'Tournament', start: day(28), end: day(28), prepDays: 3, recoveryDays: 2, pointLength: null });
  assert.equal(app.call('activePanel'), 'day', 'the page is closed');
  assert.equal(app.get('calMonthAnchor'), MARCH);
});

test('a main event rests as long as its stage says, unless the player picks another length', async () => {
  for(const [tier, usual, picked] of [['build', 10, 14], ['foundation', 7, 5]]){
    const app = await open({ events: [], tier }), page = eventPage(app);
    page.answer({ name: 'Nationals' }); page.answer({ start: '2026-04-18' }); page.answer({ main: true });
    assert.equal(page.now().rest, usual);
    await page.save();
    assert.deepEqual([app.stored('events')[0].main, app.stored('events')[0].prepDays, app.stored('events')[0].taperDays], [true, 3, undefined]);
    const id = app.stored('events')[0].id, again = eventPage(app, id);
    again.answer({ rest: picked }); await again.save();
    assert.deepEqual([app.stored('events')[0].prepDays, app.stored('events')[0].taperDays], [3, picked], tier);
  }
});

test('what can\'t be right is refused, with why', async () => {
  const main = { ...EVENT, id: 'm', name: 'Nationals', start: '2026-04-18', end: '2026-04-19', main: true };
  const cases = [
    [{}, /Give it a name/], [{ name: '   ', start: day(28) }, /Give it a name/], [{ name: 'A' }, /Pick the first day/], [{ name: 'A', start: day(28), end: day(27) }, /on or after the first day/],
    [{ name: 'A', start: day(1), end: day(23) }, /longer than three weeks/], [{ name: 'A', start: day(28), end: day(28), main: true }, /five weeks between them, and Nationals/]
  ];
  for(const [answers, why] of cases){
    const app = await open({ events: [main] }), said = toasts(app), page = eventPage(app);
    for(const [k, v] of Object.entries(answers)) page.answer({ [k]: v });
    await page.save();
    assert.match(said().join(' '), why);
    assert.equal(app.get('events').length, 1);
  }
});

test('two quick taps add one event', async () => {
  const app = await open({ events: [] }), page = eventPage(app);
  page.answer({ name: 'A' }); page.answer({ start: day(28) });
  await Promise.all([page.save(), page.save()]);
  await page.save();
  assert.equal(app.stored('events').length, 1);
});

// ---------- changing one ----------
test('a changed event keeps its id and everything that wasn\'t touched', async () => {
  const old = { ...EVENT, prepDays: 5, taperDays: 9, extra: 'from a later version' }, app = await open({ events: [old] }), page = eventPage(app, 'ev_1');
  assert.equal(page.now().rest, 5, 'the length an earlier version gave it');
  page.answer({ name: 'Mid-Atlantic Regionals' });
  await page.save();
  assert.deepEqual(app.stored('events'), [{ ...old, name: 'Mid-Atlantic Regionals' }]);
});

test('a main event from an earlier version can rest for less, and be a normal one again', async () => {
  const app = await open({ events: [{ ...EVENT, start: '2026-04-18', end: '2026-04-19', main: true, prepDays: 12 }] }), page = eventPage(app, 'ev_1');
  assert.equal(page.now().rest, 12);
  page.answer({ rest: 7 }); await page.save();
  assert.equal(app.call('taperLength', app.get('events')[0]), 7);
  const again = eventPage(app, 'ev_1');
  again.answer({ main: false }); assert.equal(again.now().rest, 3); await again.save();
  assert.deepEqual([app.stored('events')[0].main, app.stored('events')[0].prepDays, 'taperDays' in app.stored('events')[0]], [false, 3, false]);
});

test('an event that moves keeps its length, and trying the other importance gives back the rest it had', async () => {
  const app = await open({ events: [{ ...EVENT, prepDays: 1 }] }), page = eventPage(app, 'ev_1');
  page.answer({ start: '2026-04-04' });
  assert.equal(page.now().end, '2026-04-05');
  page.answer({ main: true }); page.answer({ main: false });
  assert.equal(page.now().rest, 1);
});

test('a name can be put right on a main event that breaks the rule already, but not its dates', async () => {
  const other = { ...EVENT, id: 'b', name: 'Second', start: '2026-04-11', end: '2026-04-12', main: true };
  const app = await open({ events: [{ ...EVENT, main: true }, other] }), page = eventPage(app, 'ev_1');
  page.answer({ name: 'Renamed' }); await page.save();
  assert.equal(app.stored('events')[0].name, 'Renamed');
  const again = eventPage(app, 'ev_1');
  again.answer({ start: day(29) }); await again.save();
  assert.equal(app.stored('events')[0].start, day(28));
});

test('what another device changed meanwhile stays, except what the player changed too', async () => {
  const app = await open(), page = eventPage(app, 'ev_1');
  page.answer({ name: 'Mine' });
  app.set('events', [{ ...EVENT, name: 'Theirs', recoveryDays: 5, main: true }]);
  app.call('renderEvent');
  assert.deepEqual([page.now().name, page.now().recovery, page.now().main, page.now().rest], ['Mine', 5, true, 10]);
  await page.save();
  assert.deepEqual(app.stored('events'), [{ ...EVENT, name: 'Mine', recoveryDays: 5, main: true }]);
});

test('an event deleted on another device closes its page and stays deleted', async () => {
  const app = await open(), said = toasts(app), page = eventPage(app, 'ev_1');
  page.answer({ name: 'Mine' });
  app.set('events', []);
  app.call('renderEvent');
  assert.equal(app.call('activePanel'), 'day');
  assert.match(said().join(' '), /Regionals was deleted/);
  await page.save();
  assert.deepEqual(app.get('events'), []);
});

test('leaving a changed event says that it isn\'t saved and keeps it, and an unchanged one says nothing', async () => {
  const app = await open(), said = toasts(app), page = eventPage(app, 'ev_1');
  app.run('goBack()', 'goBack');
  assert.deepEqual(said(), []);
  eventPage(app, 'ev_1'); page.answer({ name: 'Renamed' });
  app.run('goBack()', 'goBack');
  assert.match(said().join(' '), /Renamed isn't saved/);
  assert.equal(app.stored('events')[0].name, 'Regionals');
  eventPage(app, 'ev_1');
  assert.equal(page.now().name, 'Renamed');
});

// ---------- one that has begun, or is over ----------
test('what has been played or rested stays: only what is ahead can change', async () => {
  const at = async now => { const app = await open({ now }); return app.call('openAnswers', EVENT); };
  assert.deepEqual(await at(day(27)), { begun: false, over: false, healing: false, least: 0 });
  assert.deepEqual(await at(day(28)), { begun: true, over: false, healing: false, least: 0 });
  assert.deepEqual(await at(day(30)), { begun: true, over: true, healing: true, least: 1 });
  assert.deepEqual(await at('2026-04-01'), { begun: true, over: true, healing: false, least: 0 });
  const app = await open({ now: day(29), events: [{ ...EVENT, end: day(30) }] }), page = eventPage(app, 'ev_1');
  page.answer({ end: day(27) }); await page.save();
  assert.equal(page.now().end, day(29), 'it ends today at the earliest');
  assert.equal(app.stored('events')[0].end, day(30), 'and the page shows that before it is saved');
});

test('a draft left open while its event begins or ends can\'t change what was played or rested', async () => {
  const TWO = { ...EVENT, end: day(30) };
  for(const [now, change, want] of [
    [day(29), { start: '2026-04-04' }, {}], [day(29), { main: true }, {}], [day(29), { end: day(28) }, { end: day(29) }], [day(31), { end: day(28) }, {}], [day(31), { recovery: 0 }, { recoveryDays: 1 }], ['2026-04-06', { recovery: 9 }, {}]
  ]) for(const seen of [true, false]){   // whether the page was drawn again before the tap
    const app = await open({ now: day(27), events: [TWO] }), said = toasts(app), page = eventPage(app, 'ev_1'), about = now + ' ' + JSON.stringify(change);
    page.answer({ ...change, name: 'Renamed' });
    app.call('setToday', new Date(now + 'T09:00'));
    if(seen) app.call('renderEvent');
    else { await page.save(); assert.deepEqual(app.stored('events'), [TWO], about + ': not saved before the page says so'); }
    assert.match(said().join(' '), /has begun since/, about);
    await page.save();
    assert.deepEqual(app.stored('events'), [{ ...TWO, ...want, name: 'Renamed' }], about);
  }
});

test('a main event under way can go on for a day, however close the next one is', async () => {
  const app = await open({ now: day(29), events: [{ ...EVENT, main: true }, { ...EVENT, id: 'b', name: 'Second', start: '2026-05-03', end: '2026-05-04', main: true }] }), page = eventPage(app, 'ev_1');
  page.answer({ end: day(30) }); await page.save();
  assert.equal(app.stored('events')[0].end, day(30));
});

test('each event keeps its own draft', async () => {
  const app = await open(), said = toasts(app), page = eventPage(app);
  page.answer({ name: 'Nationals', start: '2026-05-20' });
  app.run('goBack()', 'goBack');
  eventPage(app, 'ev_1'); page.answer({ name: 'Renamed' });
  app.call('turnToEvent', 'new');
  assert.deepEqual([page.now().name, page.now().start], ['Nationals', '2026-05-20']);
  assert.match(said().join(' '), /Nationals isn't saved.*Renamed isn't saved/);
  await page.save();
  assert.deepEqual(app.stored('events').map(e => e.name), ['Regionals', 'Nationals']);
  eventPage(app, 'ev_1');
  assert.equal(page.now().name, 'Renamed');
});

test('a day that is over can be picked, and the page says that it stays', async () => {
  const app = await open(), page = eventPage(app, 'ev_1'), around = () => words(app.call('aroundHtml', 'ev_1', app.call('openAnswers', EVENT)));
  assert.doesNotMatch(around(), /Once saved/);
  page.answer({ start: day(1) }); assert.match(around(), /These dates are over\. Once saved, they can't be changed/);
  page.answer({ start: WED }); assert.match(around(), /It has begun on these dates\. Once saved, its first day can't be changed/);
});

test('saving goes to an event\'s month only when it moved', async () => {
  for(const [change, want] of [[{ name: 'Renamed' }, MARCH], [{ start: '2026-05-09' }, '2026-05-01']]){
    const app = await open({ events: [{ ...EVENT, start: '2026-04-28', end: '2026-04-29' }] }), page = eventPage(app, 'ev_1');
    app.set('calMonthAnchor', MARCH); page.answer(change); await page.save();
    assert.equal(app.get('calMonthAnchor'), want);
  }
});

test('no change the page allows to an event that has begun turns a day behind the player into a missed one', async () => {
  for(const [now, changes] of [[day(29), [{ end: day(29) }, { recovery: 0 }, { recovery: 14 }, { name: 'X' }]], [day(31), [{ recovery: 2 }, { recovery: 9 }, { type: 'Camp' }, { point: 60 }]], ['2026-04-06', [{ name: 'X' }, { point: 60 }]]]){
    for(const change of changes){
      const app = await open({ now, events: [{ ...EVENT, end: now === day(29) ? day(30) : day(29) }], plansSince: '2026-01-05' });
      const scores = async () => { for(const m of [day(23), day(30)]) if(m <= now) await app.openWeek(m); return Object.fromEntries(Array.from({ length: 10 }, (_, i) => app.call('addDays', day(23), i)).filter(d => d < now).map(d => [d, (app.call('scoreOn', d) || {}).status || null])); };
      const was = await scores(), page = eventPage(app, 'ev_1');
      page.answer(change); await page.save();
      assert.deepEqual(await scores(), was, now + ' ' + JSON.stringify(change));
    }
  }
});

test('the point length is asked once an event has begun, and changes the setting only when it is typed', async () => {
  const app = await open({ now: day(30), avgPointLength: 40, events: [{ ...EVENT, pointLength: 70 }] }), page = eventPage(app, 'ev_1');
  page.answer({ name: 'Renamed' }); await page.save();
  assert.equal(app.get('settings').avgPointLength, 40);
  const again = eventPage(app, 'ev_1');
  again.answer({ point: 55 }); await again.save();
  assert.deepEqual([app.get('settings').avgPointLength, app.stored('events')[0].pointLength], [55, 55]);
});

// ---------- deleting one ----------
test('an event ahead is deleted at once with an Undo, and one that was rested or played for asks first', async () => {
  const ahead = await open(), said = toasts(ahead);
  eventPage(ahead, 'ev_1');
  ahead.run('globalThis.asked = 0, choose = async () => { asked++; return false; }, 0', 'choose');
  await ahead.call('deleteEvent', 'ev_1');
  assert.deepEqual([ahead.stored('events'), ahead.run('globalThis.asked', 'choose')], [[], 0]);
  assert.match(said().join(' '), /Deleted Regionals\. Tap here to undo/);
  for(const now of [day(26), day(28), '2026-04-10']){
    const app = await open({ now });
    eventPage(app, 'ev_1');
    app.run('globalThis.asked = [], choose = async (title, body) => { asked.push(title + body); return false; }, 0', 'choose');
    await app.call('deleteEvent', 'ev_1');
    assert.match(app.run('globalThis.asked', 'choose').join(' '), /Delete Regionals\?.*turn into missed.*can't be undone/, now);
    assert.equal(app.get('events').length, 1, now + ': kept');
  }
});

test('Undo puts a deleted event back as it was, and the week is planned as before', async () => {
  const app = await open({ now: day(23) }), plan = async () => (await app.openWeek(day(23))).days.map(d => d.rows.map(r => r.ex.id + r.vol).join());
  const was = await plan();
  app.run('globalThis.undo = null, offerUndo = (said, back) => { undo = back; }, 0', 'offerUndo');
  eventPage(app, 'ev_1');
  await app.call('deleteEvent', 'ev_1');
  assert.notDeepEqual(await plan(), was);
  await app.run('globalThis.undo().then(() => 0), 0', 'offerUndo');
  await new Promise(setImmediate);
  assert.deepEqual(app.stored('events'), [EVENT]);
  assert.deepEqual(await plan(), was);
});

// ---------- what the plan does ----------
test('a normal event from an earlier version says how long it rests', async () => {
  for(const [prepDays, want] of [[4, /Normal event You rest up for 4 days before it/], [1, /Normal event You rest up for up to 3 days before it/]]){
    const app = await open({ events: [{ ...EVENT, prepDays }] });
    eventPage(app, 'ev_1');
    assert.match(words(app.call('aroundHtml', 'ev_1', app.call('openAnswers', EVENT))), want);
  }
});

test('the event page says what the plan does around it, and only what always holds', async () => {
  const app = await open(), stops = (a, begun) => app.call('planAround', { ...app.get('NEW_EVENT'), start: day(28), end: day(29), ...a }, begun).map(s => s.slice(1));
  assert.deepEqual(stops({}), [['Rest up', day(25), day(27), 'No lifts or hard work, so you arrive fresh.', ''], ['Tournament', day(28), day(29), 'Only a warm-up and easy mobility in the plan.'], ['Recover', day(30), day(31), 'Easy mobility in the plan, and a warm-up if you practice.']]);
  const [rest] = stops({ rest: 9, main: true });
  assert.deepEqual([rest[1], rest[2]], [day(19), day(27)]);
  assert.match(rest[3], /About half the sets\. From Wed, Mar 25, no lifts or hard work/);
  assert.match(rest[4], /Ask your captain to shorten practice, and don't add sessions/);
  assert.equal(stops({ rest: 14, main: true })[0][1], WED, 'added late, it starts today');
  assert.deepEqual(stops({ rest: 0, recovery: 0 }).map(s => s[0]), ['Tournament']);
  assert.deepEqual(stops({}, true).map(s => s[0]), ['Tournament', 'Recover']);
});

test('the days around an event hold what its page says', async () => {
  const app = await open({ now: day(23) }), days = (await app.openWeek(day(23))).days.concat((await app.openWeek(day(30))).days), colors = date => new Set(days.find(d => d.dateStr === date).rows.map(r => r.color));
  for(const n of [25, 26, 27, 28, 29, 30, 31]) for(const hard of ['orange', 'blue']) assert.ok(!colors(day(n)).has(hard), n + ' ' + hard);
  for(const n of [30, 31]) assert.deepEqual([...colors(day(n))], ['green'], 'March ' + n);
  const none = await open({ now: day(23), events: [{ ...EVENT, prepDays: 0 }] }), week = (await none.openWeek(day(23))).days;
  for(const n of [26, 27]) assert.ok(!week.find(d => d.dateStr === day(n)).rows.some(r => r.color === 'orange'), 'no lifts in the two days before, even without a rest-up');
});

// ---------- where the player is ----------
test('Back from a day returns to the month of the day that is open', async () => {
  const app = await open();
  await app.call('showTab', 'plan', 'month');
  app.run("openPage('date', '2026-03-31')", 'openPage');
  await app.call('turnTo', '2026-04-01');
  assert.equal(app.get('calMonthAnchor'), '2026-04-01');
  app.run('goBack()', 'goBack');
  assert.deepEqual([app.call('activePanel'), app.get('calMonthAnchor')], ['month', '2026-04-01']);
});

test('an event page never moves the week under it, over midnight neither', async () => {
  const app = await open({ now: day(22) });
  await app.call('showTab', 'plan', 'month');
  app.run("openPage('event', null, 'ev_1')", 'openPage');
  assert.deepEqual([app.get('weekAnchor'), app.call('datedPage')], [MON, null]);
  app.setClock(day(23) + 'T00:01');
  await app.noticeNewDay();
  assert.deepEqual([app.get('weekAnchor'), app.call('activePanel')], [day(23), 'event']);
});

test('the month moves on at the end of it, unless a day in another one is open', async () => {
  for(const [openDay, want] of [[null, '2026-04-01'], [day(12), MARCH]]){
    const app = await open({ now: day(31) });
    await app.call('showTab', 'plan', 'month');
    if(openDay) app.run('openPage("date", "' + openDay + '")', 'openPage');
    app.setClock('2026-04-01T00:01');
    await app.noticeNewDay();
    assert.equal(app.get('calMonthAnchor'), want);
  }
});
