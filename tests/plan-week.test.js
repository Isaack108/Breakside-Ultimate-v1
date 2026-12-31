'use strict';
// Plan: what the week says about itself, a row for each of its days, and filling, clearing and undoing a whole week.
// npm run check:motion taps through the pages.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-03-09', TUE = '2026-03-10', WED = '2026-03-11', THU = '2026-03-12', FRI = '2026-03-13', SAT = '2026-03-14', SUN = '2026-03-15', LAST = '2026-03-02', NEXT = '2026-03-16';
const DATES = [MON, TUE, WED, THU, FRI, SAT, SUN];
const LIMITS = { areas: { speed: 'skip' }, skipEx: [], note: '', since: MON };
const open = ({ now = WED, seed = {}, ...settings } = {}) => openApp({ now: now + 'T12:00', seed: { settings2: { tier: 'foundation', foundationStart: '2026-03-02', seasonsSince: '2026-01-01', ...settings }, ...seed } });
// Trained every week for a year, so that nothing is missed.
const trained = { compliance: Object.fromEntries(Array.from({ length: 130 }, (_, i) => new Date(Date.UTC(2025, 10, 10 + i)).toISOString().slice(0, 10)).filter(d => d < WED).map(d => [d, { status: 'complete', d: 4, p: 4, od: 0, op: 0 }])) };
const loaded = async (app, monday = MON) => {
  const w = await app.openWeek(monday);
  w.days.forEach(d => app.call('annotateRows', d, w.rowsByDate[d.dateStr]));
  return w;
};
const level = async (app, monday) => app.call('weekLevel', await loaded(app, monday));
const rowOf = async (app, date, ifBetter) => { const w = await loaded(app, app.call('mondayOf', date)); return app.call('dayInWords', w.days.find(d => d.dateStr === date), w.rowsByDate[date], ifBetter); };
const words = html => html.replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
// What Plan's week draws.
async function draw(app, monday = MON){
  app.run('root.querySelector = (real => sel => /^#(?:plan-week|panel-edit-week)$/.test(sel) ? ((globalThis.boxes ||= {})[sel] ||= real(sel)) : real(sel))(root.querySelector), 0', 'root');
  app.set('weekAnchor', monday);
  await app.call('renderDays');
  return app.run('globalThis.boxes["#plan-week"].innerHTML', 'renderDays');
}

// ---------- the week ----------
test('a week is named by how far it is, and its dates say the year only when it is another', async () => {
  const app = await open();
  assert.deepEqual([MON, NEXT, LAST, '2026-03-30', '2026-02-16'].map(d => app.call('weekName', d)), ['This week', 'Next week', 'Last week', 'In 3 weeks', '3 weeks ago']);
  assert.equal(app.call('weekSpan', DATES), 'Mar 9 – 15');
  assert.equal(app.call('weekSpan', app.call('weekDates', '2026-03-30')), 'Mar 30 – Apr 5');
  assert.match(app.call('weekSpan', app.call('weekDates', '2027-03-01')), /, 2027$/);
});

test('one line says how each kind of week is, its reasons are a tap away, and what to do about it is in sight', async () => {
  const off = Object.fromEntries([TUE, THU, FRI, SAT, SUN].map(d => ['daystatus2:' + d, { level: 0, off: true }])), games = days => Object.fromEntries(days.map(d => ['daystatus2:' + d, { level: 5, off: false }]));
  const event = [{ id: 'e', name: 'Regionals', type: 'Tournament', start: '2026-03-14', end: SUN, prepDays: 4, recoveryDays: 2, pointLength: null, main: true }];
  const missed = { compliance: Object.fromEntries(['2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06'].map(d => [d, { status: 'missed', d: 0, p: 4, od: 0, op: 0 }])) };
  // What to do is about days in sight: a practice ahead, a day missed this week.
  for(const [options, want, reason, does] of [
    [{ seed: trained }, 'Full week', /Nothing is left out|Season: |week \d of 4/, null],
    [{ seed: { ...trained, events: event } }, 'Resting up', /practices are the conditioning.*Lifts stop \d days before/, /^Don't add sessions\./],
    [{ seed: { ...trained, events: event, ['daystatus2:' + THU]: { level: 3, off: false } } }, 'Resting up', /half the sets/, /Ask your captain to shorten practice, and don't add sessions\./],
    [{ seed: { ...trained, ...off } }, 'Easing back in', /smaller to ease back in: 5 days off/, null],
    [{ seed: missed }, 'Smaller week', /\d missed sessions.*don't jump back into work/, /Tick it late/],
    [{ now: MON, seed: missed }, 'Smaller week', /Open it in its week and tick it late/, null],
    [{ seed: { ...trained, ...games([MON, TUE, THU, FRI, SAT]) } }, 'Busy week', /Recovery matters more/, null],
    [{ seed: trained, seasonPhase: 'inseason' }, 'In-season week', /Season: /, null],
    [{ seed: trained, seasonPhase: 'postseason' }, 'After your season', /./, null],
    [{ seed: trained, limits: LIMITS }, 'Within your limits', /works around your injury limits/, null]
  ]){
    const got = await level(await open(options));
    assert.equal(got.words, want);
    assert.ok(got.says && got.says.length <= 75, want + ': one short sentence, not "' + got.says + '"');
    assert.match(got.paras.join(' '), reason, want);
    if(does) assert.match(got.does, does, want); else assert.equal(got.does, '', want);
    assert.ok(!does || !got.paras.some(p => does.test(p)), want + ': it is said once');
    assert.doesNotMatch(JSON.stringify(got), /undefined|NaN|<b>/, want);
  }
});

test('a lighter week says to add nothing, and a week with several reasons gives all of them', async () => {
  const app = await open({ seed: trained, limits: LIMITS }), w = { ...await loaded(app), deload: true }, got = app.call('weekLevel', w);
  assert.equal(got.words, 'Lighter week');
  assert.match(got.does, /Add nothing/);
  assert.match(got.paras.join(' '), /half the sets.*injury limits/);
});

test('someone back from time away reads how much of the plan the week is, not that nothing is left out', async () => {
  for(const why of ['life', 'ill', 'injured']){
    const app = await open({ now: MON });
    app.set('settings.timeAway', { [MON]: { why, days: 28, asked: true } });
    const got = await level(app);
    assert.equal(got.words, 'Easing back in', why);
    assert.match(got.says, /^About \d+% of the sets, and lighter weights\. Hard work waits\.$/, why);
    assert.match(got.paras.join(' '), /Easing back, week 1 of \d/, why);
    assert.match(got.does, /Tick what you do/, why);
  }
  const app = await open({ seed: trained });
  assert.match((await level(app)).says, /Nothing is left out/);
  await app.checkIn(WED, 'easy');
  assert.doesNotMatch((await level(app)).says, /Nothing is left out/, 'a check-in left work out');
});

test('low weeks in a row have a row in the card, and the advice to see a clinician is in sight', async () => {
  const low = Object.fromEntries(Array.from({ length: 31 }, (_, i) => ['readiness:' + new Date(Date.UTC(2026, 1, 8 + i)).toISOString().slice(0, 10), { logged: true, feel: 2, freshness: 4 }]));
  const html = await draw(await open({ seed: { ...trained, ...low } }));
  assert.match(words(html), /see a clinician/);
  assert.match(html, /id="status-week-low"/);
});

test('the tally has only the pillars with work in the week, and what is ticked', async () => {
  const app = await open({ seed: trained, limits: { ...LIMITS, areas: { speed: 'skip', jumping: 'skip', cutting: 'skip', groin: 'skip' } } });
  await app.tick(WED, r => r.color === 'orange');
  const rows = Object.values((await loaded(app)).rowsByDate).flat(), tally = app.call('weekTally', rows);
  assert.deepEqual(tally.map(t => t.color), ['red', 'orange', 'blue', 'skill', 'prevention', 'green'].filter(c => rows.some(r => r.color === c)).sort((a, b) => tally.findIndex(t => t.color === a) - tally.findIndex(t => t.color === b)));
  assert.ok(!tally.some(t => t.color === 'red') && tally.every(t => t.total > 0));
  assert.equal(tally.find(t => t.color === 'orange').done, rows.filter(r => r.color === 'orange' && r.checked).length);
});

// ---------- a day's row ----------
test('each day has its date, its name, one short state and its size', async () => {
  const app = await open({ seed: { ...trained, ['daystatus2:' + THU]: { level: 3, off: false }, ['daystatus2:' + FRI]: { level: 0, off: true }, ['daystatus2:' + SUN]: { level: 4, kind: 'game', off: false } } });
  const today = await rowOf(app, WED), practice = await rowOf(app, THU), off = await rowOf(app, FRI), game = await rowOf(app, SUN), past = await rowOf(app, TUE);
  assert.ok(today.today && !today.passed && today.unit === 'min' && Number(today.big) > 0);
  assert.equal(today.when, 'Wednesday 11');
  assert.deepEqual([practice.title, practice.says, practice.mark], ['Practice day', 'Medium intensity', 'calendar']);
  assert.match(practice.big + practice.unit, /^\+\d+min$/, 'on top of the practice');
  assert.deepEqual([off.title, off.big, off.mark, off.limited], ['Day off', '', 'zzz', false]);
  assert.deepEqual([game.title, game.says, game.mark], ['Game day', 'High intensity', 'trophy']);
  assert.deepEqual([past.says, past.done, past.passed, past.big], ['Done', true, true, '']);
  await app.tick(WED, r => r.catKey === 'warm_up');
  assert.match((await rowOf(app, WED)).unit, /^of \d+ done$/);
  await app.tick(WED);
  const end = await rowOf(app, WED);
  assert.deepEqual([end.done, end.unit, end.says], [true, 'done', 'Done']);
});

test('a missed day says so and has no check, and a tournament has its name and day', async () => {
  const app = await open({ seed: { compliance: { [MON]: { status: 'missed', d: 0, p: 4, od: 0, op: 0 }, [TUE]: { status: 'partial', d: 2, p: 4, od: 0, op: 0 } }, events: [{ id: 'e', name: 'Regionals', type: 'Tournament', start: SAT, end: SUN, prepDays: 2, recoveryDays: 1, pointLength: null }] } });
  const missed = await rowOf(app, MON), part = await rowOf(app, TUE), second = await rowOf(app, SUN);
  assert.deepEqual([missed.says, missed.done, missed.passed], ['Missed', false, false]);
  assert.deepEqual([part.says, part.done, part.passed], ['Partly done', false, false]);
  assert.deepEqual([second.title, second.says, second.mark], ['Tournament', 'Regionals, day 2 of 2', 'trophy']);
});

test('the bandage is on the days with work from today on, and a kept workout has its lock', async () => {
  const app = await open({ seed: { ...trained, ['daystatus2:' + FRI]: { level: 0, off: true } }, limits: LIMITS });
  const limited = [];
  for(const date of DATES) if((await rowOf(app, date)).limited) limited.push(date);
  assert.ok(limited.includes(WED) && !limited.some(d => d < WED || d === FRI), limited.join());
  const w = await loaded(app);
  await app.call('lockDay', THU, w.days[3], w.rowsByDate[THU]);
  assert.deepEqual([(await rowOf(app, THU)).kept, (await rowOf(app, SAT)).kept], [true, false]);
  const html = await draw(app);
  assert.match(words(html), /Injury 1 limit/);
  assert.ok(html.includes('Workout kept') && html.includes('Within your injury limits'));
  assert.doesNotMatch(words(await draw(app, LAST)), /Injury \d/, 'limits say nothing about a week that is over');
});

// ---------- safety ----------
test('someone ill, hurt or who stopped is asked for nothing today, and sees why and what about the next day', async () => {
  for(const [name, set, advice] of [
    ['ill', app => app.checkIn(WED, { feel: 1, freshness: 5, cause: 'ill' }), /Fever: no training/],
    ['pain', app => app.checkIn(WED, { feel: 1, freshness: 2, soreWhere: 'leg', cause: 'pain' }), /pain-free/],
    ['away ill', app => app.set('settings.timeAway', { [WED]: { why: 'ill', days: 5, asked: true } }), /Fever: no training/]
  ]){
    const app = await open({ seed: trained });
    await set(app);
    const html = await draw(app), rows = html.split('<li ').slice(1), at = rows.findIndex(x => x.includes('id="week-' + WED));
    assert.match(words(html.split('<ol')[0]), advice, name);
    assert.doesNotMatch(rows[at], /class="number"/, name + ': no minutes');
    assert.match(words(rows[at]), /Rest first/, name);
    assert.doesNotMatch(words(rows[at]), /Easy day/, name + ': not the name of work they should leave');
    assert.ok(html.indexOf('day-safety') < html.indexOf('day-line') && !/Tick it late/.test(words(html)), name + ': the advice comes first, and nothing about catching up');
    assert.equal(rows.filter(x => x.includes('Only if you are better')).length, 1, name);
    assert.ok(rows.findIndex(x => x.includes('Only if you are better')) > at, name);
  }
});

test('ill and hurt gives both lists of advice, each line once', async () => {
  const app = await open({ seed: trained });
  await app.checkIn(WED, { feel: 1, freshness: 5, cause: 'ill' });
  app.set('settings.timeAway', { [WED]: { why: 'injured', days: 14, asked: true } });
  const lines = (await draw(app)).split('<ol')[0].match(/<li>.*?<\/li>/g).map(words), want = app.get('ILL_ADVICE').concat(app.get('PAIN_ADVICE'));
  assert.deepEqual(lines, want);
  assert.equal(new Set(lines).size, lines.length);
});

test('a tournament of two days says "Only if you are better", and today\'s says to rest', async () => {
  const events = [{ id: 'e', name: 'Regionals', type: 'Tournament', start: SAT, end: SUN, prepDays: 0, recoveryDays: 0, pointLength: null }], ill = { feel: 1, freshness: 5, cause: 'ill' };
  let app = await open({ now: FRI, seed: { ...trained, events } });
  await app.checkIn(FRI, ill);
  assert.match(words((await draw(app)).split('id="week-' + SAT)[1].split('</li>')[0]), /Only if you are better, Regionals/);
  app = await open({ now: SAT, seed: { ...trained, events } });
  assert.equal((await rowOf(app, SAT)).says, 'Regionals, day 1 of 2');
  await app.checkIn(SAT, ill);
  assert.equal((await rowOf(app, SAT)).says, 'Rest first, Regionals');
});

test('ill on a Sunday, next week says "Only if you are better" on its first day with work, and no other week does', async () => {
  const app = await open({ now: SUN, seed: trained }), better = async monday => (await draw(app, monday)).split('<li ').slice(1).filter(x => x.includes('Only if you are better')).map(x => x.match(/id="week-([\d-]+)/)[1]);
  assert.deepEqual(await better(NEXT), []);
  await app.checkIn(SUN, { feel: 1, freshness: 5, cause: 'ill' });
  const w = await loaded(app, NEXT), first = app.call('nextWorkDay', w.days, w.rowsByDate);
  assert.deepEqual(await better(NEXT), [first]);
  assert.deepEqual([await better(MON), await better('2026-03-23')], [[], []]);
});

test('the week and the day page over it share no id and no key for a sheet', async () => {
  const low = Object.fromEntries(Array.from({ length: 31 }, (_, i) => ['readiness:' + new Date(Date.UTC(2026, 1, 8 + i)).toISOString().slice(0, 10), { logged: true, feel: 2, freshness: 4 }]));
  const app = await open({ seed: { ...trained, ...low }, limits: LIMITS }), week = await draw(app), found = (html, name) => (html.match(new RegExp(' ' + name + '="[^"]+"', 'g')) || []);
  app.run('root.querySelector = (real => sel => sel === "#panel-date" ? (globalThis.onPage ||= real(sel)) : real(sel))(root.querySelector), 0', 'root');
  app.openDay(WED);
  await app.call('renderDay');
  const day = app.run('globalThis.onPage.innerHTML', 'renderDay');
  for(const name of ['id', 'data-why']){
    assert.ok(found(week, name).length && found(day, name).length, name);
    assert.deepEqual(found(week, name).filter(x => found(day, name).includes(x)), [], name);
  }
});

test('a practice today keeps its caution in sight, and has no minutes on an Easy day', async () => {
  const app = await open({ now: TUE, seed: { ...trained, ['daystatus2:' + TUE]: { level: 4, off: false } } });
  assert.doesNotMatch(words(await draw(app)), /throw and walk/);
  await app.checkIn(TUE, 'easy');
  const html = await draw(app), row = html.split('<li ').find(x => x.includes('id="week-' + TUE));
  assert.match(words(html.split('<ol')[0]), /Practice today: throw and walk through only/);
  assert.doesNotMatch(row, /class="number"|High intensity/);
  await app.checkIn(TUE, 'lighter');
  assert.match(words((await draw(app)).split('<ol')[0]), /no layouts/);
});

test('the page of the next day says "only if you are better" for as long as today says rest', async () => {
  const app = await open({ seed: trained }), better = async date => { const w = await loaded(app); return app.call('betterFirst', w.days.find(d => d.dateStr === date), w.rowsByDate[date]); };
  assert.equal(await better(FRI), false);
  await app.checkIn(WED, { feel: 1, freshness: 5, cause: 'ill' });
  assert.deepEqual([await better(FRI), await better(WED), await better(TUE)], [true, false, false]);
});

// ---------- games and practices ----------
const setAs = async (app, dates = DATES) => { for(const d of dates) await app.call('loadDateStatus', d); return dates.map(d => { const s = app.get('dateStatusCache')[d]; return s.off ? 'off' : s.level ? (s.kind === 'game' ? 'game' : 'practice') + s.level : '-'; }).join(' '); };
const snapshot = (app, dates = DATES) => dates.map(d => app.call('dayAsItIs', d));
const idsOf = async (app, monday = MON) => { const w = await app.openWeek(monday); return JSON.stringify(w.days.map(d => w.rowsByDate[d.dateStr].map(r => r.slotKey + r.ex.id))); };
const fill = (app, key, dates = DATES) => app.call('FILLS.concat(CLEAR).find(f => f.key === "' + key + '").apply', dates);
// Fills the week and gives back what undoes it.
async function fillAndUndo(app, key){
  await loaded(app);
  const was = snapshot(app), had = app.get('events').map(e => e.id);
  await fill(app, key);
  await loaded(app);
  const left = snapshot(app), added = app.get('events').map(e => e.id).filter(id => !had.includes(id));
  return () => app.call('undoWeek', DATES, was, left, added);
}

test('what fills or clears a week leaves the days that are over, and a workout that has begun', async () => {
  const seed = { ...trained, ['daystatus2:' + MON]: { level: 5, kind: 'game', off: false }, ['daystatus2:' + WED]: { level: 2, off: false }, ['daystatus2:' + THU]: { level: 3, off: false } };
  let app = await open({ seed });
  await loaded(app);
  await fill(app, 'clear');
  assert.equal(await setAs(app), 'game5 - - - - - -');
  app = await open({ seed });
  await loaded(app);
  await app.tick(WED, r => r.catKey === 'session_warm_up' || r.color === 'prevention');
  await fill(app, 'clear');
  assert.equal(await setAs(app), 'game5 - practice2 - - - -', 'today was started');
  await fill(app, 'standard');
  assert.equal(await setAs(app), 'game5 - practice2 - - - game4', 'Tuesday is over');
  await fill(app, 'pickup');
  assert.equal(await setAs(app), 'game5 - practice2 - - practice2 -');
});

test('a game day with its warm-up ticked, or its effort logged, is not cleared, and the message says so', async () => {
  const seed = { ...trained, ['daystatus2:' + WED]: { level: 5, kind: 'game', off: false } };
  for(const [name, use] of [['warm-up', app => app.tick(WED, r => r.catKey === 'session_warm_up')], ['effort', app => app.checkIn(WED, { sessionRpe: 7 })]]){
    const app = await open({ seed });
    await loaded(app);
    await use(app);
    assert.deepEqual(await fill(app, 'clear'), { left: true }, name);
    assert.equal(await setAs(app), '- - game5 - - - -', name);
  }
  const app = await open({ seed });
  await loaded(app);
  assert.deepEqual(await fill(app, 'clear'), { left: false }, 'not begun');
  assert.equal(await setAs(app), '- - - - - - -');
  assert.deepEqual(await fill(app, 'clear'), { left: false }, 'nothing to clear');
  assert.deepEqual(await fill(app, 'standard'), { left: true }, 'Tuesday is over');
});

test('what filling a week says reads as whole sentences', async () => {
  const seed = { ...trained, ['daystatus2:' + TUE]: { level: 3, off: false } }, app = await open({ seed }), said = [];
  app.run('toast = (...a) => { (globalThis.said ||= []).push(a[0]); }, 0', 'toast');
  const last = async key => { await app.call('FILLS.concat(CLEAR).map(f => dates => fillWeek(dates, f.said, f.apply))[' + ['standard', 'tournament', 'pickup', 'clear'].indexOf(key) + ']', DATES); said.push(app.run('globalThis.said.pop()', 'toast')); };
  for(const key of ['standard', 'standard', 'clear', 'clear']) await last(key);
  assert.deepEqual(said, ['Practice on Tuesday, game on Sunday. Tap here to undo.', 'This week is like that already.', 'Games and practices cleared. Days that are over or begun stay as they are. Tap here to undo.', 'Nothing changed. Days that are over or begun stay as they are.']);
});

test('undoing a filled week brings back every day, its workouts and the events', async () => {
  for(const key of ['standard', 'tournament', 'pickup', 'clear']){
    const app = await open({ now: MON, seed: { ...trained, ['daystatus2:' + THU]: { level: 4, off: false }, ['daystatus2:' + FRI]: { level: 0, off: true } } });
    const w = await loaded(app);
    await app.call('lockDay', SAT, w.days[5], w.rowsByDate[SAT]);
    const before = [await setAs(app), await idsOf(app)], undo = await fillAndUndo(app, key);
    assert.notDeepEqual([await setAs(app), await idsOf(app)], before, key + ' did something');
    assert.equal(await undo(), true, key);
    assert.deepEqual([await setAs(app), await idsOf(app)], before, key);
    assert.deepEqual([app.get('events'), app.call('isDayLocked', SAT)], [[], true], key);
  }
});

test('a week that was used since is not half undone', async () => {
  const app = await open({ now: MON, seed: trained }), undo = await fillAndUndo(app, 'tournament'), after = await setAs(app);
  assert.ok(await app.tick(TUE, r => r.color === 'prevention'), 'the practice has its warm-up');
  assert.equal(await undo(), false);
  assert.equal(await setAs(app), after);
  assert.equal(app.get('events').length, 1);
});

test('a tournament is added once, and not to a weekend that has begun', async () => {
  const app = await open({ seed: trained });
  await loaded(app);
  await fill(app, 'tournament');
  assert.equal(await fill(app, 'tournament'), false);
  assert.equal(app.get('events').length, 1);
  const late = await open({ now: SUN, seed: trained });
  await loaded(late);
  assert.equal(await fill(late, 'tournament'), false);
  assert.deepEqual(late.get('events'), []);
});

test('copying a week keeps days off, and Replace clears only the other days', async () => {
  const last = app => app.call('weekDates', LAST), seed = { ['daystatus2:2026-03-05']: { level: 3, off: false }, ['daystatus2:2026-03-06']: { level: 2, off: false }, ['daystatus2:2026-03-02']: { level: 3, off: false },
    ['daystatus2:' + FRI]: { level: 0, off: true }, ['daystatus2:' + SAT]: { level: 4, kind: 'game', off: false } };
  for(const [clears, want] of [[false, '- - - practice3 off game4 -'], [true, '- - - practice3 off - -']]){
    const app = await open({ seed });
    await loaded(app);
    const levels = await app.call('levelsOf', last(app));
    await app.call('copyTo', MON, levels, clears);
    assert.equal(await setAs(app), want, 'Monday is over; replace: ' + clears);
  }
});

test('repeating a week leaves today alone', async () => {
  const app = await open({ seed: { ['daystatus2:2026-03-04']: { level: 3, off: false }, ['daystatus2:2026-03-06']: { level: 3, off: false } } });
  await loaded(app);
  const levels = await app.call('levelsOf', app.call('weekDates', LAST));
  app.set('weekAnchor', LAST);
  app.run('choose = async () => "add", 0', 'choose');
  await app.call('repeatWeek', app.call('weekDates', LAST), 1);
  assert.equal(levels.filter(l => l.level).length, 2);
  assert.equal(await setAs(app), '- - - - practice3 - -');
});

test('the edit page has every day, and a week that is over can only be put right day by day', async () => {
  const app = await open({ seed: trained }), edit = async monday => { await draw(app, monday); await app.call('renderEditWeek'); return app.run('globalThis.boxes["#panel-edit-week"].innerHTML', 'renderEditWeek'); };
  const now = await edit(MON), past = await edit(LAST);
  assert.equal((now.match(/data-state-date=/g) || []).length, 7);
  for(const id of ['fill-last', 'fill-standard', 'fill-tournament', 'fill-pickup', 'fill-clear', 'repeat-4', 'repeat-8', 'edit-done']) assert.ok(now.includes('id="' + id + '"'), id);
  assert.equal((past.match(/data-state-date=/g) || []).length, 7);
  assert.doesNotMatch(past, /id="fill-/);
});

test('clearing a week\'s ticks takes the ticks and swaps, and keeps the logged weights', async () => {
  const app = await open({ seed: trained });
  await loaded(app);
  await app.tick(WED, r => r.color === 'orange');
  await app.call('logSet', WED, 'x', 'o23', { w: 40, reps: 8, rpe: 7 });
  await app.call('clearTicks', DATES);
  assert.ok(!(await loaded(app)).rowsByDate[WED].some(r => r.checked));
  assert.equal(app.get('overloadLog')[WED].x.w, 40);
});

// ---------- pages ----------
test('from day to day, Back goes to the week of the day that is open', async () => {
  const app = await open({ seed: trained });
  app.set('weekAnchor', MON);
  app.openDay(SUN);
  app.run('pages[0].opener = "week-' + SUN + '", 0', 'openPage');
  await app.call('turnTo', NEXT);
  assert.deepEqual([app.call('dayOnPage'), app.get('weekAnchor'), app.run('pages[0].opener', 'openPage')], [NEXT, NEXT, 'week-' + NEXT]);
});

test('a finished workout can still be put right on its page in Plan, not on Today', async () => {
  const app = await open({ seed: trained });
  await app.tick(WED);
  app.run('root.querySelector = (real => sel => /^#panel-da(?:y|te)$/.test(sel) ? ((globalThis.dayPanels ||= {})[sel] ||= real(sel)) : real(sel))(root.querySelector), 0', 'root');
  for(const [date, want] of [[null, []], [WED, ['id="status-check-in"', 'id="status-change"']]]){
    app.openDay(date);
    await app.call('renderDay');
    assert.deepEqual(app.run('globalThis.dayPanels["#panel-" + dayPanel()].innerHTML', 'renderDay').match(/id="status-[\w-]+"/g) || [], want, String(date));
  }
});

test('at midnight an open page keeps its week, and Plan without one moves on', async () => {
  for(const [name, on, want] of [['edit-week', MON, MON], ['date', FRI, MON], [null, null, NEXT]]){
    const app = await open({ now: SUN, seed: trained });
    app.set('weekAnchor', MON);
    if(name) app.run('pages = [{ name: "' + name + '", y: 0, day: todayStr, on: "' + on + '" }], 0', 'openPage');
    app.setClock(NEXT + 'T08:00');
    assert.equal(await app.noticeNewDay(), true);
    assert.equal(app.get('todayStr'), NEXT);
    assert.equal(app.get('weekAnchor'), want, String(name));
  }
});

test('turning a day does nothing once its page is closed', async () => {
  const app = await open({ seed: trained });
  app.openDay(null);
  await app.call('turnTo', FRI);
  assert.equal(app.call('dayOnPage'), null);
});
