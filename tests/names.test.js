// Players read plain names, never the code's own. The list is in old-names.mjs. This reads every
// text in the code and in days drawn in the seasons and states that change what a day says.
// npm run check:screens looks for the same names on every screen.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { openApp } = require('./load-app.js');

const ROOT = path.join(__dirname, '..'), MON = '2026-03-09';
// Words drawn in a day, with those only a screen reader says.
const wordsIn = html => html.replace(/<[^>]*>/g, tag => ' ' + Array.from(tag.matchAll(/(?:aria-label|title|placeholder)="([^"]*)"/g), m => m[1]).join(' ') + ' ');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const open = (settings, events) => openApp({ now: MON + 'T09:00', seed: { settings2: { tier: 'foundation', foundationStart: '2026-01-05', plansSince: MON, ...settings }, ...(events && { events }) } });
const names = import('./old-names.mjs').then(m => m.OLD_NAMES);
const found = (text, list) => Array.from(text.matchAll(new RegExp(list, 'g')), m => text.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, ' '));

// Quoted text with a space or a capital in it, which is what a player might read. Comments go.
function shownTexts(file){
  const code = read(file).replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, '').replace(/([;,{}(\]])\s*\/\/ .*$/gm, '$1');
  return (code.match(/'(?:[^'\\\n]|\\.)*'|`[^`]*`|"(?:[^"\\\n]|\\.)*"/g) || []).map(t => t.replace(/\$\{[^}]*\}/g, ''))
    .filter(t => /[ A-Z]/.test(t) && !/^'RPE (\d-\d)?'$/.test(t));
}
const modules = ['js/app.js', 'js/data.js'].concat(['engine', 'storage', 'ui'].flatMap(d => fs.readdirSync(path.join(ROOT, 'js', d)).map(f => 'js/' + d + '/' + f)));

test('no text in the code uses an old name or a place that is gone', async () => {
  const list = await names, wrong = modules.flatMap(f => shownTexts(f).flatMap(t => found(t, list).map(at => f + ': ' + at)));
  assert.deepEqual(wrong, []);
});
test('neither page uses an old name', async () => {
  const list = await names;
  for(const f of ['breakside.html', 'privacy.html']) assert.deepEqual(found(wordsIn(read(f).replace(/<!--[^]*?-->|<style>[^]*?<\/style>|<script[^]*?<\/script>/g, ' ')), list), [], f);
});

const STATES = {
  'first lifts': {},
  'the lifting cycle': { settings: { tier: 'advanced' } },
  'in-season': { settings: { tier: 'advanced', seasonPhase: 'inseason' } },
  'after the season': { settings: { seasonPhase: 'postseason' } },
  'a lighter week': { settings: { tier: 'advanced', deloadWeeks: { noted: MON, weeks: [MON] } } },
  'resting up': { settings: { tier: 'advanced' }, events: [{ id: 'ev', name: 'Regionals', type: 'Tournament', start: '2026-03-14', end: '2026-03-15', prepDays: 4, recoveryDays: 2, pointLength: null }] },
  'a Lighter day': { answers: { feel: 2, freshness: 4 } },
  'an Easy day': { answers: { feel: 1, freshness: 2 } },
  'limits': { limits: { areas: { speed: 'easy', squat: 'easy' }, skipEx: [], note: '', since: MON } },
  'games': { games: true }
};
for(const [state, { settings = {}, events, answers, limits, games }] of Object.entries(STATES)) test('no old name in a week of ' + state, async () => {
  const app = await open(settings, events);
  if(limits) await app.setLimits(limits);
  if(games){ await app.setGame('2026-03-10', 3); await app.setGame('2026-03-14', 4); }
  if(answers) for(const d of app.call('weekDates', MON)) await app.checkIn(d, answers);
  const w = await app.openWeek(MON), list = await names;
  for(const d of w.days){
    const day = { ...d, rows: w.rowsByDate[d.dateStr] };
    app.call('annotateRows', day, day.rows);
    const html = app.call('dayChipsHtml', day) + app.call('exerciseRowsHtml', day, day.rows) + (app.call('dayNoteText', day) || '') + app.call('daySummaryText', day);
    assert.deepEqual(found(wordsIn(html), list), [], d.day);
  }
});

// ---------- effort ----------
test('effort is reps left, or out of 10 where nobody counts reps', async () => {
  const app = await open(), say = (label, scale, id) => app.call('effortText', { label }, scale, id && { id });
  assert.equal(say('RPE 6-7'), 'stop with 3-4 reps left');
  assert.equal(say('RPE 7-8'), 'stop with 2-3 reps left');
  assert.equal(say('RPE 8-9'), 'stop with 1-2 reps left');
  const [carry] = app.get('FIXED_AMOUNT'), [pair] = Object.keys(app.get('PAIRS'));
  assert.equal(say('RPE 7-8', 1, carry), 'about 7-8 out of 10 for effort');
  assert.equal(say('RPE 7-8', 0.65, carry), 'no more than 7 out of 10 for effort');
  assert.equal(say('RPE 7-8', 1, pair), 'stop with 2-3 reps left on the lift');
});
test('a lower effort asks for as many reps left as the planner means, never fewer', async () => {
  const app = await open();
  for(const label of ['RPE 6-7', 'RPE 7-8', 'RPE 8-9']) for(const scale of [0.4, 0.5, 0.65, 0.7, 0.8, 0.9]){
    const most = Number(app.call('readinessRpeCap', label, scale).match(/\d+/)[0]), left = Number(app.call('effortText', { label }, scale).match(/at least (\d+)/)[1]);
    assert.equal(left, 10 - most, label + ' at ' + scale);
    assert.ok(left >= 10 - Number(label.slice(-1)), label + ' at ' + scale);
  }
});
test('only the lower effort shows on a Lighter day, on the card and in the day\'s list', async () => {
  const app = await open({ tier: 'advanced' });
  const before = await app.openWeek(MON), date = before.days.find(d => before.rowsByDate[d.dateStr].some(r => r.color === 'orange')).dateStr;
  await app.checkIn(date, { feel: 2, freshness: 4 });
  const w = await app.openWeek(MON), d = { ...w.days.find(x => x.dateStr === date), rows: w.rowsByDate[date] };
  app.call('annotateRows', d, d.rows);
  for(const html of [app.call('exerciseRowsHtml', d, d.rows), app.call('dayChipsHtml', d)]){
    assert.match(html, /stop with at least \d reps left/);
    assert.doesNotMatch(html, /stop with \d-\d reps left/);
  }
});
