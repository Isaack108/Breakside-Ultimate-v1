// The exercise library: what it lists, what it says about an exercise the plan leaves out, its search and its sheet.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const open = (settings = {}) => openApp({ now: '2026-03-11T09:00', seed: { settings2: { tier: 'foundation', foundationStart: '2026-01-05', ...settings } } });
const COLORS = ['orange', 'skill', 'blue', 'red', 'prevention', 'green'];
const listed = app => COLORS.flatMap(c => app.call('libraryKinds', c).flatMap(k => k.list.map(ex => ex.id)));
const sheet = (app, id) => app.call('librarySheetHtml', id);
// The words under an exercise's name in the list, or ''.
const under = (app, id) => (app.call('libraryHtml').match(new RegExp('id="library-' + id + '"[^]*?</button>'))[0].match(/<span class="quiet">([^<]*)</) || ['', ''])[1];
const shut = app => app.call('libraryHtml', '').match(/class="opens open"/g);

test('every exercise is listed once, but not the shuttles, which are no longer planned', async () => {
  const app = await open(), ids = listed(app), bank = app.run('Object.values(EXERCISES).flat().flatMap(c=>c.list.map(x=>x.id))', 'EXERCISES');
  const shuttles = ['b2', 'b8', 'b9', 'b21'];
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual([...ids].sort(), [...new Set(bank)].filter(id => !shuttles.includes(id)).sort());
  const html = app.call('libraryHtml');
  for(const id of ids) assert.equal(html.split('id="library-' + id + '"').length, 2, id);
  assert.equal(shut(app), null, 'every pillar starts closed');
  // What a pillar says it holds is what it holds.
  const counts = Array.from(html.matchAll(/class="number">(\d+)<small>exercises</g), m => Number(m[1]));
  assert.equal(counts.length, 6);
  assert.equal(counts.reduce((a, b) => a + b), ids.length);
});

test('every exercise has a sheet with its amount, how to do it and what it is for', async () => {
  const app = await open();
  for(const id of listed(app)){
    const html = sheet(app, id), steps = app.run('howToSteps(findExercise(' + JSON.stringify(id) + '), true)', 'howToSteps');
    assert.doesNotMatch(html, /undefined|null|NaN/, id);
    assert.equal((html.match(/<li>/g) || []).length, steps.length, id);
    assert.ok(steps.length > 0, id);
    for(const part of ['sheet-dose', 'What it\'s for', 'data-pillar=', 'data-way-out']) assert.ok(html.includes(part), id + ' ' + part);
    // No day, so nothing to swap it on and no rest to time.
    assert.doesNotMatch(html, /data-swap|data-rest/, id);
  }
});

test('when to stop is in the sheet of every sprint and every throw, in bold, as on Today', async () => {
  const app = await open();
  for(const id of listed(app)){
    const html = sheet(app, id), ex = 'findExercise(' + JSON.stringify(id) + ')';
    assert.equal(/<b>Stop at any grab or tightness\.<\/b> Don&#39;t test it|<b>Stop at any grab or tightness\.<\/b> Don't test it/.test(html), !!app.run('sprintNote(' + ex + ')', 'sprintNote'), id);
    assert.equal(/<b>Stop if your shoulder or elbow hurts\.<\/b>/.test(html), !!app.run('throwNote(' + ex + ')', 'throwNote'), id);
  }
  assert.match(sheet(app, 'r15'), /Stop at any grab/);
  assert.match(sheet(app, 's1'), /Stop if your shoulder/);
});

test('an exercise the plan leaves out says why, in the list and in its sheet', async () => {
  const app = await open();
  assert.equal(under(app, 'r15'), '');
  assert.equal(under(app, 'r1'), 'Comes with Advanced');
  assert.match(sheet(app, 'r1'), /Your plan adds it in Advanced, once you have the base for it/);
  assert.equal(under(app, 'o31'), 'Comes with barbells');
  assert.match(sheet(app, 'o31'), /adds it with barbells/);
  await app.setLimits({ areas: { speed: 'skip', squat: 'easy' }, skipEx: ['g2'] });
  // The limits come first: the player set them, and can take them back.
  assert.equal(under(app, 'r1'), 'Left out by your limits');
  assert.match(sheet(app, 'r1'), /Your injury limits leave it out[^]*Your plan adds it in Advanced/);
  assert.equal(under(app, 'g2'), 'You skip this one');
  const gone = await open({ equipment: { has: 'none', since: '2026-03-02', gone: '2026-03-02' } });
  assert.equal(under(gone, 'o1'), 'Only with a full gym');
  assert.match(sheet(gone, 'o1'), /Your plan has it only with a full gym\. You can change what you have under Equipment/);
});

test('work of the player\'s own stage that hasn\'t joined yet says so', async () => {
  const app = await open();
  // A new player has neither pulls nor flying sprints.
  assert.equal(under(app, 's5'), 'Comes in a few weeks');
  assert.equal(under(app, 'r24'), 'Comes in a few weeks');
  assert.equal(under(app, 's1'), '');
  // Build adds its work one kind at a time, and someone who skipped to it starts with none.
  const build = await open({ tier: 'build' });
  for(const id of ['r27', 'r31', 'r9', 'b1']) assert.equal(under(build, id), 'Not in your plan now', id);
  // Advanced, but still on the lifting steps.
  const advanced = await open({ tier: 'advanced', liftsByStep: true });
  assert.equal(advanced.call('hasAdvancedLifts'), false);
  for(const id of ['o12', 'o14', 'o20']) assert.equal(under(advanced, id), 'Comes after barbells', id);
  assert.equal(under(await open({ tier: 'advanced' }), 'o12'), '');
});
  if(!advanced.call('hasAdvancedLifts')) for(const id of ['o12', 'o14', 'o20']) assert.equal(under(advanced, id), 'Comes after barbells', id);
  else assert.fail('this player should be on the lifting steps');
});

test('an exercise that an Easier limit makes lighter says so, because the amount is the usual one', async () => {
  const app = await open();
  await app.setLimits({ areas: { cutting: 'easy' } });
  const eased = listed(app).filter(id => app.run('!limitBlocks(findExercise("' + id + '")) && easedAreas(findExercise("' + id + '")).length > 0', 'easedAreas'));
  assert.ok(eased.length > 5);
  for(const id of eased){
    const isWarmUp = ['g15', 'g16'].includes(id);
    assert.equal(/Lighter for your limits/.test(sheet(app, id)), !isWarmUp, id);
  }
  assert.match(app.call('libraryHtml'), /Lighter for your limits/);
});

test('the bottom of a sheet offers what makes sense: skip it, bring it back, or only the limits', async () => {
  const app = await open(), has = (id, what) => sheet(app, id).includes(what);
  assert.ok(has('r15', 'data-skip="r15"') && has('r15', 'data-open-limits') && !has('r15', 'data-bring-back'));
  await app.setLimits({ areas: { groin: 'skip' }, skipEx: ['s1'] });
  assert.ok(has('s1', 'data-bring-back="s1"') && !has('s1', 'data-skip'));
  // Left out already, so skipping it as well would change nothing.
  assert.ok(!has('g2', 'data-skip') && has('g2', 'data-open-limits'));
  // Skipping one hard throw also leaves out the others, which the player didn't skip by name.
  assert.equal(under(app, 's2'), 'Left out by your limits');
  // Back in, with every other limit as it was.
  await app.call('bringBack', 's1');
  assert.deepEqual(app.run('JSON.stringify([limits().areas, limits().skipEx])', 'limits'), JSON.stringify([{ groin: 'skip' }, []]));
  assert.equal(under(app, 's2'), '');
  const gone = await open({ equipment: { has: 'none', since: '2026-03-02', gone: '2026-03-02' } });
  assert.doesNotMatch(sheet(gone, 'o9'), /sheet-foot/, 'the plan never asks for it');
});

test('the search finds an exercise by its name, its use or its kind, and says nothing else', async () => {
  const app = await open(), found = typed => app.call('librarySearch', typed).flatMap(x => x.found.map(f => f.ex.id));
  assert.ok(found('NORDIC').includes('g1'));
  assert.ok(found('groin').includes('g2'));
  assert.ok(found('hop landing').includes('g19'), 'every word, in any order');
  // Words that players use and the names don't have.
  assert.deepEqual(found('flick'), ['s2']);
  assert.ok(found('core').includes('g9') && found('core').includes('o12'));
  assert.deepEqual(found('volleyball'), []);
  assert.deepEqual(found('shuttle'), []);
  assert.doesNotMatch(app.call('libraryHtml', 'nordic'), /class="opens/);
  assert.doesNotMatch(app.call('libraryHtml', '<img'), /<img/);
  assert.match(app.call('libraryHtml', '   '), /class="opens/, 'spaces are not a search');
});

test('what an exercise is for is said without a coach\'s terms, and promises nothing the research doesn\'t', async () => {
  const app = await open(), rows = JSON.parse(app.run('JSON.stringify(Object.values(EXERCISES).flat().flatMap(c=>[{ id: c.key, text: c.label }].concat(c.list.map(x=>({ id: x.id, text: x.ben })))))', 'EXERCISES'));
  const TERMS = /\b(?:CNS|RSA|COD|Z2|CoD|RFD|SSC|eccentric|concentric|isometric|posterior chain|unilateral|bilateral|plyo\w*|reactive|prehab|proprioception|supramaximal|parasympathetic|fascia\w*|aerobic|anaerobic|lactate|adductor\w*|stiffness|deceleration|kinetic|anti-\w+|work:rest|ACL)\b/i;
  for(const { id, text } of rows){
    assert.doesNotMatch(text, TERMS, id + ': ' + text);
    assert.doesNotMatch(text, / [&—–] |prevents? /, id + ': ' + text);
  }
});
