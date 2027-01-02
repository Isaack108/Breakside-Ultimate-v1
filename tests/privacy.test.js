'use strict';
// The privacy page has to stay true. These tests fail when the app starts to save or send
// something new: check privacy.html covers it, change the page if not, then update the list here.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const withoutComments = code => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const app = withoutComments(fs.readdirSync(path.join(ROOT, 'js'), { recursive: true }).filter(f => f.endsWith('.js'))
  .map(f => read(path.join('js', f))).join('\n'));
const page = read('privacy.html');
const names = pattern => Array.from(new Set(Array.from(app.matchAll(pattern), m => m[1]))).sort();
const fieldsOf = object => Array.from(object.matchAll(/(\w+)\s*:/g), m => m[1]).sort();
const between = (from, to) => { const a = app.indexOf(from); assert.ok(a >= 0, from); return app.slice(a + from.length, app.indexOf(to, a)); };

test('the privacy page is published, needs no script and nothing from another site, and links back', () => {
  assert.match(read('sw.js'), /^  'privacy\.html',$/m);
  assert.doesNotMatch(page, /<script|\bon\w+=|\bsrc(?:set)?=(?!"brand\/)|@import|url\(/i);
  for(const [tag] of page.matchAll(/<link[^>]*>/g)) assert.match(tag, /href="(?:brand\/|css\/tokens\.css")/);
  assert.match(page, /href="breakside\.html"/);
  for(const file of ['js/ui/sync-card.js', 'js/ui/how-it-works.js']) assert.match(read(file), /href="privacy\.html"/, file);
});

test('its date changes with its words', () => {
  const [, date] = page.match(/<p class="date">Last changed ([^<]+)<\/p>/);
  const words = page.slice(page.indexOf('<main>')).replace(/<a [^>]*href="([^"]*)"[^>]*>/g, ' $1 ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const now = date + ' ' + createHash('sha256').update(words).digest('hex').slice(0, 12);
  assert.equal(now, '2 January 2027 91e76402965b', 'The words changed: set today\'s date on the page, then update this line.');
});

test('the app contacts only what the page says', () => {
  // Firebase's app, sign-in and database, and the settings that Firebase Hosting serves. No analytics.
  assert.deepEqual(names(/import\('([^']*vendor[^']*)'\)/g), ['firebase-app', 'firebase-auth', 'firebase-firestore'].map(f => '../../vendor/firebase/' + f + '.js'));
  assert.deepEqual(names(/\bfetch\(\s*([^,)]+)/g), ["'/__/firebase/init.json'"]);
  assert.deepEqual(names(/(https?:\/\/[^\s'"`<)]+)/g).filter(u => !u.startsWith('http://www.w3.org/')), ['http://127.0.0.1:9099']);
  const worker = withoutComments(read('sw.js')), html = read('breakside.html');
  assert.doesNotMatch(worker, /https?:\/\//);
  assert.doesNotMatch(html, /<(?:script|link|img|iframe|form)\b[^>]*(?:https?:)?\/\/|url\(['"]?(?:https?:)?\/\/|@import/i);
  assert.deepEqual(Array.from(html.matchAll(/<script[^>]*src="([^"]*)"/g), m => m[1]), ['js/app.js']);
  assert.doesNotMatch(app + worker, /sendBeacon|XMLHttpRequest|new WebSocket|document\.cookie|geolocation|getUserMedia/);
});

test('the page has been checked against what the app saves', () => {
  // Written one way only, so that the lists below see every one.
  assert.doesNotMatch(app, /storageAPI\.set\((?!')|\bsettings\[[^\]]+\]\s*=[^=]/);
  assert.deepEqual(names(/storageAPI\.set\('([^']+)'/g), ['activities', 'check:', 'compliance', 'daySubstitutions', 'daystatus2:', 'events', 'hurt:',
    'lockedDayPrescriptions', 'lockedDays', 'overload', 'plan:', 'progressionStart', 'readiness:',
    'settings2', 'swap:', 'tests']);
  assert.deepEqual(fieldsOf(between('DEFAULT_READINESS = {', '}')), ['avgStress', 'cause', 'feel', 'freshness', 'hrv', 'logged', 'note', 'restingHr', 'sessionRpe', 'sleep',
    'soreWhere', 'watchScore']);
  assert.deepEqual(Array.from(new Set(fieldsOf(between('DEFAULT_SETTINGS = {', '};')).concat(names(/\bsettings\.(\w+)\s*=[^=]/g)))).sort(), ['adult', 'advancedBefore', 'armBackLate', 'armBackOn', 'avgPointLength', 'barbellsAsked', 'barbellsFrom',
    'bodyweight', 'buildBefore', 'buildSince', 'checklistDateKeyedSince', 'deloadWeeks', 'equipment', 'foundationStart',
    'goalPicks', 'goalSteps', 'height', 'legLimitsOn', 'liftsByStep', 'limits', 'limitsRaisedOn', 'name',
    'plansSince', 'postExtra', 'postWeeks', 'restDay', 'seasonAskOn', 'seasonHeld', 'seasonPhase', 'seasons',
    'seasonsSince', 'setupDone', 'sprintsBackLate', 'sprintsBackOn', 'tier', 'tierManualOverride', 'tierUnlockedAt',
    'timeAway', 'watch', 'weekCelebrated']);
  assert.deepEqual(fieldsOf(between('activities.push({', '}')), ['hr', 'id', 'kcal', 'min', 'name', 'source']);
  // Check-ins, events, fitness tests and injury limits, as they are saved.
  for(const saved of [
    "Object.assign({}, DEFAULT_READINESS, val, {note, logged:true}, (readinessCache[dateStr] || {}).repeats ? {repeats:true} : {})",
    "const ev = { id: 'ev_' + Date.now(), name, type, start, end, prepDays: main ? FULL_TAPER_DAYS : taperDays, recoveryDays, pointLength };",
    "if(main) Object.assign(ev, { main: true }, taperDays === usualTaper() ? {} : { taperDays });",
    "date: todayStr, bw: settings.bodyweight, height: settings.height, season: activeSeasonPhase(todayStr),\n    sprint: sprint || null, jump: jump || null, landing: landing || null, landA: boxClean, landB: boxClean, landC: boxClean });",
    "const out = { areas, skipEx, note: typeof L.note === 'string' ? L.note.slice(0, 80) : '' };"
  ]) assert.ok(app.includes(saved), 'Saved fields changed. Check privacy.html, then update this: ' + saved);
});

test('the page says how long old records are kept', () => {
  assert.match(app, /RETAIN_DAYS = 400;/);
  assert.match(page, /after about 13 months/);
  assert.match(app, /activities\.slice\(-250\)/);
  assert.match(page, /Everything else, check-ins included, stays/);
  assert.match(page, /latest 250 activities/);
});
