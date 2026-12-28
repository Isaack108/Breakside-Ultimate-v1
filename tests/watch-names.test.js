// The boxes for watch numbers use the names in the player's own watch's app, and only where that
// is true of the number. Nothing here changes a plan.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const MON = '2026-03-09', TUE = '2026-03-10', WED = '2026-03-11', SETTINGS = { tier: 'foundation', foundationStart: '2026-01-05', plansSince: '2026-03-01' };
const ALL = ['watchScore', 'sleep', 'hrv', 'restingHr', 'avgStress'];
const GENERAL = ['Watch score', 'Sleep last night', 'Overnight HRV', 'Resting heart rate', 'Average stress'];
const open = (watch, day = MON) => openApp({ now: day + 'T09:00', seed: { settings2: { ...SETTINGS, ...(watch !== undefined && { watch }) } } });
const since = (is, from = null, on = '2026-03-01') => ({ is, from, on, was: null });
const sheet = (app, values = {}, date = MON) => app.call('extrasHtml', app.call('readinessState', { logged: true, feel: 4, freshness: 4, ...values }), date);
const boxes = html => Array.from(html.matchAll(/<div class="field"><span>([^<]+)<\/span><div class="hp-stepper[^>]*data-stepper="(\w+)"/g), m => [m[2], m[1]]);
const names = html => boxes(html).map(b => b[1]);
const link = (app, values, date = MON) => app.call('extrasWords', { logged: true, ...values }, date);
const charts = html => Object.fromEntries(Array.from(html.matchAll(/data-measure="(\w+)"><figcaption><span>([^<]+)/g), m => [m[1], m[2]]));

test('each watch has its own names, and no box for a number it does not give', async () => {
  for(const [is, wanted] of Object.entries({
    garmin: ['Body Battery', 'Sleep last night', 'Overnight HRV', 'Resting heart rate', 'Average stress'],
    whoop: ['Recovery', 'Hours of sleep', 'Heart rate variability', 'Resting heart rate'],
    oura: ['Readiness', 'Total sleep', 'Average HRV', 'Resting heart rate'],
    other: GENERAL
  })){
    const html = sheet(await open(since(is)));
    assert.deepEqual(names(html), wanted, is);
    assert.deepEqual(boxes(html).map(b => b[0]), ALL.slice(0, wanted.length), is);
    assert.match(html, /never change the plan/, is);
    // Buttons and boxes are read out by the same name.
    for(const name of wanted) assert.ok(html.includes('aria-label="' + name + '"') && html.includes('aria-label="Increase ' + name + '"'), is + ' ' + name);
  }
});

test('with no watch there are only notes', async () => {
  const app = await open(since('none')), html = sheet(app);
  assert.deepEqual(boxes(html), []);
  assert.match(html, /<textarea/);
  assert.doesNotMatch(html, /plan|Progress|atch/);
  assert.deepEqual([link(app, {}), link(app, { note: 'Bus' })], ['Add note', 'Edit note']);
  assert.equal(app.call('extrasTitle', {}, MON), 'Notes');
  assert.doesNotMatch(app.call('readinessFormHtml', app.call('readinessState', {}), MON), /<details|atch/);
});

test('until it is set, and with one the app does not know, every box has its general name', async () => {
  for(const saved of [undefined, null, 'garmin', [], { is: 'fitbit', from: null }, { is: 'constructor' }, { from: MON }]){
    const app = await open(saved), html = sheet(app);
    assert.deepEqual(names(html), GENERAL, JSON.stringify(saved));
    assert.match(html, /Say which watch you have in <b>You<\/b>/);
    assert.match(app.run('listHtml()', 'listHtml'), /data-value="watch">Not set</);
  }
  assert.doesNotMatch(sheet(await open(since('other'))), /<b>You<\/b>/, 'once it is set, nothing asks');
});

test('the link, the sheets and the list name the brand', async () => {
  const app = await open(since('oura'));
  assert.deepEqual([link(app, {}), link(app, { note: 'Bus' }), link(app, { sleep: 7 })], ['Add Oura numbers', 'Edit note', 'Edit Oura numbers']);
  assert.equal(app.call('extrasTitle', {}, MON), 'Oura numbers and notes');
  assert.match(app.call('readinessFormHtml', app.call('readinessState', {}), MON), /Oura numbers \(optional\)<\/summary>/);
  assert.match(app.run('listHtml()', 'listHtml'), /data-value="watch">Oura</);
  const other = await open(since('other'));
  assert.deepEqual([link(other, {}), other.call('extrasTitle', {}, MON)], ['Add watch numbers', 'Watch numbers and notes']);
});

test('a saved number always has its box, under a general name if the watch has none', async () => {
  assert.deepEqual(boxes(sheet(await open(since('whoop')), { avgStress: 30 })).pop(), ['avgStress', 'Average stress']);
  const app = await open(since('none')), html = sheet(app, { watchScore: 0, sleep: 7 });
  assert.deepEqual(names(html), ['Watch score', 'Sleep last night']);
  assert.deepEqual([link(app, { sleep: 7 }), app.call('extrasTitle', { sleep: 7 }, MON)], ['Edit watch numbers', 'Watch numbers and notes']);
});

test('a change names the days from then on, and no number gets another brand\'s name', async () => {
  const app = await open(undefined, WED);
  for(const date of [MON, TUE]) await app.checkIn(date, { feel: 4, freshness: 4, watchScore: 70 });
  await app.call('chooseWatch', 'garmin');
  assert.deepEqual([names(sheet(app, {}, MON))[0], names(sheet(app, {}, WED))[0]], ['Body Battery', 'Body Battery'], 'the first choice names every day');
  assert.equal(charts(app.call('checkInChartHtml', WED)).watchScore, 'Body Battery');

  const later = await openApp({ now: '2026-03-16T09:00', storage: app.storage });
  await later.call('chooseWatch', 'whoop');
  assert.deepEqual(later.stored('settings2').watch, { is: 'whoop', from: '2026-03-16', on: '2026-03-16', was: { is: 'garmin', from: null } });
  assert.deepEqual(names(sheet(later, {}, TUE)), GENERAL);
  assert.equal(names(sheet(later, {}, '2026-03-16'))[0], 'Recovery');
  await later.checkIn('2026-03-16', { feel: 4, freshness: 4, watchScore: 55, sleep: 7 });
  const drawn = charts(later.call('checkInChartHtml', '2026-03-16'));
  assert.deepEqual([drawn.watchScore, drawn.sleep], ['Watch score', 'Hours of sleep'], 'sleep has only WHOOP days');
});

test('a day that already has numbers keeps their names when the watch changes', async () => {
  const app = await open(since('garmin'));
  await app.checkIn(MON, { feel: 4, freshness: 4, watchScore: 71 });
  await app.call('chooseWatch', 'oura');
  assert.equal(app.stored('settings2').watch.from, TUE);
  assert.equal(names(sheet(app, { watchScore: 71 }))[0], 'Watch score');
  assert.equal(link(app, { watchScore: 71 }), 'Edit watch numbers');
  assert.match(app.run('listHtml()', 'listHtml'), /data-value="watch">Oura</);
  assert.match(app.run('YOU_PAGES.watch.html()', 'YOU_PAGES'), /This starts tomorrow/);
});

test('a change taken back the same day leaves the names as they were', async () => {
  const app = await open(since('garmin')), first = () => names(sheet(app, {}, '2026-02-20'))[0];
  for(const is of ['whoop', 'none', 'garmin']) await app.call('chooseWatch', is);
  assert.equal(first(), 'Body Battery');
  // A first choice corrected at once still names every day.
  const fresh = await open();
  for(const is of ['whoop', 'oura']) await fresh.call('chooseWatch', is);
  assert.equal(names(sheet(fresh, {}, '2026-02-20'))[0], 'Readiness');
});

test('a tap on the watch already chosen changes nothing', async () => {
  const app = await open(since('garmin'));
  await app.call('chooseWatch', 'whoop');
  await app.checkIn(MON, { feel: 4, freshness: 4, watchScore: 55 });
  const saved = app.stored('settings2').watch;
  await app.call('chooseWatch', 'whoop');
  assert.deepEqual(app.stored('settings2').watch, saved);
  assert.equal(names(sheet(app, { watchScore: 55 }))[0], 'Recovery');
});

test('a number typed in between is not renamed when a change is taken back', async () => {
  for(const between of [[], ['oura']]){
    const app = await open(since('garmin'));
    await app.call('chooseWatch', 'whoop');
    await app.checkIn(MON, { feel: 4, freshness: 4, watchScore: 55 });
    for(const is of [...between, 'garmin']) await app.call('chooseWatch', is);
    assert.deepEqual([names(sheet(app, { watchScore: 55 }))[0], names(sheet(app, {}, TUE))[0]], ['Watch score', 'Body Battery'], between.join());
  }
  // Numbers from before the change keep the names they had.
  const app = await open(since('garmin'));
  await app.checkIn(MON, { feel: 4, freshness: 4, watchScore: 71 });
  for(const is of ['whoop', 'garmin']) await app.call('chooseWatch', is);
  assert.equal(names(sheet(app, { watchScore: 71 }))[0], 'Body Battery');
});

test('the charts use the brand\'s names, and short ones otherwise', async () => {
  const day = { feel: 4, freshness: 4, watchScore: 60, sleep: 7, hrv: 48, restingHr: 52, avgStress: 30 };
  for(const [is, wanted] of Object.entries({
    garmin: ['Body Battery', 'Sleep', 'Overnight HRV', 'Resting heart rate', 'Stress'], whoop: ['Recovery', 'Hours of sleep', 'Heart rate variability', 'Resting heart rate', 'Stress'],
    none: ['Watch score', 'Sleep', 'Overnight HRV', 'Resting heart rate', 'Stress']
  })){
    const app = await open(since(is));
    await app.checkIn(MON, day);
    const drawn = charts(app.call('checkInChartHtml', MON));
    assert.deepEqual(ALL.map(k => drawn[k]), wanted, is);
  }
});

test('the page marks the watch and says which boxes it has', async () => {
  const page = async watch => (await open(watch)).run('YOU_PAGES.watch.html()', 'YOU_PAGES');
  assert.doesNotMatch(await page(), /aria-pressed="true"/);
  const whoop = await page(since('whoop'));
  assert.deepEqual(Array.from(whoop.matchAll(/aria-pressed="true"[^>]*>([^<]+)/g), m => m[1]), ['WHOOP']);
  assert.match(whoop, /Recovery, Hours of sleep, Heart rate variability and Resting heart rate/);
  assert.doesNotMatch(whoop, /tress/);
  assert.doesNotMatch(whoop, /tomorrow/);
  assert.match(await page(since('none')), /only the two questions and a note/);
});

test('the plan is the same with every watch', async () => {
  const week = async watch => {
    const app = await open(watch);
    await app.checkIn(MON, { feel: 2, freshness: 4, watchScore: 12, sleep: 4 });
    return Object.entries((await app.openWeek(MON)).rowsByDate).map(([date, rows]) => date + ' ' + rows.map(r => r.ex.id).join(' '));
  };
  const plain = await week();
  assert.ok(plain.length === 7 && plain[0].length > 20);
  for(const is of ['garmin', 'whoop', 'oura', 'other', 'none']) assert.deepEqual(await week(since(is)), plain, is);
});
