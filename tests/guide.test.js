// How Breakside works: that every topic is there, leads somewhere, and keeps the facts a player must not miss.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { openApp } = require('./load-app.js');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const open = (settings = {}) => openApp({ now: '2026-03-11T09:00', seed: { settings2: { tier: 'foundation', foundationStart: '2026-01-05', ...settings } } });
const topics = app => app.run('Object.keys(GUIDE_PAGES)', 'GUIDE_PAGES');
const page = (app, name) => app.call('guidePageHtml', 'guide-' + name);
const plain = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,:;])/g, '$1');

test('every topic is in the list once, with a line, and has its page', async () => {
  const app = await open(), list = app.call('guideListHtml'), all = Array.from(topics(app));
  assert.ok(all.length > 15);
  assert.deepEqual(Array.from(list.matchAll(/id="(guide-[\w-]+)"/g), m => m[1]).sort(), [...all].sort());
  for(const name of all){
    const { title, line } = JSON.parse(app.run('JSON.stringify(GUIDE_PAGES["' + name + '"])', 'GUIDE_PAGES'));
    assert.ok(title && line && !/\.$/.test(line), name);
    assert.ok(app.call('isGuidePage', name));
    const html = app.call('guidePageHtml', name);
    assert.doesNotMatch(html, /undefined|null|NaN|\$\{/, name);
    // Every tag that opens closes.
    for(const tag of ['p', 'ul', 'li', 'b', 'i', 'table', 'tr', 'td', 'h3', 'div']) assert.equal((html.match(new RegExp('<' + tag + '[ >]', 'g')) || []).length, (html.match(new RegExp('</' + tag + '>', 'g')) || []).length, name + ' ' + tag);
  }
  assert.ok(app.call('isGuidePage', 'guide'));
  assert.equal(app.call('isGuidePage', 'goal'), false);
});

test('every button leads to a page that exists, and that this player has', async () => {
  const ways = (app, name) => Array.from(app.call('guidePageHtml', name).matchAll(/data-to="([\w-]+)"/g), m => m[1]), app = await open();
  for(const name of topics(app)) for(const to of ways(app, name)) assert.ok(to === 'library' || app.call('isYouPage', to) || app.call('isProgressPage', to), name + ' to ' + to);
  assert.ok(ways(app, 'guide-lifting').includes('lifting'));
  // No lifting steps in Advanced, and no vibration where the phone can't.
  assert.ok(!ways(await open({ tier: 'advanced' }), 'guide-lifting').includes('lifting'));
  assert.ok(!ways(app, 'guide-phone').includes('buzz'));
  assert.match(page(app, 'limits'), /data-open-limits/);
});

test('what keeps a player safe is there', async () => {
  const app = await open(), says = (name, ...facts) => facts.forEach(f => assert.match(plain(page(app, name)), f, name)), warns = (name, fact) => assert.ok(Array.from(page(app, name).matchAll(/<div class="caution">[^]*?<\/div><\/div>/g), m => plain(m[0])).some(t => fact.test(t)), name + ' ' + fact);
  warns('limits', /lasts more than a week or two, keeps getting worse, or changes how you move is worth showing a physio or doctor/);
  warns('check-in', /pain or illness[^]*when to see a clinician/);
  warns('away', /Leave that work unticked if anything hurt/);
  warns('workout', /free of pain before harder work comes back/);
  warns('lifting', /Never lift to failure/);
  warns('tests', /Not every landing clean/);
  says('check-in', /hip, leg or foot takes out every sprint, jump and cut, landing drills, calf raises, Nordics and Copenhagens/, /back or upper body takes out hard throwing and arm care/, /Nordics and Copenhagens don't/);
  says('limits', /also takes out what would hurt the same way: all hard throws, all top-speed sprints, or every hard jump if it was a landing drill/);
  // These happen on Skip only: on Easier the build-ups and the sideways running are still there.
  for(const f of [/On Skip, warm-ups end in easy runs under 70%/, /on Skip, with a full gym it moves to the bike/, /On Skip, the field warm-up is easy running with nothing sideways/]) says('limits', f);
  says('lifting', /while any limit is set on your legs/);
  says('events', /Lifting stops 48 hours out/, /last lift is at least 5 days out/);
  says('tests', /Once something hurts/, /in the 7 days before a tournament/, /three clean landings in a row/);
  says('away', /hard cuts, jumps and all-out sprints wait until your accelerations are done and ticked without pain/, /Ill: one Easy day, then one Lighter day/);
  says('games', /The day before has no sprints, jumps, layouts, hard cuts or conditioning/);
});

test('its numbers are the ones the app uses', async () => {
  const app = await open(), n = name => app.run(name, name), stages = plain(page(app, 'stages')), score = plain(page(app, 'score'));
  assert.match(stages, new RegExp(n('BUILD_WEEKS_REQUIRED') + ' of them in Build'));
  assert.match(stages, new RegExp(n('LANDING_SESSIONS_REQUIRED') + ' landing sessions'));
  // Each level of a practice has the words that Plan shows.
  for(const { label, abbr } of JSON.parse(app.run('JSON.stringify(GAME_LEVELS)', 'GAME_LEVELS')).slice(1)) assert.ok(page(app, 'games').includes(label) && page(app, 'games').includes(abbr), abbr);
  // Only the last days before a tournament are excused.
  assert.match(score, /last 3 days before a tournament and the recovery days after it/);
  // Practices before and after an event stay; only its own days replace them.
  assert.match(plain(page(app, 'events')), /event replaces the practices and games you set on its own days/);
});

test('the guide is opened as pages, so a reload or Forward finds it again', () => {
  const panels = read('js/ui/panels.js');
  assert.match(panels, /isPage = name => name === 'library' \|\| isGuidePage\(name\)/);
  assert.match(panels, /isGuidePage\(name\) \? 'guide'/);
});
