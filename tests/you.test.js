// The pages behind You: what each says and offers. npm run check:screens draws them, and npm run check:motion taps them.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { openApp } = require('./load-app.js');

const NOW = '2026-03-11T09:00', read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const open = (settings = {}, seed = {}) => openApp({ now: NOW, seed: { settings2: { tier: 'foundation', foundationStart: '2026-01-05', seasonsSince: '2026-01-01', ...settings }, ...seed } });
const page = (app, name) => app.run('YOU_PAGES.' + name + '.html()', 'YOU_PAGES');
const picked = (html, data) => Array.from(html.matchAll(new RegExp('data-' + data + '="([\\w-]+)" aria-pressed="true"', 'g')), m => m[1]);
// What shows without a tap on the info button.
const inSight = html => html.replace(/<details[\s\S]*?<\/details>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const mains = html => (html.match(/class="button main/g) || []).length;

test('every goal is a choice, and what keeps a player healthy is in sight', async () => {
  const app = await open(), html = page(app, 'goal');
  assert.deepEqual(Array.from(html.matchAll(/data-goal="(\w+)"/g), m => m[1]), ['competitive', 'regular', 'light']);
  assert.deepEqual(picked(html, 'goal'), ['competitive']);
  assert.match(inSight(html), /Every goal keeps your warm-ups, landings, Nordics and Copenhagens\./);
  assert.doesNotMatch(inSight(html), /hucks/);
  await app.call('chooseGoal', 'light');
  const light = page(app, 'goal');
  assert.deepEqual(picked(light, 'goal'), ['light'], 'the one that was asked for, from Monday on');
  assert.match(inSight(light), /no hucks or pulls, so build those up at practice before a tournament\./);
  // The rest is behind the info button.
  const why = app.call('whySheetHtml', 'goal');
  for(const words of ['(one in-season)', 'Weeks with two or more practices or games have no extra conditioning', 'never changes which exercises you are ready for']) assert.ok(why.includes(words), words);
});

test('every kind of equipment is a choice, with what stays', async () => {
  const app = await open({ equipment: { has: 'none', since: '2026-03-02', gone: '2026-03-02' } }), html = page(app, 'equipment');
  assert.deepEqual(Array.from(html.matchAll(/data-equipment="(\w+)"/g), m => m[1]), ['gym', 'dumbbells', 'none']);
  assert.deepEqual(picked(html, 'equipment'), ['none']);
  assert.match(inSight(html), /Landings, Nordics, Copenhagens and throwing stay\..*sets end with 2 or 3 reps left/);
  assert.doesNotMatch(inSight(page(await open(), 'equipment')), /reps left/);
});

test('the rest day is saved with the same words as before', async () => {
  const html = page(await open({ restDay: 'Friday' }), 'rest');
  assert.deepEqual(Array.from(html.matchAll(/data-rest-day="(\w+)"/g), m => m[1]), ['auto', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
  assert.deepEqual(picked(html, 'rest-day'), ['Friday']);
  assert.deepEqual(picked(page(await open(), 'rest'), 'rest-day'), ['auto']);
});

// ---------- the year ahead ----------
const ahead = app => app.call('seasonsAhead').map(s => s.phase + ' ' + s.from + ' ' + s.weeks);
const season = (start, end) => ({ start, end });
test('the year ahead is what the plan will do, week by week', async () => {
  assert.deepEqual(ahead(await open()), ['offseason 2026-03-09 52']);
  assert.deepEqual(ahead(await open({ seasonPhase: 'preseason', seasons: [season('2026-06-01', '2026-08-30')] })), ['preseason 2026-03-09 52']);
  const one = await open({ seasons: [season('2026-04-15', '2026-06-07')] });
  assert.deepEqual(ahead(one), ['preseason 2026-03-09 5', 'inseason 2026-04-13 8', 'postseason 2026-06-08 2', 'offseason 2026-06-22 37']);
  for(const s of one.call('seasonsAhead')) for(let i = 0; i < s.weeks; i++) assert.equal(one.call('activeSeasonPhase', one.call('addDays', s.from, 7 * i)), s.phase);
  // A phase starts on a Monday, and the season on the player's own day.
  assert.match(inSight(page(one, 'season')), /In-Season Wed, Apr 15 to Sun, Jun 7\./);
  const two = await open({ seasons: [season('2026-02-16', '2026-05-24'), season('2026-06-10', '2026-08-30')] });
  assert.match(inSight(page(two, 'season')), /In-Season From Mon, Jun 1\. Your next season starts on Wed, Jun 10, too soon to build up again first\./);
});

test('smaller weeks around an event do not look like a season', async () => {
  const event = { id: 'e', name: 'Beach Hat', type: 'Tournament', start: '2026-05-02', end: '2026-05-03', prepDays: 1, recoveryDays: 1 };
  const app = await open({ seasons: [season('2026-08-01', '2026-10-04')] }, { events: [event] }), html = inSight(page(app, 'season'));
  assert.match(html, /Smaller weeks around Beach Hat\./);
  assert.match(html, /In-Season Sat, Aug 1 to Sun, Oct 4\./);
  const near = await open({}, { events: [event] });
  assert.match(inSight(page(near, 'season')), /For the events on your calendar\./);
});

test('each season has its own stop, also right after another or after a week that stays as it was', async () => {
  const two = await open({ seasons: [season('2026-04-01', '2026-05-25'), season('2026-06-04', '2026-09-20')] });
  assert.match(inSight(page(two, 'season')), /In-Season Wed, Apr 1 to Mon, May 25\..*In-Season Thu, Jun 4 to Sun, Sep 20\./);
  const held = await open({ seasons: [season('2026-03-17', '2026-06-07')], seasonHeld: { week: '2026-03-09', phase: 'inseason', from: 'inseason' } });
  assert.match(inSight(page(held, 'season')), /This week In-Season.*In-Season Tue, Mar 17 to Sun, Jun 7\./);
});
test('the path never ends before the last season, and the rest of the year is a tap away', async () => {
  const on = (name, start) => ({ id: name, name, type: 'Tournament', start, end: start, prepDays: 1, recoveryDays: 1 });
  const spread = [on('Alpha', '2026-04-11'), on('Beta', '2026-05-23'), on('Gamma', '2026-07-04'), on('Delta', '2026-08-01')];
  const app = await open({ seasons: [season('2026-10-01', '2026-11-20')] }, { events: spread }), html = page(app, 'season');
  assert.match(inSight(html), /Thu, Oct 1 to Fri, Nov 20\..*Post-Season/);
  const many = [on('Beta', '2026-05-23'), on('Gamma', '2026-07-18'), on('Delta', '2026-09-12'), on('Epsilon', '2026-11-07'), on('Zeta', '2027-01-09')];
  const busy = await open({ seasons: [season('2026-03-20', '2026-04-04')] }, { events: many }), short = page(busy, 'season');
  assert.equal(busy.call('seasonsAhead').length, 14);
  assert.equal(short.match(/class="stop mark"/g).length, 6);
  assert.match(short, /id="season-all">Show the rest of the year</);
  assert.doesNotMatch(html, /season-all/);
  // Two events close together share their smaller weeks, and both are named.
  const close = await open({ seasons: [season('2026-08-01', '2026-10-04')] }, { events: [on('Alpha', '2026-04-11'), on('Beta', '2026-04-25')] });
  assert.match(inSight(page(close, 'season')), /Smaller weeks around Alpha and Beta\./);
});

test('looking at the season saves nothing', async () => {
  const storage = new Map(), app = await openApp({ now: NOW, storage, seed: { settings2: { seasonsSince: '2026-01-01', seasons: [season('2025-12-01', '2026-03-01')] } } }), before = JSON.stringify([...storage]);
  for(const name of ['season', 'goal', 'equipment', 'rest', 'lifting', 'sync', 'backup']) page(app, name);
  assert.ok(before.length > 100);
  assert.equal(JSON.stringify([...storage]), before);
});

test('easy weeks can be added there, and it says when that is too close to the next season', async () => {
  const app = await open({ seasons: [season('2025-12-01', '2026-03-01')] });
  assert.match(page(app, 'season'), /Your easy weeks end on[\s\S]*data-post="1"/);
  const close = await open({ seasons: [season('2025-12-01', '2026-03-01'), season('2026-04-04', '2026-06-07')] });
  assert.match(inSight(page(close, 'season')), /With another easy week, you would still be building back up when your season starts on Sat, Apr 4\./);
});

test('adding a season is the main button only until there is one ahead', async () => {
  assert.equal(mains(page(await open(), 'season')), 1);
  assert.equal(mains(page(await open({ seasons: [season('2026-06-01', '2026-08-30')] }), 'season')), 0);
});

// ---------- the lifting steps ----------
test('barbells are asked about in the app, with what clean means, and the condition is in sight', () => {
  const code = read('js/ui/lifting.js');
  assert.doesNotMatch(code, /[^.\w]confirm\(/, 'not in the browser\'s own box');
  assert.match(code, /Only if every rep has been clean lately: back flat, knees over your toes, no grinding\./);
  assert.match(code, /Barbells come after ' \+ BARBELL_SESSIONS \+ ' sessions with clean reps, and start with four easy weeks\./);
});
test('the steps count up to 8 sessions and no further', async () => {
  const lifts = n => Object.fromEntries(Array.from({ length: n }, (_, i) => ['2026-02-' + String(i + 2).padStart(2, '0'), { p: 2, d: 2, op: 2, od: 2, sp: 0, sd: 0, vp: 0, vd: 0, status: 'complete' }]));
  const few = page(await open({}, { compliance: lifts(3) }), 'lifting');
  assert.match(few, />3\/8</);
  assert.equal(mains(few), 0);
  const many = page(await open({}, { compliance: lifts(20) }), 'lifting');
  assert.match(many, />8\/8</);
  // Without a gym nobody is asked for more sessions.
  assert.doesNotMatch(page(await open({ equipment: { has: 'none', since: '2026-03-02', gone: '2026-03-02' } }, { compliance: lifts(20) }), 'lifting'), /\/8<|data-barbells/);
});

// ---------- the limits ----------
test('the count by Save says how much is left out and how much is lighter', async () => {
  const app = await open(), count = areas => app.call('limitsCountText', { areas, skipEx: [] });
  assert.equal(count({}), 'Nothing is limited: you get the full plan.');
  assert.match(count({ speed: 'skip' }), /^\d+ exercises left out(, \d+ lighter)?\.$/);
  const html = app.call('limitsEffectHtml', { areas: { squat: 'skip', hinge: 'skip', push: 'skip', pull: 'skip', core: 'skip' }, skipEx: [] });
  assert.match(inSight(html), /No lifting is planned while this is set\./, 'not behind the tap that shows the names');
});
test('the advice about pain is at the top of the limits after a workout, and the other advice is always there', () => {
  const code = read('js/ui/limits.js');
  assert.match(code, /later \? cautionList\(adviceFor\('pain'\)\) : ''/);
  assert.match(code, /body\.innerHTML = \(limitsIntro \?/);
});

// ---------- where it is saved ----------
test('the top of You says that nothing is in the cloud, and only when that is so', async () => {
  const app = await open(), user = { email: 'a@example.com' };
  const notice = ({ linked = false, deleting = null, ...sync } = {}) => {
    app.run("metaSet('linkedUid', " + (linked ? "'a'" : 'null') + "); metaSet('deleting', " + JSON.stringify(deleting) + ')', 'metaSet');
    app.run('Object.assign(Sync, ' + JSON.stringify({ user: null, auth: null, loaded: null, linking: false, starting: false, error: '', available: true, ...sync }) + ')', 'syncLinked');
    const html = app.run('onlyHereHtml()', 'onlyHereHtml');
    assert.ok((html.match(/class="button main"/g) || []).length <= 1);
    assert.doesNotMatch(html, /caution|alert-triangle/, 'the triangle is for safety');
    return html && html.match(/<h3.*<\/svg>(.*?)<\/h3>/)[1] + ': ' + html.match(/<button[^>]*>(.*?)<\/button>/)[1];
  };
  const ONLY = 'Saved on this device only: Create an account', OUT = 'You are signed out: Sign in again';
  assert.equal(notice(), ONLY);
  assert.equal(notice({ available: false }), ONLY, 'an address without a cloud');
  assert.equal(notice({ starting: true }), ONLY, 'it doesn\'t come and go while the app starts');
  assert.equal(notice({ error: 'popup' }), ONLY, 'a sign-in that failed');
  assert.equal(notice({ user }), 'Not in your account yet: Try again', 'the signal went on the way');
  assert.equal(notice({ user, linked: true, auth: {}, loaded: 'server' }), '');
  app.run('Object.assign(Sync, { linking: true, user: {} })', 'syncLinked'); app.run("metaSet('linkedUid', null)", 'metaSet');
  assert.match(app.run('onlyHereHtml()', 'onlyHereHtml'), /Checking your account…/, 'it stays until it has worked');
  // Nobody with an account reads that they are signed out before Firebase has said so.
  assert.equal(notice({ linked: true }), '');
  assert.equal(notice({ linked: true, auth: {}, starting: true }), '');
  assert.equal(notice({ linked: true, auth: {} }), OUT);
  assert.equal(notice({ deleting: { uid: 'a', step: 'data' } }), '', 'its page says how far it got');
});

// ---------- account and backup ----------
const PERSON = { email: 'a@example.com' };
const account = (app, { state, user = null, linked = false, deleting = null }) => {
  app.run("metaSet('linkedUid', " + (linked ? "'a'" : 'null') + ')', 'metaSet');
  return app.run('accountBody(' + JSON.stringify({ state, user, linked, deleting }) + ')', 'accountBody');
};
test('the account page has one main button at most, and every way out of trouble', async () => {
  const app = await open(), ids = html => Array.from(html.matchAll(/<button type="button" class="button[^"]*" id="([\w-]+)"/g), m => m[1]);
  const OUT = ['backup-first', 'delete-device'], ALL = ['sync-now', 'sync-signout', 'backup-first', 'delete-account'];
  for(const [about, state, buttons, main] of [
    ['no cloud here', { state: 'unconfigured' }, OUT, 0],
    ['never signed in', { state: 'signed-out' }, ['sync-signin', ...OUT], 1],
    ['signed out by itself', { state: 'signed-out', linked: true }, ['sync-signin', 'sync-signout'], 1],
    ['synced', { state: 'synced', user: PERSON, linked: true }, ALL, 0],
    ['offline', { state: 'offline', user: PERSON, linked: true }, ALL, 0],
    ['an error', { state: 'error', user: PERSON, linked: true }, ALL, 0],
    ['an error before signing in', { state: 'error' }, ['sync-signin', ...OUT], 1],
    ['deleting', { state: 'deleting', user: PERSON, linked: true, deleting: { step: 'data' } }, ['delete-finish', 'sync-now', 'backup-first'], 1],
    ['deleting, the account is left', { state: 'deleting', user: PERSON, linked: true, deleting: { step: 'account' } }, ['delete-finish', 'delete-keep', 'backup-first'], 1],
    ['deleting, signed out', { state: 'deleting', linked: true, deleting: { step: 'account' } }, ['delete-finish', 'sync-signout', 'backup-first'], 1]
  ]){
    const html = account(app, state);
    assert.deepEqual(ids(html), buttons, about);
    assert.equal(mains(html), main, about);
    assert.match(html, /href="privacy\.html"/, about);
  }
  assert.match(inSight(account(app, { state: 'signed-out' })), /Without an account there is no other copy unless you downloaded one\./);
  assert.match(inSight(account(app, { state: 'synced', user: PERSON, linked: true })), /You choose whether to keep the data on this device\./);
});
test('a backup has its own page, which warns only when there is no other copy', async () => {
  const app = await open(), html = page(app, 'backup');
  assert.equal(mains(html), 1);
  assert.match(inSight(html), /You have no backup yet\. Your training log is saved only on this device\..*keep it private/);
  assert.equal(app.call('backupWords'), 'None yet');
  app.run("metaSet('linkedUid', 'a')", 'metaSet');
  // Linked says only that there was an account once. Only Synced means that the cloud has everything.
  assert.equal(app.call('backupWords'), 'None yet');
  const says = (...args) => app.call('backupText', ...args);
  assert.match(says('synced', true, ''), /already has a copy/);
  for(const state of ['deleting', 'signed-out', 'offline', 'error']) assert.doesNotMatch(says(state, true, ''), /already has a copy/, state);
  for(const last of ['', 'Mon, Mar 2']) assert.match(says('deleting', true, last), /this device may have the only copy/);
  assert.match(says('offline', true, ''), /may have changes that are nowhere else/);
  app.run("metaSet('lastBackupAt', new Date('2026-03-02T12:00').getTime())", 'metaSet');
  assert.equal(app.call('backupWords'), 'Mon, Mar 2');
  assert.doesNotMatch(html, /delete-/);
});
test('what the app says about deleting and backing up names pages that exist', () => {
  const said = ['js/app.js', 'js/storage/account.js', 'js/storage/local.js', 'js/ui/how-it-works.js', 'privacy.html', 'README.md'].map(read).join('\n');
  assert.doesNotMatch(said, /Sync and backup|from this card/);
});
