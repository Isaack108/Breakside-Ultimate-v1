// Opens the main screens in a phone-sized browser, saves a picture of each, and fails on
// what can be measured: accessibility errors (axe-core, which covers text contrast), errors
// in the console, sideways scroll, words cut off, and tap areas under 44 px. It can't judge how a screen
// looks. Needs npm install, and once on a new computer: npx playwright install chromium
//
//   npm run check:screens                    every screen, at 390 and 320 px
//   npm run check:screens -- today sheet     only screens with one of these in the name
//   npm run check:screens -- --light         in the light theme, as a player who picked it
//   npm run check:screens -- --sight         also pictures of Today and the sample page as
//                                            color-blind players see them, and in gray
//   npm run check:screens -- --large-text    with the text at 200%, at 390 px. --large-text=135 is for 135%, at both widths
//   npm run check:screens -- --small         on the smallest phone, 320 by 568 px
//   npm run check:screens -- --part=1/3      a third of the screens, to run the thirds at once or one by one
//
// A new screen or state gets a line in SCREENS. Pictures go in screens/, which git ignores.

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { OLD_NAMES } from '../tests/old-names.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'screens');
const AXE = path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js');
const TAP = 44, AT_ONCE = Math.max(2, Math.round(1.5 * os.availableParallelism()));   // some of it is waiting
const SAMPLE = 'docs/design/system.html';

const flags = process.argv.slice(2).filter(a => a.startsWith('--')), only = process.argv.slice(2).filter(a => !a.startsWith('--'));
const part = (flags.find(f => /^--part=\d+\/\d+$/.test(f)) || '--part=1/1').slice(7).split('/').map(Number);
const unknown = flags.filter(f => !['--light', '--sight', '--small'].includes(f) && !/^--(?:part=\d+\/\d+|large-text(?:=\d+)?)$/.test(f));
if(unknown.length) throw new Error('Unknown option: ' + unknown.join(' '));
const light = flags.includes('--light'), large = flags.some(f => f.startsWith('--large-text')), small = flags.includes('--small');
const TEXT = Number((flags.find(f => f.startsWith('--large-text=')) || '=200').split('=')[1]);
const WIDTHS = large && TEXT >= 200 ? [390] : small ? [320] : [390, 320], HEIGHT = small ? 568 : 844;
const KIND = (light ? '-light' : '') + (large ? '-large' + (TEXT === 200 ? '' : TEXT) : '') + (small ? '-small' : '');   // in a picture's name

// ---------- the player ----------
// A Wednesday in the off-season. The app plans everything else from this.
const NOW = '2026-03-11T17:10:00';
const SETUP_DONE = { setupDone: '2026-01-05', adult: true };
const PLAYER = {
  settings2: { ...SETUP_DONE, tier: 'foundation', foundationStart: '2026-01-05', goal: 'competitive', name: 'Sam' },
  'daystatus2:2026-03-10': { level: 3, kind: 'practice', off: false },
  'daystatus2:2026-03-15': { level: 4, kind: 'game', off: false }
};
const EVENT = [{ id: 'ev', name: 'Northeast Regional Championships', type: 'Tournament', start: '2026-03-28', end: '2026-03-29', prepDays: 4, recoveryDays: 2, pointLength: null }];
// A month with something of everything: practices, games, days off and finished days before a tournament, and a main event after it.
const BOTH = EVENT.concat({ id: 'main', name: 'Collegiate Nationals Qualifier', type: 'Tournament', start: '2026-04-25', end: '2026-04-26', prepDays: 3, recoveryDays: 2, pointLength: null, main: true });
const SEEN = { now: '2026-03-18T09:00', seed: { _lastBackupAt: new Date('2026-03-17T12:00').getTime(), events: BOTH, ...Object.fromEntries([['03', 3], ['05', 3], ['10', 3], ['12', 3], ['17', 3], ['19', 3], ['24', 3], ['26', 2]].map(([d, level]) => ['daystatus2:2026-03-' + d, { level, kind: 'practice', off: false }])),
  ...Object.fromEntries(['08', '15', '22'].map(d => ['daystatus2:2026-03-' + d, { level: 4, kind: 'game', off: false }])), 'daystatus2:2026-03-20': { level: 0, off: true },
  compliance: Object.fromEntries([['02', 'complete', 3, 3], ['03', 'played', 0, 0], ['04', 'complete', 4, 4], ['05', 'played', 0, 0], ['06', 'partial', 1, 3], ['08', 'played', 0, 0], ['09', 'complete', 3, 3], ['10', 'played', 0, 0], ['11', 'missed', 0, 3], ['12', 'played', 0, 0], ['13', 'complete', 4, 4], ['15', 'played', 0, 0], ['16', 'complete', 3, 3], ['17', 'partial', 1, 2]].map(([d, status, done, p]) => ['2026-03-' + d, { status, d: done, p }])) } };
// Practices so close together that a lift has to follow one of them.
const PRACTICES = { settings2: { ...PLAYER.settings2, tier: 'advanced', foundationStart: '2025-06-02', seasonPhase: 'preseason' },
  ...Object.fromEntries(['09', '10', '12', '14'].map(n => ['daystatus2:2026-03-' + n, { level: 3, kind: 'practice', off: false }])), 'daystatus2:2026-03-15': { level: 0, off: false } };
const EASY_WEEKS = { settings2: { ...PLAYER.settings2, foundationStart: '2025-06-02', checklistDateKeyedSince: '2025-06-02', seasonsSince: '2026-01-01', seasons: [{ start: '2025-12-01', end: '2026-03-01' }] }, progressionStart: '2025-06-02' };
// Days trained from `from` until before `to`, except for those with nothing ticked from `quiet` on. Every Friday was missed and Sunday is free.
const iso = time => new Date(time).toISOString().slice(0, 10), DAY_MS = 86400000;
function trained(from, to, quiet = to){
  const days = {};
  for(let at = Date.parse(from); at < Date.parse(to); at += DAY_MS){
    const date = iso(at), free = new Date(at).getUTCDay() === 0, done = !free && date < quiet && new Date(at).getUTCDay() !== 5 ? 4 : 0, p = free ? 0 : 4;
    days[date] = { p, d: done, status: free ? 'none' : done ? 'complete' : 'missed', op: p, od: done, sp: 0, sd: 0, vp: 0, vd: 0 };
  }
  return days;
}
// The same with everything a trained week has: speed, landings and injury prevention.
function fullWeeks(from, to){
  return Object.fromEntries(Object.entries(trained(from, to)).map(([date, c]) => [date, c.p && c.d ? { p: 6, d: 6, status: 'complete', op: 2, od: 2, sp: 2, sd: 2, vp: 2, vd: 2, acc: true, land: true } : { ...c, p: 0, d: 0, op: 0, status: 'none' }]));
}
const streak = (from, quiet, more = {}) => ({ progressionStart: from, compliance: trained(from, '2026-03-11', quiet), ...more });
// Nothing is left after today, so finishing it finishes the week.
const LAST_DAY = Object.fromEntries(['12', '13', '14', '15'].map(d => ['daystatus2:2026-03-' + d, { level: 0, off: true }]));
const LIMITS = { areas: { speed: 'skip', jumping: 'easy' }, skipEx: ['o4'], note: 'left hamstring', since: '2026-03-08' };
const checkIn = answers => ({ 'readiness:2026-03-11': { logged: true, ...answers } });
// Four weeks of low check-ins, and a hard game yesterday.
const LOW_WEEKS = Object.fromEntries(Array.from({ length: 31 }, (_, i) => ['readiness:' + new Date(Date.UTC(2026, 1, 10 + i)).toISOString().slice(0, 10), { logged: true, feel: 2, freshness: 4 }]));
const wears = is => ({ settings2: { ...PLAYER.settings2, watch: { is, from: null, on: '2026-03-01', was: null } } });
// The same player with other settings, and every week since a Monday trained in full.
const withSettings = (settings, since) => ({ settings2: { ...PLAYER.settings2, ...settings }, ...(since ? { compliance: fullWeeks(since, '2026-03-11'), progressionStart: since, _lastBackupAt: BACKED_UP } : {}) });
const on = day => ({ now: day + 'T17:10:00' });
const checkInOn = (date, answers) => ({ ['readiness:' + date]: { logged: true, ...answers } });
const LAST_BACKUP = '_lastBackupAt', BACKED_UP = Date.parse('2026-03-09');   // so no reminder covers the page
// Somebody who has trained since January and logged what the pages in Progress show: lifts, tests, check-ins and activities.
const CLEAN = { by: 'partner', drills: { snap: true, broad: true, hop: true, bound: true, stop: true }, box: null };
const testsOn = (...list) => list.map(([date, sprint, jump, landing = CLEAN]) => ({ id: 't' + date, date, sprint, jump, landing, season: 'offseason', bw: null, height: null }));
const weekly = (from, n, make) => Object.fromEntries(Array.from({ length: n }, (_, i) => [iso(Date.parse(from) + 7 * i * DAY_MS), make(i)]));
const FEELS = [4, 4, 3, 5, 4, 2, 3, 4, 4, 5, 4, 3, 4, 4, 2, 3, 4, 5, 5, 4, 4, 3, 4, 4];
function trains(more = {}){
  const overload = {};
  // Every Monday and Thursday, a little more, with an easy fourth week.
  ['2026-01-19', '2026-01-22'].forEach((from, half) => Object.assign(overload, weekly(from, 7, i => ({ 'orange-a': { exId: 'o1', w: 95 + 5 * i - (i % 4 === 3 ? 15 : 0), reps: 8, rpe: 7 + (i % 3) / 2 }, ['orange-' + half]: half ? { exId: 'o6', w: 40 + 5 * (i >> 1), reps: 10, rpe: 8 } : { exId: 'o4', w: 115 + 5 * i, reps: 8, rpe: 8 } }))));
  // Every week full, with two that were not.
  const compliance = Object.fromEntries(Object.entries(fullWeeks('2026-01-19', '2026-03-11')).map(([date, c]) => [date, c.d && (date >= '2026-02-09' && date < '2026-02-14' || date === '2026-01-22') ? { ...c, d: 3, od: 1, vd: 1, sd: 1 } : c]));
  return { ...streak('2026-01-05'), compliance, [LAST_BACKUP]: BACKED_UP, settings2: { ...PLAYER.settings2, bodyweight: 165 }, overload, tests: testsOn(['2026-02-04', 2.04, 84], ['2026-03-04', 1.95, 89]),
    ...Object.fromEntries(FEELS.map((feel, i) => ['readiness:' + iso(Date.parse('2026-02-15') + i * DAY_MS), { logged: i % 9 !== 7, feel, freshness: feel > 3 ? 4 : 3, soreWhere: feel > 3 ? undefined : 'all', watchScore: 40 + 9 * feel, sleep: 6 + feel / 2 }])),
    activities: [{ id: 'b', date: '2026-01-31', type: 'Lift', min: 50, hr: null, kcal: null, source: 'manual', name: '' }, { id: 'a', date: '2026-03-07', type: 'Bike to work and back', min: 40, hr: 128, kcal: null, source: 'manual', name: '' }], ...more };
}
// Two years of it, in Advanced, with the longest names there are.
const LONG_RUN = trains({ ...streak('2024-03-11'), settings2: { ...PLAYER.settings2, tier: 'advanced', tierUnlockedAt: '2025-09-01', foundationStart: '2024-03-11', bodyweight: 165 },
  compliance: fullWeeks('2025-02-10', '2026-03-11'),
  overload: { ...weekly('2025-09-01', 27, i => ({ a: { exId: 'o3', w: 245 + 5 * i, reps: 3, rpe: 8 }, b: { exId: 'o4', w: 185 + 5 * (i >> 1), reps: 6, rpe: 7.5 }, c: { exId: 'o2', w: 225, reps: 5, rpe: 8 } })) } });
// Foundation, trained enough for its tests. March 16 is a good day for them.
const TEST_DAY = { [LAST_BACKUP]: Date.parse('2026-03-15'), settings2: { ...PLAYER.settings2, bodyweight: 165 }, 'daystatus2:2026-03-10': { level: 0, off: false }, 'daystatus2:2026-03-15': { level: 0, off: false }, compliance: fullWeeks('2026-01-05', '2026-03-16') };
const BUILDING = { ...trains(), settings2: { ...PLAYER.settings2, tier: 'build', buildSince: '2026-02-23' }, compliance: fullWeeks('2025-12-01', '2026-03-09'), tests: testsOn(['2026-02-20', 1.95, 89]) };

const tap = selector => page => page.locator(selector).first().click();
// Answers the check-in, in its sheet.
const checkInRow = tap('[data-check-in]'), say = (question, answer) => tap('#check-in-body [data-q="' + question + '"][data-v="' + answer + '"]');
// The saved check-in's sheet, down to its watch numbers and note.
const watchBox = async page => { await page.click('[data-check-in]'); const box = page.locator('#check-in-body details:not([open]) summary'); if(await box.count()) await box.click(); await page.locator('#check-in-body textarea').scrollIntoViewIfNeeded(); };
const readNotice = tap('[data-role="notice"]');
const steps = (...list) => async page => { for(const step of list) await step(page); };
// The main button ignores a tap in the first half second after its words change.
const settled = page => page.waitForTimeout(550);
// Opens a row of the change-day sheet.
const change = key => steps(tap('#status-change'), settled, tap('#change-' + key), settled);
// Opens the day's first part of a pillar.
const open = color => tap('.stop:has(> .line [data-pillar="' + color + '"]) [data-role="part-open"]');
// The sheet of the first exercise in the open part.
const how = tap('.stop:has(> .line [aria-expanded="true"]) [data-role="exercise-open"]');
const toEnd = page => page.locator('.sheet-body:visible').evaluate(el => { el.scrollTop = el.scrollHeight; });
// A limit set on another device on what the open sheet's exercise was swapped for.
const skipPlanned = page => page.evaluate(async () => {
  const { findExercise } = await import('./js/data.js'), { limits } = await import('./js/engine/limits.js'), { saveLimits } = await import('./js/ui/limits.js');
  const name = document.querySelector('.sheet-swapped span').textContent.replace('Instead of ', ''), id = ['o', 'r'].flatMap(kind => Array.from({ length: 40 }, (_, i) => kind + (i + 1))).find(x => (findExercise(x) || {}).name === name);
  await saveLimits({ ...limits(), skipEx: [id] });
});
const tab = (name, ...then) => steps(tap('.tab[data-tab="' + name + '"]'), ...then);
const progress = (page, ...then) => tab('progress', settled, tap('#progress-' + page), settled, ...then);
const month = (...then) => tab('plan', tap('[data-plan="month"]'), ...then);
// A day's page, from its row in the week.
const dayOf = (date, ...then) => tab('plan', tap('#week-' + date), page => page.waitForSelector('#panel-date .day-title'), settled, ...then);
const edit = (...then) => tab('plan', tap('#week-edit'), page => page.waitForSelector('#edit-done'), settled, ...then);
const you = (name, ...then) => steps(tap('#you-button'), tap('#you-' + name), ...then);
// Sync as it would be with an account. Only what is drawn: nothing is signed in, and nothing leaves the page.
const synced = (state, ...then) => steps(page => page.evaluate(async state => {
  const { Sync } = await import('./js/storage/sync.js'), { metaSet } = await import('./js/storage/local.js'), { paintSyncState } = await import('./js/ui/sync-card.js');
  metaSet('linkedUid', 'a');
  Object.assign(Sync, state);
  paintSyncState();
}, state), ...then);
const PERSON = { displayName: 'Alexandria', email: 'alexandria.montgomery-featherstone@example-university.edu' };

// Welcome, by how far an account is.
const welcome = (meta, state) => page => page.evaluate(async ([meta, state]) => {
  const { Sync } = await import('./js/storage/sync.js'), { metaSet } = await import('./js/storage/local.js'), { paintSetupAccount } = await import('./js/ui/setup.js');
  Object.entries(meta).forEach(([key, value]) => metaSet(key, value));
  Object.assign(Sync, { available: true }, state);
  paintSetupAccount();
}, [meta, state]);
// The session player. `done` taps its button and answers, `n` times. `jumpTo` goes to a page through the whole workout.
const start = steps(tap('#day-main'), page => page.waitForSelector('#player-done'), settled);
const done = (n = 1) => async page => { for(let i = 0; i < n; i++){ await tap('#player-done')(page); await settled(page); } };
// One set and the rest after it, skipped.
const skipRest = steps(tap('#player-skip-rest'), settled), set = steps(done(), skipRest);
const rested = steps(page => page.clock.setFixedTime(new Date('2026-03-11T17:11:03')), page => page.waitForFunction(() => /^0:/.test(document.querySelector('#rest-big-time').textContent)));
// All of it at once, from *Change today*.
// The celebration stands for a moment, and then the finished day is under it.
const landed = page => page.waitForSelector('.finish', { state: 'detached' });
const markAll = steps(tap('#status-change'), tap('#day-all'), page => page.waitForSelector('.day-end, .day-end-plain'), landed);
// It again, to stay for the picture.
const celebration = steps(tap('#status-change'), tap('#day-all'), async page => {
  const copy = await page.waitForSelector('.finish').then(el => el.evaluate(x => x.outerHTML));
  await landed(page);
  await page.evaluate(html => document.getElementById('app').insertAdjacentHTML('beforeend', html), copy);
});
// The same for the screen after it, when the week is on plan.
const weekDone = steps(tap('#status-change'), tap('#day-all'), async page => {
  const copy = await page.waitForSelector('.week-done').then(el => el.evaluate(x => x.outerHTML));
  await landed(page);
  await page.evaluate(html => document.getElementById('app').insertAdjacentHTML('beforeend', html), copy);
});
const openEffort = tap('button#day-effort'), effort = n => steps(settled, tap('[data-effort="' + n + '"]')), rate = n => steps(openEffort, effort(n), landed);
// The warm-up before a practice, and where there is some, the work after it.
const warmUp = tap('[data-key="before"] [data-role="part-tick"]'), after = tap('[data-key="after"] [data-role="part-tick"]');
// The sets of the exercise on screen, from the whole workout.
const allSets = steps(tap('#player-list'), settled, tap('[data-all]'));
const restOver = steps(async page => page.clock.setFixedTime(await page.evaluate(() => Date.now() + 600000)), page => page.waitForSelector('.rest-big.over'));
const hurts = steps(tap('#player-hurts'), settled);
const jumpTo = key => steps(tap('#player-list'), settled, tap('#player-sheet [data-go*="' + key + '"]'), settled);
const jumpBack = steps(tap('#player-list'), settled, tap('#player-sheet .stop:nth-child(2) [data-go]'), settled);
// Four to six sprints, the only sets in a range.
const toRange = steps(jumpTo('top_speed'), tap('#panel-player [data-role="exercise-swap"]'), settled, tap('#exercise-sheet [data-swap]:has-text("Max Velocity")'), settled, page => page.locator('#exercise-sheet [data-way-out]').first().click({ timeout: 1000 }).catch(() => {}), settled);
const LONG = { ...on('2026-03-12'), seed: { settings2: { ...PLAYER.settings2, tier: 'advanced', foundationStart: '2025-01-06' } } };
const FAST = { ...on('2026-03-13'), seed: LONG.seed };
const BACK = { ...on('2026-03-13'), seed: { settings2: { ...PLAYER.settings2, timeAway: { '2026-03-13': { why: 'injured', days: 5, asked: true } } } } };

// name, then `seed` (saved data on top of PLAYER), `now`, `buzz` (a phone that vibrates), `go` (what to tap), or `url` for another page.
// Every topic of How Breakside works.
const GUIDE_TOPICS = Array.from(fs.readFileSync(new URL('../js/ui/how-it-works.js', import.meta.url), 'utf8').matchAll(/^  'guide-([a-z-]+)': \{/gm), m => m[1]);
// Setup left at a question, by someone who answered the ones before it.
const STEPS = ['welcome', 'age', 'name', 'goal', 'equipment', 'week', 'season', 'watch', 'ready'];
const WEEK = { Tuesday: { kind: 'practice', level: 3 }, Thursday: { kind: 'practice', level: 2 }, Sunday: { kind: 'game', level: 4 } };
const ALL_WEEK = Object.fromEntries(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d, i) => [d, i % 3 === 2 ? { kind: 'game', level: 5 } : { kind: 'practice', level: 1 + i % 4 }]));
const setup = (at, more = {}, settings2 = {}, days = {}) => ({ setup: true, seed: { _setup: { steps: STEPS, at, trains: false, said: STEPS.slice(1, STEPS.indexOf(at)), linked: false, ...more }, settings2: { adult: true, name: 'Sam', ...settings2 }, ...days } });
// Who trained before there was a setup.
const TRAINS = { ...PLAYER, settings2: { tier: 'foundation', foundationStart: '2026-01-05' }, compliance: trained('2026-01-05', '2026-03-11') };
const plays = week => Object.fromEntries(Array.from({ length: 30 }, (_, i) => iso(Date.parse('2026-03-09') + i * DAY_MS)).flatMap((d, i) => { const on = week[ORDERED[i % 7]]; return on ? [['daystatus2:' + d, { ...on, off: false }]] : []; }));
const ORDERED = Object.keys(ALL_WEEK);
const SCREENS = [
  // `start` is how starting goes: held up, held up for long, a file that can't be fetched, and an error.
  { name: 'loading', start: 'waits' },
  { name: 'loading-slow', start: 'slow' },
  { name: 'loading-failed', start: 'fails' },
  { name: 'loading-error', start: 'breaks' },
  { name: 'setup-welcome', setup: true },
  { name: 'setup-welcome-signed-in', setup: true, go: welcome({ linkedUid: 'a' }, { user: PERSON, loaded: 'server' }) },
  { name: 'setup-welcome-checking', setup: true, go: welcome({ linkedUid: null }, { linking: true }) },
  { name: 'setup-welcome-no-signal', setup: true, go: welcome({ linkedUid: null }, { user: PERSON }) },
  { name: 'setup-age', ...setup('age', {}, { adult: undefined, name: undefined }) },
  { name: 'setup-under-18', ...setup('age', {}, { adult: undefined, name: undefined }), go: tap('#setup-under') },
  { name: 'setup-name-empty', ...setup('name', {}, { name: undefined }) },
  { name: 'setup-name', ...setup('name') },
  { name: 'setup-goal', ...setup('goal') },
  { name: 'setup-equipment', ...setup('equipment') },
  { name: 'setup-week-none', ...setup('week') },
  { name: 'setup-week', ...setup('week', { week: WEEK }) },
  { name: 'setup-week-all', ...setup('week', { week: ALL_WEEK }) },
  { name: 'setup-season', ...setup('season') },
  { name: 'setup-season-again', ...setup('season', { season: { start: '2026-03-28', end: '2026-05-24' } }, { seasons: [{ start: '2026-03-28', end: '2026-05-24' }] }) },
  { name: 'setup-watch', ...setup('watch') },
  { name: 'setup-ready', ...setup('ready', { week: WEEK }, { goalPicks: [{ from: '2026-03-09', goal: 'regular' }] }, plays(WEEK)) },
  { name: 'setup-ready-rest', now: '2026-03-15T09:00:00', ...setup('ready', { week: WEEK }, { name: 'Maximiliana-Alexandra van Dijk', restDay: 'Sunday', goalPicks: [{ from: '2026-03-09', goal: 'light' }] }) },
  { name: 'setup-ready-limits', ...setup('ready', { week: WEEK }, { limits: LIMITS }, plays(WEEK)) },
  { name: 'setup-trains', setup: true, seed: TRAINS },
  { name: 'setup-trains-under-18', setup: true, seed: TRAINS, go: tap('#setup-under') },
  { name: 'setup-trains-goal', setup: true, seed: { ...TRAINS, settings2: { ...TRAINS.settings2, adult: true, name: 'Sam' } } },
  { name: 'you-name', go: you('name') },
  { name: 'you-name-long', seed: withSettings({ name: 'Maximiliana-Alexandra van Dijk' }), go: steps(you('name')) },
  { name: 'today' },
  { name: 'today-new-player', seed: null },
  { name: 'today-first-day', seed: { settings2: { ...PLAYER.settings2, setupDone: '2026-03-11', foundationStart: '2026-03-11' } } },
  { name: 'today-fresh', ...on('2026-03-13'), seed: checkInOn('2026-03-13', { feel: 5, freshness: 4 }) },
  { name: 'today-welcome-long', ...on('2026-03-13'), seed: { settings2: { ...PLAYER.settings2, name: 'Maximiliana-Alexandra van Dijk' } } },
  { name: 'today-speed', ...on('2026-03-13') },
  { name: 'today-long-names', ...on('2026-03-12'), seed: { settings2: { ...PLAYER.settings2, tier: 'advanced', foundationStart: '2025-01-06' } } },
  { name: 'today-longest-button', ...LONG, go: tap('[data-role="part-tick"]') },
  { name: 'today-part-open', go: open('orange') },
  { name: 'today-group-open', ...on('2026-03-13'), go: steps(tap('[data-key="landings"] [data-role="part-open"]'), settled) },
  { name: 'today-half-group', ...on('2026-03-13'), go: steps(tap('[data-key="landings"] [data-role="part-open"]'), tap('[data-key="landings"] [data-role="drill-tick"]'), tap('[data-key="landings"] [data-role="part-open"]')) },
  { name: 'today-started', go: steps(tap('[data-role="part-tick"]'), settled, tap('.stop:nth-child(2) [data-role="part-open"]'), settled) },
  { name: 'today-resume', go: tap('[data-role="part-tick"]') },
  { name: 'today-set-logged', go: steps(open('orange'), tap('[data-stepper="w"] [data-delta="1"]'), tap('[data-role="load-save"]')) },
  { name: 'today-lighter', seed: checkIn({ feel: 2, freshness: 4, note: 'Slept badly' }) },
  { name: 'today-easy-with-limits', seed: { ...checkIn({ feel: 1, freshness: 2, soreWhere: 'leg', cause: 'neither' }), settings2: { ...PLAYER.settings2, limits: LIMITS } } },
  { name: 'today-status', seed: { ...checkIn({ feel: 2, freshness: 2, soreWhere: 'leg' }), settings2: { ...PLAYER.settings2, limits: { ...LIMITS, skipEx: [] } } } },
  { name: 'today-status-asks', seed: { settings2: { ...PLAYER.settings2, limits: { ...LIMITS, skipEx: [] } } } },
  { name: 'sheet-status-check-in', sheet: true, seed: { ...checkIn({ feel: 2, freshness: 2, soreWhere: 'leg' }) }, go: tap('[data-check-in]') },
  { name: 'sheet-status-reasons', sheet: true, seed: { ...checkIn({ feel: 2, freshness: 2, soreWhere: 'leg' }) }, go: tap('[data-why="level"]') },
  { name: 'sheet-status-limits', sheet: true, seed: { settings2: { ...PLAYER.settings2, limits: { ...LIMITS, skipEx: [] } } }, go: tap('.status [data-open-limits]') },
  { name: 'today-why-lighter', sheet: true, seed: checkIn({ feel: 2, freshness: 4 }), go: tap('[data-why="level"]') },
  { name: 'today-why-practice', sheet: true, ...on('2026-03-10'), seed: { 'readiness:2026-03-10': { logged: true, feel: 2, freshness: 2, soreWhere: 'all' } }, go: tap('[data-why="session-0"]') },
  { name: 'today-practice-lighter', ...on('2026-03-10'), seed: { 'readiness:2026-03-10': { logged: true, feel: 2, freshness: 2, soreWhere: 'upper' }, settings2: { ...PLAYER.settings2, limits: LIMITS } } },
  { name: 'today-practice-ill', ...on('2026-03-10'), seed: { 'readiness:2026-03-10': { logged: true, feel: 1, freshness: 4, cause: 'ill' } } },
  { name: 'today-limits', ...on('2026-03-13'), seed: { settings2: { ...PLAYER.settings2, limits: { ...LIMITS, areas: { speed: 'easy', squat: 'easy' } } } } },
  { name: 'today-back-from-injury', ...on('2026-03-13'), seed: { settings2: { ...PLAYER.settings2, timeAway: { '2026-03-13': { why: 'injured', days: 5, asked: true } } } }, go: steps(tap('[data-key*="acceleration"] [data-role="part-open"]'), settled) },
  { name: 'plan-ill-today', seed: checkIn({ feel: 1, freshness: 5, cause: 'ill' }), go: tab('plan') },
  { name: 'sheet-check-in', sheet: true, go: checkInRow },
  { name: 'sheet-check-in-pain', sheet: true, go: steps(checkInRow, say('feel', 1), say('freshness', 2), say('soreWhere', 'leg')) },
  { name: 'today-check-in-saved', go: steps(checkInRow, say('feel', 2), say('freshness', 5), page => page.waitForSelector('.toast')) },
  { name: 'sheet-check-in-half', sheet: true, go: steps(checkInRow, say('feel', 2)) },
  { name: 'sheet-check-in-change', sheet: true, seed: checkIn({ feel: 4, freshness: 4, watchScore: 71, sleep: 7.5, note: 'Slept well' }), go: checkInRow },
  { name: 'sheet-check-in-changed', sheet: true, seed: checkIn({ feel: 4, freshness: 4 }), go: steps(checkInRow, say('feel', 2), page => page.waitForSelector('.toast')) },
  { name: 'today-sore-spot-only', ...on('2026-03-13'), seed: { 'readiness:2026-03-13': { logged: true, feel: 4, freshness: 3, soreWhere: 'leg' }, settings2: { ...PLAYER.settings2, limits: LIMITS } } },
  { name: 'today-changed-by-all', ...on('2026-03-12'), seed: { ...LOW_WEEKS, 'daystatus2:2026-03-11': { level: 5, kind: 'game', off: false }, settings2: { ...PLAYER.settings2, limits: LIMITS } } },
  { name: 'today-check-in-sore-leg', ...on('2026-03-13'), seed: { 'readiness:2026-03-13': { logged: true, feel: 2, freshness: 2, soreWhere: 'leg', watchScore: 40 } } },
  { name: 'today-check-in-past', seed: { 'readiness:2026-03-09': { logged: true, feel: 1, freshness: 1, soreWhere: 'leg', cause: 'pain' } }, go: dayOf('2026-03-09') },
  { name: 'sheet-change-today', sheet: true, go: tap('#status-change') },
  { name: 'sheet-change-gear', sheet: true, go: change('gear') },
  { name: 'sheet-change-gear-set', sheet: true, seed: { 'daystatus2:2026-03-11': { level: 0, off: false, gear: 'dumbbells' } }, go: change('gear') },
  { name: 'sheet-change-hurts', sheet: true, seed: { settings2: { ...PLAYER.settings2, limits: { ...LIMITS, skipEx: [] } } }, go: change('hurts') },
  { name: 'sheet-change-away', sheet: true, go: change('away') },
  { name: 'sheet-change-away-long', sheet: true, go: steps(change('away'), tap('[data-away-why="ill"]'), settled) },
  { name: 'today-change-away-asks', go: steps(change('away'), tap('[data-away-why="ill"]'), settled, page => page.goBack(), page => page.waitForSelector('#away-card [data-away-days]'), settled) },
  { name: 'sheet-change-kind', sheet: true, go: change('kind') },
  { name: 'sheet-change-practice', sheet: true, go: steps(change('kind'), tap('[data-state="practice"]'), settled) },
  { name: 'sheet-change-instead', sheet: true, go: change('instead') },
  { name: 'sheet-change-swapped', sheet: true, seed: { daySubstitutions: { '2026-03-11': { originalColor: 'orange', originalUnits: 4, substituteColor: 'blue', substituteUnits: 4 } } }, go: change('instead') },
  { name: 'sheet-change-started', sheet: true, go: steps(tap('[data-key*="lift"] [data-role="part-tick"], .stop:nth-child(2) [data-role="part-tick"]'), settled, change('gear')) },
  { name: 'sheet-change-speed', sheet: true, ...on('2026-03-13'), go: change('gear') },
  { name: 'sheet-change-tournament', sheet: true, ...on('2026-03-28'), seed: { events: EVENT }, go: change('kind') },
  { name: 'sheet-change-off', sheet: true, seed: { 'daystatus2:2026-03-11': { level: 0, off: true } }, go: dayOf('2026-03-11', tap('#status-change'), settled, tap('#change-kind'), settled) },
  { name: 'sheet-change-later', sheet: true, go: dayOf('2026-03-13', tap('#status-change')) },
  { name: 'sheet-change-past', sheet: true, go: dayOf('2026-03-09', tap('#status-change')) },
  { name: 'today-change-undo', go: steps(change('gear'), tap('[data-pick="dumbbells"]'), page => page.waitForSelector('.toast'), settled) },
  { name: 'today-another-day', go: dayOf('2026-03-13') },
  { name: 'today-practice', ...on('2026-03-10') },
  { name: 'today-practice-warmed-up', ...on('2026-03-10'), go: tap('[data-role="part-tick"]') },
  { name: 'today-practice-after', ...on('2026-03-10'), go: steps(tap('[data-key="before"] [data-role="part-tick"]'), tap('[data-key="after"] [data-role="part-tick"]'), landed) },
  { name: 'today-practice-easy', ...on('2026-03-10'), seed: { 'readiness:2026-03-10': { logged: true, feel: 2, freshness: 2, soreWhere: 'all' } } },
  { name: 'today-practice-lift', ...on('2026-03-10'), seed: PRACTICES },
  { name: 'today-game', ...on('2026-03-15') },
  { name: 'today-pickup', seed: { 'daystatus2:2026-03-11': { level: 1, kind: 'practice', off: false } } },
  { name: 'today-before-tournament', ...on('2026-03-26'), seed: { events: EVENT } },
  { name: 'today-after-tournament', ...on('2026-03-30'), seed: { events: EVENT } },
  { name: 'today-practice-before-tournament', ...on('2026-03-25'), seed: { events: EVENT, 'daystatus2:2026-03-25': { level: 3, kind: 'practice', off: false } } },
  { name: 'today-rest', ...on('2026-03-16') },
  { name: 'today-easy', seed: checkIn({ feel: 2, freshness: 2, soreWhere: 'all' }) },
  { name: 'today-easy-resting', seed: checkIn({ feel: 2, freshness: 2, soreWhere: 'all' }), go: tap('#day-rest') },
  { name: 'today-easy-ill', seed: checkIn({ feel: 1, freshness: 5, cause: 'ill' }) },
  { name: 'today-off', seed: { 'daystatus2:2026-03-11': { level: 0, off: true } } },
  { name: 'today-new-version', go: steps(page => page.evaluate(async () => (await import('./js/ui/notices.js')).newVersionReady(() => {})), readNotice) },
  { name: 'today-another-easy-week', ...on('2026-03-14'), seed: EASY_WEEKS, go: readNotice },
  { name: 'today-tournament', ...on('2026-03-28'), seed: { events: EVENT } },
  { name: 'finish', sheet: true, go: celebration },
  { name: 'finish-long', sheet: true, ...LONG, go: celebration },
  { name: 'today-all-done', go: markAll },
  { name: 'weeks', seed: streak('2026-01-26') },
  { name: 'weeks-two', seed: streak('2026-02-23') },
  { name: 'weeks-ten', seed: streak('2025-12-29') },
  { name: 'weeks-first', seed: { progressionStart: '2026-03-10' } },
  { name: 'weeks-asked', seed: streak('2026-01-26', '2026-03-03') },
  { name: 'weeks-held', seed: streak('2026-01-26', '2026-03-05', { compliance: { ...trained('2026-01-26', '2026-03-10', '2026-03-04'), ...trained('2026-03-10', '2026-03-11') } }) },
  { name: 'weeks-held-open', seed: streak('2026-01-26', '2026-03-05', { compliance: { ...trained('2026-01-26', '2026-03-10', '2026-03-04'), ...trained('2026-03-10', '2026-03-11') } }), go: steps(tap('[data-weeks-ask]'), settled) },
  { name: 'weeks-ill', seed: streak('2026-01-26', undefined, checkIn({ feel: 1, freshness: 4, cause: 'ill' })) },
  { name: 'weeks-done', seed: streak('2026-01-26', undefined, LAST_DAY), go: markAll },
  { name: 'weeks-celebration', sheet: true, seed: streak('2026-01-26', undefined, LAST_DAY), go: weekDone },
  { name: 'weeks-celebration-first', sheet: true, seed: streak('2026-03-09', undefined, LAST_DAY), go: weekDone },
  { name: 'weeks-celebration-two', sheet: true, seed: streak('2026-03-02', undefined, LAST_DAY), go: weekDone },
  { name: 'weeks-celebration-long', sheet: true, seed: streak('2025-02-03', undefined, LAST_DAY), go: weekDone },
  { name: 'weeks-long', seed: streak('2025-02-03') },
  { name: 'sheet-weeks', sheet: true, seed: streak('2026-01-26', undefined, { [LAST_BACKUP]: BACKED_UP }), go: tap('[data-why="weeks"]') },
  { name: 'today-all-done-long', ...LONG, go: markAll },
  { name: 'today-all-done-answered', go: steps(markAll, effort(7)) },
  { name: 'today-all-done-changing', go: steps(markAll, effort(7), settled, openEffort) },
  { name: 'today-all-done-skipped', go: steps(markAll, settled, tap('#effort-skip')) },
  { name: 'today-effort-early', go: steps(tap('[data-role="part-tick"]'), openEffort) },
  { name: 'today-effort-past', ...on('2026-03-12'), go: dayOf('2026-03-11', openEffort) },
  { name: 'today-practice-answered', ...on('2026-03-10'), go: steps(warmUp, rate(6)) },
  { name: 'today-practice-done', ...on('2026-03-10'), go: steps(warmUp, settled, after, landed, effort(6)) },
  { name: 'today-practice-lift-done', ...on('2026-03-10'), seed: PRACTICES, go: markAll },
  { name: 'today-practice-part-done', ...on('2026-03-10'), go: steps(tap('[data-key="before"] [data-role="part-open"]'), tap('[data-key="before"] [data-role="drill-tick"]'), settled, tap('[data-key="before"] [data-role="part-open"]'), after, settled, openEffort, effort(6)) },
  { name: 'today-game-done', ...on('2026-03-15'), go: steps(warmUp, rate(9)) },
  { name: 'today-game-answered', seed: { 'daystatus2:2026-03-11': { level: 4, kind: 'game', off: false }, 'readiness:2026-03-11': { sessionRpe: 7 } }, go: page => page.locator('#day-warmed').scrollIntoViewIfNeeded() },
  { name: 'today-pickup-done', seed: { 'daystatus2:2026-03-11': { level: 1, kind: 'practice', off: false } }, go: steps(tap('#status-change'), tap('#day-all'), settled, rate(5)) },
  { name: 'today-tournament-done', ...on('2026-03-28'), seed: { events: EVENT }, go: steps(warmUp, rate(10)) },
  { name: 'today-all-done-easy', seed: checkIn({ feel: 2, freshness: 2, soreWhere: 'all' }), go: markAll },
  { name: 'today-all-done-sore', seed: checkIn({ feel: 4, freshness: 3, soreWhere: 'leg' }), go: markAll },
  { name: 'today-all-done-limits', seed: { settings2: { ...PLAYER.settings2, limits: { ...LIMITS, skipEx: [] } } }, go: markAll },
  { name: 'limits-later', sheet: true, go: steps(markAll, settled, tap('#day-hurts')) },
  { name: 'today-stopped', go: steps(tap('[data-role="part-tick"]'), settled, start, hurts, tap('[data-stop]')) },
  { name: 'today-skipped', go: steps(tap('[data-role="part-tick"]'), settled, start, hurts, tap('[data-skip]'), settled, tap('#player-close')) },
  { name: 'today-skipped-done', go: steps(start, hurts, tap('[data-skip]'), settled, tap('#player-close'), settled, tap('#status-change'), tap('#day-all'), page => page.waitForSelector('.day-end-plain')) },
  { name: 'player-warm-up', go: start },
  { name: 'player-lift', go: steps(start, done()) },
  { name: 'player-long', ...LONG, go: steps(start, done()) },
  { name: 'player-long-warm-up', ...LONG, go: start },
  { name: 'player-group', ...on('2026-03-13'), go: steps(start, done(), tap('#panel-player [data-role="drill-tick"]')) },
  { name: 'player-sprint', ...on('2026-03-13'), go: steps(start, done(2)) },
  { name: 'player-ankles', ...on('2026-03-14'), go: steps(start, jumpTo('ankles')) },
  { name: 'player-lighter', seed: checkIn({ feel: 2, freshness: 4 }), go: steps(start, done()) },
  { name: 'player-limits', ...on('2026-03-13'), seed: { settings2: { ...PLAYER.settings2, limits: { ...LIMITS, areas: { speed: 'easy', squat: 'easy' } } } }, go: steps(start, done(1)) },
  { name: 'player-back-from-injury', ...BACK, go: steps(start, jumpTo('acceleration')) },
  { name: 'player-looking-back', go: steps(start, done(), jumpTo('warm-up')) },
  { name: 'player-rest', go: steps(start, done(2), rested) },
  { name: 'player-go', go: steps(start, done(2), restOver) },
  { name: 'player-go-range', ...FAST, go: steps(start, toRange, set, set, set, done(), restOver) },
  { name: 'player-finish', ...on('2026-03-13'), go: steps(async page => { for(const n of [1, 2, 3, 4, 5]){ await tap('.stops > .stop:nth-child(' + n + ') [data-role="part-tick"]')(page); await settled(page); } }, start, done()) },
  { name: 'player-second-set', go: steps(start, done(), set) },
  { name: 'player-log', go: steps(start, done(), set, done()) },
  { name: 'player-log-last-time', seed: { overload: { '2026-03-04': { x: { exId: 'o23', w: 35, reps: 8, rpe: 7 } } } }, go: steps(start, done(), set, done()) },
  { name: 'player-lift-logged', go: steps(start, done(), set, done(), tap('#panel-player [data-stepper="w"] [data-delta="1"]'), done(), jumpBack) },
  { name: 'player-rest-sprint', ...on('2026-03-13'), go: steps(start, done(2), done()) },
  { name: 'player-rest-long', ...LONG, go: steps(start, done(2)) },
  { name: 'player-range', ...FAST, go: steps(start, toRange, set, set, set, set) },
  { name: 'player-rest-range', ...FAST, go: steps(start, toRange, set, set, set, done()) },
  { name: 'player-rest-elsewhere', go: steps(start, done(2), jumpTo('warm-up')) },
  { name: 'today-rest-running', go: steps(tap('[data-role="part-tick"]'), settled, start, done(), tap('#player-close')) },
  { name: 'player-one-set', ...on('2026-03-10'), go: steps(tap('[data-key="before"] [data-role="part-tick"]'), settled, start) },
  { name: 'today-half-lift', go: steps(tap('[data-role="part-tick"]'), settled, start, set, tap('#player-close')) },
  { name: 'player-before-practice', ...on('2026-03-10'), go: start },
  { name: 'player-good-practice', ...on('2026-03-10'), go: steps(start, done()) },
  { name: 'player-good-tournament', ...on('2026-03-28'), seed: { events: EVENT }, go: steps(start, done()) },
  { name: 'player-after-practice', ...on('2026-03-10'), go: steps(tap('[data-key="before"] [data-role="part-tick"]'), settled, start) },
  { name: 'player-list', sheet: true, go: steps(start, done(2), tap('#player-list')) },
  { name: 'player-list-practice', sheet: true, ...on('2026-03-10'), go: steps(start, tap('#player-list')) },
  { name: 'player-hurts', sheet: true, go: steps(start, done(), hurts) },
  { name: 'player-hurts-group', sheet: true, ...on('2026-03-10'), go: steps(start, hurts) },
  { name: 'player-pain-question', sheet: true, ...BACK, go: steps(start, jumpTo('acceleration'), allSets) },
  { name: 'rest-timer', go: steps(open('orange'), tap('[data-rest]')) },
  { name: 'rest-timer-go', go: steps(open('orange'), tap('[data-rest]'), page => page.clock.setFixedTime(new Date('2026-03-11T17:20:00')), page => page.waitForSelector('.rest-bar.done')) },
  { name: 'plan-week', go: tab('plan') },
  { name: 'plan-week-next', go: tab('plan', tap('#week-after'), settled) },
  { name: 'plan-week-last', ...on('2026-03-18'), seed: { _lastBackupAt: new Date('2026-03-17T12:00').getTime(), compliance: Object.fromEntries([['09', 'complete', 3, 3], ['10', 'played', 0, 0], ['11', 'partial', 1, 3], ['12', 'missed', 0, 3], ['13', 'complete', 4, 4], ['15', 'missed', 0, 0]].map(([n, status, d, p]) => ['2026-03-' + n, { status, d, p }])) }, go: tab('plan', tap('#week-before'), settled) },
  { name: 'plan-week-started', go: steps(tap('[data-role="part-tick"]'), settled, tab('plan')) },
  { name: 'plan-week-with-limits', seed: { settings2: { ...PLAYER.settings2, limits: LIMITS } }, go: tab('plan') },
  { name: 'plan-week-tournament', seed: { events: EVENT }, ...on('2026-03-26'), go: tab('plan') },
  { name: 'plan-week-long-names', ...LONG, go: tab('plan') },
  { name: 'plan-week-low-weeks', ...on('2026-03-12'), seed: { ...LOW_WEEKS, settings2: { ...PLAYER.settings2, limits: LIMITS } }, go: tab('plan') },
  { name: 'plan-week-practice-sore', ...on('2026-03-10'), seed: { 'readiness:2026-03-10': { logged: true, feel: 2, freshness: 2, soreWhere: 'all' } }, go: tab('plan') },
  { name: 'plan-week-stopped', go: steps(tap('[data-role="part-tick"]'), settled, start, hurts, tap('[data-stop]'), settled, tab('plan')) },
  { name: 'plan-week-reasons', sheet: true, go: tab('plan', tap('#plan-week [data-why="week-level"]')) },
  { name: 'plan-week-menu', sheet: true, go: tab('plan', tap('#week-more')) },
  { name: 'plan-week-clear', sheet: true, go: tab('plan', tap('#week-more'), settled, tap('#week-ask')) },
  { name: 'plan-day-today', go: dayOf('2026-03-11') },
  { name: 'plan-day-practice', go: dayOf('2026-03-15') },
  { name: 'plan-day-limits', seed: { settings2: { ...PLAYER.settings2, limits: LIMITS } }, go: dayOf('2026-03-13') },
  { name: 'plan-day-after-ill', seed: checkIn({ feel: 1, freshness: 5, cause: 'ill' }), go: dayOf('2026-03-12') },
  { name: 'plan-edit', go: edit() },
  { name: 'plan-edit-end', go: edit(page => page.evaluate(() => scrollTo(0, 99999))) },
  { name: 'plan-edit-undo', go: edit(tap('#fill-pickup'), page => page.waitForSelector('.toast'), settled) },
  { name: 'plan-edit-tournament', ...on('2026-03-26'), seed: { events: EVENT }, go: edit() },
  { name: 'month', ...SEEN, go: month() },
  { name: 'month-next', ...SEEN, go: month(tap('#month-after'), settled) },
  { name: 'month-last', ...on('2026-04-08'), seed: { ...SEEN.seed, _lastBackupAt: new Date('2026-04-07T12:00').getTime() }, go: month(tap('#month-before'), settled) },
  { name: 'month-with-limits', ...SEEN, seed: { ...SEEN.seed, settings2: { ...PLAYER.settings2, limits: LIMITS } }, go: month() },
  { name: 'month-empty', go: month() },
  { name: 'month-long', ...on('2026-09-02'), seed: { events: BOTH.map(ev => ({ ...ev, start: ev.start.replace('-03-', '-09-').replace('-04-', '-09-'), end: ev.end.replace('-03-', '-09-').replace('-04-', '-09-') })) }, go: month() },
  { name: 'event-new', go: month(tap('#event-add'), settled) },
  { name: 'event-new-main', go: month(tap('#event-add'), settled, page => page.fill('#event-name', 'Northeast Regional Championships'), page => page.fill('#event-start', '2026-04-18'), page => page.fill('#event-end', '2026-04-19'), tap('#event-main'), settled) },
  { name: 'event-saved', ...SEEN, go: month(tap('[data-event="ev"]'), settled) },
  { name: 'event-too-close', ...SEEN, go: month(tap('[data-event="ev"]'), settled, tap('#event-main'), settled) },
  { name: 'event-over', ...on('2026-04-08'), seed: { ...SEEN.seed, _lastBackupAt: new Date('2026-04-07T12:00').getTime() }, go: month(tap('#month-before'), settled, tap('[data-event="ev"]'), settled) },
  { name: 'event-delete', ...on('2026-03-27'), seed: { ...SEEN.seed, _lastBackupAt: new Date('2026-03-26T12:00').getTime() }, go: month(tap('[data-event="ev"]'), settled, tap('#event-delete'), settled) },
  { name: 'progress-new-player', seed: null, go: tab('progress') },
  { name: 'progress', go: tab('progress'), seed: trains() },
  { name: 'progress-long', go: tab('progress'), seed: LONG_RUN },
  { name: 'progress-held', go: tab('progress'), seed: trains(streak('2026-01-05', '2026-02-26')) },
  { name: 'progress-ill', go: tab('progress'), seed: trains(checkIn({ feel: 1, freshness: 4, cause: ['ill'] })) },
  { name: 'progress-first-week', go: tab('progress'), seed: streak('2026-03-02') },
  { name: 'progress-score', go: progress('score'), seed: trains() },
  { name: 'progress-score-long', go: progress('score'), seed: LONG_RUN },
  { name: 'progress-score-held', go: progress('score'), seed: trains(streak('2026-01-05', '2026-02-26')) },
  { name: 'progress-score-new-player', go: progress('score'), seed: null },
  { name: 'progress-lifts', go: progress('lifts'), seed: trains() },
  { name: 'progress-lifts-long', go: progress('lifts'), seed: LONG_RUN },
  { name: 'progress-lifts-new-player', go: progress('lifts'), seed: null },
  { name: 'progress-tests', go: progress('tests'), seed: trains() },
  { name: 'progress-tests-closed', go: progress('tests') },
  { name: 'progress-tests-due', ...on('2026-03-16'), go: progress('tests'), seed: TEST_DAY },
  { name: 'progress-tests-corrected', ...on('2026-03-16'), go: progress('tests'), seed: { ...TEST_DAY, tests: testsOn(['2026-03-16', 1.94, 88]), ...checkInOn('2026-03-16', { feel: 2, freshness: 2, soreWhere: 'leg' }) } },
  { name: 'progress-tests-hurt', ...on('2026-03-16'), go: progress('tests'), seed: { ...TEST_DAY, _hurtToday: { on: '2026-03-16', skipped: [] } } },
  { name: 'progress-form-hurt', ...on('2026-03-16'), go: progress('tests', tap('#tests-open')), seed: { ...TEST_DAY, _hurtToday: { on: '2026-03-16', skipped: [] } } },
  { name: 'progress-tests-new-player', go: progress('tests'), seed: null },
  { name: 'progress-form', ...on('2026-03-16'), go: progress('tests', tap('#tests-open')), seed: TEST_DAY },
  { name: 'progress-form-answered', ...on('2026-03-16'), go: progress('tests', tap('#tests-open'), ...['snap', 'broad', 'hop', 'bound', 'stop'].map(k => tap('#test-' + k + '-true'))), seed: TEST_DAY },
  { name: 'progress-stage', go: progress('stage'), seed: trains() },
  { name: 'progress-stage-build', go: progress('stage'), seed: BUILDING },
  { name: 'progress-stage-advanced', go: progress('stage'), seed: LONG_RUN },
  { name: 'progress-stage-skip', sheet: true, go: progress('stage', tap('#stage-skip')) },
  { name: 'progress-check-ins', go: progress('check-ins'), seed: trains() },
  { name: 'progress-check-ins-table', go: progress('check-ins', tap('.details summary')), seed: trains() },
  { name: 'progress-check-ins-watch', go: progress('check-ins'), seed: { ...wears('whoop'), ...checkIn({ feel: 4, freshness: 4, watchScore: 71, sleep: 7.5, hrv: 62 }) } },
  { name: 'progress-check-ins-new-player', go: progress('check-ins'), seed: null },
  { name: 'progress-history', go: progress('history'), seed: trains() },
  { name: 'progress-history-new-player', go: progress('history'), seed: null },
  { name: 'sheet-activity', sheet: true, go: progress('history', tap('#activity-add')) },
  { name: 'sheet-activity-other', sheet: true, go: progress('history', tap('#activity-add'), tap('[data-kind="Other"]')) },
  { name: 'you', buzz: true, seed: { settings2: { ...PLAYER.settings2, limits: LIMITS } }, go: tap('#you-button') },
  { name: 'you-new-player', seed: null, go: tap('#you-button') },
  ...['goal', 'equipment', 'season', 'rest', 'lifting', 'points', 'watch', 'body', 'sync', 'backup'].map(page => ({ name: 'you-' + page, go: you(page) })),
  { name: 'you-goal-light', seed: withSettings({ goalPicks: [{ from: '2026-01-05', goal: 'light' }] }), go: you('goal') },
  { name: 'you-goal-moving-up', seed: withSettings({ goalPicks: [{ from: '2026-01-05', goal: 'light' }, { from: '2026-03-09', goal: 'competitive' }] }, '2026-01-05'), go: you('goal') },
  { name: 'you-goal-next-week', go: you('goal', tap('[data-goal="regular"]'), tap('#question-foot .do')) },
  { name: 'you-goal-question', sheet: true, go: you('goal', tap('[data-goal="light"]')) },
  { name: 'you-goal-why', sheet: true, go: you('goal', tap('[data-why="goal"]')) },
  { name: 'you-equipment-no-gym', seed: withSettings({ equipment: { has: 'none', since: '2026-03-02', gone: '2026-03-02' } }), go: you('equipment') },
  { name: 'you-season-ahead', seed: withSettings({ seasonsSince: '2026-01-01', seasons: [{ start: '2026-04-15', end: '2026-06-07' }] }), go: you('season') },
  { name: 'you-season-busy', seed: { ...withSettings({ seasonsSince: '2026-01-01', seasons: [{ start: '2026-03-20', end: '2026-04-04' }] }), events: [['Beta', '2026-05-23'], ['Gamma', '2026-07-18'], ['Delta', '2026-09-12'], ['Epsilon', '2026-11-07']].map(([name, day]) => ({ id: name, name, type: 'Tournament', start: day, end: day, prepDays: 1, recoveryDays: 1 })) }, go: you('season') },
  { name: 'you-season-two', seed: { ...withSettings({ seasonsSince: '2026-01-01', seasons: [{ start: '2026-02-16', end: '2026-05-10' }, { start: '2026-06-20', end: '2026-10-04' }] }), events: [{ id: 'e1', name: 'College Regionals at Burlington', type: 'Tournament', start: '2026-05-23', end: '2026-05-24', prepDays: 3, recoveryDays: 2 }] }, go: you('season') },
  { name: 'you-season-by-hand', seed: withSettings({ seasonPhase: 'preseason' }), go: you('season') },
  { name: 'you-season-easy-weeks', seed: { ...EASY_WEEKS, [LAST_BACKUP]: BACKED_UP }, go: you('season') },
  { name: 'you-season-why', sheet: true, go: you('season', tap('[data-why="season"]')) },
  { name: 'you-lifting-ready', seed: withSettings({}, '2026-02-16'), go: you('lifting') },
  { name: 'you-lifting-question', sheet: true, seed: withSettings({}, '2026-02-16'), go: you('lifting', tap('[data-barbells="yes"]')) },
  { name: 'you-lifting-agreed', seed: withSettings({ barbellsFrom: '2026-03-16' }, '2026-02-16'), go: you('lifting') },
  { name: 'you-lifting-barbells', seed: withSettings({ foundationStart: '2025-11-03', barbellsFrom: '2025-12-29' }, '2025-11-10'), go: you('lifting') },
  { name: 'you-lifting-no-gym', seed: withSettings({ equipment: { has: 'dumbbells', since: '2026-03-02', gone: '2026-03-02' } }), go: you('lifting') },
  { name: 'you-sync-first', go: steps(synced({ available: true, user: null }), page => page.evaluate(async () => { (await import('./js/storage/local.js')).metaSet('linkedUid', null); (await import('./js/ui/sync-card.js')).paintSyncState(); }), you('sync')) },
  { name: 'you-sync-offline', go: steps(page => page.context().setOffline(true), synced({ available: true, user: PERSON, loaded: 'cache' }, you('sync'))) },
  { name: 'you-sync-error', go: synced({ available: true, user: PERSON, loaded: 'server', error: 'the cloud refused access (permission denied)' }, you('sync')) },
  { name: 'you-sync-deleting', go: steps(page => page.evaluate(async () => (await import('./js/storage/local.js')).metaSet('deleting', { uid: 'a', step: 'data', at: Date.now() })), synced({ available: true, user: PERSON, loaded: 'server' }, you('sync'))) },
  { name: 'you-backup-deleting', go: steps(page => page.evaluate(async () => (await import('./js/storage/local.js')).metaSet('deleting', { uid: 'a', step: 'data', at: Date.now() })), synced({ available: true, user: PERSON, loaded: 'server' }, you('backup'))) },
  { name: 'you-backup-signed-in', go: synced({ available: true, user: PERSON, loaded: 'server' }, you('backup')) },
  { name: 'you-backup-done', go: steps(page => page.evaluate(async () => { const { LOCAL_ONLY_PREFIX, metaSet } = await import('./js/storage/local.js'); metaSet('lastBackupAt', Date.now()); localStorage.setItem(LOCAL_ONLY_PREFIX + 'backup_pre-sync', '{}'); }), you('backup')) },
  { name: 'sheet-limits-later', sheet: true, go: page => page.evaluate(async () => (await import('./js/ui/limits.js')).openLimitsEditor('', true)) },
  { name: 'sheet-limits-many', sheet: true, seed: withSettings({ limits: { areas: { speed: 'skip', cutting: 'skip', jumping: 'skip', running: 'easy', groin: 'skip', squat: 'skip', hinge: 'skip' }, skipEx: ['o4', 'o9'], note: 'left hamstring and the knee above it', since: '2026-03-08' } }), go: steps(tap('#you-button'), tap('#you-limits'), tap('#limits-effect summary')) },
  { name: 'you-buzz', buzz: true, go: you('buzz') },
  { name: 'sync-saved', go: synced({ available: true, user: PERSON, loaded: 'server' }) },
  { name: 'sync-going', go: synced({ available: true, user: PERSON, loaded: 'cache' }) },
  { name: 'sync-error', go: synced({ available: true, user: PERSON, loaded: 'server', refused: 'the server turned down the last save' }) },
  { name: 'you-signed-in', go: synced({ available: true, user: PERSON, loaded: 'server' }, tap('#you-button')) },
  { name: 'you-signed-out', go: synced({ available: true, user: null, auth: {} }, tap('#you-button')) },
  { name: 'you-not-linked', go: steps(synced({ available: true, user: PERSON }), page => page.evaluate(async () => (await import('./js/storage/local.js')).metaSet('linkedUid', null)), tap('#you-button')) },
  { name: 'you-sync-signed-in', go: synced({ available: true, user: PERSON, loaded: 'server' }, you('sync')) },
  { name: 'you-sync-signed-out', go: synced({ available: true, user: null }, you('sync')) },
  { name: 'you-library', go: you('library') },
  { name: 'you-library-open', go: you('library', tap('#library-orange'), settled) },
  { name: 'you-library-limits', seed: { settings2: { ...PLAYER.settings2, limits: LIMITS } }, go: you('library', tap('#library-red'), tap('#library-prevention'), settled) },
  { name: 'you-library-no-gym', seed: withSettings({ equipment: { has: 'none', since: '2026-03-02', gone: '2026-03-02' } }), go: you('library', tap('#library-orange'), settled) },
  { name: 'you-library-search', go: you('library', page => page.fill('#library-search', 'hamstring')) },
  { name: 'you-library-nothing', go: you('library', page => page.fill('#library-search', 'volleyball')) },
  { name: 'library-sheet', sheet: true, go: you('library', tap('#library-orange'), settled, tap('#library-o4')) },
  { name: 'library-sheet-throw', sheet: true, go: you('library', tap('#library-skill'), settled, tap('#library-s1')) },
  { name: 'library-sheet-skipped', sheet: true, seed: { settings2: { ...PLAYER.settings2, limits: LIMITS } }, go: you('library', tap('#library-orange'), settled, tap('#library-o4')) },
  { name: 'library-sheet-limits', sheet: true, seed: { settings2: { ...PLAYER.settings2, limits: LIMITS } }, go: you('library', tap('#library-red'), settled, tap('#library-r15')) },
  { name: 'library-sheet-later', sheet: true, go: you('library', tap('#library-red'), settled, tap('#library-r1')) },
  { name: 'you-theme', go: you('theme') },
  { name: 'you-theme-light', light: true, go: you('theme') },
  { name: 'iphone-light', light: true, iphone: true },
  { name: 'iphone-light-page', light: true, iphone: true, go: you('season', page => page.evaluate(() => scrollTo(0, 60))) },
  { name: 'iphone-light-sheet', light: true, iphone: true, sheet: true, go: tap('#status-change') },
  { name: 'iphone-light-finish', light: true, iphone: true, sheet: true, go: celebration },
  { name: 'iphone-light-loading', light: true, iphone: true, start: 'waits' },
  { name: 'you-sound', go: you('sound') },
  { name: 'you-sound-no-beep', go: steps(you('sound'), tap('[data-sound="off"]')) },
  { name: 'rest-over-no-beep', go: steps(you('sound'), tap('[data-sound="off"]'), page => page.evaluate(async () => (await import('./js/ui/rest-timer.js')).startRest(1, 'Goblet Squat')), async page => page.clock.setFixedTime(await page.evaluate(() => Date.now() + 1200)), page => page.waitForSelector('.cover')) },
  { name: 'you-sound-tested', go: steps(you('sound'), tap('#rest-sound-test'), page => page.waitForSelector('#rest-sound-other:not([hidden])')) },
  { name: 'you-guide', go: you('guide') },
  ...GUIDE_TOPICS.map(topic => ({ name: 'you-guide-' + topic, go: you('guide', tap('#guide-' + topic)) })),
  { name: 'exercise-lift', sheet: true, go: steps(open('orange'), how) },
  { name: 'exercise-swaps', sheet: true, go: steps(open('orange'), how, toEnd) },
  { name: 'exercise-swapped', sheet: true, go: steps(open('orange'), how, tap('[data-swap]'), settled) },
  { name: 'exercise-back-ruled-out', sheet: true, ...on('2026-03-13'), go: steps(tap('[data-role="part-tick"]'), settled, open('red'), how, tap('[data-swap]'), settled, skipPlanned, settled) },
  { name: 'exercise-landing', sheet: true, ...on('2026-03-13'), go: steps(tap('[data-key="landings"] [data-role="part-open"]'), how) },
  { name: 'exercise-sprint', sheet: true, ...on('2026-03-13'), go: steps(open('red'), how) },
  { name: 'exercise-long', sheet: true, ...on('2026-03-13'), seed: { settings2: { ...PLAYER.settings2, tier: 'advanced', foundationStart: '2025-01-06' } }, go: steps(tap('[data-key="warm-up"] [data-role="part-open"]'), how) },
  { name: 'exercise-lighter', sheet: true, seed: checkIn({ feel: 2, freshness: 4 }), go: steps(open('orange'), how) },
  { name: 'exercise-nothing-else', sheet: true, seed: checkIn({ feel: 2, freshness: 2, soreWhere: 'all' }), go: steps(open('skill'), how, toEnd) },
  { name: 'exercise-ticked', sheet: true, go: steps(tap('.stop:has(> .line [data-pillar="orange"]) [data-role="part-tick"]'), tap('.stop.done:has([data-key], .line) [data-role="part-open"]'), how, toEnd) },
  { name: 'exercise-past', sheet: true, go: dayOf('2026-03-10', tap('#panel-date [data-role="part-open"]'), settled, how) },
  { name: 'sheet-limits-from-check-in', sheet: true, go: steps(checkInRow, tap('#check-in-limits')) },
  { name: 'sheet-limits', sheet: true, seed: { settings2: { ...PLAYER.settings2, limits: LIMITS } }, go: tap('[data-open-limits]') },
  { name: 'sheet-check-in', sheet: true, go: steps(checkInRow, tap('#check-in-body [data-q="feel"][data-v="2"]'), tap('#check-in-body [data-q="freshness"][data-v="3"]')) },
  { name: 'sheet-watch-numbers', sheet: true, seed: checkIn({ feel: 4, freshness: 4, watchScore: 71, sleep: 7.5, note: 'Slept well' }), go: watchBox },
  { name: 'sheet-watch-garmin', sheet: true, seed: { ...wears('garmin'), ...checkIn({ feel: 4, freshness: 4, watchScore: 71, sleep: 7.5 }) }, go: watchBox },
  { name: 'sheet-watch-whoop', sheet: true, seed: { ...wears('whoop'), ...checkIn({ feel: 4, freshness: 4 }) }, go: watchBox },
  { name: 'sheet-watch-none', sheet: true, seed: { ...wears('none'), ...checkIn({ feel: 4, freshness: 4 }) }, go: watchBox },
  { name: 'sheet-check-in-watch', sheet: true, seed: { ...wears('oura'), ...checkIn({ feel: 4, freshness: 4, watchScore: 82 }) }, go: checkInRow },
  { name: 'today-watch', seed: { ...wears('garmin'), ...checkIn({ feel: 4, freshness: 4 }) } },
  { name: 'you-watch-chosen', seed: wears('whoop'), go: you('watch') },
  { name: 'you-watch-none', seed: wears('none'), go: you('watch') },
  { name: 'sheet-edit-note', sheet: true, seed: checkIn({ feel: 2, freshness: 4, note: 'Slept badly' }), go: watchBox },
  { name: 'sheet-choice', sheet: true, go: edit(tap('[data-repeat="4"]')) },
  { name: 'privacy', url: 'privacy.html' },
  { name: 'sample', url: SAMPLE }
];

// ---------- a local copy of the site ----------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const file = path.join(ROOT, path.normalize(decodeURIComponent(new URL(req.url, 'http://localhost').pathname)));
  if(!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()){ res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }).end(fs.readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const SITE = 'http://127.0.0.1:' + server.address().port + '/';

// ---------- the checks that run in the page ----------
// A tap area counts as 44 px when a tap 21 px from its middle, in all four directions, still
// lands on it. That includes an area made bigger than what is drawn, and a label for its box.
function smallTapAreas(least){
  const reach = least / 2 - 1, small = [];
  const targets = document.querySelectorAll('button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"], [role="checkbox"], [role="radio"], [onclick]');
  const open = [...document.querySelectorAll('#loading, .sheet.open, dialog[open], .cover, .finish')].pop();
  document.querySelectorAll('.toast').forEach(el => el.remove());   // each covers what is under it for a few seconds
  for(const el of targets){
    if(open ? !open.contains(el) : false) continue;
    if(!el.checkVisibility({ visibilityProperty: true }) || el.disabled) continue;
    // Links inside a sentence are as tall as the text: WCAG leaves them out.
    if(el.matches('a') && getComputedStyle(el).display === 'inline') continue;
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    const around = el.closest('label'), box = (around || el).getBoundingClientRect();
    if(!box.width || !box.height) continue;
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    const own = at => { const hit = document.elementFromPoint(...at); return !!hit && (el.contains(hit) || (el.labels && Array.from(el.labels).some(l => l.contains(hit))) || hit.contains(el) && hit.matches('.step-value') || (!!around && around.contains(hit))); };
    const missed = [[x - reach, y], [x + reach, y], [x, y - reach], [x, y + reach]].filter(([px, py]) => px >= 0 && py >= 0 && px < innerWidth && py < innerHeight && !own([px, py]));
    if(missed.length) small.push((el.getAttribute('aria-label') || el.textContent || el.id || el.className || el.tagName).trim().slice(0, 50) + ' (' + Math.round(box.width) + '×' + Math.round(box.height) + ')');
  }
  scrollTo(0, 0);
  return small;
}

// A word that is wider than its button runs over the edge, or into the next one.
// Safari on an iPhone adds a date box's padding to its full width, unless the box has no style of its own (RenderThemeIOS.mm).
// Chromium doesn't, so this makes it. It runs last, because it changes the page.
const datesTooWide = () => Array.from(document.querySelectorAll('input[type="date"]')).filter(el => el.checkVisibility() && getComputedStyle(el).appearance !== 'none').map(el => {
  el.style.boxSizing = 'content-box';
  return [el.id, Math.round(el.getBoundingClientRect().right - el.parentElement.getBoundingClientRect().right)];
}).filter(([, over]) => over > 0).map(([id, over]) => id + ' by ' + over + ' px');
const cutOff = () => Array.from(document.querySelectorAll('button, .tag, h1, h2, h3')).filter(el => el.checkVisibility() && !el.matches('.sr-only') && el.clientWidth && el.scrollWidth > el.clientWidth + 1)
  .map(el => el.textContent.trim().slice(0, 50) + ' (' + el.scrollWidth + ' in ' + el.clientWidth + ')');

// Names no player should meet: they were the code's own. tests/names.test.js has the same list.
const oldNames = list => { const text = document.body.innerText; return Array.from(text.matchAll(new RegExp(list, 'g')), m => text.slice(Math.max(0, m.index - 25), m.index + 35).replace(/\s+/g, ' ')); };

const browser = await chromium.launch();
const STARTS = { waits: '#loading', slow: '#loading-words:not(.sr-only)', fails: '#loading.failed .button', breaks: '.banner.caution' };
async function startsBadly(page, how){
  if(how === 'slow') await page.addInitScript(() => { const real = window.setTimeout; window.setTimeout = (run, ms, ...more) => real(run, ms === 10000 ? 0 : ms, ...more); });
  await page.route('**/js/app.js', async route => {
    if(how === 'fails') await route.abort();
    else if(how === 'breaks') await route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8').replace('await migrateWeekdayChecklists();', 'throw new Error("This is a test");') });
  });
}
async function openScreen(screen, width, scale = 1){
  const context = await browser.newContext({ viewport: { width, height: HEIGHT }, deviceScaleFactor: scale, hasTouch: true, isMobile: true, reducedMotion: 'reduce', timezoneId: 'America/New_York', locale: 'en-US' });
  context.setDefaultTimeout(8000);
  const page = await context.newPage(), errors = [], wrong = [], lit = light || !!screen.light;
  // Off the live addresses there are no Firebase settings, and asking for them finds nothing.
  page.on('console', m => { if(m.type() === 'error' && !m.location().url.includes('/__/firebase/')) errors.push(m.text() + ' ' + m.location().url.replace(SITE, '')); });
  page.on('pageerror', e => errors.push(e.message));
  await page.clock.setFixedTime(new Date(new Date(screen.now || NOW).getTime()));
  // `setup` is a screen of someone who hasn't been through setup, with only its own seed.
  const seed = screen.setup ? screen.seed || {} : screen.seed === null ? { settings2: SETUP_DONE } : { ...PLAYER, ...screen.seed };
  await page.addInitScript(({ seed, lit, buzz }) => {
    Object.defineProperty(Navigator.prototype, 'vibrate', buzz ? { value: () => true, configurable: true } : { value: undefined, configurable: true });
    if(localStorage.length) return;
    if(lit) localStorage.setItem('husky__theme', '"light"');
    Object.entries(seed).forEach(([k, v]) => localStorage.setItem('husky_' + k, typeof v === 'string' ? v : JSON.stringify(v)));
  }, { seed, lit, buzz: !!screen.buzz });
  if(screen.start) await startsBadly(page, screen.start);
  // As in the browser's own settings, where 16 px is the usual size.
  if(large) await (await context.newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: Math.round(16 * TEXT / 100), fixed: Math.round(13 * TEXT / 100) } });
  // As in the app on an iPhone's home screen, where the page runs under the clock.
  if(screen.iphone) await (await context.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, topMax: 59, bottom: 34, bottomMax: 34 } });
  // Two pages don't read the setting: their address says it.
  await page.goto(SITE + (screen.url ? screen.url + (!lit ? '' : screen.url === SAMPLE ? '?theme=light' : '#light') : 'breakside.html'), { waitUntil: screen.start ? 'commit' : 'load' });
  if(screen.start) await page.waitForSelector(STARTS[screen.start]);
  else if(!screen.url) await page.waitForSelector(screen.setup ? '#setup-title' : '.day-title');
  if(screen.go) await screen.go(page);
  // These players have reduce-motion on, so a picture is never taken halfway through anything.
  const moves = await page.evaluate(() => document.fonts.ready.then(() => document.getAnimations().filter(a => a.effect.getComputedTiming().endTime > 0).map(a => a.animationName || a.transitionProperty || 'a script')));
  // The loading screen is there before its styles and logos are. One that never comes is a problem, and not one that takes a moment.
  await page.waitForFunction(() => getComputedStyle(document.body).backgroundColor !== 'rgba(0, 0, 0, 0)' && Array.from(document.images).every(img => !img.checkVisibility() || img.naturalWidth), null, { timeout: 4000 }).catch(() => {});
  const isLight = await page.evaluate(() => getComputedStyle(document.body).backgroundColor === 'rgb(255, 255, 255)');
  if(isLight !== lit) wrong.push('it is in the wrong theme');
  const missing = await page.evaluate(() => Array.from(document.images).filter(img => img.checkVisibility() && !img.naturalWidth).map(img => img.getAttribute('src')));
  if(missing.length) wrong.push('a picture is not there: ' + missing.join(', '));
  if(moves.length) errors.push('moves with reduce-motion on: ' + Array.from(new Set(moves)).join(', '));
  return { context, page, errors, wrong };
}

async function check(screen, width){
  const problems = [];
  let opened;
  try { opened = await openScreen(screen, width); }
  catch(e){ return ['did not open: ' + e.message.split('\n')[0]]; }
  const { context, page, errors, wrong } = opened;
  problems.push(...wrong);
  // As tall as its content, so the tabs show once, at the bottom.
  if(!screen.sheet) await page.setViewportSize({ width, height: Math.max(HEIGHT, await page.evaluate(() => document.documentElement.scrollHeight)) });
  await page.screenshot({ path: path.join(OUT, screen.name + '-' + width + KIND + '.png') });
  // Here too, so that the main button and the tabs cover nothing. What a sheet covers can't be tapped.
  await page.addScriptTag({ path: AXE });
  const { violations } = await page.evaluate(() => axe.run([...document.querySelectorAll('#loading, .sheet.open, dialog[open], .cover, .finish')].pop() || document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'], resultTypes: ['violations'] }));
  for(const v of violations) problems.push(v.id + ': ' + v.help + ' (' + v.nodes.length + ')\n      ' +
    v.nodes.slice(0, 4).map(n => n.target.join(' ') + (v.id === 'color-contrast' ? ' ' + (n.any[0] || {}).message : '')).join('\n      '));
  await page.setViewportSize({ width, height: HEIGHT });
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if(wide > 0) problems.push('scrolls sideways by ' + wide + ' px');
  problems.push(...(await page.evaluate(smallTapAreas, TAP)).map(s => 'tap area under ' + TAP + ' px: ' + s));
  problems.push(...(await page.evaluate(cutOff)).map(s => 'words wider than their place: ' + s));
  if(!screen.url) problems.push(...(await page.evaluate(oldNames, OLD_NAMES.source)).map(s => 'an old name: ' + s));
  if(!screen.start) problems.push(...errors.map(e => 'console: ' + e));
  problems.push(...(await page.evaluate(datesTooWide)).map(s => 'a date box too wide on an iPhone: ' + s));
  await context.close();
  return problems;
}

// Chrome's own simulation, side by side.
async function sight(screen){
  const { context, page } = await openScreen(screen, 390, 1);
  await page.setViewportSize({ width: 390, height: await page.evaluate(() => document.documentElement.scrollHeight) });
  const session = await context.newCDPSession(page), shots = [];
  for(const [type, label] of [['none', 'Normal sight'], ['protanopia', 'Red-blind'], ['deuteranopia', 'Green-blind'], ['tritanopia', 'Blue-blind'], ['achromatopsia', 'Gray']]){
    await session.send('Emulation.setEmulatedVisionDeficiency', { type });
    const png = await page.screenshot({ });
    shots.push('<figure><figcaption>' + label + '</figcaption><img src="data:image/png;base64,' + png.toString('base64') + '"></figure>');
  }
  await context.close();
  const sheet = await browser.newPage({ viewport: { width: 2080, height: 800 } });
  await sheet.setContent('<style>body{margin:16px;background:#fff;display:flex;gap:16px;align-items:flex-start;font:600 20px sans-serif}figure{margin:0}img{display:block;margin-top:8px;width:390px}</style>' + shots.join(''));
  await sheet.screenshot({ path: path.join(OUT, screen.name + '-sight' + (light ? '-light' : '') + '.png'), fullPage: true });
  await sheet.close();
}

fs.mkdirSync(OUT, { recursive: true });
const screens = SCREENS.filter(s => !only.length || only.some(o => s.name.includes(o)));
if(!screens.length) throw new Error('No screen has that in its name');
const jobs = screens.flatMap(s => WIDTHS.map(w => ({ s, w }))).filter((_, i) => i % part[1] === part[0] - 1);
let bad = 0;
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for(let job; (job = jobs.shift());){
    const problems = await check(job.s, job.w);
    bad += problems.length;
    console.log((problems.length ? '✖ ' : '✔ ') + job.s.name + ' ' + job.w + problems.map(p => '\n    ' + p).join(''));
  }
}));
if(flags.includes('--sight')) for(const s of screens.filter(x => x.name === 'today' || x.name === 'sample')) await sight(s);
await browser.close();
server.close();
console.log(bad ? '\n' + bad + ' problem' + (bad === 1 ? '' : 's') + '. Pictures are in screens/' : '\nEvery screen passed. Pictures are in screens/');
process.exitCode = bad ? 1 : 0;
