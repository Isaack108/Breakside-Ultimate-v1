'use strict';
// First-run setup: who is asked what, what each answer saves, and the day a new player's training counts from.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./load-app.js');

const WED = '2026-03-11T17:10';
const ALL = ['welcome', 'age', 'name', 'goal', 'equipment', 'week', 'season', 'watch', 'ready'];
const TRAINED = { settings2: { tier: 'foundation', foundationStart: '2026-01-05' }, progressionStart: '2026-01-05', 'check:2026-03-09': ['Monday:orange:hinge:0'] };
const open = (seed = {}, more = {}) => openApp({ now: WED, setup: true, seed, ...more });
const planNow = app => app.run('plan && { steps: plan.steps, at: plan.at, trains: plan.trains }', 'isSettingUp');
// Answers the question on screen the way its button does.
const give = (app, save = '()=>{}') => app.call('() => giveAnswer(null, ' + save + ')');
const at = app => app.run('stepNow()', 'stepNow');
const back = async app => { app.run('goBack()', 'openStep'); await app.call('renderSetup'); };
const week = (app, days) => app.run('keep({ week: ' + JSON.stringify(days) + ' })', 'isSettingUp');
const TUE_SUN = { Tuesday: { kind: 'practice', level: 3 }, Sunday: { kind: 'game', level: 4 } };
const ANSWERS = { age: 'confirmAdult', name: '()=>saveName("Sam")', goal: '()=>chooseGoal("regular")', equipment: '()=>changeEquipment("gym")', week: 'keepWeek', season: 'askSeasonLater', watch: '()=>chooseWatch("garmin")' };
async function answerUntil(app, last, answers = {}){
  while(at(app) !== last) await give(app, answers[at(app)] || ANSWERS[at(app)]);
}
const finish = app => app.call('() => giveAnswer && finish()');
const through = async (app, answers = {}, days = TUE_SUN) => { week(app, days); await answerUntil(app, 'ready', answers); await finish(app); };
const settingsOf = app => app.stored('settings2');

// ---------- who is asked what ----------
test('a new player is asked everything, and someone who trains only what is missing', async () => {
  assert.deepEqual(planNow(await open()), { steps: ALL, at: 'welcome', trains: false });
  const asked = async seed => { const p = planNow(await open({ ...TRAINED, ...seed })); return p && p.trains && p.steps.join(' '); };
  const s = more => ({ settings2: { ...TRAINED.settings2, ...more } });
  assert.equal(await asked({}), 'age name goal equipment week season watch');
  assert.equal(await asked({ 'daystatus2:2026-03-10': { level: 3, kind: 'practice', off: false } }), 'age name goal equipment season watch');
  assert.equal(await asked({ events: [{ id: 'ev', name: 'Regionals', type: 'Tournament', start: '2026-05-02', end: '2026-05-03', prepDays: 3, recoveryDays: 2 }] }), 'age name goal equipment season watch');
  assert.equal(await asked(s({ goalPicks: [{ from: '2026-01-05', goal: 'light' }] })), 'age name equipment week season watch');
  assert.equal(await asked(s({ equipment: { has: 'none', since: '2026-02-01', gone: '2026-02-01' } })), 'age name goal week season watch');
  assert.equal(await asked(s({ seasons: [{ start: '2026-03-01', end: '2026-05-31' }] })), 'age name goal equipment week watch');
  assert.equal(await asked(s({ seasonAskOn: '2026-04-20' })), 'age name goal equipment week watch', 'said not sure lately');
  assert.equal(await asked(s({ watch: { is: 'oura', from: null, on: '2026-02-01', was: null } })), 'age name goal equipment week season');
  assert.equal(await asked(s({ adult: true, name: 'Sam' })), 'goal equipment week season watch');
});

test('anything trained or planned makes someone a player, and settings alone do not', async () => {
  const trains = async seed => planNow(await open(seed)).trains;
  assert.equal(await trains({ settings2: { goalPicks: [{ from: '2026-03-09', goal: 'light' }], foundationStart: '2026-01-05' } }), false);
  for(const seed of [{ 'check:2026-03-01': [] }, { 'readiness:2026-03-10': { logged: true, feel: 4, freshness: 4 } }, { compliance: { '2026-03-09': { p: 3, d: 0, status: 'missed' } } },
    { overload: { '2026-03-09': { 'Monday:orange:hinge:0': { exId: 'o1', w: 100, reps: 5, rpe: 7 } } } }, { tests: [{ date: '2026-03-01', sprint: 1.8 }] },
    { activities: [{ id: 'mn_1', date: '2026-03-01', type: 'Run', min: 30, source: 'manual' }] }, { 'daystatus2:2026-03-17': { level: 3, kind: 'practice', off: false } }])
    assert.equal(await trains(seed), true, JSON.stringify(seed));
  // Games from a setup that was left halfway, here or on another device.
  assert.equal(await trains({ settings2: { adult: true }, 'daystatus2:2026-03-17': { level: 3, kind: 'practice', off: false } }), false);
});

test('a player with nothing missing is asked nothing, and setup is never asked twice', async () => {
  const app = await open({ ...TRAINED, 'daystatus2:2026-03-10': { level: 3, kind: 'practice', off: false }, settings2: { ...TRAINED.settings2, adult: true, name: 'Sam', goalPicks: [{ from: '2026-01-05', goal: 'light' }],
    equipment: { has: 'none', since: '2026-02-01', gone: '2026-02-01' }, seasons: [{ start: '2026-03-01', end: '2026-05-31' }], watch: { is: 'oura', from: null, on: '2026-02-01', was: null } } });
  assert.equal(planNow(app), null);
  assert.equal(settingsOf(app).setupDone, '2026-03-11');
  const fresh = await open();
  await through(fresh);
  assert.equal(planNow(fresh), null);
  assert.equal(planNow(await open({}, { storage: fresh.storage, now: '2026-06-01T09:00' })), null);
});

// ---------- Welcome: where the training is saved ----------
const ways = (app, { linked = false, plan = {}, ...sync } = {}) => {
  app.run("metaSet('linkedUid', " + (linked ? "'a'" : 'null') + ')', 'metaSet');
  app.run('keep(' + JSON.stringify({ signing: false, ...plan }) + ')', 'isSettingUp');
  app.run('Object.assign(Sync, ' + JSON.stringify({ user: null, loaded: null, linking: false, starting: false, ...sync }) + ')', 'syncLinked');
  const html = app.run('startWaysHtml()', 'startWaysHtml');
  return { ids: Array.from(html.matchAll(/id="([\w-]+)"/g), m => m[1]), mains: (html.match(/class="button main"/g) || []).length, says: html.replace(/<[^>]+>/g, ' ') };
};
test('Welcome offers an account first and this device second, and always a way to start', async () => {
  const app = await open(), user = { email: 'a@example.com' };
  const fresh = ways(app);
  assert.deepEqual(fresh.ids, ['setup-sign-in', 'setup-start-now', 'setup-have', 'setup-restore']);
  assert.match(fresh.says, /saves your training in the cloud.*Create an account .*Save on this device only .*What is saved and who can see it/s);
  const all = ['setup-start-now', 'setup-restore'];
  for(const [about, state, ids, words] of [
    ['opening Google\'s page', { plan: { signing: true }, starting: true }, all, /Checking your account…/],
    ['looking at what the account has', { user, linking: true }, all, /Checking your account…/],
    ['its history is on the way', { user, linked: true }, all, /Checking your account…/],
    ['an empty account', { user, linked: true, loaded: 'server' }, all, /You are signed in\. This account has no training yet\./],
    ['no signal, with an account', { linked: true }, all, /Your account syncs when you have signal\./],
    ['the signal went while it was being looked at', { user, plan: { signing: true } }, ['setup-start-now', 'setup-again', 'setup-restore'], /nothing is saved there yet/],
  ]){
    const now = ways(app, state);
    assert.deepEqual(now.ids, ids, about);
    assert.match(now.says, words, about);
    assert.equal(now.mains, 1, about);
    assert.doesNotMatch(now.says, /on this device only|Create an account|made with Google/, about);
  }
});
test('Welcome says who it is for before it offers an account', async () => {
  const app = await open();
  assert.match(app.run('SETUP_PAGES.welcome.html()', 'startWaysHtml'), /For players 18 and older\./);
});
test('an account linked on Welcome doesn\'t start the questions again when another device sends something', async () => {
  const user = JSON.stringify({ email: 'a@example.com' });
  for(const late of [false, true]){   // also when it was still being checked as the player went on
    const app = await open(), link = () => { app.run("metaSet('linkedUid', 'a')", 'metaSet'); app.run('Object.assign(Sync, { user: ' + user + ', linking: false })', 'syncLinked'); app.call('paintSetupAccount'); };
    if(late) await answerUntil(app, 'name');
    link();
    await answerUntil(app, 'goal');
    await app.call('setupAgain');
    assert.equal(at(app), 'goal', String(late));
  }
});

// ---------- the answers ----------
test('each answer is saved at once, and where the player is comes back after closing', async () => {
  const app = await open(), storage = app.storage;
  week(app, TUE_SUN);
  for(const [i, step] of ALL.slice(0, -1).entries()){
    assert.equal(at(app), step);
    await give(app, ANSWERS[step]);
    const again = await open({}, { storage: new Map(storage) });
    assert.equal(at(again), ALL[i + 1], 'after ' + step);
    assert.deepEqual(again.run('pages.map(p=>p.id)', 'openStep'), ALL.slice(1, i + 2), 'what Back goes through');
  }
  const s = settingsOf(app);
  assert.deepEqual([s.adult, s.name, s.goalPicks, s.watch.is, s.setupDone], [true, 'Sam', [{ from: '2026-03-09', goal: 'regular' }], 'garmin', undefined]);
});

test('No to 18 saves nothing and cannot be passed by closing the app', async () => {
  const app = await open();
  await give(app);
  const before = JSON.stringify(settingsOf(app));
  await app.call('() => giveAnswer && openStep(NOT_YET)');
  assert.equal(at(app), 'not-yet');
  assert.equal(JSON.stringify(settingsOf(app)), before);
  assert.equal(at(await open({}, { storage: app.storage })), 'age');
  // Nor does anything finish setup without the answer.
  await finish(app);
  assert.equal(settingsOf(app).setupDone, undefined);
  assert.equal(at(app), 'welcome');
});

test('a Yes that is taken back takes the name with it, and never makes someone a player', async () => {
  const app = await open();
  week(app, TUE_SUN);
  await answerUntil(app, 'season');
  await app.call('() => giveAnswer && notAdult(true)');
  assert.deepEqual([settingsOf(app).adult, settingsOf(app).name], [false, '']);
  const again = await open({}, { storage: app.storage });
  assert.equal(planNow(again).trains, false);
  await finish(again);
  assert.equal(settingsOf(again).setupDone, undefined);
  assert.doesNotMatch(app.run('SETUP_PAGES["not-yet"].html()', 'setupHeadHtml'), /nothing was saved/);
});

test('an answer that was not given stays on the question', async () => {
  const app = await open();
  await give(app);
  await give(app, '()=>false');
  assert.equal(at(app), 'age');
});

test('names are trimmed, cut at 30 letters and never run as markup', async () => {
  const app = await open({}, { setup: false });
  const clean = name => app.call('cleanName', name);
  assert.deepEqual([clean('  Sam   Lee '), clean('   '), clean(null), clean('x'.repeat(50)).length, Array.from(clean('🥏'.repeat(40))).length], ['Sam Lee', '', '', 30, 30]);
  await app.call('saveName', '<b>Sam</b>');
  assert.match(app.run('SETUP_PAGES.ready.html({ shown: [], first: undefined })', 'setupHeadHtml'), /&lt;b&gt;Sam/);
  assert.equal(app.run('YOU_PAGES.name.value()', 'YOU_PAGES'), '<b>Sam</b>', 'the list escapes it');
  for(const odd of [{}, 7, null, []]){ app.set('settings.name', odd); assert.equal(app.call('playerName'), ''); }
});

const playsOn = app => Array.from(app.storage).filter(([k, v]) => k.startsWith('husky_daystatus2:') && JSON.parse(v).level > 0).map(([k, v]) => k.slice(17) + ' ' + (JSON.parse(v).kind || 'practice') + JSON.parse(v).level).sort();
test('the week fills today and the 8 weeks after this one, and another answer replaces it', async () => {
  const app = await open();
  week(app, TUE_SUN);
  await answerUntil(app, 'season');
  const plays = playsOn(app);
  assert.deepEqual([plays[0], plays[1], plays.at(-1), plays.length], ['2026-03-15 game4', '2026-03-17 practice3', '2026-05-10 game4', 17], 'Tuesday the 10th is over');
  await back(app);
  week(app, { Wednesday: { kind: 'practice', level: 2 } });
  await give(app, ANSWERS.week);
  assert.deepEqual([playsOn(app)[0], playsOn(app).length], ['2026-03-11 practice2', 9], 'today counts');
  await back(app);
  week(app, {});
  await give(app, ANSWERS.week);
  assert.deepEqual(playsOn(app), []);
});

test('a season can be put right, and Not sure takes back the one that was added', async () => {
  const app = await open();
  await answerUntil(app, 'season');
  const add = (start, end) => app.call('() => otherSeasons && (async season=>{ await saveSeasons(otherSeasons().concat(season), true); keep({ season }); })(' + JSON.stringify({ start, end }) + ')');
  await add('2026-03-28', '2026-05-24');
  await add('2026-04-04', '2026-05-24');
  assert.deepEqual(settingsOf(app).seasons, [{ start: '2026-04-04', end: '2026-05-24' }]);
  await app.call('noSeason');
  assert.deepEqual([settingsOf(app).seasons, settingsOf(app).seasonAskOn], [[], '2026-05-06']);
});

// ---------- the first day ----------
test('someone who stops halfway and comes back days later has missed nothing', async () => {
  const app = await open({}, { now: '2026-03-09T09:00' });
  week(app, TUE_SUN);
  await answerUntil(app, 'week');
  const later = await open({}, { storage: app.storage, now: '2026-03-12T09:00' });
  assert.equal(at(later), 'week');
  await give(later, ANSWERS.week);
  await later.call('firstWeek');
  assert.deepEqual([later.stored('compliance'), Array.from(later.storage.keys()).filter(k => k.startsWith('husky_plan:'))], [undefined, []]);
  await answerUntil(later, 'ready', { goal: '()=>chooseGoal("light")' });
  await finish(later);
  const s = settingsOf(later);
  assert.deepEqual([s.foundationStart, s.plansSince, s.seasonsSince, later.storage.get('husky_progressionStart'), s.setupDone], ['2026-03-12', '2026-03-12', '2026-03-02', '2026-03-12', '2026-03-12']);
  assert.equal(later.get('scoresFrom'), '');
  // The day after, only the day of setup itself is scored.
  const next = await open({}, { storage: later.storage, now: '2026-03-13T09:00' });
  assert.deepEqual(Object.keys(next.stored('compliance') || {}).filter(d => d < '2026-03-12'), []);
});

test('a midnight in the middle of setup scores nothing', async () => {
  const app = await open({}, { now: '2026-03-10T23:30' });
  await answerUntil(app, 'goal');
  app.setClock('2026-03-11T00:10');
  await app.noticeNewDay();
  assert.equal(at(app), 'goal');
  assert.equal(app.stored('compliance'), undefined);
});

test('wrong answers taken back a day later leave no trace', async () => {
  const app = await open({}, { now: '2026-03-08T20:00' });   // a Sunday
  await answerUntil(app, 'watch', { goal: '()=>chooseGoal("light")', equipment: '()=>changeEquipment("none")', season: '()=>saveSeasons([{ start: "2025-12-01", end: "2026-03-01" }], true)' });
  const later = await open({}, { storage: app.storage, now: '2026-03-09T09:00' });
  await later.call('chooseGoal', 'competitive');
  await later.call('changeEquipment', 'gym');
  await later.call('saveSeasons', [{ start: '2026-04-18', end: '2026-06-07' }], true);
  await answerUntil(later, 'ready');
  await finish(later);
  const s = settingsOf(later), clean = await open({}, { now: '2026-03-09T09:00' });
  await through(clean, { goal: '()=>chooseGoal("competitive")', season: '()=>saveSeasons([{ start: "2026-04-18", end: "2026-06-07" }], true)' }, {});
  const c = settingsOf(clean);
  for(const k of ['goalPicks', 'goalSteps', 'equipment', 'seasons', 'seasonHeld', 'postWeeks', 'seasonPhase']) assert.deepEqual(s[k], c[k], k);
  assert.equal(later.call('seasonNow', '2026-03-09').phase, 'preseason', 'the season that was over no longer makes this an easy week');
  assert.equal(later.call('goalProgress'), null, 'nothing to climb up to');
});

test('No gym is still no gym after setup', async () => {
  const app = await open();
  await through(app, { equipment: '()=>changeEquipment("none")' });
  assert.deepEqual([app.call('equipmentEntry').has, app.call('hasGym')], ['none', false]);
});

test('a new player\'s goal counts this week, and the week is planned by it', async () => {
  const app = await open();
  await through(app, { goal: '()=>chooseGoal("regular")' });
  assert.equal(app.call('goalLimits', '2026-03-09', false).step, 2);
});

test('practices never make the first week in-season', async () => {
  const app = await open({}, { now: '2026-03-09T09:00' });
  await through(app, {}, { Monday: { kind: 'practice', level: 3 }, Wednesday: { kind: 'practice', level: 3 }, Sunday: { kind: 'game', level: 4 } });
  assert.deepEqual([app.call('seasonNow', '2026-03-09').phase, app.call('seasonNow', '2026-03-16').phase], ['offseason', 'offseason']);
});

test('nothing moves for someone who already trains', async () => {
  const seed = { ...TRAINED, 'daystatus2:2026-03-10': { level: 3, kind: 'practice', off: false } }, app = await open(seed), before = settingsOf(app);
  while(at(app) !== 'watch') await give(app, { age: 'confirmAdult' }[at(app)]);
  await give(app, ANSWERS.watch);
  const s = settingsOf(app);
  assert.equal(planNow(app), null);
  for(const k of Object.keys(before)) if(k !== 'watch') assert.deepEqual(s[k], before[k], k);
  assert.deepEqual([s.adult, s.setupDone, app.storage.get('husky_progressionStart')], [true, '2026-03-11', '2026-01-05']);
  assert.ok(Object.keys(app.stored('compliance')).length, 'scored as always');
});

test('someone with only games in Plan stays a player once the age is answered', async () => {
  const app = await open({ 'daystatus2:2026-03-17': { level: 3, kind: 'practice', off: false } });
  await give(app, ANSWERS.age);
  const again = planNow(await open({}, { storage: app.storage }));
  assert.deepEqual([again.trains, again.at], [true, 'name']);
});

// ---------- accounts ----------
// A signed-in device, before and after the server has confirmed its history.
const LINKED = { _linkedUid: '"u1"' };
test('on a signed-in device the first day waits until the server has confirmed there is no training', async () => {
  const app = await open(LINKED);
  await through(app);
  assert.deepEqual([settingsOf(app).setupDone, app.get('scoresFrom'), app.call('canSnapshot', '2026-03-10')], ['2026-03-11', '2026-03-11', false]);
  const later = await open({}, { storage: app.storage, now: '2026-03-13T09:00' });
  assert.deepEqual([planNow(later), later.get('scoresFrom'), later.call('canSnapshot', '2026-03-10'), later.call('canSnapshot', '2026-03-12')], [null, '2026-03-11', false, true]);
  await later.historyArrives('server');
  assert.deepEqual([settingsOf(later).foundationStart, later.get('scoresFrom'), later.stored('_newFrom')], ['2026-03-11', '', null]);
});
test('an account with training keeps its dates', async () => {
  const app = await open(LINKED);
  await through(app);
  app.storage.set('husky_check:2026-02-02', '["x"]');
  const was = settingsOf(app).foundationStart;
  app.setClock('2026-03-12T09:00');
  await app.historyArrives('server');
  assert.deepEqual([settingsOf(app).foundationStart, app.storage.get('husky_progressionStart'), app.get('scoresFrom')], [was, '2026-03-11', '']);
});
test('opening a setup left at Ready saves nothing over an account that trained meanwhile', async () => {
  const app = await open(LINKED);
  week(app, TUE_SUN);
  await answerUntil(app, 'ready', { equipment: '()=>changeEquipment("dumbbells")' });
  const later = await open({}, { storage: new Map(app.storage), now: '2026-04-15T09:00' });
  assert.equal(at(later), 'ready');
  const before = [JSON.stringify(settingsOf(later)), later.storage.get('husky__outbox')];
  await later.call('firstWeek');
  assert.deepEqual([JSON.stringify(settingsOf(later)), later.storage.get('husky__outbox')], before);
  // Finishing all the same, before the server answers: the account's goal and its time without a gym stay as they were.
  await finish(later);
  later.storage.set('husky_check:2026-03-20', '["x"]');
  await later.call('reloadAllState');
  const s = settingsOf(later);
  await later.historyArrives('server');
  for(const k of ['goalPicks', 'equipment', 'foundationStart', 'plansSince']) assert.deepEqual(settingsOf(later)[k], s[k], k);
});
test('a goal and equipment changed in You before the server answers stay', async () => {
  const app = await open(LINKED);
  await through(app, { goal: '()=>chooseGoal("light")' });
  app.setClock('2026-03-13T09:00');
  await app.noticeNewDay();
  await app.call('chooseGoal', 'regular');
  await app.call('changeEquipment', 'none');
  await app.historyArrives('server');
  const s = settingsOf(app);
  assert.deepEqual([s.goalPicks, s.equipment.has, s.equipment.since, s.foundationStart], [[{ from: '2026-03-09', goal: 'light' }, { from: '2026-03-16', goal: 'regular' }], 'none', '2026-03-13', '2026-03-11']);
});
const GAME = { level: 4, kind: 'game', off: false };
test('games from another device are never cleared, whether they come before or after the answer', async () => {
  const app = await open(TRAINED);
  await answerUntil(app, 'week');
  await arrives(app, { 'daystatus2:2026-03-12': GAME, 'daystatus2:2026-03-22': GAME });
  assert.deepEqual(planNow(app).steps.slice(planNow(app).steps.indexOf(at(app))), ['equipment', 'season', 'watch'], 'it goes on without the week. A full gym is saved as nothing, so it asks again');
  assert.deepEqual(playsOn(app), ['2026-03-12 game4', '2026-03-22 game4']);

  const late = await open(TRAINED);
  week(late, { Tuesday: { kind: 'practice', level: 3 } });
  await answerUntil(late, 'season');
  await arrives(late, { 'daystatus2:2026-03-12': GAME });
  await back(late);
  week(late, { Monday: { kind: 'practice', level: 3 } });
  await give(late, ANSWERS.week);
  assert.deepEqual(playsOn(late).slice(0, 3), ['2026-03-12 game4', '2026-03-16 practice3', '2026-03-23 practice3'], 'and the Tuesdays filled here are gone');
});
test('a goal chosen before the server answers still counts this week', async () => {
  const app = await open(LINKED);
  await through(app, { goal: '()=>chooseGoal("light")' });
  assert.deepEqual(settingsOf(app).goalPicks, [{ from: '2026-03-09', goal: 'light' }]);
});

const arrives = async (app, data) => { for(const [k, v] of Object.entries(data)) app.storage.set('husky_' + k, JSON.stringify(v)); await app.call('reloadAllState'); };
test('data from an account ends setup, asks only what is missing, or changes nothing', async () => {
  const done = await open();
  await answerUntil(done, 'goal');
  await arrives(done, { settings2: { ...TRAINED.settings2, adult: true, setupDone: '2026-02-01' }, 'check:2026-03-09': ['x'] });
  assert.deepEqual([planNow(done), done.call('activePanel'), done.get('scoresFrom')], [null, 'day', '']);

  const old = await open();
  await answerUntil(old, 'goal');
  await arrives(old, TRAINED);
  assert.deepEqual([planNow(old).trains, at(old), planNow(old).steps.includes('welcome'), old.get('scoresFrom')], [true, 'age', false, '']);

  const empty = await open();
  await answerUntil(empty, 'goal');
  await arrives(empty, {});
  assert.deepEqual([planNow(empty).trains, at(empty)], [false, 'goal']);
});
test('linking an account halfway starts again, because its settings replaced the answers', async () => {
  const app = await open();
  await answerUntil(app, 'season');
  await arrives(app, { settings2: { foundationStart: '2026-03-11' }, _linkedUid: 'u1' });
  assert.equal(at(app), 'welcome');
});
test('questions to come go when another device answers them, and those before stay', async () => {
  const app = await open(TRAINED);
  await give(app, ANSWERS.age);
  await arrives(app, { settings2: { ...settingsOf(app), name: 'Sam', watch: { is: 'oura', from: null, on: '2026-03-11', was: null } } });
  assert.deepEqual(planNow(app).steps, ['age', 'name', 'goal', 'equipment', 'week', 'season']);
});

test('setup never starts while the app is open', async () => {
  const app = await open({}, { setup: false });
  await arrives(app, TRAINED);
  assert.deepEqual([planNow(app), app.call('activePanel')], [null, 'day']);
});

// ---------- what it says ----------
const html = (app, step, found) => app.run('SETUP_PAGES[' + JSON.stringify(step) + '].html(' + (found || '') + ')', 'setupHeadHtml');
test('the page for under 18s offers what someone has saved, and an account they made', async () => {
  const page = async seed => html(await open(seed), 'not-yet');
  const fresh = await page({}), trained = await page(TRAINED), linked = await page(LINKED);
  assert.match(fresh, /nothing was saved/);
  assert.doesNotMatch(fresh, /setup-backup|sync-card/);
  assert.match(trained, /setup-backup[\s\S]*setup-delete/);
  assert.doesNotMatch(trained, /nothing was saved|sync-card/);
  assert.match(linked, /sync-card/);
  assert.doesNotMatch(linked, /nothing was saved|setup-delete/);
});
test('someone who trains is told why, sees their choice, and is not offered Regular', async () => {
  const app = await open(TRAINED), fresh = await open();
  assert.match(html(app, 'goal'), /id="goal-competitive"[^>]*aria-pressed="true"/);
  assert.doesNotMatch(html(app, 'goal'), /Start with Regular/);
  assert.doesNotMatch(html(fresh, 'goal'), /aria-pressed="true"/);
  assert.match(html(fresh, 'goal'), /Start with Regular/);
  assert.match(html(fresh, 'goal'), /Light has no hucks or pulls/);
});
test('Ready leads to today, or to the first session after a rest day', async () => {
  const app = await open({ settings2: { adult: true, restDay: 'Wednesday' } });
  await through(app);
  const { days, first } = await app.call('() => firstWeek().then(x=>({ days: x.shown.map(y=>y.d.dateStr), first: x.first.d.dateStr }))');
  assert.deepEqual([days.length, days[0], days[6]], [7, '2026-03-11', '2026-03-17']);
  assert.equal(first, '2026-03-12');
});
